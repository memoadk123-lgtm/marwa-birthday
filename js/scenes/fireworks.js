/* Fireworks drawn with JavaScript on a 2D canvas, set behind the 3D scene as its
   night sky, and paper confetti that falls through the scene itself. */
(function () {
  'use strict';
  const BD = window.BD, T = window.THREE;
  const rand = (a, b) => a + Math.random() * (b - a);
  const COLOURS = { gold: '255,196,92', champagne: '255,236,190', pink: '255,108,172', blush: '255,176,212', violet: '168,104,255', lilac: '214,176,255', white: '255,250,240' };
  const PAIRS = [['gold', 'champagne'], ['pink', 'blush'], ['violet', 'lilac'], ['gold', 'pink'], ['violet', 'gold'], ['pink', 'violet']];

  // keep: a function that returns the screen box of the title.
  BD.makeFireworks = keep => {
    /* ---------- the canvas ---------- */
    const lite = BD.env.lite, canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    const LIMIT = lite ? 300000 : 620000, MAX = lite ? 900 : 1800;
    let W = 2, H = 2, unit = 1;
    const tex = new T.CanvasTexture(canvas);
    tex.generateMipmaps = false; tex.minFilter = tex.magFilter = T.LinearFilter; tex.flipY = false;
    function size() {
      const v = BD.view, k = Math.min(1, Math.sqrt(LIMIT / (v.w * v.h))), w = Math.max(2, Math.round(v.w * k)), h = Math.max(2, Math.round(v.h * k));
      if (w === W && h === H) return;
      W = canvas.width = w; H = canvas.height = h; unit = Math.min(W * 1.15, H) / 100;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      tex.dispose(); tex.needsUpdate = true;
    }
    // Each colour is a small glowing dot, painted once and stamped many times.
    const stamp = {};
    for (const k of Object.keys(COLOURS)) {
      const c = document.createElement('canvas'); c.width = c.height = 32;
      const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.22, `rgba(${COLOURS[k]},.95)`); r.addColorStop(.5, `rgba(${COLOURS[k]},.28)`); r.addColorStop(1, `rgba(${COLOURS[k]},0)`);
      g.fillStyle = r; g.fillRect(0, 0, 32, 32); stamp[k] = c;
    }
    const stars = [], shells = [], timers = [];
    let running = false, auto = false, gap = 0, busy = 0, quiet = 0, clock = 0, shown = 0, heard = 0;
    const flash = BD.sky.uFlash.value;

    function star(x, y, vx, vy, life, r, colour, drag, fall, crackle) {
      if (stars.length >= MAX) stars.shift();
      stars.push({ x, y, px: x, py: y, vx, vy, life, age: 0, r, colour, drag, fall, crackle, seed: Math.random() * 9 });
    }
    function burst(x, y, big, kind, pair) {
      const [a, b] = pair, n = Math.round((lite ? 62 : 96) * (kind === 'ring' ? .7 : 1)), s = big * unit;
      const tilt = rand(-.5, .5), flat = rand(.3, .55);
      for (let i = 0; i < n; i++) {
        const t = i / n * Math.PI * 2;
        if (kind === 'ring') { const q = rand(.96, 1.04) * s * 1.05, u = Math.cos(t) * q, v = Math.sin(t) * q * flat; star(x, y, u * Math.cos(tilt) - v * Math.sin(tilt), u * Math.sin(tilt) + v * Math.cos(tilt), rand(1.2, 1.7), .9, a, 1.6, 9); }
        else if (kind === 'willow') { const q = Math.sqrt(Math.random()) * s * .92; star(x, y, Math.cos(t) * q, Math.sin(t) * q - s * .12, rand(2.2, 3.1), .72, i % 4 ? 'gold' : 'champagne', 1.5, 17, true); }
        else if (kind === 'palm') { const arm = Math.floor(i / n * 9) / 9 * Math.PI * 2, q = s * (.35 + .75 * ((i * 9 / n) % 1)); star(x, y, Math.cos(arm) * q + rand(-1, 1) * unit, Math.sin(arm) * q, rand(1.4, 2), 1.0, a, 1.7, 14); }
        else if (kind === 'star') { const q = s * (.55 + .5 * Math.abs(((i / n * 5) % 1) * 2 - 1)); star(x, y, Math.cos(t - Math.PI / 2) * q, Math.sin(t - Math.PI / 2) * q, rand(1.3, 1.7), .95, a, 1.7, 8); }
        else { const z = Math.random() * 2 - 1, q = Math.sqrt(1 - z * z * .85) * s * rand(.86, 1.06); star(x, y, Math.cos(t * 7.3) * q, Math.sin(t * 7.3) * q, rand(1.2, 2), .95, Math.random() < .8 ? a : b, 1.7, 11, Math.random() < .25); }
      }
      if (kind === 'ring' || kind === 'peony') for (let i = 0; i < n * .3; i++) { const t = Math.random() * 6.283, q = Math.sqrt(Math.random()) * s * .42; star(x, y, Math.cos(t) * q, Math.sin(t) * q, rand(.9, 1.4), .8, b, 1.8, 8); }
      const c = COLOURS[a].split(',').map(Number), k = (BD.env.reduced ? .03 : .085) / 255;
      flash.x = Math.min(.13, flash.x + c[0] * k); flash.y = Math.min(.13, flash.y + c[1] * k); flash.z = Math.min(.13, flash.z + c[2] * k);
      if (clock - heard > .13) { BD.sound.play('burst'); heard = clock; }
    }
    // A free spot in the sky, away from the words so they stay easy to read.
    function spot() {
      const r = keep ? keep() : null, w = BD.view.w, h = BD.view.h;
      for (let i = 0; i < 12; i++) {
        const x = rand(.06, .94), y = rand(.08, .66);
        if (!r || x * w < r.left - 24 || x * w > r.right + 24 || y * h < r.top - 50 || y * h > r.bottom + 50) return [x, y];
      }
      return [Math.random() < .5 ? .08 : .92, rand(.35, .7)];
    }
    // x and y are shares of the screen, 0 to 1.
    function launch(x, y, big) {
      if (x === undefined) [x, y] = spot();
      const kinds = ['peony', 'peony', 'ring', 'willow', 'palm', 'star'], tx = x * W, ty = y * H;
      const time = rand(.65, .95);
      shells.push({ x0: tx + rand(-.12, .12) * W, y0: H * 1.02, tx, ty, t: 0, time, big: big || rand(36, 62), kind: kinds[(Math.random() * kinds.length) | 0], pair: PAIRS[(Math.random() * PAIRS.length) | 0], lx: 0, ly: 0 });
      if (Math.random() < .6) BD.sound.play('launch');
    }
    function draw(dt) {
      clock += dt;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(0,0,0,${1 - Math.exp(-3.4 * dt)})`; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = shells.length - 1; i >= 0; i--) {
        const s = shells[i], had = s.t > 0; s.t += dt / s.time; const e = 1 - Math.pow(1 - Math.min(1, s.t), 1.8), x = s.x0 + (s.tx - s.x0) * e, y = s.y0 + (s.ty - s.y0) * e;
        const r = unit * 1.25, m = had ? Math.min(14, 1 + Math.ceil(Math.hypot(x - s.lx, y - s.ly) / r)) : 1;
        ctx.globalAlpha = .55;
        for (let j = 0; j < m; j++) { const u = j / m; ctx.drawImage(stamp.champagne, x - (x - s.lx) * u * (had ? 1 : 0) - r, y - (y - s.ly) * u * (had ? 1 : 0) - r, r * 2, r * 2); }
        s.lx = x; s.ly = y;
        if (Math.random() < .35) star(x, y, rand(-4, 4) * unit, rand(0, 6) * unit, rand(.2, .45), .42, 'gold', 2, 6);
        if (s.t >= 1) { shells.splice(i, 1); burst(s.tx, s.ty, s.big, s.kind, s.pair); }
      }
      let alive = 0;
      for (let i = 0; i < stars.length; i++) {
        const p = stars[i]; p.age += dt; if (p.age >= p.life) continue;
        const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy = p.vy * f + p.fall * unit * dt;
        p.x += p.vx * dt * 1.7; p.y += p.vy * dt * 1.7;
        const k = p.age / p.life; let a = Math.pow(1 - k, 1.25);
        if (k > .5 && (p.crackle || k > .78)) a *= Math.sin(clock * 34 + p.seed * 7) > .1 ? 1.2 : .25;
        const r = p.r * unit * (1.25 - .5 * k); ctx.globalAlpha = Math.min(1, a);
        // Fast sparks are stretched into short streaks between frames.
        const dx = p.x - p.px, dy = p.y - p.py, gapPx = Math.hypot(dx, dy), steps = Math.min(4, 1 + Math.floor(gapPx / (r * 1.1)));
        for (let j = 0; j < steps; j++) { const u = j / steps; ctx.drawImage(stamp[p.colour], p.x - dx * u - r, p.y - dy * u - r, r * 2, r * 2); }
        p.px = p.x; p.py = p.y; stars[alive++] = p;
      }
      stars.length = alive; ctx.globalAlpha = 1;
      quiet = alive || shells.length ? 0 : quiet + dt;
      tex.needsUpdate = true;
    }

    /* ---------- confetti ---------- */
    const CN = lite ? 180 : 300, base = new T.PlaneGeometry(1, 1), cg = new T.InstancedBufferGeometry();
    cg.index = base.index; cg.setAttribute('position', base.attributes.position); cg.instanceCount = CN;
    const cv = new Float32Array(CN * 4), cc = new Float32Array(CN * 3), cr = new Float32Array(CN * 4);
    const cols = [[.96, .76, .34], [1, .90, .62], [.98, .48, .72], [1, .76, .87], [.62, .38, .92], [.82, .68, 1]];
    for (let i = 0; i < CN; i++) {
      cv.set([i % 2 ? 1 : -1, rand(.25, 1.1), rand(.72, 1.12), rand(-.35, .6)], i * 4);
      cc.set(cols[(Math.random() * cols.length) | 0], i * 3); cr.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    cg.setAttribute('aV', new T.InstancedBufferAttribute(cv, 4)); cg.setAttribute('aC', new T.InstancedBufferAttribute(cc, 3)); cg.setAttribute('aR', new T.InstancedBufferAttribute(cr, 4));
    const CU = Object.assign({ uTime: BD.U.time, uBorn: { value: -99 }, uRain: { value: 0 }, uW: { value: 3 }, uHt: { value: 4 }, uY: { value: 0 } }, BD.POINTER);
    const confetti = new T.Mesh(cg, new T.ShaderMaterial({
      uniforms: CU, side: T.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 aV,aR; attribute vec3 aC; uniform float uTime,uBorn,uRain,uW,uHt,uY; varying vec3 vC; varying float vA; ${BD.glsl.push}
        mat3 rx(float a){ float s=sin(a),c=cos(a); return mat3(1.,0.,0.,0.,c,s,0.,-s,c); }
        mat3 rz(float a){ float s=sin(a),c=cos(a); return mat3(c,s,0.,-s,c,0.,0.,0.,1.); }
        void main(){
          float rain=step(.52,aR.w); float t=uTime-uBorn-aR.x*.22; vec3 o;
          if(rain<.5){ float d=(1.-exp(-1.7*max(t,0.)))/1.7;
            o=vec3(aV.x*uW-aV.x*aV.y*uW*2.6*d, uY-uHt+aV.z*uHt*4.4*d-1.05*max(t,0.)*(1.-exp(-1.2*max(t,0.))), 1.+aV.w*2.);
            o.x+=sin(uTime*2.+aR.y*20.)*.12*min(t,1.); vA=step(0.,t)*smoothstep(5.5,4.2,t); }
          else { float s=.5+.55*aR.y; float y=mod(aR.x*uHt*2.6-uTime*s,uHt*2.6)-uHt*1.3; o=vec3((aR.z*2.-1.)*uW*1.15+sin(uTime*(.7+aR.y)+aR.x*30.)*.25,uY+y,-1.8+aV.w*5.);
            vA=uRain*smoothstep(uHt*1.3,uHt*1.1,abs(y)); }
          float sp=3.+aR.y*6.; mat3 m=rz(aR.z*6.283+uTime*(aR.x-.5)*3.)*rx(uTime*sp+aR.x*20.);
          vec3 q=m*(position*vec3(.055+.05*aR.y,.10+.05*aR.z,1.)); vec3 nn=m*vec3(0.,0.,1.);
          vec4 mv=modelViewMatrix*vec4(o+q,1.); gl_Position=nudge(projectionMatrix*mv); if(vA<.01) gl_Position=vec4(2.,2.,2.,1.);
          vC=aC*(.55+.6*abs(nn.z)+.35*pow(abs(nn.y),8.)); }`,
      fragmentShader: 'varying vec3 vC; varying float vA; void main(){ gl_FragColor=vec4(vC,vA); }'
    }));
    confetti.frustumCulled = false; confetti.renderOrder = 18; confetti.visible = false; BD.scene.add(confetti);
    function popper() { CU.uBorn.value = BD.U.time.value; confetti.visible = true; BD.sound.play('popper'); }

    BD.onFrame(dt => {
      flash.multiplyScalar(Math.exp(-4.5 * dt));
      if (confetti.visible) {
        const e = BD.toWorld(BD.view.w, BD.view.h / 2, 0), top = BD.toWorld(BD.view.w / 2, 0, 0), low = BD.toWorld(BD.view.w / 2, BD.view.h, 0);
        CU.uW.value = Math.min(6.5, Math.abs(e.x)); CU.uHt.value = Math.abs(top.y - low.y) / 2; CU.uY.value = (top.y + low.y) / 2;
      }
      if (!running) return;
      size();
      for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) timers.splice(i, 1)[0].go();
      if (auto) { busy -= dt; gap -= dt; if (gap <= 0) { launch(); gap = BD.env.reduced ? 3.5 : busy > 0 ? rand(.26, .62) : rand(1.2, 2.4); } }
      shown++;
      draw(dt);
      if (!auto && quiet > 1.5 && !timers.length) { running = false; BD.sky.uSkyOn.value = 0; }
    });
    function wake() { if (!running) { running = true; quiet = 0; size(); BD.sky.uSky.value = tex; BD.sky.uSkyOn.value = 1; } }
    return {
      canvas,
      start() { wake(); auto = true; busy = 10; gap = .1; popper(); BD.tween(2.5, k => { CU.uRain.value = k * (BD.env.reduced ? .5 : 1); }); },
      more() {
        wake(); busy = Math.max(busy, 4); popper();
        const n = BD.env.reduced ? 2 : 5;
        for (let i = 0; i < n; i++) timers.push({ t: i * .17, go: () => { const [, y] = spot(); launch((i + .5) / n + rand(-.06, .06), Math.max(y, .34), rand(44, 66)); } });
      },
      at(x, y) { wake(); launch(x / BD.view.w, y / BD.view.h, rand(40, 58)); },
      place() { wake(); auto = true; busy = 4; gap = .2; CU.uRain.value = BD.env.reduced ? .5 : 1; confetti.visible = true; popper(); },
      reset() {
        auto = running = false; timers.length = stars.length = shells.length = 0; CU.uRain.value = 0; CU.uBorn.value = -99; confetti.visible = false; flash.set(0, 0, 0);
        BD.sky.uSkyOn.value = 0; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      },
      active: () => stars.length, frames: () => shown
    };
  };
})();
