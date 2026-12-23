/* The number 18: one outline used twice, as points of light on the first screen
   and as solid gold in the finale. Drawn from the Yeseva One typeface (OFL). */
(function () {
  'use strict';
  const BD = window.BD, T = window.THREE;
  const { smooth, lerp } = BD.math;
  const ONE = 'M.375 0L.07 0L.07 .015L.14 .035L.14 .584L.035 .51L.015 .535L.197 .7L.305 .7L.305 .035L.375 .015Z';
  const EIGHT = ['M.295 -.015Q.169 -.015 .1045 .035Q.04 .085 .04 .165Q.04 .22 .088 .2715Q.136 .323 .205 .345Q.139 .382 .1045 .4265Q.07 .471 .07 .535Q.07 .615 .1345 .665Q.199 .715 .325 .715Q.388 .715 .4355 .692Q.483 .669 .509 .632Q.535 .595 .535 .555Q.535 .508 .4945 .464Q.454 .42 .4 .405Q.491 .365 .538 .31Q.585 .255 .585 .175Q.585 .123 .553 .08Q.521 .037 .456 .011Q.391 -.015 .295 -.015Z',
    'M.37 .425Q.408 .442 .4315 .474Q.455 .506 .455 .555Q.455 .591 .4375 .622Q.42 .653 .3925 .6715Q.365 .69 .335 .69Q.292 .69 .2635 .6565Q.235 .623 .235 .565Q.235 .485 .37 .425Z',
    'M.285 .01Q.349 .01 .3845 .0455Q.42 .081 .42 .145Q.42 .193 .372 .242Q.324 .291 .245 .325Q.189 .305 .157 .2655Q.125 .226 .125 .165Q.125 .123 .1465 .0875Q.168 .052 .2045 .031Q.241 .01 .285 .01Z'];
  const GAP = .02;   // a little air between the digits
  const WIDE = .415 + GAP + .585, TALL = .7;
  function trace(d, path, dx) {
    for (const m of d.matchAll(/([MLQZ])([^MLQZ]*)/g)) {
      const n = (m[2].match(/-?\.?\d+(\.\d+)?/g) || []).map(Number);
      const X = i => n[i] + dx - WIDE / 2, Y = i => n[i] - TALL / 2;
      if (m[1] === 'M') path.moveTo(X(0), Y(1)); else if (m[1] === 'L') path.lineTo(X(0), Y(1)); else if (m[1] === 'Q') path.quadraticCurveTo(X(0), Y(1), X(2), Y(3));
    }
    return path;
  }
  const shapes = () => {
    const one = trace(ONE, new T.Shape(), 0), eight = trace(EIGHT[0], new T.Shape(), .415 + GAP);
    eight.holes = [trace(EIGHT[1], new T.Path(), .415 + GAP), trace(EIGHT[2], new T.Path(), .415 + GAP)];
    return [one, eight];
  };

  // Random points on the figure, denser along its edge. size = height in world units.
  BD.numeralPoints = (size, depth, rand) => {
    const k = size / TALL, sh = shapes(), rings = [];
    for (const s of sh) { const e = s.extractPoints(24); rings.push(e.shape, ...e.holes); }
    const inside = (x, y) => {
      let c = false;
      for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > y) !== (r[j].y > y) && x < (r[j].x - r[i].x) * (y - r[i].y) / (r[j].y - r[i].y) + r[i].x) c = !c;
      return c;
    };
    const lens = rings.map(r => { let t = 0; const a = [0]; for (let i = 1; i <= r.length; i++) { t += r[i % r.length].distanceTo(r[i - 1]); a.push(t); } return a; });
    const total = lens.reduce((t, a) => t + a[a.length - 1], 0);
    return () => {
      let x = 0, y = 0;
      if (rand() < .52) {
        let u = rand() * total, q = 0;
        while (u > lens[q][lens[q].length - 1]) { u -= lens[q][lens[q].length - 1]; q++; }
        const a = lens[q], r = rings[q]; let i = 1; while (a[i] < u) i++;
        const f = (u - a[i - 1]) / Math.max(1e-6, a[i] - a[i - 1]), p = r[i - 1], n = r[i % r.length];
        x = lerp(p.x, n.x, f); y = lerp(p.y, n.y, f);
      } else for (let g = 0; g < 60; g++) { x = (rand() - .5) * WIDE; y = (rand() - .5) * (TALL + .03); if (inside(x, y)) break; }
      return new T.Vector3(x * k, y * k, (rand() - .5) * depth);
    };
  };
  BD.numeralWidth = size => WIDE / TALL * size;

  BD.makeNumeral = () => {
    const root = new T.Group(), body = new T.Group(), reveal = { value: 0 }, SIZE = 2.5, k = SIZE / TALL;
    root.add(body); BD.scene.add(root); root.visible = false;
    const face = BD.dissolve(new T.MeshStandardMaterial({ color: 0xf4c25c, metalness: .9, roughness: .22, emissive: 0x8a5210, emissiveIntensity: .55, envMapIntensity: 1.8 }), reveal, 5);
    const side = BD.dissolve(new T.MeshStandardMaterial({ color: 0xcf9032, metalness: .95, roughness: .28, emissive: 0x5a3008, emissiveIntensity: .4, envMapIntensity: 1.5 }), reveal, 5);
    const depth = .34;
    for (const s of shapes()) {
      const g = new T.ExtrudeGeometry(s, { depth: depth / k, bevelEnabled: true, bevelThickness: .020, bevelSize: .014, bevelOffset: -.004, bevelSegments: BD.env.lite ? 4 : 6, curveSegments: BD.env.lite ? 9 : 14 });
      g.translate(0, 0, -depth / k / 2); g.scale(k, k, k);
      body.add(new T.Mesh(g, [face, side]));
    }
    // Small lights that run along the edge of the figure.
    const n = BD.env.lite ? 120 : 190, p = new Float32Array(n * 3), s = new Float32Array(n), pick = BD.numeralPoints(SIZE, 0, BD.math.rng(9));
    for (let i = 0; i < n; i++) { const q = pick(); p.set([q.x, q.y, depth / 2 + .09], i * 3); s[i] = Math.random(); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aS', new T.BufferAttribute(s, 1));
    const U = { uA: { value: 0 } };
    const glints = BD.pointLayer(g, U, `attribute float aS; uniform float uTime,uPx,uA; varying float vA;
      void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; vA=uA*pow(.5+.5*sin(uTime*(1.4+aS*2.6)+aS*80.),14.); gl_PointSize=clamp((.10+.16*vA)*uPx/-mv.z,2.,42.); }`,
    `varying float vA; void main(){ vec2 q=abs(gl_PointCoord-.5)*2.; float s=max(0.,1.-length(q)); float ray=max(0.,1.-q.x*9.)*pow(1.-q.y,2.)+max(0.,1.-q.y*9.)*pow(1.-q.x,2.);
        gl_FragColor=vec4(vec3(1.,.93,.78)*(pow(s,4.)*1.2+ray*.7)*vA,1.); }`, 16);
    BD.scene.remove(glints); body.add(glints);
    const halo = BD.glow(.86, .46, .62, 7.5); halo.position.z = -1.4; halo.renderOrder = -20; root.add(halo);
    let glow = 0;
    BD.onFrame((dt, t) => {
      if (!root.visible) return;
      const calm = BD.env.reduced ? 0 : 1;
      body.rotation.y = Math.sin(t * .55) * .28 * calm + BD.spin.x;
      body.rotation.x = Math.sin(t * .43) * .05 * calm + BD.spin.y;
      body.position.y = Math.sin(t * .8) * .05 * calm;
      halo.material.uniforms.uA.value = glow * (.30 + .05 * Math.sin(t * 1.3));
    });
    return {
      root, size: SIZE,
      frame: { x: 0, y: 0, z: 0, w: BD.numeralWidth(SIZE) + .5, h: SIZE + .5 },
      reset() { root.visible = false; reveal.value = 0; U.uA.value = 0; glow = 0; },
      place() { root.visible = true; reveal.value = 1; U.uA.value = 1; glow = 1; },
      enter(dur) { root.visible = true; return BD.tween(dur, k => { reveal.value = k; glow = k; U.uA.value = smooth(.6, 1, k); }, BD.ease.line); }
    };
  };
})();
