/* Sound: every effect is synthesised with Web Audio, so there are no files to load.
   Nothing plays until the first tap, which is also what iPhone requires. */
(function () {
  'use strict';
  const BD = window.BD;
  const KEY = 'bd-sound';
  let ctx = null, out = null, tune = null, noise = null;
  let on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (_) { /* storage blocked */ }

  function build() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      out = ctx.createGain();
      out.gain.value = on ? .8 : 0;
      const comp = ctx.createDynamicsCompressor();
      out.connect(comp); comp.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (_) { ctx = null; return false; }
  }
  function wake() {
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
    const p = ctx.resume();
    if (p && p.catch) p.catch(() => {});
  }
  const ready = () => on && ctx && ctx.state !== 'closed';

  function env(node, t, a, peak, d) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
    node.connect(g);
    return g;
  }
  function tone(f, t, d, vol, type, dest) {
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    env(o, t, .006, vol, d).connect(dest || out);
    o.start(t); o.stop(t + d + .05);
    return o;
  }
  function bell(f, t, d, vol, dest) {
    tone(f, t, d, vol, 'sine', dest);
    tone(f * 2.003, t, d * .6, vol * .38, 'sine', dest);
    tone(f * 5.01, t, d * .18, vol * .16, 'sine', dest);
  }
  function hiss(t, d, vol, type, f0, f1, q, attack) {
    const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
    const b = ctx.createBiquadFilter(); b.type = type; b.Q.value = q || .8;
    b.frequency.setValueAtTime(f0, t);
    b.frequency.exponentialRampToValueAtTime(f1, t + d);
    s.connect(b);
    env(b, t, attack || .01, vol, d).connect(out);
    s.start(t, Math.random()); s.stop(t + d + (attack || .01) + .05);
  }

  const play = {
    start(t) { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => bell(f, t + i * .085, 1.3, .12)); hiss(t, 1.2, .05, 'bandpass', 500, 4200, .7, .3); },
    tap(t) { bell(880, t, .35, .09); },
    seal(t) { hiss(t, .09, .3, 'lowpass', 2600, 500, .7); tone(150, t, .12, .22, 'triangle'); },
    paper(t) { hiss(t, .5, .14, 'bandpass', 1500, 5200, .9, .12); },
    unfold(t) { hiss(t, .34, .16, 'bandpass', 3000, 1300, .9, .06); hiss(t + .22, .1, .12, 'highpass', 3200, 2600, .7); },
    pen(t) { hiss(t, .035, .035, 'bandpass', 4200 + Math.random() * 1800, 3600, 2.5, .004); },
    swirl(t) { hiss(t, 2, .11, 'bandpass', 380, 3200, 1.1, .8); for (let i = 0; i < 9; i++) bell(1200 + Math.random() * 1800, t + .25 + i * .17, .7, .028); },
    bloom(t) { [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => bell(f, t + i * .13, 2.1, .095)); },
    petal(t) { bell(1568 + Math.random() * 500, t, .6, .045); },
    cake(t) { [349.23, 440, 523.25, 698.46].forEach((f, i) => bell(f, t + i * .1, 1.6, .11)); },
    light(t) { hiss(t, .16, .1, 'bandpass', 1800, 4600, .9, .03); bell(1318.5, t + .06, .5, .04); },
    blow(t) { hiss(t, 1.35, .42, 'bandpass', 480, 950, .55, .28); hiss(t + .1, 1.2, .12, 'highpass', 2400, 3300, .5, .3); },
    out(t) { hiss(t, .18, .07, 'bandpass', 2600, 700, 1.2); },
    launch(t) { const o = tone(420, t, .75, .035, 'sine'); o.frequency.exponentialRampToValueAtTime(1500, t + .75); hiss(t, .7, .035, 'bandpass', 900, 3000, 1, .1); },
    burst(t) {
      const o = tone(135, t, .5, .34, 'sine'); o.frequency.exponentialRampToValueAtTime(38, t + .4);
      hiss(t, .55, .24, 'lowpass', 2600, 240, .6);
      for (let i = 0; i < 9; i++) hiss(t + .22 + Math.random() * .75, .03, .05, 'highpass', 3600, 3000, .8);
    },
    popper(t) { hiss(t, .16, .4, 'bandpass', 1700, 420, .7); tone(210, t, .13, .24, 'triangle'); },
    cheer(t) { [523.25, 659.25, 783.99, 1046.5].forEach(f => bell(f, t, 2.2, .085)); }
  };

  /* Happy Birthday to You: a public-domain melody, played as a music box. */
  const HZ = n => 440 * Math.pow(2, (n - 69) / 12);
  const SONG = [[60, .75], [60, .25], [62, 1], [60, 1], [65, 1], [64, 2], [60, .75], [60, .25], [62, 1], [60, 1], [67, 1], [65, 2],
    [60, .75], [60, .25], [72, 1], [69, 1], [65, 1], [64, 1], [62, 1], [70, .75], [70, .25], [69, 1], [65, 1], [67, 1], [65, 2]];
  const BASS = [[1, 53, 57], [4, 48, 55], [7, 48, 55], [10, 53, 57], [13, 53, 57], [16, 50, 58], [19, 53, 57], [21, 48, 58], [22, 53, 57]];

  function stopSong(fade) {
    if (!tune || !ctx) return;
    const g = tune; tune = null;
    const t = ctx.currentTime, d = fade || .25;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(Math.max(.0001, g.gain.value), t);
    g.gain.linearRampToValueAtTime(0, t + d);
    setTimeout(() => { try { g.disconnect(); } catch (_) { /* already gone */ } }, d * 1000 + 60);
  }

  BD.sound = {
    get on() { return on; },
    // Call from a tap: iPhone only lets sound begin there.
    unlock() { if (on && build()) wake(); },
    play(name) {
      if (!ready() || !play[name]) return;
      wake();
      try { play[name](ctx.currentTime + .01); } catch (_) { /* a missed sound never stops the show */ }
    },
    song(rich) {
      stopSong();
      if (!ctx || ctx.state === 'closed') return;
      try {
        const bus = ctx.createGain(); bus.gain.value = rich ? .85 : .6; bus.connect(out); tune = bus;
        const beat = rich ? .44 : .52, t0 = ctx.currentTime + .15;
        let b = 0;
        for (const [n, len] of SONG) {
          bell(HZ(n + 12), t0 + b * beat, 1.1 + len * .3, .15, bus);
          if (rich) bell(HZ(n + 24), t0 + b * beat + .012, .8, .045, bus);
          b += len;
        }
        for (const [at, a, c] of BASS) { bell(HZ(a), t0 + at * beat, 1.5, .09, bus); bell(HZ(c), t0 + (at + 1) * beat, 1.1, .055, bus); bell(HZ(c), t0 + (at + 2) * beat, 1.1, .055, bus); }
      } catch (_) { /* silent fallback */ }
    },
    stopSong,
    toggle() {
      on = !on;
      try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (_) { /* storage blocked */ }
      if (on) { build(); wake(); }
      if (ctx && out) out.gain.setTargetAtTime(on ? .8 : 0, ctx.currentTime, .04);
      return on;
    },
    state: () => (ctx ? ctx.state : 'none')
  };

  // After a phone call or a switch of apps, iPhone leaves audio suspended.
  document.addEventListener('visibilitychange', () => {
    if (!ctx || ctx.state === 'closed') return;
    if (document.hidden) { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } else if (on) wake();
  });
  document.addEventListener('pointerup', () => { if (on) wake(); });
})();
