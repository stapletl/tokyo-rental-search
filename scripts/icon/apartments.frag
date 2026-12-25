// The building on the app's icon: two floors of rented flats with an outside stair, as there are all over Tokyo. It is a model made
// of rounded shapes, with the light around it. Each pass follows one path of light per pixel; `draw.mts` averages thousands of them.
// Lengths are those of a toy about 2 wide. y is up, and the doors face +z.
// `draw.mts` puts the version line above this, and TAB for a browser tab: fewer and bigger parts, and nothing around the building.
precision highp float;
precision highp int;
uniform sampler2D uSum;
uniform vec2 uSize;
uniform int uPass;
uniform vec3 uEye, uAim;
uniform float uZoom;
out vec4 result;

// ---- random numbers ----
uint seed;
float rnd() {
  seed = seed * 747796405u + 2891336453u;
  uint w = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u;
  return float((w >> 22u) ^ w) / 4294967296.;
}
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float hash(vec3 p) { return hash(p.xy + p.z * 17.17); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  vec2 e = vec2(0, 1);
  return mix(mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y),
             mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + e.yyy), f.x), f.y), f.z);
}

// ---- shapes: the distance from a point to each ----
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float pill(vec3 p, vec3 a, vec3 b, float r) { vec3 d = b - a, q = p - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - r; }
float puck(vec3 p, float R, float h, float r) { vec2 q = vec2(length(p.xz) - R, abs(p.y) - h) + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
// A flat outline given a thickness, with a round edge
float thick(float d, float z, float h, float r) { vec2 q = vec2(d, abs(z) - h) + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
// Where a point is from the nearest of a row of copies, numbered lo to hi
float rep(float x, float s, float lo, float hi) { return x - s * clamp(floor(x / s + .5), lo, hi); }

// A colour, and above it what else there is to a surface. The light washes colours out, so the orange here is darker than the one that
// it should look like: --fire of the site.
const int GLOW = 1 << 24, MOTTLE = 2 << 24, GROUND = 3 << 24;
const int WHITE = 0xfffaf2, TEAL = 0x17807f, STEEL = 0x2f9793, TIMBER = 0xa8744a, LAMP = 0xffb84d,
#ifdef TAB
          ORANGE = 0xb65000, CREAM = 0xf0cd9c; // so that the walls do not fade on a white tab
#else
          ORANGE = 0xc45600, CREAM = 0xffecd2, PAVING = 0xaaa9a7, CONCRETE = 0x8f8d8a, SILVER = 0xd5dadd, DARK = 0x4d565c, GRASS = 0x5c8450, SOIL = 0x8f8579,
          BLOSSOM = 0xffb3c8, BARK = 0x7a5138;
#endif
struct Hit { float d; int colour; float gloss; };
void put(inout Hit h, float d, int colour, float gloss) { if (d < h.d) h = Hit(d, colour, gloss); }
void put(inout Hit h, float d, int colour) { put(h, d, colour, .45); }

// ---- the roof: two flat slopes that meet over the x axis, `run` wide each and `end` long to either side ----
void roof(vec3 p, float run, float end, float ridge, float slope, inout Hit h) {
  float near = box(p - vec3(0, ridge - .3, 0), vec3(end + .1, .5, run + .1), .05);
  if (near > .2) { put(h, near, ORANGE); return; }
  // t: down from the ridge, n: height over the slope
  float t = abs(p.z), n = (p.y - ridge + slope * min(t, run)) * inversesqrt(1. + slope * slope), side = abs(p.x) - end;
#ifdef TAB
  const float R = .05;
  float top = n - .03;
#else
  const float R = .024;
  float row = fract(t / .15), top = n - .032 * row * smoothstep(1., .8, row); // thin tiles, each row over the next
#endif
  put(h, smax(smax(top, -n - .06, .02), max(side, (t - run) * .95), .03) * .5, ORANGE, .3);
  put(h, smax(max(n + .05, -n - .1), max(side + .04, t - run + .04), .02) * .8, TIMBER);
  put(h, box(p - vec3(0, ridge + R, 0), vec3(end + .02, R, R + .04), .02), ORANGE, .3);
  put(h, pill(p, vec3(-end - .01, ridge + R * 2., 0), vec3(end + .01, ridge + R * 2., 0), R * .8), ORANGE, .3);
}

#ifdef TAB
void scene(vec3 p, inout Hit h) {
  const float D = .5;
  vec3 b = p - vec3(-.27, 0, -.1), f = b - vec3(0, 0, D);
  put(h, box(b - vec3(0, .92, 0), vec3(1., .92, D), .04), CREAM, .6);
  roof(b, .9, 1.17, 2.18, .5, h);
  // Three flats on each floor
  vec3 u = vec3(rep(f.x, .64, -1., 1.), f.y - .92 * step(.9, f.y), f.z);
  put(h, box(u - vec3(-.12, .33, 0), vec3(.16, .3, .04), .02), TEAL);
  put(h, box(u - vec3(.2, .4, 0), vec3(.075, .12, .04), .02), 0xffa726 | GLOW);
  put(h, box(f - vec3(0, .86, .2), vec3(1.06, .06, .22), .02), WHITE); // no railing: at this size it only smears the doors
  // An open stair, in big steps
  vec3 s = f - vec3(1.12, .86, .22);
  for (float i = 0.; i < 5.; i++) put(h, box(s - vec3(.15 * i, -.02 - .18 * i, 0), vec3(.13, .1, .18), .02), STEEL);
  put(h, pill(s, vec3(-.02, -.1, 0), vec3(.6, -.78, 0), .1), STEEL);
}
#else
// ---- around the building ----
// A cushion of round tufts
float tufts(vec3 p, float d, float size) {
  if (d > .16) return d - .06;
  vec3 q = p / size, i = floor(q);
  float sum = 0.;
  for (int k = 0; k < 27; k++) {
    vec3 c = i + vec3(k % 3, k / 3 % 3, k / 9) - 1., o = q - c - .2 - .6 * vec3(hash(c), hash(c + 31.), hash(c + 67.));
    sum += exp(-16. * dot(o, o));
  }
  return (d - size * (.3 + .75 * log(sum + 1e-9) / 16.)) * .55;
}
void plot(vec3 p, inout Hit h) {
  vec3 q = p - vec3(0, 0, .1);
  put(h, puck(q + vec3(0, .085, 0), 1.68, .085, .06), GRASS | MOTTLE, .8);
  put(h, puck(q + vec3(0, .2, 0), 1.61, .08, .06), SOIL, .7);
  // Paved up to the edge, but for a bed with a cherry tree
  put(h, smax(puck(q, 1.6, .022, .012), -box(p.xz - vec2(1.4, -.72), vec2(.62), .2), .02), PAVING, .8);
  const float BIG = .86;
  vec3 t = (p - vec3(1.27, 0, -.5)) / BIG;
  float trunk = smin(pill(t, vec3(0, -.05, 0), vec3(.02, .55, 0), .055), pill(t, vec3(.02, .5, 0), vec3(-.16, .85, .06), .035), .05);
  put(h, smin(trunk, pill(t, vec3(.02, .5, 0), vec3(.16, .85, 0), .035), .05) * BIG, BARK);
  float crown = smin(length(t - vec3(.0, 1.1, 0)) - .33, smin(length(t - vec3(-.2, .92, .06)) - .2, length(t - vec3(.2, .9, .08)) - .2, .1), .1);
  put(h, tufts(t, crown, .22) * BIG, BLOSSOM, .7);
}

// ---- the building ----
void scene(vec3 p, inout Hit h) {
  plot(p, h);
  float near = box(p - vec3(.05, 1.1, .0), vec3(1.55, 1.15, 1.15), .05);
  if (near > .25) { put(h, near, WHITE); return; }
  const float W = .92, D = .58, DECK = .86; // half the width and depth, and how high the walkway is
  vec3 b = p - vec3(-.25, 0, -.2), f = b - vec3(0, 0, D); // from the middle of the building, and of its front
  put(h, max(box(b - vec3(0, 1.05, 0), vec3(W, 1.05, D), .03), (b.y - 2. + abs(b.z) * .4) * .9), CREAM, .6);
  roof(b, 1., W + .14, 2.05, .4, h);
  put(h, box(b - vec3(.05, .035, .2), vec3(W + .1, .045, D + .2), .015), CONCRETE, .8);

  // Three flats on each floor: door with handle and letter slot, lamp, and a kitchen window with bars
  float up = step(DECK, f.y);
  vec3 u = vec3(rep(f.x, .6, -1., 1.), f.y - .08 - (DECK - .045) * up, f.z);
  put(h, max(abs(.3 - abs(u.x)) + .012, u.z - .15), WHITE); // no steps past the next flat, which this one knows nothing of
  put(h, box(u - vec3(-.12, .32, 0), vec3(.15, .32, .035), .015), WHITE);
  put(h, box(u - vec3(-.12, .31, 0), vec3(.12, .295, .048), .01), TEAL);
  put(h, pill(u, vec3(-.03, .31, .075), vec3(-.085, .31, .075), .012), SILVER, .15);
  put(h, box(u - vec3(-.028, .31, .055), vec3(.013, .035, .02), .006), SILVER, .15);
  put(h, box(u - vec3(-.14, .43, .048), vec3(.05, .011, .008), .003), SILVER, .15);
  put(h, box(u - vec3(-.12, .69, .03), vec3(.04, .025, .04), .015), LAMP | GLOW);
  vec3 w = u - vec3(.17, .45, 0);
  put(h, thick(box(w.xy, vec2(.125, .115), .015), w.z, .035, .01), SILVER, .3);
  put(h, thick(box(w.xy, vec2(.105, .095), .01), w.z, .04, .004), LAMP | GLOW);
  put(h, box(vec3(rep(w.x, .042, -2., 2.), w.y, w.z - .062), vec3(.0065, .12, .0065), .003), WHITE, .3);
  put(h, box(vec3(w.x, abs(w.y) - .1, w.z - .055), vec3(.115, .007, .012), .003), WHITE, .3);
  if (up > .5) { // a water heater
    put(h, box(u - vec3(.17, .19, .035), vec3(.06, .1, .035), .012), WHITE);
    put(h, box(u - vec3(.17, .245, .072), vec3(.035, .012, .006), .003), DARK);
  } else { // the outside part of an air conditioner
    vec3 a = u - vec3(.17, .12, .09);
    put(h, box(a, vec3(.115, .1, .055), .015), WHITE);
    vec2 fan = a.xy + vec2(.022, 0);
    put(h, thick(length(fan) - .078, a.z - .055, .006, .003), DARK, .6);
    put(h, thick(max(length(fan) - .078, abs(rep(fan.y, .034, -2., 2.)) - .0065), a.z - .062, .005, .002) * .9, WHITE);
  }

  // Walkway and its railing, which goes round the end and on down the stair
  const float END = W + .12, RAIL = 1.2, OUT = .36;
  put(h, box(f - vec3(.05, DECK - .035, .185), vec3(W + .07, .035, .205), .015), WHITE);
  put(h, box(vec3(abs(f.x - .05) - W - .035, f.y - .41, f.z - OUT + .01), vec3(.026, .41, .026), .008), STEEL);
  put(h, pill(f, vec3(-W, RAIL, OUT), vec3(END, RAIL, OUT), .021), STEEL);
  put(h, pill(f, vec3(-W, RAIL, OUT), vec3(-W, RAIL, 0), .021), STEEL);
  put(h, box(vec3(rep(f.x - .06, .163, -6., 6.), f.y - RAIL + .17, f.z - OUT), vec3(.014, .17, .014), .005), STEEL);
  put(h, box(vec3(f.x + W, f.y - RAIL + .17, rep(f.z - .1, .13, 0., 1.)), vec3(.014, .17, .014), .005), STEEL);
  // Stair
  const vec2 STEP = vec2(.084, -.1075);
  vec3 s = vec3(f.x - END, f.y - DECK, f.z - .19);
  float first = floor((s.x / STEP.x + s.y / STEP.y) * .5 - .5);
  for (float k = -1.; k < 3.; k++) {
    float i = clamp(first + k, 0., 6.);
    put(h, box(s - vec3((i + .5) * STEP.x, (i + 1.) * STEP.y - .012, 0), vec3(.056, .014, .155), .006), WHITE);
  }
  vec3 side = vec3(s.xy, abs(s.z) - (OUT - .19));
  float lean = STEP.y / STEP.x, foot = 7.8 * STEP.x, high = RAIL - DECK;
  put(h, pill(side, vec3(0, -.05, 0), vec3(foot, foot * lean, 0), .028), STEEL);
  put(h, pill(side, vec3(0, high, 0), vec3(foot, high + foot * lean, 0), .021), STEEL);
  float post = foot / 4. * clamp(floor(s.x / foot * 4. + .5), 0., 4.);
  put(h, pill(side, vec3(post, post * lean, 0), vec3(post, high + post * lean, 0), .015) * .8, STEEL);

  // The end of the building
  vec3 e = vec3(-b.z, b.y - .5 - .82 * step(.92, b.y), b.x - W);
  put(h, thick(box(e.xy, vec2(.2, .16), .02), e.z, .035, .012), SILVER, .3);
  put(h, thick(box(e.xy, vec2(.175, .135), .01), e.z, .04, .004), LAMP | GLOW);
  put(h, box(e, vec3(.012, .14, .05), .005), SILVER, .3);
}
#endif

Hit map(vec3 p) {
  Hit h = Hit(1e3, 0, .5);
  scene(p, h);
#ifndef TAB
  put(h, p.y + .28, GROUND, 1.);
#endif
  return h;
}
vec3 normalAt(vec3 p) {
  vec2 e = vec2(1, -1) * .0006;
  return normalize(e.xyy * map(p + e.xyy).d + e.yyx * map(p + e.yyx).d + e.yxy * map(p + e.yxy).d + e.xxx * map(p + e.xxx).d);
}
bool march(vec3 o, vec3 d, float far, out float t, out Hit h) {
  t = .002;
  for (int i = 0; i < 260; i++) {
    h = map(o + d * t);
    if (h.d < .0004 * (1. + t * .1)) return true;
    t += h.d * .92;
    if (t > far) return false;
  }
  return false;
}

// ---- light ----
vec3 rgb(int c) { return pow(vec3(c >> 16 & 255, c >> 8 & 255, c & 255) / 255., vec3(2.2)); }
const float TURN = 6.2831853;
const vec3 SUN = normalize(vec3(-.62, 1.05, .8)), SUNLIGHT = vec3(2.5, 2.2, 1.8);
vec3 sky(vec3 d) {
  vec3 c = mix(vec3(.62, .66, .74), vec3(.95, 1., 1.1), smoothstep(-.2, .9, d.y));
  c += vec3(1.5, 1.35, 1.15) * smoothstep(.75, .95, dot(d, normalize(vec3(.9, .7, .9)))) * .7; // a soft lamp on the right, for the shine
  return c * .55;
}
vec3 around(vec3 n, float cosine, float turn) { // a direction at an angle to n
  vec3 a = abs(n.y) < .9 ? vec3(0, 1, 0) : vec3(1, 0, 0), x = normalize(cross(a, n)), y = cross(n, x);
  float s = sqrt(max(0., 1. - cosine * cosine));
  return normalize(x * cos(turn) * s + y * sin(turn) * s + n * cosine);
}
vec3 toSun() { return around(SUN, mix(.985, 1., rnd()), TURN * rnd()); }
// The ground is one even colour with the shadow of the toy on it, so there is no horizon.
vec3 backdrop(float y) { return mix(rgb(0xd9f4ff), rgb(0x8ed8fb), y) * 1.12; }
float shade(vec3 p) {
  vec3 s = toSun(), d = around(vec3(0, 1, 0), sqrt(rnd()), TURN * rnd());
  float t;
  Hit h;
  p.y += .003;
  return .58 * (march(p, s, 8., t, h) ? 0. : 1.) + .42 * (march(p, d, 8., t, h) ? .25 : 1.);
}

vec4 trace(vec3 o, vec3 d, float y) {
  vec3 light = vec3(0), through = vec3(1);
  for (int bounce = 0; bounce < 6; bounce++) {
    float t;
    Hit h;
    if (!march(o, d, 30., t, h)) {
#ifdef TAB
      if (bounce == 0) return vec4(0);
#else
      if (bounce == 0) return vec4(backdrop(y), 1);
#endif
      light += through * sky(d);
      break;
    }
    vec3 p = o + d * t, n = normalAt(p), c = rgb(h.colour & 0xffffff);
    int kind = h.colour >> 24 << 24;
    float gloss = h.gloss;
    if (dot(n, d) > 0.) n = -n;
    if (kind == GROUND) {
      if (bounce == 0) return vec4(backdrop(y) * mix(vec3(.42, .42, .56), vec3(1), shade(p)), 1);
      c = backdrop(0.) * .7;
    }
    if (kind == MOTTLE) c *= mix(.8, 1.22, noise(p * 7.));
    if (kind == GLOW) { // what a window throws on the wall is stronger than it looks itself, or it would be plain white
      light += through * c * (bounce == 0 ? 1.05 : 2.2);
      c = vec3(.1);
      gloss = .05;
    }
    // A clear coat: at a slant more of the light bounces straight off
    float f = .04 + .96 * pow(1. - max(0., dot(n, -d)), 5.) * (1. - gloss * .8);
    o = p + n * .002;
    if (gloss < .99 && rnd() < f) {
      d = around(reflect(d, n), pow(rnd(), gloss * gloss * .5 / (1. + gloss)), TURN * rnd());
      if (dot(d, n) <= 0.) break;
      continue;
    }
    through *= c;
    vec3 s = toSun();
    float lit = dot(n, s), ts;
    Hit hs;
    if (lit > 0. && !march(o, s, 8., ts, hs)) light += through * lit * SUNLIGHT;
    d = around(n, sqrt(rnd()), TURN * rnd());
    if (bounce > 2) { float keep = max(through.r, max(through.g, through.b)); if (rnd() > keep) break; through /= keep; }
  }
  return vec4(min(light, vec3(12.)), 1);
}

void main() {
  uvec2 px = uvec2(gl_FragCoord.xy);
  seed = px.x * 1973u + px.y * 9277u + uint(uPass) * 26699u + 1u;
  rnd();
  seed ^= uint(uPass) * 7919u;
  rnd();
  vec2 shake = vec2(rnd() + rnd(), rnd() + rnd()) - 1.; // a soft edge about one pixel wide
  vec2 uv = (floor(gl_FragCoord.xy) + .5 + shake * .6) / uSize * 2. - 1.;
  vec3 z = normalize(uAim - uEye), x = normalize(cross(z, vec3(0, 1, 0))), y = cross(x, z);
  vec4 now = trace(uEye, normalize(z * uZoom + x * uv.x + y * uv.y), clamp(uv.y * .5 + .5, 0., 1.));
  if (any(isnan(now)) || any(isinf(now))) now = vec4(0);
  result = texelFetch(uSum, ivec2(gl_FragCoord.xy), 0) + now;
}
