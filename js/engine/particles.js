/* Everything made of light points: the night sky, drifting gold, the swarm that
   carries one scene into the next, and sparks that follow a finger. */
(function () {
  'use strict';
  const BD = window.BD, T = window.THREE;
  const { rng, lerp } = BD.math;
  const POINTER = { uPtr: BD.U.ptr, uPush: BD.U.push, uAsp: BD.U.asp };
  const DOT = 'float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard;';
  const layer = (geo, uniforms, vertexShader, fragmentShader, order) => {
    const p = new T.Points(geo, new T.ShaderMaterial({ uniforms: Object.assign({ uTime: BD.U.time, uPx: BD.U.px }, uniforms), vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    p.frustumCulled = false; p.renderOrder = order; BD.scene.add(p);
    return p;
  };
  BD.pointLayer = layer;
  BD.POINTER = POINTER;

  BD.makeSky = () => {
    const lite = BD.env.lite, R = rng(11);
    // Far stars: white, gold and a little violet, each with its own twinkle.
    const n = lite ? 240 : 420, p = new Float32Array(n * 3), s = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      p.set([(R() - .5) * 44, (R() - .5) * 34, -20 - R() * 6], i * 3);
      s.set([R(), .03 + R() * R() * R() * .15, R()], i * 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aS', new T.BufferAttribute(s, 3));
    layer(g, {}, `attribute vec3 aS; uniform float uTime,uPx; varying vec3 vC;
      void main(){ vec3 p=position; float a=uTime*.006; p.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xy;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(aS.y*uPx/-mv.z,1.3,9.);
        float tw=.35+.65*pow(.5+.5*sin(uTime*(.5+aS.x*1.7)+aS.z*60.),2.);
        vec3 c=aS.z<.55?vec3(1.,.95,.88):aS.z<.82?vec3(1.,.80,.46):vec3(.80,.68,1.); vC=c*tw*.85; }`,
    `varying vec3 vC; void main(){ ${DOT} gl_FragColor=vec4(vC*pow(1.-d,1.5),1.); }`, -90);

    // Near motes of gold that drift upward and part around a touch.
    const m = lite ? 150 : 260, q = new Float32Array(m * 3), t = new Float32Array(m * 2);
    for (let i = 0; i < m; i++) { q.set([(R() - .5) * 15, (R() - .5) * 13, -6 + R() * 8], i * 3); t.set([R(), .014 + R() * R() * .04], i * 2); }
    const h = new T.BufferGeometry();
    h.setAttribute('position', new T.BufferAttribute(q, 3)); h.setAttribute('aS', new T.BufferAttribute(t, 2));
    layer(h, POINTER, `attribute vec2 aS; uniform float uTime,uPx; varying float vA; varying float vK; ${BD.glsl.push}
      void main(){ vec3 p=position; p.y=mod(p.y+6.5+uTime*(.05+aS.x*.12),13.)-6.5; p.x+=sin(uTime*.3+aS.x*40.)*.25;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=nudge(projectionMatrix*mv); gl_PointSize=max(1.5,aS.y*uPx/-mv.z);
        vA=(.25+.75*pow(.5+.5*sin(uTime*(.6+aS.x*2.)+aS.x*60.),3.))*smoothstep(6.5,4.5,abs(p.y)); vK=aS.x; }`,
    `varying float vA; varying float vK; void main(){ ${DOT}
        vec3 c=vK<.66?vec3(1.,.78,.40):vK<.84?vec3(1.,.60,.80):vec3(.74,.58,1.); gl_FragColor=vec4(c*vA*(1.-d)*.9,1.); }`, -50);

    // Large soft party lights, faded in for the cake.
    const bn = lite ? 20 : 32, bp = new Float32Array(bn * 3), bs = new Float32Array(bn * 2), amount = { value: 0 };
    for (let i = 0; i < bn; i++) { bp.set([(R() - .5) * 17, (R() - .4) * 11, -7 - R() * 4], i * 3); bs.set([R(), .25 + R() * .7], i * 2); }
    const bg = new T.BufferGeometry();
    bg.setAttribute('position', new T.BufferAttribute(bp, 3)); bg.setAttribute('aS', new T.BufferAttribute(bs, 2));
    const bokeh = layer(bg, { uK: amount }, `attribute vec2 aS; uniform float uTime,uPx,uK; varying float vA; varying float vK;
      void main(){ vec3 p=position; p.x+=sin(uTime*.12+aS.x*30.)*.5; p.y+=cos(uTime*.1+aS.x*20.)*.3;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min(220.,aS.y*uPx/-mv.z);
        vA=uK*(.35+.65*(.5+.5*sin(uTime*.7+aS.x*50.))); vK=aS.x; }`,
    `varying float vA; varying float vK; void main(){ ${DOT}
        float a=smoothstep(1.,.82,d)*(.55+.45*smoothstep(.4,.95,d));
        vec3 c=vK<.38?vec3(1.,.74,.36):vK<.7?vec3(1.,.46,.70):vec3(.66,.44,1.); gl_FragColor=vec4(c*a*vA*.17,1.); }`, -60);
    bokeh.visible = false;
    BD.bokeh = (to, dur) => {
      const from = amount.value, set = k => { amount.value = lerp(from, to, k); bokeh.visible = amount.value > .002; };
      if (!dur) { set(1); return Promise.resolve(); }
      return BD.tween(dur, set);
    };
  };

  /* The swarm: a few thousand points that hold one shape, then fly into another. */
  BD.makeSwarm = () => {
    const N = BD.env.lite ? 4200 : 6800, R = rng(23);
    const A = new Float32Array(N * 3), B = new Float32Array(N * 3), CA = new Float32Array(N * 3), CB = new Float32Array(N * 3), S = new Float32Array(N * 4);
    for (let i = 0; i < N * 4; i++) S[i] = R();
    const g = new T.BufferGeometry();
    const attr = (name, arr, n) => { const a = new T.BufferAttribute(arr, n); g.setAttribute(name, a); return a; };
    const pos = attr('position', B, 3), from = attr('aFrom', A, 3), ca = attr('aCA', CA, 3), cb = attr('aCB', CB, 3); attr('aR', S, 4);
    const U = Object.assign({ uT: { value: 0 }, uA: { value: 0 }, uSize: { value: 1 }, uWild: { value: 1 }, uTurn: { value: 0 } }, POINTER);
    const pts = layer(g, U, `attribute vec3 aFrom,aCA,aCB; attribute vec4 aR; uniform float uTime,uPx,uT,uSize,uWild,uTurn; varying vec3 vC; ${BD.glsl.push}
      void main(){ float k=clamp(uT*1.55-aR.x*.3-aR.z*.25,0.,1.); k=k*k*(3.-2.*k); float arc=sin(k*3.14159);
        vec3 a=aFrom; a+=vec3(sin(uTime*.9+aR.x*40.),cos(uTime*.8+aR.y*40.),sin(uTime*.7+aR.z*40.))*.012;
        // A few points stray from the shape, so it glitters at its edges.
        float stray=step(.90,aR.w)*(1.-k); a+=vec3(sin(aR.x*90.+uTime*.25),cos(aR.y*80.+uTime*.2),sin(aR.z*70.))*stray*(.12+aR.z*.42);
        float r=uTurn*(1.-k); a.xz=mat2(cos(r),-sin(r),sin(r),cos(r))*a.xz;
        vec3 burst=vec3(cos(aR.y*40.),sin(aR.w*40.),sin(aR.z*40.))*(.35+aR.z*1.1);
        vec3 p=mix(a,position,k)+burst*arc*uWild;
        float w=arc*1.1*uWild; p.xz=mat2(cos(w),-sin(w),sin(w),cos(w))*p.xz;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=nudge(projectionMatrix*mv);
        float tw=.5+.5*sin(uTime*(1.2+aR.w*3.)+aR.z*50.);
        gl_PointSize=clamp(.028*uSize*(.55+.65*aR.y+step(.97,aR.x)*1.6)*(.7+.5*tw)*uPx/-mv.z,1.5,20.);
        vC=mix(aCA,aCB,k)*(.35+.75*tw); }`,
    `varying vec3 vC; uniform float uA; void main(){ ${DOT} gl_FragColor=vec4(vC*smoothstep(1.,.15,d)*uA,1.); }`, 20);
    pts.visible = false;
    const GOLD = [[1, .72, .32], [1, .88, .60], [1, .62, .80], [.74, .56, 1]];
    const tint = (arr, i, mix) => { const r = R(), c = GOLD[r < mix[0] ? 0 : r < mix[1] ? 1 : r < mix[2] ? 2 : 3]; arr[i * 3] = c[0]; arr[i * 3 + 1] = c[1]; arr[i * 3 + 2] = c[2]; };
    const fill = (arr, fn) => { for (let i = 0; i < N; i++) { const p = fn(i); arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z; } };
    return {
      U, pts,
      // shape functions return a Vector3; mix is the running share of each colour
      load(a, b, mixA, mixB) {
        fill(A, a); fill(B, b);
        for (let i = 0; i < N; i++) { tint(CA, i, mixA || [.5, .8, .93]); tint(CB, i, mixB || mixA || [.5, .8, .93]); }
        pos.needsUpdate = from.needsUpdate = ca.needsUpdate = cb.needsUpdate = true;
        U.uT.value = 0;
      },
      show(a) { U.uA.value = a; pts.visible = a > .002; },
      hide() { this.show(0); }
    };
  };

  /* Sparks left behind by a finger or the mouse. */
  BD.makeTrail = () => {
    const N = 140, p = new Float32Array(N * 3), v = new Float32Array(N * 3), b = new Float32Array(N * 3).fill(-99);
    const g = new T.BufferGeometry();
    const ap = new T.BufferAttribute(p, 3), av = new T.BufferAttribute(v, 3), ab = new T.BufferAttribute(b, 3);
    g.setAttribute('position', ap); g.setAttribute('aV', av); g.setAttribute('aB', ab);
    const pts = layer(g, {}, `attribute vec3 aV,aB; uniform float uTime,uPx; varying vec3 vC;
      void main(){ float t=uTime-aB.x, k=t/aB.y; vec3 p=position+aV*(1.-exp(-2.5*max(t,0.)))/2.5; p.y-=.28*t*t;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float on=step(0.,t)*step(k,1.);
        gl_PointSize=clamp(.075*(1.-.6*k)*uPx/-mv.z,1.5,22.); vec3 c=aB.z<.5?vec3(1.,.80,.42):aB.z<.78?vec3(1.,.58,.80):vec3(.76,.60,1.);
        vC=c*pow(max(0.,1.-k),1.4)*(.6+.4*sin(uTime*22.+aB.z*50.)); if(on<.5) gl_Position=vec4(2.,2.,2.,1.); }`,
    `varying vec3 vC; void main(){ ${DOT} float s=pow(1.-d,2.); gl_FragColor=vec4(vC*s*1.5,1.); }`, 30);
    pts.material.depthTest = false;
    let i = 0, last = 0;
    const one = (at, speed) => {
      i = (i + 1) % N; const a = Math.random() * 6.283, s = speed * (.3 + Math.random());
      ap.setXYZ(i, at.x, at.y, at.z); av.setXYZ(i, Math.cos(a) * s, Math.sin(a) * s + .15, (Math.random() - .5) * s);
      ab.setXYZ(i, BD.U.time.value, .5 + Math.random() * .8, Math.random());
      ap.needsUpdate = av.needsUpdate = ab.needsUpdate = true;
    };
    return {
      burst(at, n, speed) { for (let k = 0; k < n; k++) one(at, speed); },
      follow(x, y, depth, press) {
        const now = BD.U.time.value;
        if (!press && now - last < .03) return;
        last = now;
        const at = BD.toWorld(x, y, depth);
        for (let k = 0; k < (press ? 12 : 2); k++) one(at, press ? 1.5 : .4);
      }
    };
  };
})();
