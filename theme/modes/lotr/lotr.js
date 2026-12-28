/* Hidden mode « lotrmode », loaded by theme/site.js.
   - opening: the Ring turns, its inscription lights up, we go through it;
   - banner: the Shire in the light theme (a click launches a firework), Mordor in the dark one (the Eye follows the pointer);
   - road: scrolling the page takes Frodo and Sam from Bag End to Mount Doom; once there, the Eye goes out.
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

  /* ================================================================ the Shire */

  const hill = (w, f) => Array.from({ length: 121 }, (_, i) => [i / 120 * w, f(i / 120)]);
  const INK = "rgba(66,44,24,.62)";

  function shirePlan(w, h) {
    const wide = w > 820, near = (t) => h * (.8 - .13 * Math.exp(-(((t - .17) / .15) ** 2)) - .11 * Math.exp(-(((t - .84) / .17) ** 2)) + .02 * Math.sin(t * 9 + 1));
    const holes = wide
      ? [{ t: .17, s: h * .1, door: "#4d6b2c" }, { t: .3, s: h * .055, door: "#a2742a" }, { t: .8, s: h * .078, door: "#8e3a22" }, { t: .925, s: h * .05, door: "#35606b" }]
      : [{ t: .19, s: h * .072, door: "#4d6b2c" }, { t: .82, s: h * .06, door: "#8e3a22" }];
    holes.forEach((o) => { o.x = o.t * w; o.y = near(o.t) + o.s * 1.18; o.smoke = { x: o.x + o.s * .95, y: o.y - o.s * 1.98 }; });
    return { near, holes, wide };
  }

  function hobbitHole(c, { x, y, s, door }, rnd) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineWidth = .035; c.strokeStyle = INK;
    // chimney
    c.fillStyle = "#b59a74"; c.beginPath(); c.rect(.84, -1.9, .22, .62); c.fill(); c.stroke();
    c.fillStyle = "#96603c"; c.beginPath(); c.rect(.8, -1.96, .3, .1); c.fill(); c.stroke();
    // grass mound
    c.beginPath(); c.moveTo(-2.3, 0); c.bezierCurveTo(-1.85, -.55, -1.25, -1.56, 0, -1.56); c.bezierCurveTo(1.25, -1.56, 1.85, -.55, 2.3, 0); c.quadraticCurveTo(0, .34, -2.3, 0); c.closePath();
    const g = c.createLinearGradient(0, -1.6, 0, .2); g.addColorStop(0, "#a3b464"); g.addColorStop(1, "#8ba150"); c.fillStyle = g; c.fill();
    c.beginPath(); c.moveTo(-2.3, 0); c.bezierCurveTo(-1.85, -.55, -1.25, -1.56, 0, -1.56); c.bezierCurveTo(1.25, -1.56, 1.85, -.55, 2.3, 0); c.stroke();
    // front wall
    c.beginPath(); c.moveTo(-1.72, .12); c.bezierCurveTo(-1.5, -.72, -.9, -1.14, 0, -1.14); c.bezierCurveTo(.9, -1.14, 1.5, -.72, 1.72, .12); c.closePath(); c.fillStyle = "#e6d3a6"; c.fill(); c.stroke();
    c.lineWidth = .02; c.strokeStyle = "rgba(66,44,24,.3)";
    for (let i = 0; i < 16; i++) { const px = (rnd() * 2 - 1) * 1.3, py = -.06 - rnd() * .55; c.beginPath(); c.moveTo(px, py); c.lineTo(px + .1 + rnd() * .1, py); c.stroke(); }
    // round door
    c.strokeStyle = INK; c.lineWidth = .035;
    c.beginPath(); c.arc(0, -.42, .57, 0, TAU); c.fillStyle = "#7c5530"; c.fill(); c.stroke();
    c.beginPath(); c.arc(0, -.42, .46, 0, TAU); c.fillStyle = door; c.fill(); c.stroke();
    c.save(); c.clip(); c.lineWidth = .018; c.strokeStyle = "rgba(20,12,4,.45)";
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * .17, -1); c.lineTo(i * .17, .2); c.stroke(); }
    c.restore();
    c.beginPath(); c.arc(0, -.42, .055, 0, TAU); c.fillStyle = "#f0c654"; c.fill(); c.lineWidth = .02; c.strokeStyle = INK; c.stroke();
    // round windows
    for (const m of [-1, 1]) {
      c.beginPath(); c.arc(m * .98, -.34, .23, 0, TAU); c.fillStyle = "#7c5530"; c.fill(); c.stroke();
      c.beginPath(); c.arc(m * .98, -.34, .165, 0, TAU); c.fillStyle = "#f8dc8c"; c.fill(); c.stroke();
      c.beginPath(); c.moveTo(m * .98 - .165, -.34); c.lineTo(m * .98 + .165, -.34); c.moveTo(m * .98, -.505); c.lineTo(m * .98, -.175); c.stroke();
    }
    // step, flowers
    c.fillStyle = "#cdb588"; c.beginPath(); c.rect(-.6, .1, 1.2, .1); c.fill(); c.stroke();
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1, px = side * (.66 + rnd() * 1.5), py = .12 + rnd() * .1;
      c.beginPath(); c.arc(px, py - .08, .045, 0, TAU); c.fillStyle = ["#c4452b", "#e9b52f", "#f6efe0", "#8a5a9c"][i % 4]; c.fill();
    }
    c.restore();
  }

  function tree(c, x, y, s, rnd) {
    c.strokeStyle = INK; c.lineWidth = 1.1; c.fillStyle = "#7a5a38";
    c.beginPath(); c.moveTo(x - s * .11, y); c.quadraticCurveTo(x - s * .03, y - s * .4, x - s * .05, y - s * .9); c.lineTo(x + s * .05, y - s * .9); c.quadraticCurveTo(x + s * .03, y - s * .4, x + s * .13, y); c.closePath(); c.fill(); c.stroke();
    const puffs = Array.from({ length: 26 }, () => { const a = rnd() * TAU, r = Math.sqrt(rnd()); return [x + Math.cos(a) * r * s * .56, y - s * 1.08 + Math.sin(a) * r * s * .34, s * (.16 + rnd() * .11)]; });
    puffs.forEach(([a, b, r]) => { c.beginPath(); c.arc(a, b, r, 0, TAU); c.stroke(); });
    puffs.forEach(([a, b, r]) => { c.beginPath(); c.arc(a, b, r, 0, TAU); c.fillStyle = "#7d9648"; c.fill(); });
    puffs.forEach(([a, b, r]) => { c.beginPath(); c.arc(a - r * .2, b - r * .25, r * .6, 0, TAU); c.fillStyle = "rgba(196,206,124,.36)"; c.fill(); });
  }

  function shire(c, w, h, bg) {
    const rnd = random(5), { near, holes, wide } = shirePlan(w, h);
    let g = c.createLinearGradient(0, 0, 0, h);
    [[0, "#e7d6a8"], [.4, "#f5e6bd"], [.7, "#fbe3ae"], [1, "#f5d596"]].forEach(([p, col]) => g.addColorStop(p, col));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    glow(c, w * .6, h * .6, h * .75, [[0, "#fff6d8"], [.16, "#ffefbccc"], [1, "#ffefbc00"]]);
    const hatch = (f, n, len, col, low) => { // pen strokes going down the slopes
      c.strokeStyle = col; c.lineWidth = .8;
      for (let i = 0; i < n; i++) {
        const t = rnd(), px = t * w, slope = (f(t + .01) - f(t - .01)) / (.02 * w), y0 = f(t) + 3 + rnd() * rnd() * h * low, l = len * (.5 + rnd());
        const dir = slope < 0 ? -1 : 1;
        c.beginPath(); c.moveTo(px, y0); c.quadraticCurveTo(px + dir * l * .5, y0 + l * .3, px + dir * l * .8, y0 + l); c.stroke();
      }
    };
    const layer = (f, a, b, ink) => {
      const pts = hill(w, f), gr = c.createLinearGradient(0, h * .45, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b);
      fillDown(c, pts, h, gr); c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.strokeStyle = ink; c.lineWidth = 1.2; c.stroke();
    };
    const far = (t) => h * (.63 - .055 * Math.sin(t * 7 + .6) - .03 * Math.sin(t * 15 + 2)), mid = (t) => h * (.725 - .05 * Math.sin(t * 8.5 + 3.4) - .02 * Math.sin(t * 19));
    layer(far, "#d3d3a0", "#c5c98c", "rgba(66,44,24,.28)");
    hatch(far, w / 9, 9, "rgba(66,44,24,.16)", .06);
    for (let i = 0; i < w / 42; i++) { const t = rnd(), s = h * (.02 + rnd() * .018); c.beginPath(); c.ellipse(t * w, far(t) - s * .5, s * .6, s, 0, 0, TAU); c.fillStyle = "#a9b276"; c.fill(); c.strokeStyle = "rgba(66,44,24,.25)"; c.lineWidth = .8; c.stroke(); }
    layer(mid, "#b9c07a", "#a2b062", "rgba(66,44,24,.42)");
    hatch(mid, w / 7, 11, "rgba(66,44,24,.2)", .08);
    if (wide) tree(c, w * .69, mid(.69) + h * .02, h * .15, rnd);
    tree(c, w * (wide ? .985 : .97), near(.98) + h * .04, h * .27, rnd);
    layer(near, "#93a854", "#7f9647", INK);
    hatch(near, w / 5, 13, "rgba(66,44,24,.26)", .16);
    // the road goes ever on
    const px = holes[0].x, py = holes[0].y + holes[0].s * .2;
    c.beginPath(); c.moveTo(px - holes[0].s * .4, py); c.bezierCurveTo(px + w * .02, h * .93, w * .36, h * .86, w * .47, h * 1.02); c.lineTo(w * .56, h * 1.02);
    c.bezierCurveTo(w * .42, h * .84, px + w * .05, h * .9, px + holes[0].s * .4, py); c.closePath(); c.fillStyle = "#e4cf9c"; c.fill(); c.strokeStyle = "rgba(66,44,24,.4)"; c.lineWidth = 1; c.stroke();
    holes.slice().reverse().forEach((o) => hobbitHole(c, o, rnd));
    // fence
    c.strokeStyle = "rgba(84,56,30,.85)"; c.lineWidth = 2; const from = wide ? .57 : .6, to = wide ? .72 : .7, post = [];
    for (let t = from; t <= to; t += 17 / w) post.push([t * w, near(t) + h * .06]);
    post.forEach(([a, b]) => { c.beginPath(); c.moveTo(a, b + 7); c.lineTo(a, b - 11); c.stroke(); });
    c.lineWidth = 1.4; for (const d of [-7, -1]) { c.beginPath(); post.forEach(([a, b], i) => (i ? c.lineTo(a, b + d) : c.moveTo(a, b + d))); c.stroke(); }
    g = c.createLinearGradient(0, h * .9, 0, h); g.addColorStop(0, bg + "00"); g.addColorStop(1, bg); c.fillStyle = g; c.fillRect(0, h * .9, w, h * .1);
  }

  /* ================================================================ banner */

  function banner(host, root, state) {
    const back = el("canvas", "lotr-scene"), front = el("canvas", "lotr-scene");
    for (const e of [back, front]) { e.setAttribute("aria-hidden", "true"); host.append(e); }
    const rnd = Math.random, look = { x: 0, y: 0 }, pointer = { x: null, y: null, at: 0 };
    let c, w = 0, h = 0, dark, plan, bits = [], puffs = [], rockets = [], open = 1, raf = 0, last = 0, seen = true, dead = false;

    const build = () => {
      w = host.clientWidth; h = host.clientHeight; dark = root.dataset.theme === "dark";
      const bg = getComputedStyle(root).getPropertyValue("--bg").trim();
      const b = size(back, w, h); c = size(front, w, h);
      plan = dark ? mordorPlan(w, h) : shirePlan(w, h);
      (dark ? mordor : shire)(b, w, h, bg);
      bits = dark ? Array.from({ length: Math.round(w / 16) }, () => ({ x: rnd() * w, y: rnd() * h, v: 10 + rnd() * 34, r: .5 + rnd() * 1.5, p: rnd() * TAU })) : [];
      puffs = []; rockets = [];
      const from = dark ? [{ x: plan.doom.x, y: plan.doom.y }] : plan.holes.map((o) => o.smoke);
      from.forEach((o, k) => { const n = dark ? 22 : 7; for (let i = 0; i < n; i++) puffs.push({ o, k, a: i / n }); });
      draw(performance.now(), 0);
    };

    const firework = (x, y) => {
      const cols = [["#c4351c", "#e8a020"], ["#e08a12", "#c4351c"], ["#3f7a3a", "#d9a21c"], ["#2f6f8a", "#c4351c"], ["#8a3f86", "#e0a01c"]][Math.floor(rnd() * 5)];
      rockets.push({ x, y, x0: x + (rnd() - .5) * 90, y0: h * .86, t: 0, cols, rays: Array.from({ length: 58 }, (_, i) => ({ a: rnd() * TAU, v: h * (.12 + rnd() * .22), c: cols[i % 2] })) });
    };

    function draw(now, dt) {
      c.clearRect(0, 0, w, h);
      if (dark) {
        const { eye, doom } = plan;
        if (pointer.x === null || now - pointer.at > 6000) { // nobody moves: it searches
          look.tx = Math.sin(now / 1900) * .9; look.ty = Math.sin(now / 2700) * .5 + .3;
        } else {
          const r = host.getBoundingClientRect(), dx = pointer.x - r.left - eye.x, dy = pointer.y - r.top - eye.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 160);
          look.tx = dx / d * k; look.ty = dy / d * k;
        }
        const f = dt ? 1 - Math.exp(-dt * 7) : 1; look.x += (look.tx - look.x) * f; look.y += (look.ty - look.y) * f;
        open += ((state.over ? 0 : 1) - open) * (dt ? 1 - Math.exp(-dt * 1.2) : 1); if (state.over && open < .02) open = 0;
        for (const p of puffs) { // smoke of Mount Doom
          p.a = (p.a + dt * .035) % 1; const r = h * (.03 + p.a * .2), x = p.o.x + p.a * p.a * w * .16 + Math.sin(p.a * 9 + p.o.x) * 10, y = p.o.y - p.a * h * .5;
          glow(c, x, y, r, [[0, `rgba(${Math.round(mix(120, 22, Math.min(1, p.a * 2.4)))},${Math.round(mix(40, 9, Math.min(1, p.a * 2.4)))},9,${.42 * Math.sin(Math.PI * Math.min(1, p.a + .08))})`], [1, "rgba(10,5,5,0)"]]);
        }
        c.globalCompositeOperation = "lighter";
        glow(c, doom.x, doom.y, h * .16 * (1 + .1 * Math.sin(now / 210) * Math.sin(now / 340)), [[0, "rgba(255,170,70,.75)"], [.35, "rgba(255,80,14,.3)"], [1, "rgba(0,0,0,0)"]]);
        if (open > .1) { // its gaze sweeps the plain
          const a = Math.atan2(look.y * .9 + .02, look.x || .01), L = Math.hypot(w, h), g = c.createRadialGradient(eye.x, eye.y, eye.s, eye.x, eye.y, L * .8);
          g.addColorStop(0, `rgba(255,140,50,${.07 * open})`); g.addColorStop(1, "rgba(255,90,20,0)"); c.fillStyle = g;
          for (const wide of [.09, .078, .066, .052, .036]) { c.beginPath(); c.moveTo(eye.x, eye.y); c.arc(eye.x, eye.y, L, a - wide, a + wide); c.closePath(); c.fill(); }
        }
        c.globalCompositeOperation = "source-over";
        if (open > 0) drawEye(c, eye.x, eye.y, eye.s, now, look, open);
        for (const b of bits) { // embers, then falling ash once the Ring is destroyed
          b.y += (state.over ? .5 : -1) * b.v * dt; if (b.y < -4) { b.y = h; b.x = rnd() * w; } else if (b.y > h + 4) b.y = 0;
          c.globalAlpha = state.over ? .5 : .45 + .45 * Math.sin(now / 260 + b.p); c.fillStyle = state.over ? "#b7aaa0" : "#ff9a3c";
          c.beginPath(); c.arc(b.x + Math.sin(now / 900 + b.p) * 12, b.y, b.r, 0, TAU); c.fill();
        }
        c.globalAlpha = 1;
      } else {
        for (const p of puffs) {
          p.a = (p.a + dt * .07) % 1; const s = plan.holes[p.k].s, x = p.o.x + s * (p.a * p.a * 1.5 + Math.sin(p.a * 8 + p.k) * .12), y = p.o.y - p.a * s * 2.3;
          c.beginPath(); c.arc(x, y, s * (.07 + p.a * .2), 0, TAU); c.fillStyle = `rgba(250,243,226,${.75 * (1 - p.a)})`; c.fill();
          c.strokeStyle = `rgba(66,44,24,${.3 * (1 - p.a)})`; c.lineWidth = .8; c.stroke();
        }
        rockets = rockets.filter((r) => r.t < 2.9);
        for (const r of rockets) {
          r.t += dt; const up = Math.min(1, r.t / .8);
          if (up < 1) {
            const k = 1 - (1 - up) ** 2, x = mix(r.x0, r.x, k), y = mix(r.y0, r.y, k);
            c.strokeStyle = r.cols[0]; c.lineWidth = 2; c.beginPath(); c.moveTo(mix(r.x0, r.x, Math.max(0, k - .09)), mix(r.y0, r.y, Math.max(0, k - .09))); c.lineTo(x, y); c.stroke();
          } else {
            const t = r.t - .8, k = 1 - Math.exp(-t * 2.6), tail = 1 - Math.exp(-Math.max(0, t - .16) * 2.6); c.lineCap = "round"; c.lineWidth = 2; c.globalAlpha = clamp((2.1 - t) / 1.3, 0, 1);
            for (const s of r.rays) {
              const dx = Math.cos(s.a) * s.v, dy = Math.sin(s.a) * s.v, fall = 26 * t * t;
              c.strokeStyle = s.c; c.beginPath(); c.moveTo(r.x + dx * tail, r.y + dy * tail + fall * .8); c.lineTo(r.x + dx * k, r.y + dy * k + fall); c.stroke();
            }
            c.globalAlpha = 1;
          }
        }
      }
    }

    const loop = (now) => { raf = 0; draw(now, Math.min(.05, (now - last) / 1000)); last = now; go(); };
    const go = () => { if (!raf && !dead && seen && !document.hidden && !calm()) raf = requestAnimationFrame(loop); };
    const wake = () => { last = performance.now(); go(); };
    const move = (ev) => { pointer.x = ev.clientX; pointer.y = ev.clientY; pointer.at = performance.now(); };
    const click = (ev) => { if (dark || calm()) return; const r = host.getBoundingClientRect(); firework(ev.clientX - r.left, Math.min(ev.clientY - r.top, h * .6)); };
    const view = new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; wake(); }), resize = new ResizeObserver(() => { if (host.clientWidth !== w || host.clientHeight !== h) build(); });
    addEventListener("pointermove", move, { passive: true }); host.addEventListener("click", click); document.addEventListener("visibilitychange", wake);
    build(); view.observe(host); resize.observe(host); wake();
    return {
      build,
      hello() { if (!dark && !calm()) { firework(w * .36, h * .26); setTimeout(() => { if (!dead && !dark) firework(w * .66, h * .2); }, 650); } },
      refresh() { if (calm()) draw(performance.now(), 0); },
      stop() { dead = true; cancelAnimationFrame(raf); view.disconnect(); resize.disconnect(); removeEventListener("pointermove", move); host.removeEventListener("click", click); document.removeEventListener("visibilitychange", wake); back.remove(); front.remove(); },
    };
  }

  /* ================================================================ road */

  const STOPS = ["Cul-de-Sac", "Bree", "Fondcombe", "Moria", "Lothlórien", "Marais des Morts", "Cirith Ungol", "Montagne du Destin"];
  const hobbit = (cls, pack) => `<svg class="${cls}" width="18" height="30" viewBox="0 0 18 30"><path class="leg" d="M8 22v6h2"/><path class="leg" d="M10 22v6h2"/>
    <path stroke="none" d="M9 7.5c-3 1-5 8-5.4 16 3 1.3 8.600 1.300 11 0C14.300 16 12.500 8.500 9 7.500z"/><circle stroke="none" cx="9.600" cy="5.200" r="3.300"/><circle stroke="none" cx="7.400" cy="4" r="1.700"/><circle stroke="none" cx="9.800" cy="2.400" r="1.700"/>${pack}</svg>`;
  const WALKERS = hobbit("frodon", '<path fill="none" stroke-width="1.300" d="M15.500 9v19"/>') +
    hobbit("sam", '<rect stroke="none" x="-.5" y="8.500" width="6.500" height="9.500" rx="2"/><circle stroke="none" cx="1" cy="19.500" r="2"/>') +
    `<svg class="gollum" width="24" height="16" viewBox="0 0 24 16"><path class="leg" d="M5 10l-2 5h2"/><path class="leg" d="M17 9l1 6h2"/><path fill="none" stroke-width="3" stroke-linecap="round" d="M5 10c2-5 8-6 12-2"/><circle stroke="none" cx="19.500" cy="6" r="3"/></svg>`;

  function road(state, onOver) {
    const box = el("div", "lotr-road"), way = el("div", "lotr-way"), walk = el("div", "lotr-walk", WALKERS), end = el("div", "lotr-end");
    box.setAttribute("aria-hidden", "true"); end.textContent = "L'Anneau est détruit.";
    const marks = STOPS.map((name, i) => {
      const s = el("span", "lotr-stop"), n = el("span", "lotr-name"); n.textContent = name;
      for (const e of [s, n]) e.style.setProperty("--x", i / (STOPS.length - 1));
      return [s, n];
    });
    way.append(el("div", "lotr-done"), ...marks.flat(), walk, end); box.append(way); document.body.append(box);
    let before = scrollY, still = 0;
    const update = () => {
      const room = document.documentElement.scrollHeight - innerHeight, useful = room > 160;
      box.hidden = !useful; document.body.classList.toggle("lotr-has-road", useful);
      if (!useful) return;
      const at = clamp(scrollY / (room - 2), 0, 1), step = at * (STOPS.length - 1);
      way.style.setProperty("--at", at);
      marks.forEach(([s, n], i) => { s.classList.toggle("on", step >= i - .02); n.classList.toggle("on", step >= i - .02); n.classList.toggle("here", Math.floor(step + .02) === i); });
      walk.classList.toggle("followed", step >= 3); // Gollum joins in Moria
      if (scrollY !== before) {
        walk.classList.toggle("back", scrollY < before); walk.classList.add("go"); before = scrollY;
        clearTimeout(still); still = setTimeout(() => walk.classList.remove("go"), 180);
      }
      if (at >= .998 && !state.over) { state.over = true; box.classList.add("over"); onOver(); }
    };
    const resize = new ResizeObserver(update); resize.observe(document.body);
    addEventListener("scroll", update, { passive: true }); addEventListener("resize", update); update();
    return { stop() { resize.disconnect(); removeEventListener("scroll", update); removeEventListener("resize", update); clearTimeout(still); box.remove(); document.body.classList.remove("lotr-has-road"); } };
  }

  /* ================================================================ whole mode */

  const BOOKS = { 1: "La Communauté de l'Anneau", 2: "Les Deux Tours", 3: "Le Retour du Roi" };
  const ICONS = {
    dark: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="9"/><path d="M8 4v16M12 3v18M16 4v16" stroke-width=".8"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/></svg>',
    light: '<svg width="26" height="24" viewBox="0 0 26 24" fill="none" stroke="currentColor" stroke-width="1.500"><path d="M2 12Q13 1 24 12Q13 23 2 12z"/><path d="M13 6.500q3 5.500 0 11q-3-5.500 0-11z" fill="currentColor"/></svg>',
  };
  let undo = [];

  function furnish(root, quit) {
    const state = { over: false }, host = document.querySelector(".hero-top");
    document.querySelectorAll("h2").forEach((t) => {
      const m = /^\s*BUT\s*([123])\b/i.exec(t.textContent);
      if (m) { t.dataset.lotrBook = BOOKS[m[1]]; undo.push(() => delete t.dataset.lotrBook); }
    });
    const scene = host && banner(host, root, state);
    if (scene) undo.push(() => scene.stop());
    const way = road(state, () => scene && scene.refresh()); undo.push(() => way.stop());

    const btn = document.querySelector(".theme");
    const sign = () => { // the ☾ button goes from one land to the other
      if (!btn) return;
      const dark = root.dataset.theme === "dark";
      btn.innerHTML = dark ? ICONS.dark : ICONS.light; btn.title = dark ? "Rentrer dans la Comté" : "Partir pour le Mordor"; btn.setAttribute("aria-label", btn.title);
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
      let scene, done = false;
      const reveal = () => {
        if (done) return; done = true;
        show(); if (intro) scrollTo({ top: 0, behavior: "instant" });
        scene = furnish(root, quit);
      };
      if (intro && !calm()) {
        try { await opening(base, reveal); } catch (e) { document.querySelectorAll(".lotr-intro").forEach((x) => x.remove()); console.warn(e); }
        reveal();
        if (scene) scene.hello();
      } else reveal();
    },
    stop() { undo.reverse().forEach((f) => f()); undo = []; },
  };
})();
