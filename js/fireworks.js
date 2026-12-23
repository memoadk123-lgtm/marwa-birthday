/* Fireworks and confetti in gold and pink. All motion is worked out on the
   graphics chip from a start time, so phones only pay for drawing. */
(function () {
  'use strict';
  const BD = window.BD, T = window.THREE;
  const PAL = [
    [[1, .74, .28], [1, .93, .68]],   // gold
    [[1, .36, .60], [1, .76, .86]],   // pink
    [[1, .56, .42], [1, .85, .55]],   // rose gold
    [[1, .92, .80], [1, .62, .78]]    // champagne and blush
  ];

  BD.makeFireworks = () => {
    const root = new T.Group();
    BD.scene.add(root);
    const lite = BD.env.lite, STARS = lite ? 100 : 140, LAG = 4, SLOTS = lite ? 9 : 14, n = STARS * LAG;
    const rand = (a, b) => a + Math.random() * (b - a);

    const vs = `attribute vec3 aV,aC; attribute vec3 aK; uniform float uTime,uPx,uBorn,uFall,uLife; uniform vec3 uO; varying vec3 vC;
      void main(){ float t=uTime-uBorn-aK.x*.045; float L=uLife*aK.y; float k=t/L;
        vec3 p=uO+aV*(1.-exp(-2.3*max(t,0.)))/2.3; p.y-=uFall*max(t,0.)*max(t,0.)*.5;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
        float on=step(0.,t)*step(k,1.); float fade=pow(max(0.,1.-k),1.3)*(1.-aK.x*.21);
        float tw=mix(1.,.35+.65*step(.45,fract(uTime*9.+aK.z*17.)),smoothstep(.45,.8,k));
        vC=mix(vec3(1.,.97,.9),aC,smoothstep(0.,.16,k))*fade*tw*on*1.8*mix(.28,1.,smoothstep(0.,.13,k));
        gl_PointSize=clamp((.135-.022*aK.x)*(.55+.45*fade)*uPx/-mv.z,1.8,34.); if(on<.5) gl_Position=vec4(2.,2.,2.,1.); }`;
    const fs = 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; float g=pow(1.-d,1.7); gl_FragColor=vec4(vC*g+vec3(g*g*g)*dot(vC,vec3(.25)),1.); }';

    const slots = Array.from({ length: SLOTS }, () => {
      const g = new T.BufferGeometry();
      for (const [name, size] of [['position', 3], ['aV', 3], ['aC', 3], ['aK', 3]]) g.setAttribute(name, new T.BufferAttribute(new Float32Array(n * size), size));
      const U = { uTime: BD.U.time, uPx: BD.U.px, uBorn: { value: -99 }, uFall: { value: 1 }, uLife: { value: 2 }, uO: { value: new T.Vector3() } };
      const p = new T.Points(g, new T.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
      p.frustumCulled = false; p.visible = false; p.renderOrder = -8; root.add(p);
      return { p, U, end: 0 };
    });
    let cursor = 0;
    function burst(at, size, kind, pal) {
      const s = slots[cursor = (cursor + 1) % SLOTS], g = s.p.geometry.attributes, now = BD.U.time.value;
      const willow = kind === 'willow', disc = kind === 'ring';
      const tx = rand(-1, 1), tz = rand(-1, 1), q = new T.Quaternion().setFromEuler(new T.Euler(tx, 0, tz)), v = new T.Vector3();
      for (let i = 0; i < STARS; i++) {
        const inner = disc ? i < STARS * .3 : kind === 'double' && i < STARS * .4;
        if (disc && !inner) { const a = i / (STARS * .7) * Math.PI * 2; v.set(Math.cos(a), 0, Math.sin(a)).applyQuaternion(q).multiplyScalar(rand(.96, 1.04)); }
        else { const y = 1 - 2 * (i + .5) / STARS, r = Math.sqrt(1 - y * y), a = i * 2.39996; v.set(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(rand(.82, 1.05)); }
        v.multiplyScalar(size * 2.3 * (inner ? .48 : 1));
        const c = inner ? pal[1] : pal[Math.random() < .82 ? 0 : 1], life = rand(.72, 1), seed = Math.random();
        for (let j = 0; j < LAG; j++) {
          const k = i * LAG + j;
          g.aV.setXYZ(k, v.x, v.y, v.z); g.aC.setXYZ(k, c[0], c[1], c[2]); g.aK.setXYZ(k, willow ? j * 2.4 : j, life, seed);
        }
      }
      g.aV.needsUpdate = g.aC.needsUpdate = g.aK.needsUpdate = true;
      s.U.uO.value.copy(at); s.U.uBorn.value = now; s.U.uFall.value = willow ? .95 : .55; s.U.uLife.value = willow ? 3.1 : 2.1;
      s.end = now + s.U.uLife.value + .6; s.p.visible = true;
      flash.position.copy(at); flash.material.uniforms.uC.value.set(...pal[0]); flashA = BD.env.reduced ? .12 : .5; flash.scale.setScalar(size * 3.4);
      BD.sound.play('burst');
    }
    const flash = BD.glow(1, .7, .4, 4); flash.renderOrder = -9; root.add(flash);
    let flashA = 0;

    // Rising sparks before each burst.
    const RN = 6, RT = 16, rp = new Float32Array(RN * RT * 3), rk = new Float32Array(RN * RT);
    for (let i = 0; i < RN * RT; i++) rk[i] = (i % RT) / RT;
    const rg = new T.BufferGeometry();
    rg.setAttribute('position', new T.BufferAttribute(rp, 3).setUsage(T.DynamicDrawUsage)); rg.setAttribute('aK', new T.BufferAttribute(rk, 1));
    const tails = new T.Points(rg, new T.ShaderMaterial({
      uniforms: { uPx: BD.U.px }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'attribute float aK; uniform float uPx; varying float vA; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; vA=pow(1.-aK,1.8); gl_PointSize=clamp(.075*(1.-.6*aK)*uPx/-mv.z,1.4,18.); }',
      fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; gl_FragColor=vec4(vec3(1.,.82,.5)*pow(1.-d,1.5)*vA,1.); }'
    }));
    tails.frustumCulled = false; tails.renderOrder = -8; root.add(tails);
    const rockets = Array.from({ length: RN }, () => ({ on: false }));
    rp.fill(-999);

    function launch(to) {
      const r = rockets.find(q => !q.on);
      const at = to || randomSpot();
      const kinds = ['ball', 'ring', 'double', 'willow', 'ball'];
      const kind = kinds[(Math.random() * kinds.length) | 0], pal = PAL[(Math.random() * PAL.length) | 0], size = rand(1.35, 2.15) * scale();
      if (!r) { burst(at, size, kind, pal); return; }
      Object.assign(r, { on: true, t: 0, dur: rand(.62, .9), to: at, from: new T.Vector3(at.x * .55 + rand(-.6, .6), at.y - 6.5, at.z), size, kind, pal, bow: rand(-.4, .4) });
      BD.sound.play('launch');
    }
    // Narrow screens get smaller shells, so a whole burst stays in view.
    const scale = () => clampScale(BD.camera.aspect);
    const clampScale = a => Math.min(1.35, Math.max(.8, .62 + a * .45));
    function randomSpot() {
      const x = rand(.10, .90) * BD.view.w, y = rand(.12, .52) * BD.view.h;
      return BD.toWorld(x, y, rand(-5.5, -3));
    }

    /* ---------- confetti ---------- */
    const CN = lite ? 190 : 320, base = new T.PlaneGeometry(1, 1), cg = new T.InstancedBufferGeometry();
    cg.index = base.index; cg.setAttribute('position', base.attributes.position); cg.instanceCount = CN;
    const cv = new Float32Array(CN * 4), cc = new Float32Array(CN * 3), cr = new Float32Array(CN * 4);
    const cols = [[.95, .74, .32], [1, .90, .62], [.97, .47, .66], [1, .74, .83], [.86, .24, .44], [1, .96, .90]];
    for (let i = 0; i < CN; i++) {
      const side = i % 2 ? 1 : -1;
      cv.set([side, rand(.25, 1.1), rand(.72, 1.12), rand(-.35, .6)], i * 4);
      cc.set(cols[(Math.random() * cols.length) | 0], i * 3); cr.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    cg.setAttribute('aV', new T.InstancedBufferAttribute(cv, 4)); cg.setAttribute('aC', new T.InstancedBufferAttribute(cc, 3)); cg.setAttribute('aR', new T.InstancedBufferAttribute(cr, 4));
    const CU = { uTime: BD.U.time, uBorn: { value: -99 }, uRain: { value: 0 }, uW: { value: 3 }, uHt: { value: 4 }, uY: { value: 0 } };
    const confetti = new T.Mesh(cg, new T.ShaderMaterial({
      uniforms: CU, side: T.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 aV,aR; attribute vec3 aC; uniform float uTime,uBorn,uRain,uW,uHt,uY; varying vec3 vC; varying float vA;
        mat3 rx(float a){ float s=sin(a),c=cos(a); return mat3(1.,0.,0.,0.,c,s,0.,-s,c); }
        mat3 rz(float a){ float s=sin(a),c=cos(a); return mat3(c,s,0.,-s,c,0.,0.,0.,1.); }
        void main(){
          float rain=step(.52,aR.w); float t=uTime-uBorn-aR.x*.22; vec3 o;
          if(rain<.5){ float d=(1.-exp(-1.7*max(t,0.)))/1.7;
            o=vec3(aV.x*uW-aV.x*aV.y*uW*2.6*d, uY-uHt+aV.z*uHt*4.4*d-1.05*max(t,0.)*(1.-exp(-1.2*max(t,0.))), 1.+aV.w*2.);
            o.x+=sin(uTime*2.+aR.y*20.)*.12*min(t,1.); vA=step(0.,t)*smoothstep(5.5,4.2,t); }
          else { float s=.55+.6*aR.y; float y=mod(aR.x*uHt*2.6-uTime*s,uHt*2.6)-uHt*1.3; o=vec3((aR.z*2.-1.)*uW*1.15+sin(uTime*(.7+aR.y)+aR.x*30.)*.25,uY+y,-1.8+aV.w*5.);
            vA=uRain*smoothstep(uHt*1.3,uHt*1.1,abs(y)); }
          float sp=3.+aR.y*6.; mat3 m=rz(aR.z*6.283+uTime*(aR.x-.5)*3.)*rx(uTime*sp+aR.x*20.);
          vec3 q=m*(position*vec3(.055+.05*aR.y,.10+.05*aR.z,1.)); vec3 nn=m*vec3(0.,0.,1.);
          vec4 mv=modelViewMatrix*vec4(o+q,1.); gl_Position=projectionMatrix*mv; if(vA<.01) gl_Position=vec4(2.,2.,2.,1.);
          vC=aC*(.55+.6*abs(nn.z)+.35*pow(abs(nn.y),8.)); }`,
      fragmentShader: 'varying vec3 vC; varying float vA; void main(){ gl_FragColor=vec4(vC,vA); }'
    }));
    confetti.frustumCulled = false; confetti.renderOrder = 18; confetti.visible = false; root.add(confetti);

    /* ---------- show ---------- */
    let auto = false, gap = 0, busy = 0;
    BD.onFrame((dt, t) => {
      flashA *= Math.exp(-6.5 * dt); flash.material.uniforms.uA.value = flashA; flash.visible = flashA > .004;
      for (const s of slots) if (s.p.visible && t > s.end) s.p.visible = false;
      let any = false;
      rockets.forEach((r, i) => {
        if (!r.on) return;
        any = true;
        r.t += dt / r.dur;
        const at = k => { const q = Math.min(1, Math.max(0, k)), e = 1 - Math.pow(1 - q, 1.8); return [r.from.x + (r.to.x - r.from.x) * e + Math.sin(e * Math.PI) * r.bow, r.from.y + (r.to.y - r.from.y) * e, r.to.z]; };
        const done = r.t >= 1;
        for (let j = 0; j < RT; j++) { const p = done ? [-999, -999, -999] : at(r.t - j * .022); rp.set(p, (i * RT + j) * 3); }
        rg.attributes.position.needsUpdate = true;
        if (done) { r.on = false; burst(r.to, r.size, r.kind, r.pal); }
      });
      tails.visible = any;
      if (confetti.visible) {
        const e = BD.toWorld(BD.view.w, BD.view.h / 2, 0), top = BD.toWorld(BD.view.w / 2, 0, 0), low = BD.toWorld(BD.view.w / 2, BD.view.h, 0);
        CU.uW.value = Math.min(6.5, Math.abs(e.x)); CU.uHt.value = Math.abs(top.y - low.y) / 2; CU.uY.value = (top.y + low.y) / 2;
      }
      if (auto) {
        busy -= dt; gap -= dt;
        if (gap <= 0) { launch(); gap = BD.env.reduced ? 3.5 : busy > 0 ? rand(.28, .7) : rand(1.5, 3); }
      }
    });
    function popper() { CU.uBorn.value = BD.U.time.value; confetti.visible = true; BD.sound.play('popper'); }

    return {
      launch, popper,
      start() { auto = true; busy = 9; gap = .1; popper(); BD.tween(2.5, k => { CU.uRain.value = k * (BD.env.reduced ? .5 : 1); }); },
      more() { busy = Math.max(busy, 4); popper(); for (let i = 0; i < 3; i++) BD.wait(i * .16).then(() => launch()); },
      stop(dur) {
        auto = false; const from = CU.uRain.value;
        return BD.tween(dur || .01, k => { CU.uRain.value = from * (1 - k); }).then(() => { confetti.visible = false; });
      },
      reset() { auto = false; CU.uRain.value = 0; CU.uBorn.value = -99; confetti.visible = false; flashA = 0; for (const s of slots) s.p.visible = false; for (const r of rockets) r.on = false; rp.fill(-999); rg.attributes.position.needsUpdate = true; },
      tapAt(x, y) { launch(BD.toWorld(x, y, -4)); },
      active: () => slots.filter(s => s.p.visible).length
    };
  };
})();
