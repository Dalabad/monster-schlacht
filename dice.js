// The dice roll for a card that both heroes want: two twenty-sided gem dice with golden edges, thrown over glowing rune circles.
// Everything is a function of the time since the roll began, so both devices show the same roll. The rolled face always ends up facing the viewer.
const Dice = (() => {
  const T = THREE, TAU = Math.PI * 2, HOPS = [[0, .31, 2.1], [.31, .53, 1.05], [.53, .7, .45], [.7, .84, .15]], DUST = 90;
  let S = null; /* the stage: made for the first roll, then kept. false: this device cannot draw it, the numbers are shown as text anyway */
  const ease = u => 1 - (1 - u) ** 3, clamp1 = v => Math.max(0, Math.min(1, v)), noise = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  /* the numbers 1 to 20 on the faces, opposite faces add up to 21 */
  const ORDER = [20, 8, 14, 2, 17, 5, 11, 6, 3, 9];
  function shape() {
    const g = new T.IcosahedronGeometry(1, 0), p = g.attributes.position, uv = new Float32Array(120), faces = [], v = i => new T.Vector3().fromBufferAttribute(p, i);
    for (let f = 0; f < 20; f++) { const a = v(f * 3), n = a.clone().add(v(f * 3 + 1)).add(v(f * 3 + 2)).normalize(); faces.push({ n, up: a.clone().addScaledVector(n, -a.dot(n)).normalize(), v: 0 }); }
    let k = 0; for (const f of faces) if (!f.v) { f.v = ORDER[k++]; faces.find(o => o.n.dot(f.n) < -.99).v = 21 - f.v; }
    faces.forEach((f, i) => { const c = (f.v - 1) % 5, r = Math.floor((f.v - 1) / 5); [[.5, .95], [.06, .188], [.94, .188]].forEach(([x, y], j) => { uv[i * 6 + j * 2] = (c + x) / 5; uv[i * 6 + j * 2 + 1] = 1 - (r + 1 - y) / 4; }); });
    g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return { g, faces };
  }
  /* all twenty faces in one picture. glow: only the numbers, for the light they give off */
  const Z = 230, atlas = (color, glow) => canvas(Z * 5, Z * 4, x => {
    const c = new T.Color(color), h = c.getHSL({}), hsl = (s, l, a = 1) => `hsla(${h.h * 360},${s}%,${l}%,${a})`; x.fillStyle = glow ? '#000' : hsl(85, 15); x.fillRect(0, 0, Z * 5, Z * 4);
    if (!glow) for (let i = 0; i < 260; i++) { const X = noise(i, 1) * Z * 5, Y = noise(i, 2) * Z * 4, r = 20 + noise(i, 3) * 95, q = x.createRadialGradient(X, Y, 0, X, Y, r), l = 14 + noise(i, 4) * 34; q.addColorStop(0, hsl(90, l, .5)); q.addColorStop(1, hsl(90, l, 0)); x.fillStyle = q; x.fillRect(X - r, Y - r, r * 2, r * 2); }
    if (!glow) for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(255,236,190,${.08 + noise(i, 9) * .2})`; x.lineWidth = 1 + noise(i, 8) * 2.4; x.beginPath(); let X = noise(i, 5) * Z * 5, Y = noise(i, 6) * Z * 4; x.moveTo(X, Y); for (let k = 0; k < 5; k++) { X += (noise(i, 10 + k) - .5) * 130; Y += (noise(i, 20 + k) - .5) * 130; x.lineTo(X, Y); } x.stroke(); }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    for (let n = 1; n <= 20; n++) {
      const X = ((n - 1) % 5 + .5) * Z, Y = Math.floor((n - 1) / 5) * Z + Z * .575; x.strokeStyle = glow ? '#4a2c06' : '#e2b04a'; x.lineWidth = 3; x.beginPath(); for (let k = 0; k < 4; k++) { const a = -Math.PI / 2 + k * TAU / 3; x[k ? 'lineTo' : 'moveTo'](X + Math.cos(a) * Z * .385, Y + Math.sin(a) * Z * .385); } x.stroke();
      x.font = `900 ${Z * .31}px Georgia,"Times New Roman",serif`; if (!glow) { x.strokeStyle = '#2a1404'; x.lineWidth = 9; x.strokeText(n, X, Y); } const q = x.createLinearGradient(0, Y - Z * .15, 0, Y + Z * .15); q.addColorStop(0, glow ? '#ffd880' : '#fff4c8'); q.addColorStop(.5, glow ? '#ffb83a' : '#ffd35e'); q.addColorStop(1, glow ? '#c87a10' : '#d9962a'); x.fillStyle = q; x.fillText(n, X, Y); if (n === 6 || n === 9) x.fillRect(X - Z * .075, Y + Z * .135, Z * .15, Z * .024); /* tells 6 and 9 apart */
    }
  });
  /* a circle of runes with a seven-pointed star */
  const circle = () => canvas(512, 512, x => {
    x.translate(256, 256); x.strokeStyle = x.fillStyle = '#fff'; const q = x.createRadialGradient(0, 0, 0, 0, 0, 250); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.save(); x.fillStyle = q; x.fillRect(-256, -256, 512, 512); x.restore();
    for (const [r, w] of [[246, 5], [234, 2], [186, 3], [178, 1.5], [92, 2]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); } x.lineWidth = 2.5; x.beginPath(); for (let i = 0; i <= 7; i++) { const a = i * 3 / 7 * TAU; x[i ? 'lineTo' : 'moveTo'](Math.sin(a) * 178, -Math.cos(a) * 178); } x.stroke();
    /* runes: a stave with two or three strokes, drawn here because not every device has a font with runes */
    x.lineWidth = 3.4; x.lineCap = 'round'; for (let i = 0; i < 24; i++) { x.save(); x.rotate(i / 24 * TAU); x.translate(0, -210); x.beginPath(); x.moveTo(-3, -15); x.lineTo(-3, 15); for (let k = 0; k < 2 + i % 2; k++) { const y = -14 + Math.floor(noise(i, k) * 4) * 7, d = noise(i, k + 5) > .5 ? 8 : -8, o = noise(i, k + 9) > .75 ? -9 : 9; x.moveTo(-3, y); x.lineTo(-3 + o, y + d); if (noise(i, k + 13) > .6) x.lineTo(-3, y + d * 2 > 15 ? 15 : Math.max(-15, y + d * 2)); } x.stroke(); x.restore(); }
  });
  /* a dark room with a few bright windows: what gem and gold reflect */
  function room(ren) {
    const s = new T.Scene(), box = (c, k, x, y, z, w, h, d) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); }; s.add(new T.Mesh(new T.SphereGeometry(20, 16, 12), new T.MeshBasicMaterial({ color: '#141c30', side: T.BackSide })));
    box('#fff0d0', 7, 0, 9, 3, 8, .3, 4); box('#ffb45a', 5, -9, 2, 4, .3, 6, 3); box('#7ab8ff', 5, 9, 1, 3, .3, 7, 3); box('#ffffff', 5, 3, 4, 10, 2.4, 2.4, .3); box('#c890ff', 3, -4, -7, 5, 6, .3, 3); const g = new T.PMREMGenerator(ren), t = g.fromScene(s, .02).texture; g.dispose(); return t;
  }
  function stage(colors) {
    if (S !== null) return S;
    try {
      const ren = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' }); ren.outputEncoding = T.sRGBEncoding; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.15; ren.setClearColor(0, 0); ren.domElement.className = 'dgl';
      const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 60); cam.position.z = 12; scene.environment = room(ren); const key = new T.DirectionalLight('#fff2dc', 1.6); key.position.set(-2, 5, 7); scene.add(key);
      const { g, faces } = shape(), gold = new T.MeshStandardMaterial({ color: '#ffc04a', metalness: 1, roughness: .24, emissive: '#5a3000', emissiveIntensity: .35 }), runes = circle(), edges = [], add = T.AdditiveBlending;
      const p = g.attributes.position; for (let f = 0; f < 20; f++) for (let e = 0; e < 3; e++) { const a = new T.Vector3().fromBufferAttribute(p, f * 3 + e), b = new T.Vector3().fromBufferAttribute(p, f * 3 + (e + 1) % 3); if (!edges.some(([c, d]) => (c.distanceTo(a) < .01 && d.distanceTo(b) < .01) || (c.distanceTo(b) < .01 && d.distanceTo(a) < .01))) edges.push([a, b]); }
      const rod = new T.CylinderGeometry(.034, .034, 1, 8), knob = new T.SphereGeometry(.062, 12, 8), corners = []; for (const [a, b] of edges) for (const v of [a, b]) if (!corners.some(c => c.distanceTo(v) < .01)) corners.push(v);
      const dice = colors.map(color => {
        const die = new T.Group(), body = new T.MeshStandardMaterial({ map: atlas(color), emissiveMap: atlas(color, true), emissive: '#ffffff', emissiveIntensity: .5, metalness: .2, roughness: .16, envMapIntensity: 1.1 }), metal = gold.clone(); die.add(new T.Mesh(g, body));
        const rods = new T.InstancedMesh(rod, metal, 30), knobs = new T.InstancedMesh(knob, metal, 12), m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0); edges.forEach(([a, b], i) => { const d = b.clone().sub(a), l = d.length(); q.setFromUnitVectors(up, d.normalize()); rods.setMatrixAt(i, m.compose(a.clone().add(b).multiplyScalar(.5), q, new T.Vector3(1, l, 1))); }); corners.forEach((c, i) => knobs.setMatrixAt(i, m.makeTranslation(c.x, c.y, c.z))); const mark = new T.Mesh(new T.RingGeometry(.47, .565, 3, 1, Math.PI / 2), new T.MeshBasicMaterial({ color: '#fff0b0', transparent: true, blending: add, depthWrite: false, opacity: 0, toneMapped: false })); const fill = new T.Mesh(new T.CircleGeometry(.565, 3, Math.PI / 2), mark.material.clone()); fill.material.color.set(color); fill.position.z = -.008; mark.add(fill); die.add(mark); rods.frustumCulled = knobs.frustumCulled = false; die.add(rods, knobs); scene.add(die);
        const flat = (geo, map) => { const o = new T.Mesh(geo, new T.MeshBasicMaterial({ color, map, transparent: true, blending: add, depthWrite: false, opacity: 0, toneMapped: false })); scene.add(o); return o; }, dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(new Float32Array(DUST * 3), 3)); dg.setAttribute('color', new T.BufferAttribute(new Float32Array(DUST * 3), 3)); const dust = new T.Points(dg, new T.PointsMaterial({ size: .13, vertexColors: true, transparent: true, blending: add, depthWrite: false, map: canvas(32, 32, x => { const q = x.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 32, 32); }), toneMapped: false })); dust.frustumCulled = false; scene.add(dust);
        return { die, body, metal, mark, rune: flat(new T.PlaneGeometry(4.6, 4.6), runes), ring: flat(new T.RingGeometry(.93, 1, 48)), dust };
      });
      S = { ren, scene, cam, dice, faces };
    } catch (e) { S = false; } return S;
  }
  /* where a die is at part u of its throw: sideways and height, in die sizes */
  const path = (u, side, far) => { const e = ease(clamp1(u)); let y = 0; for (const [a, b, h] of HOPS) if (u >= a && u < b) { const s = (u - a) / (b - a); y = a ? h * (1 - (2 * s - 1) ** 2) : h * (1 - s * s); } return [side * far * (1 - e), y]; };
  /* host: the box over the cards that the roll fills. list: for each hero { box: where the die belongs on the screen, v: number, ms: length of the throw, win }. a: ms since the roll began, end: ms when it is decided */
  function draw(host, list, colors, a, end, still) {
    const s = stage(colors); if (!s) return; const { ren, cam } = s, W = host.clientWidth, H = host.clientHeight, k = Math.min(devicePixelRatio || 1, 1.5); if (ren.domElement.parentNode !== host) host.prepend(ren.domElement); if (s.w !== W || s.h !== H) { s.w = W; s.h = H; ren.setPixelRatio(k); ren.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); }
    const zero = ren.domElement.getBoundingClientRect(), unit = 2 * Math.tan(cam.fov * Math.PI / 360) * cam.position.z / H, done = a >= end, since = (a - end) / 1000, Q = new T.Quaternion(), M = new T.Matrix4(), X = new T.Vector3(), N = new T.Vector3();
    list.forEach((d, i) => {
      const o = s.dice[i], side = i ? 1 : -1, u = still ? 1 : clamp1(a / d.ms), R = d.box.width * .6 * unit, cx = (d.box.left - zero.left + d.box.width / 2 - W / 2) * unit, cy = (H / 2 - d.box.top + zero.top - d.box.height / 2) * unit, far = 9, [px, py] = path(u, side, far), pop = done && d.win && !still ? 1.2 + .28 * Math.max(0, 1 - since * 2.2) : done && d.win ? 1.2 : done ? 1 - .2 * clamp1(since * 2.5) : 1;
      const hot = u < 1 && a > d.ms * .58 && d.late ? clamp1((a / d.ms - .58) * 3) : 0; o.die.position.set(cx + px * R, cy + py * R, 0); o.die.scale.setScalar(R * pop * (1 + hot * .16)); o.die.visible = !still || done;
      /* the rolled face looks at the camera, its number upright */
      const f = s.faces.find(f => f.v === d.v); X.crossVectors(f.up, f.n); Q.setFromRotationMatrix(M.makeBasis(X, f.up, f.n)); /* a frame of light around the rolled face */ o.mark.quaternion.copy(Q); o.mark.position.copy(f.n).multiplyScalar(.81); o.mark.material.opacity = still ? 1 : u < 1 ? 0 : done && !d.win ? .15 : clamp1((a - d.ms) / 100) * (.8 + .2 * Math.sin(a / 130)); o.mark.children[0].material.opacity = o.mark.material.opacity * .5; Q.invert(); N.copy(cam.position).sub(o.die.position).normalize(); const face = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), N).multiply(Q);
      const left = (1 - u) ** (d.late ? 2 : 2.6), spin = new T.Quaternion().setFromAxisAngle(new T.Vector3(.5 + i * .3, -side, .35).normalize(), left * (d.late ? 19 : 14)); spin.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, .2, 0).normalize(), left * 8)); if (done && d.win && !still) spin.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(Math.sin(since * 2.3), Math.cos(since * 2.3), 0), .1)); o.die.quaternion.copy(spin.multiply(face));
      o.body.emissiveIntensity = done ? d.win ? 1.5 + Math.sin(since * 7) * .35 : .08 : .5 + hot * .9; const dim = done && !d.win ? 1 - .72 * clamp1(since * 2.5) : 1; o.body.color.setScalar(dim); o.metal.color.set('#ffc04a').multiplyScalar(dim); o.body.envMapIntensity = o.metal.envMapIntensity = 1.1 * dim;
      const r = o.rune; r.position.set(cx, cy, -1.4 * R); r.scale.setScalar(R * (done && d.win ? 1.12 + .5 * Math.max(0, 1 - since * 2.5) : 1)); r.rotation.z = side * (a / 1500 + (done && d.win ? since * 1.4 : 0)); r.material.opacity = done ? d.win ? .95 : .12 : clamp1(a / 200) * (.32 + hot * .4);
      /* a ring of light at every hit on the table */
      let hit = 1e9; if (!still) for (const [, b] of HOPS) if (u >= b) hit = a - b * d.ms; if (done && d.win && !still) hit = (a - end) * .6; o.ring.visible = hit < 280; o.ring.position.set(cx + path(clamp1((a - hit) / d.ms), side, far)[0] * R, cy, -.6 * R); o.ring.scale.setScalar(R * (1 + hit / 180)); o.ring.material.opacity = Math.max(0, 1 - hit / 280) * .8;
      /* gold dust along the way */
      const P = o.dust.geometry.attributes, c = new T.Color(); o.dust.visible = !still; for (let j = 0; j < DUST; j++) { const born = j / DUST * d.ms * .92, age = a - born, l = age >= 0 && age < 420 ? 1 - age / 420 : 0, [x, y] = path(born / d.ms, side, far), w = age / 420; P.position.setXYZ(j, cx + (x + (noise(j, 1) - .5) * (1.5 + w * 3)) * R, cy + (y + (noise(j, 2) - .5) * (1.5 + w * 2.4) - w * w * 1.1) * R, (.4 + noise(j, 3)) * R); c.set(j % 3 ? '#ffc850' : colors[i]).multiplyScalar(l * l); P.color.setXYZ(j, c.r, c.g, c.b); } P.position.needsUpdate = P.color.needsUpdate = true;
    });
    ren.render(s.scene, cam);
  }
  return { draw, stage };
})();
