// Music theory: scales, places on the staves, random choice of the notes. Nothing is drawn here.
(function (global) {
  'use strict';

  const LETTERS = 'CDEFGAB';
  const SEMITONES = [0, 2, 4, 5, 7, 9, 11];                  // of each letter above C
  const SHARPS = 'FCGDAEB', FLATS = 'BEADGCF';               // order in the key signature
  const TONICS = {                                           // from 7 flats to 7 sharps
    major: ['C♭', 'G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯'],
    minor: ['A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D♯', 'A♯'],
  };

  // A place on a staff is counted in diatonic steps: 7 x octave + letter (C4 = 28).
  const STAVES = { treble: { bottom: 30 }, bass: { bottom: 18 } };   // lowest line: E4, G2

  const mod = (n, m) => ((n % m) + m) % m;

  // -1, 0 or 1: what the key signature does to a letter (0 to 6). fifths: -7 (7 flats) to 7 (7 sharps).
  function signatureAlter(letter, fifths) {
    const order = fifths > 0 ? SHARPS : FLATS;
    return order.indexOf(LETTERS[letter]) < Math.abs(fifths) ? Math.sign(fifths) : 0;
  }

  const midiOf = (d, alter) => 12 * (Math.floor(d / 7) + 1) + SEMITONES[mod(d, 7)] + alter;

  const nameOf = (d, alter) => LETTERS[mod(d, 7)] + ({ 1: '♯', '-1': '♭' }[alter] || '') + Math.floor(d / 7);

  const tonicOf = (fifths, mode) => TONICS[mode][fifths + 7];

  // Lowest and highest places of a staff, with the note beyond the last ledger line.
  function rangeOf(staff, ledger) {
    const { bottom } = STAVES[staff];
    return [bottom - 1 - 2 * ledger, bottom + 9 + 2 * ledger];
  }

  // An alteration that takes a letter out of the scale, spelled as in real pieces, or null if there is none:
  // a natural for a letter of the key signature, a sharp or a flat for the others. Never E♯, B♯, C♭, F♭,
  // nor another name for a note of the scale (no G♭ in G major).
  function outsideAlter(letter, fifths, random) {
    if (signatureAlter(letter, fifths) !== 0) return inScale(SEMITONES[letter], fifths) ? null : 0;
    const choices = [1, -1].filter((a) =>
      !(a > 0 ? 'EB' : 'CF').includes(LETTERS[letter]) && !inScale(SEMITONES[letter] + a, fifths));
    return choices.length ? choices[Math.floor(random() * choices.length)] : null;
  }

  function inScale(semitone, fifths) {
    return SEMITONES.some((s, i) => mod(s + signatureAlter(i, fifths) - semitone, 12) === 0);
  }

  // Alteration of the next note. In minor, the note outside the scale is mostly the leading tone (G♯ in A minor).
  function chooseAlter(letter, o, random) {
    const own = signatureAlter(letter, o.fifths);
    let chance = o.accidentals;
    const leading = mod(LETTERS.indexOf(tonicOf(o.fifths, o.mode)[0]) - 1, 7);
    if (o.mode === 'minor' && signatureAlter(leading, o.fifths) < 1) {        // already sharp: would need a double sharp
      if (letter === leading) return random() < 3 * chance ? own + 1 : own;
      chance *= 2 / 3;
    }
    const outside = random() < chance ? outsideAlter(letter, o.fifths, random) : null;
    return outside === null ? own : outside;
  }

  // `count` random notes: { id, staff, d, alter, sign, midi }. sign: alteration written before the note, or null.
  // o: { fifths, mode, staves: ['treble', 'bass'], ledger, accidentals: 0 to 1 }
  // boost: { id: extra weight } of the notes to see more often (0 = like the others).
  function makeLine(count, o, boost, previousId, random = Math.random) {
    const places = o.staves.flatMap((staff) => {
      const [low, high] = rangeOf(staff, o.ledger);
      return Array.from({ length: high - low + 1 }, (_, i) => ({ id: staff + (low + i), staff, d: low + i }));
    });
    // No bar lines here, so nobody could tell how long an accidental lasts: a sign is written again on the next
    // note of the same letter, even in another octave, whenever a reader could hesitate.
    const inForce = [...LETTERS].map((_, i) => signatureAlter(i, o.fifths));
    const line = [];
    let last = previousId;
    while (line.length < count) {
      const { id, staff, d } = pick(places.filter((p) => p.id !== last), boost, random);
      const letter = mod(d, 7), own = signatureAlter(letter, o.fifths);
      const alter = chooseAlter(letter, o, random);
      const sign = alter !== own || inForce[letter] !== own ? alter : null;
      inForce[letter] = alter;
      line.push({ id, staff, d, alter, sign, midi: midiOf(d, alter) });
      last = id;
    }
    return line;
  }

  function pick(places, boost, random) {
    const weights = places.map((p) => 1 + (boost[p.id] || 0));
    let r = random() * weights.reduce((a, b) => a + b, 0);
    return places.find((_, i) => (r -= weights[i]) < 0) || places[places.length - 1];
  }

  global.Music = { STAVES, signatureAlter, midiOf, nameOf, tonicOf, rangeOf, makeLine, mod };
})(window);
