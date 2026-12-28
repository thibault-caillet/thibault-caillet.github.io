/* Hidden mode « dunemode », loaded by theme/site.js.
   - opening: the sand shakes, a worm swallows the page and we go down its throat;
   - banner: Arrakis by day (light theme) or by night (dark theme); a click makes a shield ripple, blue, or red when clicking too fast;
   - by day a worm hunts the pointer under the page: moving attracts it, standing still loses it. It never takes a pointer that is on a link;
   - by night, threads of the possible futures leave the pointer and gather on the link it comes near;
   - after 5 s without moving, sand covers the page; the pointer sweeps it away;
   - bottom of the window: scrolling makes a Fremen walk; at the end of the page a thumper calls the worm.
   No outside resource; everything is removed by stop(). */
"use strict";
(function () {
  const TAU = Math.PI * 2, IDLE = 5000;
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const random = (seed) => () => { // always the same landscape
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
  const layer = (cls) => { const e = el("canvas", cls); e.setAttribute("aria-hidden", "true"); return e; };
  const size = (canvas, w, h, most = 2) => {
    const dpr = Math.min(most, devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const c = canvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return c;
  };
  const glow = (c, x, y, r, stops) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([p, col]) => g.addColorStop(p, col));
    c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  const vertical = (c, y0, y1, stops) => { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach(([p, col]) => g.addColorStop(p, col)); return g; };
  const path = (c, pts, close) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); if (close) c.closePath(); };
  const bezier = (p, q, r, s, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map((k) => u * u * u * p[k] + 3 * u * u * t * q[k] + 3 * u * t * t * r[k] + t * t * t * s[k]); });

  /* ================================================================ the mouth of the worm, seen from the front */

  function drawMaw(c, x, y, R, open, now, light = 0) {
    if (R < 1) return;
    c.save(); c.translate(x, y);
    const g = c.createRadialGradient(0, 0, R * .9, 0, 0, R * 1.36); // skin
    [[0, "#2a170b"], [.22, "#6e4826"], [.55, "#b98d5a"], [.8, "#8d6438"], [1, "#8d643800"]].forEach(([p, col]) => g.addColorStop(p, col));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 1.36, 0, TAU); c.fill();
    c.strokeStyle = "rgba(50,28,12,.42)"; c.lineWidth = Math.max(.6, R * .008);
    for (let i = 0; i < 54; i++) { const a = i / 54 * TAU + .04 * Math.sin(i * 5); c.beginPath(); c.moveTo(Math.cos(a) * R * .97, Math.sin(a) * R * .97); c.lineTo(Math.cos(a + .03) * R * (1.2 + .07 * Math.sin(i * 7.3)), Math.sin(a + .03) * R * (1.2 + .07 * Math.sin(i * 7.3))); c.stroke(); }
    const hole = c.createRadialGradient(0, 0, 0, 0, 0, R); // throat
    [[0, "#120602"], [.35, "#1d0c05"], [.8, "#3a1c0c"], [1, "#241106"]].forEach(([p, col]) => hole.addColorStop(p, col));
    c.fillStyle = hole; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
    if (light > 0) { c.globalAlpha = light; glow(c, 0, 0, R * .5, [[0, "#ffe0a4"], [.25, "#f09a3c"], [.6, "#a34a1355"], [1, "#a34a1300"]]); c.globalAlpha = 1; }
    for (let k = 6; k >= 0; k--) { // rings of teeth, the deepest first
      const r = R * .99 * Math.pow(.74, k), n = 74 - k * 6, turn = k * .4 + now * .00016 * (k % 2 ? 1 : -1), deep = k / 6;
      c.fillStyle = `rgb(${Math.round(mix(246, 88, deep))},${Math.round(mix(230, 48, deep))},${Math.round(mix(200, 24, deep))})`; c.beginPath();
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + turn, half = TAU / n * .36, tip = r - r * (i % 2 ? .27 : .4) * open * (1 + .08 * Math.sin(now / 160 + i * 2 + k)), lean = a + .05;
        c.moveTo(Math.cos(a - half) * r, Math.sin(a - half) * r); c.quadraticCurveTo(Math.cos(a - half * .3) * (r + tip) / 2, Math.sin(a - half * .3) * (r + tip) / 2, Math.cos(lean) * tip, Math.sin(lean) * tip);
        c.quadraticCurveTo(Math.cos(a + half * .9) * (r + tip) / 2, Math.sin(a + half * .9) * (r + tip) / 2, Math.cos(a + half) * r, Math.sin(a + half) * r);
      }
      c.fill();
      c.lineWidth = r * .05; c.strokeStyle = `rgba(30,14,5,${.75 - deep * .3})`; c.beginPath(); c.arc(0, 0, r * 1.01, 0, TAU); c.stroke();
    }
    c.restore();
  }

  /* ================================================================ opening */

  function opening(root, reveal) {
    const canvas = layer("dune-intro"), w = innerWidth, h = innerHeight, body = document.body, style = body.getAttribute("style");
    document.documentElement.append(canvas); // not in the body, which is going to be swallowed
    const c = size(canvas, w, h, 1.5), rnd = random(3), cx = w / 2, cy = h / 2, R0 = Math.min(w, h) * .4, far = Math.hypot(w, h);
    const grains = Array.from({ length: 420 }, () => ({ a: rnd() * TAU, d: rnd(), s: .6 + rnd() * 1.8, v: .16 + rnd() * .3, dark: rnd() < .5 }));
    const top = scrollY, tall = document.documentElement.scrollHeight, END = 4900, GONE = 2650;
    const clean = () => { root.classList.remove("dune-swallow"); if (style === null) body.removeAttribute("style"); else body.setAttribute("style", style); };
    root.classList.add("dune-swallow"); scrollTo({ top, behavior: "instant" });
    return new Promise((done) => {
      let start = performance.now(), last = start, shown = false, over = false, finished = false;
      const skip = () => { start = Math.min(start, performance.now() - 3700); };
      const key = (ev) => { if (ev.key === "Escape") skip(); };
      const show = () => { if (!shown) { shown = true; reveal(); } };
      const finish = () => { if (finished) return; finished = true; clean(); show(); removeEventListener("keydown", key); removeEventListener("click", skip); canvas.remove(); done(); };
      addEventListener("keydown", key); addEventListener("click", skip);
      const frame = (now) => {
        if (finished) return;
        const t = now - start, dt = Math.min(.05, (now - last) / 1000); last = now;
        if (t >= END) return finish();
        // the page shakes, then falls in
        if (t < GONE) {
          const shake = ease(0, 800, t) * (1 - ease(2000, 2500, t)) * 7, fall = Math.pow(clamp((t - 950) / (GONE - 1000), 0, 1), 2.2), k = Math.max(.001, 1 - fall);
          body.style.transformOrigin = `50% ${top + cy}px`; body.style.clipPath = `inset(${top}px 0 ${Math.max(0, tall - top - h)}px 0)`;
          body.style.transform = `translate(${Math.sin(now / 17) * shake}px, ${Math.sin(now / 13) * shake * .7}px) rotate(${-38 * fall}deg) scale(${k})`;
          body.style.filter = fall > .3 ? `brightness(${1 - (fall - .3) * 1.1})` : "";
        } else if (!over) { over = true; clean(); body.style.visibility = "hidden"; canvas.classList.add("over"); }
        const dive = ease(2700, 4300, t), grow = ease(1000, 2300, t), R = R0 * grow * (1 + 6.5 * Math.pow(dive, 2.2));
        if (!shown && t > 4150) { clean(); show(); }
        canvas.style.opacity = 1 - ease(4250, END, t);
        // funnel of sand
        c.fillStyle = "#cf9d5c"; c.fillRect(0, 0, w, h);
        const q = Math.sin(now / 15) * 3 * ease(0, 900, t) * (1 - dive);
        if (dive < .98) {
          glow(c, cx, cy, far * .62, [[0, "#5c3616"], [.4, "#a06c34"], [.8, "#cf9d5c33"], [1, "#cf9d5c00"]]);
          for (let i = 0; i < 26; i++) {
            const d = ((i / 26 - now / 5200) % 1 + 1) % 1, r = far * .62 * d * d + R * .9;
            c.beginPath(); for (let j = 0; j <= 72; j++) { const a = j / 72 * TAU, rr = r * (1 + .02 * Math.sin(a * 5 + i) + .012 * Math.sin(a * 11 + i * 3)); c.lineTo(cx + q + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
            c.strokeStyle = `rgba(${i % 2 ? "255,226,170" : "96,56,20"},${.3 * Math.sin(Math.PI * d)})`; c.lineWidth = 2 + 6 * d; c.stroke();
          }
        }
        drawMaw(c, cx + q, cy, R, ease(1300, 2500, t) * (1 - .55 * dive), now, dive);
        for (const p of grains) { // sand running in
          p.d -= p.v * dt * (1 + 2 * grow); if (p.d < 0) { p.d = 1; p.a = rnd() * TAU; }
          const r = R * .8 + far * .6 * p.d; c.fillStyle = p.dark ? "rgba(110,66,26,.6)" : "rgba(255,232,186,.75)";
          c.fillRect(cx + q + Math.cos(p.a + (1 - p.d) * .7) * r, cy + Math.sin(p.a + (1 - p.d) * .7) * r, p.s, p.s);
        }
        if (dive > .5) { c.fillStyle = root.dataset.theme === "dark" ? "#0b1120" : "#f0dfc0"; c.globalAlpha = ease(.72, 1, dive); c.fillRect(0, 0, w, h); c.globalAlpha = 1; }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      setTimeout(finish, END + 1500); // tab in the background: no frame is drawn
    });
  }

  /* ================================================================ landscape of the banner */

  const DAY = { sky: [[0, "#e9b776"], [.34, "#f4d3a0"], [.62, "#fdebc8"], [1, "#fdebc8"]], lit: ["#f5d7a2", "#e2b06a"], shade: ["#b9793c", "#8f5627"], haze: "#f8dfb4", rock: ["#a86e3c", "#7a4824"], line: "rgba(110,62,22,.2)", edge: "rgba(255,246,222,.75)" };
  const NIGHT = { sky: [[0, "#050915"], [.4, "#101b36"], [.68, "#2c3a5c"], [.8, "#54506a"], [1, "#54506a"]], lit: ["#50628a", "#2a3757"], shade: ["#1a2440", "#0e1529"], haze: "#424c6c", rock: ["#1d2742", "#0c1224"], line: "rgba(160,186,236,.13)", edge: "rgba(196,214,250,.4)" };

  const blend = (a, b, t) => { const v = (s, i) => parseInt(s.slice(1 + 2 * i, 3 + 2 * i), 16); return `rgb(${[0, 1, 2].map((i) => Math.round(mix(v(a, i), v(b, i), t))).join()})`; };

  /* A dune: lit face, shaded face, winding crest between them. far: 0 near, 1 lost in the haze */
  function dune(c, rnd, pal, x, y, left, right, base, end, far) {
    const D = base - y, L = bezier([x - left, base], [x - left * .5, base - D * .04], [x - left * .26, y + D * .06], [x, y]), R = bezier([x, y], [x + right * .2, y + D * .1], [x + right * .52, base - D * .06], [x + right, base]);
    const crest = bezier([x, y], [x + right * .2, y + D * .34], [x - left * .2, y + D * .52], [end, base]), tone = (s) => blend(s, pal.haze, far);
    path(c, L.concat(crest.slice(1)), true); c.fillStyle = vertical(c, y, base, [[0, tone(pal.lit[0])], [1, tone(pal.lit[1])]]); c.fill();
    c.save(); c.clip(); c.strokeStyle = pal.line; c.lineWidth = 1; // ripples left by the wind
    if (far < .7) for (let i = 1; i < 15; i++) {
      const yy = y + D * Math.pow(i / 15, .85), k = rnd() * 6; c.beginPath();
      for (let s = 0; s <= 40; s++) { const xx = x - left + s / 40 * (left + right); c.lineTo(xx, yy + Math.sin(s * .5 + k) * D * .012 + (xx - x) / left * -D * .1); } c.stroke();
    }
    c.restore();
    path(c, R.concat(crest.slice().reverse()), true); c.fillStyle = vertical(c, y, base, [[0, tone(pal.shade[0])], [1, tone(pal.shade[1])]]); c.fill();
    path(c, crest); c.strokeStyle = pal.edge; c.lineWidth = far > .5 ? .6 : 1.1; c.stroke();
  }

  /* Cliffs of the Shield Wall */
  function cliffs(c, rnd, pal, x0, x1, top, base, far, lights) {
    const pts = [[x0, base]], n = 16; let y = base;
    for (let i = 0; i <= n; i++) {
      const t = i / n, goal = base - (base - top) * Math.pow(Math.sin(Math.PI * clamp(t * .92 + .06, 0, 1)), .55) * (.72 + rnd() * .3), x = mix(x0, x1, t);
      pts.push([x, y + (goal - y) * .12], [x + (x1 - x0) / n * .14, goal]); y = goal;
    }
    pts.push([x1, base]); const tone = (s) => blend(s, pal.haze, far);
    path(c, pts, true); c.fillStyle = vertical(c, top, base, [[0, tone(pal.rock[0])], [1, tone(pal.rock[1])]]); c.fill(); c.save(); c.clip();
    for (let i = 0; i < 34; i++) { const x = mix(x0, x1, rnd()), w = 3 + rnd() * (x1 - x0) * .03; c.fillStyle = `rgba(20,8,2,${.05 + rnd() * .11})`; path(c, [[x, top], [x + w, top], [x + w * 1.5 + 4, base], [x + w * .2, base]], true); c.fill(); }
    c.strokeStyle = pal.edge; c.globalAlpha = .2; c.lineWidth = 1;
    for (let i = 1; i < 9; i++) { const yy = mix(top, base, i / 9); c.beginPath(); for (let s = 0; s <= 30; s++) c.lineTo(mix(x0, x1, s / 30), yy + Math.sin(s * 1.3 + i) * 2.5 + s * .2); c.stroke(); }
    c.globalAlpha = 1;
    if (lights) for (let i = 0; i < 13; i++) { const x = mix(x0, x1, .2 + rnd() * .6), yy = mix(top, base, .5 + rnd() * .4); glow(c, x, yy, 9, [[0, "#ffb45a90"], [1, "#ffb45a00"]]); c.fillStyle = "#ffd89a"; c.fillRect(x - .8, yy - 1.2, 1.7, 2.6); }
    c.restore();
  }

  function moon(c, x, y, r, mark) {
    glow(c, x, y, r * 4.2, [[0, "#cfdcff55"], [.3, "#a9bff032"], [1, "#a9bff000"]]);
    const g = c.createRadialGradient(x - r * .35, y - r * .3, r * .1, x, y, r); g.addColorStop(0, "#fdf6e4"); g.addColorStop(.8, "#ddd6c8"); g.addColorStop(1, "#aeb0bd");
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = g; c.fill(); c.save(); c.clip(); c.translate(x, y); c.scale(r, r); c.fillStyle = "rgba(112,112,136,.42)"; mark(c); c.restore();
  }
  const oval = (c, x, y, a, b, turn = 0) => { c.beginPath(); c.ellipse(x, y, a, b, turn, 0, TAU); c.fill(); };
  const hand = (c) => { c.beginPath(); c.ellipse(.02, .26, .3, .3, 0, 0, TAU); [[-.24, -.2, -.22], [-.07, -.34, -.07], [.11, -.34, .07], [.28, -.2, .22]].forEach(([x, y, a]) => { c.moveTo(x, y); c.ellipse(x, y, .075, .31, a, 0, TAU); }); c.moveTo(-.38, .2); c.ellipse(-.38, .16, .08, .25, -.8, 0, TAU); c.fill(); };
  const mouse = (c) => { oval(c, -.02, .2, .3, .25, -.3); oval(c, .3, -.06, .17, .14, .2); oval(c, .16, -.36, .09, .23, -.25); oval(c, .36, -.36, .08, .21, .15); oval(c, .02, .48, .22, .06); c.beginPath(); c.moveTo(-.28, .28); c.bezierCurveTo(-.6, .4, -.66, -.1, -.5, -.4); c.lineWidth = .06; c.strokeStyle = c.fillStyle; c.stroke(); oval(c, -.49, -.44, .06, .12, .3); };

  function landscape(c, w, h, bg, night) {
    const rnd = random(17), pal = night ? NIGHT : DAY, wide = w > 820, sun = { x: w * (wide ? .17 : .2), y: h * .27 };
    c.fillStyle = vertical(c, 0, h, pal.sky); c.fillRect(0, 0, w, h);
    if (night) {
      for (let i = 0; i < w / 4; i++) { c.globalAlpha = .25 + rnd() * .75; c.fillStyle = rnd() < .15 ? "#ffd9ae" : "#e8f0ff"; const s = .5 + rnd() * rnd() * 1.7; c.fillRect(rnd() * w, rnd() * rnd() * h * .72, s, s); }
      c.globalAlpha = 1; moon(c, sun.x, sun.y, h * .092, hand); moon(c, sun.x + h * (wide ? .36 : .3), h * .16, h * .05, mouse);
    } else {
      glow(c, sun.x, sun.y, h * .95, [[0, "#fffdf2"], [.09, "#fff8e0"], [.13, "#fff0c8b0"], [.4, "#fff0c855"], [1, "#fff0c800"]]);
      c.beginPath(); c.arc(sun.x, sun.y, h * .085, 0, TAU); c.fillStyle = "#fffef8"; c.fill();
    }
    cliffs(c, rnd, pal, w * .56, w * 1.12, h * .44, h * .74, .62, false);
    cliffs(c, rnd, pal, w * (wide ? .7 : .62), w * 1.2, h * .29, h * .8, .22, night);
    c.fillStyle = vertical(c, h * .56, h * .78, [[0, pal.haze + "00"], [1, pal.haze + "cc"]]); c.fillRect(0, h * .56, w, h * .22);
    const tops = [], k = wide ? 1 : 1.9, put = (x, y, l, r, b, e, f) => { dune(c, rnd, pal, x * w, y * h, l * w * k, r * w * k, b * h, e * w, f); tops.push({ x: x * w, y: y * h, f }); };
    c.fillStyle = blend(pal.lit[1], pal.haze, .55); c.fillRect(0, h * .74, w, h);
    for (let i = 0; i < 8; i++) put(i / 7 + (rnd() - .5) * .06, .655 + rnd() * .04, .12, .11, .78, i / 7 + .02, .66);
    c.fillStyle = blend(pal.lit[1], pal.haze, .3); c.fillRect(0, h * .78, w, h);
    [[.05, .63, .16, .2], [.37, .665, .2, .19], [.66, .68, .18, .2], [.95, .64, .19, .2]].forEach(([x, y, l, r]) => put(x, y, l, r, .87, x + .03, .36));
    c.fillStyle = pal.lit[1]; c.fillRect(0, h * .868, w, h);
    [[.2, .69, .33, .3, .16], [.78, .72, .3, .34, .8], [.5, .795, .3, .28, .47]].forEach(([x, y, l, r, e]) => put(x, y, l, r, 1.0, e, .06));
    c.fillStyle = vertical(c, h * .86, h, [[0, bg + "00"], [1, bg]]); c.fillRect(0, h * .86, w, h * .14);
    return { tops: tops.slice(8), wide };
  }

  /* Ornithopter: the wings beat too fast to be seen sharply */
  function thopter(c, x, y, s, now, col) {
    c.save(); c.translate(x, y + Math.sin(now / 700) * s * .18); c.rotate(.05 + Math.sin(now / 900) * .04); c.scale(s, s); c.fillStyle = col;
    for (let blur = 0; blur < 4; blur++) {
      c.globalAlpha = .3; const beat = Math.sin((now - blur * 7) / 26);
      for (const [root, lean, len] of [[.22, -.5, 1.25], [.1, -.16, 1.4], [-.06, .2, 1.35], [-.2, .55, 1.15]]) for (const side of [-1, .55]) {
        const a = (side < 0 ? -Math.PI / 2 : Math.PI / 2 - .5) + lean * 1.3 + beat * .3 * side, tx = root + Math.cos(a) * len * Math.abs(side), ty = -.08 + Math.sin(a) * len * .62 * Math.abs(side), nx = -Math.sin(a) * .045, ny = Math.cos(a) * .045;
        path(c, [[root, -.08], [mix(root, tx, .4) + nx, mix(-.08, ty, .4) + ny], [tx, ty], [mix(root, tx, .4) - nx, mix(-.08, ty, .4) - ny]], true); c.fill();
      }
    }
    c.globalAlpha = 1; c.beginPath(); c.moveTo(.62, .02); c.bezierCurveTo(.5, -.17, .2, -.2, -.05, -.14); c.lineTo(-.85, -.05); c.lineTo(-1.02, -.2); c.lineTo(-1, .03); c.lineTo(-.1, .13); c.bezierCurveTo(.2, .2, .55, .16, .62, .02); c.fill();
    c.fillStyle = "rgba(255,240,208,.6)"; c.beginPath(); c.ellipse(.4, -.05, .13, .055, .3, 0, TAU); c.fill(); c.restore();
  }

  function banner(host, root) {
    const back = layer("dune-scene"), front = layer("dune-scene"), rnd = Math.random; host.append(back, front);
    let c, w = 0, h = 0, night, made, sand = [], hits = [], lastHit = -1e4, flight = -.15, seen = true;
    const build = () => {
      w = host.clientWidth; h = host.clientHeight; night = root.dataset.theme === "dark";
      made = landscape(size(back, w, h), w, h, getComputedStyle(root).getPropertyValue("--bg").trim(), night); c = size(front, w, h);
      sand = Array.from({ length: night ? 110 : 190 }, () => ({ a: rnd(), v: .25 + rnd() * .5, o: made.tops[Math.floor(rnd() * made.tops.length)], u: rnd(), p: rnd() * TAU, s: .6 + rnd() * 1.3, x: rnd() * w, y: h * (.74 + rnd() * .22) }));
      draw(performance.now(), 0);
    };
    function draw(now, dt) {
      if (!seen) return;
      c.clearRect(0, 0, w, h);
      flight += dt * .045; if (flight > 1.5) flight = -.15;
      if (flight < 1.12) thopter(c, flight * w, h * (.17 + .05 * Math.sin(flight * 5)), h * .055, now, night ? "#0a1020" : "#6b4526");
      if (night) for (const e of sand) { // spice
        e.x += dt * 9 * e.v; if (e.x > w) e.x = 0; const a = .5 + .5 * Math.sin(now / 520 + e.p), y = e.y + Math.sin(now / 1500 + e.p) * 5;
        c.globalAlpha = a; if (e.s > 1.2) glow(c, e.x, y, 9, [[0, "#ff9a3c66"], [1, "#ff9a3c00"]]); c.fillStyle = "#ffb765"; c.fillRect(e.x, y, e.s, e.s);
      }
      else for (const e of sand) { // sand blown off the crests
        e.a += dt * e.v; if (e.a > 1) { e.a = 0; e.u = rnd(); }
        const far = 1 - e.o.f, x = e.o.x + (e.u - .3) * w * .05 + e.a * w * .1 * far, y = e.o.y + Math.abs(e.u - .3) * h * .05 - Math.sin(e.a * 2.4) * h * .03 + Math.sin(now / 300 + e.p) * 2;
        c.globalAlpha = .75 * Math.sin(Math.PI * e.a) * far; c.fillStyle = "#fff1cf"; c.fillRect(x, y, 7 * far * e.s, .9);
      }
      c.globalAlpha = 1; hits = hits.filter((q) => q.t < 1.1);
      for (const q of hits) { // shield: cells lit by the wave
        q.t += dt; const wave = 330 * (1 - Math.exp(-q.t * 3.2)), fade = 1 - q.t / 1.1, S = 13, col = q.red ? "255,58,34" : "58,150,255";
        c.globalCompositeOperation = night ? "lighter" : "source-over";
        for (let j = Math.floor(-340 / (S * 1.5)); j <= 340 / (S * 1.5); j++) for (let i = Math.floor(-340 / (S * 1.732)); i <= 340 / (S * 1.732); i++) {
          const x = (i + (j & 1 ? .5 : 0)) * S * 1.732, y = j * S * 1.5, d = Math.hypot(x, y * 1.15), a = fade * (Math.exp(-(((d - wave) / 34) ** 2)) + .38 * Math.exp(-(((d - wave * .55) / 26) ** 2)) + .16 * (d < wave ? .5 + .5 * Math.sin(now / 38 + x * .3 + y) : 0));
          if (a < .03) continue;
          c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(q.x + x + Math.cos(k * TAU / 6 + TAU / 12) * S * .93, q.y + y + Math.sin(k * TAU / 6 + TAU / 12) * S * .93); c.closePath();
          c.fillStyle = `rgba(${col},${a * .42})`; c.fill(); c.strokeStyle = `rgba(${col},${Math.min(1, a)})`; c.lineWidth = 1; c.stroke();
        }
        glow(c, q.x, q.y, 70, [[0, `rgba(255,255,255,${.8 * Math.max(0, 1 - q.t * 4)})`], [1, `rgba(${col},0)`]]); c.globalCompositeOperation = "source-over";
      }
    }
    const click = (ev) => {
      if (calm() || ev.target.closest("a, button")) return;
      const r = host.getBoundingClientRect(), now = performance.now(), red = now - lastHit < 330; lastHit = now;
      hits.push({ x: ev.clientX - r.left, y: ev.clientY - r.top, t: 0, red }); if (hits.length > 4) hits.shift();
      if (red) { host.classList.remove("hit"); void host.offsetWidth; host.classList.add("hit"); }
    };
    const view = new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; }), resize = new ResizeObserver(() => { if (host.clientWidth !== w || host.clientHeight !== h) build(); });
    host.addEventListener("click", click); build(); view.observe(host); resize.observe(host);
    return { build, draw, stop() { view.disconnect(); resize.disconnect(); host.removeEventListener("click", click); host.classList.remove("hit"); back.remove(); front.remove(); } };
  }

  /* ================================================================ letters that the worm lifts */

  function letters() {
    const swaps = [], all = [], walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.data.trim() && !n.parentElement.closest("script, style, iframe, .top, .hero-top, .sections, .dune-out") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
    const texts = []; while (walker.nextNode()) texts.push(walker.currentNode);
    for (const node of texts) {
      const box = el("span");
      for (const part of node.data.split(/(\s+)/)) {
        if (!part.trim()) { box.append(part); continue; }
        for (const ch of part) { const s = el("span", "dune-l"); s.textContent = ch; box.append(s); all.push({ s, x: 0, y: 0, up: 0 }); }
      }
      node.replaceWith(box); swaps.push([box, node]);
    }
    const measure = () => { for (const l of all) { const r = l.s.getBoundingClientRect(); l.on = r.width > 0; l.x = r.left + r.width / 2 + scrollX; l.y = r.top + r.height / 2 + scrollY + l.up; } };
    measure();
    return {
      measure,
      lift(trail, rise) {
        let y0 = 1e9, y1 = -1e9; for (const p of trail) { y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
        for (const l of all) {
          let up = 0;
          if (rise > .01 && l.on && l.y > y0 - 90 && l.y < y1 + 90) {
            let best = 1e9; for (let i = 0; i < trail.length; i += 2) { const p = trail[i], d = ((l.x - p.x) ** 2 + (l.y - p.y) ** 2) / (.1 + p.k * p.k); if (d < best) best = d; }
            up = 17 * rise * Math.exp(-best / 1500);
          }
          if (Math.abs(up - l.up) > .2 || (!up && l.up)) { l.up = up < .2 ? 0 : up; l.s.style.top = l.up ? `${-l.up.toFixed(1)}px` : ""; }
        }
      },
      stop() { for (const [box, node] of swaps) box.replaceWith(node); },
    };
  }

  /* ================================================================ everything that follows the pointer */

  const LINKS = "a, button, summary, input, iframe";

  function desert(root, dunes) {
    const below = layer("dune-below"), above = layer("dune-above"), pile = document.createElement("canvas"), rnd = Math.random; document.body.append(below, above);
    let W, H, b, a, s, night, text = null, dirtyB = false, dirtyA = false, screens = [];
    const m = { x: null, y: null, link: false, noise: 0, at: performance.now(), inside: false };
    const worm = { x: 0, y: 0, dir: 0, rise: 0, wait: 0, trail: [], bite: null }, dust = [];
    const strands = Array.from({ length: 18 }, (_, i) => ({ i, a: i / 18 * TAU, x: null, y: null, p: rnd() * TAU }));
    let pull = 0, near = null, looked = 0, vision = 0, storm = 0, cover = 0, oldY = scrollY;
    const streaks = Array.from({ length: 110 }, () => ({ x: rnd(), y: rnd(), v: .7 + rnd() * .9, l: 30 + rnd() * 120 }));

    const fit = () => { W = innerWidth; H = innerHeight; b = size(below, W, H, 1.5); a = size(above, W, H, 1.5); pile.width = W; pile.height = H; s = pile.getContext("2d"); cover = 0; findScreens(); if (text) text.measure(); };
    const theme = () => {
      night = root.dataset.theme === "dark"; if (text) { text.stop(); text = null; }
      if (!night && !calm() && matchMedia("(hover: hover)").matches) text = letters();
      worm.rise = 0; worm.trail = []; worm.bite = null; root.classList.remove("dune-gulp"); s.clearRect(0, 0, W, H); cover = 0; findScreens();
    };

    /* ---- the worm: under the letters it lifts, but over anything opaque (banner, bar of the sections, images, dune at the bottom) */
    const findScreens = () => {
      screens = [...document.body.querySelectorAll("*")].filter((e) => {
        if (e.className && /dune-/.test(e.className.baseVal ?? e.className)) return false;
        if (/^(IMG|IFRAME|VIDEO)$/.test(e.tagName)) return true;
        const st = getComputedStyle(e); return st.backgroundImage !== "none" || !/^(transparent|rgba\(.*, 0\))$/.test(st.backgroundColor);
      });
    };
    const inFront = () => { // where the sand has to be painted again, over the page
      const w = worm.trail; if (!w.length) return false;
      const xs = w.map((p) => p.x - scrollX), ys = w.map((p) => p.y - scrollY), x0 = Math.min(...xs) - 80, x1 = Math.max(...xs) + 80, y0 = Math.min(...ys) - 110, y1 = Math.max(...ys) + 80; let any = false;
      a.beginPath();
      for (const e of screens) { const r = e.getBoundingClientRect(); if (r.width && r.right > x0 && r.left < x1 && r.bottom > y0 && r.top < y1) { a.rect(r.left, r.top, r.width, r.height); any = true; } }
      if (y1 > H - 45 && dunes.outline(a, W, H)) any = true;
      return any;
    };

    function hunt(now, dt) {
      m.noise *= Math.exp(-dt / 1.15); worm.wait -= dt;
      const px = m.x + scrollX, py = m.y + scrollY, heard = m.x !== null && m.noise > .1 && worm.wait <= 0 && !worm.bite;
      if (heard && worm.rise < .02) { // comes from afar
        const q = rnd() * TAU, d = Math.min(480, W * .45); worm.x = px + Math.cos(q) * d; worm.y = py + Math.sin(q) * d * .7; worm.dir = q + Math.PI; worm.trail = [];
      }
      worm.rise = clamp(worm.rise + dt * (heard ? 1.5 : -.8), 0, 1);
      if (worm.rise > 0 && m.x !== null) {
        let tx = px, ty = py; if (m.link) { tx += Math.cos(now / 520) * 120; ty += Math.sin(now / 520) * 95; } // goes round a link, never on it
        const want = Math.atan2(ty - worm.y, tx - worm.x), turn = Math.atan2(Math.sin(want - worm.dir), Math.cos(want - worm.dir)), far = Math.hypot(tx - worm.x, ty - worm.y);
        if (heard) worm.dir += clamp(turn, -4 * dt, 4 * dt);
        const v = (90 + 460 * m.noise) * (far < 60 ? .8 : 1), q = worm.dir + Math.sin(now / 210) * .5 * Math.min(1, far / 200);
        worm.x += Math.cos(q) * v * dt; worm.y += Math.sin(q) * v * dt;
        const head = worm.trail[worm.trail.length - 1];
        if (!head || Math.hypot(head.x - worm.x, head.y - worm.y) > 8) { worm.trail.push({ x: worm.x, y: worm.y, k: 1 }); if (worm.trail.length > 46) worm.trail.shift(); }
        worm.trail.forEach((p, i, l) => { const t = i / l.length; p.k = Math.pow(t, .6) * (1 - .35 * Math.pow(t, 9)); });
        for (let i = 0; i < 3; i++) if (rnd() < worm.rise * .8) dust.push({ x: worm.x + (rnd() - .5) * 50, y: worm.y + (rnd() - .5) * 26, vx: (rnd() - .5) * 90, vy: -30 - rnd() * 80, t: 0, s: 1 + rnd() * 1.8, dark: rnd() < .5 });
        if (heard && !m.link && m.inside && worm.rise > .7 && Math.hypot(px - worm.x, py - worm.y) < 30) worm.bite = { x: px, y: py, t: 0 };
      }
      for (let i = dust.length - 1; i >= 0; i--) { const p = dust[i]; p.t += dt; p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > .7) dust.splice(i, 1); }
      b.clearRect(0, 0, W, H); dirtyB = false;
      if ((worm.rise > 0 && worm.trail.length > 1) || dust.length) {
        dirtyB = true; paint(b); a.save(); if (inFront()) { a.clip(); dirtyA = true; paint(a); } a.restore();
      }
      if (text) text.lift(worm.trail, worm.rise);
    }

    function paint(c) {
      const ox = -scrollX, oy = -scrollY;
      if (worm.rise > 0 && worm.trail.length > 1) {
        const spot = (dx, dy, r, col, al) => { for (const p of worm.trail) { const rr = r * p.k * (.4 + .6 * worm.rise); if (rr > 2) glow(c, p.x + ox + dx, p.y + oy + dy, rr, [[0, `rgba(${col},${al * worm.rise})`], [.55, `rgba(${col},${al * .55 * worm.rise})`], [1, `rgba(${col},0)`]]); } };
        spot(9, 15, 60, "122,70,24", .085); spot(0, 0, 46, "226,184,120", .15); spot(-7, -11, 32, "255,248,226", .13);
        c.strokeStyle = `rgba(110,62,20,${.24 * worm.rise})`; c.lineWidth = 1.2; // folds of sand over the segments
        for (let i = 6; i < worm.trail.length - 1; i += 3) { const p = worm.trail[i], n = worm.trail[i + 1], q = Math.atan2(n.y - p.y, n.x - p.x), r = 30 * p.k; c.beginPath(); c.ellipse(p.x + ox, p.y + oy, r * .35, r, q, -Math.PI / 2, Math.PI / 2); c.stroke(); }
      }
      for (const p of dust) { c.globalAlpha = 1 - p.t / .7; c.fillStyle = p.dark ? "#a26c33" : "#fff3d6"; c.fillRect(p.x + ox, p.y + oy, p.s, p.s); }
      c.globalAlpha = 1;
    }

    function bite(now, dt) {
      const q = worm.bite; if (!q) return;
      q.t += dt; root.classList.toggle("dune-gulp", q.t > .16 && q.t < 1.25 && !m.link);
      if (q.t > 1.75) { worm.bite = null; worm.wait = 4; m.noise = 0; root.classList.remove("dune-gulp"); return; }
      const out = ease(0, .32, q.t) * (1 - ease(1.2, 1.7, q.t)), shut = ease(.42, .72, q.t), x = q.x - scrollX, y = q.y - scrollY; dirtyA = true;
      glow(a, x, y + 8, 150 * out, [[0, "#7a4a1ecc"], [.62, "#c08d4e99"], [1, "#c08d4e00"]]); drawMaw(a, x + Math.sin(now / 21) * 2, y, 68 * out * (1 - .22 * shut), .8 + .9 * shut, now);
      a.fillStyle = "#e9c68c"; for (let i = 0; i < 46; i++) { const k = i * 2.399, d = 60 + 130 * Math.min(1, q.t * 1.5) * (.4 + .6 * ((i * 37) % 11) / 11); a.globalAlpha = Math.max(0, 1 - q.t * .95); a.fillRect(x + Math.cos(k) * d, y + Math.sin(k) * d * .75 - 80 * q.t * (1.2 - q.t), 2.4, 2.4); } a.globalAlpha = 1;
    }

    /* ---- the possible futures */
    function futures(now, dt) {
      const awake = m.x !== null && m.inside && now - m.at < 4200; vision += ((awake ? 1 : 0) - vision) * (1 - Math.exp(-dt * 4)); if (vision < .02 || m.x === null) return;
      if (now - looked > 90) {
        looked = now; let best = 190; near = null;
        for (const l of document.querySelectorAll("a, button")) { const r = l.getBoundingClientRect(); if (r.bottom < 0 || r.top > H || !r.width) continue; const d = Math.hypot(Math.max(r.left - m.x, 0, m.x - r.right), Math.max(r.top - m.y, 0, m.y - r.bottom)); if (d < best) { best = d; near = { r, d }; } }
      }
      pull += ((near ? 1 - ease(25, 190, near.d) : 0) - pull) * (1 - Math.exp(-dt * 7)); dirtyA = true; a.globalCompositeOperation = "lighter"; a.lineCap = "round";
      for (const e of strands) {
        const q = e.a + Math.sin(now / 2600 + e.p) * .7 + now / 9000, d = 120 + 95 * Math.sin(now / 1700 + e.p * 3); let tx = m.x + Math.cos(q) * d, ty = m.y + Math.sin(q) * d;
        if (near) { tx = mix(tx, near.r.left + near.r.width * (e.i + .5) / strands.length, pull); ty = mix(ty, near.r.bottom - 1, pull); }
        if (e.x === null) { e.x = tx; e.y = ty; } const f = 1 - Math.exp(-dt * (3 + e.i % 5)); e.x += (tx - e.x) * f; e.y += (ty - e.y) * f;
        const dx = e.x - m.x, dy = e.y - m.y, wave = (Math.sin(now / 800 + e.p) * .34) * (1 - pull * .5), x1 = m.x + dx * .35 - dy * wave, y1 = m.y + dy * .35 + dx * wave, x2 = m.x + dx * .7 + dy * wave, y2 = m.y + dy * .7 - dx * wave;
        const al = vision * (.34 + .4 * pull) * (m.link ? .45 : 1), g = a.createLinearGradient(m.x, m.y, e.x, e.y); g.addColorStop(0, `rgba(255,214,140,${al * .15})`); g.addColorStop(.5, `rgba(255,186,88,${al})`); g.addColorStop(1, `rgba(255,150,50,${al * (.25 + pull * .6)})`);
        a.strokeStyle = g; for (const width of [3.6, 1]) { a.lineWidth = width; a.globalAlpha = width > 2 ? .25 : 1; a.beginPath(); a.moveTo(m.x, m.y); a.bezierCurveTo(x1, y1, x2, y2, e.x, e.y); a.stroke(); }
        if (pull < .8) for (const side of [-1, 1]) { // each future divides again
          a.globalAlpha = (1 - pull) * .6; const bx = mix(x1, x2, .75), by = mix(y1, y2, .75); a.lineWidth = .8; a.beginPath(); a.moveTo(bx, by); a.quadraticCurveTo(x2 + dy * .08 * side, y2 - dx * .08 * side, e.x + dx * .2 + dy * .3 * side, e.y + dy * .2 - dx * .3 * side); a.stroke();
        }
        a.globalAlpha = vision; a.fillStyle = "#ffdca0"; a.beginPath(); a.arc(e.x, e.y, 1.5, 0, TAU); a.fill();
      }
      a.globalAlpha = 1; a.globalCompositeOperation = "source-over";
    }

    /* ---- the storm: sand settles in `pile`, the pointer wipes it */
    function sands(now, dt) {
      const still = now - m.at, k = clamp((still - IDLE) / 5000, 0, 1); storm += ((still > IDLE ? .25 + .75 * k : 0) - storm) * (1 - Math.exp(-dt * 2.2));
      if (scrollY !== oldY) { const d = oldY - scrollY; oldY = scrollY; if (cover > .01) { s.globalCompositeOperation = "copy"; s.drawImage(pile, 0, d); s.globalCompositeOperation = "source-over"; } } // it moves with the page
      if (still > IDLE) {
        const n = Math.round(4200 * dt * (.3 + .7 * k)), tones = night ? ["#3a4668", "#4d5b82", "#2a3554", "#5d6485"] : ["#dcb578", "#e9c88f", "#c99b5a", "#f2d9a8"]; cover = 1;
        for (let i = 0; i < n; i++) {
          const x = rnd() * W * 1.1 - W * .05, y = rnd() * H, crest = Math.sin(y / 11 + Math.sin(x / 120) * 1.6 + x / 260); if (crest < rnd() * 1.6 - .9) continue;
          s.globalAlpha = .085; s.fillStyle = tones[crest > .55 ? 3 : crest > .1 ? 1 : i % 3 ? 0 : 2]; s.beginPath(); s.ellipse(x, y, 18 + rnd() * 62, .8 + rnd() * 2.6, Math.cos(x / 120) * .1, 0, TAU); s.fill();
        }
        s.globalAlpha = .8; for (let i = 0; i < n * .2; i++) { s.fillStyle = tones[i % 4]; s.fillRect(rnd() * W, rnd() * H, 1.4, 1.4); } s.globalAlpha = 1;
      } else if (cover > 0) { // the rest blows away
        cover -= dt / 9; s.globalCompositeOperation = "destination-out"; s.globalAlpha = Math.min(1, dt * .5); s.fillRect(0, 0, W, H); s.globalAlpha = 1; s.globalCompositeOperation = "source-over"; if (cover <= 0) { cover = 0; s.clearRect(0, 0, W, H); }
      }
      if (cover > 0) { dirtyA = true; a.drawImage(pile, 0, 0, W, H); }
      if (storm > .03) {
        dirtyA = true; a.lineWidth = 1;
        for (const p of streaks) { p.x += p.v * dt * (.5 + storm); if (p.x > 1.1) { p.x = -.15; p.y = rnd(); } const x = p.x * W, y = p.y * H + Math.sin(now / 400 + p.v * 20) * 6; a.strokeStyle = night ? `rgba(168,184,222,${.3 * storm})` : `rgba(150,98,42,${.34 * storm})`; a.beginPath(); a.moveTo(x, y); a.lineTo(x + p.l, y + 3); a.stroke(); }
      }
    }
    const wipe = (x0, y0, x1, y1) => {
      if (!cover) return; const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 16)); s.globalCompositeOperation = "destination-out";
      for (let i = 1; i <= n; i++) glow(s, mix(x0, x1, i / n), mix(y0, y1, i / n), 88, [[0, "rgba(0,0,0,.95)"], [.55, "rgba(0,0,0,.6)"], [1, "rgba(0,0,0,0)"]]); s.globalCompositeOperation = "source-over";
    };

    const move = (ev) => {
      const old = m.x === null ? null : [m.x, m.y]; m.x = ev.clientX; m.y = ev.clientY; m.inside = true; m.link = !!(ev.target.closest && ev.target.closest(LINKS));
      if (old) { const d = Math.hypot(m.x - old[0], m.y - old[1]); if (d < 1) return; m.noise = Math.min(1, m.noise + d / 1100); wipe(...old, m.x, m.y); } else wipe(m.x, m.y, m.x, m.y);
      m.at = performance.now();
    };
    const alive = () => { m.at = performance.now(); }, leave = () => { m.inside = false; }, remeasure = new ResizeObserver(() => { if (text) text.measure(); });
    const events = [["pointermove", move], ["scroll", alive], ["keydown", alive], ["pointerdown", alive], ["resize", fit]]; events.forEach(([n, f]) => addEventListener(n, f, { passive: true })); document.documentElement.addEventListener("pointerleave", leave);
    fit(); theme(); remeasure.observe(document.body);
    return {
      theme,
      wake() { m.at = performance.now(); },
      draw(now, dt) {
        if (dirtyA) { a.clearRect(0, 0, W, H); dirtyA = false; }
        if (!night && (text || worm.rise)) { hunt(now, dt); bite(now, dt); } else { if (dirtyB) { b.clearRect(0, 0, W, H); dirtyB = false; } if (night) futures(now, dt); }
        sands(now, dt);
      },
      stop() { events.forEach(([n, f]) => removeEventListener(n, f)); document.documentElement.removeEventListener("pointerleave", leave); remeasure.disconnect(); if (text) text.stop(); root.classList.remove("dune-gulp"); below.remove(); above.remove(); },
    };
  }

  /* ================================================================ bottom of the window */

  function road(root) {
    const canvas = layer("dune-road"), HIGH = 170, rnd = Math.random; document.body.append(canvas);
    let W, c, at = 0, shown = -1, useful = false, step = 0, back = false, moved = 0, end = 0, puffs = [], stamp = "";
    const crest = (x) => HIGH - 25 - 9 * Math.sin(x / 210 + .8) - 5 * Math.sin(x / 83), spot = () => 34 + at * (W - 150);
    const tour = () => (W + 700) / 190, riding = () => end > 2.5 && (end - 2.5) % (tour() + 3) < tour(); // once on its back, the Fremen goes to the end even if the page is scrolled up
    const fit = () => { W = innerWidth; c = size(canvas, W, HIGH); stamp = ""; };
    const update = () => {
      const room = document.documentElement.scrollHeight - innerHeight; useful = room > 160; canvas.hidden = !useful; document.body.classList.toggle("dune-has-road", useful); if (!useful) return;
      const v = clamp(scrollY / (room - 2), 0, 1); if (v !== at) { back = v < at; moved = performance.now(); } at = v;
    };

    function fremen(x, y, k, now, ride) {
      c.save(); c.translate(x, y); c.scale(back || ride ? -k : k, k); c.fillStyle = c.strokeStyle = root.dataset.theme === "dark" ? "#c9d4ea" : "#3b2412"; c.lineCap = "round"; c.lineWidth = 2.1;
      const go = ride ? 0 : Math.sin(step * 1.4) * (.7 + .3 * Math.sin(step * .53)); // walks without rhythm
      for (const q of ride ? [-.5, .6] : [go, -go]) { c.beginPath(); c.moveTo(0, -9); c.lineTo(q * 3, -4.5); c.lineTo(q * 5.4, 0); c.stroke(); }
      const wind = Math.sin(now / 230) * 1.6; c.beginPath(); c.moveTo(1.5, -25); c.bezierCurveTo(4, -20, 4.2, -12, 4, -6.5); c.lineTo(-4.5, -6); c.quadraticCurveTo(-9 - wind, -7, -11 - wind * 1.6, -9 + wind); c.bezierCurveTo(-6, -14, -4, -21, -1.5, -25); c.closePath(); c.fill(); // cloak in the wind
      c.beginPath(); c.ellipse(.6, -26.5, 3, 3.6, .15, 0, TAU); c.fill(); c.fillStyle = "#3b9bff"; c.fillRect(1.8, -27.6, 1.7, 1.2); // blue eyes
      if (ride) { c.lineWidth = 1.2; c.beginPath(); c.moveTo(2, -19); c.lineTo(17, -3); c.moveTo(0, -18); c.lineTo(11, 1); c.stroke(); }
      c.restore();
    }

    /* The worm from the side: arches out of the sand, `x` is its head, going left */
    function sideWorm(x, now, night, up) {
      const n = 46, gap = 9, pts = Array.from({ length: n }, (_, i) => { const t = i / (n - 1), px = x + i * gap; return [px, crest(px) - up * (46 * Math.pow(Math.sin(Math.PI * clamp(t * 1.02 + .12, 0, 1)), .8) - 12 * t + 4 * Math.sin(now / 240 - i * .22)) + 10 * (1 - up) + 8, 29 * (1 - .5 * Math.pow(t, 3)) * (i < 3 ? .86 + i * .05 : 1)]; });
      c.save(); c.beginPath(); c.moveTo(0, 0); for (let px = 0; px <= W + 8; px += 8) c.lineTo(px, crest(px) + 3); c.lineTo(W, 0); c.closePath(); c.clip();
      for (let i = n - 1; i >= 0; i--) {
        const [px, y, r] = pts[i], g = c.createLinearGradient(0, y - r, 0, y + r), pal = night ? ["#7f8db3", "#46527a", "#161e36"] : ["#e6bd84", "#a8733e", "#5b371a"];
        g.addColorStop(0, pal[0]); g.addColorStop(.4, pal[1]); g.addColorStop(1, pal[2]); c.fillStyle = g; c.beginPath(); c.ellipse(px, y, 14, r, 0, 0, TAU); c.fill();
        if (i % 2 === 0) { c.strokeStyle = "rgba(30,14,4,.38)"; c.lineWidth = 1.2; c.beginPath(); c.ellipse(px, y, 14, r, 0, Math.PI / 2, Math.PI * 1.5); c.stroke(); }
      }
      const [hx, hy, hr] = pts[0]; c.fillStyle = "#1c0c05"; c.beginPath(); c.ellipse(hx - 4, hy, 9, hr * .92, 0, 0, TAU); c.fill(); c.fillStyle = "#f1dfbd";
      for (let i = 0; i < 22; i++) { const q = i / 22 * TAU, ex = hx - 4 + Math.cos(q) * 9, ey = hy + Math.sin(q) * hr * .92; path(c, [[ex + Math.sin(q) * 1.1, ey - 1.8], [ex - Math.sin(q) * 1.1, ey + 1.8], [mix(ex, hx - 9, .55), mix(ey, hy, .5)]], true); c.fill(); }
      c.restore(); return pts;
    }

    function draw(now, dt) {
      if (!useful) return;
      const night = root.dataset.theme === "dark", go = now - moved < 180; if (go) step += dt * 11; const there = at >= .985; if (!calm() && (there || riding())) end += dt; else if (end) { end = 0; puffs = []; stamp = ""; }
      const key = `${at.toFixed(4)}|${night}|${W}`; if (!go && !end && key === stamp && now - shown < 90) return; stamp = key; shown = now; // at rest, only the cloak moves
      c.clearRect(0, 0, W, HIGH);
      const X = W - 78, ride = end > 2.5, trip = tour(), t = ride ? (end - 2.5) % (trip + 3) : 0, hx = X - 30 - 190 * Math.max(0, t - .7), up = ease(0, .8, t);
      if (ride && t < trip) {
        const pts = sideWorm(hx, now, night, up), p = pts[13]; if (t > .25) fremen(p[0], p[1] - p[2] + 3 - 26 * Math.sin(Math.PI * ease(.25, .85, t)) * (t < .85 ? 1 : 0), 1, now, true);
        for (let i = 0; i < 5; i++) { const px = i < 3 ? hx + (rnd() - .3) * 40 : hx + rnd() * 400; puffs.push({ x: px, y: crest(px) - 2, vx: -40 + rnd() * 90, vy: -40 - rnd() * (t < 1 ? 190 : 80), t: 0, r: 2 + rnd() * 5 }); }
      } else if (!ride) fremen(end ? X - 38 : spot(), crest(end ? X - 38 : spot()) + 1, 1, now, false);
      if (end) { // thumper
        const y = crest(X), knock = Math.abs(Math.sin(now / 190)); c.strokeStyle = c.fillStyle = night ? "#aab8d8" : "#4a2e16"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(X, y + 3); c.lineTo(X, y - 17); c.stroke(); c.fillRect(X - 4, y - 21 - knock * 5, 8, 5); c.fillRect(X - 2.5, y - 14, 5, 5);
        for (let i = 0; i < 3; i++) { const q = (now / 760 + i / 3) % 1; c.beginPath(); c.ellipse(X, y + 4, 8 + q * 62, 2 + q * 8, 0, Math.PI, TAU); c.strokeStyle = night ? `rgba(255,190,110,${.75 * (1 - q)})` : `rgba(96,54,18,${.7 * (1 - q)})`; c.lineWidth = 1.4; c.stroke(); }
      }
      for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t += dt; p.vy += 230 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > .9) { puffs.splice(i, 1); continue; } c.globalAlpha = .55 * (1 - p.t / .9); c.fillStyle = night ? "#8794b8" : "#ecca92"; c.beginPath(); c.arc(p.x, p.y, p.r * (1 + p.t), 0, TAU); c.fill(); } c.globalAlpha = 1;
      // the dune in front
      c.beginPath(); c.moveTo(0, HIGH); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, crest(x)); c.lineTo(W + 8, HIGH); c.closePath(); c.fillStyle = vertical(c, HIGH - 42, HIGH, night ? [[0, "#33415f"], [1, "#161f36"]] : [[0, "#e6bd80"], [1, "#c8965a"]]); c.fill();
      c.beginPath(); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, crest(x)); c.strokeStyle = night ? "rgba(190,208,246,.4)" : "rgba(255,245,220,.8)"; c.lineWidth = 1.2; c.stroke();
      c.fillStyle = night ? "rgba(8,12,26,.6)" : "rgba(110,62,20,.55)"; const stop = there ? X - 38 : spot(); for (let x = 22, i = 0; x < stop - 6; i++) { c.beginPath(); c.ellipse(x, crest(x) + 4 + (i % 2) * 3, 2.3, 1, 0, 0, TAU); c.fill(); x += 9 + 7 * Math.abs(Math.sin(i * 12.99)); } // uneven footprints
    }
    const resize = new ResizeObserver(update), both = () => { fit(); update(); }; fit(); update(); resize.observe(document.body); addEventListener("scroll", update, { passive: true }); addEventListener("resize", both); draw(performance.now(), 0);
    return { draw(now, dt) { draw(now, dt); }, again() { stamp = ""; draw(performance.now(), 0); },
      outline(k, w, h) { if (!useful) return false; k.moveTo(0, h); for (let x = 0; x <= w + 8; x += 8) k.lineTo(x, h - HIGH + crest(x)); k.lineTo(w + 8, h); k.closePath(); return true; }, stop() { resize.disconnect(); removeEventListener("scroll", update); removeEventListener("resize", both); canvas.remove(); document.body.classList.remove("dune-has-road"); if (!document.body.className) document.body.removeAttribute("class"); } };
  }

  /* ================================================================ whole mode */

  const ICONS = {
    dark: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="10" r="4.500"/><path d="M12 1.500v1.500M4 4l1.200 1.200M20 4l-1.200 1.200M2 11h1.800M20.200 11H22M2 20c4-4 7-4 10-1.500S18 21 22 18"/></svg>',
    light: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="9.500" cy="13.500" r="6.500"/><circle cx="18.500" cy="5.500" r="3"/></svg>',
  };
  let undo = [];

  function furnish(root, quit) {
    const host = document.querySelector(".hero-top"), scene = host && banner(host, root); if (scene) undo.push(() => scene.stop());
    const foot = document.querySelector(".foot-in");
    if (foot) { const p = el("p", "dune-out", '<button type="button">Quitter Arrakis</button>'); p.firstChild.onclick = quit; foot.append(p); undo.push(() => p.remove()); }
    const way = road(root); undo.push(() => way.stop());
    const sand = desert(root, way); undo.push(() => sand.stop());

    const btn = document.querySelector(".theme");
    const sign = () => {
      if (!btn) return;
      const dark = root.dataset.theme === "dark"; btn.innerHTML = dark ? ICONS.dark : ICONS.light; btn.title = dark ? "Le jour sur Arrakis" : "La nuit sur Arrakis"; btn.setAttribute("aria-label", btn.title);
    };
    const watch = new MutationObserver(() => { sign(); if (scene) scene.build(); sand.theme(); way.again(); }); watch.observe(root, { attributes: true, attributeFilter: ["data-theme"] }); sign();
    undo.push(() => {
      watch.disconnect(); if (!btn) return;
      const dark = root.dataset.theme === "dark"; // as in theme/site.js
      btn.textContent = dark ? "☀\uFE0E" : "☾"; btn.title = dark ? "Passer en thème clair" : "Passer en thème sombre"; btn.setAttribute("aria-label", btn.title);
    });

    let raf = 0, last = performance.now();
    const loop = (now) => { const dt = Math.min(.05, (now - last) / 1000); last = now; if (scene) scene.draw(now, dt); sand.draw(now, dt); way.draw(now, dt); raf = requestAnimationFrame(loop); };
    const wake = () => { cancelAnimationFrame(raf); if (document.hidden || calm()) return; last = performance.now(); sand.wake(); raf = requestAnimationFrame(loop); };
    document.addEventListener("visibilitychange", wake); wake(); undo.push(() => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", wake); });
    if (calm()) { addEventListener("scroll", way.again, { passive: true }); undo.push(() => removeEventListener("scroll", way.again)); }
  }

  window.SITE_MODES = window.SITE_MODES || {};
  window.SITE_MODES.dune = {
    async start({ root, intro, show, quit }) {
      let done = false;
      const reveal = () => { if (done) return; done = true; show(); if (intro) scrollTo({ top: 0, behavior: "instant" }); furnish(root, quit); };
      if (intro && !calm()) { try { await opening(root, reveal); } catch (e) { root.classList.remove("dune-swallow"); document.body.removeAttribute("style"); document.querySelectorAll(".dune-intro").forEach((x) => x.remove()); console.warn(e); } }
      reveal();
    },
    stop() { undo.reverse().forEach((f) => f()); undo = []; },
  };
})();
