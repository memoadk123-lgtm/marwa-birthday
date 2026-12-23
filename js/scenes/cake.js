/* The three-tier cake: violet, cream and pink, with gold details, sugar roses,
   a piped name, and the number 18 as lit candles at the front. */
(function () {
  'use strict';
  const BD = window.BD, T = window.THREE;
  const { clamp, smooth, lerp, rng } = BD.math;
  const R1 = 1.62, H1 = .88, R2 = 1.21, H2 = .74, R3 = .82, H3 = .62;
  const Y2 = H1, Y3 = H1 + H2, TOP = H1 + H2 + H3 + .03;

  // The candles 1 and 8: strokes of wax in a 0.6 by 1 box.
  const DIGITS = {
    1: { p: [[.12, .75], [.22, .85], [.325, .945], [.345, .955], [.35, .92], [.35, .5], [.35, .04]] },
    8: { closed: true, p: [[.30, .53], [.46, .65], [.47, .85], [.30, .96], [.13, .85], [.14, .65], [.30, .53], [.49, .40], [.53, .20], [.30, .04], [.07, .20], [.11, .40]] }
  };

  BD.makeCake = () => {
    const root = new T.Group();
    root.visible = false;
    BD.scene.add(root);
    const lite = BD.env.lite, reveal = { value: 0 }, R = rng(42);
    const std = (o, scale) => BD.dissolve(new T.MeshStandardMaterial(o), reveal, scale || 4);
    const add = (g, m, p) => { const x = new T.Mesh(g, m); (p || root).add(x); return x; };

    /* ---------- materials ---------- */
    const swipe = BD.canvasTexture(256, 256, (c, w, h) => {
      c.fillStyle = '#808080'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        c.strokeStyle = `rgba(${R() < .5 ? '255,255,255' : '0,0,0'},${.05 + R() * .10})`; c.lineWidth = 1 + R() * 5;
        const y = R() * h, x = R() * w; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 60 + R() * 140, y + (R() - .5) * 6); c.stroke();
      }
    }, false);
    swipe.wrapS = swipe.wrapT = T.RepeatWrapping; swipe.repeat.set(5, 2);
    const violet = std({ color: 0xa985dc, roughness: .6, bumpMap: swipe, bumpScale: .012, envMapIntensity: .55 });
    const ivory = std({ color: 0xffeed8, roughness: .6, bumpMap: swipe, bumpScale: .012, envMapIntensity: .5 });
    const pink = std({ color: 0xf389b4, roughness: .6, bumpMap: swipe, bumpScale: .012, envMapIntensity: .55 });
    const cream = std({ color: 0xfff1ea, roughness: .34, envMapIntensity: .75 });
    const glaze = std({ color: 0xf7a9c8, roughness: .26, envMapIntensity: .95 });
    const gold = std({ color: 0xe6ae45, metalness: 1, roughness: .24, envMapIntensity: 1.55 });
    const goldDrip = std({ color: 0xe9b24b, metalness: .96, roughness: .2, envMapIntensity: 1.6 });

    /* ---------- tiers, stand and icing ---------- */
    const seg = lite ? 56 : 80;
    const tier = (r, y0, h, m) => {
      const e = .09, pts = [[0, 0], [r - .02, 0], [r, .02], [r, h - e]];
      for (let i = 1; i <= 5; i++) { const a = i / 5 * Math.PI / 2; pts.push([r - e + Math.cos(a) * e, h - e + Math.sin(a) * e]); }
      pts.push([0, h]);
      const x = add(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg), m); x.position.y = y0; return x;
    };
    tier(R1, 0, H1, violet);
    tier(R2, Y2, H2, ivory);
    tier(R3, Y3, H3, pink);
    const stand = [[0, -.80], [.86, -.80], [.90, -.77], [.86, -.73], [.42, -.64], [.21, -.50], [.19, -.34], [.32, -.20], [.60, -.13], [1.84, -.09], [1.93, -.05], [1.96, 0], [1.92, .025], [1.86, .005], [0, .005]];
    add(new T.LatheGeometry(stand.map(p => new T.Vector2(p[0], p[1])), seg), gold);

    const drip = (r, y, th, short, drops, m) => {
      const n = lite ? 150 : 220, pos = [], ix = [];
      const row = 11;
      for (let i = 0; i <= n; i++) {
        const a = Math.PI + i / n * Math.PI * 2;
        let L = short;
        for (const d of drops) {
          let q = Math.abs(((a - d[0]) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
          L = Math.max(L, short + d[2] * (1 - smooth(.25, 1, q / d[1])));
        }
        const f = smooth(short, short + .22, L), b = th * (1 + .35 * f);
        const prof = [[0, .035], [r - .14, .035], [r - .04, .03], [r + th * .6, .006], [r + th, -L * .30], [r + th, -L * .55], [r + b, -L + Math.min(.075, L * .30)], [r + b * .94, -L + Math.min(.03, L * .14)], [r + b * .62, -L], [r + b * .2, -L - .004], [r - .012, -L - .002]];
        for (const p of prof) pos.push(Math.sin(a) * p[0], y + p[1], Math.cos(a) * p[0]);
        if (i < n) for (let j = 0; j < row - 1; j++) { const q = i * row + j; ix.push(q, q + 1, q + row, q + 1, q + row + 1, q + row); }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
      m.side = T.DoubleSide;
      return add(g, m);
    };
    const drops = (n, w, lo, hi, front) => Array.from({ length: n }, (_, i) => {
      const a = (i + (R() - .5) * .35) / n * Math.PI * 2, c = Math.cos(a);
      const cap = front && c > .72 && Math.abs(Math.sin(a)) < .62 ? .06 : 1;
      return [a, w * (.8 + R() * .5), Math.min(lerp(lo, hi, R()), cap + (cap < 1 ? R() * .05 : 0))];
    });
    drip(R1, Y2, .042, .09, drops(21, .12, .14, .34, true), cream);
    drip(R2, Y3, .038, .08, drops(17, .13, .08, .26, false), glaze);
    drip(R3, Y3 + H3, .036, .08, drops(12, .19, .10, .30, false), goldDrip);

    // Gold pearls: a string round each base, and swags across the cream tier.
    const pearls = [];
    const ringOf = (r, y, s, n) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pearls.push([Math.sin(a) * r, y, Math.cos(a) * r, s]); } };
    ringOf(R1 + .045, .060, .064, 80); ringOf(R2 + .035, Y2 + .075, .046, 86); ringOf(R3 + .03, Y3 + .068, .040, 68);
    for (let k = 0; k < 9; k++) for (let i = 0; i < 15; i++) {
      const t = i / 15, a = (k + t) / 9 * Math.PI * 2, y = Y3 - .31 - .20 * 4 * t * (1 - t);
      pearls.push([Math.sin(a) * (R2 + .014), y, Math.cos(a) * (R2 + .014), i ? .017 : .038]);
    }
    for (let i = 0; i < 40; i++) { const a = R() * 6.283, y = Y3 + .13 + R() * R() * .22; pearls.push([Math.sin(a) * (R3 + .003), y, Math.cos(a) * (R3 + .003), .010 + R() * .011]); }
    const M = new T.Matrix4();
    const inst = (g, m, list, fn) => { const x = new T.InstancedMesh(g, m, list.length); list.forEach((p, i) => x.setMatrixAt(i, fn(p, i))); x.frustumCulled = false; root.add(x); return x; };
    inst(new T.SphereGeometry(1, lite ? 10 : 14, lite ? 8 : 10), gold, pearls, p => new T.Matrix4().makeScale(p[3], p[3], p[3]).setPosition(p[0], p[1], p[2]));

    // Piped cream rosettes.
    const rosette = (() => {
      const nu = lite ? 30 : 42, nv = 9, pos = [], ix = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const v = j / nv, a = i / nu * Math.PI * 2, r = (1 - Math.pow(v, 1.7)) * (1 + .15 * Math.cos(6 * a - v * 9)) * (1 + .10 * Math.sin(v * 10)) + .01;
        pos.push(Math.cos(a) * r, v * 1.45, Math.sin(a) * r);
        if (i < nu && j < nv) { const q = j * (nu + 1) + i; ix.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2); }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
    })();
    const puffs = [];
    const ringPuffs = (n, r, y, s) => { for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI * 2; puffs.push([Math.sin(a) * r, y, Math.cos(a) * r, s]); } };
    ringPuffs(26, 1.435, Y2 + .03, .112); ringPuffs(20, 1.035, Y3 + .03, .092); ringPuffs(15, .69, TOP, .088);
    inst(rosette, cream, puffs, p => new T.Matrix4().makeRotationY(p[0] * 7).multiply(M.makeScale(p[3], p[3], p[3])).setPosition(p[0], p[1], p[2]));
    inst(new T.SphereGeometry(1, 10, 8), gold, puffs, p => new T.Matrix4().makeScale(.026, .026, .026).setPosition(p[0], p[1] + p[3] * 1.5, p[2]));

    /* ---------- the name, piped in gold ---------- */
    const TW = 1024, TH = 440;
    const nameTex = BD.canvasTexture(TW, TH, (c, w, h) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
      let size = 270; const f = () => { c.font = `${size}px Pacifico, 'Snell Roundhand', cursive`; };
      f(); while (c.measureText(BD.config.cakeName).width > w * .92 && size > 60) { size -= 8; f(); }
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = 9;
      c.fillText(BD.config.cakeName, w / 2, h * .5); c.strokeText(BD.config.cakeName, w / 2, h * .5);
    }, false);
    const nh = .69, layers = 7;
    for (let i = 0; i < layers; i++) {
      const r = R1 + .004 + i * .0075, a = nh * TW / TH / R1, topmost = i === layers - 1;
      const m = std({ color: topmost ? 0xffcf6b : 0xa8641a, metalness: topmost ? .55 : .8, roughness: .3, emissive: topmost ? 0x8a5210 : 0x2a1204, alphaMap: nameTex, alphaTest: .5, envMapIntensity: topmost ? 1.5 : 1 });
      const g = new T.CylinderGeometry(r, r, nh, 48, 1, true, -a / 2, a);
      add(g, m).position.y = .425;
    }

    /* ---------- candles ---------- */
    const wax = std({ map: BD.canvasTexture(64, 256, (c, w, h) => {
      c.fillStyle = '#fff6ec'; c.fillRect(0, 0, w, h); c.lineWidth = 15;
      for (let i = -3; i < 12; i++) { c.strokeStyle = i % 2 ? '#e8779f' : '#dba445'; c.beginPath(); c.moveTo(-8, i * 32); c.lineTo(w + 8, i * 32 + 74); c.stroke(); }
    }), roughness: .42, envMapIntensity: .8 }, 8);
    const wick = new T.MeshStandardMaterial({ color: 0x2a1712, roughness: 1 });
    const SPOTS = [[-.57, .06], [-.47, -.26], [-.17, -.50], [.17, -.50], [.47, -.26], [.57, .06]], CH = .60;
    const sticks = new T.Group(); root.add(sticks);
    const stickG = new T.CylinderGeometry(.036, .036, CH, 14), wickG = new T.CylinderGeometry(.008, .010, .075, 6);
    for (const [x, z] of SPOTS) {
      add(stickG, wax, sticks).position.set(x, TOP + CH / 2 - .01, z);
      add(wickG, wick, sticks).position.set(x, TOP + CH + .025, z);
    }

    // 18, standing at the front of the top tier.
    const digitMat = std({ color: 0xf0b850, metalness: 1, roughness: .2, envMapIntensity: 1.75 }, 8);
    const MAXF = SPOTS.length + 2;
    const flames = Array.from({ length: MAXF }, () => ({ p: new T.Vector3(), life: 0, bend: 0, ember: 0, ph: R() * 10 }));
    SPOTS.forEach(([x, z], i) => flames[i].p.set(x, TOP + CH + .055, z));
    ['1', '8'].forEach((d, i) => {
      const size = .92, z = .36, x0 = [-.50, .02][i], st = DIGITS[d], r = .082 * size;
      const v = st.p.map(q => new T.Vector3(x0 + q[0] * size * .92, TOP + .03 + q[1] * size, z));
      const curve = new T.CatmullRomCurve3(v, !!st.closed, 'centripetal');
      add(new T.TubeGeometry(curve, lite ? 64 : 96, r, 12, !!st.closed), digitMat);
      if (!st.closed) for (const e of [v[0], v[v.length - 1]]) add(new T.SphereGeometry(r, 12, 10), digitMat).position.copy(e);
      let best = v[0]; for (const q of curve.getPoints(80)) if (q.y > best.y) best = q;
      add(wickG, wick, sticks).position.set(best.x, best.y + r + .025, z);
      flames[SPOTS.length + i].p.set(best.x, best.y + r + .055, z);
    });

    /* ---------- sugar roses ---------- */
    const F = BD.flora, UP = new T.Vector3(0, 1, 0), blooms = [], foliage = [];
    const put = (deg, r, y, up, size, tone, list) => {
      const a = deg * Math.PI / 180, n = new T.Vector3(Math.sin(a) * (1 - up), up, Math.cos(a) * (1 - up)).normalize();
      (list || blooms).push({ at: new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r), n, size, turn: R() * 6.283, late: R(), a: F.C[tone][0], b: F.C[tone][1], m: new T.Matrix4() });
    };
    // One trail down the right-hand side, and a smaller answer low on the left.
    put(62, .80, Y3 + H3 - .02, .55, .20, 'pink'); put(84, .84, Y3 + H3 - .13, .30, .16, 'white'); put(50, .90, Y3 + .30, .15, .15, 'lilac');
    put(66, 1.05, Y3 + .10, .55, .25, 'violet'); put(46, 1.12, Y3 + .02, .45, .19, 'blush'); put(88, 1.12, Y3 + .02, .40, .20, 'candy');
    put(56, 1.26, Y2 + .42, .15, .17, 'white'); put(74, 1.27, Y2 + .36, .15, .18, 'plum');
    put(60, 1.42, Y2 + .13, .50, .27, 'blush'); put(42, 1.47, Y2 + .08, .50, .19, 'lilac'); put(80, 1.47, Y2 + .08, .45, .22, 'violet'); put(96, 1.48, Y2 + .06, .45, .16, 'pink');
    put(-58, 1.44, Y2 + .12, .50, .25, 'candy'); put(-76, 1.47, Y2 + .08, .45, .20, 'violet'); put(-42, 1.49, Y2 + .06, .50, .15, 'white');
    put(200, 1.44, Y2 + .12, .50, .24, 'pink'); put(216, 1.47, Y2 + .08, .45, .19, 'lilac'); put(184, 1.47, Y2 + .07, .45, .18, 'white');
    for (const [d, r, y] of [[34, 1.50, Y2 + .06], [106, 1.50, Y2 + .06], [38, 1.14, Y3 + .02], [100, 1.12, Y3 + .02], [-32, 1.52, Y2 + .05], [-90, 1.50, Y2 + .05], [48, .86, Y3 + H3 - .08], [100, .84, Y3 + H3 - .10], [230, 1.5, Y2 + .05], [172, 1.5, Y2 + .05]]) put(d, r, y, .12, .30, 'green', foliage);
    const beds = [F.planting(F.rose('half', lite ? 6 : 8, lite ? 5 : 7, 8), blooms), F.planting(F.leaf(4, 7), foliage, true)];
    beds.forEach(b => root.add(b));
    const MQ = new T.Quaternion(), MQ2 = new T.Quaternion(), MS = new T.Vector3(), MM = new T.Matrix4();
    const plantAll = k => [blooms, foliage].forEach((list, j) => {
      list.forEach((f, i) => {
        const t = BD.ease.out(clamp((k - f.late * .5) / .5, 0, 1));
        beds[j].setMatrixAt(i, MM.compose(f.at, MQ.setFromUnitVectors(UP, f.n).multiply(MQ2.setFromAxisAngle(UP, f.turn)), MS.setScalar(Math.max(1e-4, f.size * t))));
        beds[j].fx.setXY(i, .15 + .80 * t, 0);
      });
      beds[j].instanceMatrix.needsUpdate = beds[j].fx.needsUpdate = true;
    });

    /* ---------- flames ---------- */
    const quad = new T.PlaneGeometry(1, 1);
    const iPos = new T.InstancedBufferAttribute(new Float32Array(MAXF * 3), 3), iA = new T.InstancedBufferAttribute(new Float32Array(MAXF * 4), 4);
    iPos.setUsage(T.DynamicDrawUsage); iA.setUsage(T.DynamicDrawUsage);
    const billboard = (vs, fs, order) => {
      const g = new T.InstancedBufferGeometry();
      g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('iPos', iPos); g.setAttribute('iA', iA);
      g.instanceCount = MAXF;
      const m = new T.Mesh(g, new T.ShaderMaterial({
        uniforms: { uTime: BD.U.time }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: 'attribute vec3 iPos; attribute vec4 iA; uniform float uTime; varying vec2 vP; varying vec4 vI;\n' + vs,
        fragmentShader: 'uniform float uTime; varying vec2 vP; varying vec4 vI;\n' + fs
      }));
      m.frustumCulled = false; m.renderOrder = order; root.add(m); return m;
    };
    // vI: life, bend, phase, ember
    billboard(`void main(){ vI=iA; vP=vec2(position.x*2.,position.y+.5);
        vec4 mv=modelViewMatrix*vec4(iPos,1.); float h=.36*(.35+.65*iA.x)*(1.+.09*sin(uTime*7.+iA.z*5.)+.05*sin(uTime*13.1+iA.z*9.))*step(.01,iA.x);
        mv.xyz+=vec3(position.x*.42,(position.y+.5)*h-.03,.04); gl_Position=projectionMatrix*mv; }`,
      `void main(){ float y=vP.y, x=vP.x*1.5; float t=uTime+vI.z*3.;
        x-=vI.y*y*y*1.15; x+=(sin(t*8.+y*5.)*.10+sin(t*17.+y*9.)*.05)*y*(1.+abs(vI.y)*2.);
        float w=.40*pow(max(y,.001),.45)*pow(max(1.-y,0.),.78)*1.5; float d=abs(x)/max(w,.001);
        float body=smoothstep(1.,.35,d)*step(d,1.);
        vec3 c=mix(vec3(1.,.36,.05),vec3(1.,.80,.34),smoothstep(1.,.2,d)); c=mix(c,vec3(1.,.97,.84),smoothstep(.75,.0,d)*smoothstep(.95,.25,y)*smoothstep(.02,.22,y));
        c=mix(c,vec3(.22,.34,1.)*.75,smoothstep(.20,.0,y)*.8);
        gl_FragColor=vec4(c*body*min(1.,vI.x*1.6)*1.15,1.); }`, 12);
    billboard(`void main(){ vI=iA; vP=position.xy*2.; vec4 mv=modelViewMatrix*vec4(iPos,1.); float s=mix(.16,1.5,step(.02,iA.x));
        mv.xy+=position.xy*s+vec2(0.,.12*step(.02,iA.x)); mv.z+=.05; gl_Position=projectionMatrix*mv; }`,
      `void main(){ float d=length(vP); if(d>1.) discard; float g=pow(1.-d,2.6);
        float fl=.85+.15*sin(uTime*9.+vI.z*7.);
        vec3 c=vI.x>.02 ? vec3(1.,.56,.20)*g*vI.x*.42*fl : vec3(1.,.22,.05)*g*vI.w*1.4;
        gl_FragColor=vec4(c,1.); }`, 11);
    const warm = new T.PointLight(0xffb066, 0, 11, 1.6); warm.position.set(0, 3.5, 1.3); BD.scene.add(warm);

    /* ---------- smoke ---------- */
    const PER = 22, sn = MAXF * PER, sp = new Float32Array(sn * 3), st = new Float32Array(sn * 3).fill(-99);
    const sg = new T.BufferGeometry();
    sg.setAttribute('position', new T.BufferAttribute(sp, 3)); sg.setAttribute('aT', new T.BufferAttribute(st, 3));
    const smoke = new T.Points(sg, new T.ShaderMaterial({
      uniforms: { uTime: BD.U.time, uPx: BD.U.px }, transparent: true, depthWrite: false,
      vertexShader: `attribute vec3 aT; uniform float uTime,uPx; varying float vA;
        void main(){ float t=uTime-aT.x, L=2.5; float k=t/L; vec3 p=position;
          p.x+=sin(t*2.1+aT.z*6.283+k*3.)*.13*k+.20*(1.-exp(-t*2.))*aT.y; p.z-=.18*(1.-exp(-t*2.)); p.y+=.62*t*(1.-.18*k);
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
          vA=(t>0.&&k<1.)?smoothstep(0.,.06,k)*pow(1.-k,1.5):0.;
          gl_PointSize=vA>0.?clamp((.05+.36*k)*uPx/-mv.z,1.,90.):0.; if(vA<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; gl_FragColor=vec4(.93,.86,.88,vA*.42*pow(1.-d,1.3)); }'
    }));
    smoke.frustumCulled = false; smoke.renderOrder = 14; root.add(smoke);
    const puff = i => {
      const f = flames[i], now = BD.U.time.value;
      for (let j = 0; j < PER; j++) {
        const q = i * PER + j;
        sg.attributes.position.setXYZ(q, f.p.x + (Math.random() - .5) * .02, f.p.y, f.p.z);
        sg.attributes.aT.setXYZ(q, now + j * .055, .6 + Math.random() * .5, i * .13 + j * .018);
      }
      sg.attributes.position.needsUpdate = sg.attributes.aT.needsUpdate = true;
    };

    // Light pooled on the table under the stand.
    const pool = add(new T.CircleGeometry(3.4, 48), new T.ShaderMaterial({
      uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'varying vec2 vP; void main(){ vP=position.xy/3.4; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 vP; uniform float uA; void main(){ float d=length(vP); float g=pow(max(0.,1.-d),2.); float s=smoothstep(.20,.36,d); gl_FragColor=vec4(vec3(.86,.42,.80)*g*s*uA,1.); }'
    }));
    pool.rotation.x = -Math.PI / 2; pool.position.y = -.80;
    const aura = BD.glow(.78, .30, .62, 9); aura.position.set(0, 1.6, -2.5); aura.renderOrder = -20; root.add(aura);

    /* ---------- life ---------- */
    let shown = 0;
    BD.onFrame((dt, t) => {
      if (!root.visible) return;
      root.rotation.y = Math.sin(t * .42) * .13 * (BD.env.reduced ? 0 : 1) + BD.spin.x;
      let sum = 0;
      for (let i = 0; i < MAXF; i++) {
        const f = flames[i], life = f.life;
        iPos.setXYZ(i, f.p.x, f.p.y, f.p.z); iA.setXYZW(i, life, f.bend, f.ph, f.ember);
        sum += life; f.ember *= Math.exp(-1.1 * dt);
      }
      iPos.needsUpdate = iA.needsUpdate = true;
      const k = Math.min(1, sum / 6);
      warm.intensity = k * (1.65 + .18 * Math.sin(t * 9.3) + .12 * Math.sin(t * 15.7));
      aura.material.uniforms.uA.value = shown * (.17 + .20 * k);
      pool.material.uniforms.uA.value = shown * (.10 + .28 * k);
    });

    const active = () => flames.map((f, i) => i).sort((a, b) => flames[a].p.x - flames[b].p.x);
    async function lightUp() {
      const jobs = active().map((i, n) => BD.wait(.12 * n).then(() => {
        const f = flames[i]; f.bend = 0; f.ember = 0;
        if (n % 2 === 0) BD.sound.play('light');
        return BD.tween(.55, k => { f.life = k; }, BD.ease.back);
      }));
      await Promise.all(jobs);
    }
    function reset() {
      root.visible = false; shown = 0; reveal.value = 0; wick.visible = false; warm.intensity = 0; plantAll(0);
      for (const f of flames) { f.life = 0; f.bend = 0; f.ember = 0; }
      for (let i = 0; i < sn; i++) st[i * 3] = -99;
      sg.attributes.aT.needsUpdate = true;
    }
    reset();

    return {
      root, reset, lightUp,
      lit: () => flames.filter(f => f.life > .02).length,
      frame: { x: 0, y: 1.42, z: 0, w: 4.12, h: 4.85, pitch: .17 },
      place(lit) {
        reset(); root.visible = true; reveal.value = 1; shown = 1; wick.visible = true; plantAll(1);
        if (lit) for (const f of flames) f.life = 1;
      },
      async enter() {
        reset(); root.visible = true;
        await BD.tween(2.3, k => { reveal.value = smooth(0, .78, k); shown = k; plantAll(smooth(.45, 1, k)); wick.visible = k > .7; }, BD.ease.line);
        await lightUp();
      },
      leave(dur) {
        const lit = flames.map(f => f.life);
        return BD.tween(dur, k => { reveal.value = 1 - k; shown = 1 - k; plantAll(1 - smooth(0, .7, k)); if (k > .5) wick.visible = false; flames.forEach((f, i) => { f.life = lit[i] * (1 - smooth(0, .3, k)); }); }, BD.ease.line).then(reset);
      },
      // The breath arrives from the left: each flame leans, flutters, then goes out.
      async blow() {
        const order = active(), span = Math.max(1, order.length - 1);
        await Promise.all(order.map((i, n) => (async () => {
          const f = flames[i], late = n / span * .75;
          await BD.wait(.18 + late * .6);
          await BD.tween(.42 + late * .7, (k, q) => {
            f.bend = 1.25 * k + Math.sin(q * 26 + i) * .22 * k; f.life = 1 - .38 * k + Math.sin(q * 33 + i * 2) * .12 * k;
          }, BD.ease.out);
          const a = f.life;
          await BD.tween(.16, k => { f.life = a * (1 - k); f.bend = 1.25 + k * .5; });
          f.life = 0; f.bend = 0; f.ember = 1; puff(i); BD.sound.play('out');
        })()));
      },
      // A touch makes the flames shiver and shakes off a little gold.
      touch(x, y) {
        const a = BD.toScreen(new T.Vector3(-1.96, 3.4, 0)), b = BD.toScreen(new T.Vector3(1.96, -.8, 0));
        if (x < a.x || x > b.x || y < a.y || y > b.y) return false;
        BD.trail.burst(BD.toWorld(x, y, 1.7), 22, 1.6); BD.sound.play('touch');
        flames.forEach((f, i) => { if (f.life > .9) BD.tween(.9, k => { f.bend = Math.sin(k * 14 + i) * .5 * (1 - k); }, BD.ease.line); });
        return true;
      },
      points(rand) {
        const tiers = [[R1, 0, H1], [R1, 0, H1], [R2, Y2, H2], [R3, Y3, H3]];
        return () => {
          const a = rand() * 6.283, q = rand();
          if (q > .90) return new T.Vector3((rand() - .5) * .96, TOP + rand() * .95, .36);
          if (q > .74) return new T.Vector3(Math.sin(a) * 1.94, -.02, Math.cos(a) * 1.94);
          const [r, y, h] = tiers[(rand() * 4) | 0], edge = rand() < .4;
          return new T.Vector3(Math.sin(a) * r, edge ? y + h : y + rand() * h, Math.cos(a) * r);
        };
      }
    };
  };
})();
