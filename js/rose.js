/* The red rose: real curved petals, covered in rows of light points that gather
   out of the card, close into a glowing bud, then bloom. */
(function () {
  'use strict';
  const BD = window.BD, T = window.THREE;
  const { clamp, smooth, lerp, rng } = BD.math;
  const TILT = .92;

  //            n   radius height lean  curl  half-width wave
  const LAYERS = [
    [2, .085, .70, .02, .10, 2.5, .00],
    [3, .165, .73, .07, .30, 1.75, .01],
    [3, .265, .75, .15, .60, 1.42, .015],
    [4, .365, .77, .29, .95, 1.14, .02],
    [5, .465, .81, .52, 1.25, .95, .03],
    [5, .555, .88, .82, 1.45, .86, .045],
    [6, .600, .97, 1.12, 1.45, .74, .055]
  ];

  // One point of a petal. "open" runs from 0 (tight bud) to 1 (full bloom).
  function petal(L, phi, seed, u, v, open) {
    const [, r0, h, lean, curl, w, wave] = L;
    const au = Math.abs(u);
    const s = clamp(v * (1 - .26 * Math.pow(au, 2.6)) + .045 * Math.exp(-u * u * 14) * v * v, 0, 1.05);
    const le = lerp(.02, lean, open), cu = lerp(-.25, curl, open);
    let out = 0, up = 0;
    const n = 9, ds = s / n;
    for (let i = 0; i < n; i++) {
      const q = (i + .5) * ds, a = le * (.25 + .85 * q) + cu * Math.pow(smooth(.58, 1.04, q), 1.25);
      out += Math.sin(a) * ds; up += Math.cos(a) * ds;
    }
    let r = r0 * lerp(.62, 1, open) * (.28 + .72 * smooth(0, .42, s)) * (1 + .085 * u) + h * out;
    let y = h * up * lerp(.92, 1, open);
    const wv = wave * open * s * s * s;
    r += wv * Math.sin(u * 5.2 + seed); y += wv * Math.cos(u * 4.1 + seed * 2.3);
    const th = phi + u * w * lerp(.58, 1, smooth(0, .5, s)) * lerp(1, .9, smooth(.75, 1, s));
    return [r * Math.cos(th), y, r * Math.sin(th)];
  }

  // Collects surfaces into one mesh and one set of light points.
  function store() { return { p: [], b: [], n: [], c: [], k: [], ix: [], dp: [], db: [], dn: [], dc: [], dk: [] }; }
  function surface(S, fn, m, d, dark, bright, tone) {
    const normal = (u, v) => {
      const e = .02, a = fn(clamp(u - e, -1, 1), v, 1), b = fn(clamp(u + e, -1, 1), v, 1);
      const c = fn(u, clamp(v - e, 0, 1), 1), f = fn(u, clamp(v + e, 0, 1), 1);
      const N = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new T.Vector3(f[0] - c[0], f[1] - c[1], f[2] - c[2]));
      if (N.lengthSq() < 1e-14) N.set(0, 1, 0);
      return N.normalize();
    };
    const base = S.p.length / 3;
    for (let j = 0; j <= m[1]; j++) for (let i = 0; i <= m[0]; i++) {
      const u = i / m[0] * 2 - 1, v = j / m[1], N = normal(u, v);
      S.p.push(...fn(u, v, 1)); S.b.push(...fn(u, v, 0)); S.n.push(N.x, N.y, N.z);
      const t = Math.pow(v, 1.3); S.c.push(lerp(dark[0], bright[0], t), lerp(dark[1], bright[1], t), lerp(dark[2], bright[2], t));
      S.k.push(v, Math.abs(u), tone);
      if (i < m[0] && j < m[1]) { const a = base + j * (m[0] + 1) + i; S.ix.push(a, a + 1, a + m[0] + 1, a + 1, a + m[0] + 2, a + m[0] + 1); }
    }
    for (let j = 0; j < d[1]; j++) for (let i = 0; i < d[0]; i++) {
      const u = d[0] > 1 ? i / (d[0] - 1) * 2 - 1 : 0, v = .03 + .97 * j / (d[1] - 1), N = normal(u, v);
      S.dp.push(...fn(u, v, 1)); S.db.push(...fn(u, v, 0)); S.dn.push(N.x, N.y, N.z);
      S.dc.push(...bright); S.dk.push(v, Math.abs(u), tone);
    }
  }

  BD.makeRose = () => {
    const root = new T.Group(), head = new T.Group();
    root.visible = false; head.rotation.x = TILT;
    BD.scene.add(root); root.add(head);
    const R = rng(77), lite = BD.env.lite;

    /* ---------- geometry ---------- */
    const H = store(), G = store();
    let phi = 0;
    LAYERS.forEach((L, li) => {
      for (let i = 0; i < L[0]; i++) {
        const a = phi + i / L[0] * Math.PI * 2 + (R() - .5) * .16, seed = R() * 6;
        const k = li / 6;
        surface(H, (u, v, o) => petal(L, a, seed, u, v, o), [lite ? 13 : 16, 12], [lite ? 17 : 21, lite ? 14 : 17],
          [.13 + .03 * k, .004, .018], [.70 + .06 * k, .03, .085], 0);
      }
      phi += 2.399;
    });
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + .3;
      surface(H, (u, v, o) => {
        const w = .15 * Math.pow(Math.sin(Math.PI * Math.min(1, v * .86 + .14)), .8), r = .08 + v * lerp(.34, .92, o), y = -.06 + v * v * lerp(.5, .1, o) - .16 * Math.sin(v * 3) * o;
        return [r * Math.cos(a) - u * w * Math.sin(a), y + Math.abs(u) * .03, r * Math.sin(a) + u * w * Math.cos(a)];
      }, [4, 8], [4, 12], [.01, .10, .06], [.05, .36, .22], 1);
    }
    const stem = new T.CatmullRomCurve3([[0, .02, .02], [0, -.32, -.40], [.02, -.9, -.6], [.07, -1.75, -.52], [-.02, -2.85, -.38]].map(p => new T.Vector3(...p)));
    surface(G, (u, v, o) => {
      const c = stem.getPoint(v * o), a = u * Math.PI, r = lerp(.05, .038, v) * (o ? 1 : .2);
      return [c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r];
    }, [8, 34], [7, lite ? 50 : 62], [.03, .22, .13], [.03, .26, .16], 1);
    // Long pointed leaves that rise to each side of the stem, faces to the viewer.
    const leaf = (at, side, len, wide, turn) => {
      const b = stem.getPoint(at), ct = Math.cos(turn), sn = Math.sin(turn);
      surface(G, (u, v, o) => {
        const w = wide * Math.pow(Math.sin(Math.PI * Math.pow(v, .82)), .9) * (1 - .3 * v) + .012 * (1 - v);
        const cx = side * len * (.30 * v + .42 * v * v), cy = len * (.86 * v - .20 * v * v);
        const tx = side * (.30 + .84 * v), ty = .86 - .40 * v, tl = Math.hypot(tx, ty);
        const px = ty / tl, py = -tx / tl, fold = Math.abs(u) * w * .34, wave = .03 * Math.sin(v * 9 + u * 2) * v;
        return [b.x + (cx + px * u * w * ct) * o, b.y + (cy + py * u * w * ct) * o, b.z + (.10 * Math.sin(v * 2.6) + u * w * sn + fold + wave) * o];
      }, [8, 18], [lite ? 11 : 13, lite ? 26 : 30], [.01, .13, .085], [.05, .46, .30], 2);
    };
    leaf(.66, 1, 1.35, .30, .35);
    leaf(.75, -1, 1.28, .29, -.35);

    /* ---------- shaders ---------- */
    const U = {
      uTime: BD.U.time, uPx: BD.U.px, uForm: { value: 0 }, uOpen: { value: 0 }, uGrow: { value: 0 },
      uMesh: { value: 0 }, uScatter: { value: 0 }, uHeat: { value: 0 }
    };
    const light = 'const vec3 KEY=vec3(-.46,.62,.64); const vec3 RIM=vec3(.75,.25,-.45);';
    const meshMat = open => new T.ShaderMaterial({
      uniforms: Object.assign({}, U, { uOpen: open }), side: T.DoubleSide,
      vertexShader: `attribute vec3 aBud,aCol,aK; uniform float uOpen; varying vec3 vN,vV,vC,vK,vO;
        void main(){ vec3 p=mix(aBud,position,uOpen); vO=position; vec4 mv=modelViewMatrix*vec4(p,1.);
          vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); vC=aCol; vK=aK; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vN,vV,vC,vK,vO; uniform float uMesh,uHeat; ${light} ${BD.glsl.noise}
        void main(){
          float dn=clamp((vnoise(vO*6.)-.12)/.76,.01,.985); if(dn>uMesh) discard;
          vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
          float k=max(dot(n,normalize(KEY)),0.), r=max(dot(n,normalize(RIM)),0.);
          float wrap=max(dot(n,normalize(KEY))*.5+.5,0.);
          float fres=pow(1.-abs(dot(n,normalize(vV))),2.6);
          float ao=vK.z<.5?mix(.16,1.,smoothstep(.15,.95,vK.x)):1.;
          vec3 c=vC*(.22+.55*wrap*wrap+.75*k)*ao;
          if(vK.z<.5){ c+=vec3(.78,.16,.18)*fres*.55*ao; c+=vec3(.95,.34,.32)*smoothstep(.93,1.,vK.x)*(.12+.42*k); }
          else { c+=vec3(.10,.38,.26)*fres*.5; c*=1.-.35*smoothstep(.12,.0,vK.y)*step(1.5,vK.z); }
          c+=vec3(.55,.1,.12)*r*.35*ao;
          c+=vec3(1.,.45,.2)*smoothstep(uMesh-.16,uMesh,dn)*step(uMesh,.985);
          c+=vec3(.9,.2,.06)*uHeat*.5;
          gl_FragColor=vec4(c,1.); }`
    });
    const dotMat = open => new T.ShaderMaterial({
      uniforms: Object.assign({}, U, { uOpen: open }), transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute vec3 aBud,aCol,aK,aCloud,aN; attribute vec2 aR; uniform float uForm,uOpen,uPx,uTime,uScatter,uHeat;
        varying vec3 vC; ${light}
        void main(){
          float k=clamp(uForm*1.7-aR.x*.7,0.,1.); k=k*k*(3.-2.*k);
          vec3 q=mix(aBud,position,uOpen);
          vec3 p=mix(aCloud,q,k);
          float arc=sin(k*3.14159);
          vec3 wind=vec3(sin(aR.x*47.+uTime),cos(aR.y*39.+uTime*.8),sin(aR.y*61.));
          p+=wind*arc*(.25+.5*aR.y);
          p+=(wind*.8+vec3(0.,.9,0.)+normalize(q+.001)*1.4)*uScatter*(.4+1.6*aR.x);
          vec4 mv=modelViewMatrix*vec4(p,1.);
          vec3 n=normalize(normalMatrix*aN); if(dot(n,-mv.xyz)<0.) n=-n;
          float lit=max(dot(n,normalize(KEY)),0.);
          float tw=.5+.5*sin(uTime*(1.+aR.y*2.4)+aR.x*50.);
          mv.z+=.03; gl_Position=projectionMatrix*mv;
          float petal=step(aK.z,.5);
          float edge=petal*smoothstep(.72,1.,aK.x);
          float s=mix(.019,.0125+.017*lit+.007*edge+.004*tw,k);
          float deep=mix(1.,mix(.22,1.,smoothstep(.2,.9,aK.x)),petal);
          gl_PointSize=clamp(s*uPx/-mv.z,1.3,14.);
          float shut=mix(.30,1.,smoothstep(0.,.7,uOpen));
          vec3 own=mix(aCol*(1.15+.8*lit),vec3(1.,.50,.44),edge*.72)*deep*(.30+.85*lit+.18*tw)*mix(1.,shut,petal);
          vec3 dust=mix(vec3(1.,.74,.36),vec3(1.,.9,.78),aR.y)*(.45+.55*tw);
          vC=mix(dust,own,k)+petal*k*vec3(.62,.13,.03)*uHeat*.42;
          vC*=1.-smoothstep(.25,1.,uScatter);
        }`,
      fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; gl_FragColor=vec4(vC*smoothstep(1.,.45,d),1.); }`
    });
    const f32 = (a, n) => new T.BufferAttribute(new Float32Array(a), n);
    const build = (S, parent, open) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', f32(S.p, 3)); g.setAttribute('aBud', f32(S.b, 3)); g.setAttribute('normal', f32(S.n, 3));
      g.setAttribute('aCol', f32(S.c, 3)); g.setAttribute('aK', f32(S.k, 3)); g.setIndex(S.ix);
      const mesh = new T.Mesh(g, meshMat(open)); mesh.frustumCulled = false; parent.add(mesh);
      const n = S.dp.length / 3, d = new T.BufferGeometry(), rr = new Float32Array(n * 2);
      for (let i = 0; i < n * 2; i++) rr[i] = R();
      d.setAttribute('position', f32(S.dp, 3)); d.setAttribute('aBud', f32(S.db, 3)); d.setAttribute('aN', f32(S.dn, 3));
      d.setAttribute('aCol', f32(S.dc, 3)); d.setAttribute('aK', f32(S.dk, 3));
      d.setAttribute('aCloud', new T.BufferAttribute(new Float32Array(n * 3), 3)); d.setAttribute('aR', new T.BufferAttribute(rr, 2));
      const pts = new T.Points(d, dotMat(open)); pts.frustumCulled = false; pts.renderOrder = 5; parent.add(pts);
      return { mesh, pts, n };
    };
    const petals = build(H, head, U.uOpen), green = build(G, root, U.uGrow);

    /* ---------- glow, sparks and loose petals ---------- */
    const orb = BD.glow(1, .26, .10, 5.6); orb.position.set(0, .25, .3); orb.renderOrder = -5; root.add(orb);
    const core = BD.glow(1, .46, .20, 2.4); core.position.set(0, .25, .5); core.renderOrder = 6; core.material.depthTest = false; root.add(core);

    const sn = lite ? 110 : 180, sa = new Float32Array(sn * 4);
    for (let i = 0; i < sn * 4; i++) sa[i] = R();
    const sg = new T.BufferGeometry();
    sg.setAttribute('position', new T.BufferAttribute(new Float32Array(sn * 3), 3)); sg.setAttribute('aR', new T.BufferAttribute(sa, 4));
    const SU = { uTime: BD.U.time, uPx: BD.U.px, uA: { value: 0 } };
    const sparks = new T.Points(sg, new T.ShaderMaterial({
      uniforms: SU, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute vec4 aR; uniform float uTime,uPx,uA; varying vec3 vC;
        void main(){ float life=fract(uTime*(.06+.08*aR.x)+aR.y); float a=aR.z*6.283+uTime*(.1+.25*aR.w)+life*1.5; float r=.5+1.25*aR.w+.3*sin(life*6.);
          vec3 p=vec3(cos(a)*r,-2.5+life*4.6,sin(a)*r); vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
          float f=smoothstep(0.,.15,life)*smoothstep(1.,.7,life); float tw=.4+.6*pow(.5+.5*sin(uTime*(2.+aR.x*4.)+aR.y*40.),2.);
          gl_PointSize=clamp((.018+.04*aR.x*aR.x)*uPx/-mv.z,1.5,20.); vC=mix(vec3(1.,.76,.4),vec3(1.,.4,.42),step(.6,aR.w))*f*tw*uA; }`,
      fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; gl_FragColor=vec4(vC*pow(1.-d,1.6),1.); }`
    }));
    sparks.frustumCulled = false; root.add(sparks);

    const PN = lite ? 24 : 34, pg = new T.PlaneGeometry(1, 1, 6, 6), pp = pg.attributes.position;
    for (let i = 0; i < pp.count; i++) {
      const u = pp.getX(i) * 2, v = pp.getY(i) + .5, w = .5 * Math.pow(Math.sin(Math.PI * clamp(.10 + v * .78, 0, 1)), .7);
      pp.setXYZ(i, u * w * .9, v - .5, .22 * u * u * w + .24 * (v - .5) * (v - .5) * 2);
    }
    pg.computeVertexNormals();
    const loose = new T.InstancedMesh(pg, new T.MeshStandardMaterial({ color: 0xc4122e, emissive: 0x5c0512, roughness: .55, side: T.DoubleSide, envMapIntensity: .7 }), PN);
    loose.frustumCulled = false; loose.instanceMatrix.setUsage(T.DynamicDrawUsage); root.add(loose);
    const fall = Array.from({ length: PN }, () => ({ on: false, p: new T.Vector3(), v: new T.Vector3(), r: new T.Euler(), w: new T.Vector3(), s: 0, age: 0 }));
    let next = 0, timer = 0, falling = false;
    const drop = strong => {
      const f = fall[next = (next + 1) % PN], a = Math.random() * 6.283, r = .55 + Math.random() * .7;
      f.on = true; f.age = 0; f.s = .15 + Math.random() * .10;
      f.p.set(Math.cos(a) * r, .1 + Math.sin(a) * r * .55, .55 + Math.random() * .5);
      f.v.set((Math.random() - .5) * (strong ? 2.4 : .5), strong ? .7 + Math.random() * 1.2 : .1, (strong ? .8 : .2) * Math.random());
      f.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      f.w.set((Math.random() - .5) * 3, (Math.random() - .5) * 3, (Math.random() - .5) * 2.4);
    };

    const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3();
    BD.onFrame((dt, t) => {
      if (!root.visible) return;
      root.rotation.y = Math.sin(t * .34) * .16 + BD.spin.x;
      head.rotation.x = TILT + BD.spin.y + Math.sin(t * .5) * .025;
      if (falling) { timer -= dt; if (timer <= 0) { drop(false); timer = BD.env.reduced ? 1.6 : .42 + Math.random() * .4; } }
      for (let i = 0; i < PN; i++) {
        const f = fall[i];
        if (f.on) {
          f.age += dt;
          f.v.y += (-.72 - f.v.y) * (1 - Math.exp(-1.6 * dt));
          f.v.x += (Math.sin(t * 1.5 + i) * .42 - f.v.x) * (1 - Math.exp(-1.2 * dt)); f.v.z *= Math.exp(-dt);
          f.p.addScaledVector(f.v, dt);
          f.r.x += f.w.x * dt; f.r.y += f.w.y * dt; f.r.z += f.w.z * dt;
          if (f.p.y < -4.2) f.on = false;
        }
        const s = f.on ? f.s * smooth(0, .25, f.age) * smooth(-4.2, -3.2, f.p.y) * (1 - U.uScatter.value) : 0;
        M.compose(f.p, Q.setFromEuler(f.r), V.setScalar(Math.max(s, 1e-5)));
        loose.setMatrixAt(i, M);
      }
      loose.instanceMatrix.needsUpdate = true;
    });

    const glowSet = (a, b) => { orb.material.uniforms.uA.value = a; core.material.uniforms.uA.value = b; };
    function reset() {
      root.visible = false; falling = false; timer = 0;
      U.uForm.value = U.uOpen.value = U.uGrow.value = U.uMesh.value = U.uScatter.value = U.uHeat.value = 0;
      SU.uA.value = 0; glowSet(0, 0);
      for (const f of fall) f.on = false;
      head.scale.setScalar(1);
    }
    reset();

    return {
      root, reset,
      frame: { x: 0, y: -.82, z: 0, w: 3.15, h: 4.35 },
      async bloom(sample) {
        reset();
        root.rotation.y = 0; head.rotation.x = TILT;
        root.updateMatrixWorld(true);
        for (const part of [petals, green]) {
          const a = part.pts.geometry.attributes.aCloud;
          for (let i = 0; i < part.n; i++) { const p = part.pts.worldToLocal(sample()); a.setXYZ(i, p.x, p.y, p.z); }
          a.needsUpdate = true;
        }
        root.visible = true;
        await BD.tween(2.9, k => {
          U.uForm.value = k; U.uHeat.value = smooth(.45, 1, k);
          U.uGrow.value = smooth(.55, 1, k) * .75; glowSet(smooth(.3, 1, k) * .95, smooth(.4, 1, k) * .42);
        }, BD.ease.line);
        BD.sound.play('bloom');
        falling = true; timer = 1.5;
        await BD.tween(3, k => {
          const e = BD.ease.inOut(k);
          U.uOpen.value = e; U.uGrow.value = lerp(.75, 1, smooth(0, .5, k)); U.uMesh.value = smooth(.04, .62, k);
          U.uHeat.value = 1 - smooth(.15, .85, k);
          glowSet(lerp(.95, .30, smooth(.2, 1, k)), .42 * (1 - smooth(.1, .75, k))); SU.uA.value = k;
        }, BD.ease.line);
      },
      hit(x, y) {
        const c = BD.toScreen(new T.Vector3(0, .1, .3)), e = BD.toScreen(new T.Vector3(1.5, .1, .3));
        return Math.hypot(x - c.x, y - c.y) < Math.abs(e.x - c.x) + 14;
      },
      shake() { for (let i = 0; i < 9; i++) drop(true); BD.sound.play('petal'); },
      async leave() {
        falling = false;
        await BD.tween(1.5, k => {
          U.uScatter.value = k; U.uMesh.value = 1 - smooth(0, .55, k);
          SU.uA.value = 1 - k; glowSet(.30 * (1 - k), 0);
        }, BD.ease.line);
        root.visible = false;
      }
    };
  };
})();
