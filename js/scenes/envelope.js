/* The golden envelope and the folding golden card inside it. */
(function () {
  'use strict';
  const BD = window.BD, T = window.THREE;
  const { clamp, smooth, lerp, rng } = BD.math;
  const W = 3.2, H = 2.24;             // envelope
  const CW = 2.80, CH = 2.05;         // one half of the card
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
      g.addColorStop(0, '#8d5bc4'); g.addColorStop(1, '#3d1a66');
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
    const wax = BD.dissolve(new T.MeshStandardMaterial({ color: 0x6a2596, roughness: .28, metalness: .18, envMapIntensity: 1.2 }), reveal, 9);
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
      return BD.dissolve(new T.MeshStandardMaterial({ map: t, emissive: 0xffd98c, emissiveMap: t, emissiveIntensity: .30, roughness: .46, metalness: .30, envMapIntensity: .75 }), cardReveal, 11);
    };
    const edge = BD.dissolve(new T.MeshStandardMaterial({ color: 0xe2b355, roughness: .35, metalness: .9, envMapIntensity: 1.2 }), cardReveal, 11);
    const coverTex = BD.canvasTexture(900, 600, drawCover);
    coverTex.center.set(.5, .5); coverTex.rotation = Math.PI;
    const cover = BD.dissolve(new T.MeshStandardMaterial({ map: coverTex, roughness: .34, metalness: .72, envMapIntensity: 1.35 }), cardReveal, 11);
    const slab = new T.BoxGeometry(CW, CH, .012);
    const lower = new T.Mesh(slab, [edge, edge, edge, edge, half(false), edge]);
    card.add(lower);
    const fold = new T.Group(); fold.position.set(0, CH / 2, .004); card.add(fold);
    const upper = new T.Mesh(slab, [edge, edge, edge, edge, half(true), cover]);
    upper.position.y = CH / 2; fold.add(upper);

    const halo = BD.glow(.78, .44, .30, 6.6); halo.position.z = -1.4; halo.renderOrder = -10; scene.add(halo);

    /* ---------- state ---------- */
    const spark = BD.glow(1, .74, .46, 2.6); spark.renderOrder = 21; spark.material.depthTest = false; scene.add(spark);
    let idle = 0, held = true, sealK = 1, hover = 0, hoverTo = 0;
    const setFlap = k => {
      hinge.rotation.x = -Math.PI * 1.035 * k;
      hinge.position.z = lerp(.1, -.075, smooth(.45, .95, k));
    };

    function reset() {
      root.visible = false; card.visible = false; held = true; idle = 0;
      root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.setScalar(1);
      reveal.value = 0; cardReveal.value = 1; sealK = 1; spark.material.uniforms.uA.value = 0;
      setFlap(0); fold.rotation.x = Math.PI * .996;
      card.scale.setScalar(1);
      root.userData.drop = 0; hover = 0; hoverTo = 0;
      halo.material.uniforms.uA.value = 0; halo.visible = false;
    }
    reset();

    BD.onFrame((dt, t) => {
      hover += (hoverTo - hover) * (1 - Math.exp(-7 * dt));
      if (root.visible) {
        root.position.y = Math.sin(t * 1.1) * .05 * idle + root.userData.drop + hover * .06;
        root.scale.setScalar(1 + hover * .025);
        root.rotation.y = (Math.sin(t * .6) * .2 + clamp(BD.spin.x, -1, 1)) * idle;
        root.rotation.x = (Math.sin(t * .8) * .05 + BD.spin.y * .8) * idle;
        seal.scale.setScalar(Math.max(.0001, sealK) * (1 + Math.sin(t * 3) * .025 * idle)); seal.visible = sealK > .01;
      }
      if (held && card.visible) {
        card.scale.copy(root.scale);
        root.updateMatrixWorld();
        card.position.set(0, -.08, 0).applyMatrix4(root.matrixWorld);
        card.quaternion.copy(root.quaternion);
      }
    });
    root.userData.drop = 0;

    return {
      root, card, reset,
      hover(yes) { hoverTo = yes ? 1 : 0; },
      // Points of the closed envelope, for the swarm to settle on.
      points(rand) {
        const x0 = W / 2, y0 = H / 2, mix = (a, b, t) => a + (b - a) * t;
        return () => {
          const k = rand(), t = rand();
          if (k < .22) return rand() < .6 ? new T.Vector3(mix(-x0, x0, t), rand() < .5 ? -y0 : y0, .1) : new T.Vector3(rand() < .5 ? -x0 : x0, mix(-y0, y0, t), .1);
          if (k < .40) return new T.Vector3(mix(rand() < .5 ? -x0 : x0, 0, t), mix(y0, SEAL.y - .12, t), .12);
          if (k < .50) return new T.Vector3(mix(rand() < .5 ? -x0 : x0, 0, t), mix(-y0, .08, t), .11);
          return new T.Vector3(Math.round(mix(-x0, x0, t) * 22) / 22, Math.round(mix(-y0, y0, rand()) * 22) / 22, .1);
        };
      },
      appear(dur) {
        root.visible = halo.visible = true;
        return BD.tween(dur, k => { reveal.value = k; halo.material.uniforms.uA.value = .36 * k; }, BD.ease.line)
          .then(() => { card.visible = true; return BD.tween(.8, k => { idle = k; }); });
      },
      placeClosed() { reset(); root.visible = card.visible = halo.visible = true; reveal.value = 1; idle = 1; halo.material.uniforms.uA.value = .36; },
      placeOpen() {
        reset(); held = false; idle = 0; sealK = 0; seal.visible = false;
        card.visible = halo.visible = true; setFlap(1); fold.rotation.x = 0;
        card.position.set(0, -CH / 2, 1.7); card.quaternion.identity(); card.scale.setScalar(1);
        root.position.set(0, -.6, -2.2); root.rotation.set(0, 0, 0); root.userData.drop = -.6;
        halo.material.uniforms.uA.value = .36;
      },
      hit(px, py) {
        if (!root.visible) return false;
        const pts = [[-x, -y], [x, -y], [x, y], [-x, y]].map(p => BD.toScreen(new T.Vector3(p[0], p[1], .1).applyMatrix4(root.matrixWorld)));
        const xs = pts.map(p => p.x), ys = pts.map(p => p.y), m = 24;
        return px > Math.min(...xs) - m && px < Math.max(...xs) + m && py > Math.min(...ys) - m && py < Math.max(...ys) + m;
      },
      async open() {
        await BD.tween(.45, k => { idle = 1 - k; });
        BD.resetSpin(); hoverTo = 0;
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
          card.position.set(0, lerp(from.y, 1.86, k), 0);
        }, BD.ease.inOut);
        const y0 = card.position.y;
        // Forward, down to the centre, and unfold.
        const a = BD.tween(1.25, k => {
          card.position.set(0, lerp(y0, -CH / 2, k), lerp(0, 1.7, k));
          root.userData.drop = -.6 * k; root.position.z = -2.2 * k; reveal.value = 1 - smooth(.35, .95, k);
        });
        const b = BD.wait(.5).then(() => { BD.sound.play('unfold'); return BD.tween(1, k => { fold.rotation.x = Math.PI * .996 * (1 - k); }); });
        await Promise.all([a, b]);
        root.visible = false;
      },
      // Where the open card sits on screen, for the message laid over it.
      rect() {
        const c = card.position, z = c.z + .012;
        const a = BD.toScreen(new T.Vector3(c.x - CW / 2, c.y + CH * 1.5, z)), b = BD.toScreen(new T.Vector3(c.x + CW / 2, c.y - CH / 2, z));
        return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
      },
      cardFrame: { x: 0, y: 0, z: 1.7, w: CW * 1.09, h: CH * 2 * 1.03 },
      frame: { x: 0, y: .02, z: 0, w: W * 1.2, h: 3.1 },
      openFrame: { x: 0, y: .66, z: 0, w: W * 1.2, h: 4.4 },
      vanish(dur) {
        return BD.tween(dur, k => { cardReveal.value = 1 - k; halo.material.uniforms.uA.value = .38 * (1 - k); }, BD.ease.line)
          .then(reset);
      },
      // Points on the card and envelope, in world space: the seeds of the rose.
      sampler(rand) {
        return () => rand() < .74
          ? new T.Vector3((rand() - .5) * CW, (rand() - .5) * CH * 2, 1.7)
          : new T.Vector3((rand() - .5) * W, (rand() - .5) * H - .6, -2.2);
      }
    };
  };

  /* ---------- printed artwork ---------- */
  function star(c, x, y, r, col) {
    c.fillStyle = col; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, q = i % 2 ? r * .22 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    c.fill();
  }
  function scatter(c, w, y0, y1, n, seed, cols) {
    const R = rng(seed);
    for (let i = 0; i < n; i++) star(c, R() * w, lerp(y0, y1, R()), 4 + R() * R() * 15, cols[(R() * cols.length) | 0]);
  }
  // A fan of fine lines in each corner.
  function fan(c, x, y, sx, sy, r, col) {
    c.save(); c.translate(x, y); c.scale(sx, sy); c.strokeStyle = col;
    for (let i = 1; i <= 4; i++) { c.lineWidth = i === 4 ? 5 : 2.5; c.beginPath(); c.arc(0, 0, r * i / 4, 0, Math.PI / 2); c.stroke(); }
    c.lineWidth = 2.5;
    for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; c.beginPath(); c.moveTo(Math.cos(a) * r * .25, Math.sin(a) * r * .25); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.stroke(); }
    c.restore();
  }
  function drawPage(c, w, h) {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#f2cf7f'); g.addColorStop(.28, '#ffeab3'); g.addColorStop(.52, '#f1cd7c'); g.addColorStop(.76, '#ffe7ab'); g.addColorStop(1, '#e6b95c');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    scatter(c, w, 40, h * .13, 34, 3, ['#d29a34', '#e08db4', '#9a6ccb']);
    scatter(c, w, h * .89, h - 40, 34, 8, ['#d29a34', '#e08db4', '#9a6ccb']);
    c.strokeStyle = '#b57a1e'; c.lineWidth = 9; c.strokeRect(26, 26, w - 52, h - 52);
    c.lineWidth = 2.5; c.strokeRect(44, 44, w - 88, h - 88);
    for (const [x, y, a, b] of [[44, 44, 1, 1], [w - 44, 44, -1, 1], [44, h - 44, 1, -1], [w - 44, h - 44, -1, -1]]) {
      c.fillStyle = '#f6d891'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, 138, a > 0 ? (b > 0 ? 0 : -Math.PI / 2) : (b > 0 ? Math.PI / 2 : Math.PI), a > 0 ? (b > 0 ? Math.PI / 2 : 0) : (b > 0 ? Math.PI : Math.PI * 1.5)); c.fill();
      fan(c, x, y, a, b, 138, '#b57a1e');
    }
  }
  function drawCover(c, w, h) {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#e2ad47'); g.addColorStop(.5, '#f7d98a'); g.addColorStop(1, '#d59a36');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    scatter(c, w, 30, h - 30, 70, 4, ['#fff3cc', '#b87a20', '#ffe9a8']);
    c.strokeStyle = '#8a5510'; c.lineWidth = 6; c.strokeRect(24, 24, w - 48, h - 48);
    c.fillStyle = '#4b1f78'; c.beginPath(); c.ellipse(w / 2, h / 2, 285, 150, 0, 0, 7); c.fill();
    c.lineWidth = 5; c.strokeStyle = '#ffe9a8'; c.beginPath(); c.ellipse(w / 2, h / 2, 268, 134, 0, 0, 7); c.stroke();
    c.fillStyle = '#ffe6a3'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = "66px 'Yeseva One', Georgia, serif"; c.fillText('Happy', w / 2, h / 2 - 38); c.fillText('Birthday', w / 2, h / 2 + 40);
  }
})();
