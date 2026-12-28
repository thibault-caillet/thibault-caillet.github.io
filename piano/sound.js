// Piano sound: recorded notes (sounds.js), one every three semitones; the others are played slightly faster or slower.
(function (global) {
  'use strict';

  const RING = 1.6;                                          // seconds before a note dies away by itself
  const available = 'AudioContext' in global && 'OfflineAudioContext' in global;   // otherwise the page works without sound
  const samples = new Map();                                 // midi -> { buffer, start }
  let context = null, output = null, silent = false;
  let voices = [], waiting = null;

  // Called when sounds.js has arrived. Decoding needs no touch of the screen, unlike playing.
  async function load(files) {
    if (!available) return;
    const decoder = new OfflineAudioContext(1, 1, 44100);
    await Promise.all(Object.keys(files).map(async (midi) => {
      const bytes = Uint8Array.from(atob(files[midi]), (c) => c.charCodeAt(0));
      const buffer = await decoder.decodeAudioData(bytes.buffer);
      samples.set(Number(midi), { buffer, start: attack(buffer) });
    }));
    prepare();
  }

  // MP3 files begin with a short silence whose length depends on the browser: start on the hammer stroke.
  function attack(buffer) {
    const data = buffer.getChannelData(0);
    let peak = 0;
    for (const v of data) peak = Math.max(peak, Math.abs(v));
    const first = data.findIndex((v) => Math.abs(v) > 0.03 * peak);
    return Math.max(0, first / buffer.sampleRate - 0.003);
  }

  // Can take half a second the first time: done as soon as the page is loaded.
  function prepare() {
    if (context || silent || !available) return;
    context = new AudioContext({ latencyHint: 'interactive' });
    output = new DynamicsCompressorNode(context, { threshold: -12, ratio: 4 });
    output.connect(context.destination);
  }

  // The iPhone allows sound only once a finger has been lifted from the screen: called on every touch, does the
  // work when it is needed (first touch, back from another app, after a phone call).
  function unlock() {
    prepare();
    if (silent || !context) return;
    if (context.state === 'running') flush();
    else context.resume().then(flush, () => {});
  }

  function flush() {
    if (waiting && performance.now() - waiting.time < 1500) strike(waiting.midi);
    waiting = null;
  }

  function play(midi) {
    if (silent) return;
    if (context && context.state === 'running') strike(midi);
    else waiting = { midi, time: performance.now() };
  }

  function strike(midi) {
    let base = null;
    for (const m of samples.keys()) if (base === null || Math.abs(m - midi) < Math.abs(base - midi)) base = m;
    if (base === null) return;                               // sounds not loaded yet
    const { buffer, start } = samples.get(base), t = context.currentTime;
    for (const gain of voices) gain.gain.setTargetAtTime(0, t, 0.12);        // the previous note gives way
    const source = new AudioBufferSourceNode(context, { buffer, playbackRate: 2 ** ((midi - base) / 12) });
    const gain = new GainNode(context, { gain: 1 });
    gain.gain.setTargetAtTime(0, t + RING, 0.25);
    source.connect(gain).connect(output);
    source.start(t, start);
    source.stop(t + RING + 1.5);
    source.onended = () => { voices = voices.filter((v) => v !== gain); };
    voices.push(gain);
  }

  // 'normal': muted by the silent mode of the iPhone; 'always': ignores it; 'off'.
  function setMode(mode) {
    silent = mode === 'off';
    if (navigator.audioSession) navigator.audioSession.type = mode === 'always' ? 'playback' : 'auto';
  }

  // Leaving the page: stopping cleanly avoids a mute page when coming back.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && context && context.state === 'running') context.suspend();
  });

  global.Sound = { load, unlock, play, setMode };
})(window);
