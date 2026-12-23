/* Petals, leaves and paper: curved surfaces built from formulas, and the soft
   light that makes them look alive. Used by the bouquet and by the cake. */
(function () {
  'use strict';
  const BD = window.BD, T = window.THREE;
  const { clamp, smooth, lerp, rng } = BD.math;

  //              n   radius height lean  curl  half-width wave
  const FULL = [
    [2, .085, .72, .02, .08, 2.5, .00], [3, .165, .75, .06, .26, 1.75, .01], [3, .265, .77, .13, .52, 1.42, .015],
    [4, .365, .79, .26, .85, 1.14, .02], [5, .465, .82, .46, 1.15, .96, .03], [5, .555, .86, .60, 1.35, .90, .040], [6, .600, .88, .80, 1.42, .82, .050]
  ];
  const HALF = [
    [2, .085, .74, .01, .04, 2.5, .00], [3, .165, .78, .03, .14, 1.75, .01], [3, .265, .81, .08, .30, 1.42, .015],
    [4, .365, .83, .17, .60, 1.16, .02], [5, .465, .84, .32, .95, 1.0, .03], [5, .555, .84, .56, 1.30, .92, .045]
  ];
  const SMALL = [[2, .10, .70, .03, .10, 2.4, 0], [3, .24, .74, .16, .50, 1.5, .01], [4, .40, .78, .44, 1.0, 1.1, .03], [5, .54, .82, .86, 1.35, .86, .05]];

  // One point of a petal. "open" runs from 0 (bud) to 1 (bloom).
  function petal(L, phi, seed, u, v, open) {
    const [, r0, h, lean, curl, w, wave] = L, au = Math.abs(u);
    const s = clamp(v * (1 - .26 * Math.pow(au, 2.6)) + .045 * Math.exp(-u * u * 14) * v * v, 0, 1.05);
    const le = lerp(.02, lean, open), cu = lerp(-.25, curl, open);
    let out = 0, up = 0;
    const n = 9, ds = s / n;
    for (let i = 0; i < n; i++) {
      const q = (i + .5) * ds, a = le * (.25 + .85 * q) + cu * Math.pow(smooth(.58, 1.04, q), 1.25);
      out += Math.sin(a) * ds; up += Math.cos(a) * ds;
    }
    let r = r0 * lerp(.62, 1, open) * (.28 + .72 * smooth(0, .42, s)) * (1 + .085 * u) + h * out, y = h * up * lerp(.92, 1, open);
    const wv = wave * open * s * s * s;
    r += wv * Math.sin(u * 5.2 + seed); y += wv * Math.cos(u * 4.1 + seed * 2.3);
    const th = phi + u * w * lerp(.58, 1, smooth(0, .5, s)) * lerp(1, .9, smooth(.75, 1, s));
    return [r * Math.cos(th), y, r * Math.sin(th)];
  }

  // Adds the surface fn(u, v, open) to a store; u runs -1..1, v runs 0..1.
  const store = () => ({ p: [], b: [], n: [], k: [], t: [], ix: [] });
  function surface(S, fn, nu, nv, tone, tint) {
    const base = S.p.length / 3, A = new T.Vector3(), B = new T.Vector3(), e = .02;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu * 2 - 1, v = j / nv;
      const a = fn(clamp(u - e, -1, 1), v, 1), b = fn(clamp(u + e, -1, 1), v, 1), c = fn(u, clamp(v - e, 0, 1), 1), d = fn(u, clamp(v + e, 0, 1), 1);
      A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(B.set(d[0] - c[0], d[1] - c[1], d[2] - c[2]));
      if (A.lengthSq() < 1e-14) A.set(0, 1, 0);
      A.normalize();
      S.p.push(...fn(u, v, 1)); S.b.push(...fn(u, v, 0)); S.n.push(A.x, A.y, A.z); S.k.push(v, Math.abs(u), tone); S.t.push(...(tint || [1, 1, 1]));
      if (i < nu && j < nv) { const q = base + j * (nu + 1) + i; S.ix.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); }
    }
  }
  function geometry(S, scale) {
    const g = new T.BufferGeometry(), k = scale || 1, f = (a, m) => new T.BufferAttribute(new Float32Array(m ? a.map(x => x * m) : a), 3);
    g.setAttribute('position', f(S.p, k)); g.setAttribute('aBud', f(S.b, k)); g.setAttribute('normal', f(S.n)); g.setAttribute('aK', f(S.k)); g.setAttribute('aTint', f(S.t));
    g.setIndex(S.ix);
    return g;
  }
  // Each kind of rose is one geometry, about one unit in radius.
  function rose(kind, nu, nv, seed) {
    const layers = kind === 'full' ? FULL : kind === 'half' ? HALF : SMALL, S = store(), R = rng(seed);
    let phi = R() * 6;
    layers.forEach((L, li) => {
      for (let i = 0; i < L[0]; i++) {
        const a = phi + i / L[0] * Math.PI * 2 + (R() - .5) * .18, sd = R() * 6;
        surface(S, (u, v, o) => petal(L, a, sd, u, v, o), nu, nv, li / (layers.length - 1));
      }
      phi += 2.399;
    });
    return geometry(S, kind === 'full' ? .80 : kind === 'half' ? .92 : .84);
  }
  function leaf(nu, nv) {
    const S = store();
    surface(S, (u, v) => {
      const w = .25 * Math.pow(Math.sin(Math.PI * Math.pow(v, .80)), .9) * (1 - .25 * v) + .012 * (1 - v);
      return [u * w, v - .02 * Math.sin(v * 3), .20 * Math.sin(v * 2.4) * v + Math.abs(u) * w * .42 + .02 * Math.sin(v * 11 + u * 2) * v];
    }, nu, nv, 0);
    return geometry(S, 1);
  }

  const LIGHT = 'const vec3 KEY=vec3(-.44,.66,.61); const vec3 RIM=vec3(.78,.22,-.52);';
  // Soft petals and leaves. Each copy has two colours, how open it is, and a glow.
  // wrapped: hide any leaf tip that would come through the bouquet paper.
  function petalMaterial(isLeaf, wrapped) {
    return new T.ShaderMaterial({
      side: T.DoubleSide, defines: Object.assign({}, isLeaf ? { LEAF: 1 } : {}, wrapped ? { WRAPPED: 1 } : {}),
      vertexShader: `attribute vec3 aBud,aK,aA,aB; attribute vec2 aFx; varying vec3 vN,vV,vK,vA,vB; varying float vH,vG; varying vec3 vP;
        void main(){ vec3 q=mix(aBud,position,clamp(aFx.x,0.,1.)); vec4 w=instanceMatrix*vec4(q,1.); vP=w.xyz; vec4 mv=modelViewMatrix*w;
          vN=normalize(normalMatrix*(mat3(instanceMatrix)*normal)); vV=normalize(-mv.xyz); vK=aK; vA=aA; vB=aB; vH=q.y; vG=aFx.y; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vN,vV,vK,vA,vB; varying float vH,vG; varying vec3 vP; ${LIGHT}
        void main(){
          #ifdef WRAPPED
            float up=(vP.y+2.05)/2.06; if(up<.90 && length(vP.xz)>.29+1.33*pow(max(up,.001),.74)) discard;
          #endif
          vec3 n=normalize(vN), v=normalize(vV); if(dot(n,v)<0.) n=-n; vec3 l=normalize(KEY);
          float nl=dot(n,l), wrap=nl*.5+.5, fres=pow(1.-max(dot(n,v),0.),2.4);
          #ifdef LEAF
            float rib=smoothstep(.07,.0,vK.y), side=smoothstep(.55,1.,sin(vK.x*34.-vK.y*7.)*.5+.5)*.16;
            vec3 base=mix(vB,vA,.35+.5*vK.x); base=mix(base,vA*1.25,rib*.55+side);
            vec3 c=base*(.26+.92*wrap*wrap)*mix(.42,1.,smoothstep(0.,.55,vK.x));
            c+=vec3(.75,.85,.78)*pow(max(dot(reflect(-l,n),v),0.),18.)*.22+vA*fres*.22;
          #else
            float t=smoothstep(.08,.96,vK.x);
            vec3 base=mix(vB,vA,t*t*(1.-.46*(1.-vK.z)));
            base*=1.-.05*sin(vK.y*46.)*(1.-vK.x);
            float ao=mix(.36,1.,smoothstep(.10,.85,vK.x))*mix(.60,1.,smoothstep(.05,.50,vH));
            float pale=smoothstep(.82,.95,min(vA.r,min(vA.g,vA.b))); ao=mix(ao,1.,pale*.55);
            // Shade falls toward the flower's own deep colour, never toward grey.
            float lit=(.42+.74*wrap*wrap)*ao;
            vec3 c=mix(vB*vec3(.46,.36,.52),base,smoothstep(0.,1.,lit))+base*max(lit-1.,0.);
            c+=vA*max(-dot(n,l),0.)*.16*ao;
            c+=mix(vA,vec3(1.),.25)*fres*.24*ao*mix(.45,1.,vK.z);
            c+=mix(vA,vec3(1.),.35)*smoothstep(.88,1.,vK.x)*(.02+.12*max(nl,0.))*mix(.3,1.,vK.z);
            c+=vA*vec3(.72,.55,1.)*max(dot(n,normalize(RIM)),0.)*.26*ao;
          #endif
          c+=(vA*.55+vec3(1.,.72,.42)*.45)*vG*(.30+.55*fres+.25*vK.x);
          gl_FragColor=vec4(c,1.); }`
    });
  }
  // list: { m: Matrix4, a: colour, b: deep colour }
  function planting(geo, list, isLeaf, wrapped) {
    const g = geo.clone(), n = list.length, mesh = new T.InstancedMesh(g, petalMaterial(isLeaf, wrapped), n);
    const A = new Float32Array(n * 3), B = new Float32Array(n * 3), F = new Float32Array(n * 2);
    list.forEach((f, i) => { A.set(f.a, i * 3); B.set(f.b, i * 3); F[i * 2] = 1; mesh.setMatrixAt(i, f.m); });
    g.setAttribute('aA', new T.InstancedBufferAttribute(A, 3)); g.setAttribute('aB', new T.InstancedBufferAttribute(B, 3));
    mesh.fx = new T.InstancedBufferAttribute(F, 2); g.setAttribute('aFx', mesh.fx);
    mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.fx.setUsage(T.DynamicDrawUsage);
    return mesh;
  }
  // Pearly wrapping paper that unrolls upward, with a fine gold edge.
  function paperMaterial(grow) {
    return new T.ShaderMaterial({
      side: T.DoubleSide, uniforms: { uGrow: grow }, defines: { INNER: '0.' },
      vertexShader: `attribute vec3 aK,aTint; varying vec3 vN,vV,vK,vT;
        void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); vK=aK; vT=aTint; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vN,vV,vK,vT; uniform float uGrow; ${LIGHT}
        void main(){ if(vK.x>uGrow) discard; vec3 n=normalize(vN), v=normalize(vV); if(dot(n,v)<0.) n=-n; vec3 l=normalize(KEY);
          float wrap=dot(n,l)*.5+.5, fres=pow(1.-max(dot(n,v),0.),2.), spec=pow(max(dot(reflect(-l,n),v),0.),14.);
          // Seen from the inside, paper is shaded by the flowers; outside it glows softly.
          float inner=vK.z>.5?0.:(gl_FrontFacing?INNER:1.-INNER);
          float lit=smoothstep(.05,.95,wrap);
          vec3 c=mix(vT*vec3(.66,.54,.82),vT*1.07,lit)*mix(1.,mix(.50,.92,smoothstep(.45,1.,vK.x)),inner);
          c+=mix(vT,vec3(1.,.9,1.),.6)*(fres*.14+spec*.24)+vT*vec3(.7,.5,1.)*max(dot(n,normalize(RIM)),0.)*.16;
          float edge=max(smoothstep(.972,.982,vK.x),smoothstep(.978,.988,vK.y)*step(vK.z,.5));
          c=mix(c,vec3(.98,.76,.36)*(.42+.75*wrap+spec*1.3),edge);
          c+=vec3(.8,.52,.22)*smoothstep(uGrow-.06,uGrow,vK.x)*step(uGrow,.995);
          gl_FragColor=vec4(c,1.); }`
    });
  }
  const C = {
    blush: [[1, .87, .88], [.95, .58, .66]], pink: [[1, .74, .84], [.90, .36, .56]], candy: [[.99, .58, .76], [.76, .18, .44]],
    lilac: [[.88, .78, .99], [.56, .36, .82]], violet: [[.72, .50, .94], [.38, .15, .64]], plum: [[.56, .30, .80], [.24, .06, .44]],
    white: [[1, .985, .965], [.99, .88, .86]], green: [[.40, .58, .31], [.09, .23, .11]], sage: [[.60, .71, .60], [.22, .36, .28]]
  };
  BD.flora = { store, surface, geometry, rose, leaf, planting, paperMaterial, C };
})();
