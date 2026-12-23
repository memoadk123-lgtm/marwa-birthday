/* The show: which scene follows which, and what every button does. */
(function () {
  'use strict';
  const BD = window.BD;
  const $ = id => document.getElementById(id);
  const { clamp } = BD.math;
  let env = null, rose = null, cake = null, fx = null;
  let scene = 'intro', busy = false, started = false;

  /* ---------- scenes on screen ---------- */
  const SCENES = ['intro', 'envelope', 'letter', 'rose', 'cake', 'party'];
  let byKeyboard = false;
  window.addEventListener('keydown', () => { byKeyboard = true; }, true);
  window.addEventListener('pointerdown', () => { byKeyboard = false; }, true);

  function show(name) {
    for (const s of SCENES) $(s).classList.toggle('on', s === name);
    if (!name) return;
    scene = name;
    document.body.dataset.scene = name;
    if (byKeyboard) {
      const b = $(name).querySelector('button:not([hidden])');
      if (b) b.focus({ preventScroll: true });
    }
  }
  const say = text => { $('status').textContent = text; };

  // The part of the screen that a scene's own controls leave free, in pixels.
  function insets(name) {
    const h = BD.view.h;
    if (name === 'intro') return { top: 14, bottom: 14 };
    // A phone on its side: the buttons sit to the right, so use the full height.
    if (name !== 'party' && h <= 480 && BD.view.w > h) return name === 'envelope' ? { top: 46, bottom: 46 } : { top: 10, bottom: 10 };
    const head = name === 'party' ? $('party-title') : $('tools');
    const dock = $(name).querySelector('.dock');
    return { top: head.getBoundingClientRect().bottom + 8, bottom: h - dock.getBoundingClientRect().top + 12 };
  }
  const RING = { x: 0, y: 0, z: 0, w: 4.6, h: 4.75, pitch: 0, yaw: 0 };
  let shot = null;
  function look(box, name, dur) {
    shot = { box, name };
    return BD.frameTo(Object.assign({ pitch: 0, yaw: 0 }, box, insets(name)), dur);
  }
  BD.onResize = () => {
    if (shot) Object.assign(BD.frame, insets(shot.name));
    if (scene === 'letter') requestAnimationFrame(() => layPaper());
  };

  /* ---------- the message ---------- */
  const MARK = /[\u0610-\u061A\u064B-\u065F\u0670]/;
  // Letters, each with its vowel marks; lam and alef stay together as one shape.
  function units(text) {
    const out = [];
    for (const ch of Array.from(text)) {
      const last = out[out.length - 1];
      if (last && MARK.test(ch)) out[out.length - 1] += ch;
      else if (last && last[0] === 'ل' && 'اأإآ'.includes(ch)) out[out.length - 1] += ch;
      else out.push(ch);
    }
    return out;
  }
  // Shows the first n units; the unseen remainder holds every line break in place.
  function reveal(p, list, n) {
    p.textContent = list.slice(0, n).join('');
    if (n >= list.length) return;
    const rest = document.createElement('span');
    rest.className = 'rest';
    rest.textContent = list.slice(n).join('');
    p.appendChild(rest);
  }

  let lines = [];
  function buildLines() {
    const box = $('lines');
    box.textContent = '';
    box.setAttribute('aria-hidden', 'true');
    lines = BD.config.letter.map(text => {
      const p = document.createElement('p'), list = units(text);
      box.appendChild(p);
      reveal(p, list, 0);
      return { p, list };
    });
  }
  function layPaper() {
    const paper = $('paper'), box = $('lines');
    let w, h;
    if (BD.gl && env) {
      const r = env.rect();
      w = r.w; h = r.h;
      paper.style.left = r.x + 'px'; paper.style.top = r.y + 'px';
      paper.style.width = w + 'px'; paper.style.height = h + 'px';
      paper.style.padding = `${h * .135}px ${w * .085}px ${h * .125}px`;
    } else {
      w = paper.clientWidth; h = Math.max(260, BD.view.h - 190);
    }
    const room = h * (BD.gl ? .74 : .9);
    let size = Math.min(w * .078, 34);
    box.style.fontSize = size + 'px';
    // A line that is only a little too long shrinks the text rather than leaving one word alone.
    const wide = box.clientWidth, span = document.createRange();
    for (const { p } of lines) {
      p.style.whiteSpace = 'nowrap';
      span.selectNodeContents(p);
      const over = span.getBoundingClientRect().width / wide;
      if (over > 1.35) p.style.whiteSpace = '';
      else if (over > .99) size = Math.min(size, Math.min(w * .078, 34) * .985 / over);
    }
    for (let i = 0; i < 30; i++) {
      box.style.fontSize = size + 'px';
      if (box.offsetHeight <= room) break;
      size *= .96;
    }
  }

  let finish = null;
  async function type() {
    let skipped = false;
    const skip = new Promise(go => { finish = () => { skipped = true; go(); }; });
    for (const { p, list } of lines) {
      if (skipped) break;
      let shown = 0;
      const run = BD.tween(list.length * BD.config.typeSpeed / 1000, k => {
        if (skipped) return;
        const n = Math.round(k * list.length);
        if (n === shown) return;
        if (list[n - 1] !== ' ' && n % 2) BD.sound.play('pen');
        shown = n;
        reveal(p, list, n);
      }, BD.ease.line);
      await Promise.race([run, skip]);
      if (!skipped) await Promise.race([BD.wait(.38), skip]);
    }
    finish = null;
    for (const { p, list } of lines) reveal(p, list, list.length);
    const next = $('btn-rose'), old = $('btn-skip');
    const had = document.activeElement === old;
    old.hidden = true; next.hidden = false;
    if (had) next.focus({ preventScroll: true });
    say(BD.config.letter.join('. '));
  }

  /* ---------- steps ---------- */
  // Runs one step at a time, so quick double taps cannot start two.
  const step = (from, fn) => async () => {
    if (busy || scene !== from) return;
    busy = true;
    await fn();
    busy = false;
  };

  const start = step('intro', async () => {
    started = true;
    BD.sound.unlock();
    BD.sound.play('start');
    show(null);
    if (BD.gl) {
      BD.backdrop([.17, .045, .075], [.02, .008, .014], 2.5);
      look(env.frame, 'envelope', 2.2);
      await env.form();
    }
    show('envelope');
  });

  const open = step('envelope', async () => {
    BD.sound.unlock();
    BD.sound.play('seal');
    show(null);
    buildLines();
    $('btn-skip').hidden = false; $('btn-rose').hidden = true;
    if (BD.gl) {
      BD.tween(1, k => { BD.swayAmount = 1 - k; });
      look(env.openFrame, 'envelope', 1.1);
      const opening = env.open();
      BD.wait(2.65).then(() => look(env.cardFrame, 'letter', 1.35));
      await opening;
      await BD.wait(.5);
    }
    layPaper();
    show('letter');
    type();
  });

  const toRose = step('letter', async () => {
    if (finish) return;
    BD.sound.play('swirl');
    show(null);
    if (BD.gl) {
      ready();
      BD.backdrop([.12, .02, .035], [.012, .004, .008], 2);
      BD.tween(2, k => { BD.swayAmount = k; });
      env.vanish(1.7);
      const blooming = rose.bloom(env.sampler(Math.random));
      await BD.wait(.7);
      look(rose.frame, 'rose', 2.6);
      await blooming;
    }
    show('rose');
    say('A red rose made of light has bloomed.');
  });

  const toCake = step('rose', async () => {
    show(null);
    BD.sound.play('swirl');
    if (BD.gl) {
      rose.leave();
      BD.backdrop([.40, .10, .20], [.085, .018, .055], 2.6);
      BD.bokeh(1, 3);
      await BD.wait(.9);
      BD.spin.x = BD.spin.y = BD.spin.vx = 0;
      look(cake.frame, 'cake', 2);
      BD.sound.play('cake');
      await cake.enter();
    }
    show('cake');
    BD.sound.song(false);
    say('The cake is here and the candles are lit.');
  });

  const wish = step('cake', async () => {
    $('age').blur();
    commitAge();
    show(null);
    BD.sound.stopSong(.5);
    BD.sound.play('tap');
    if (BD.gl) {
      await BD.wait(.55);
      BD.sound.play('blow');
      BD.backdrop([.16, .045, .10], [.03, .008, .024], 1.7);
      await cake.blow();
      await BD.wait(1.25);
      BD.backdrop([.30, .065, .165], [.055, .012, .045], 1.6);
      look(cake.frame, 'party', 1.5);
      fx.start();
    }
    BD.sound.play('cheer');
    BD.sound.song(true);
    show('party');
    say('The candles are out. Happy Birthday Marwa!');
  });

  const relight = step('party', async () => {
    show(null);
    BD.sound.stopSong(.4);
    if (BD.gl) {
      fx.stop(1);
      BD.backdrop([.40, .10, .20], [.085, .018, .055], 1.2);
      look(cake.frame, 'cake', 1.2);
      await cake.relight();
    }
    show('cake');
    say('The candles are lit again.');
  });

  function restart() {
    if (!started) return;
    BD.dropTweens();
    BD.sound.stopSong(.3);
    finish = null; busy = false; started = false;
    if (BD.gl) {
      ready();
      env.reset(); rose.reset(); cake.reset(); fx.reset();
      BD.swayAmount = 1; BD.spin.x = BD.spin.y = BD.spin.vx = 0;
      BD.backdrop([.060, .020, .026], [.010, .006, .008]);
      BD.bokeh(0);
      look(RING, 'intro');
      env.showRing(1.4);
    }
    $('lines').textContent = '';
    show('intro');
    say('Back to the start.');
  }

  /* ---------- age ---------- */
  const AGE_KEY = 'bd-age';
  let age = 25, hashTimer = 0;
  const fromHash = () => { const m = /^#age-(\d{1,3})$/.exec(location.hash || ''); return m ? clamp(+m[1], 1, 120) : 0; };
  function firstAge() {
    let kept = 0;
    try { kept = parseInt(localStorage.getItem(AGE_KEY), 10) || 0; } catch (_) { /* storage blocked */ }
    return clamp(fromHash() || kept || Math.round(BD.config.age) || 25, 1, 120);
  }
  function setAge(n, quiet) {
    n = clamp(Math.round(n) || 1, 1, 120);
    $('age').value = String(n);
    $('age-down').disabled = n <= 1; $('age-up').disabled = n >= 120;
    if (cake) cake.setAge(n, !quiet);
    if (n === age && quiet !== 'first') return;
    age = n;
    if (quiet) return;
    try { localStorage.setItem(AGE_KEY, String(n)); } catch (_) { /* storage blocked */ }
    // The link then carries the age: copy it to send the page with this number.
    clearTimeout(hashTimer);
    hashTimer = setTimeout(() => { try { location.hash = 'age-' + n; } catch (_) { /* link stays as it was */ } }, 700);
  }
  // Accepts Arabic and Persian numerals as well.
  const digits = s => s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6F0).replace(/\D/g, '');
  function commitAge() { const n = parseInt(digits($('age').value), 10); setAge(n >= 1 ? n : age); }
  $('age').addEventListener('input', () => {
    const d = digits($('age').value).slice(0, 3), n = parseInt(d, 10);
    $('age').value = d;
    if (n >= 1 && n <= 120) setAge(n);
  });
  $('age').addEventListener('focus', () => { setTimeout(() => { try { $('age').select(); } catch (_) { /* not supported */ } }, 0); });
  $('age').addEventListener('blur', () => { commitAge(); window.scrollTo(0, 0); });
  $('age').addEventListener('keydown', e => {
    if (e.key === 'Enter') $('age').blur();
    if (e.key === 'ArrowUp') { e.preventDefault(); setAge(age + 1); }
    if (e.key === 'ArrowDown') { e.preventDefault(); setAge(age - 1); }
  });
  $('age-down').addEventListener('click', () => { setAge(age - 1); BD.sound.play('tap'); });
  $('age-up').addEventListener('click', () => { setAge(age + 1); BD.sound.play('tap'); });
  window.addEventListener('hashchange', () => { const n = fromHash(); if (n && n !== age) setAge(n, true); });

  /* ---------- buttons ---------- */
  $('btn-start').addEventListener('click', start);
  $('btn-open').addEventListener('click', open);
  $('btn-skip').addEventListener('click', () => { if (finish) finish(); });
  $('paper').addEventListener('click', () => { if (finish) finish(); });
  $('btn-rose').addEventListener('click', toRose);
  $('btn-cake').addEventListener('click', toCake);
  $('btn-wish').addEventListener('click', wish);
  $('btn-fireworks').addEventListener('click', () => { if (scene === 'party' && !busy && BD.gl) fx.more(); });
  $('btn-relight').addEventListener('click', relight);
  $('btn-replay').addEventListener('click', restart);
  $('btn-restart').addEventListener('click', restart);

  function paintSound() {
    const on = BD.sound.on;
    $('btn-sound').setAttribute('aria-pressed', String(on));
    $('sound-label').textContent = on ? 'Sound on' : 'Sound off';
  }
  $('btn-sound').addEventListener('click', () => { BD.sound.toggle(); paintSound(); BD.sound.play('tap'); });
  paintSound();

  BD.onTap = (x, y) => {
    if (busy) return;
    if (scene === 'envelope' && env.hit(x, y)) open();
    else if (scene === 'letter' && finish) finish();
    else if (scene === 'rose' && rose.hit(x, y)) rose.shake();
    else if (scene === 'party') fx.tapAt(x, y);
  };

  $('party-title').innerHTML = (() => {
    let n = 0;
    return ['HAPPY', 'BIRTHDAY', 'MARWA'].map(w => `<b aria-hidden="true">${Array.from(w).map(c => `<i style="--n:${n++}">${c}</i>`).join('')}</b>`).join(' ');
  })();

  /* ---------- loading ---------- */
  // The first screen needs only the envelope; the rest is built while it is read.
  const queue = [
    () => { if (!rose) rose = BD.makeRose(); },
    () => { if (!cake) { cake = BD.makeCake(); cake.setAge(age); } },
    () => { if (!fx) fx = BD.makeFireworks(); },
    () => { BD.renderer.compile(BD.scene, BD.camera); }
  ];
  function ready() { while (queue.length) queue.shift()(); }
  function idle() {
    if (!BD.gl || !queue.length) return;
    try { queue.shift()(); } catch (e) { BD.errors.push(String(e && e.stack || e)); BD.goFlat(); return; }
    setTimeout(idle, 60);
  }

  BD.onFlat = () => { started = true; restart(); };

  async function begin() {
    age = firstAge();
    setAge(age, 'first');
    BD.boot();
    if (document.fonts && document.fonts.load) {
      const want = [["20px 'Yeseva One'", 'Happy M'], ['20px Pacifico', BD.config.cakeName], ["500 20px 'El Messiri'", 'مروة'], ["700 20px 'El Messiri'", 'مروة']];
      await Promise.race([Promise.all(want.map(f => document.fonts.load(f[0], f[1]))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
    }
    if (BD.gl) {
      try {
        env = BD.makeEnvelope();
        BD.backdrop([.060, .020, .026], [.010, .006, .008]);
        look(RING, 'intro');
        env.showRing(1.8);
      } catch (e) { BD.errors.push(String(e && e.stack || e)); BD.goFlat(); }
    }
    BD.go();
    setTimeout(idle, 500);
  }
  BD.state = () => ({ scene, busy, age, typing: !!finish, lit: cake ? cake.lit() : 0, bursts: fx ? fx.active() : 0, gl: BD.gl, built: !queue.length });
  begin();
})();
