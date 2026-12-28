// Draws the staves and one line of notes in an SVG. The unit is the staff space (distance between two lines).
(function (global) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const { STAVES, rangeOf } = global.Music;
  const SHARPS_AT = [38, 35, 39, 36, 33, 37, 34];            // key signature on the treble staff: F C G D A E B
  const FLATS_AT = [34, 37, 33, 36, 32, 35, 31];             // B E A D G C F
  const GLYPH = 1 / 250;                                     // Bravura outlines: 250 units per space
  const HEAD = 1.18, STEM = 3.5, LEDGER = 0.4;               // width of a head, stem, ledger line beyond the head
  const SIGN = { '-1': ['flat', 0.9], 0: ['natural', 0.67], 1: ['sharp', 1] };       // symbol and its width
  const signatureStep = (fifths) => (fifths > 0 ? 1.08 : 0.95);                      // between two signs
  const MAX_SPACE = 16;                                      // pixels
  const MIN_NOTES = 7, MAX_NOTES = 14;

  // Size of a space and number of notes that fit in width x height pixels.
  // o: { staves: ['treble', 'bass'], ledger, fifths, accidentals }
  function layout(width, height, o) {
    const both = o.staves.length > 1;
    const edge = o.ledger + (o.accidentals ? 2 : 1.2);
    const top = Math.max(edge, 2.1), bottom = Math.max(edge, 1.8);          // room for the clef and the sharps
    // Between the staves: enough for the ledger lines of both, a little less when the screen is not high enough
    const best = Math.max(5.5, 2 * o.ledger + 3), least = Math.min(9, best);
    const others = top + 4 + (both ? 4 : 0) + bottom;
    const left = both ? 1 : 0.1;
    const start = left + 3.5 + Math.abs(o.fifths) * signatureStep(o.fifths) + 0.7, end = 0.4;
    const column = o.accidentals ? 3.2 : 2.7;
    const space = Math.min(height / (others + (both ? least : 0)), width / (start + MIN_NOTES * column + end), MAX_SPACE);
    const w = width / space, h = height / space;
    const gap = both ? Math.min(best, Math.max(least, h - others)) : 0, rows = others + gap;
    const first = (h - rows) / 2 + top + 4;                                 // lowest line of the upper staff
    const y = { [o.staves[0]]: first };
    if (both) y[o.staves[1]] = first + gap + 4;
    const count = Math.min(MAX_NOTES, Math.max(4, Math.floor((w - start - end) / column)));
    const shift = o.accidentals ? 0.4 : 0;                                  // to centre a head and its sign
    return { w, h, y, left, start, end, count, shift, fifths: o.fifths, staves: o.staves, band: [first - 4 - top, rows] };
  }

  function add(parent, tag, attrs) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return parent.appendChild(e);
  }

  function glyph(parent, name, x, y) {
    return add(parent, 'path', { d: global.Glyphs[name].d, transform: `translate(${x} ${y}) scale(${GLYPH} ${-GLYPH})` });
  }

  const rule = (parent, x1, x2, y) => add(parent, 'line', { x1, x2, y1: y, y2: y, class: 'rule' });

  function draw(svg, plan, line) {
    const { w, h, y, left, start, end, fifths, staves } = plan;
    const yOf = (staff, d) => y[staff] - (d - STAVES[staff].bottom) / 2;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.textContent = '';
    const column = (w - start - end) / line.length;
    const top = y[staves[0]] - 4, bottom = y[staves[staves.length - 1]];
    const band = add(svg, 'rect', { class: 'band', width: Math.min(column, 3.4), y: plan.band[0], height: plan.band[1] });

    for (const staff of staves) {
      for (let i = 0; i < 5; i++) rule(svg, left, w - 0.05, y[staff] - i);
      if (staff === 'treble') glyph(svg, 'gClef', left + 0.4, y.treble - 1);
      else glyph(svg, 'fClef', left + 0.4, y.bass - 3);
      for (let i = 0; i < Math.abs(fifths); i++) {
        const d = (fifths > 0 ? SHARPS_AT : FLATS_AT)[i] - (staff === 'bass' ? 14 : 0);
        glyph(svg, fifths > 0 ? 'sharp' : 'flat', left + 3.5 + i * signatureStep(fifths), yOf(staff, d));
      }
    }
    for (const x of [left, w - 0.05]) add(svg, 'line', { x1: x, x2: x, y1: top, y2: bottom, class: 'rule' });
    if (staves.length > 1) {
      add(svg, 'path', { d: global.Glyphs.brace.d,
        transform: `translate(0.05 ${bottom}) scale(${0.8 / 69} ${-(bottom - top) / 1000})` });
    }

    const group = add(svg, 'g', { class: 'notes' });
    const notes = line.map((n, i) => {
      const x = start + (i + 0.5) * column, head = x + plan.shift - HEAD / 2, ny = yOf(n.staff, n.d);
      const g = add(group, 'g', { class: 'note' });
      const low = STAVES[n.staff].bottom, step = n.d - low;
      for (let d = low - 2; d >= n.d; d -= 2) rule(g, head - LEDGER, head + HEAD + LEDGER, yOf(n.staff, d));
      for (let d = low + 10; d <= n.d; d += 2) rule(g, head - LEDGER, head + HEAD + LEDGER, yOf(n.staff, d));
      glyph(g, 'black', head, ny);
      if (n.sign !== null) {
        const [name, width] = SIGN[n.sign], clear = step < -1 || step > 9 ? LEDGER + 0.12 : 0.25;
        glyph(g, name, head - clear - width, ny);
      }
      // Stem towards the middle of the staff; it reaches the middle line when the note is far away.
      const up = step < 4, sx = up ? head + HEAD - 0.06 : head + 0.06, middle = y[n.staff] - 2;
      const tip = up ? Math.min(ny - STEM, middle) : Math.max(ny + STEM, middle);
      add(g, 'line', { x1: sx, x2: sx, y1: ny + (up ? -0.17 : 0.17), y2: tip, class: 'stem' });
      return { g, x };
    });

    // Highlights note i; the ones before are done.
    return function mark(i) {
      notes.forEach((n, j) => { n.g.setAttribute('class', j < i ? 'note done' : 'note'); });
      if (notes[i]) band.setAttribute('x', notes[i].x - band.width.baseVal.value / 2);
      return notes[i] && notes[i].g;
    };
  }

  global.Score = { layout, draw, rangeOf };
})(window);
