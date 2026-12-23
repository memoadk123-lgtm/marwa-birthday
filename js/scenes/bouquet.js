/* The bouquet: pink and violet roses, small white ones, leaves, two colours of
   gold-edged paper and a satin bow. Fully modelled all round, to turn by hand. */
(function () {
  'use strict';
  const BD = window.BD, T = window.THREE;
  const { clamp, smooth, lerp, rng } = BD.math;
  const TIE = -2.05, HEART = -.20, DOME = 1.33, FLAT = .82, TILT = .40;
  const UP = new T.Vector3(0, 1, 0);

  BD.makeBouquet = () => {
    const F = BD.flora, C = F.C, lite = BD.env.lite, R = rng(1808);
    const root = new T.Group(), lean = new T.Group(), body = new T.Group();
    root.add(lean); lean.add(body); lean.rotation.x = TILT; root.visible = false;
    BD.scene.add(root);

    /* ---------- where every flower goes ---------- */
    const dome = (n, out) => new T.Vector3(n.x * (DOME + out), HEART + n.y * (DOME + out) * FLAT, n.z * (DOME + out));
    const COUNT = 22, order = ['pink', 'violet', 'blush', 'lilac', 'candy', 'blush', 'plum', 'pink', 'lilac', 'blush', 'violet', 'candy', 'lilac', 'pink', 'plum', 'blush', 'violet', 'pink', 'lilac', 'candy', 'violet', 'blush', 'pink', 'plum', 'lilac'];
    const roses = [];
    for (let i = 0; i < COUNT; i++) {
      const y = 1 - (i + .30) / COUNT * .98, a = i * 2.39996 + .5, r = Math.sqrt(Math.max(0, 1 - y * y));
      const n = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).normalize();
      const size = .435 + R() * .055, c = C[order[i]], wob = 1 + (R() - .5) * .10;
      roses.push({ n, size, at: dome(n, -.21 + (i % 3 - 1) * .055), a: c[0].map(x => Math.min(1, x * wob)), b: c[1], turn: R() * 6.283, late: i / COUNT, glow: 0, open: .86 + R() * .14, half: i % 5 !== 0 });
    }
    // The widest gaps between roses are found by trial, then filled.
    const spots = [];
    for (let i = 0; i < 700; i++) { const y = 1 - R() * .86, a = R() * 6.283, r = Math.sqrt(1 - y * y); spots.push(new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
    const taken = roses.map(q => ({ n: q.n, s: q.size }));
    const nextGap = s => {
      let best = null, far = -9;
      for (const p of spots) { let d = 9; for (const q of taken) d = Math.min(d, p.distanceTo(q.n) * DOME - q.s * .90); if (d > far) { far = d; best = p; } }
      taken.push({ n: best, s }); return best;
    };
    const small = [], leaves = [], buds = [];
    for (let i = 0; i < (lite ? 20 : 24); i++) { const s = .135 + R() * .05, n = nextGap(s); small.push({ n, size: s, at: dome(n, .05 + R() * .05), a: C.white[0], b: C.white[1], turn: R() * 6.283, late: R(), glow: 0, open: .8 + R() * .2 }); }
    for (let i = 0; i < (lite ? 15 : 20); i++) { const n = nextGap(.09); leaves.push({ n, at: dome(n, -.24), size: .40 + R() * .08, tilt: .04 + R() * .16, turn: R() * 6.283, late: R() }); }
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + R() * .12, n = new T.Vector3(Math.cos(a), -.16 + R() * .14, Math.sin(a)).normalize(); leaves.push({ n, at: dome(n, -.26), size: .60 + R() * .16, tilt: R() * .3, turn: (R() - .5) * .8, late: R(), rim: true }); }
    // A flat bed of foliage under the roses closes every gap.
    for (let i = 0; i < (lite ? 46 : 64); i++) { const y = 1 - (i + .5) / (lite ? 46 : 64) * 1.12, a = i * 2.39996 + 1.3, r = Math.sqrt(1 - y * y), n = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); leaves.push({ n, at: dome(n, -.35), size: .50 + R() * .12, tilt: 1.46, turn: R() * 6.283, late: R() * .6 }); }
    for (let i = 0; i < (lite ? 60 : 90); i++) { const g = small[(R() * small.length) | 0].n, n = g.clone().add(new T.Vector3(R() - .5, R() - .5, R() - .5).multiplyScalar(.34)).normalize(); buds.push({ at: dome(n, .13 + R() * .10), s: .020 + R() * .014 }); }

    const Q = new T.Quaternion(), Q2 = new T.Quaternion(), M = new T.Matrix4(), V = new T.Vector3(), E = new T.Euler();
    const facing = (f, s) => M.compose(f.at, Q.setFromUnitVectors(UP, f.n).multiply(Q2.setFromAxisAngle(UP, f.turn)), V.setScalar(Math.max(s, 1e-4)));
    const plant = (geo, list, leafy) => { list.forEach(f => { f.m = new T.Matrix4(); }); const m = F.planting(geo, list, leafy, leafy); body.add(m); m.list = list; return m; };
    const nu = lite ? 8 : 11, nv = lite ? 7 : 9;
    const beds = [
      plant(F.rose('full', nu, nv, 3), roses.filter(r => !r.half)),
      plant(F.rose('half', nu, nv, 8), roses.filter(r => r.half)),
      plant(F.rose('small', lite ? 5 : 6, 4, 5), small)
    ];
    leaves.forEach((l, i) => { const c = i % 3 === 2 ? C.sage : C.green, k = .85 + R() * .3; l.a = c[0].map(x => x * k); l.b = c[1]; });
    const green = plant(F.leaf(4, 8), leaves, true);
    const seeds = new T.InstancedMesh(new T.SphereGeometry(1, 6, 5), new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x7a6a70 }), buds.length);
    seeds.frustumCulled = false; body.add(seeds);
    // Dark greenery fills the middle, so no gap shows through to the back.
    const core = new T.Mesh(new T.SphereGeometry(DOME * .80, 24, 14), new T.MeshBasicMaterial({ color: 0x122012 }));
    core.scale.y = FLAT; core.position.y = HEART; body.add(core);

    /* ---------- paper ---------- */
    const LILAC = [.80, .69, .95], PINK = [.98, .74, .85], PALE = [.93, .87, 1], grow = { value: 0 }, paper = F.store();
    const sheet = (mid, half, low, peak, wide, seed, tint, inner) => F.surface(paper, (u, v) => {
      const a = mid + u * half * lerp(1.12, 1, v), top = lerp(low, peak, Math.pow(1 - Math.abs(u), .85));
      const y = TIE + v * (top - TIE), h = clamp((y - TIE) / 2.06, 0, 1.3);
      const pleat = .020 * Math.sin(a * 24 + seed) * (1 - v * .7) + .045 * v * Math.sin(a * 8 + seed * 2) + .02 * v * v * Math.sin(a * 17 + seed);
      const r = .29 + (wide - .29) * Math.pow(h, .74) + pleat + .13 * Math.pow(v, 6) - inner;
      return [Math.sin(a) * r, y, Math.cos(a) * r];
    }, lite ? 26 : 38, lite ? 14 : 18, 0, tint);
    // Low in front of the bow, higher behind, like a florist would fold it.
    sheet(Math.PI, 1.25, .08, .50, 1.66, 1, PALE, .05); sheet(Math.PI - 1.15, 1.05, .02, .40, 1.70, 2, PINK, .03); sheet(Math.PI + 1.15, 1.05, .02, .40, 1.70, 3, LILAC, .02);
    sheet(Math.PI + .45, 1.1, -.10, .28, 1.76, 4, LILAC, 0); sheet(Math.PI - .5, 1.1, -.10, .26, 1.78, 5, PINK, 0);
    sheet(1.35, 1.05, -.24, .16, 1.76, 6, LILAC, 0); sheet(-1.35, 1.05, -.24, .16, 1.76, 7, PINK, 0);
    sheet(.62, .95, -.38, .05, 1.80, 8, PINK, -.03); sheet(-.55, 1.0, -.44, .01, 1.83, 9, LILAC, -.05);
    const skirt = (len, wide, seed, tint, n) => F.surface(paper, (u, v) => {
      const a = u * Math.PI, y = TIE - v * len * (1 + .10 * Math.sin(a * 5 + seed));
      const r = .28 + (wide - .28) * Math.pow(v, .8) + (.02 + .075 * v) * Math.sin(a * n + seed);
      return [Math.sin(a) * r, y, Math.cos(a) * r];
    }, lite ? 72 : 110, 7, 1, tint);
    skirt(.72, .62, 0, LILAC, 11); skirt(.58, .70, 2, PINK, 13);
    const wrap = new T.Mesh(F.geometry(paper), F.paperMaterial(grow)); wrap.frustumCulled = false; body.add(wrap);

    /* ---------- satin ribbon ---------- */
    const tied = { value: 0 };
    const satin = BD.dissolve(new T.MeshStandardMaterial({ color: 0xa03fb8, roughness: .34, metalness: .30, envMapIntensity: 1.35, side: T.DoubleSide }), tied, 6);
    const band = [[.335, -.13], [.365, -.115], [.372, -.05], [.36, 0], [.372, .05], [.365, .115], [.335, .13]].map(p => new T.Vector2(p[0], p[1]));
    const belt = new T.Mesh(new T.LatheGeometry(band, 48), satin); belt.position.y = TIE; body.add(belt);
    const bow = new T.Group(); bow.position.set(0, TIE + .01, .40); body.add(bow);
    const strip = fn => { const S = F.store(); F.surface(S, fn, 8, 34, 0); const m = new T.Mesh(F.geometry(S), satin); m.frustumCulled = false; bow.add(m); };
    for (const s of [-1, 1]) {
      strip((u, v) => { // loop
        const a = v * Math.PI * 2, out = .5 - .5 * Math.cos(a), w = .045 + .185 * Math.sin(Math.PI * Math.pow(out, 1.25) * .62);
        const rise = .30 * Math.pow(out, 1.6) - .10 * out, front = Math.sin(a);
        return [s * (.03 + .70 * out - .05 * Math.abs(u) * out), rise + u * w * (1 + .12 * front) + .03 * Math.sin(u * 9) * (1 - out) * .6, .06 + .21 * front * Math.pow(out, .45) + .05 * (1 - u * u) * out * Math.sign(front || 1) + .014 * Math.cos(u * 11) * (1 - out)];
      });
      strip((u, v) => { // tail with a swallow cut
        const w = .055 + .085 * smooth(0, .5, v), x = s * (.05 + .42 * v + .05 * Math.sin(v * 5));
        return [x + u * w * .96, -.98 * v - s * u * w * .32 + .10 * (1 - Math.abs(u)) * smooth(.82, 1, v), .06 + .20 * Math.sin(v * 2.3) + .04 * Math.sin(v * 9 + s) * v + .012 * Math.cos(u * 4)];
      });
    }
    const knot = new T.Mesh(new T.SphereGeometry(.105, 20, 14), satin); knot.scale.set(1, 1.15, .8); knot.position.z = .09; bow.add(knot);

    /* ---------- light, gold dust, loose petals ---------- */
    const aura = BD.glow(.72, .32, .74, 8); aura.position.set(0, .1, -2.2); aura.renderOrder = -20; root.add(aura);
    const warm = BD.glow(1, .66, .40, 3.8); warm.position.set(0, .3, -1.8); warm.renderOrder = -19; root.add(warm);
    const sn = lite ? 170 : 280, sa = new Float32Array(sn * 4); for (let i = 0; i < sn * 4; i++) sa[i] = R();
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(new Float32Array(sn * 3), 3)); sg.setAttribute('aR', new T.BufferAttribute(sa, 4));
    const SU = Object.assign({ uA: { value: 0 }, uStir: { value: 0 }, uLift: { value: 0 } }, BD.POINTER);
    const dust = BD.pointLayer(sg, SU, `attribute vec4 aR; uniform float uTime,uPx,uA,uStir,uLift; varying vec3 vC; ${BD.glsl.push}
      void main(){ float life=fract(uTime*(.035+.05*aR.x)+aR.y); float a=aR.z*6.283+(uTime*.12+uStir)*(.5+aR.w)+life*1.2; float r=1.15+1.15*aR.w+.18*sin(life*6.+aR.x*9.)+uLift*.35*aR.x;
        vec3 p=vec3(cos(a)*r,-2.5+life*4.6,sin(a)*r*.9); vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=nudge(projectionMatrix*mv);
        float f=smoothstep(0.,.15,life)*smoothstep(1.,.7,life), tw=.35+.65*pow(.5+.5*sin(uTime*(1.6+aR.x*3.)+aR.y*40.),2.);
        gl_PointSize=clamp((.018+.045*aR.x*aR.x)*(1.+uLift*.6)*uPx/-mv.z,1.5,22.); vC=(aR.w<.7?vec3(1.,.78,.40):aR.w<.86?vec3(1.,.62,.82):vec3(.78,.62,1.))*f*tw*uA*(1.+uLift*.8); }`,
    'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; gl_FragColor=vec4(vC*pow(1.-d,1.6),1.); }', 14);
    BD.scene.remove(dust); root.add(dust);

    const PN = lite ? 22 : 32, pg = new T.PlaneGeometry(1, 1, 7, 7), pp = pg.attributes.position;
    for (let i = 0; i < pp.count; i++) { const u = pp.getX(i) * 2, v = pp.getY(i) + .5, w = .5 * Math.pow(Math.sin(Math.PI * clamp(.10 + v * .78, 0, 1)), .7); pp.setXYZ(i, u * w * .9, v - .5, .22 * u * u * w + .48 * (v - .5) * (v - .5)); }
    pg.computeVertexNormals();
    const loose = new T.InstancedMesh(pg, new T.MeshStandardMaterial({ roughness: .6, side: T.DoubleSide, envMapIntensity: .6 }), PN);
    const tones = [0xe8638f, 0x8a4fd0, 0xf08fb2, 0x6a33a8, 0xd94a86].map(x => new T.Color(x));
    for (let i = 0; i < PN; i++) loose.setColorAt(i, tones[i % 5]);
    loose.frustumCulled = false; root.add(loose);
    const fall = Array.from({ length: PN }, () => ({ on: false, p: new T.Vector3(), v: new T.Vector3(), r: new T.Vector3(), w: new T.Vector3(), s: 0, age: 0 }));
    let next = 0, timer = 0, raining = false;
    const drop = from => {
      const f = fall[next = (next + 1) % PN], a = Math.random() * 6.283, r = .9 + Math.random() * 1.0;
      f.on = true; f.age = 0; f.s = .10 + Math.random() * .07;
      if (from) { f.p.copy(from); f.v.set((Math.random() - .5) * 2.2, .8 + Math.random() * 1.1, .4 + Math.random() * .8); }
      else { f.p.set(Math.cos(a) * r, .9 + Math.random() * .7, Math.sin(a) * r * .8 + .3); f.v.set(0, 0, 0); }
      f.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); f.w.set((Math.random() - .5) * 2.4, (Math.random() - .5) * 2.4, (Math.random() - .5) * 2);
    };

    /* ---------- growing from nothing to finished ---------- */
    let built = 0, calm = 1;
    function build(p) {
      built = p;
      grow.value = smooth(0, .46, p) * 1.02;
      tied.value = smooth(.55, .74, p);
      const b = clamp((p - .66) / .26, 0, 1); bow.scale.setScalar(Math.max(.001, BD.ease.back(b)));
      core.scale.setScalar(Math.max(.001, smooth(.36, .66, p))); core.scale.y *= FLAT;
      for (const bed of beds) {
        const tiny = bed === beds[2];
        bed.list.forEach((f, i) => {
          const t = clamp((p - (tiny ? .50 : .22) - f.late * .30) / .24, 0, 1);
          bed.setMatrixAt(i, facing(f, f.size * (t <= 0 ? 0 : lerp(.25, 1, BD.ease.out(t)))));
          f.now = f.open * smooth(.05, 1, clamp((p - (tiny ? .52 : .27) - f.late * .30) / .40, 0, 1));
        });
        bed.instanceMatrix.needsUpdate = true;
      }
      leaves.forEach((f, i) => {
        const t = BD.ease.out(clamp((p - .30 - f.late * .28) / .26, 0, 1));
        // Lie the leaf outward, then lift its tip by "tilt".
        Q.setFromUnitVectors(UP, f.n).multiply(Q2.setFromEuler(E.set(f.tilt, f.turn, 0, 'YXZ')));
        M.compose(f.at, Q, V.setScalar(Math.max(1e-4, f.size * t))); green.setMatrixAt(i, M);
      });
      green.instanceMatrix.needsUpdate = true;
      const s = smooth(.62, .92, p);
      buds.forEach((f, i) => { M.makeScale(f.s * s + 1e-5, f.s * s + 1e-5, f.s * s + 1e-5).setPosition(f.at); seeds.setMatrixAt(i, M); });
      seeds.instanceMatrix.needsUpdate = true;
    }

    /* ---------- touch ---------- */
    const waves = [];
    let stir = 0, lift = 0, hovered = null;
    // The flower under a point on the screen, nearest to the viewer.
    function pick(x, y) {
      const o = BD.camera.position, d = BD.toWorld(x, y, 0).sub(o).normalize();
      let hit = null, near = 1e9;
      body.updateWorldMatrix(true, false);
      for (const f of roses.concat(small)) {
        const c = V.copy(f.n).multiplyScalar(f.size * .35).add(f.at).applyMatrix4(body.matrixWorld).sub(o), along = c.dot(d);
        if (c.lengthSq() - along * along < f.size * f.size * .9 && along < near) { near = along; hit = f; }
      }
      return hit;
    }
    const inside = (x, y) => {
      const c = BD.toScreen(new T.Vector3(0, -.6, 0)), e = BD.toScreen(new T.Vector3(1.9, 1.35, 0)), b = BD.toScreen(new T.Vector3(0, -2.8, 0));
      return Math.abs(x - c.x) < Math.abs(e.x - c.x) && y > e.y - 20 && y < b.y + 20;
    };

    BD.onFrame((dt, t) => {
      if (!root.visible) return;
      body.rotation.y = BD.spin.x;
      lean.rotation.x = TILT + BD.spin.y + Math.sin(t * .5) * .018 * calm;
      lean.position.y = Math.sin(t * .7) * .035 * calm;
      stir += lift * 2.6 * dt; lift *= Math.exp(-1.1 * dt);
      SU.uStir.value = stir; SU.uLift.value = Math.min(1, lift);
      for (let i = waves.length - 1; i >= 0; i--) if (t - waves[i].t > 3) waves.splice(i, 1);
      for (const bed of beds) {
        bed.list.forEach((f, i) => {
          let g = f === hovered ? .34 : 0;
          for (const w of waves) { const s = t - w.t - f.n.distanceTo(w.n) * .42; if (s > 0) g += Math.min(1, s * 7) * Math.exp(-s * 2.1) * (f === w.f ? 1.05 : .62 * Math.exp(-f.n.distanceTo(w.n) * .55)); }
          f.glow += (Math.min(1.1, g) - f.glow) * (1 - Math.exp(-14 * dt));
          bed.fx.setXY(i, f.now || 0, f.glow);
        });
        bed.fx.needsUpdate = true;
      }
      const s = smooth(.3, 1, built);
      aura.material.uniforms.uA.value = s * (.40 + .04 * Math.sin(t * .9) + .10 * Math.min(1, lift)); warm.material.uniforms.uA.value = s * .20; SU.uA.value = s;
      if (raining) { timer -= dt; if (timer <= 0) { drop(); timer = BD.env.reduced ? 1.8 : .5 + Math.random() * .5; } }
      for (let i = 0; i < PN; i++) {
        const f = fall[i];
        if (f.on) {
          f.age += dt; f.v.y += (-.52 - f.v.y) * (1 - Math.exp(-1.6 * dt)); f.v.x += (Math.sin(t * 1.2 + i) * .34 - f.v.x) * (1 - Math.exp(-1.2 * dt)); f.v.z *= Math.exp(-dt);
          f.p.addScaledVector(f.v, dt); f.r.addScaledVector(f.w, dt); if (f.p.y < -3.6) f.on = false;
        }
        const k = f.on ? f.s * smooth(0, .3, f.age) * smooth(-3.6, -2.7, f.p.y) * smooth(.1, .5, built) : 0;
        M.compose(f.p, Q.setFromEuler(E.set(f.r.x, f.r.y, f.r.z)), V.setScalar(Math.max(k, 1e-5))); loose.setMatrixAt(i, M);
      }
      loose.instanceMatrix.needsUpdate = true;
    });

    function reset() {
      root.visible = false; raining = false; timer = 0; lift = 0; waves.length = 0; hovered = null; calm = BD.env.reduced ? 0 : 1;
      for (const f of fall) f.on = false;
      for (const f of roses.concat(small)) { f.glow = 0; f.now = 0; }
      build(0); body.rotation.y = 0; lean.rotation.x = TILT; lean.position.y = 0;
    }
    reset();

    return {
      root, reset,
      frame: { x: 0, y: -.58, z: 0, w: 3.95, h: 4.45, pitch: .10 },
      place() { reset(); root.visible = true; raining = true; build(1); BD.resetSpin(true); },
      async enter() {
        reset(); root.visible = true; BD.resetSpin(true); BD.spin.idle = -4;
        BD.wait(2.6).then(() => BD.sound.play('ribbon'));
        BD.wait(1.2).then(() => { raining = true; BD.sound.play('bloom'); });
        await BD.tween(4.3, build, BD.ease.line);
      },
      leave(dur) { raining = false; return BD.tween(dur, k => build(1 - k), BD.ease.line).then(reset); },
      // Seeds for the swarm, over the flowers and the paper.
      points(rand) {
        root.updateMatrixWorld(true);
        return () => {
          if (rand() < .64) { const f = roses[(rand() * COUNT) | 0], a = rand() * 6.283, z = rand(), r = Math.sqrt(1 - z * z) * f.size; return new T.Vector3(Math.cos(a) * r, z * f.size * .7, Math.sin(a) * r).applyQuaternion(Q.setFromUnitVectors(UP, f.n)).add(f.at).applyMatrix4(body.matrixWorld); }
          const v = Math.pow(rand(), .7), a = rand() * 6.283, r = .29 + 1.42 * Math.pow(v, .74); return new T.Vector3(Math.sin(a) * r, TIE + v * 1.9, Math.cos(a) * r).applyMatrix4(body.matrixWorld);
        };
      },
      hit: inside, pick,
      hover(x, y) { hovered = x === null ? null : pick(x, y); return !!hovered || inside(x, y); },
      touch(x, y) {
        const f = pick(x, y);
        lift = Math.min(1.6, lift + .9);
        if (f) {
          waves.push({ f, n: f.n, t: BD.U.time.value }); if (waves.length > 5) waves.shift();
          const at = f.n.clone().multiplyScalar(f.size * .6).add(f.at).applyMatrix4(body.matrixWorld);
          for (let i = 0; i < 3; i++) drop(at);
          BD.trail.burst(at, 20, 1.5);
        }
        BD.sound.play('touch');
        return f;
      },
      turn: () => BD.spin.x
    };
  };
})();
