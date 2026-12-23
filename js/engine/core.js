/* Core: renderer, camera framing, animation clock, touch input, shared helpers. */
(function () {
  'use strict';
  const BD = window.BD;
  const T = window.THREE;

  /* ---------- environment ---------- */
  const mq = q => !!(window.matchMedia && window.matchMedia(q).matches);
  BD.env = {
    reduced: mq('(prefers-reduced-motion: reduce)'),
    lite: mq('(pointer: coarse)') || Math.min(window.innerWidth, window.innerHeight) < 560
  };
  BD.gl = false;
  BD.errors = [];
  window.addEventListener('error', e => { if (e.message) BD.errors.push(e.message); });
  window.addEventListener('unhandledrejection', e => { BD.errors.push(String(e.reason)); });

  /* ---------- small maths ---------- */
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  // Repeatable random numbers, so the scene looks the same on every visit.
  const rng = seed => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  BD.math = { clamp, smooth, lerp, rng };
  BD.ease = {
    line: t => t,
    inOut: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    out: t => 1 - Math.pow(1 - t, 3),
    in: t => t * t * t,
    back: t => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2)
  };

  /* ---------- tweens: driven by the frame clock, dropped on restart ---------- */
  let tweens = [];
  BD.tween = (dur, step, ease) => new Promise(done => {
    tweens.push({ t: 0, dur: Math.max(.001, dur), step: step || (() => {}), ease: ease || BD.ease.inOut, done });
  });
  BD.wait = s => BD.tween(s);
  BD.dropTweens = () => { tweens = []; };
  function runTweens(dt) {
    const now = tweens;
    for (const w of now) {
      w.t += dt;
      const k = clamp(w.t / w.dur, 0, 1);
      w.step(w.ease(k), k);
      if (k >= 1) w.dead = true;
    }
    // A step may have restarted everything: only touch the list we started with.
    if (tweens === now) tweens = now.filter(w => !w.dead);
    else tweens = tweens.filter(w => !w.dead);
    for (const w of now) if (w.dead) w.done();
  }

  const updates = [];
  BD.onFrame = fn => updates.push(fn);

  /* ---------- sizes ---------- */
  const canvas = document.getElementById('stage');
  BD.view = { w: 1, h: 1 };
  let renderer = null, scene = null, camera = null, ratio = 1;
  const FOV = 32;
  const TAN = Math.tan(FOV * Math.PI / 360);
  // Shared by every shader: seconds, and pixels per world unit at distance 1.
  BD.U = {
    time: { value: 0 }, px: { value: 800 },
    // Finger or mouse in clip space, how strongly it pushes, and the screen shape.
    ptr: { value: new Float32Array([9, 9]) }, push: { value: 0 }, asp: { value: 1 }
  };

  function resize() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    BD.view.w = w; BD.view.h = h;
    if (BD.gl) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      BD.U.px.value = h * ratio / (2 * TAN);
      BD.U.asp.value = w / h;
    }
    if (BD.onResize) BD.onResize();
  }

  /* ---------- camera framing ----------
     Each scene names the box it needs in view. The box is fitted into the part of
     the screen that the buttons leave free, whatever the screen shape. */
  const frame = { x: 0, y: 0, z: 0, w: 4, h: 4, pitch: 0, yaw: 0, top: 64, bottom: 90, left: 0, right: 0 };
  BD.frame = frame;
  BD.frameTo = (to, dur) => {
    const from = Object.assign({}, frame);
    const keys = Object.keys(to);
    if (!dur) { Object.assign(frame, to); return Promise.resolve(); }
    return BD.tween(dur, k => { for (const n of keys) frame[n] = lerp(from[n], to[n], k); });
  };
  const right = window.THREE ? new T.Vector3() : null;
  function placeCamera() {
    const v = BD.view, free = Math.max(120, v.h - frame.top - frame.bottom), wide = Math.max(120, v.w - frame.left - frame.right);
    const d = Math.max(frame.h / (2 * TAN) * v.h / free, frame.w / (2 * TAN * camera.aspect) * v.w / wide);
    const seen = 2 * d * TAN;
    const up = (frame.bottom - frame.top) / 2 / v.h * seen, side = (frame.left - frame.right) / 2 / v.w * seen * camera.aspect;
    const s = BD.env.reduced ? 0 : BD.swayAmount, t = BD.U.time.value;
    const p = frame.pitch + Math.cos(t * .23) * .012 * s, y = frame.yaw + Math.sin(t * .31) * .018 * s;
    right.set(Math.cos(y), 0, -Math.sin(y));
    const tx = frame.x + up * Math.sin(p) * Math.sin(y) - right.x * side, ty = frame.y - up * Math.cos(p), tz = frame.z + up * Math.sin(p) * Math.cos(y) - right.z * side;
    camera.position.set(tx + d * Math.sin(y) * Math.cos(p), ty + d * Math.sin(p), tz + d * Math.cos(y) * Math.cos(p));
    camera.lookAt(tx, ty, tz);
    camera.updateMatrixWorld();
  }
  BD.swayAmount = 1;

  /* ---------- touch and mouse ----------
     spin.x turns the object on show. "home" eases back to the front; "free" keeps
     whatever angle it was left at, for the full 360 degree bouquet. */
  const spin = { x: 0, y: 0, vx: 0, held: false, free: false, idle: 0 };
  BD.spin = spin;
  BD.resetSpin = free => { spin.x = spin.y = spin.vx = 0; spin.idle = 0; spin.free = !!free; };
  BD.onTap = null; BD.onHover = null; BD.onTouch = null;
  let down = null;
  function point(e) {
    BD.U.ptr.value[0] = e.clientX / BD.view.w * 2 - 1;
    BD.U.ptr.value[1] = 1 - e.clientY / BD.view.h * 2;
    BD.U.push.value = Math.min(1, BD.U.push.value + .35);
    if (BD.onTouch) BD.onTouch(e.clientX, e.clientY, e.type === 'pointerdown');
  }
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary) return;
    down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), far: 0 };
    spin.held = true; spin.vx = 0;
    point(e);
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* pointer already gone */ }
  });
  canvas.addEventListener('pointermove', e => {
    if (!e.isPrimary) return;
    point(e);
    if (!down) { if (e.pointerType === 'mouse' && BD.onHover) BD.onHover(e.clientX, e.clientY); return; }
    const dx = e.clientX - down.lx, dy = e.clientY - down.ly;
    down.lx = e.clientX; down.ly = e.clientY;
    down.far = Math.max(down.far, Math.hypot(e.clientX - down.x, e.clientY - down.y));
    if (down.far > 8) {
      // One full sweep across a phone is about one full turn.
      const k = Math.PI * 2 / Math.min(560, Math.max(320, BD.view.w));
      spin.x += dx * k; spin.vx = spin.vx * .6 + dx * k * 60 * .4;
      spin.y = clamp(spin.y + dy * .004, -.45, .45);
    }
  });
  const lift = e => {
    if (!down || !e.isPrimary) return;
    const at = down, tap = e.type === 'pointerup' && at.far < 10 && performance.now() - at.t < 600;
    down = null; spin.held = false; spin.idle = 0;
    if (e.type === 'pointercancel') spin.vx = 0;
    spin.vx = clamp(spin.vx, -7, 7);
    if (tap && BD.onTap) BD.onTap(at.x, at.y);
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('pointerleave', () => { canvas.style.cursor = ''; });
  canvas.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault());

  function runSpin(dt) {
    BD.U.push.value *= Math.exp(-1.7 * dt);
    if (spin.held) { spin.vx *= Math.exp(-9 * dt); return; }
    spin.idle += dt;
    spin.x += spin.vx * dt; spin.vx *= Math.exp(-2.2 * dt);
    spin.y += -spin.y * (1 - Math.exp(-1.5 * dt));
    if (spin.free) {
      if (!BD.env.reduced) spin.x += .16 * smooth(1.5, 4, spin.idle) * dt;
    } else {
      const home = Math.round(spin.x / (Math.PI * 2)) * Math.PI * 2;
      spin.x += (home - spin.x) * (1 - Math.exp(-.9 * dt));
    }
  }

  // World point to CSS pixels.
  BD.toScreen = v => {
    const p = v.clone().project(camera);
    return { x: (p.x + 1) / 2 * BD.view.w, y: (1 - p.y) / 2 * BD.view.h };
  };
  // CSS pixels to the world plane z = depth.
  BD.toWorld = (x, y, depth) => {
    const p = new T.Vector3(x / BD.view.w * 2 - 1, 1 - y / BD.view.h * 2, .5).unproject(camera);
    const dir = p.sub(camera.position);
    const k = (depth - camera.position.z) / (Math.abs(dir.z) < 1e-4 ? -1e-4 : dir.z);
    return camera.position.clone().addScaledVector(dir, k);
  };

  /* ---------- shared GLSL and textures ---------- */
  BD.glsl = {
    // Moves a point aside when a finger or the mouse comes near it.
    push: `uniform vec2 uPtr; uniform float uPush,uAsp;
      vec4 nudge(vec4 c){ vec2 n=c.xy/c.w, d=(n-uPtr)*vec2(uAsp,1.); float l=length(d)+.001;
        float f=exp(-l*l*9.)*uPush*.16; c.xy+=(d/l)/vec2(uAsp,1.)*f*c.w; return c; }`,
    noise: `
      float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float vnoise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }`
  };

  BD.canvasTexture = (w, h, draw, color) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    if (color !== false) t.encoding = T.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  };

  // Lets a solid material appear and vanish as if made of glowing dust.
  BD.dissolve = (mat, reveal, scale) => {
    mat.onBeforeCompile = sh => {
      sh.uniforms.uReveal = reveal;
      sh.uniforms.uDis = { value: scale || 7 };
      sh.vertexShader = 'varying vec3 vDis;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vDis = transformed;
        #ifdef USE_INSTANCING
          vDis = (instanceMatrix * vec4(transformed, 1.)).xyz;
        #endif`);
      sh.fragmentShader = `uniform float uReveal; uniform float uDis; varying vec3 vDis;
        ${BD.glsl.noise}
        float disN;
        ` + sh.fragmentShader
        .replace('#include <clipping_planes_fragment>', `
          #include <clipping_planes_fragment>
          disN = clamp((vnoise(vDis*uDis)*.65 + vnoise(vDis*uDis*3.1)*.35 - .2)/.6, .01, .985);
          if (disN > uReveal) discard;`)
        .replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          totalEmissiveRadiance += vec3(2.4,1.25,.45) * smoothstep(uReveal-.13, uReveal, disN) * step(uReveal,.99);`);
    };
    return mat;
  };

  /* A sprite that glows. Colours are plain sRGB numbers. */
  BD.glow = (r, g, b, size) => {
    const m = new T.ShaderMaterial({
      uniforms: { uC: { value: new T.Vector3(r, g, b) }, uA: { value: 0 } },
      vertexShader: `varying vec2 vP; void main(){ vP=position.xy*2.;
        vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);
        vec2 s=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
        mv.xy+=position.xy*s; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec2 vP; uniform vec3 uC; uniform float uA;
        void main(){ float d=length(vP); if(d>1.) discard; float g=pow(1.-d,2.4);
          gl_FragColor=vec4(uC*g*uA,1.); }`,
      blending: T.AdditiveBlending, transparent: true, depthWrite: false
    });
    const q = new T.Mesh(new T.PlaneGeometry(1, 1), m);
    q.scale.setScalar(size);
    q.frustumCulled = false;
    return q;
  };

  /* ---------- background ---------- */
  function makeBackdrop() {
    const blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    blank.needsUpdate = true;
    const U = { uIn: { value: new T.Vector3() }, uOut: { value: new T.Vector3() }, uAsp: BD.U.asp, uSky: { value: blank }, uSkyOn: { value: 0 }, uFlash: { value: new T.Vector3() } };
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: U, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: `varying vec2 vP; uniform vec3 uIn,uOut,uFlash; uniform float uAsp,uSkyOn; uniform sampler2D uSky;
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){ vec2 q=vP-vec2(0.,.12); q.x*=min(uAsp,1.25);
          float d=smoothstep(0.,1.45,length(q));
          vec3 c=mix(uIn,uOut,d);
          if(uSkyOn>.001){ vec3 s=texture2D(uSky,vec2(vP.x*.5+.5,.5-vP.y*.5)).rgb; s=max(s-.035,0.)*1.04;
            c+=(s+uFlash*(1.-d*.55))*uSkyOn; }
          c+=(h(gl_FragCoord.xy)-.5)/200.;
          gl_FragColor=vec4(c,1.); }`
    }));
    m.renderOrder = -100; m.frustumCulled = false;
    scene.add(m);
    BD.sky = U;
    BD.backdrop = (a, b, dur) => {
      const f = U.uIn.value.clone(), g = U.uOut.value.clone();
      const A = new T.Vector3(...a), B = new T.Vector3(...b);
      if (!dur) { U.uIn.value.copy(A); U.uOut.value.copy(B); return Promise.resolve(); }
      return BD.tween(dur, k => { U.uIn.value.lerpVectors(f, A, k); U.uOut.value.lerpVectors(g, B, k); });
    };
  }

  /* A little photo studio, painted once, for gold to reflect. */
  function makeStudio() {
    const tex = BD.canvasTexture(512, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#6d5140'); g.addColorStop(.45, '#2b1a18'); g.addColorStop(.55, '#170c0d'); g.addColorStop(1, '#0a0506');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      const box = (x, y, bw, bh, col, blur) => { c.shadowColor = col; c.shadowBlur = blur; c.fillStyle = col; c.fillRect(x, y, bw, bh); c.shadowBlur = 0; };
      box(60, 26, 90, 62, '#fff7e6', 24);
      box(210, 8, 120, 26, '#ffffff', 20);
      box(382, 44, 62, 74, '#ffd9c6', 22);
      box(176, 96, 14, 92, '#ffe2ad', 14);
      box(330, 118, 10, 80, '#ffb3c6', 14);
      box(0, 150, 512, 8, '#5c3a20', 18);
      box(470, 20, 26, 130, '#ffe9c4', 16);
    });
    tex.mapping = T.EquirectangularReflectionMapping;
    const gen = new T.PMREMGenerator(renderer);
    const rt = gen.fromEquirectangular(tex);
    tex.dispose(); gen.dispose();
    scene.environment = rt.texture;
  }

  /* ---------- start ---------- */
  let lost = false;
  const floor = (window.devicePixelRatio || 1) > 1.5 ? 1.25 : 1;
  function start3D() {
    if (!T) return false;
    // Ask on a spare canvas first, so an old device gets the plain page quietly.
    const probe = document.createElement('canvas');
    const test = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!test) return false;
    const free = test.getExtension('WEBGL_lose_context');
    if (free) free.loseContext();
    try {
      T.ColorManagement.legacyMode = false;
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) { return false; }
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setClearColor(0x050304, 1);
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(FOV, 1, .1, 80);
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    BD.renderer = renderer; BD.scene = scene; BD.camera = camera;
    BD.gl = true;
    makeStudio(); makeBackdrop(); BD.makeSky();

    const key = new T.DirectionalLight(0xfff0dc, 1.7); key.position.set(-3.5, 5, 6);
    const rim = new T.DirectionalLight(0xc79bff, .9); rim.position.set(5, 2.5, -3);
    const sky = new T.HemisphereLight(0xffeaf2, 0x2c1640, .48);
    scene.add(key, rim, sky);
    BD.lights = { key, rim, sky };

    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { lost = false; try { makeStudio(); } catch (_) { goFlat(); } });
    return true;
  }

  // If 3D is not available, every step still works as a plain page.
  function goFlat() {
    BD.gl = false;
    document.body.classList.add('flat');
    if (BD.onFlat) BD.onFlat();
  }
  BD.goFlat = goFlat;

  /* ---------- frame loop ---------- */
  let last = 0, slow = 0, counted = 0, fails = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    const raw = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    const dt = clamp(raw, 0, .1);
    BD.U.time.value += dt;
    runTweens(dt);
    if (!BD.gl || lost) return;
    try {
      runSpin(dt);
      placeCamera();
      const t = BD.U.time.value;
      for (const fn of updates) fn(dt, t);
      renderer.render(scene, camera);
      fails = 0;
    } catch (e) {
      BD.errors.push(String(e && e.stack || e));
      if (window.console) console.error(e);
      if (++fails > 2) goFlat();
    }
    // Lower the resolution a step at a time on devices that cannot keep up.
    if (raw < .25) {
      slow += raw; counted++;
      if (counted >= 50) {
        if (slow / counted > .026 && ratio > floor) { ratio = Math.max(floor, ratio - .25); resize(); }
        slow = 0; counted = 0;
      }
    }
  }

  BD.boot = () => {
    if (!start3D()) goFlat();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 250));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => { last = 0; });
    resize();
  };
  BD.go = () => { resize(); requestAnimationFrame(tick); };
  BD.info = () => ({ ratio, tweens: tweens.length, calls: BD.gl ? renderer.info.render.calls : 0, points: BD.gl ? renderer.info.render.points : 0, triangles: BD.gl ? renderer.info.render.triangles : 0 });
})();
