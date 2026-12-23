/* The show: the order of the scenes, how one becomes the next, and every button. */
(function () {
  'use strict';
  const BD = window.BD, $ = id => document.getElementById(id);
  const ORDER = ['intro', 'envelope', 'letter', 'bouquet', 'cake', 'party'];
  const PANELS = ORDER.concat('wish');
  const NIGHT = [[.050, .022, .070], [.008, .005, .014]], GLOW = [[.105, .042, .135], [.012, .006, .022]], DIM = [[.045, .018, .062], [.008, .004, .014]];
  let env = null, bouquet = null, cake = null, numeral = null, fx = null, swarm = null;
  let scene = 'intro', busy = false, started = false;

  /* ---------- panels ---------- */
  let byKeyboard = false;
  window.addEventListener('keydown', () => { byKeyboard = true; }, true);
  window.addEventListener('pointerdown', () => { byKeyboard = false; }, true);
  function show(name) {
    for (const s of PANELS) $(s).classList.toggle('on', s === name);
    const at = ORDER.indexOf(name);
    $('nav').classList.toggle('on', at > 0);
    if (at < 0) return;
    scene = name;
    document.body.dataset.scene = name;
    $('btn-next').disabled = at === ORDER.length - 1;
    Array.from($('dots').children).forEach((d, i) => d.classList.toggle('now', i === at - 1));
    if (byKeyboard) { const b = $(name).querySelector('button:not([hidden])'); if (b) b.focus({ preventScroll: true }); }
  }
  const say = text => { $('status').textContent = text; };
  const veil = (to, dur) => { const from = parseFloat($('veil').style.opacity) || 0; return BD.tween(dur, k => { $('veil').style.opacity = String(from + (to - from) * k); }); };

  /* ---------- framing: the space a scene's own words and buttons leave free ---------- */
  function insets(name) {
    const { w, h } = BD.view, box = q => $(name).querySelector(q).getBoundingClientRect();
    const head = $('tools').getBoundingClientRect().bottom + 6;
    if (h <= 480 && w > h) {
      const words = name === 'intro' ? box('.copy') : name === 'wish' ? box('.wish-line') : box('.dock');
      return { top: 12, bottom: 12, left: 70, right: w - words.left + 8 };
    }
    const side = { left: 0, right: 0 };
    if (name === 'intro') return Object.assign(side, { top: head, bottom: h - box('.copy').top + 8 });
    if (name === 'wish') return Object.assign(side, { top: box('.wish-line').bottom + 14, bottom: 40 });
    return Object.assign(side, { top: name === 'party' ? $('party-title').getBoundingClientRect().bottom + 6 : head, bottom: h - box('.dock').top + 12 });
  }
  let shot = null;
  function look(box, name, dur) { shot = { box, name }; return BD.frameTo(Object.assign({ pitch: 0, yaw: 0 }, box, insets(name)), dur); }
  const START = () => ({ x: 0, y: 0, z: 0, w: BD.numeralWidth(2.3) + .55, h: 2.75 });
  BD.onResize = () => {
    if (shot) Object.assign(BD.frame, insets(shot.name));
    if (scene === 'letter') requestAnimationFrame(layLetter);
  };
  const layLetter = () => BD.message.lay(BD.gl ? env.rect() : null);

  /* ---------- a scene, already finished: used by the arrows ---------- */
  function clearStage() {
    ready();
    for (const o of [env, bouquet, cake, numeral, fx]) o.reset();
    swarm.hide(); BD.message.clear(); BD.bokeh(0); BD.resetSpin(); BD.swayAmount = 1;
  }
  const settle = {
    intro() { loadStart(); swarm.show(1); BD.backdrop(...NIGHT); look(START(), 'intro'); },
    envelope() { env.placeClosed(); BD.backdrop(...GLOW); look(env.frame, 'envelope'); },
    letter() { env.placeOpen(); BD.swayAmount = 0; BD.backdrop(...GLOW); look(env.cardFrame, 'letter'); },
    bouquet() { bouquet.place(); BD.backdrop(...GLOW); look(bouquet.frame, 'bouquet'); },
    cake() { cake.place(true); BD.bokeh(1); BD.backdrop(...GLOW); look(cake.frame, 'cake'); },
    party() { numeral.place(); fx.place(); BD.bokeh(.6); BD.backdrop(...NIGHT); look(numeral.frame, 'party'); }
  };
  function words(name) {
    if (name === 'letter') { $('btn-skip').hidden = true; $('btn-bouquet').hidden = false; BD.message.build(true); }
    if (name === 'cake') BD.sound.song(false);
    if (name === 'party') { BD.sound.play('cheer'); BD.sound.song(true); }
  }
  async function jump(name) {
    if (busy) return;
    busy = started = true;
    BD.message.finish();
    BD.sound.play('tap'); BD.sound.stopSong(.4);
    show(null);
    await veil(1, .38);
    if (BD.gl) { clearStage(); settle[name](); }
    words(name);
    await BD.wait(.06);
    if (name === 'letter') layLetter();
    show(name);
    await veil(0, .6);
    busy = false;
  }

  /* ---------- one scene turning into the next ---------- */
  // Runs one step at a time, so quick double taps cannot start two.
  const step = (from, fn) => async () => { if (busy || scene !== from) return; busy = true; await fn(); busy = false; };
  // The swarm lifts off one object and settles on another.
  async function fly(from, to, dur, wild) {
    const rand = Math.random;
    swarm.load(from(rand), to(rand)); swarm.U.uTurn.value = 0; swarm.U.uWild.value = BD.env.reduced ? .25 : wild || 1;
    BD.tween(.45, k => swarm.show(k));
    await BD.tween(dur, k => { swarm.U.uT.value = k; }, BD.ease.line);
  }
  const fadeSwarm = dur => BD.tween(dur, k => swarm.show(1 - k)).then(() => swarm.hide());

  function loadStart() {
    const pick = BD.numeralPoints(2.3, .26, BD.math.rng(4));
    swarm.load(pick, env.points(BD.math.rng(6)), [.44, .70, .88], [.55, .92, .97]);
    swarm.U.uWild.value = BD.env.reduced ? .25 : 1;
  }

  const start = step('intro', async () => {
    started = true;
    BD.sound.unlock(); BD.sound.play('start'); BD.sound.startMusic();
    show(null);
    if (BD.gl) {
      BD.backdrop(...GLOW, 2.5);
      look(env.frame, 'envelope', 2.3);
      await BD.tween(2.4, k => { swarm.U.uT.value = k; }, BD.ease.line);
      const seen = env.appear(1.3);
      fadeSwarm(1.4);
      await seen;
    }
    show('envelope');
  });

  const open = step('envelope', async () => {
    BD.sound.unlock(); BD.sound.play('seal');
    show(null);
    $('stage').style.cursor = '';
    BD.message.build(false);
    $('btn-skip').hidden = false; $('btn-bouquet').hidden = true;
    if (BD.gl) {
      BD.tween(1, k => { BD.swayAmount = 1 - k; });
      look(env.openFrame, 'envelope', 1.1);
      const opening = env.open();
      BD.wait(2.65).then(() => look(env.cardFrame, 'letter', 1.35));
      await opening;
      await BD.wait(.5);
    }
    layLetter();
    show('letter');
    BD.message.type().then(() => {
      const next = $('btn-bouquet'), old = $('btn-skip'), had = document.activeElement === old;
      old.hidden = true; next.hidden = false;
      if (had) next.focus({ preventScroll: true });
      say(BD.config.letter.join('. '));
    });
  });

  const toBouquet = step('letter', async () => {
    BD.message.finish();
    BD.sound.play('swirl');
    show(null);
    if (BD.gl) {
      ready();
      bouquet.reset();
      BD.tween(2, k => { BD.swayAmount = k; });
      BD.wait(.25).then(() => env.vanish(1.5));
      const flight = fly(r => env.sampler(r), r => bouquet.points(r), 3);
      BD.wait(.6).then(() => look(bouquet.frame, 'bouquet', 2.6));
      await BD.wait(1.5);
      const grown = bouquet.enter();
      flight.then(() => fadeSwarm(1.3));
      await grown;
    }
    show('bouquet');
    say('A bouquet of pink and violet roses. Drag to turn it.');
  });

  const toCake = step('bouquet', async () => {
    BD.sound.play('swirl');
    show(null);
    bouquetHover(null);
    if (BD.gl) {
      const flight = fly(r => bouquet.points(r), r => cake.points(r), 2.7);
      bouquet.leave(1.3);
      BD.bokeh(1, 3);
      BD.wait(.7).then(() => look(cake.frame, 'cake', 2.1));
      await BD.wait(1.5);
      BD.resetSpin();
      BD.sound.play('cake');
      flight.then(() => fadeSwarm(1.2));
      await cake.enter();
    }
    show('cake');
    BD.sound.song(false);
    say('A three-tier cake with the number 18. The candles are lit.');
  });

  const wish = step('cake', async () => {
    show(null);
    BD.sound.stopSong(.5); BD.sound.play('tap');
    if (BD.gl) {
      await BD.wait(.5);
      BD.sound.play('blow');
      BD.backdrop(...DIM, 1.8); BD.bokeh(.25, 1.8);
      await cake.blow();
      look(cake.frame, 'wish', 1.6);
      await BD.wait(.7);
    }
    BD.sound.play('wish');
    show('wish');
    say('May All Your Wishes Come True');
    await BD.wait(3.3);
    show(null);
    if (BD.gl) {
      const flight = fly(r => cake.points(r), r => { const p = BD.numeralPoints(numeral.size, .34, r); return () => p(); }, 2.4);
      cake.leave(1.2);
      BD.backdrop(...NIGHT, 1.6); BD.bokeh(.6, 2);
      BD.wait(.5).then(() => look(numeral.frame, 'party', 1.9));
      await BD.wait(1.7);
      BD.resetSpin();
      numeral.enter(1.3);
      flight.then(() => fadeSwarm(1));
      await BD.wait(.75);
      fx.start();
    }
    BD.sound.play('cheer'); BD.sound.song(true);
    show('party');
    say('HAPPY 18TH BIRTHDAY MARWA');
  });

  function restart() {
    if (!started) return;
    BD.dropTweens();
    BD.sound.stopMusic(.6);
    busy = false; started = false;
    $('stage').style.cursor = '';
    if (BD.gl) {
      clearStage(); settle.intro(); swarm.show(0);
      BD.tween(1.3, k => swarm.show(k));
    } else BD.message.clear();
    $('veil').style.opacity = '0';
    show('intro');
    say('Back to the start.');
  }
  function next() {
    if (scene === 'envelope') open(); else if (scene === 'letter') toBouquet(); else if (scene === 'bouquet') toCake(); else if (scene === 'cake') jump('party');
  }
  function back() { const i = ORDER.indexOf(scene); if (i === 1) { if (!busy) restart(); } else if (i > 1) jump(ORDER[i - 1]); }

  /* ---------- buttons ---------- */
  const on = (id, fn) => $(id).addEventListener('click', fn);
  on('btn-start', start); on('btn-open', open); on('btn-bouquet', toBouquet); on('btn-cake', toCake); on('btn-wish', wish);
  on('btn-skip', () => BD.message.finish()); on('paper', () => BD.message.finish());
  on('btn-fireworks', () => { if (scene === 'party' && BD.gl) fx.more(); });
  on('btn-replay', restart); on('btn-restart', restart); on('btn-next', next); on('btn-back', back);
  for (const [id, key] of [['btn-music', 'music'], ['btn-fx', 'fx']]) {
    const paint = () => $(id).setAttribute('aria-pressed', String(BD.sound.is(key)));
    on(id, () => { BD.sound.toggle(key); paint(); BD.sound.play('tap'); });
    paint();
  }

  /* ---------- touch, mouse and keyboard on the 3D scene ---------- */
  const bouquetHover = x => { if (bouquet) bouquet.hover(x); };
  BD.onTouch = (x, y, press) => { if (BD.trail && scene !== 'letter') BD.trail.follow(x, y, scene === 'cake' || scene === 'bouquet' ? 1.9 : .8, press); };
  BD.onTap = (x, y) => {
    if (scene === 'letter') { BD.message.finish(); return; }
    if (busy) return;
    if (scene === 'envelope' && env.hit(x, y)) open();
    else if (scene === 'bouquet' && bouquet.hit(x, y)) bouquet.touch(x, y);
    else if (scene === 'cake') cake.touch(x, y);
    else if (scene === 'party') fx.at(x, y);
  };
  BD.onHover = (x, y) => {
    let hand = false;
    if (!busy) {
      if (scene === 'envelope') { hand = env.hit(x, y); env.hover(hand); } else if (scene === 'bouquet') hand = bouquet.hover(x, y); else if (scene === 'party') hand = true;
    }
    $('stage').style.cursor = hand ? (scene === 'bouquet' ? 'grab' : 'pointer') : '';
  };
  window.addEventListener('keydown', e => {
    if (busy || (scene !== 'bouquet' && scene !== 'cake' && scene !== 'party')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { BD.spin.vx += e.key === 'ArrowLeft' ? -1.6 : 1.6; BD.spin.idle = 0; }
  });

  $('party-title').innerHTML = (() => {
    let n = 0;
    return ['HAPPY', '18TH', 'BIRTHDAY', 'MARWA'].map(w => `<b aria-hidden="true">${Array.from(w).map(c => `<i style="--n:${n++}">${c}</i>`).join('')}</b>`).join(' ');
  })();

  /* ---------- loading: the first screen first, the rest while it is read ---------- */
  const queue = [
    () => { bouquet = BD.makeBouquet(); }, () => { cake = BD.makeCake(); }, () => { numeral = BD.makeNumeral(); }, () => { fx = BD.makeFireworks(() => $('party-title').getBoundingClientRect()); },
    () => { BD.renderer.compile(BD.scene, BD.camera); }
  ];
  function ready() { while (queue.length) queue.shift()(); }
  function fail(e) { BD.errors.push(String(e && e.stack || e)); BD.goFlat(); }
  function idle() {
    if (!BD.gl || !queue.length) return;
    try { queue.shift()(); } catch (e) { fail(e); return; }
    setTimeout(idle, 50);
  }
  BD.onFlat = () => { queue.length = 0; started = true; restart(); };

  async function begin() {
    BD.boot();
    if (document.fonts && document.fonts.load) {
      const want = [["20px 'Yeseva One'", 'Happy 18'], ['20px Pacifico', BD.config.cakeName], ["500 20px 'El Messiri'", 'مروة 18'], ["700 20px 'El Messiri'", 'مروة 18']];
      await Promise.race([Promise.all(want.map(f => document.fonts.load(f[0], f[1]))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
    }
    if (BD.gl) {
      try {
        swarm = BD.makeSwarm(); BD.trail = BD.makeTrail(); env = BD.makeEnvelope();
        settle.intro(); swarm.show(0);
        BD.tween(2, k => swarm.show(k));
        BD.onFrame((dt, t) => { if (scene === 'intro' && !busy) swarm.U.uTurn.value = BD.env.reduced ? 0 : Math.sin(t * .5) * .34 + BD.spin.x; });
      } catch (e) { fail(e); }
    }
    BD.go();
    setTimeout(idle, 350);
  }
  BD.jump = jump;
  BD.state = () => ({
    scene, busy, panel: (PANELS.find(s => $(s).classList.contains('on')) || ''), typing: BD.message.typing, lit: cake ? cake.lit() : 0, stars: fx ? fx.active() : 0,
    turn: BD.spin.x, gl: BD.gl, built: !queue.length, tweens: BD.gl ? BD.info().tweens : 0
  });
  begin();
})();
