/* Hidden mode « lotrmode », loaded by theme/site.js.
   - opening: the Ring turns, its inscription lights up, we go through it;
   - banner: Gondor in the light theme (a click lights the beacons again), Mordor in the dark one;
   - in Mordor, the light of the Eye follows the pointer on the whole page;
   - bottom of the window: scrolling lights the beacons one by one (Gondor), or takes Frodo and Sam to Mount Doom (Mordor).
   No outside resource; everything is removed by stop(). */
"use strict";
(function () {
  const TAU = Math.PI * 2;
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
  const size = (canvas, w, h) => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const c = canvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return c;
  };
  const glow = (c, x, y, r, stops) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([p, col]) => g.addColorStop(p, col));
    c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  };

  /* ================================================================ opening */

  /* One line of the inscription, drawn in fire on a transparent strip */
  function fireStrip(img, line, halo) {
    const W = 2048, H = 200, s = document.createElement("canvas"); s.width = W; s.height = H;
    const c = s.getContext("2d"), top = line ? 630 : 0;
    const draw = () => c.drawImage(img, 130, top, 4290, 640, 24, 12, W - 48, H - 24);
    draw();
    c.globalCompositeOperation = "source-in"; c.fillStyle = "#ffe9a6"; c.fillRect(0, 0, W, H);
    const out = document.createElement("canvas"); out.width = W; out.height = H;
    const o = out.getContext("2d");
    for (const [col, blur] of halo) { o.shadowColor = col; o.shadowBlur = blur; o.drawImage(s, 0, 0); }
    return out;
  }

  /* The Ring is a cylinder seen from slightly above, drawn column by column: letters on the outside and on the inside */
  function drawRing(c, cx, cy, R, tilt, turn, heat, outer, inner) {
    const sin = Math.sin(tilt), cos = Math.cos(tilt), H = R * .42 * cos, r = R * .9;
    cx = Math.round(cx);
    const wall = (radius, front, strip) => {
      for (let x = Math.max(-cx, Math.ceil(-radius)), stop = Math.min(cx + 1, radius); x < stop; x++) {
        const q = clamp((x + .5) / radius, -1, 1), a = Math.acos(q), d = Math.sin(a); // d: depth, 0 on the sides
        const y = cy + (front ? 1 : -1) * radius * d * sin;
        const light = (1 - (front ? .5 : .3) * heat) * (front
          ? .30 + .52 * Math.pow(Math.max(0, Math.cos(a - 2.05)), 5) + .34 * Math.pow(Math.max(0, Math.cos(a - .75)), 12) + .16 * d
          : .16 + .34 * Math.pow(Math.max(0, Math.cos(a - .9)), 4) + .08 * d);
        const g = c.createLinearGradient(0, y - H / 2, 0, y + H / 2), tone = (k) => {
          const v = clamp(light * k, 0, 1.15);
          return `rgb(${Math.min(255, 268 * v + 14)},${Math.min(255, 196 * v + 5)},${Math.min(255, 92 * v * v + 2)})`;
        };
        if (front) { g.addColorStop(0, tone(.72)); g.addColorStop(.16, tone(1.32)); g.addColorStop(.5, tone(1)); g.addColorStop(.86, tone(.74)); g.addColorStop(1, tone(.3)); }
        else { g.addColorStop(0, tone(1.1)); g.addColorStop(1, tone(.55)); }
        c.fillStyle = g; c.fillRect(cx + x, y - H / 2, 1.5, H);
        if (heat > 0) {
          const next = Math.acos(clamp((x + 1) / radius, -1, 1)), here = Math.acos(clamp(x / radius, -1, 1));
          const at = (((-here + (front ? turn : -turn)) / TAU) % 1 + 1) % 1, wide = Math.max(1, (here - next) / TAU * strip.width);
          c.globalAlpha = heat * (.35 + .65 * d);
          c.drawImage(strip, Math.min(at * strip.width, strip.width - wide), 0, wide, strip.height, cx + x, y - H * .43, 1, H * .86);
          c.globalAlpha = 1;
        }
      }
    };
    wall(r, false, inner);
    // upper edge
    const g = c.createLinearGradient(cx - R, 0, cx + R, 0);
    [[0, "#7a5316"], [.24, "#ffe9a8"], [.42, "#b9832b"], [.7, "#f3c765"], [1, "#6b4611"]].forEach(([p, col]) => g.addColorStop(p, col));
    wall(R, true, outer);
    c.beginPath(); c.ellipse(cx, cy - H / 2, R, R * sin, 0, 0, TAU); c.ellipse(cx, cy - H / 2, r, r * sin, 0, 0, TAU, true);
    c.fillStyle = g; c.fill();
  }

  async function opening(base, reveal) {
    const box = el("div", "lotr-intro"), canvas = el("canvas"), line = el("p");
    line.textContent = "Un Anneau pour les gouverner tous";
    box.append(canvas, line); box.setAttribute("aria-hidden", "true");
    box.style.opacity = 0;
    document.body.append(box);
    const img = new Image(); img.src = base + "inscription.svg";
    await Promise.all([img.decode(), document.fonts.load('italic 20px Fell')]);
    const outer = fireStrip(img, 0, [["#c22a00", 26], ["#d83a00", 12], ["#ff6a10", 5]]), inner = fireStrip(img, 1, [["#ff5a0a", 22], ["#ff8a1e", 7]]);
    const c = size(canvas, innerWidth, innerHeight), w = innerWidth, h = innerHeight, R0 = Math.min(w * .32, h * .36, 330);
    const rnd = random(7), sparks = Array.from({ length: 60 }, () => ({ x: rnd() * w, y: rnd() * h, v: 20 + rnd() * 60, r: .6 + rnd() * 1.6, p: rnd() * TAU }));
    const END = 5200;
    return new Promise((done) => {
      let start = performance.now(), last = start, shown = false, over = false;
      const skip = () => { start = Math.min(start, performance.now() - 4200); };
      const key = (ev) => { if (ev.key === "Escape") skip(); };
      box.addEventListener("click", skip); addEventListener("keydown", key);
      const finish = () => { if (over) return; over = true; if (!shown) reveal(); removeEventListener("keydown", key); box.remove(); done(); };
      const frame = (now) => {
        const t = now - start, dt = Math.min(.05, (now - last) / 1000); last = now;
        if (t >= END) return finish();
        const heat = ease(1300, 2700, t) * (.86 + .14 * Math.sin(now / 90) * Math.sin(now / 237)), rush = ease(3700, 5000, t);
        if (!shown && t > 4150) { shown = true; reveal(); }
        box.style.opacity = Math.min(ease(0, 350, t), 1 - ease(4450, END, t));
        line.style.opacity = ease(1900, 2700, t) * (1 - ease(3600, 4000, t));
        c.clearRect(0, 0, w, h);
        const cy = h * .43 - (1 - ease(100, 1300, t)) * h * .12, R = R0 * mix(.82, 1, ease(100, 1700, t)) * (1 + 7 * rush * rush);
        c.globalAlpha = .55 * heat + .18; glow(c, w / 2, cy, R * 2.1, [[0, "#c2480e88"], [.45, "#6b1f0744"], [1, "#0000"]]); c.globalAlpha = 1;
        c.save(); c.globalAlpha = 1;
        drawRing(c, w / 2, cy, R, mix(.36 + .05 * Math.sin(now / 900), 1.42, rush), t / 1900, heat, outer, inner);
        c.restore();
        c.fillStyle = "#ffb050";
        for (const s of sparks) {
          s.y -= s.v * dt * (1 + 6 * rush); if (s.y < -5) { s.y = h + 5; s.x = rnd() * w; }
          c.globalAlpha = heat * (.35 + .35 * Math.sin(now / 180 + s.p));
          c.beginPath(); c.arc(s.x + Math.sin(now / 700 + s.p) * 14, s.y, s.r, 0, TAU); c.fill();
        }
        c.globalAlpha = 1;
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      setTimeout(finish, END + 1500); // tab in the background: no frame is drawn
    });
  }

  /* ================================================================ Mordor */

  /* Broken line: mountains when rough, hills when not */
  function ridge(rnd, w, base, amp, rough) {
    let pts = [base - amp * rnd() * .5, base - amp * rnd() * .5];
    for (let n = 0, a = amp; n < 8; n++, a *= rough) {
      const next = [];
      for (let i = 0; i < pts.length - 1; i++) next.push(pts[i], (pts[i] + pts[i + 1]) / 2 + (rnd() - .55) * a);
      next.push(pts[pts.length - 1]); pts = next;
    }
    return pts.map((y, i) => [i / (pts.length - 1) * w, y]);
  }
  const fillDown = (c, pts, h, fill) => {
    c.beginPath(); c.moveTo(pts[0][0], h); pts.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(pts[pts.length - 1][0], h); c.closePath(); c.fillStyle = fill; c.fill();
  };

  function mordorPlan(w, h) {
    const wide = w > 820;
    return { eye: { x: w * (wide ? .81 : .84), y: h * (wide ? .27 : .2), s: h * (wide ? .062 : .045) }, doom: { x: w * (wide ? .19 : .16), y: h * .4, half: clamp(w * .17, 120, 270) } };
  }

  function mordor(c, w, h, bg) {
    const rnd = random(11), { eye, doom } = mordorPlan(w, h);
    let g = c.createLinearGradient(0, 0, 0, h);
    [[0, "#080505"], [.4, "#200c09"], [.68, "#5a1a0c"], [.86, "#9c380f"], [1, "#b34a12"]].forEach(([p, col]) => g.addColorStop(p, col));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    glow(c, doom.x, doom.y, h * .8, [[0, "#ff7a1ea0"], [.3, "#c23c0c55"], [1, "#0000"]]);
    for (let i = 0; i < 34; i++) { // heavy clouds
      const r = h * (.12 + rnd() * .2);
      c.save(); c.translate(rnd() * w, h * rnd() * .42); c.scale(3.6, .55);
      glow(c, 0, 0, r, [[0, rnd() < .3 ? "#7a240e30" : "#06030390"], [1, "#0000"]]); c.restore();
    }
    fillDown(c, ridge(rnd, w, h * .8, h * .22, .56), h, "#48170d");

    // Mount Doom
    const { x, y, half } = doom, foot = h * .95, lip = half * .085;
    c.beginPath(); c.moveTo(x - half * 1.25, foot);
    c.bezierCurveTo(x - half * .5, h * .82, x - half * .24, y + h * .14, x - lip, y);
    c.lineTo(x - lip * .3, y + 5); c.lineTo(x + lip * .4, y + 3); c.lineTo(x + lip, y - 2);
    c.bezierCurveTo(x + half * .26, y + h * .16, x + half * .52, h * .82, x + half * 1.3, foot); c.closePath();
    g = c.createLinearGradient(x - half * .5, 0, x + half * .6, 0); g.addColorStop(0, "#1c0a08"); g.addColorStop(.5, "#30100b"); g.addColorStop(1, "#140706");
    c.fillStyle = g; c.fill();
    c.save(); c.clip(); c.lineJoin = c.lineCap = "round";
    for (const [dir, len] of [[-.2, .42], [.1, .5], [.42, .3]]) { // lava
      let px = x + dir * lip, py = y + 3; const path = [[px, py]];
      while (py < y + h * len) { py += h * .02; px += dir * h * .02 + (rnd() - .5) * h * .026; path.push([px, py]); }
      for (const [width, col] of [[9, "#ff4a0a2e"], [4, "#ff6a14a0"], [1.5, "#ffd27a"]])
        for (let i = 1; i < path.length; i++) { c.beginPath(); c.moveTo(...path[i - 1]); c.lineTo(...path[i]); c.lineWidth = width * (1 - i / path.length * .75); c.strokeStyle = col; c.stroke(); }
    }
    c.restore();

    fillDown(c, ridge(rnd, w, h * .9, h * .2, .6), h, "#1f0b08");
    glow(c, eye.x, eye.y, h * .62, [[0, "#ff6a1a66"], [.4, "#b8320a2e"], [1, "#0000"]]);

    // Barad-dûr: right half, mirrored. Unit: the Eye is 26 wide on each side.
    const u = eye.s / 26 * 1.15, bottom = (h - eye.y) / u, side = [[9, 28], [11, 50], [8, 58], [11, 104], [17, 109], [19, 82], [21, 111], [18, 119], [20, 164], [28, 170], [30.5, 130], [33, 172], [29, 183], [33, 234], [44, 241], [47, 188], [50.5, 243], [45, 255], [58, Math.max(340, bottom)]];
    c.save(); c.translate(eye.x, eye.y); c.scale(u, u); c.fillStyle = "#0b0504";
    c.beginPath(); c.moveTo(0, 26); side.forEach(([a, b]) => c.lineTo(a, b)); side.slice().reverse().forEach(([a, b]) => c.lineTo(-a, b)); c.closePath(); c.fill();
    c.lineWidth = .7; c.strokeStyle = "#a83c1490"; c.beginPath(); side.forEach(([a, b], i) => (i ? c.lineTo(-a, b) : c.moveTo(-a, b))); c.stroke();
    for (const m of [1, -1]) {
      c.beginPath(); c.moveTo(m * 6, 38); c.bezierCurveTo(m * 40, 30, m * 40, 2, m * 31, -34); c.bezierCurveTo(m * 32, 0, m * 26, 20, 0, 27); c.closePath(); c.fill();
    }
    c.fillStyle = "#ff9a3c";
    for (let i = 0; i < 26; i++) { const yy = 64 + rnd() * 200, lim = yy < 110 ? 6 : yy < 170 ? 14 : yy < 240 ? 24 : 36; c.globalAlpha = .35 + rnd() * .55; c.fillRect((rnd() * 2 - 1) * lim, yy, 1.1, 2.8); }
    c.restore();

    fillDown(c, ridge(rnd, w, h * .97, h * .1, .62), h, bg);
  }

  function drawEye(c, x, y, s, now, look, open) {
    c.save(); c.translate(x, y); c.globalCompositeOperation = "lighter";
    const A = s * 1.12, B = s * .74 * open;
    glow(c, 0, 0, s * (4.4 + .3 * Math.sin(now / 160)), [[0, `rgba(255,120,30,${.5 * open})`], [.3, `rgba(200,50,8,${.24 * open})`], [1, "rgba(0,0,0,0)"]]);
    for (let i = 0; i < 64; i++) { // flames around
      const a = i / 64 * TAU, n = .5 + .5 * Math.sin(now / 130 + i * 2.4) * Math.sin(now / 211 + i * 1.7);
      const px = A * Math.cos(a) * .92, py = B * Math.sin(a) * .72, l = s * (.28 + .62 * n) * open, up = -s * .34 * n * open;
      c.beginPath(); c.moveTo(px - Math.sin(a) * s * .15, py + Math.cos(a) * s * .15);
      c.quadraticCurveTo(px + Math.cos(a) * l * .4, py + Math.sin(a) * l * .4, px + Math.cos(a) * l, py + Math.sin(a) * l + up);
      c.quadraticCurveTo(px + Math.cos(a) * l * .3, py + Math.sin(a) * l * .5, px + Math.sin(a) * s * .15, py - Math.cos(a) * s * .15);
      c.fillStyle = i % 3 ? "rgba(255,84,12,.34)" : "rgba(255,176,60,.34)"; c.fill();
    }
    c.globalCompositeOperation = "source-over";
    if (B > .5) {
      c.beginPath(); c.moveTo(-A, 0); c.quadraticCurveTo(0, -B * 2, A, 0); c.quadraticCurveTo(0, B * 2, -A, 0); c.closePath();
      const lx = look.x * s * .42, ly = look.y * s * .2, g = c.createRadialGradient(lx, ly, s * .04, lx * .5, ly * .5, s * 1.15);
      [[0, "#fff2a8"], [.26, "#ffc23a"], [.58, "#f2620f"], [.85, "#9c1c04"], [1, "#4a0a02"]].forEach(([p, col]) => g.addColorStop(p, col));
      c.fillStyle = g; c.fill(); c.clip();
      c.lineWidth = s * .025; // iris
      for (let i = 0; i < 40; i++) {
        const a = i / 40 * TAU, r0 = s * .2, r1 = s * (.5 + .16 * Math.sin(i * 5.3 + now / 400));
        c.beginPath(); c.moveTo(lx + Math.cos(a) * r0, ly + Math.sin(a) * r0); c.lineTo(lx + Math.cos(a) * r1, ly + Math.sin(a) * r1); c.strokeStyle = "rgba(140,24,2,.38)"; c.stroke();
      }
      const pw = s * (.12 + .02 * Math.sin(now / 300)), ph = s * .74;
      c.beginPath(); c.moveTo(lx, ly - ph); c.quadraticCurveTo(lx + pw * 2, ly, lx, ly + ph); c.quadraticCurveTo(lx - pw * 2, ly, lx, ly - ph);
      c.fillStyle = "#050101"; c.shadowColor = "#ffdf80"; c.shadowBlur = s * .22; c.fill();
    }
    c.restore();
  }

  /* ================================================================ Gondor */

  const INK = "rgba(38,54,74,.6)", THIN = "rgba(38,54,74,.32)";
  const poly = (c, pts, fill, stroke) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.stroke(); } };
  const trace = (c, pts, col, width) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.strokeStyle = col; c.lineWidth = width; c.stroke(); };

  function gondorPlan(w, h) {
    const wide = w > 820;
    const beacons = (wide ? [[.335, .7], [.45, .635], [.565, .685], [.665, .6]] : [[.36, .7], [.58, .66]]).map(([x, y]) => ({ x: x * w, y: y * h }));
    return { wide, beacons, city: { x: w * (wide ? .81 : .76), y: h * (wide ? .85 : .87), s: h * (wide ? .7 : .47) }, tree: { x: w * (wide ? .165 : .2), y: h * .95, s: h * (wide ? .66 : .42) } };
  }

  /* Mountain lit from the left, snow on top */
  function peak(c, rnd, x, y, half, base, rock, lit, snow) {
    const slope = (dir) => { const pts = [], n = 9; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([x + dir * half * (t + (i && i < n ? (rnd() - .5) * .07 : 0)), mix(y, base, Math.pow(t, .88)) + (i && i < n ? (rnd() - .5) * (base - y) * .06 : 0)]); } return pts; };
    const left = slope(-1), right = slope(1), spine = [[x, y]];
    for (let i = 1; i <= 7; i++) spine.push([x + (rnd() - .42) * half * .2 + half * .03 * i, mix(y, base, i / 7)]);
    const all = left.slice().reverse().concat(right.slice(1));
    poly(c, all, rock); poly(c, left.slice().reverse().concat(spine.slice(1)), lit);
    c.save(); poly(c, all); c.clip();
    const line = (y0) => Array.from({ length: 23 }, (_, i) => [x - half + i / 22 * 2 * half, y0 + (i % 2 ? 1 : -1) * (base - y) * (.05 + rnd() * .09)]);
    const cap = line(y + (base - y) * snow);
    poly(c, [[x - half, y - 9], [x + half, y - 9], ...cap.slice().reverse()], "#dfe7ee");
    c.beginPath(); spine.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.lineTo(x - half * 1.2, base); c.lineTo(x - half * 1.2, y - 9); c.lineTo(x, y - 9); c.closePath(); c.clip();
    poly(c, [[x - half, y - 9], [x + half, y - 9], ...cap.slice().reverse()], "#fdfdfb");
    c.restore();
    trace(c, all, THIN, 1);
  }

  /* Minas Tirith: seven walls, the spur of rock, the Tower of Ecthelion. Unit: the height of the hill and its tower. */
  function city(c, rnd, { x, y, s }) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = "round";
    const wide = (i) => .6 - i * .073, level = (i) => -.03 - i * .094, WALL = .062, px = 1 / s;
    const rim = (i, dy) => { const a = wide(i); return Array.from({ length: 41 }, (_, k) => { const t = k / 40 * 2 - 1; return [t * a, level(i) + dy + Math.sqrt(1 - t * t) * a * .13]; }); };
    const stone = (a) => { const g = c.createLinearGradient(-a, 0, a, 0); [[0, "#e9eaea"], [.24, "#ffffff"], [.55, "#eceeee"], [1, "#a9b5c1"]].forEach(([p, col]) => g.addColorStop(p, col)); return g; };
    // rock under the city
    poly(c, [[-.68, .12], [-.6, -.04], [-.42, -.3], [-.13, -.58], [.13, -.58], [.42, -.3], [.6, -.04], [.7, .12]], "#a7b3be");

    // tower
    const g = c.createLinearGradient(-.04, 0, .04, 0); [[0, "#ffffff"], [.45, "#f4f5f4"], [1, "#a5b2bf"]].forEach(([p, col]) => g.addColorStop(p, col));
    c.lineWidth = px;
    const T = level(6);
    poly(c, [[-.1, T + .02], [-.1, T - .035], [-.075, T - .07], [-.05, T - .035], [.05, T - .035], [.075, T - .07], [.1, T - .035], [.1, T + .02]], "#e3e7ea", INK);
    poly(c, [[-.038, T], [-.03, T - .19], [.03, T - .19], [.038, T]], g, INK);
    poly(c, [[-.036, T - .185], [-.04, T - .2], [.04, T - .2], [.036, T - .185]], g, INK);
    poly(c, [[-.024, T - .2], [-.021, T - .275], [.021, T - .275], [.024, T - .2]], g, INK);
    for (const m of [-.036, -.018, .018, .036]) poly(c, [[m - .005, T - .2], [m, T - .25], [m + .005, T - .2]], g, INK);
    poly(c, [[-.027, T - .272], [0, T - .37], [.027, T - .272]], g, INK);
    c.fillStyle = "#4b5f76"; for (let i = 0; i < 5; i++) c.fillRect(-.004, T - .05 - i * .03, .006, .013);

    for (let i = 6; i >= 0; i--) {
      const a = wide(i), n = Math.round(30 - i * 2.6), houses = [];
      for (let k = 0; k < n; k++) { const t = (k + .5 + (rnd() - .5) * .7) / n * 2 - 1; houses.push([t * a * .95, level(i) + Math.sqrt(1 - t * t) * a * .13, rnd(), rnd(), t]); }
      if (i === 6) houses.length = 0;
      for (const [hx, hy, p, q, t] of houses) { // houses behind the wall
        const hw = .011 + p * .012, hh = .022 + q * .034, shade = t > .25 ? "#c3ccd5" : "#f6f6f3"; c.lineWidth = .7 * px;
        poly(c, [[hx - hw, hy + .01], [hx - hw, hy - hh], [hx + hw, hy - hh], [hx + hw, hy + .01]], shade, THIN);
        if (p < .22) { c.beginPath(); c.arc(hx, hy - hh, hw * .9, Math.PI, 0); c.fillStyle = shade; c.fill(); c.strokeStyle = THIN; c.stroke(); }
        else if (p < .4) poly(c, [[hx - hw, hy - hh], [hx, hy - hh - .045], [hx + hw, hy - hh]], "#93a4b5", THIN);
        else poly(c, [[hx - hw * 1.1, hy - hh], [hx, hy - hh - .013], [hx + hw * 1.1, hy - hh]], "#aab7c3", THIN);
        c.fillStyle = "rgba(60,80,104,.6)"; c.fillRect(hx - .003, hy - hh + .008, .005, .009);
      }
      const top = rim(i, 0), low = rim(i, WALL);
      poly(c, top.concat(low.slice().reverse()), stone(a)); c.save(); c.lineWidth = 1.1 * px;
      trace(c, top, INK, 1.1 * px); trace(c, low, THIN, px); trace(c, rim(i, .012), THIN, .7 * px); c.restore();
      c.fillStyle = "rgba(52,70,94,.55)"; // arches
      for (let k = 2; k < 39; k += 2) { const [ax, ay] = top[k]; if (Math.abs(ax) < .05) continue; const aw = .0045 * Math.sqrt(1 - (ax / a) ** 2) + .001; c.beginPath(); c.rect(ax - aw, ay + .03, aw * 2, .017); c.arc(ax, ay + .03, aw, Math.PI, 0); c.fill(); }
    }
    // spur, like the prow of a ship
    const y6 = level(6) + wide(6) * .13, y1 = level(1) + wide(1) * .13 + .02;
    const edge = (from, to, rough) => Array.from({ length: 12 }, (_, i) => [mix(from[0], to[0], i / 11) + (i && i < 11 ? (rnd() - .5) * rough : 0), mix(from[1], to[1], i / 11)]);
    const L = edge([-.014, y6], [-.062, y1], .016), M = edge([0, y6 - .008], [.008, y1 + .03], .02), R = edge([.014, y6], [.066, y1], .016);
    poly(c, L.concat(M.slice().reverse()), "#f7f7f4"); poly(c, R.concat(M.slice().reverse()), "#93a2b1");
    for (let i = 1; i < 11; i++) { c.lineWidth = .7 * px; c.strokeStyle = THIN; c.beginPath(); c.moveTo(...M[i]); c.lineTo(mix(M[i][0], L[i][0], .7), M[i][1] + .022); c.moveTo(...M[i]); c.lineTo(mix(M[i][0], R[i][0], .6), M[i][1] + .026); c.stroke(); } // rock
    trace(c, L.slice().reverse().concat([M[0]], R), INK, px);
    // great gate
    const gy = level(0) + wide(0) * .13; c.fillStyle = "#e9ebec"; c.lineWidth = px;
    poly(c, [[-.05, gy + WALL + .004], [-.05, gy - .035], [.06, gy - .035], [.06, gy + WALL + .004]], "#eef0f0", INK);
    c.beginPath(); c.rect(-.02, gy + .012, .05, WALL - .008); c.arc(.005, gy + .014, .025, Math.PI, 0); c.fillStyle = "#33465c"; c.fill();
    c.restore();
    return { x, y: y + (T - .37) * s };
  }

  /* The White Tree and its seven stars */
  function whiteTree(c, rnd, { x, y, s }) {
    const twigs = [], tips = [];
    const grow = (px, py, a, len, width, n) => {
      const bend = (rnd() - .5) * .5, mx = px + Math.cos(a + bend) * len * .5, my = py + Math.sin(a + bend) * len * .5, ex = px + Math.cos(a) * len, ey = py + Math.sin(a) * len;
      twigs.push([px, py, mx, my, ex, ey, width]);
      if (n === 0) return tips.push([ex, ey]);
      if (n < 3) tips.push([mx, my]);
      const kids = n > 5 ? 3 : 2;
      for (let k = 0; k < kids; k++) { const spread = (k / (kids - 1) - .5) * (n > 5 ? 1.75 : 1.05); grow(ex, ey, mix(a + spread, -Math.PI / 2, .07) + (rnd() - .5) * .22, len * (.7 + rnd() * .13), width * .62, n - 1); }
    };
    grow(x, y, -Math.PI / 2, s * .25, s * .056, 6);
    c.lineCap = "round";
    for (const [extra, col] of [[2.4, "rgba(38,54,74,.72)"], [0, "#fdfdfb"]]) {
      c.strokeStyle = c.fillStyle = col;
      for (const [a, b, m, n, e, f, width] of twigs) { c.lineWidth = Math.max(.9, width) + extra; c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(m, n, e, f); c.stroke(); }
      for (const d of [-1, -.45, .5, 1]) { c.lineWidth = s * .022 + extra; c.beginPath(); c.moveTo(x, y - s * .06); c.quadraticCurveTo(x + d * s * .03, y, x + d * s * .12, y + s * .03); c.stroke(); } // roots
    }
    for (const [a, b] of tips) for (let k = 0; k < 2; k++) {
      c.beginPath(); c.arc(a + (rnd() - .5) * s * .05, b + (rnd() - .5) * s * .05, s * (.006 + rnd() * .006), 0, TAU); c.fillStyle = "#ffffff"; c.fill(); c.strokeStyle = "rgba(38,54,74,.4)"; c.lineWidth = .8; c.stroke();
    }
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (1.14 + i / 6 * .72), sx = x + Math.cos(a) * s * .62, sy = y - s * .5 + Math.sin(a) * s * .6, r = s * .024;
      c.beginPath(); for (let k = 0; k < 16; k++) { const q = k / 16 * TAU - Math.PI / 2, d = k % 2 ? r * .34 : k % 4 ? r * .66 : r; c.lineTo(sx + Math.cos(q) * d, sy + Math.sin(q) * d); } c.closePath(); c.fillStyle = "#ffffff"; c.fill(); c.strokeStyle = THIN; c.lineWidth = .8; c.stroke();
    }
    return tips;
  }

  function gondor(c, w, h, bg, plan) {
    const rnd = random(21);
    let g = c.createLinearGradient(0, 0, 0, h);
    [[0, "#8ea9bf"], [.35, "#b4c7d4"], [.62, "#e6e5da"], [.8, "#f7ecd2"], [1, "#f7ecd2"]].forEach(([p, col]) => g.addColorStop(p, col));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    glow(c, w * .5, h * .66, h * .95, [[0, "#fff8e2e0"], [.3, "#fff3d28c"], [1, "#fff3d200"]]);
    for (let i = 0; i < 16; i++) { c.save(); c.translate(rnd() * w, h * (.05 + rnd() * .36)); c.scale(5, .45); glow(c, 0, 0, h * (.05 + rnd() * .08), [[0, "#ffffff70"], [1, "#ffffff00"]]); c.restore(); }
    // White Mountains
    for (let i = 0; i < 9; i++) peak(c, rnd, w * (i / 8 + (rnd() - .5) * .05), h * (.58 + rnd() * .1), Math.max(110, w * .13), h * .96, "#b7c5d1", "#ccd6de", .5);
    const { beacons, wide } = plan;
    if (wide) peak(c, rnd, w * .93, h * .2, w * .22, h * .95, "#8697a8", "#a9b6c2", .4);
    peak(c, rnd, w * (wide ? .8 : .86), h * (wide ? .36 : .5), w * (wide ? .19 : .3), h * .95, "#8c9cad", "#b1bdc8", .32);
    peak(c, rnd, w * .05, h * .5, w * .2, h * .95, "#8c9cad", "#b4c0ca", .34);
    beacons.forEach((b, i) => {
      peak(c, rnd, b.x, b.y, w * (wide ? .085 : .17), h * .95, "#8293a4", "#a9b6c2", .22 + (i % 2) * .08);
      c.strokeStyle = "#3a3026"; c.lineWidth = 1.6; // pyre
      for (const d of [-1, 0, 1]) { c.beginPath(); c.moveTo(b.x + d * 5, b.y + 3); c.lineTo(b.x - d * 2, b.y - 7); c.stroke(); }
    });
    const flag = city(c, rnd, plan.city);
    // fields of the Pelennor
    const field = (t) => h * (.915 - .012 * Math.sin(t * 9 + 1) - .008 * Math.sin(t * 23)), pts = Array.from({ length: 121 }, (_, i) => [i / 120 * w, field(i / 120)]);
    g = c.createLinearGradient(0, h * .89, 0, h); g.addColorStop(0, "#c3c7a4"); g.addColorStop(1, bg); fillDown(c, pts, h, g); trace(c, pts, THIN, 1);
    c.strokeStyle = "rgba(38,54,74,.2)"; c.lineWidth = .8;
    for (let i = 0; i < w / 8; i++) { const t = rnd(), a = t * w, b = field(t) + 3 + rnd() * h * .035; c.beginPath(); c.moveTo(a, b); c.lineTo(a + 5 + rnd() * 12, b + 1); c.stroke(); }
    const tips = whiteTree(c, rnd, plan.tree);
    return { flag, tips };
  }

  function drawFire(c, x, y, s, now, on) {
    if (on <= 0) return;
    glow(c, x, y - s * .4, s * 4.4, [[0, `rgba(255,150,40,${.55 * on})`], [.35, `rgba(255,120,30,${.2 * on})`], [1, "rgba(255,120,30,0)"]]);
    for (const [k, col] of [[1, "#e8550f"], [.68, "#ff9d23"], [.36, "#ffe9a0"]]) {
      const tall = s * 2 * k * on * (1 + .16 * Math.sin(now / 90 + x) * Math.sin(now / 57 + x)), lean = s * .28 * Math.sin(now / 170 + x), half = s * .56 * k;
      c.beginPath(); c.moveTo(x - half, y); c.quadraticCurveTo(x - half * 1.3, y - tall * .5, x + lean, y - tall); c.quadraticCurveTo(x + half * 1.3, y - tall * .5, x + half, y); c.quadraticCurveTo(x, y + half * .5, x - half, y); c.fillStyle = col; c.fill();
    }
  }

  /* ================================================================ banner, and the gaze of the Eye on the whole page */

  const GAZE = Array.from({ length: 12 }, (_, i) => .1 - i * .0062); // nested cones: soft edges

  function banner(host, root) {
    const back = el("canvas", "lotr-scene"), front = el("canvas", "lotr-scene"), light = el("canvas", "lotr-beam");
    for (const e of [back, front, light]) e.setAttribute("aria-hidden", "true");
    host.append(back, front); document.body.append(light);
    const rnd = Math.random, look = { x: 0, y: 0 }, aim = { x: innerWidth / 2, y: innerHeight / 2 }, pointer = { x: null, y: null, at: 0 };
    let c, w = 0, h = 0, dark, plan, made, bits = [], puffs = [], lit = 0, raf = 0, last = 0, seen = true, dead = false, drawn = "";
    const b = light.getContext("2d");

    const build = () => {
      w = host.clientWidth; h = host.clientHeight; dark = root.dataset.theme === "dark";
      const bg = getComputedStyle(root).getPropertyValue("--bg").trim(), bc = size(back, w, h); c = size(front, w, h);
      plan = dark ? mordorPlan(w, h) : gondorPlan(w, h);
      made = dark ? mordor(bc, w, h, bg) : gondor(bc, w, h, bg, plan);
      bits = Array.from({ length: Math.round(dark ? w / 16 : 26) }, () => ({ x: rnd() * w, y: rnd() * h, v: 10 + rnd() * 34, r: .5 + rnd() * 1.5, p: rnd() * TAU, a: rnd() }));
      puffs = [];
      const from = dark ? [plan.doom] : plan.beacons, n = dark ? 22 : 8;
      from.forEach((o, k) => { for (let i = 0; i < n; i++) puffs.push({ o, k, a: i / n }); });
      lit = calm() ? 1e6 : 0; fit(); draw(performance.now(), 0);
    };
    const fit = () => { light.width = innerWidth; light.height = innerHeight; drawn = ""; }; // soft light: no need for more pixels

    function gaze(now, dt) {
      const W = light.width, H = light.height, r = host.getBoundingClientRect(), ex = r.left + plan.eye.x, ey = r.top + plan.eye.y, s = plan.eye.s;
      let tx = pointer.x, ty = pointer.y;
      if (tx === null || (seen && now - pointer.at > 6000)) { tx = W * (.5 + .42 * Math.sin(now / 2300)); ty = H * (.62 + .3 * Math.sin(now / 3100)); } // nobody moves: it searches
      const f = dt ? 1 - Math.exp(-dt * 8) : 1; aim.x += (tx - aim.x) * f; aim.y += (ty - aim.y) * f;
      const dx = aim.x - ex, dy = aim.y - ey, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 160); look.x = dx / d * k; look.y = dy / d * k;
      if (calm()) return;
      const oy = Math.max(ey, -70), key = [ex, oy, aim.x, aim.y].map((v) => Math.round(v * 2)).join(); // once the tower is out of sight, the light comes from the top of the window
      if (key === drawn) return; drawn = key;
      b.clearRect(0, 0, W, H);
      const a = Math.atan2(aim.y - oy, aim.x - ex), L = Math.hypot(W, H) * 1.15, g = b.createRadialGradient(ex, oy, s * .9, ex, oy, L), near = Math.min(1, d / (s * 4));
      g.addColorStop(0, "rgba(255,150,60,0)"); g.addColorStop(.05, `rgba(255,150,60,${.036 * near})`); g.addColorStop(.5, `rgba(255,120,40,${.021 * near})`); g.addColorStop(1, "rgba(255,90,20,0)"); b.fillStyle = g;
      for (const half of GAZE) { b.beginPath(); b.moveTo(ex, oy); b.arc(ex, oy, L, a - half, a + half); b.closePath(); b.fill(); }
      glow(b, aim.x, aim.y, 170, [[0, `rgba(255,170,80,${.2 * near})`], [.5, `rgba(255,130,50,${.08 * near})`], [1, "rgba(255,110,30,0)"]]);
    }

    function draw(now, dt) {
      if (dark) gaze(now, dt);
      if (!seen) return;
      c.clearRect(0, 0, w, h);
      if (dark) {
        const { eye, doom } = plan;
        for (const p of puffs) { // smoke of Mount Doom
          p.a = (p.a + dt * .035) % 1; const r = h * (.03 + p.a * .2), x = p.o.x + p.a * p.a * w * .16 + Math.sin(p.a * 9 + p.o.x) * 10, y = p.o.y - p.a * h * .5, q = Math.min(1, p.a * 2.4);
          glow(c, x, y, r, [[0, `rgba(${Math.round(mix(120, 22, q))},${Math.round(mix(40, 9, q))},9,${.42 * Math.sin(Math.PI * Math.min(1, p.a + .08))})`], [1, "rgba(10,5,5,0)"]]);
        }
        c.globalCompositeOperation = "lighter";
        glow(c, doom.x, doom.y, h * .16 * (1 + .1 * Math.sin(now / 210) * Math.sin(now / 340)), [[0, "rgba(255,170,70,.75)"], [.35, "rgba(255,80,14,.3)"], [1, "rgba(0,0,0,0)"]]);
        c.globalCompositeOperation = "source-over";
        drawEye(c, eye.x, eye.y, eye.s, now, look, 1);
        c.fillStyle = "#ff9a3c";
        for (const e of bits) { // embers
          e.y -= e.v * dt; if (e.y < -4) { e.y = h; e.x = rnd() * w; }
          c.globalAlpha = .45 + .45 * Math.sin(now / 260 + e.p); c.beginPath(); c.arc(e.x + Math.sin(now / 900 + e.p) * 12, e.y, e.r, 0, TAU); c.fill();
        }
        c.globalAlpha = 1; return;
      }
      lit += dt;
      const on = plan.beacons.map((_, i) => ease(.5 + i * .75, 1.1 + i * .75, lit)); // the beacons are lit, one after the other
      for (const p of puffs) {
        p.a = (p.a + dt * .09) % 1; const o = on[p.k]; if (!o) continue;
        glow(c, p.o.x + p.a * h * .1 + Math.sin(p.a * 7 + p.k) * 4, p.o.y - 14 - p.a * h * .17, h * (.012 + p.a * .035), [[0, `rgba(74,84,98,${.4 * o * Math.sin(Math.PI * p.a)})`], [1, "rgba(74,84,98,0)"]]);
      }
      plan.beacons.forEach((o, i) => drawFire(c, o.x, o.y - 2, h * .021, now, on[i]));
      // banner of the Tower
      const { flag, tips } = made, len = plan.city.s * .15, tall = plan.city.s * .042; c.strokeStyle = "rgba(38,54,74,.8)"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(flag.x, flag.y + 3); c.lineTo(flag.x, flag.y - tall * 1.5); c.stroke();
      const wave = (t) => Math.sin(now / 260 - t * 5) * tall * .32 * t; c.beginPath(); c.moveTo(flag.x, flag.y - tall * 1.45);
      for (let i = 0; i <= 12; i++) c.lineTo(flag.x + i / 12 * len, flag.y - tall * 1.45 + wave(i / 12) + tall * .18 * i / 12);
      for (let i = 12; i >= 0; i--) c.lineTo(flag.x + i / 12 * len, flag.y - tall * .45 + wave(i / 12) - tall * .18 * i / 12); c.closePath(); c.fillStyle = "#1c2836"; c.fill();
      // petals of the White Tree
      for (const e of bits) {
        e.a += dt * .07; if (e.a > 1 || !e.from) { e.a = e.from ? 0 : e.a % 1; e.from = tips[Math.floor(rnd() * tips.length)]; }
        const x = e.from[0] + e.a * w * .3 + Math.sin(e.a * 11 + e.p) * 16, y = e.from[1] + e.a * (h * .97 - e.from[1]); c.save(); c.translate(x, y); c.rotate(e.a * 12 + e.p); c.globalAlpha = Math.min(1, e.a * 12, (1 - e.a) * 6);
        c.beginPath(); c.ellipse(0, 0, 3.4, 1.9, 0, 0, TAU); c.fillStyle = "#ffffff"; c.fill(); c.strokeStyle = "rgba(38,54,74,.45)"; c.lineWidth = .7; c.stroke(); c.restore();
      }
    }

    const loop = (now) => { raf = 0; draw(now, Math.min(.05, (now - last) / 1000)); last = now; go(); };
    const go = () => { if (!raf && !dead && (seen || dark) && !document.hidden && !calm()) raf = requestAnimationFrame(loop); };
    const wake = () => { last = performance.now(); go(); };
    const move = (ev) => { pointer.x = ev.clientX; pointer.y = ev.clientY; pointer.at = performance.now(); };
    const click = () => { if (!dark && !calm()) lit = .4; };
    const view = new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; wake(); }), resize = new ResizeObserver(() => { if (host.clientWidth !== w || host.clientHeight !== h) build(); });
    addEventListener("pointermove", move, { passive: true }); addEventListener("resize", fit); host.addEventListener("click", click); document.addEventListener("visibilitychange", wake);
    build(); view.observe(host); resize.observe(host); wake();
    return {
      build() { build(); wake(); },
      stop() { dead = true; cancelAnimationFrame(raf); view.disconnect(); resize.disconnect(); removeEventListener("pointermove", move); removeEventListener("resize", fit); host.removeEventListener("click", click); document.removeEventListener("visibilitychange", wake); back.remove(); front.remove(); light.remove(); },
    };
  }

  /* ================================================================ bottom of the window: follows the scrolling */

  const BEACONS = 9;
  const hobbit = (cls, pack) => `<svg class="${cls}" width="18" height="30" viewBox="0 0 18 30"><path class="leg" d="M8 22v6h2"/><path class="leg" d="M10 22v6h2"/>
    <path stroke="none" d="M9 7.5c-3 1-5 8-5.4 16 3 1.3 8.6 1.3 11 0C14.3 16 12.5 8.5 9 7.5z"/><circle stroke="none" cx="9.6" cy="5.2" r="3.3"/><circle stroke="none" cx="7.4" cy="4" r="1.7"/><circle stroke="none" cx="9.8" cy="2.4" r="1.7"/>${pack}</svg>`;
  const WALKERS = hobbit("frodon", '<path fill="none" stroke-width="1.3" d="M15.5 9v19"/>') +
    hobbit("sam", '<rect stroke="none" x="-.5" y="8.5" width="6.5" height="9.5" rx="2"/><circle stroke="none" cx="1" cy="19.5" r="2"/>') +
    '<svg class="gollum" width="24" height="16" viewBox="0 0 24 16"><path class="leg" d="M5 10l-2 5h2"/><path class="leg" d="M17 9l1 6h2"/><path fill="none" stroke-width="3" stroke-linecap="round" d="M5 10c2-5 8-6 12-2"/><circle stroke="none" cx="19.5" cy="6" r="3"/></svg>';

  /* Outline of the mountains, in a 1000 x 60 box: one summit per beacon */
  function range() {
    const rnd = random(9), pts = [[0, 46]], tops = [];
    for (let i = 0; i < BEACONS; i++) {
      const x = (i + .5) / BEACONS * 1000, y = 20 + (i % 2) * 7 + rnd() * 5, half = 500 / BEACONS; tops.push([x / 10, y]);
      pts.push([x - half * .62, mix(y, 48, .62)], [x - half * .4, mix(y, 48, .34)], [x, y], [x + half * .34, mix(y, 48, .4)], [x + half * .6, mix(y, 48, .56)], [x + half, 47 + rnd() * 4]);
    }
    return { tops, svg: `<svg viewBox="0 0 1000 60" preserveAspectRatio="none"><path d="M0 60L${pts.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}L1000 60z"/></svg>` };
  }

  function road() {
    const box = el("div", "lotr-road"), { tops, svg } = range(), hills = el("div", "lotr-range", svg);
    const fires = tops.map(([x, y]) => { const f = el("i", "lotr-fire"); f.style.left = x + "%"; f.style.top = y + "px"; hills.append(f); return f; });
    const plain = el("div", "lotr-plain", '<svg class="doom" width="120" height="50" viewBox="0 0 120 50"><path d="M0 50C30 44 44 22 53 6l5 3 5-2 4-1C77 24 90 44 120 50z"/><path class="lava" d="M58 8l-3 11 4 8-5 13M63 7l3 12-2 7"/></svg><div class="lotr-done"></div>');
    const burst = el("div", "lotr-burst"), rnd = random(4); // eruption at the end of the page: lava bombs, then smoke
    for (let i = 0; i < 34; i++) {
      const smoke = i > 25, e = el("i", smoke ? "ash" : ""), set = (k, v) => e.style.setProperty(k, v), time = smoke ? 2.6 + rnd() : .95 + rnd() * .75;
      set("--dx", `${(rnd() - (smoke ? .3 : .5)) * (smoke ? 70 : 150)}px`); set("--up", `${-(smoke ? 90 + rnd() * 60 : 34 + rnd() * 82)}px`);
      set("--size", `${smoke ? 16 + rnd() * 14 : 2.5 + rnd() * 3.5}px`); set("--time", `${time}s`); set("--wait", `${rnd() * time}s`); burst.append(e);
    }
    const walk = el("div", "lotr-walk", WALKERS); plain.append(burst, walk); box.append(hills, plain); box.setAttribute("aria-hidden", "true"); document.body.append(box);
    let before = scrollY, still = 0;
    const update = () => {
      const room = document.documentElement.scrollHeight - innerHeight, useful = room > 160;
      box.hidden = !useful; document.body.classList.toggle("lotr-has-road", useful);
      if (!useful) return;
      const at = clamp(scrollY / (room - 2), 0, 1); box.style.setProperty("--at", at);
      fires.forEach((f, i) => f.classList.toggle("on", at >= i / (BEACONS - 1) - .002)); box.classList.toggle("over", at > .985); walk.classList.toggle("followed", at > .4);
      if (scrollY !== before) {
        walk.classList.toggle("back", scrollY < before); walk.classList.add("go"); before = scrollY;
        clearTimeout(still); still = setTimeout(() => walk.classList.remove("go"), 180);
      }
    };
    const resize = new ResizeObserver(update); resize.observe(document.body);
    addEventListener("scroll", update, { passive: true }); addEventListener("resize", update); update();
    return { stop() { resize.disconnect(); removeEventListener("scroll", update); removeEventListener("resize", update); clearTimeout(still); box.remove(); document.body.classList.remove("lotr-has-road"); } };
  }

  /* ================================================================ whole mode */

  const ICONS = {
    dark: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M12 22V11M12 15L7 10M12 15l5-5M12 11V4M7 10V5M7 10H3.500M17 10V5M17 10h3.500M12 8L9.500 5.500M12 8l2.500-2.500M8.500 22h7"/></svg>',
    light: '<svg width="26" height="24" viewBox="0 0 26 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 12Q13 1 24 12Q13 23 2 12z"/><path d="M13 6.5q3 5.500 0 11q-3-5.500 0-11z" fill="currentColor"/></svg>',
  };
  let undo = [];

  function furnish(root, quit) {
    const host = document.querySelector(".hero-top"), scene = host && banner(host, root);
    if (scene) undo.push(() => scene.stop());
    const way = road(); undo.push(() => way.stop());

    const btn = document.querySelector(".theme");
    const sign = () => { // the ☾ button goes from one land to the other
      if (!btn) return;
      const dark = root.dataset.theme === "dark";
      btn.innerHTML = dark ? ICONS.dark : ICONS.light; btn.title = dark ? "Rejoindre le Gondor" : "Partir pour le Mordor"; btn.setAttribute("aria-label", btn.title);
    };
    const watch = new MutationObserver(() => { sign(); if (scene) scene.build(); });
    watch.observe(root, { attributes: true, attributeFilter: ["data-theme"] }); sign();
    undo.push(() => {
      watch.disconnect(); if (!btn) return;
      const dark = root.dataset.theme === "dark"; // as in theme/site.js
      btn.textContent = dark ? "☀\uFE0E" : "☾"; btn.title = dark ? "Passer en thème clair" : "Passer en thème sombre"; btn.setAttribute("aria-label", btn.title);
    });

    const foot = document.querySelector(".foot-in");
    if (foot) {
      const p = el("p", "lotr-out", '<button type="button">Quitter la Terre du Milieu</button> · Inscription de l\'Anneau : <a href="https://commons.wikimedia.org/wiki/File:One_Ring_inscription.svg" target="_blank" rel="noopener">Ssolbergj</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noopener">CC BY-SA 4.0</a>');
      p.firstChild.onclick = quit; foot.append(p); undo.push(() => p.remove());
    }
    return scene;
  }

  window.SITE_MODES = window.SITE_MODES || {};
  window.SITE_MODES.lotr = {
    async start({ root, base, intro, show, quit }) {
      let done = false;
      const reveal = () => {
        if (done) return; done = true;
        show(); if (intro) scrollTo({ top: 0, behavior: "instant" });
        furnish(root, quit);
      };
      if (intro && !calm()) {
        try { await opening(base, reveal); } catch (e) { document.querySelectorAll(".lotr-intro").forEach((x) => x.remove()); console.warn(e); }
        reveal();
      } else reveal();
    },
    stop() { undo.reverse().forEach((f) => f()); undo = []; },
  };
})();
