// Draws a doll-house model: daylight with soft shadows, darker corners where little light gets in, and walls that drop when they
// stand between you and the room. Used for the fixed photos and for the 3D view.
import * as T from "three";
import { STOREY, WALL } from "./model/house.js";

// ---- surfaces: colour, grain and gloss worked out per pixel from the kind of material ----
const HEAD_V = `attribute vec4 aMat; attribute vec2 aUv; attribute vec2 aWall; uniform vec4 uCut[24]; varying vec4 vMat; varying vec2 vPiece; varying vec3 vAt; varying float vCutTop;
float cutOf(float id) { int i = int(id + .5); if (i < 1) return 99.; i -= 1; vec4 q = uCut[i / 4]; int k = i - (i / 4) * 4; return k == 0 ? q.x : k == 1 ? q.y : k == 2 ? q.z : q.w; }`;
const CUT_V = `{ float c = cutOf(aWall.x); if (aWall.y > c - .004) transformed = vec3(0., -60., 0.); else transformed.y = min(transformed.y, c - (aMat.x > 18.5 ? 0. : .004)); }`; // the dark top of a cut wall lies just above everything else that was cut with it
const HEAD_F = `varying vec4 vMat; varying vec2 vPiece; varying vec3 vAt; uniform sampler2D uAO; uniform vec4 uBox; uniform float uAOk;
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p) { return vn(p) * .55 + vn(p * 2.1 + 7.) * .3 + vn(p * 4.3 + 3.) * .15; }
float gap(float x, float w, float fw) { float d = min(fract(x), 1. - fract(x)); return 1. - smoothstep(w, w + max(fw, .0001) * 1.2, d); }
float skyOne(vec2 at, float y) { vec2 uv = (at - uBox.xy) / uBox.zw; if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return 1.; vec4 a = texture2D(uAO, uv);
  return y < .3 ? mix(a.r, a.g, y / .3) : y < .9 ? mix(a.g, a.b, (y - .3) / .6) : y < 1.7 ? mix(a.b, a.a, (y - .9) / .8) : mix(a.a, 1., clamp((y - 1.7) / .8, 0., 1.)); }
// Upright faces look a little to either side, so that a chair leg does not leave a streak up the whole wall.
float skyAt(vec3 p, vec3 n) { float y = max(0., p.y + n.y * .02), v; vec2 at = p.xz + n.xz * .075; if (abs(n.y) > .6) v = skyOne(at, y); else { vec2 t = normalize(vec2(-n.z, n.x) + 1e-5) * .11; v = (skyOne(at, y) * 1.4 + skyOne(at + t, y) * 1.2 + skyOne(at - t, y) * 1.2 + skyOne(at + t * 2.2, y) + skyOne(at - t * 2.2, y)) / 5.8; v = mix(v, .86, clamp((-.008 - p.y) / .03, 0., 1.)); } return mix(min(1., v * 1.12 + .24), v, clamp(n.y, 0., 1.)); }`;
const SURFACE = `{ float id = vMat.x, sd = vMat.w; vec2 p = vPiece; vec2 fw = fwidth(p); float far = clamp(max(fw.x, fw.y) * 60., 0., 1.); vec3 c = diffuseColor.rgb;
  if (id < .5) {} 
  else if (id < 1.5) { float row = floor(p.y / .12), off = h21(vec2(row, 3.)) * 1.5; vec2 cell = vec2(floor((p.x + off) / 1.5), row); float t = h21(cell + 1.7), g = fbm(vec2(p.x * 2.4 + t * 40., p.y * 46. + t * 9.)); c *= mix(.86, 1.1, t) * mix(1., .87 + .22 * g, 1. - far * .7); c = mix(c, c * vec3(1.05, .97, .87), h21(cell + 9.) * .5); float s = max(gap(p.y / .12, .012, fw.y / .12), gap((p.x + off) / 1.5, .0012, fw.x / 1.5)); c *= 1. - .42 * s * (1. - far * .6); }
  else if (id < 2.5) { float g = fbm(vec2(p.x * 1.6 + sd * 11., p.y * 26. + sd * 5.)), r = sin((p.y * 34. + g * 5. + sd * 3.) * 1.7) * .5 + .5; c *= mix(1., .86 + .2 * g + .05 * r, 1. - far * .6); }
  else if (id < 3.5) { vec2 q = sd > .5 ? p.yx : p; float w = sin(p.y * 520.) * .5 + .5, s = vn(vec2(p.x * 30., p.y * 420.)); c *= mix(.985, .88 + .1 * w + .1 * s, 1. - far); c *= .96 + .08 * fbm(p * 1.4); }
  else if (id < 4.5) { vec2 q = p / .3; float t = h21(floor(q)); c *= .965 + .06 * t; float s = max(gap(q.x, .007, fw.x / .3), gap(q.y, .007, fw.y / .3)); c = mix(c, c * .8, s * .8); }
  else if (id < 5.5) { vec2 q = p / vec2(.6, .2); q.x += .5 * mod(floor(q.y), 2.); c *= .985 + .03 * h21(floor(q)); float s = max(gap(q.x, .003, fw.x / .6), gap(q.y, .009, fw.y / .2)); c = mix(c, c * .84, s * .75); }
  else if (id < 6.5) { float w = sin(p.x * 900.) * sin(p.y * 900.), n = fbm(p * 38. + sd); c *= mix(1., .955 + .07 * n + .025 * w, 1. - far * .5); }
  else if (id < 7.5) { float n = fbm(p * 5. + 3.), v = pow(1. - abs(fbm(p * 2.2 + 11.) * 2. - 1.), 9.); c *= .95 + .09 * n; c = mix(c, c * .88, v * .35); }
  else if (id < 8.5) { float n = fbm(p * 60.), k = sd; c *= .93 + .12 * n * (1. - far * .5); if (k > 1.5 && k < 2.5) { float s = gap(p.y / .22, .05, fw.y / .22); c = mix(c, c * .86, s); } else if (k > 2.5 && k < 3.5) { vec2 q = abs(fract(p / .34 + vec2(0., 0.)) - .5); float d = abs(q.x + q.y - .32); c = mix(c, c * .84, 1. - smoothstep(.02, .035 + fw.x * 3., d)); } else if (k > 3.5) { float s = max(gap(p.x / .16, .06, fw.x / .16), gap(p.y / .1, .09, fw.y / .1)); c = mix(c, c * .9, s); } }
  else if (id < 9.5) { c *= .94 + .1 * fbm(p * 7.) + .03 * vn(p * 90.) * (1. - far); }
  else if (id < 10.5) { float s = gap(p.y / .14, .045, fw.y / .14); c *= (.95 + .08 * h21(vec2(floor(p.y / .14), 1.))) * (1. - .4 * s); c *= .96 + .06 * fbm(vec2(p.x * 3., p.y * 40.)); }
  else if (id < 11.5) { c *= .78 + .3 * fbm(p * 9.) + .16 * vn(p * 70.) * (1. - far * .5); c = mix(c, c * vec3(1.12, 1.06, .8), fbm(p * 1.7 + 5.) * .5); }
  else if (id > 14.5 && id < 15.5) { if (sd > 8.) { c *= .72 + .5 * fbm(vAt.xz * 26. + vAt.y * 21.); } else { float m = 1. - smoothstep(.0, .07, abs(p.x - .5)); c *= .9 + .18 * p.y; c = mix(c, c * 1.25, m * .45); } }
  else if (id > 15.5 && id < 16.5) { c *= .985 + .025 * fbm(p * 11.); }
  else if (id > 17.5 && id < 18.5) { float d = p.x + p.y * .7; c = mix(vec3(.36, .47, .53), vec3(.74, .84, .88), clamp(p.y * 1.1 + .1, 0., 1.)); c += .16 * smoothstep(.08, .1, fract(d * .9)) * (1. - smoothstep(.2, .22, fract(d * .9))) + .1 * smoothstep(.26, .28, fract(d * .9)) * (1. - smoothstep(.31, .33, fract(d * .9))); }
  diffuseColor.rgb = c; }`;

// In a room of the 3D view the light stands still. So the room is drawn once from this many points of the sun, and its shadows are as soft
// while someone looks around as they are at rest. Otherwise whole walls would change with every start and stop.
export const SUNS = 16;
/** Half the width of the sun, in radians from top to bottom. It is wider than high. */
const SPREAD = 0.056;
const SOFT_F = `#ifdef USE_SHADOWMAP
uniform float uSoft, uTurn; uniform sampler2DShadow uSuns; uniform mat4 uSun[${SUNS}]; uniform vec2 uReach;
float softSun() { vec3 at = vAt + inverseTransformDirection(normalize(vNormal), viewMatrix) * .018; float phi = interleavedGradientNoise(gl_FragCoord.xy) * PI2 + uTurn, s = 0.;
  for (int i = 0; i < ${SUNS}; i++) { vec3 c = (uSun[i] * vec4(at, 1.)).xyz; s += texture(uSuns, vec3(c.xy + vogelDiskSample(i, ${SUNS}, phi) * uReach.x, c.z - uReach.y)); }
  return s / ${SUNS}.; }
#endif`;
const LIGHTS_F = T.ShaderChunk.lights_fragment_begin.replace(
  /getShadow\( directionalShadowMap\[ i \].*?vDirectionalShadowCoord\[ i \] \)/,
  (hard) => `(uSoft > .999 ? softSun() : uSoft > 0. ? mix(${hard}, softSun(), uSoft) : ${hard})`,
);

function dress(mat, u, solid) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\n" + HEAD_V)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${CUT_V}\nvMat = aMat; vPiece = aUv; vAt = transformed;`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\n" + HEAD_F)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${solid ? SURFACE : ""}`)
      .replace("#include <shadowmap_pars_fragment>", `#include <shadowmap_pars_fragment>\n${SOFT_F}`)
      .replace("#include <lights_fragment_begin>", LIGHTS_F)
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nif (!(dot(normal, normal) > .5)) normal = vec3(0., 0., 1.);")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vMat.y;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vMat.z;")
      .replace(
        "#include <emissivemap_fragment>",
        solid
          ? "if (vMat.x > 12.5 && vMat.x < 13.5) totalEmissiveRadiance += diffuseColor.rgb * .85; if (vMat.x > 13.5 && vMat.x < 14.5) totalEmissiveRadiance += diffuseColor.rgb * .22;"
          : "",
      )
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>\n{ vec3 wn = inverseTransformDirection(normal, viewMatrix); float s = vMat.x > 18.5 ? 1. : mix(1., skyAt(vAt, wn), uAOk); vec3 tint = pow(vec3(s), vec3(.94, 1., 1.07)); reflectedLight.indirectDiffuse *= tint; reflectedLight.indirectSpecular *= s * s; reflectedLight.directDiffuse *= mix(.72, 1., s); }`,
      );
  };
  mat.customProgramCacheKey = () => (solid ? "solid7" : "glass7");
  return mat;
}

const geo = (g) => {
  const b = new T.BufferGeometry(),
    a = (k, v, n) => b.setAttribute(k, new T.BufferAttribute(v, n));
  a("position", g.pos, 3);
  a("normal", g.nor, 3);
  a("color", g.col, 3);
  a("aMat", g.mat, 4);
  a("aUv", g.uv, 2);
  a("aWall", g.wal, 2);
  b.setIndex(new T.BufferAttribute(g.count < 65536 ? new Uint16Array(g.idx) : g.idx, 1));
  return b;
};
const RIM = 1.5,
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  ease = (a, b, v) => {
    v = clamp((v - a) / (b - a));
    return v * v * (3 - 2 * v);
  };

export class Stage {
  constructor(canvas, { small = false } = {}) {
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" }));
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.NeutralToneMapping;
    r.toneMappingExposure = 0.95;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.setClearColor(0, 0);
    r.autoClear = false;
    r.info.autoReset = false;
    this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(26, 1.5, 0.5, 200);
    this.target = new T.Vector3(0, 0.6, 0);
    this.floors = [];
    this.lift = [];
    this.shift = [];
    this.show = [];
    this.kits = [];
    this.mode = "cut";
    this.lost = false;
    this.lit = "";
    this.ray = new T.Vector3(0, 1, 0);
    this.tile = small ? 768 : 1024;
    this.suns = null;
    this.fine = false; // whether it draws like the averaged pictures while it moves, too
    this.softly = {
      uSoft: { value: 0 },
      uTurn: { value: 0 },
      uSuns: { value: null },
      uSun: { value: Array.from({ length: SUNS }, () => new T.Matrix4()) },
      uReach: { value: new T.Vector2() },
    };
    this.sky = new T.HemisphereLight("#f7f9ff", "#efe8dd", 1.95);
    this.sun = new T.DirectionalLight("#fff8ee", 2.15);
    this.sun.castShadow = true;
    const s = this.sun.shadow;
    s.mapSize.setScalar(small ? 1536 : 2048);
    s.bias = -0.0004;
    s.normalBias = 0.018;
    s.radius = 4.6;
    this.scene.add(this.sky, this.sun, this.sun.target);
    this.mirrorRoom();
    // The ground only shows shadows, so that any background can sit behind the model.
    this.ground = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.2, color: "#2b2118", depthWrite: false }));
    this.ground.receiveShadow = true;
    this.soft = new T.Mesh(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uAO: { value: null }, uK: { value: 0.62 } },
        vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader:
          "varying vec2 v; uniform sampler2D uAO; uniform float uK; void main() { float a = 1. - texture2D(uAO, vec2(v.x, 1. - v.y)).r; vec2 e = min(v, 1. - v); float f = smoothstep(0., .1, min(e.x, e.y)); gl_FragColor = vec4(vec3(.13, .1, .075), a * uK * f);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }",
      }),
    );
    this.scene.add(this.ground, this.soft);
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.pass = new T.Scene();
    this.pass.add(this.quad);
    const V = "varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }";
    this.addMat = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
      uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } },
      vertexShader: V,
      fragmentShader:
        "varying vec2 v; uniform sampler2D a, b; uniform float k; void main() { vec4 q = texture2D(b, v), o = texture2D(a, v); if (!(q.r + q.g + q.b + q.a < 1e5)) q = k > .99 ? vec4(0.) : o; gl_FragColor = k > .99 ? q : mix(o, min(q, vec4(12.)), k); }",
    });
    this.outMat = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
      uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } },
      vertexShader: V,
      fragmentShader:
        "varying vec2 v; uniform sampler2D a, b; uniform float k; void main() { vec4 q = texture2D(a, v); gl_FragColor = vec4(q.rgb / max(q.a, .0001), q.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n gl_FragColor.rgb *= q.a; if (k < 1.) gl_FragColor = mix(texture2D(b, v), gl_FragColor, k); }",
    });
    this.aoMat = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
      uniforms: { h: { value: null }, px: { value: new T.Vector2() }, m: { value: new T.Vector2() } },
      vertexShader: V,
      fragmentShader: `varying vec2 v; uniform sampler2D h; uniform vec2 m; float H(vec2 p) { return texture2D(h, p).r * 1.6; }
      void main() { float b = H(v); vec4 lv = max(vec4(0., .3, .9, 1.7), vec4(0., b, b, b)), sum = vec4(0.); for (int i = 0; i < 32; i++) { float a = (float(i) + .5) * .1963495; vec2 d = vec2(cos(a), sin(a)) / m; vec4 t = vec4(0.); float s = .045; for (int k = 0; k < 11; k++) { float y = H(v + d * s); t = max(t, (vec4(y) - lv) / s); s *= 1.42; } sum += 1. / (1. + t * t); } sum /= 32.; sum.r = min(sum.r, mix(1., .34, smoothstep(.16, .7, b))); gl_FragColor = sum; }`,
    });
  }
  mirrorRoom() {
    const pm = new T.PMREMGenerator(this.r);
    this.env?.dispose();
    this.env = pm.fromScene(studio(), 0.035);
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = 0.42;
    pm.dispose();
  }
  // After the browser took the graphics away and gave them back: everything that was drawn, not uploaded, has to be drawn again.
  revive() {
    this.lost = false;
    const h = this.home;
    this.rest();
    this.mirrorRoom();
    this.kits.forEach((k) =>
      k.all.forEach((m) => {
        m.needsUpdate = true;
      }),
    );
    if (h) this.load(h);
  }
  // Give back the large picture buffers while nothing is on show.
  rest() {
    this.acc?.forEach((t) => t.dispose());
    this.one?.dispose();
    this.kept?.dispose();
    this.glow?.dispose();
    this.acc = this.one = this.kept = this.glow = null;
    this.fine = false;
    this.n = 0;
    this.suns?.depthTexture.dispose();
    this.suns?.dispose();
    this.suns = this.softly.uSuns.value = null;
    this.softness = 0;
  }
  // One set of materials per storey, kept for good, so that shaders are only ever built once.
  kit(i) {
    return (this.kits[i] ??= (() => {
      const cuts = Array.from({ length: 24 }, () => new T.Vector4(9, 9, 9, 9)),
        u = { uCut: { value: cuts }, uAO: { value: null }, uBox: { value: new T.Vector4() }, uAOk: { value: 1 }, ...this.softly },
        mat = dress(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }), u, true),
        glass = dress(
          new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 1.6 }),
          u,
          false,
        );
      const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.BackSide });
      depth.onBeforeCompile = (sh) => {
        sh.uniforms.uCut = u.uCut;
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + HEAD_V).replace("#include <begin_vertex>", `#include <begin_vertex>\n${CUT_V}`);
      };
      depth.customProgramCacheKey = () => "depth6";
      return { cuts, u, mat, glass, depth, all: [mat, glass, depth] };
    })());
  }
  clear() {
    for (const f of this.floors) {
      f.group.removeFromParent();
      for (const m of f.meshes) m.geometry.dispose();
      f.ao.dispose();
      f.under.dispose();
    }
    this.floors = [];
    this.lit = "";
    this.stale();
  }

  load(home) {
    this.clear();
    this.home = home;
    home.floors.forEach((f, i) => {
      const { cuts, u, mat, glass, depth } = this.kit(i),
        ao = this.shade(f);
      cuts.forEach((c) => c.set(9, 9, 9, 9));
      u.uAO.value = ao.texture;
      u.uBox.value.copy(ao.box);
      const solid = new T.Mesh(geo(f.solid), mat);
      solid.castShadow = solid.receiveShadow = true;
      solid.customDepthMaterial = depth;
      solid.frustumCulled = false;
      const group = new T.Group(),
        meshes = [solid];
      group.add(solid);
      if (f.glass.count) {
        const g = new T.Mesh(geo(f.glass), glass);
        g.frustumCulled = false;
        group.add(g);
        meshes.push(g);
      }
      let well = null;
      if (f.well.count) {
        well = new T.Mesh(geo(f.well), mat);
        well.receiveShadow = true;
        well.customDepthMaterial = depth;
        well.frustumCulled = false;
        group.add(well);
        meshes.push(well);
      }
      this.scene.add(group);
      this.floors.push({ f, group, meshes, well, cuts, now: f.walls.map(() => WALL), ao, u, under: this.shade(f, f.mass), mid: new T.Vector3(), R: 1 });
    });
    this.lift = home.floors.map(() => 0);
    this.shift = home.floors.map(() => [0, 0]);
    this.show = home.floors.map(() => true);
    this.many = home.floors.length > 1;
    this.apart = this.lay = 0;
    this.axis = [1, 0];
    this.size();
    return this;
  }
  // Where each floor goes: stacked as built, pulled apart, or set down side by side ("lay" 1) along a direction, first floor first.
  spread(k, lay = 0, axis = this.axis) {
    this.apart = k;
    this.lay = lay;
    this.axis = axis;
    const [ax, az] = axis,
      at = [];
    let end = 0;
    for (const { f } of this.floors) {
      const v = [0, 2].flatMap((a) => [1, 3].map((b) => f.box[a] * ax + f.box[b] * az)),
        lo = Math.min(...v),
        hi = Math.max(...v);
      at.push([at.length ? end + 0.8 - lo : 0, ((f.shell[0] + f.shell[2]) * -az + (f.shell[1] + f.shell[3]) * ax) / 2]);
      end = at.at(-1)[0] + hi;
    }
    this.lift = this.floors.map((_, i) => i * (STOREY + k) * (1 - lay) - (i && this.home.house ? 0.161 * lay : 0));
    this.shift = at.map(([a, c]) => {
      const b = at[0][1] - c;
      return [(a * ax - b * az) * lay, (a * az + b * ax) * lay];
    });
    this.size();
  }
  only(i) {
    this.show = this.floors.map((_, n) => i === null || n === i);
    this.size();
  }
  size() {
    let b = [1e9, 1e9, -1e9, -1e9],
      top = 0,
      low = 1e9;
    const pts = [];
    this.floors.forEach((q, i) => {
      const { f, group } = q,
        y = this.lift[i] ?? 0,
        [X, Z] = this.shift[i] ?? [0, 0];
      group.position.set(X, y, Z);
      q.mid.set((f.box[0] + f.box[2]) / 2 + X, y + 1, (f.box[1] + f.box[3]) / 2 + Z);
      q.R = Math.hypot(f.box[2] - f.box[0], f.box[3] - f.box[1], WALL) / 2 + 0.6;
      q.pts = [];
      for (const x of [0, 2])
        for (const z of [1, 3]) {
          q.pts.push(new T.Vector3(f.box[x] + X, y - 0.24, f.box[z] + Z));
          q.pts.push(new T.Vector3(f.shell[x] + X, y + WALL, f.shell[z] + Z));
        }
      if (!this.show[i]) return;
      b = [Math.min(b[0], f.box[0] + X), Math.min(b[1], f.box[1] + Z), Math.max(b[2], f.box[2] + X), Math.max(b[3], f.box[3] + Z)];
      low = Math.min(low, y);
      top = Math.max(top, y + WALL);
      pts.push(...q.pts);
    });
    this.pts = pts;
    this.box = b;
    this.mid = new T.Vector3((b[0] + b[2]) / 2, (low + top) / 2 - 0.35, (b[1] + b[3]) / 2);
    this.radius = Math.hypot(b[2] - b[0], b[3] - b[1], top - low) / 2;
    this.lit = "";
    this.stale();
  }
  // The part of the picture each floor takes up: [left, top, right, bottom], 0 to 1.
  spots() {
    const v = new T.Vector3();
    return this.floors.map((q, i) => {
      if (!this.show[i]) return null;
      let r = [9, 9, -9, -9];
      for (const p of q.pts) {
        v.copy(p).project(this.cam);
        const x = (v.x + 1) / 2,
          y = (1 - v.y) / 2;
        r = [Math.min(r[0], x), Math.min(r[1], y), Math.max(r[2], x), Math.max(r[3], y)];
      }
      return r;
    });
  }

  // Sky light: how much open sky each spot sees over the walls and furniture around it, at four heights.
  shade(f, blocks = f.blocks) {
    const b = [f.box[0] - RIM, f.box[1] - RIM, f.box[2] + RIM, f.box[3] + RIM],
      w = b[2] - b[0],
      d = b[3] - b[1],
      px = Math.max(0.03, Math.max(w, d) / 640),
      W = Math.ceil(w / px),
      D = Math.ceil(d / px),
      a = new Uint8Array(W * D);
    for (const [x0, z0, x1, z1, h] of blocks) {
      const v = Math.round(clamp(h / 1.6) * 255),
        i0 = clamp(Math.round((x0 - b[0]) / px), 0, W),
        i1 = clamp(Math.round((x1 - b[0]) / px), 0, W),
        j0 = clamp(Math.round((z0 - b[1]) / px), 0, D),
        j1 = clamp(Math.round((z1 - b[1]) / px), 0, D);
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (a[j * W + i] < v) a[j * W + i] = v;
    }
    const t = new T.DataTexture(a, W, D, T.RedFormat, T.UnsignedByteType);
    t.minFilter = t.magFilter = T.LinearFilter;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    const out = new T.WebGLRenderTarget(W, D, { type: T.UnsignedByteType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    const m = this.aoMat;
    m.uniforms.h.value = t;
    m.uniforms.m.value.set(w, d);
    this.blit(m, out);
    t.dispose();
    out.box = new T.Vector4(b[0], b[1], w, d);
    return out;
  }
  blit(mat, to) {
    const r = this.r,
      tone = r.toneMapping;
    this.quad.material = mat;
    r.setRenderTarget(to);
    r.clear();
    r.render(this.pass, this.flat);
    r.setRenderTarget(null);
    r.toneMapping = tone;
  }

  // Walls between you and a room come down; the ones behind it stay up. "snap" skips the movement.
  walls(snap, dt = 0.016) {
    const p = this.cam.position;
    let moving = false;
    this.floors.forEach((q, n) => {
      const y = p.y - this.lift[n],
        px = p.x - this.shift[n][0],
        pz = p.z - this.shift[n][1];
      const aims = q.f.walls.map((w) => {
        if (this.mode === "full") return WALL;
        if (this.mode === "low") return Math.max(1.05, w.min ?? 0);
        const dx = px - w.gx,
          dz = pz - w.gz,
          l = Math.hypot(dx, dz),
          side = dx * w.nx + dz * w.nz,
          c = Math.abs(side) / l,
          far = side > 0 ? w.left : w.right,
          near = (side > 0 ? w.right : w.left) < 0;
        let to = WALL;
        if (far >= 0) {
          to = WALL + ((near ? 0.32 : 0.62) - WALL) * ease(0.16, 0.5, c);
          if (!near) to = Math.min(to, 1.5);
          to = Math.max(to, w.min ?? 0);
        }
        return to < 1.9 ? to + (1.9 - to) * ease(1.05, 1.32, Math.atan2(y - 1, l)) : to;
      });
      // A door is never taller than the wall it hangs in.
      q.f.walls.forEach((w, i) => {
        const to = w.follow === undefined ? aims[i] : Math.min(aims[i], aims[w.follow]),
          v = snap ? to : q.now[i] + (to - q.now[i]) * (1 - Math.exp(-dt * 9)),
          done = Math.abs(v - to) < 0.004;
        if (!done) moving = true;
        q.now[i] = done ? to : v;
        q.cuts[i >> 2].setComponent(i & 3, q.now[i]);
      });
    });
    return moving;
  }
  // The lamp stays put beside the camera, as if the model were turning on a table.
  // In a room of the 3D view it hangs where `lamp` says instead, or the shadows would run around whoever looks around.
  light(jx = 0, jy = 0, lamp = this.lamp) {
    const p = this.cam.position,
      az = (lamp ?? Math.atan2(p.x - this.target.x, p.z - this.target.z)) + 0.4 + jx,
      el = 1 + jy;
    this.ray.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  }
  // How much of the shadows is soft: 1 in a room of the 3D view, 0 everywhere else, and between them on the way.
  get softness() {
    return this.softly.uSoft.value;
  }
  set softness(v) {
    this.softly.uSoft.value = v;
  }
  // Draws one floor, with all its walls up, from many points of the sun, side by side in one picture of depths. On the way into a room a few
  // points at a time, or a slow phone would stop for a moment.
  soften(level, lamp, first = 0, end = SUNS) {
    const r = this.r,
      q = this.floors[level],
      { depth } = this.kit(level),
      [solid] = q.meshes,
      mat = solid.material,
      across = Math.sqrt(SUNS),
      { uSun, uSuns, uReach } = this.softly,
      near = 28 - q.R,
      far = 32 + q.R,
      cam = new T.OrthographicCamera(-q.R, q.R, q.R, -q.R, near, far);
    if (!this.suns) {
      const w = this.tile * across;
      this.suns = new T.WebGLRenderTarget(w, w, { format: T.RedFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
      const map = new T.DepthTexture(w, w, T.UnsignedShortType);
      map.compareFunction = T.LessEqualCompare;
      map.minFilter = map.magFilter = T.LinearFilter;
      this.suns.depthTexture = map;
      uSuns.value = map;
    }
    // As far apart as the ones of a picture at rest, and as far off the surface as the other shadows.
    uReach.value.set(3 / (this.tile * across), 0.024 / (far - near));
    cam.layers.set(1);
    solid.layers.enable(1);
    solid.material = depth;
    this.floors.forEach((o, n) => {
      o.group.visible = n === level;
    });
    q.now.forEach((_, i) => q.cuts[i >> 2].setComponent(i & 3, WALL));
    r.setRenderTarget(this.suns);
    if (!first) r.clear();
    uSun.value.forEach((m, i) => {
      if (i < first || i >= end) return;
      const a = i * 2.4,
        d = Math.sqrt((i + 0.5) / SUNS) * SPREAD,
        [x, y] = [i % across, Math.floor(i / across)];
      this.light(Math.cos(a) * d * 1.5, Math.sin(a) * d, lamp);
      cam.position.copy(q.mid).addScaledVector(this.ray, 30);
      cam.lookAt(q.mid);
      cam.updateMatrixWorld();
      this.suns.viewport.set(x * this.tile, y * this.tile, this.tile, this.tile);
      r.setRenderTarget(this.suns);
      r.render(this.scene, cam);
      // From a point of the floor to its place in the picture.
      const half = 0.5 / across;
      m.set(half, 0, 0, (x + 0.5) / across, 0, half, 0, (y + 0.5) / across, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
        .multiply(cam.projectionMatrix)
        .multiply(cam.matrixWorldInverse)
        .multiply(q.group.matrixWorld);
    });
    r.setRenderTarget(null);
    q.now.forEach((v, i) => q.cuts[i >> 2].setComponent(i & 3, v));
    solid.material = mat;
    this.light();
    this.stale();
  }
  // Each floor gets its own light, so that a raised floor does not leave the one below in the dark.
  draw(to = null) {
    if (!to && this.fine) return this.drawFine();
    const r = this.r,
      seen = this.show.filter(Boolean).length,
      cam = this.sun.shadow.camera;
    r.setRenderTarget(to);
    r.clear();
    this.floors.forEach((q, i) => {
      if (!this.show[i]) return;
      this.floors.forEach((o, n) => {
        o.group.visible = n === i;
      });
      if (q.well) q.well.visible = !(i > 0 && this.show[i - 1] && this.lay < 0.5);
      this.sun.position.copy(q.mid).addScaledVector(this.ray, 30);
      this.sun.target.position.copy(q.mid);
      this.sun.target.updateMatrixWorld();
      if (cam.right !== q.R) {
        cam.left = cam.bottom = -q.R;
        cam.right = cam.top = q.R;
        cam.near = 1;
        cam.far = 60;
        cam.updateProjectionMatrix();
      }
      // With one floor on show, moving closer or sideways leaves the shadows as they were.
      const key = seen > 1 ? "" : `${i} ${this.ray.x.toFixed(5)} ${this.ray.y.toFixed(5)} ${q.now.map((v) => v.toFixed(3)).join()}`;
      r.shadowMap.needsUpdate = !key || key !== this.lit;
      this.lit = key;
      const down = i ? ease(0.6, 1, this.lay) : this.show[0] ? 1 : 0;
      this.ground.visible = this.soft.visible = down > 0.01;
      if (down > 0.01) {
        const gy = this.home.house ? -0.402 : -0.241,
          [x, z, w, d] = q.under.box.toArray(),
          [X, Z] = this.shift[i],
          u = this.soft.material.uniforms;
        this.ground.position.set(q.mid.x, gy, q.mid.z);
        this.ground.scale.set(q.R * 5, 1, q.R * 5);
        this.ground.material.opacity = 0.2 * down;
        this.soft.position.set(x + w / 2 + X, gy + 0.002, z + d / 2 + Z);
        this.soft.scale.set(w, 1, d);
        u.uAO.value = q.under.texture;
        u.uK.value = 0.62 * down;
      }
      r.render(this.scene, this.cam);
    });
    r.setRenderTarget(null);
  }

  // As light first and then as colours, like the averaged pictures. Straight to the screen glass and water come out in another colour, which
  // would change with every start and stop. That is hard to see from outside, but not in a room.
  drawFine() {
    const { width, height } = this.r.domElement;
    if (this.glow?.width !== width || this.glow.height !== height) {
      this.glow?.dispose();
      this.glow = new T.WebGLRenderTarget(width, height, { type: T.HalfFloatType, samples: 4 });
    }
    this.draw(this.glow);
    this.toScreen(this.glow.texture);
  }
  // Puts a picture made of light on the screen, over the live one from before while it fades in.
  toScreen(light, k = 1) {
    const u = this.outMat.uniforms;
    u.a.value = light;
    u.b.value = this.kept;
    u.k.value = this.kept ? k : 1;
    this.quad.material = this.outMat;
    this.r.setRenderTarget(null);
    this.r.clear();
    this.r.render(this.pass, this.flat);
  }
  // A frame that keeps getting better: many slightly different suns and camera positions, averaged.
  stale() {
    this.n = 0;
  }
  refine(w, h, most = 40) {
    if (this.lost || this.n >= most) return false;
    const mk = (deep) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: deep });
    if (!this.acc || this.acc[0].width !== w || this.acc[0].height !== h) {
      this.acc?.forEach((t) => t.dispose());
      this.one?.dispose();
      this.acc = [mk(false), mk(false)];
      this.one = mk(true);
      this.n = 0;
    }
    const i = this.n++,
      hal = (n, b) => {
        let f = 1,
          v = 0;
        for (n++; n; n = Math.floor(n / b)) v += (f /= b) * (n % b);
        return v;
      },
      a = hal(i, 2) * Math.PI * 2,
      // The soft shadows of a room have all of the sun in them already.
      q = this.softness ? 0 : Math.sqrt(hal(i, 3)) * SPREAD;
    this.cam.setViewOffset(w, h, hal(i, 5) - 0.5, hal(i, 7) - 0.5, w, h);
    this.light(Math.cos(a) * q * 1.5, Math.sin(a) * q);
    this.softly.uTurn.value = i * 2.4;
    this.draw(this.one);
    this.softly.uTurn.value = 0;
    this.cam.clearViewOffset();
    this.light();
    const [x, y] = this.acc;
    this.addMat.uniforms.a.value = x.texture;
    this.addMat.uniforms.b.value = this.one.texture;
    this.addMat.uniforms.k.value = 1 / (i + 1);
    this.blit(this.addMat, y);
    this.acc = [y, x];
    return true;
  }
  // Keep the live picture, to fade from.
  hold(w, h) {
    if (!this.kept || this.kept.image.width !== w || this.kept.image.height !== h) {
      this.kept?.dispose();
      this.kept = new T.FramebufferTexture(w, h);
      this.kept.needsUpdate = true;
    }
    this.draw();
    this.r.copyFramebufferToTexture(this.kept);
  }
  present(k = 1) {
    if (this.lost || !this.acc) return;
    this.toScreen(this.acc[0].texture, k);
  }
  // The way to look from a compass direction (0 north, 90 east), and what is to the right in that picture.
  way(deg) {
    const [nx, nz] = this.home.north,
      a = (deg * Math.PI) / 180;
    return Math.atan2(nx * Math.cos(a) - nz * Math.sin(a), nz * Math.cos(a) + nx * Math.sin(a));
  }
  static right(az) {
    return [Math.cos(az), -Math.sin(az)];
  }
  // Where to stand: from a compass direction (0 north, 90 east), at a height, as close as fits the frame.
  aim(deg, el, aspect, o = {}) {
    return this.frame(this.way(deg), el, aspect, o);
  }
  // With `round` it fits from every side at once, for a home that turns by itself around its middle.
  frame(az, el, aspect, { fill = 0.92, tall = fill, rise = 0, fov = 26, round = false } = {}) {
    const c = this.cam;
    c.fov = fov;
    c.aspect = aspect;
    c.near = 0.5;
    c.far = 200;
    c.updateProjectionMatrix();
    const dir = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)),
      v = new T.Vector3(),
      t = this.mid.clone(),
      turned = (p, i) =>
        p
          .clone()
          .sub(this.mid)
          .applyAxisAngle(this.cam.up, (i * Math.PI) / 12)
          .add(this.mid),
      pts = round ? this.pts.flatMap((p) => Array.from({ length: 24 }, (_, i) => turned(p, i))) : this.pts;
    let dist = this.radius * 4;
    for (let n = 0; n < 14; n++) {
      c.position.copy(t).addScaledVector(dir, dist);
      c.lookAt(t);
      c.updateMatrixWorld();
      let x0 = 9,
        x1 = -9,
        y0 = 9,
        y1 = -9;
      for (const p of pts) {
        v.copy(p).project(c);
        x0 = Math.min(x0, v.x);
        x1 = Math.max(x1, v.x);
        y0 = Math.min(y0, v.y);
        y1 = Math.max(y1, v.y);
      }
      const k = Math.max((x1 - x0) / 2 / fill, (y1 - y0) / 2 / tall),
        hh = Math.tan((fov * Math.PI) / 360) * dist,
        right = new T.Vector3().setFromMatrixColumn(c.matrixWorld, 0),
        up = new T.Vector3().setFromMatrixColumn(c.matrixWorld, 1);
      t.addScaledVector(right, ((x0 + x1) / 2) * hh * aspect).addScaledVector(up, ((y0 + y1) / 2 - rise) * hh);
      dist *= 1 + (k - 1) * 0.9;
    }
    if (round) {
      // The same picture, but looking at a point above or below the middle, so that turning does not carry the home away.
      const along = ((this.mid.x - t.x) * dir.x + (this.mid.z - t.z) * dir.z) / Math.cos(el) ** 2;
      t.set(this.mid.x, t.y + dir.y * along, this.mid.z);
      dist -= along;
    }
    this.target.copy(t);
    c.position.copy(t).addScaledVector(dir, dist);
    c.lookAt(t);
    c.updateMatrixWorld();
    this.dist = dist;
    this.light();
    this.stale();
    return this;
  }
  // The fixed pictures. A home with several floors is set out side by side, first floor on the left; "all" shows the floors above each other.
  pose(k, deg, aspect) {
    const az = this.way(deg);
    this.lamp = null;
    this.softness = 0;
    this.mode = "cut";
    this.only(null);
    if (!this.many) {
      this.spread(0);
      this.frame(az, 0.8, aspect, { fill: 0.9 });
    } else if (k === "all") {
      this.spread(2.1);
      this.frame(az, 0.56, aspect, { fill: 0.9, tall: 0.87, rise: 0.03 });
    } else {
      this.spread(0, 1, Stage.right(az));
      this.frame(az, 0.86, aspect, { fill: 0.93, tall: 0.76, rise: 0.02 });
    }
    this.walls(true);
  }
  // A picture from inside a room, with its floor alone and all walls up, or another floor would show through the windows.
  // Every other picture starts with pose() or the 3D view, which set all of this again.
  enter(level, { from, at }, fov, aspect) {
    this.lamp = null;
    this.softness = 0;
    this.mode = "full";
    this.spread(0);
    this.only(level);
    const c = this.cam,
      y = this.lift[level],
      [X, Z] = this.shift[level];
    Object.assign(c, { fov, aspect, near: 0.05, far: 200 });
    c.updateProjectionMatrix();
    c.position.set(from[0] + X, from[1] + y, from[2] + Z);
    this.target.set(at[0] + X, at[1] + y, at[2] + Z);
    c.lookAt(this.target);
    c.updateMatrixWorld();
    this.light();
    this.walls(true);
  }
  resize(w, h, dpr = 1) {
    this.r.setPixelRatio(dpr);
    this.r.setSize(w, h, false);
    this.stale();
  }
}

// A room of soft boxes, only ever seen as reflections.
function studio() {
  const s = new T.Scene(),
    b = new T.BoxGeometry(1, 1, 1),
    put = (c, k, x, y, z, w, h, d) => {
      const m = new T.Mesh(b, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(x, y, z);
      m.scale.set(w, h, d);
      s.add(m);
    };
  put("#d9d4cc", 0.55, 0, 4, 0, 20, 14, 20);
  put("#fff6e8", 9, 2, 10.4, -1, 8, 0.2, 6);
  put("#eaf2ff", 5, -9.4, 5, 2, 0.2, 6, 8);
  put("#fff1df", 3.5, 9.4, 4, -3, 0.2, 5, 5);
  put("#e8d9c2", 0.8, 0, -2.6, 0, 20, 0.2, 20);
  return s;
}
