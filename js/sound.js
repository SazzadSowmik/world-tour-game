/* World Tour: the sounds of the host screen. Phones stay silent.
   There are no sound files: every sound is made here with simple tones and noise (Web Audio).
   Sound.play('dice')   Sound.toggle()   Sound.on
   A browser allows sound only after a click on the page, so the first click also wakes it up. */
(function (root) {
  'use strict';
  const KEY = 'wt.sound', AC = root.AudioContext || root.webkitAudioContext;
  let on = true, ctx = null, out = null, noiseBuf = null;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* storage is off */ }

  function setup(c) {                                  // everything goes through one volume and a limiter, so nothing is ever too loud
    const vol = c.createGain(), lim = c.createDynamicsCompressor(); vol.gain.value = 1.1;
    lim.threshold.value = -10; lim.ratio.value = 12; vol.connect(lim); lim.connect(c.destination);
    return vol;
  }
  function noise(c) {
    if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }
  // A tone from f to f2. t: start, len: length, v: volume
  function tone(c, o, t, len, f, v, type, f2) {
    const s = c.createOscillator(), g = c.createGain(); s.type = type || 'sine'; s.frequency.setValueAtTime(f, t);
    if (f2) s.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(0.02, len / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(g); g.connect(o); s.start(t); s.stop(t + len + 0.02);
  }
  // A puff of noise around the frequency f
  function puff(c, o, t, len, f, v, q, type) {
    const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(c); b.type = type || 'bandpass'; b.frequency.value = f; b.Q.value = q || 1;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(0.015, len / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(b); b.connect(g); g.connect(o); s.start(t, Math.random()); s.stop(t + len + 0.02);
  }
  const chord = (c, o, t, len, list, v, type) => list.forEach(f => tone(c, o, t, len, f, v, type));

  // Each sound: (context, output, start time, number). It returns nothing; the number is only for hops.
  const SOUNDS = {
    dice: (c, o, t) => { [0, 0.07, 0.13, 0.21, 0.27, 0.36, 0.5].forEach((d, i) => { puff(c, o, t + d, 0.05, 1500 + (i * 577) % 1300, 0.7, 2.5); tone(c, o, t + d, 0.04, 300 + (i * 131) % 160, 0.25, 'triangle'); }); },
    hop: (c, o, t, n = 0) => { tone(c, o, t, 0.12, 360 + n * 45, 0.6, 'triangle', 540 + n * 60); puff(c, o, t, 0.04, 900, 0.18, 1); },
    climb: (c, o, t) => { [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047].forEach((f, i) => tone(c, o, t + i * 0.22, 0.2, f, 0.3, 'triangle')); chord(c, o, t + 2.5, 0.7, [523, 659, 784, 1047], 0.16, 'triangle'); },
    slide: (c, o, t) => { tone(c, o, t, 1.5, 900, 0.26, 'sine', 150); tone(c, o, t + 1.55, 0.25, 110, 0.6, 'sine', 55); puff(c, o, t + 1.55, 0.18, 300, 0.5, 0.8); },
    stuck: (c, o, t) => { tone(c, o, t, 0.22, 220, 0.4, 'square', 180); tone(c, o, t + 0.26, 0.22, 196, 0.4, 'square', 160); tone(c, o, t + 0.52, 0.55, 147, 0.45, 'square', 98); },
    ask: (c, o, t) => { tone(c, o, t, 0.18, 587, 0.28); tone(c, o, t + 0.16, 0.34, 784, 0.28); },
    tap: (c, o, t) => { tone(c, o, t, 0.08, 660, 0.4, 'triangle'); },
    call: (c, o, t) => { [0, 0.13, 0.26].forEach(d => tone(c, o, t + d, 0.09, 988, 0.28, 'square')); },      // 9 9 9
    siren: (c, o, t) => { for (let i = 0; i < 3; i++) { tone(c, o, t + i * 0.44, 0.24, i % 2 ? 620 : 830, 0.3, 'sawtooth'); tone(c, o, t + i * 0.44 + 0.22, 0.24, i % 2 ? 830 : 620, 0.3, 'sawtooth'); } },
    caught: (c, o, t) => { [392, 370, 349].forEach((f, i) => tone(c, o, t + i * 0.24, 0.22, f, 0.34, 'sawtooth')); tone(c, o, t + 0.74, 0.8, 330, 0.36, 'sawtooth', 247); },
    honest: (c, o, t) => { [523, 659, 784].forEach((f, i) => tone(c, o, t + i * 0.1, 0.18, f, 0.3, 'triangle')); chord(c, o, t + 0.32, 0.6, [659, 784, 1047], 0.18, 'triangle'); },
    jail: (c, o, t) => { [0, 0.09].forEach(d => { chord(c, o, t + d, 0.9, [311, 467, 739, 1108], 0.16, 'square'); puff(c, o, t + d, 0.16, 2400, 0.8, 1.2); }); tone(c, o, t, 0.3, 90, 0.8, 'sine', 45); puff(c, o, t + 0.55, 0.06, 3000, 0.6, 4); },
    visa: (c, o, t) => { puff(c, o, t, 0.09, 260, 1, 0.8); tone(c, o, t, 0.12, 120, 0.8, 'sine', 60); tone(c, o, t + 0.3, 0.14, 784, 0.25, 'triangle'); tone(c, o, t + 0.42, 0.4, 1047, 0.25, 'triangle'); },
    first: (c, o, t) => { [784, 988, 1175, 1568].forEach((f, i) => tone(c, o, t + i * 0.08, 0.3, f, 0.2)); },
    arrive: (c, o, t) => { [392, 494, 587, 784].forEach((f, i) => { tone(c, o, t + i * 0.34, 1.6, f, 0.2); tone(c, o, t + i * 0.34, 1, f * 2, 0.05); }); },      // calm bells
    tick: (c, o, t) => { tone(c, o, t, 0.05, 1200, 0.2, 'square'); },
    win: (c, o, t) => {
      [[523, 0], [523, 0.16], [523, 0.32], [698, 0.48], [880, 0.8], [784, 1.0], [880, 1.16], [1047, 1.32]].forEach(([f, d]) => { tone(c, o, t + d, 0.24, f, 0.24, 'triangle'); tone(c, o, t + d, 0.24, f / 2, 0.16, 'triangle'); });
      chord(c, o, t + 1.6, 1.4, [523, 698, 880, 1047], 0.14, 'triangle');
      for (let i = 0; i < 70; i++) puff(c, o, t + 1.2 + ((i * 0.6180) % 1) * 3.2, 0.03, 1100 + (i * 397) % 1400, 0.4 * (1 - i / 110), 1.4);       // people clap
    },
  };

  function wake() {
    if (!AC || !on) return;
    if (!ctx) { ctx = new AC(); out = setup(ctx); }
    if (ctx.state === 'suspended') ctx.resume();
  }
  ['pointerdown', 'keydown'].forEach(k => root.addEventListener(k, wake, true));

  root.Sound = {
    get on() { return on; }, names: Object.keys(SOUNDS), log: [],
    play(name, n) {
      if (!on) return;
      this.log.push(name); if (this.log.length > 200) this.log.shift();          // for the tests
      if (ctx && ctx.state === 'running' && !document.hidden) SOUNDS[name](ctx, out, ctx.currentTime + 0.01, n);
    },
    toggle() { on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* storage is off */ } if (on) wake(); else if (ctx) ctx.suspend(); return on; },
    // Makes a sound without a loudspeaker and gives the numbers (for the tests)
    async render(name, secs = 5) { const c = new OfflineAudioContext(1, 44100 * secs, 44100); SOUNDS[name](c, setup(c), 0.01, 2); return (await c.startRendering()).getChannelData(0); },
  };
})(self);
