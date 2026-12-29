// The 3D side of the page: renders the fixed photos for the details, and runs the full-screen 3D view.
import { DEGREES, roomsOf, viewsOf } from "~/domain/plans/index.ts";
import { buildHome } from "./model/house.js";
import { LENS, spotFinder } from "./model/spots.ts";
import { Stage } from "./stage.js";
import "./view3d.css";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  mix = (a, b, k) => a + (b - a) * k,
  TAU = Math.PI * 2,
  CALM = matchMedia("(prefers-reduced-motion: reduce)"),
  TOUCH = matchMedia("(hover: none)").matches;
/** How many pictures are averaged into a smooth one. The browser tests draw without a graphics card, where each takes seconds, so they make do with a few. */
const SAMPLES = import.meta.env.MODE === "test" ? { quick: 1, best: 2, still: 2 } : TOUCH ? { quick: 4, best: 20, still: 24 } : { quick: 5, best: 32, still: 48 };
/** How many finished pictures are kept, for homes that are opened again. One takes 3 to 4 MB, and a home has 6 to 11. */
const KEPT = TOUCH ? 12 : 36;
/** How long the search for a place to stand in a room may go on before the page gets its turn, in milliseconds. */
const SLICE = 8;
const ico = (d, w = 2) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// The sides with a button. A photo can also be taken from a corner, and then the view opens there with no button pressed.
const SIDES = ["n", "e", "s", "w"];
const EL = 0.8,
  EL_STACK = 0.64,
  GAP = 2.1,
  NEAR = 1.8;

export function create3D({ model, title, onDetails, words }) {
  // One drawing surface for everything: browsers only allow a few at a time, and the map already has one.
  const canvas = document.createElement("canvas");
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  canvas.setAttribute("aria-label", words.canvas);
  let stage;
  try {
    stage = new Stage(canvas, { small: TOUCH });
  } catch (e) {
    e.no3d = true;
    throw e;
  }
  const homes = new Map(),
    built = (id) => {
      let h = homes.get(id);
      if (!h) {
        h = buildHome(model(id));
        homes.set(id, h);
        if (homes.size > (TOUCH ? 4 : 12)) homes.delete(homes.keys().next().value);
      }
      return h;
    };
  let loaded = null;
  const use = (id) => {
    if (loaded !== id || stage.home !== built(id)) {
      stage.load(built(id));
      loaded = id;
    }
  };

  // ---- fixed photos ----
  const albums = new Map();
  let job = 0;
  // In the order of the gallery: the rooms, then the home from outside.
  const shotsOf = (plan, many) => [
    ...roomsOf(plan).map(({ k, level, room }) => ({ k, level, room })),
    ...viewsOf(plan).map((k) => ({ k, deg: DEGREES[k] })),
    ...(many ? [{ k: "all", deg: 150 }] : []),
  ];
  const paint = (s, many) => {
    const c = s.canvas,
      x = c.getContext("2d"),
      { width: w, height: h } = c,
      g = x.createRadialGradient(w / 2, h * 0.46, 0, w / 2, h * 0.46, w * 0.72);
    g.addColorStop(0, "#fbf8f3");
    g.addColorStop(0.6, "#efe9df");
    g.addColorStop(1, "#e2dacd");
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.drawImage(canvas, 0, 0, w, h);
    if (!many || s.spot) return;
    const f = Math.round(w / 38),
      stacked = s.k === "all";
    x.font = `600 ${f}px "DM Sans Variable", system-ui, sans-serif`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    stage.spots().forEach((r, i) => {
      const X = stacked ? r[2] * w + f * 2 : ((r[0] + r[2]) / 2) * w,
        Y = stacked ? ((r[1] + r[3]) / 2) * h : Math.max(f * 1.1, r[1] * h - f * 1.3);
      x.fillStyle = "#14181d";
      x.beginPath();
      x.roundRect(X - f * 1.25, Y - f * 0.8, f * 2.5, f * 1.6, f);
      x.fill();
      x.fillStyle = "#fff";
      x.fillText(`${i + 1}F`, X, Y + f * 0.06);
    });
  };
  // The pictures of the homes looked at last stay, as many as there is memory for.
  const trim = (id) => {
    let n = 0;
    for (const [key, album] of [...albums].reverse()) {
      n += album.length;
      if (n > KEPT && key !== id) albums.delete(key);
    }
  };
  // Quick versions of every photo first, then each one is finished in turn. Work is cut into slices so the page stays responsive.
  async function photos(id, on, { w = TOUCH ? 1080 : 1200, h = TOUCH ? 720 : 800, quick = SAMPLES.quick, best = SAMPLES.best } = {}) {
    const mine = ++job,
      over = () => mine !== job || open || stage.lost,
      tick = async () => {
        do await new Promise((r) => (document.hidden ? setTimeout(r, 300) : requestAnimationFrame(() => r())));
        while (document.hidden && !over());
      };
    await tick();
    if (over()) return;
    const home = built(id),
      plan = model(id),
      many = home.floors.length > 1,
      find = spotFinder(home, plan);
    // Where to stand in a room. Nothing if the page has moved on meanwhile.
    const seek = async ({ level, room }) => {
      const search = find(level, room);
      for (let from = performance.now(); ; ) {
        const { done, value } = search.next();
        if (done) return value;
        if (performance.now() - from < SLICE) continue;
        await tick();
        if (over()) return null;
        from = performance.now();
      }
    };
    let a = albums.get(id);
    if (!a) {
      a = shotsOf(plan, many).map((s) => ({ ...s, canvas: Object.assign(document.createElement("canvas"), { width: w, height: h }), n: 0 }));
      albums.set(id, a);
      trim(id);
    }
    on(a);
    for (const goal of [quick, best])
      for (const s of a) {
        if (s.n >= goal) continue;
        if (s.room !== undefined) s.spot ??= await seek(s);
        if (over()) return;
        use(id);
        stage.resize(w, h, 1);
        if (s.spot) stage.enter(s.level, s.spot, LENS, w / h);
        else stage.pose(s.k, s.deg, w / h);
        for (let i = 0; i < goal; i++) {
          stage.refine(w, h, goal);
          if (TOUCH || i % 2) {
            await tick();
            if (over()) return;
          }
        }
        stage.present();
        if (stage.r.getContext().isContextLost()) return;
        paint(s, many);
        s.n = goal;
        on(a, s);
        await tick();
      }
    if (!over()) stage.rest();
  }
  const stopPhotos = () => {
    job++;
    if (!open) stage.rest();
  };

  // ---- the 3D view ----
  const box = document.createElement("dialog");
  box.id = "tour";
  box.setAttribute("aria-labelledby", "t3-title");
  box.innerHTML = `<div class="all"><div class="sky"></div><div class="pad"><div class="names"></div></div><div class="wait"><i></i><span></span></div><p class="sr" role="status"></p>
<div class="bar3"><div class="who"><h2 id="t3-title"></h2><p id="t3-sub"></p></div><div class="acts3"><button class="b sq" data-do="full" aria-label="${words.fullScreen}" title="${words.key(words.fullScreen, "F")}" hidden>${ico('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')}</button><button class="b det" data-do="details">${words.details}</button><button class="b sq" data-do="close" aria-label="${words.close}" title="${words.key(words.closeShort, "Esc")}">${ico('<path d="M6 6l12 12M18 6L6 18"/>', 2.2)}</button></div></div>
<div class="seg storeys" role="group" aria-label="${words.floors}"></div>
<div class="side"><button class="dial" data-do="north" aria-label="${words.north}" title="${words.north}"><svg viewBox="0 0 52 52" aria-hidden="true"><g id="t3-needle"><path d="M26 9l5.500 15h-11z" fill="#e2502a"/><path d="M26 43l-5.500-15h11z" fill="currentColor" opacity=".32"/></g></svg></button><div class="zoom"><button data-do="in" aria-label="${words.zoomIn}" title="${words.key(words.zoomIn, "+")}">${ico('<path d="M12 5v14M5 12h14"/>', 2.2)}</button><button data-do="out" aria-label="${words.zoomOut}" title="${words.key(words.zoomOut, "−")}">${ico('<path d="M5 12h14"/>', 2.2)}</button></div><button class="b sq home3" data-do="home" aria-label="${words.start}" title="${words.key(words.start, "0")}">${ico('<path d="M4 11.500 12 5l8 6.500M6.500 10v9h11v-9"/>')}</button></div>
<div class="tip" aria-hidden="true"></div>
<div class="help" id="t3-help" role="region" aria-label="${words.controls}" hidden><div class="hh">${words.controls}<button class="shut" data-do="help" aria-label="${words.closeControls}">${ico('<path d="M6 6l12 12M18 6L6 18"/>', 2.2)}</button></div>${(TOUCH
    ? ["touch", "walls"]
    : ["mouse", "keyboard", "walls"]
  )
    .map((k) => words.help[k])
    .map(([h, rows]) => `<h3>${h}</h3><dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>`)
    .join("")}</div>
<div class="deck"><div class="seg" role="group" aria-label="${words.viewFrom}"><span class="from">${words.from}</span>${SIDES.map((k) => [
    k,
    words.sides[k].letter,
    words.fromSide(words.sides[k].name),
  ])
    .map(([k, letter, from]) => `<button data-side="${k}" aria-pressed="false" aria-label="${from}" title="${words.key(from, k.toUpperCase())}">${letter}</button>`)
    .join(
      "",
    )}<button data-side="t" aria-pressed="false" title="${words.key(words.above, "T")}">${words.top}</button></div><div class="seg" role="group" aria-label="${words.walls}"><span>${words.walls}</span>${["cut", "low", "full"].map((k) => `<button data-walls="${k}" aria-pressed="${k === "cut"}" title="${words.wallKinds[k][1]}">${words.wallKinds[k][0]}</button>`).join("")}</div><div class="seg"><button data-do="names" aria-pressed="true" title="${words.key(words.roomNames, "L")}">${words.names}</button><button data-do="spin" aria-pressed="false" title="${words.key(words.spinLong, words.space)}">${words.spin}</button><button data-do="help" aria-expanded="false" aria-controls="t3-help" aria-label="${words.controls}" title="${words.key(words.controls, "?")}">?</button></div></div><p class="fine"></p></div>`;
  const $ = (q) => box.querySelector(q),
    all = (q) => [...box.querySelectorAll(q)],
    frameBox = $(".all"),
    pad = $(".pad");
  pad.prepend(canvas);
  document.body.appendChild(box);
  $('[data-do="full"]').hidden = !document.fullscreenEnabled;
  let open = null,
    home = null,
    names = [],
    levels = [],
    raf = 0,
    last = 0,
    spin = false,
    round = false, // whether the home is as far away as it takes to fit from every side
    showNames = true,
    touched = false,
    W = 1,
    H = 1,
    still = 0,
    floor = null,
    tipT = 0,
    lostT = 0,
    free = { top: 74, low: 70 };
  let live = 1,
    ratio = 1,
    count = 0,
    spent = 0,
    dpr = 0; // live: how sharp the picture is while it moves, lowered on slow devices
  const cur = { th: 0, ph: 1, r: 10, x: 0, y: 0, z: 0, gap: 0, lay: 0 },
    goal = { ...cur };
  let fit = 10,
    centre = goal,
    start = null,
    keepSide = null,
    axis = [1, 0];
  const FOV = 30,
    tanF = Math.tan((FOV * Math.PI) / 360),
    many = () => home.floors.length > 1 && floor === null,
    ready = () => open && home && !stage.lost && box.classList.contains("on");
  const say = (text, stuck = false) => {
    $(".wait").classList.toggle("stuck", stuck);
    $(".wait span").textContent = $(".sr").textContent = text;
  };

  const apply = () => {
    const c = stage.cam,
      s = Math.sin(cur.ph),
      d = [Math.sin(cur.th) * s, Math.cos(cur.ph), Math.cos(cur.th) * s];
    stage.target.set(cur.x, cur.y, cur.z);
    c.position.set(cur.x + d[0] * cur.r, cur.y + d[1] * cur.r, cur.z + d[2] * cur.r);
    c.fov = FOV;
    c.aspect = W / H;
    c.near = Math.max(0.1, cur.r - stage.radius * 2.4 - 6);
    c.far = cur.r + stage.radius * 4 + 40;
    c.lookAt(stage.target);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    stage.light();
  };
  const wake = () => {
    still = 0;
    stage.stale();
    if (!raf && open && !stage.lost) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  function frame(now) {
    raf = 0;
    if (!open || !home || stage.lost) return;
    const gapMs = now - last,
      dt = clamp(gapMs / 1000 || 0.016, 0.004, 0.15);
    last = now;
    if (spin && !hands.size) goal.th += dt * 0.28;
    const k = 1 - Math.exp(-dt * (CALM.matches ? 60 : 11));
    let move = 0;
    for (const q in cur) {
      const d = goal[q] - cur[q];
      move = Math.max(move, Math.abs(d) * (q === "th" || q === "ph" ? 4 : 1));
      cur[q] = Math.abs(d) < 1e-4 ? goal[q] : cur[q] + d * k;
    }
    if (Math.abs(cur.gap - stage.apart) > 0.002 || Math.abs(cur.lay - stage.lay) > 0.002) stage.spread(cur.gap, cur.lay, axis);
    apply();
    const falling = stage.walls(false, dt),
      busy = move > 0.0012 || falling || spin || hands.size > 0;
    if (busy) {
      still = 0;
      stage.stale();
      if (ratio !== live) {
        ratio = live;
        size(true);
      } else if (gapMs < 400) {
        spent += gapMs;
        if (++count >= 14) {
          const each = spent / count;
          if (each > 38) live = Math.max(0.5, live * 0.8);
          else if (each < 13 && live < 1) live = Math.min(1, live * 1.12);
          count = spent = 0;
        }
      }
      stage.draw();
      tags();
      dial();
      raf = requestAnimationFrame(frame);
      return;
    }
    // At rest: sharpen up. The averaged picture fades in over the live one.
    if (still === 0) {
      count = spent = 0;
      if (ratio < 1) {
        ratio = 1;
        size(true);
      }
      stage.hold(canvas.width, canvas.height);
      tags();
      dial();
      limits();
    }
    const most = SAMPLES.still;
    stage.refine(canvas.width, canvas.height, most);
    still++;
    stage.present(clamp((still - 5) / 12, 0, 1));
    if (still < most) raf = requestAnimationFrame(frame);
  }
  function size(quiet) {
    W = frameBox.clientWidth || 1;
    H = frameBox.clientHeight || 1;
    dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt((TOUCH ? 2.2e6 : 3.4e6) / (W * H)));
    stage.resize(W, H, dpr * ratio);
    if (!quiet) wake();
  }
  // The part of the screen that is free of buttons.
  function bars() {
    const d = $(".deck"),
      s = $(".zoom");
    frameBox.style.setProperty("--deck", `${H - d.offsetTop + 8}px`);
    frameBox.style.setProperty("--head", `${$(".who").offsetTop + $(".who").offsetHeight + 10}px`);
    const row = getComputedStyle($(".side")).display === "contents",
      lv = $(".storeys"),
      over = row && !lv.hidden;
    free = { top: over ? lv.offsetTop + lv.offsetHeight + 4 : $(".who").offsetHeight + $(".who").offsetTop + 6, low: H - (row ? s.offsetTop : d.offsetTop) + 8, row };
  }
  const room = () => ({ fov: FOV, fill: free.row ? 0.94 : W < 1000 ? 0.74 : 0.8, tall: Math.max(0.45, (H - free.top - free.low) / H), rise: (free.low - free.top) / H });
  // Where the camera has to be to show the whole home from an angle, clear of the buttons.
  const whole = (th, el, round = false) => {
    stage.spread(goal.gap, goal.lay, axis);
    stage.frame(th, el, W / H, { ...room(), round });
    const t = stage.target,
      o = { r: stage.dist, x: t.x, y: t.y, z: t.z };
    stage.spread(cur.gap, cur.lay, axis);
    return o;
  };
  const measure = () => whole(goal.th, Math.PI / 2 - goal.ph);
  function best(side, snap, all = false) {
    const top = side === "t",
      th = stage.way(DEGREES[side] ?? 180),
      tall = H > W;
    if (top && many()) axis = tall ? [-Math.sin(th), -Math.cos(th)] : Stage.right(th);
    goal.lay = top && many() ? 1 : 0;
    goal.gap = many() && !top ? GAP : 0;
    const el = top ? Math.PI / 2 - 0.012 : many() ? EL_STACK : tall && W < 760 ? 1 : EL,
      v = whole(th, el, all);
    round = all;
    fit = v.r;
    centre = v;
    Object.assign(goal, v, { th: th + Math.round((goal.th - th) / TAU) * TAU, ph: Math.PI / 2 - el });
    if (snap) {
      Object.assign(cur, goal);
      stage.spread(cur.gap, cur.lay, axis);
    }
    keepSide = side;
    mark();
    wake();
  }
  // After the screen or the floors change: same angle, same closeness.
  function refit(was) {
    if (round) {
      centre = whole(goal.th, Math.PI / 2 - goal.ph, true);
      fit = centre.r;
      Object.assign(goal, centre);
      return wake();
    }
    const v = measure(),
      far = clamp((goal.r / was.r - 0.55) / 0.35, 0, 1);
    goal.r = clamp(goal.r * mix(1, v.r / was.r, far), NEAR, v.r * 1.7);
    for (const q of "xz") goal[q] = mix(goal[q], v[q], far);
    const low = floor === null ? goal.y : 0.25;
    goal.y = mix(low, v.y, far);
    fit = v.r;
    centre = v;
    within();
    wake();
  }
  // Without a side asked for, start from the one that shows the home largest on this screen.
  const roomiest = () => {
    if (home.floors.length > 1) return "s";
    let pick = "s",
      d = 1e9;
    for (const k of ["s", "e", "w", "n"]) {
      stage.aim(DEGREES[k], EL, W / H, room());
      if (stage.dist < d * 0.94) {
        d = stage.dist;
        pick = k;
      }
    }
    return pick;
  };
  const mark = () => all("[data-side]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.side === keepSide));
  const limits = () => {
    $('[data-do="in"]').setAttribute("aria-disabled", goal.r <= NEAR + 0.01);
    $('[data-do="out"]').setAttribute("aria-disabled", goal.r >= fit * 1.7 - 0.01);
  };
  const nudge = () => {
    round = false;
    if (spin) setSpin(false);
    if (keepSide) {
      keepSide = null;
      mark();
    }
    if (!touched) {
      touched = true;
      $(".tip").classList.remove("show");
    }
    limits();
  };
  const within = () => {
    const b = stage.box,
      m = 0,
      up = stage.lift.filter((_, i) => stage.show[i]);
    goal.x = clamp(goal.x, b[0] - m, b[2] + m);
    goal.z = clamp(goal.z, b[1] - m, b[3] + m);
    goal.y = clamp(goal.y, Math.min(centre.y, ...up.map((y) => y - 0.2)), Math.max(...up) + 2.6);
    goal.r = clamp(goal.r, NEAR, fit * 1.7);
    goal.ph = clamp(goal.ph, 0.012, 1.5);
  };
  // The spot under a point of the screen: on the highest floor that is there, or level with what the camera looks at.
  const under = (px, py) => {
    const c = stage.cam,
      o = c.position,
      v = o
        .clone()
        .set((px / W) * 2 - 1, 1 - (py / H) * 2, 0.5)
        .unproject(c)
        .sub(o)
        .normalize(),
      hit = (y) => {
        const t = (y - o.y) / v.y;
        return t > 0 && t < cur.r * 3 + 20 ? { x: o.x + v.x * t, y, z: o.z + v.z * t } : null;
      };
    for (let i = home.floors.length - 1; i >= 0; i--) {
      if (!stage.show[i]) continue;
      const p = hit(stage.lift[i] + 0.05),
        [X, Z] = stage.shift[i];
      if (p && home.floors[i].cover.some(([x, z, w, d]) => p.x - X > x && p.x - X < x + w && p.z - Z > z && p.z - Z < z + d)) return p;
    }
    const p = hit(goal.y) ?? { x: goal.x, y: goal.y, z: goal.z },
      b = stage.box;
    return { x: clamp(p.x, b[0] + 0.6, b[2] - 0.6), y: p.y, z: clamp(p.z, b[1] + 0.6, b[3] - 0.6) };
  };
  // Zoom towards a point on the screen: what is under the pointer stays under it. Zooming all the way out brings the home back to the middle.
  const zoom = (k, px = W / 2, py = H / 2) => {
    const r = clamp(goal.r * k, NEAR, fit * 1.7),
      q = r / goal.r,
      p = under(px, py);
    for (const a of "xyz") goal[a] = p[a] + (goal[a] - p[a]) * q;
    goal.r = r;
    if (k > 1) {
      const a = clamp((r / fit - 0.72) / 0.3, 0, 1);
      for (const c of "xyz") goal[c] = mix(goal[c], centre[c], a);
    }
    within();
    nudge();
    wake();
  };
  const turn = (dx, dy) => {
    goal.th -= dx;
    goal.ph -= dy;
    within();
    nudge();
    wake();
  };
  const pan = (dx, dy) => {
    const m = (2 * goal.r * tanF) / H,
      s = Math.sin(cur.th),
      c = Math.cos(cur.th),
      up = (dy * m) / Math.max(0.4, Math.cos(cur.ph));
    goal.x -= dx * m * c + up * s;
    goal.z -= -dx * m * s + up * c;
    within();
    nudge();
    wake();
  };
  const go = (p, r) => {
    goal.x = p.x;
    goal.y = p.y;
    goal.z = p.z;
    goal.r = r;
    within();
    nudge();
    wake();
  };
  const visit = (n) => {
    const [X, Z] = stage.shift[n.i];
    goal.ph = Math.min(goal.ph, 0.8);
    go({ x: n.x + X, y: stage.lift[n.i] + 0.25, z: n.z + Z }, clamp(Math.sqrt(n.area) * 2.9, 3.4, fit));
  };

  // ---- pointer, wheel, keys. They work on the room names too, so that a name never gets in the way ----
  const hands = new Map();
  let pinch = null,
    speed = [0, 0],
    tap = null,
    several = false;
  const grip = () => {
    const [a, b] = [...hands.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  pad.addEventListener("pointerdown", (e) => {
    if (!ready()) return;
    pad.setPointerCapture(e.pointerId);
    const { clientX: x, clientY: y } = e;
    hands.set(e.pointerId, {
      x,
      y,
      sx: x,
      sy: y,
      t: e.timeStamp,
      last: 0,
      moved: false,
      slack: e.pointerType === "mouse" ? 3 : 8,
      name: e.target.closest(".names button"),
      pan: e.button > 0 || e.shiftKey || e.ctrlKey || e.metaKey,
    });
    pad.classList.add("grab");
    speed = [0, 0];
    if (hands.size > 1) several = true;
    pinch = hands.size === 2 ? grip() : null;
    if (help()) act("help");
    goal.th = mix(goal.th, cur.th, 0.9);
    goal.ph = mix(goal.ph, cur.ph, 0.9);
    wake();
  });
  pad.addEventListener("pointermove", (e) => {
    const h = hands.get(e.pointerId);
    if (!h) return;
    const { clientX: x, clientY: y } = e;
    if (!h.moved && hands.size === 1) {
      if (Math.hypot(x - h.sx, y - h.sy) < h.slack) return;
      h.moved = true;
      h.x = x;
      h.y = y;
      h.last = e.timeStamp;
      return;
    }
    h.moved = true;
    const dx = x - h.x,
      dy = y - h.y,
      ms = Math.max(1, e.timeStamp - h.last);
    h.x = x;
    h.y = y;
    h.last = e.timeStamp;
    if (hands.size === 2 && pinch) {
      const g = grip();
      if (pinch.d > 10 && g.d > 10) zoom(pinch.d / g.d, g.x, g.y);
      let t = g.a - pinch.a;
      if (t > Math.PI) t -= TAU;
      if (t < -Math.PI) t += TAU;
      goal.th += t;
      pan(g.x - pinch.x, g.y - pinch.y);
      pinch = g;
      return;
    }
    if (hands.size > 2) return;
    if (h.pan) return pan(dx, dy);
    const s = (Math.PI * 1.15) / Math.min(W, H),
      q = clamp(ms / 40, 0.1, 1);
    turn(dx * s, dy * s * 0.8);
    speed = [mix(speed[0], (dx * s) / ms, q), mix(speed[1], (dy * s * 0.8) / ms, q)];
  });
  const lift = (e) => {
    const h = hands.get(e.pointerId);
    if (!h) return;
    hands.delete(e.pointerId);
    pinch = hands.size === 2 ? grip() : null;
    if (hands.size) {
      for (const o of hands.values()) o.moved = true;
      return wake();
    }
    pad.classList.remove("grab");
    const up = e.type === "pointerup",
      now = e.timeStamp,
      one = !several;
    several = false;
    if (up && one && !h.moved && now - h.t < 350 && e.button === 0) {
      if (h.name) visit(names[+h.name.dataset.room]);
      else if (tap && now - tap.t < 350 && Math.hypot(h.x - tap.x, h.y - tap.y) < 26) {
        go(under(h.x, h.y), Math.max(3, goal.r * 0.5));
        tap = null;
      } else tap = { t: now, x: h.x, y: h.y };
    } else {
      tap = null;
      if (up && one && h.moved && !h.pan && !CALM.matches && now - h.last < 60) turn(clamp(speed[0] * 90, -1.6, 1.6), clamp(speed[1] * 60, -0.6, 0.6));
    }
    wake();
  };
  pad.addEventListener("pointerup", lift);
  pad.addEventListener("pointercancel", lift);
  pad.addEventListener("contextmenu", (e) => e.preventDefault());
  pad.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (!ready()) return;
      const u = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1;
      if (e.shiftKey && !e.ctrlKey) return pan(-(e.deltaX || e.deltaY) * u, 0);
      zoom(Math.exp(e.ctrlKey ? clamp(e.deltaY * u, -28, 28) * 0.009 : clamp(e.deltaY * u, -240, 240) * 0.0017), e.clientX, e.clientY);
    },
    { passive: false },
  );
  box.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey) e.preventDefault();
    },
    { passive: false },
  );
  // Pinching on a trackpad in Safari.
  let was = 1;
  box.addEventListener("gesturestart", (e) => {
    e.preventDefault();
    was = 1;
  });
  box.addEventListener("gesturechange", (e) => {
    e.preventDefault();
    if (hands.size || !ready()) return;
    zoom(was / e.scale, e.clientX, e.clientY);
    was = e.scale;
  });
  box.addEventListener("keydown", (e) => {
    if (!ready() || e.altKey || e.metaKey || e.ctrlKey || (e.target.closest?.("button") && [" ", "Enter"].includes(e.key))) return;
    const k = e.key.toLowerCase(),
      A = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    if (A) {
      e.preventDefault();
      if (e.shiftKey) pan(-A[0] * 60, -A[1] * 60);
      else turn(-A[0] * 0.26, -A[1] * 0.14);
      return;
    }
    if (k === "+" || k === "=") zoom(0.8);
    else if (k === "-" || k === "_") zoom(1.25);
    else if (k === "0" || k === "r") act("home");
    else if (k === "l") act("names");
    else if (k === "?") act("help");
    else if (k === "f") act("full");
    else if (k === "a") {
      if (floor !== null) storey(null);
    } else if (k === " ") {
      e.preventDefault();
      act("spin");
    } else if ("nesw".includes(k) || k === "t") look(k);
    else if (home.floors.length > 1 && +k > 0 && +k <= home.floors.length) storey(+k - 1);
  });

  // ---- buttons ----
  const help = () => !$(".help").hidden,
    look = (side) => {
      setSpin(false);
      best(side);
    };
  function storey(i) {
    const before = measure(),
      side = keepSide;
    floor = i;
    stage.only(i);
    all("[data-floor]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.floor === String(i)));
    tagSetup();
    if (side) return best(side);
    goal.gap = many() ? GAP : 0;
    goal.lay = 0;
    refit(before);
  }
  function act(k) {
    if (k === "close") return shut();
    if (k === "details") {
      const id = open;
      shut();
      return onDetails(id);
    }
    if (k === "help") {
      const h = $(".help"),
        b = $('.deck [data-do="help"]');
      h.hidden = !h.hidden;
      b.setAttribute("aria-expanded", !h.hidden);
      if (h.hidden && h.contains(document.activeElement)) b.focus();
      return;
    }
    if (help()) act("help");
    if (k === "full") {
      if (document.fullscreenElement) document.exitFullscreen();
      else frameBox.requestFullscreen?.().catch(() => {});
      return;
    }
    if (!ready()) return;
    if (k === "in") return zoom(0.72);
    if (k === "out") return zoom(1.39);
    if (k === "north") {
      const th = stage.way(180);
      goal.th = th + Math.round((goal.th - th) / TAU) * TAU;
      if (keepSide && keepSide !== "s" && keepSide !== "t") {
        keepSide = null;
        mark();
      }
      return wake();
    }
    if (k === "home") {
      wallsTo("cut");
      if (floor !== null) storey(null);
      return look(start);
    }
    if (k === "names") {
      showNames = !showNames;
      $('[data-do="names"]').setAttribute("aria-pressed", showNames);
      return tags();
    }
    if (k === "spin") return setSpin(!spin);
  }
  const wallsTo = (m) => {
    stage.mode = m;
    all("[data-walls]").forEach((q) => q.setAttribute("aria-pressed", q.dataset.walls === m));
    wake();
  };
  document.addEventListener("fullscreenchange", () => {
    const b = $('[data-do="full"]'),
      on = !!document.fullscreenElement;
    b.innerHTML = ico(on ? '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>' : '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>');
    b.title = words.key(on ? words.leaveFullScreen : words.fullScreen, "F");
    b.setAttribute("aria-label", on ? words.leaveFullScreen : words.fullScreen);
  });
  const setSpin = (v) => {
    if (v === spin) return;
    spin = v;
    $('[data-do="spin"]').setAttribute("aria-pressed", v);
    if (v) {
      keepSide = null;
      mark();
    }
    wake();
  };
  // Names are pressed through the pointer code above; this is for the keyboard.
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const { do: d, side, walls, floor: f, room: n } = b.dataset;
    if (d) return act(d);
    if (!ready()) return;
    if (help()) act("help");
    if (side) look(side);
    else if (walls) wallsTo(walls);
    else if (f !== undefined) storey(f === "null" ? null : +f);
    else if (n !== undefined && !e.detail) visit(names[+n]);
  });
  box.addEventListener("cancel", (e) => {
    e.preventDefault();
    if (help()) act("help");
    else shut();
  });

  // ---- room names, kept clear of each other, and hidden while a higher floor is in front of them ----
  function tagSetup() {
    const holder = $(".names");
    if (holder.contains(document.activeElement)) canvas.focus({ preventScroll: true });
    names = [];
    home.floors.forEach((f, i) => {
      if (floor !== null && floor !== i) return;
      for (const l of f.labels) names.push({ ...l, i });
    });
    names.sort((a, b) => b.main - a.main || b.area - a.area);
    levels = many() ? home.floors.map((_, i) => ({ i })) : [];
    holder.innerHTML =
      names
        .map((n, i) => `<button data-room="${i}" class="off" tabindex="-1" title="${words.zoomToRoom}">${n.name}<small>${words.size(n.area.toFixed(1))}</small></button>`)
        .join("") + levels.map((n) => `<span class="lvl off">${n.i + 1}F</span>`).join("");
    [...holder.children].forEach((e, i) => {
      const n = names[i] ?? levels[i - names.length];
      n.e = e;
      n.w = e.offsetWidth;
      n.h = e.offsetHeight;
    });
  }
  const put = (n, x, y, ok) => {
    if (n.ok !== ok) {
      n.ok = ok;
      n.e.classList.toggle("off", !ok);
      if (n.name) n.e.tabIndex = ok ? 0 : -1;
    }
    n.e.style.transform = `translate(${(x - n.w / 2).toFixed(1)}px,${(y - n.h / 2).toFixed(1)}px)`;
  };
  function tags() {
    const c = stage.cam,
      o = c.position,
      v = o.clone(),
      set = [],
      small = goal.r > fit * 0.8 && W < 760,
      clear = (r) => !set.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
    if (levels.length) {
      const spots = cur.lay > 0.7 ? stage.spots() : null;
      for (const n of levels) {
        const r = spots?.[n.i];
        if (!r) {
          put(n, 0, 0, false);
          continue;
        }
        const x = ((r[0] + r[2]) / 2) * W,
          y = Math.min(H - free.low - 6, r[3] * H + 18);
        set.push([x - n.w / 2 - 3, y - n.h / 2 - 2, x + n.w / 2 + 3, y + n.h / 2 + 2]);
        put(n, x, y, true);
      }
    }
    for (const n of names) {
      const [X, Z] = stage.shift[n.i],
        y0 = stage.lift[n.i] + 0.25,
        x0 = n.x + X,
        z0 = n.z + Z,
        covered = home.floors.some((f, j) => {
          if (j <= n.i || !stage.show[j]) return false;
          const y = stage.lift[j];
          if (y < y0 + 0.5 || o.y < y) return false;
          const t = (o.y - y) / (o.y - y0),
            x = o.x + (x0 - o.x) * t - stage.shift[j][0],
            z = o.z + (z0 - o.z) * t - stage.shift[j][1];
          return f.cover.some(([a, b, w, d]) => x > a - 0.1 && x < a + w + 0.1 && z > b - 0.1 && z < b + d + 0.1);
        });
      v.set(x0, y0, z0).project(c);
      const x = ((v.x + 1) / 2) * W,
        y = ((1 - v.y) / 2) * H,
        r = [x - n.w / 2 - 3, y - n.h / 2 - 2, x + n.w / 2 + 3, y + n.h / 2 + 2],
        ok = showNames && !covered && !(small && !n.main) && v.z < 1 && r[0] > 4 && r[2] < W - (free.row ? 4 : 66) && r[1] > free.top - 4 && r[3] < H - free.low + 4 && clear(r);
      if (ok) set.push(r);
      put(n, x, y, ok);
    }
  }
  const dial = () => {
    const [nx, nz] = home.north;
    $("#t3-needle").setAttribute("transform", `rotate(${(((cur.th - Math.atan2(nx, nz)) * 180) / Math.PI + 180).toFixed(1)} 26 26)`);
  };

  // Someone who had zoomed into the page gets it back to size first, or the controls would be off the screen.
  const unzoom = () => {
    if (!(window.visualViewport?.scale > 1.02)) return;
    const m = document.querySelector("meta[name=viewport]"),
      was = m.content;
    m.content = was + ",maximum-scale=1";
    setTimeout(() => {
      m.content = was;
    }, 500);
  };
  function show(id, side) {
    unzoom();
    stopPhotos();
    open = id;
    home = null;
    const t = title(id);
    $("#t3-title").textContent = t.name;
    $("#t3-sub").innerHTML = `<span class="cash">${t.price} · </span>${t.sub}`;
    $(".fine").textContent = t.note ?? "";
    box.classList.remove("on");
    say(stage.lost ? words.reloading : words.building);
    floor = null;
    start = side in DEGREES ? side : null;
    spin = touched = false;
    hands.clear();
    stage.mode = "cut";
    all("[data-walls]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.walls === "cut"));
    $('[data-do="spin"]').setAttribute("aria-pressed", false);
    $(".help").hidden = true;
    $('.deck [data-do="help"]').setAttribute("aria-expanded", false);
    if (!box.open) box.showModal();
    document.documentElement.classList.add("touring");
    canvas.focus({ preventScroll: true });
    // Let the frame with the spinner appear before the work starts.
    if (!stage.lost)
      requestAnimationFrame(() =>
        setTimeout(() => {
          if (open === id) begin(id);
        }, 20),
      );
  }
  function begin(id) {
    try {
      home = built(id);
      use(id);
      const n = home.floors.length,
        bar = $(".storeys");
      bar.hidden = n < 2;
      bar.innerHTML =
        n > 1
          ? [
              `<button data-floor="null" aria-pressed="true" title="${words.allFloors}">${words.all}</button>`,
              ...home.floors
                .map(
                  (_, i) =>
                    `<button data-floor="${i}" aria-pressed="false" aria-label="${words.floor(i + 1)}" title="${words.key(words.onlyFloor(i + 1), i + 1)}">${i + 1}F</button>`,
                )
                .reverse(),
            ].join("")
          : "";
      stage.only(null);
      ratio = live;
      count = spent = 0;
      size(true);
      bars();
      tagSetup();
      goal.lay = cur.lay = 0;
      goal.gap = cur.gap = n > 1 ? GAP : 0;
      stage.spread(cur.gap, 0);
      // From a picture it stays at the angle of the picture. Otherwise it turns by itself until someone takes hold of it.
      const turning = start === null && !CALM.matches;
      start ??= roomiest();
      best(start, true, turning);
      apply();
      stage.walls(true);
      stage.draw();
      tags();
      dial();
      limits();
      box.classList.add("on");
      say(words.ready);
      setSpin(turning);
      wake();
      const tip = $(".tip");
      tip.textContent = TOUCH ? words.tip.touch + (W > 350 ? words.tip.twoFingers : "") : words.tip.mouse;
      tip.classList.add("show");
      clearTimeout(tipT);
      tipT = setTimeout(() => tip.classList.remove("show"), 7000);
    } catch (e) {
      console.error(e);
      if (!stage.lost) say(words.noStart, true);
    }
  }
  function shut() {
    if (!open) return;
    const id = open;
    open = null;
    cancelAnimationFrame(raf);
    raf = 0;
    hands.clear();
    several = false;
    pad.classList.remove("grab");
    clearTimeout(tipT);
    clearTimeout(lostT);
    $(".tip").classList.remove("show");
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    box.close();
    document.documentElement.classList.remove("touring");
    stage.rest();
    box.dispatchEvent(new CustomEvent("left", { detail: id }));
  }
  new ResizeObserver(() => {
    if (!ready()) return;
    const before = measure();
    size(true);
    bars();
    if (keepSide) best(keepSide);
    else refit(before);
    apply();
    stage.draw();
    tags();
    wake();
  }).observe(frameBox);
  const sharp = () =>
    matchMedia(`(resolution:${devicePixelRatio}dppx)`).addEventListener(
      "change",
      () => {
        if (ready()) size();
        sharp();
      },
      { once: true },
    );
  sharp();
  // The browser may take the graphics away, for example when a phone runs short of memory.
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    stage.lost = true;
    job++;
    cancelAnimationFrame(raf);
    raf = 0;
    hands.clear();
    if (!open) return box.dispatchEvent(new CustomEvent("lost"));
    box.classList.remove("on");
    say(words.reloading);
    clearTimeout(lostT);
    lostT = setTimeout(() => {
      if (open && stage.lost) say(words.stopped, true);
    }, 8000);
  });
  canvas.addEventListener("webglcontextrestored", () => {
    clearTimeout(lostT);
    stage.revive();
    if (!open) return box.dispatchEvent(new CustomEvent("again"));
    if (!home) return begin(open);
    stage.only(floor);
    stage.spread(cur.gap, cur.lay, axis);
    size(true);
    apply();
    stage.walls(true);
    box.classList.add("on");
    wake();
  });
  const api = {
    photos,
    stopPhotos,
    show,
    shut,
    box,
    stage,
    remove() {
      shut();
      box.remove();
    },
    get open() {
      return open;
    },
    state: {
      cur,
      goal,
      get fit() {
        return fit;
      },
    },
    albums,
  };
  box.view = api;
  return api;
}
