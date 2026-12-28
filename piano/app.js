// The page: settings, game, on-screen keyboard.
(function () {
  'use strict';

  const { Music, Score, Sound } = window;
  const $ = (id) => document.getElementById(id);
  const svg = $('score').querySelector('svg');

  const STORE = 'lecture-notes';
  const DEFAULTS = { fifths: 0, mode: 'major', staves: 'both', ledger: 2, accidentals: 0, names: true, sound: 'normal' };
  const CHOICES = { mode: ['major', 'minor'], staves: ['treble', 'bass', 'both'], sound: ['normal', 'always', 'off'] };
  const LIMITS = { fifths: [-7, 7], ledger: [0, 5], accidentals: [0, 50] };        // accidentals in %

  // Notes missed or slow to come are drawn more often. Extra weight (0 = like the others) added by each event;
  // it is halved each time the note is played without trouble.
  const MISSED = 3, SLOW = 1, MAX_BOOST = 9;
  const SLOW_RATIO = 1.8, DISTRACTED = 15000;                                      // times the usual time; ms

  const settings = { ...DEFAULTS };
  let boost = {};                                            // { "treble35": extra weight }
  let plan = null, line = [], index = 0, mark = null, missed = false;
  let since = null, times = [];                              // last good answer; recent answer times (ms)

  // ---------------------------------------------------------------- kept on the phone

  function load() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { /* nothing usable */ }
    for (const [k, v] of Object.entries(saved.settings || {})) {
      const ok = CHOICES[k] ? CHOICES[k].includes(v)
        : LIMITS[k] ? Number.isInteger(v) && v >= LIMITS[k][0] && v <= LIMITS[k][1]
          : k in DEFAULTS && typeof v === 'boolean';
      if (ok) settings[k] = v;
    }
    for (const [id, v] of Object.entries(saved.boost || {})) {
      if (/^(treble|bass)\d+$/.test(id) && v > 0) boost[id] = Math.min(v, MAX_BOOST);
    }
  }

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify({ settings, boost })); } catch { /* private browsing */ }
  }

  // ---------------------------------------------------------------- game

  const options = () => ({ fifths: settings.fifths, mode: settings.mode, ledger: settings.ledger,
    accidentals: settings.accidentals / 100, staves: settings.staves === 'both' ? ['treble', 'bass'] : [settings.staves] });

  function show() {
    mark = Score.draw(svg, plan, line);
    mark(index);
  }

  function newLine() {
    const last = line.length ? line[line.length - 1].id : null;
    line = Music.makeLine(plan.count, options(), boost, last);
    index = 0;
    missed = false;
    since = null;                                            // finding the first note takes longer: not timed
    show();
  }

  // The screen was turned or resized: same notes, unless they no longer fit.
  function resize() {
    const { clientWidth: w, clientHeight: h } = $('score');
    if (!w || !h) return;
    plan = Score.layout(w, h, options());
    if (!line.length) return newLine();
    line.length = Math.min(line.length, Math.max(plan.count, index + 1));
    show();
  }

  function press(key) {
    const note = line[index], pc = Number(key.dataset.pc);
    const right = Music.mod(note.midi, 12) === pc;
    Sound.play(right ? note.midi : note.midi + Music.mod(pc - note.midi + 6, 12) - 6);   // wrong key: closest octave
    if (!right) {
      flash(key, 'wrong', 450);
      flash(mark(index), 'wrong', 450);
      if (!missed) learn(note.id, MISSED);
      missed = true;
      return;
    }
    flash(key, 'right', 180);
    const now = performance.now();
    if (!missed) learn(note.id, since !== null && isSlow(now - since) ? SLOW : 0);
    missed = false;
    since = now;
    index++;
    if (index < line.length) mark(index); else newLine();
  }

  function isSlow(time) {
    if (time > DISTRACTED) return false;
    const usual = times.slice().sort((a, b) => a - b)[Math.floor(times.length / 2)];
    const slow = times.length >= 8 && time > SLOW_RATIO * usual;
    times = [...times.slice(-29), time];
    return slow;
  }

  function learn(id, extra) {
    const b = extra ? Math.min(MAX_BOOST, (boost[id] || 0) + extra) : (boost[id] || 0) / 2;
    if (b < 0.3) delete boost[id]; else boost[id] = b;
    save();
  }

  const flashes = new Map();
  function flash(element, name, time) {
    clearTimeout(flashes.get(element));
    element.classList.remove('right', 'wrong');
    element.classList.add(name);
    flashes.set(element, setTimeout(() => { element.classList.remove(name); flashes.delete(element); }, time));
  }

  // ---------------------------------------------------------------- keyboard

  function buildKeys() {
    const add = (pc, cls, label, text) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.dataset.pc = pc;
      b.setAttribute('aria-label', label);
      if (text) b.appendChild(document.createElement('span')).textContent = text;
      return $('keys').appendChild(b);
    };
    [0, 2, 4, 5, 7, 9, 11].forEach((pc, i) => add(pc, 'white', 'CDEFGAB'[i], 'CDEFGAB'[i]));
    // Position: line between two white keys, slightly shifted as on a real piano (% of the width)
    for (const [pc, label, after, shift] of [[1, 'C♯ ou D♭', 1, -1], [3, 'D♯ ou E♭', 2, 1], [6, 'F♯ ou G♭', 4, -1.2], [8, 'G♯ ou A♭', 5, 0], [10, 'A♯ ou B♭', 6, 1.2]]) {
      add(pc, 'black', label).style.left = `${after * 100 / 7 + shift}%`;
    }
    $('keys').addEventListener('pointerdown', (e) => {
      const key = e.target.closest('button');
      if (key && e.button === 0) press(key);
    });
    $('keys').addEventListener('click', (e) => {             // Enter or space on a selected key
      const key = e.target.closest('button');
      if (key && e.detail === 0) press(key);
    });
  }

  // ---------------------------------------------------------------- settings

  function buildScales() {
    const order = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7];            // easiest first
    for (const [mode, title, word] of [['major', 'Majeures', 'majeur'], ['minor', 'Mineures', 'mineur']]) {
      const group = $('scale').appendChild(document.createElement('optgroup'));
      group.label = title;
      for (const f of order) {
        const signs = f ? ` (${Math.abs(f)} ${f > 0 ? '♯' : '♭'})` : '';
        group.appendChild(new Option(`${Music.tonicOf(f, mode)} ${word}${signs}`, `${mode} ${f}`));
      }
    }
  }

  function drawClefs() {
    for (const span of document.querySelectorAll('[data-clefs]')) {
      let x = 0, paths = '';
      for (const name of span.dataset.clefs.split(' ')) {
        const [left, bottom, right, top] = window.Glyphs[name].box;
        paths += `<path transform="translate(${x - left} ${(top + bottom) / 2}) scale(1 -1)" d="${window.Glyphs[name].d}"/>`;
        x += right - left + 220;
      }
      span.innerHTML = `<svg viewBox="0 -900 ${x - 220} 1800" aria-hidden="true">${paths}</svg>`;
    }
  }

  const SOUND_HINTS = { normal: 'coupé par le mode silencieux', always: 'même en mode silencieux ; peut arrêter ta musique', off: '' };

  function render() {
    $('scale').value = `${settings.mode} ${settings.fifths}`;
    for (const name of ['staves', 'sound']) document.querySelector(`[name=${name}][value=${settings[name]}]`).checked = true;
    $('ledger').textContent = settings.ledger;
    $('accidentals').textContent = settings.accidentals + ' %';
    for (const b of document.querySelectorAll('[data-key]')) {
      b.disabled = settings[b.dataset.key] === LIMITS[b.dataset.key][b.dataset.by > 0 ? 1 : 0];
    }
    $('range').textContent = options().staves.slice().reverse()
      .map((s) => Music.rangeOf(s, settings.ledger).map((d) => Music.nameOf(d, 0)).join(' à ')).join(' et ');
    $('names').checked = settings.names;
    $('keys').classList.toggle('no-names', !settings.names);
    $('sound-hint').textContent = SOUND_HINTS[settings.sound];
    const n = Object.keys(boost).length;
    $('missed').textContent = n ? `${n} ${n > 1 ? 'reviennent' : 'revient'} plus souvent` : 'aucune pour l’instant';
    $('forget').disabled = !n;
  }

  // ---------------------------------------------------------------- without network (sw.js)

  // Not in the preview of the site editor (127.0.0.1), where a change must show at once.
  const storable = 'serviceWorker' in navigator && /^https?:$/.test(location.protocol) && location.hostname !== '127.0.0.1';

  // Once everything is loaded: makes the copy on the first visit, afterwards looks for a new version for the next time.
  function keepCopy() {
    if (!storable) return;
    const { serviceWorker, storage } = navigator;
    if (serviceWorker.controller) serviceWorker.controller.postMessage('refresh');
    serviceWorker.register('sw.js').catch(() => { /* private browsing */ });
    if (storage && storage.persist) storage.persist().catch(() => {});
  }

  async function showCopy() {
    const registration = storable && await navigator.serviceWorker.getRegistration().catch(() => null);
    const made = registration && registration.active && (await caches.keys()).some((k) => k.startsWith('piano-'));
    $('copy').textContent = !storable ? 'pas disponible ici'
      : made ? 'la page s’ouvre aussi sans réseau'
        : 'pas encore prêt : laisse la page ouverte un instant avec du réseau';
  }

  function change(values) {
    Object.assign(settings, values);
    save();
    render();
    if ('sound' in values) return Sound.setMode(settings.sound);
    if ('names' in values) return;
    times = [];                                              // the usual time is not the same any more
    const { clientWidth, clientHeight } = $('score');
    plan = Score.layout(clientWidth, clientHeight, options());
    newLine();
  }

  function bindSettings() {
    $('scale').addEventListener('change', (e) => {
      const [mode, fifths] = e.target.value.split(' ');
      change({ mode, fifths: Number(fifths) });
    });
    $('open').addEventListener('click', () => { since = null; render(); showCopy(); $('settings').showModal(); $('title').focus(); });
    $('close').addEventListener('click', () => $('settings').close());
    $('settings').addEventListener('click', (e) => {
      if (e.target === $('settings')) return $('settings').close();                 // outside the panel
      const b = e.target.closest('[data-key]');
      if (b) change({ [b.dataset.key]: settings[b.dataset.key] + Number(b.dataset.by) });
    });
    $('settings').addEventListener('change', (e) => {
      if (e.target.type === 'radio') change({ [e.target.name]: e.target.value });
      if (e.target.id === 'names') change({ names: e.target.checked });
    });
    $('forget').addEventListener('click', () => { boost = {}; save(); render(); });
  }

  // ---------------------------------------------------------------- start

  load();
  buildKeys();
  buildScales();
  drawClefs();
  bindSettings();
  render();
  Sound.setMode(settings.sound);
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(type, Sound.unlock);
  document.addEventListener('visibilitychange', () => { since = null; });
  resize();
  new ResizeObserver(resize).observe($('score'));

  const sounds = document.createElement('script');           // 0.7 MB: after the page is ready to use
  sounds.src = 'sounds.js';
  sounds.onload = () => { Sound.load(window.PianoSamples); keepCopy(); };
  document.body.appendChild(sounds);
})();
