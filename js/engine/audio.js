/* Sound: music and effects are synthesised with Web Audio, so there are no files
   to load. Nothing plays before the first tap, which is also what iPhone requires.
   Music and effects each have their own switch. */
(function () {
  'use strict';
  const BD = window.BD;
  const KEYS = { music: 'marwa18-music', fx: 'marwa18-fx' };
  const on = { music: true, fx: true };
  for (const k of ['music', 'fx']) { try { on[k] = localStorage.getItem(KEYS[k]) !== 'off'; } catch (_) { /* storage blocked */ } }
  let ctx = null, out = null, musicBus = null, loopGain = null, loopNode = null, loopBuffer = null, tune = null, noise = null;
  let wanted = false, rendering = false;

  function build() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.connect(ctx.destination);
      out = ctx.createGain(); out.gain.value = on.fx ? .8 : 0; out.connect(comp);
      musicBus = ctx.createGain(); musicBus.gain.value = on.music ? .8 : 0; musicBus.connect(comp);
      loopGain = ctx.createGain(); loopGain.gain.value = 0; loopGain.connect(musicBus);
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
  const ready = () => on.fx && ctx && ctx.state !== 'closed';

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
    touch(t) { bell([1046.5, 1174.7, 1318.5, 1568, 1760][(Math.random() * 5) | 0], t, .9, .05); },
    ribbon(t) { hiss(t, .5, .09, 'bandpass', 2400, 5200, 1.1, .16); },
    wish(t) { [659.25, 783.99, 987.77, 1174.7, 1568].forEach((f, i) => bell(f, t + i * .16, 2.2, .075)); },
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

  /* The quiet background piece: eight original bars, rendered once into a loop. */
  const BAR = 3.4, BARS = [[41, [65, 69, 72, 76]], [40, [64, 67, 72, 76]], [38, [62, 65, 69, 77]], [46, [62, 65, 70, 74]], [45, [60, 65, 69, 72]], [43, [58, 62, 67, 74]], [46, [58, 62, 65, 70]], [48, [60, 64, 67, 72]]];
  const RIFF = [0, 1, 2, 3, 2, 1, 2, 3];
  async function renderLoop() {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC || loopBuffer || rendering) return;
    rendering = true;
    try {
      const rate = ctx.sampleRate, len = Math.round(BAR * BARS.length * rate), tail = Math.round(rate * 3.5);
      const off = new OAC(1, len + tail, rate);
      const note = (f, t, d, vol, a) => {
        const o = off.createOscillator(), g = off.createGain();
        o.frequency.value = f; g.gain.setValueAtTime(.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
        o.connect(g); g.connect(off.destination); o.start(t); o.stop(t + a + d + .05);
      };
      BARS.forEach(([bass, ch], b) => {
        const t = b * BAR;
        note(HZ(bass), t, 3.1, .085, .05); note(HZ(bass + 12), t, 2.6, .035, .05);
        for (const n of ch.slice(0, 3)) { note(HZ(n - 12), t, 2.4, .020, 1); note(HZ(n - 12) * 1.004, t, 2.4, .016, 1.1); }
        RIFF.forEach((q, i) => {
          const f = HZ(ch[q] + 12), u = t + i * BAR / 8, v = i % 4 ? .036 : .056;
          note(f, u, 1.5, v, .006); note(f * 2.003, u, .8, v * .35, .006); note(f * 5.01, u, .2, v * .13, .004);
        });
      });
      const buf = await off.startRendering(), data = buf.getChannelData(0);
      // Fold the last notes back over the start, so the loop has no seam.
      const loop = ctx.createBuffer(1, len, rate), d = loop.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = data[i] + (i < tail ? data[len + i] : 0);
      loopBuffer = loop;
      if (wanted) startLoop();
    } catch (_) { /* no background music on this device */ }
    rendering = false;
  }
  function startLoop() {
    wanted = true;
    if (!ctx || ctx.state === 'closed') return;
    if (!loopBuffer) { renderLoop(); return; }
    if (!loopNode) {
      loopNode = ctx.createBufferSource();
      loopNode.buffer = loopBuffer; loopNode.loop = true; loopNode.connect(loopGain); loopNode.start();
    }
    fadeLoop(tune ? 0 : 1, 2);
  }
  function fadeLoop(to, s) {
    if (!loopGain) return;
    const t = ctx.currentTime, g = loopGain.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + s);
  }
  let back = 0;
  function stopSong(fade) {
    clearTimeout(back);
    if (!tune || !ctx) return;
    const g = tune; tune = null;
    const t = ctx.currentTime, d = fade || .25;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(Math.max(.0001, g.gain.value), t);
    g.gain.linearRampToValueAtTime(0, t + d);
    setTimeout(() => { try { g.disconnect(); } catch (_) { /* already gone */ } }, d * 1000 + 60);
    if (wanted) fadeLoop(1, 2.5);
  }

  BD.sound = {
    is: k => on[k],
    // Call from a tap: iPhone only lets sound begin there.
    unlock() { if ((on.music || on.fx) && build()) wake(); },
    play(name) {
      if (!ready() || !play[name]) return;
      wake();
      try { play[name](ctx.currentTime + .01); } catch (_) { /* a missed sound never stops the show */ }
    },
    startMusic() { wanted = true; if (on.music && build()) startLoop(); },
    stopMusic(s) { wanted = false; stopSong(s || .4); if (ctx) fadeLoop(0, s || .6); },
    song(rich) {
      stopSong();
      if (!ctx || ctx.state === 'closed') return;
      try {
        const bus = ctx.createGain(); bus.gain.value = rich ? .85 : .6; bus.connect(musicBus); tune = bus;
        fadeLoop(0, .5);
        const beat = rich ? .44 : .52, t0 = ctx.currentTime + .35;
        let b = 0;
        for (const [n, len] of SONG) {
          bell(HZ(n + 12), t0 + b * beat, 1.1 + len * .3, .15, bus);
          if (rich) bell(HZ(n + 24), t0 + b * beat + .012, .8, .045, bus);
          b += len;
        }
        for (const [at, a, c] of BASS) { bell(HZ(a), t0 + at * beat, 1.5, .09, bus); bell(HZ(c), t0 + (at + 1) * beat, 1.1, .055, bus); bell(HZ(c), t0 + (at + 2) * beat, 1.1, .055, bus); }
        back = setTimeout(() => { if (tune === bus) stopSong(.5); }, (b * beat + 2.2) * 1000);
      } catch (_) { /* silent fallback */ }
    },
    stopSong,
    toggle(k) {
      on[k] = !on[k];
      try { localStorage.setItem(KEYS[k], on[k] ? 'on' : 'off'); } catch (_) { /* storage blocked */ }
      if (on[k]) { build(); wake(); if (k === 'music' && wanted) startLoop(); }
      const bus = k === 'music' ? musicBus : out;
      if (ctx && bus) bus.gain.setTargetAtTime(on[k] ? .8 : 0, ctx.currentTime, .05);
      return on[k];
    },
    state: () => ({ ctx: ctx ? ctx.state : 'none', loop: !!loopNode, tune: !!tune, wanted })
  };

  // After a phone call or a switch of apps, iPhone leaves audio suspended.
  document.addEventListener('visibilitychange', () => {
    if (!ctx || ctx.state === 'closed') return;
    if (document.hidden) { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } else wake();
  });
  document.addEventListener('pointerup', () => { if (ctx) wake(); });
})();
