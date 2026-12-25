// Draws the app's icon: a small block of flats, modelled and lit in apartments.frag. Each size is drawn afresh, not shrunk from a
// big one. Browser tabs get a simpler building, and at 16 pixels, where a render is a blur, one that is drawn by hand.
//   node scripts/icon/draw.mts               both icons and the logo beside the site's name, into public/. Needs a graphics card
//   node scripts/icon/draw.mts 1024 a.png    the home screen's one at any size, into a file. Add "tab" for the tab's
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

type Point = [x: number, y: number, z: number];
type View = { tab: boolean; eye: Point; aim: Point; zoom: number };
const TAB: View = { tab: true, eye: [4.2, 3, 10], aim: [-0.16, 1.08, 0], zoom: 6.2 };
const HOME_SCREEN: View = { tab: false, eye: [5.6, 4.6, 10.2], aim: [0.03, 0.69, 0.1], zoom: 6.3 };

/** The 16 pixel one: roof, eave and ridge, wall and its shade, doors, walkway, stair, and the ground. */
const COLOURS = { R: "#f46f31", E: "#c9500f", W: "#f4cc95", S: "#b89468", D: "#0f7f7d", K: "#fff6e8", T: "#27a39e", G: "#8a7a69" };
const SMALL = [
  "................",
  ".EEEEEEEEE......",
  ".RRRRRRRRRR.....",
  "RRRRRRRRRRR.....",
  "RRRRRRRRRRRR....",
  "EEEEEEEEEEEE....",
  ".WDDWWDDWWS.....",
  ".WDDWWDDWWS.....",
  ".WDDWWDDWWS.....",
  "KKKKKKKKKKKTT...",
  ".WWWWWWWWWSTTT..",
  ".WDDWWDDWWS.TTT.",
  ".WDDWWDDWWS..TTT",
  ".WDDWWDDWWS...TT",
  "GGGGGGGGGGGGGGGG",
  "................",
];

const model = readFileSync(new URL("apartments.frag", import.meta.url), "utf8");
const browser = await chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])] });
const page = await browser.newPage();
/** A PNG, or another kind of picture. The smaller it is, the more paths of light each pixel can have. */
const picture = async (view: View, size: number, type = "image/png") => {
  const passes = size > 256 ? 600 : 3000;
  return Buffer.from(await page.evaluate(draw, { shader: `#version 300 es\n${view.tab ? "#define TAB\n" : ""}${model}`, view, size, passes, type }), "base64");
};

const [size, file, which] = process.argv.slice(2);
if (size && file) writeFileSync(file, await picture(which === "tab" ? TAB : HOME_SCREEN, Number(size)));
else {
  const save = (name: string, data: Buffer) => writeFileSync(new URL(`../../public/${name}`, import.meta.url), data);
  save("apple-touch-icon.png", await picture(HOME_SCREEN, 180));
  // 40 pixels wide on the page, and sharp on a phone with three dots to a pixel
  save("logo.webp", await picture(HOME_SCREEN, 120, "image/webp"));
  const sizes = [16, 32, 48];
  const pictures: Buffer[] = [];
  for (const each of sizes) pictures.push(each === 16 ? Buffer.from(await page.evaluate(dots, { rows: SMALL, colours: COLOURS }), "base64") : await picture(TAB, each));
  save("favicon.ico", ico(sizes, pictures));
}
await browser.close();

/** An .ico file is a short table followed by the pictures themselves. */
function ico(sizes: number[], pictures: Buffer[]) {
  const table = Buffer.alloc(6 + 16 * sizes.length);
  table.writeUInt16LE(1, 2);
  table.writeUInt16LE(sizes.length, 4);
  let at = table.length;
  pictures.forEach((picture, i) => {
    const row = 6 + 16 * i;
    table.writeUInt8(sizes[i] ?? 0, row);
    table.writeUInt8(sizes[i] ?? 0, row + 1);
    table.writeUInt16LE(1, row + 4);
    table.writeUInt16LE(32, row + 6);
    table.writeUInt32LE(picture.length, row + 8);
    table.writeUInt32LE(at, row + 12);
    at += picture.length;
  });
  return Buffer.concat([table, ...pictures]);
}

/** Runs in the browser. A PNG with one pixel for each letter. */
async function dots({ rows, colours }: { rows: string[]; colours: Record<string, string> }) {
  const canvas = new OffscreenCanvas(rows.length, rows.length);
  const context = canvas.getContext("2d");
  rows.forEach((row, y) => {
    [...row].forEach((letter, x) => {
      if (!context || !colours[letter]) return;
      context.fillStyle = colours[letter];
      context.fillRect(x, y, 1, 1);
    });
  });
  const file = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
  return btoa(String.fromCharCode(...file));
}

/** Runs in the browser, for its graphics card. */
async function draw({ shader, view, size, passes, type }: { shader: string; view: View; size: number; passes: number; type: string }) {
  const canvas = new OffscreenCanvas(size, size);
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl?.getExtension("EXT_color_buffer_float")) throw new Error("This needs WebGL 2 with float textures.");
  const program = (fragment: string) => {
    const p = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, "#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0, 1); }"],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const s = gl.createShader(type) as WebGLShader;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "");
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "");
    return p;
  };
  // Two pictures take turns: each pass reads the sum so far from one and writes the new sum to the other
  const sums = [0, 1].map(() => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, buffer };
  });
  const light = program(shader);
  gl.viewport(0, 0, size, size);
  // biome-ignore lint/correctness/useHookAtTopLevel: part of WebGL, not a React hook
  gl.useProgram(light);
  const at = (name: string) => gl.getUniformLocation(light, name);
  gl.uniform2f(at("uSize"), size, size);
  gl.uniform3fv(at("uEye"), view.eye);
  gl.uniform3fv(at("uAim"), view.aim);
  gl.uniform1f(at("uZoom"), view.zoom);
  // In squares, so that no single piece of work holds the graphics card for long
  gl.enable(gl.SCISSOR_TEST);
  const PART = 160;
  for (let i = 0; i < passes; i++) {
    gl.uniform1i(at("uPass"), i);
    gl.bindTexture(gl.TEXTURE_2D, sums[i % 2]?.texture ?? null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sums[(i + 1) % 2]?.buffer ?? null);
    for (let x = 0; x < size; x += PART)
      for (let y = 0; y < size; y += PART) {
        gl.scissor(x, y, PART, PART);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.flush();
      }
    if (i % 8 === 7) {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); // waits for the card
      await new Promise((r) => setTimeout(r));
    }
  }
  const develop = program(`#version 300 es
precision highp float;
uniform sampler2D uSum;
uniform float uPasses;
out vec4 result;
// Khronos' neutral curve: it keeps the orange orange and only softens what is too bright
vec3 neutral(vec3 c) {
  float x = min(c.r, min(c.g, c.b)), off = x < .08 ? x - 6.25 * x * x : .04, top = .76;
  c -= off;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < top) return c;
  float d = 1. - top, now = 1. - d * d / (peak + d - top);
  c *= now / peak;
  return mix(c, vec3(now), 1. - 1. / (.15 * (peak - now) + 1.));
}
void main() {
  vec4 q = texelFetch(uSum, ivec2(gl_FragCoord.xy), 0) / uPasses;
  vec3 c = neutral(q.rgb / max(q.a, .0001) * .84);
  result = vec4(mix(c * 12.92, 1.055 * pow(max(c, .0), vec3(1. / 2.4)) - .055, step(.0031308, c)), q.a);
}`);
  gl.disable(gl.SCISSOR_TEST);
  // biome-ignore lint/correctness/useHookAtTopLevel: part of WebGL, not a React hook
  gl.useProgram(develop);
  gl.uniform1f(gl.getUniformLocation(develop, "uPasses"), passes);
  gl.bindTexture(gl.TEXTURE_2D, sums[passes % 2]?.texture ?? null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const file = new Uint8Array(await (await canvas.convertToBlob({ type, quality: 0.92 })).arrayBuffer());
  let text = "";
  for (const byte of file) text += String.fromCharCode(byte);
  return btoa(text);
}
