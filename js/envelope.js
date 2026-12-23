/* The opening ring of light, the golden envelope and the folding card. */
(function () {
  'use strict';
  const BD = window.BD, T = window.THREE;
  const { clamp, smooth, lerp, rng } = BD.math;
  const W = 3.2, H = 2.1;             // envelope
  const CW = 2.76, CH = 1.84;         // one half of the card
  const SEAL = { x: 0, y: -.14 };

  BD.makeEnvelope = () => {
    const scene = BD.scene;
    const reveal = { value: 0 }, cardReveal = { value: 1 };
    const root = new T.Group();
    root.visible = false;
    scene.add(root);

    /* ---------- materials ---------- */
    const grain = BD.canvasTexture(128, 128, (c, w, h) => {
      c.fillStyle = '#777'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        const px = x * 32 + (y % 2 ? 24 : 8), py = y * 32 + 16;
        const g = c.createRadialGradient(px, py, 0, px, py, 7);
        g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(119,119,119,0)');
        c.fillStyle = g; c.fillRect(px - 8, py - 8, 16, 16);
      }
    }, false);
    grain.wrapS = grain.wrapT = T.RepeatWrapping;
    grain.repeat.set(3.4, 3.4);

    const foil = (color, rough, bump) => BD.dissolve(new T.MeshStandardMaterial({
      color, metalness: .95, roughness: rough, bumpMap: bump ? grain : null, bumpScale: .006, envMapIntensity: 1.5
    }), reveal, 5);
    const paperGold = foil(0xdca23c, .36, true);
    const paperGold2 = foil(0xc98f30, .4, true);
    const flapGold = foil(0xe8b450, .33, true);
    const trim = foil(0xffdf9a, .16, false);

    const linerTex = BD.canvasTexture(256, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#c23a68'); g.addColorStop(1, '#6e1433');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,214,140,.85)';
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        c.save(); c.translate(x * 32 + (y % 2 ? 24 : 8), y * 32 + 16); c.rotate(Math.PI / 4); c.fillRect(-3, -3, 6, 6); c.restore();
      }
    });
    linerTex.wrapS = linerTex.wrapT = T.RepeatWrapping;
    const liner = BD.dissolve(new T.MeshStandardMaterial({ map: linerTex, roughness: .65, metalness: .1, side: T.DoubleSide, envMapIntensity: .5 }), reveal, 5);

    /* ---------- panels ---------- */
    const rounded = (pts, r) => {
      const s = new T.Shape(), n = pts.length;
      for (let i = 0; i < n; i++) {
        const p = new T.Vector2(...pts[i]);
        const a = new T.Vector2(...pts[(i + n - 1) % n]).sub(p), b = new T.Vector2(...pts[(i + 1) % n]).sub(p);
        const k = Array.isArray(r) ? r[i] : r;
        const from = p.clone().add(a.setLength(k)), to = p.clone().add(b.setLength(k));
        if (i) s.lineTo(from.x, from.y); else s.moveTo(from.x, from.y);
        s.quadraticCurveTo(p.x, p.y, to.x, to.y);
      }
      s.closePath();
      return s;
    };
    const panel = (shape, mat, z, parent) => {
      const g = new T.ExtrudeGeometry(shape, { depth: .008, bevelEnabled: true, bevelThickness: .01, bevelSize: .012, bevelOffset: -.012, bevelSegments: 3, curveSegments: 10 });
      const m = new T.Mesh(g, mat);
      m.position.z = z;
      (parent || root).add(m);
      return m;
    };
    const flat = (shape, mat, z, parent) => {
      const g = new T.ShapeGeometry(shape, 8), m = new T.Mesh(g, mat);
      m.position.z = z; (parent || root).add(m); return m;
    };
    const line = (pts, r, mat, parent, z) => {
      const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], z)), false, 'catmullrom', .12);
      const m = new T.Mesh(new T.TubeGeometry(c, 40, r, 6), mat);
      (parent || root).add(m); return m;
    };
    const x = W / 2, y = H / 2;
    panel(rounded([[-x, -y], [x, -y], [x, y], [-x, y]], .06), paperGold2, -.07);
    flat(rounded([[-x + .05, -y + .05], [x - .05, -y + .05], [x - .05, y - .02], [-x + .05, y - .02]], .05), liner, -.046);
    panel(rounded([[-x, -y], [.06, -.02], [-x, y]], [.05, .16, .05]), paperGold2, .046);
    panel(rounded([[x, -y], [x, y], [-.06, -.02]], [.05, .05, .16]), paperGold2, .046);
    panel(rounded([[-x, -y], [x, -y], [0, .1]], [.05, .05, .2]), paperGold, .072);
    line([[-x + .05, -y + .045], [-.14, .005], [0, .062], [.14, .005], [x - .05, -y + .045]], .012, trim, root, .1);
    line([[-x + .02, y - .03], [-x + .02, -y + .03]], .014, trim, root, .07);
    line([[x - .02, y - .03], [x - .02, -y + .03]], .014, trim, root, .07);
    line([[-x + .03, -y + .015], [x - .03, -y + .015]], .014, trim, root, .1);

    // Top flap, hinged on the upper edge.
    const hinge = new T.Group();
    hinge.position.set(0, y - .01, .1);
    root.add(hinge);
    const tip = -y - .24;
    const flapShape = rounded([[-x, 0], [x, 0], [0, tip]], [.05, .05, .24]);
    panel(flapShape, flapGold, 0, hinge);
    const inner = flat(rounded([[-x + .1, -.02], [x - .1, -.02], [0, tip + .09]], [.05, .05, .22]), liner, -.013, hinge);
    inner.renderOrder = 1;
    line([[-x + .04, -.045], [-.17, tip + .17], [0, tip + .075], [.17, tip + .17], [x - .04, -.045]], .014, trim, hinge, .03);
    line([[-x + .03, -.012], [x - .03, -.012]], .014, trim, hinge, .026);

    // Wax seal with a monogram.
    const sealPts = [], SR = rng(5);
    for (let i = 0; i < 22; i++) {
      const a = i / 22 * Math.PI * 2, r = .29 + (SR() - .5) * .035;
      sealPts.push(new T.Vector2(Math.cos(a) * r, Math.sin(a) * r));
    }
    const sealShape = new T.Shape(); sealShape.setFromPoints(new T.SplineCurve(sealPts.concat(sealPts[0])).getPoints(90));
    const wax = BD.dissolve(new T.MeshStandardMaterial({ color: 0xa3123a, roughness: .3, metalness: .15, envMapIntensity: 1.2 }), reveal, 9);
    const seal = new T.Group();
    seal.position.set(SEAL.x, SEAL.y - (y - .01), .03);
    hinge.add(seal);
    seal.add(new T.Mesh(new T.ExtrudeGeometry(sealShape, { depth: .02, bevelEnabled: true, bevelThickness: .03, bevelSize: .035, bevelOffset: -.035, bevelSegments: 5 }), wax));
    const ring = new T.Mesh(new T.TorusGeometry(.205, .014, 10, 48), wax); ring.position.z = .052; seal.add(ring);
    const mono = new T.Mesh(new T.PlaneGeometry(.36, .36), BD.dissolve(new T.MeshStandardMaterial({
      color: 0xffd98a, metalness: 1, roughness: .25, alphaTest: .5, envMapIntensity: 1.8,
      alphaMap: BD.canvasTexture(256, 256, (c, w, h) => {
        c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#fff'; c.font = "170px 'Yeseva One', Georgia, serif"; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(BD.config.sealLetter, w / 2, h / 2 + 8);
      }, false)
    }), reveal, 9));
    mono.position.z = .056; seal.add(mono);

    /* ---------- card ---------- */
    const card = new T.Group();
    card.visible = false;
    scene.add(card);
    const page = BD.canvasTexture(1024, Math.round(1024 * CH * 2 / CW), drawPage);
    const half = top => {
      const t = page.clone(); t.repeat.set(1, .5); t.offset.set(0, top ? .5 : 0); t.needsUpdate = true;
      return BD.dissolve(new T.MeshStandardMaterial({ map: t, emissive: 0xfff0dc, emissiveMap: t, emissiveIntensity: .42, roughness: .85, metalness: 0, envMapIntensity: .35 }), cardReveal, 11);
    };
    const edge = BD.dissolve(new T.MeshStandardMaterial({ color: 0xf3dfc0, roughness: .8, envMapIntensity: .4 }), cardReveal, 11);
    const coverTex = BD.canvasTexture(900, 600, drawCover);
    coverTex.center.set(.5, .5); coverTex.rotation = Math.PI;
    const cover = BD.dissolve(new T.MeshStandardMaterial({ map: coverTex, roughness: .6, metalness: .1, envMapIntensity: .6 }), cardReveal, 11);
    const slab = new T.BoxGeometry(CW, CH, .012);
    const lower = new T.Mesh(slab, [edge, edge, edge, edge, half(false), edge]);
    card.add(lower);
    const fold = new T.Group(); fold.position.set(0, CH / 2, .004); card.add(fold);
    const upper = new T.Mesh(slab, [edge, edge, edge, edge, half(true), cover]);
    upper.position.y = CH / 2; fold.add(upper);

    /* ---------- the light that becomes the envelope ---------- */
    const N = BD.env.lite ? 4200 : 7000, R = rng(23);
    const aB = new Float32Array(N * 3), aR = new Float32Array(N * 4), aC = new Float32Array(N);
    const diag = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
    for (let i = 0; i < N; i++) {
      let p, z = .1; const k = R(), t = R();
      if (k < .2) p = R() < .6 ? [lerp(-x, x, t), R() < .5 ? -y : y] : [R() < .5 ? -x : x, lerp(-y, y, t)];
      else if (k < .36) p = diag([R() < .5 ? -x : x, y], [0, y + tip], t);
      else if (k < .44) p = diag([R() < .5 ? -x : x, -y], [0, .08], t);
      else if (k < .5) { const a = t * 6.283; p = [Math.cos(a) * .26 * Math.sqrt(R()), SEAL.y + Math.sin(a) * .26 * Math.sqrt(R())]; z = .19; aC[i] = 1; }
      else { p = [Math.round(lerp(-x, x, t) * 22) / 22, Math.round(lerp(-y, y, R()) * 22) / 22]; }
      aB[i * 3] = p[0]; aB[i * 3 + 1] = p[1]; aB[i * 3 + 2] = z;
      aR[i * 4] = R(); aR[i * 4 + 1] = R(); aR[i * 4 + 2] = R(); aR[i * 4 + 3] = R();
      if (k >= .5) aC[i] = R() < .22 ? .75 : 0;
    }
    const lg = new T.BufferGeometry();
    lg.setAttribute('position', new T.BufferAttribute(aB, 3));
    lg.setAttribute('aR', new T.BufferAttribute(aR, 4));
    lg.setAttribute('aC', new T.BufferAttribute(aC, 1));
    const LU = { uTime: BD.U.time, uPx: BD.U.px, uT: { value: 0 }, uA: { value: 0 }, uOval: { value: new T.Vector2(1, 1) } };
    const light = new T.Points(lg, new T.ShaderMaterial({
      uniforms: LU, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
      vertexShader: `attribute vec4 aR; attribute float aC; uniform float uTime,uPx,uT; uniform vec2 uOval; varying vec3 vC; varying float vA;
        void main(){
          float strand=floor(aR.y*3.);
          float th=aR.x*6.28318+uTime*(.05+.03*strand);
          float w=sin(th*3.+strand*2.094+uTime*.35);
          float spread=pow(aR.z,3.)*.34*(aR.w<.5?-1.:1.);
          float rad=1.86+.12*w+spread;
          vec3 ring=vec3(cos(th)*rad*uOval.x,sin(th)*rad*uOval.y,.26*cos(th*3.+strand*2.094+uTime*.35)+spread*.6);
          float k=clamp(uT*1.55-aR.x*.3-aR.z*.25,0.,1.); k=k*k*(3.-2.*k);
          float arc=sin(k*3.14159);
          vec3 burst=vec3(cos(aR.y*40.),sin(aR.w*40.),sin(aR.z*40.))*(.35+aR.z*1.1);
          vec3 p=mix(ring,position,k)+burst*arc;
          float a=arc*1.1; p.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xy;
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
          float tw=.5+.5*sin(uTime*(1.2+aR.w*3.)+aR.z*50.);
          float big=mix(step(.965,aR.w)*1.5+.55+aR.y*.5,.72,k);
          gl_PointSize=clamp(.03*big*(.7+.5*tw)*uPx/-mv.z,1.6,22.);
          vec3 gold=mix(vec3(1.,.70,.30),vec3(1.,.93,.72),aR.y*.8);
          vec3 pink=vec3(1.,.42,.6);
          vC=mix(gold,pink,mix(step(.8,aR.z)*.85,aC*.8,k)); vA=(.35+.65*tw)*(1.-.55*k*(1.-arc));
        }`,
      fragmentShader: `varying vec3 vC; varying float vA; uniform float uA;
        void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; float g=smoothstep(1.,.15,d); gl_FragColor=vec4(vC*g*vA*uA,1.); }`
    }));
    light.frustumCulled = false; light.renderOrder = 20;
    scene.add(light);
    const halo = BD.glow(.75, .42, .14, 6.4); halo.position.z = -1.2; halo.renderOrder = -10; scene.add(halo);

    /* ---------- state ---------- */
    const spark = BD.glow(1, .72, .38, 2.6); spark.renderOrder = 21; spark.material.depthTest = false; scene.add(spark);
    let idle = 0, held = true, flapK = 0, sealK = 1;
    const setFlap = k => {
      flapK = k;
      hinge.rotation.x = -Math.PI * 1.035 * k;
      hinge.position.z = lerp(.1, -.075, smooth(.45, .95, k));
    };

    function reset() {
      root.visible = false; card.visible = false; held = true; idle = 0;
      root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.setScalar(1);
      reveal.value = 0; cardReveal.value = 1; sealK = 1; spark.material.uniforms.uA.value = 0;
      setFlap(0); fold.rotation.x = Math.PI * .996;
      card.scale.setScalar(1);
      LU.uT.value = 0; LU.uA.value = 0; light.visible = true;
      halo.material.uniforms.uA.value = 0; halo.visible = true;
    }
    reset();

    BD.onFrame((dt, t) => {
      // On phones the ring becomes an oval, tall or wide, clear of the words.
      LU.uOval.value.set(BD.view.h <= 480 ? clamp(BD.camera.aspect * .98, 1, 2.1) : 1, clamp(.6 / BD.camera.aspect, 1, 1.34));
      if (root.visible) {
        root.position.y = Math.sin(t * 1.1) * .05 * idle + root.userData.drop;
        root.rotation.y = (Math.sin(t * .6) * .2 + clamp(BD.spin.x, -1, 1)) * idle;
        root.rotation.x = (Math.sin(t * .8) * .05 + BD.spin.y * .8) * idle;
        seal.scale.setScalar(Math.max(.0001, sealK) * (1 + Math.sin(t * 3) * .025 * idle)); seal.visible = sealK > .01;
      }
      if (held && card.visible) {
        root.updateMatrixWorld();
        card.position.set(0, -.08, 0).applyMatrix4(root.matrixWorld);
        card.quaternion.copy(root.quaternion);
      }
    });
    root.userData.drop = 0;

    return {
      root, card, reset,
      // The ring of light on the first screen.
      showRing(dur) { return BD.tween(dur, k => { LU.uA.value = k; halo.material.uniforms.uA.value = k * .16; }); },
      async form() {
        root.visible = true;
        await BD.tween(2.3, k => { LU.uT.value = k; halo.material.uniforms.uA.value = .16 + .22 * k; }, BD.ease.line);
        await BD.tween(1.3, k => { reveal.value = k; LU.uA.value = 1 - k * k; }, BD.ease.line);
        light.visible = false;
        card.visible = true;
        await BD.tween(.8, k => { idle = k; });
      },
      hit(px, py) {
        if (!root.visible) return false;
        const pts = [[-x, -y], [x, -y], [x, y], [-x, y]].map(p => BD.toScreen(new T.Vector3(p[0], p[1], .1).applyMatrix4(root.matrixWorld)));
        const xs = pts.map(p => p.x), ys = pts.map(p => p.y), m = 24;
        return px > Math.min(...xs) - m && px < Math.max(...xs) + m && py > Math.min(...ys) - m && py < Math.max(...ys) + m;
      },
      async open() {
        await BD.tween(.45, k => { idle = 1 - k; });
        BD.spin.x = BD.spin.y = BD.spin.vx = 0;
        spark.position.copy(seal.getWorldPosition(new T.Vector3()));
        await BD.tween(.42, (e, q) => {
          sealK = q < .3 ? 1 + q * .5 : 1.15 * (1 - smooth(.3, 1, q));
          spark.material.uniforms.uA.value = Math.sin(q * Math.PI) * .9;
        }, BD.ease.line);
        BD.sound.play('paper');
        await BD.tween(1.05, setFlap);
        held = false;
        BD.sound.play('paper');
        const from = card.position.clone();
        await BD.tween(1.15, k => {
          card.position.set(0, lerp(from.y, 1.72, k), 0);
        }, BD.ease.inOut);
        const y0 = card.position.y;
        // Forward, down to the centre, and unfold.
        const a = BD.tween(1.25, k => {
          card.position.set(0, lerp(y0, -CH / 2, k), lerp(0, 1.7, k));
          root.userData.drop = -.6 * k; root.position.z = -2.2 * k;
        });
        const b = BD.wait(.5).then(() => { BD.sound.play('unfold'); return BD.tween(1, k => { fold.rotation.x = Math.PI * .996 * (1 - k); }); });
        await Promise.all([a, b]);
      },
      // Where the open card sits on screen, for the message laid over it.
      rect() {
        const c = card.position, z = c.z + .012;
        const a = BD.toScreen(new T.Vector3(c.x - CW / 2, c.y + CH * 1.5, z)), b = BD.toScreen(new T.Vector3(c.x + CW / 2, c.y - CH / 2, z));
        return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
      },
      cardFrame: { x: 0, y: 0, z: 1.7, w: CW * 1.09, h: CH * 2 * 1.03 },
      frame: { x: 0, y: .02, z: 0, w: W * 1.22, h: 3.1 },
      openFrame: { x: 0, y: .62, z: 0, w: W * 1.22, h: 4.2 },
      vanish(dur) {
        return BD.tween(dur, k => { reveal.value = 1 - k; cardReveal.value = 1 - k; halo.material.uniforms.uA.value = .38 * (1 - k); }, BD.ease.line)
          .then(() => { root.visible = card.visible = halo.visible = false; root.userData.drop = 0; });
      },
      // Points on the card and envelope, in world space: the seeds of the rose.
      sampler(rand) {
        return () => rand() < .68
          ? new T.Vector3((rand() - .5) * CW, (rand() - .5) * CH * 2, 1.7)
          : new T.Vector3((rand() - .5) * W, (rand() - .5) * H - .6, -2.2);
      }
    };
  };

  /* ---------- printed artwork ---------- */
  function confettiBits(c, w, y0, y1, n, seed) {
    const R = rng(seed), cols = ['#d9a441', '#ef8fb0', '#c2345f', '#f1c9a0'];
    for (let i = 0; i < n; i++) {
      c.save(); c.translate(R() * w, lerp(y0, y1, R())); c.rotate(R() * 3); c.fillStyle = cols[(R() * 4) | 0];
      if (R() < .5) { c.beginPath(); c.arc(0, 0, 3 + R() * 4, 0, 7); c.fill(); } else c.fillRect(-7, -2.5, 14, 5);
      c.restore();
    }
  }
  function balloon(c, x, y, r, col, hi) {
    c.strokeStyle = '#c99a48'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y + r * 1.2); c.quadraticCurveTo(x + r * .5, y + r * 1.9, x, y + r * 2.7); c.stroke();
    c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r, r * 1.18, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(x - r * .16, y + r * 1.34); c.lineTo(x + r * .16, y + r * 1.34); c.lineTo(x, y + r * 1.12); c.fill();
    c.fillStyle = hi; c.beginPath(); c.ellipse(x - r * .36, y - r * .42, r * .17, r * .32, .5, 0, 7); c.fill();
  }
  function drawPage(c, w, h) {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#fbeedd');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d2a044'; c.lineWidth = 7; c.strokeRect(26, 26, w - 52, h - 52);
    c.lineWidth = 2; c.strokeRect(42, 42, w - 84, h - 84);
    // Bunting along the top.
    const cols = ['#ef8fb0', '#dca847', '#c2345f', '#f3b9cb', '#e6bf72'], n = 11;
    const sag = t => 62 + Math.sin(t * Math.PI) * 58;
    c.strokeStyle = '#b98a3a'; c.lineWidth = 3; c.beginPath();
    for (let i = 0; i <= 40; i++) { const t = i / 40; c.lineTo(44 + t * (w - 88), sag(t)); } c.stroke();
    for (let i = 0; i < n; i++) {
      const t = (i + .14) / n, u = (i + .86) / n, x1 = 44 + t * (w - 88), x2 = 44 + u * (w - 88);
      c.fillStyle = cols[i % 5]; c.beginPath(); c.moveTo(x1, sag(t)); c.lineTo(x2, sag(u)); c.lineTo((x1 + x2) / 2, (sag(t) + sag(u)) / 2 + 66); c.fill();
    }
    // Balloons in the lower corners.
    balloon(c, 112, h - 208, 34, '#ef8fb0', 'rgba(255,255,255,.7)');
    balloon(c, 172, h - 172, 27, '#dfae52', 'rgba(255,255,255,.7)');
    balloon(c, w - 112, h - 208, 34, '#dfae52', 'rgba(255,255,255,.7)');
    balloon(c, w - 172, h - 172, 27, '#c2345f', 'rgba(255,255,255,.55)');
    c.save(); c.beginPath(); c.rect(230, h - 118, w - 460, 60); c.clip(); confettiBits(c, w, h - 112, h - 62, 90, 8); c.restore();
  }
  function drawCover(c, w, h) {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#f7b3c8'); g.addColorStop(1, '#e98aab');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    confettiBits(c, w, 40, h - 40, 60, 4);
    c.strokeStyle = '#fff0c9'; c.lineWidth = 8; c.strokeRect(24, 24, w - 48, h - 48);
    c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(w / 2, h / 2, 285, 150, 0, 0, 7); c.fill();
    c.lineWidth = 5; c.strokeStyle = '#d2a044'; c.beginPath(); c.ellipse(w / 2, h / 2, 270, 136, 0, 0, 7); c.stroke();
    c.fillStyle = '#a01f45'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = "66px 'Yeseva One', Georgia, serif"; c.fillText('Happy', w / 2, h / 2 - 38); c.fillText('Birthday', w / 2, h / 2 + 40);
  }
})();
