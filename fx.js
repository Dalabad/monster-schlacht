'use strict';
// Attack visuals: weapon models in the heroes' real materials, soft particles, lightning, explosions.
const Fx = (() => {
  const MAX = 700, R = Math.random; let world, sets = [], lights = [], decals = [], strikes = [], rich = 1, wmat, wgeo = {}, wave, H = { value: 600 };
  /* four soft pictures in one texture: smoke, glow, spark, flame */
  function atlasTex() {
    const c = document.createElement('canvas'), N = 128; c.width = c.height = N * 2; const x = c.getContext('2d'); const blob = (cx, cy, r, a, col = '255,255,255') => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
    for (let i = 0; i < 34; i++) { const a = hash(i, 1) * 6.28, d = Math.sqrt(hash(i, 2)) * 34, s = 150 + Math.floor(hash(i, 3) * 105); blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 12 + hash(i, 4) * 16, .3, `${s},${s},${s}`); }
    blob(192, 64, 62, 1); blob(192, 64, 24, 1);
    x.save(); x.translate(64, 192); x.scale(1, .13); blob(0, 0, 60, 1); blob(0, 0, 40, 1); x.restore();
    for (let i = 0; i < 26; i++) { const a = hash(i, 11) * 6.28, d = hash(i, 12) * 34; blob(192 + Math.cos(a) * d, 192 + Math.sin(a) * d, 9 + hash(i, 13) * 17, .42); } blob(192, 192, 30, .8);
    const t = new THREE.CanvasTexture(c); t.flipY = false; return t;
  }
  function system(map, add) {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(MAX * 3), col4 = new Float32Array(MAX * 4), dat = new Float32Array(MAX * 3); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('col4', new THREE.BufferAttribute(col4, 4)); g.setAttribute('dat', new THREE.BufferAttribute(dat, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: map }, H }, vertexShader: 'attribute vec4 col4;attribute vec3 dat;varying vec4 vC;varying vec2 vD;uniform float H;void main(){vC=col4;vD=dat.yz;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(dat.x*H/max(.3,-p.z),420.);}', fragmentShader: 'varying vec4 vC;varying vec2 vD;uniform sampler2D map;void main(){vec2 p=gl_PointCoord-.5;float c=cos(vD.x),s=sin(vD.x);p=mat2(c,s,-s,c)*p+.5;if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)discard;vec2 k=vec2(mod(vD.y,2.),floor(vD.y/2.));vec4 t=texture2D(map,(p+k)*.5);gl_FragColor=vec4(vC.rgb*t.rgb,t.a*vC.a);}' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = add ? 4 : 3; world.add(o); return { o, g, pos, col4, dat, l: [] };
  }
  const cc = {}, rgb = c => cc[c] ||= new THREE.Color(c);
  // o: velocity v, start/end size s/e, life l, colour c to c2, alpha a, gravity g, drag d, picture k (0 smoke, 1 glow, 2 spark, 3 flame), add
  function puff(x, y, z, o) { const S = sets[o.add ? 1 : 0]; if (S.l.length >= MAX) S.l.shift(); const v = o.v || [0, 0, 0]; S.l.push({ x, y, z, vx: v[0], vy: v[1], vz: v[2], s: o.s, e: o.e ?? o.s, l: o.l, L: o.l, c: rgb(o.c), c2: rgb(o.c2 || o.c), a: o.a ?? 1, g: o.g || 0, d: o.d || 0, k: o.k || 0, r: o.r ?? R() * 6.28, w: o.w ?? (R() - .5) * 2 }); }
  const many = (n, f) => { n *= rich; for (let i = 0; i < n; i++) if (n - i >= 1 || R() < n - i) f(i); }, any = v => (R() - .5) * 2 * v;
  function flash(x, y, z, c, power, l = .16) { const q = lights.reduce((a, b) => a.t < b.t ? a : b, lights[0]); if (!q) return; q.o.position.set(x, y, z); q.o.color.set(c); q.p = power; q.t = q.T = l; }
  function sparks(x, y, z, n, c = '#ffd68a', v = 7) { many(n, () => puff(x, y, z, { v: [any(v), 1 + R() * v, any(v)], s: .34 + R() * .3, e: .08, l: .25 + R() * .3, c, c2: '#ff6a1e', g: 16, d: 1, k: 2, add: 1 })); }
  function dust(x, y, z, n, v = 2, c = '#b79a86', s = .7) { many(n, () => puff(x + any(.4), y + .15, z + any(.4), { v: [any(v), .5 + R() * 1.2, any(v)], s, e: s * 2.4, l: .5 + R() * .5, c, a: .5, d: 2.2 })); }
  function explode(x, y, z, r) {
    puff(x, y + .6, z, { s: r * 2.6, e: r * 3.4, l: .13, c: '#fff3cf', k: 1, add: 1, a: .95 }); flash(x, y + 1.6, z, '#ffa04a', 3.2, .28);
    many(12, () => { const a = R() * 6.28, q = R() * r * .55; puff(x + Math.cos(a) * q, y + .3 + R() * r * .35, z + Math.sin(a) * q, { v: [Math.cos(a) * r * 1.5, 1 + R() * r * .9, Math.sin(a) * r * 1.5], s: r * .5, e: r * 1.05, l: .26 + R() * .24, c: '#ffd070', c2: '#e03a08', a: .85, d: 3.5, k: 3, add: 1 }); });
    many(11, () => { const a = R() * 6.28; puff(x + Math.cos(a) * r * .4, y + .5, z + Math.sin(a) * r * .4, { v: [Math.cos(a) * r * .9, 1.4 + R() * 2.2, Math.sin(a) * r * .9], s: r * .5, e: r * 1.35, l: .7 + R() * .7, c: '#5b4b50', c2: '#9a9096', a: .55, d: 2 }); });
    sparks(x, y + .5, z, 14, '#ffe6a0', 4 + r * 2); scorch(x, y, z, r * .75);
  }
  function scorch(x, y, z, r) { const d = decals.reduce((a, b) => a.t < b.t ? a : b); d.m.position.set(x, y + .07, z); d.m.rotation.y = R() * 6.28; d.m.scale.setScalar(r); d.t = 3.5; d.m.visible = true; }
  /* jagged lightning through a list of points, with side branches */
  function lightning(pts) {
    const p = [], c = [], up = V(0, 1, 0), D = V(0, 0, 0), S = V(0, 0, 0), quad = (a, b, w, k, k2) => { D.copy(b).sub(a).normalize(); for (const u of [up, V(1, 0, 0)]) { S.crossVectors(D, u).normalize().multiplyScalar(w); const q = [[a, 1], [b, 1], [b, -1], [a, 1], [b, -1], [a, -1]]; for (const [v, s] of q) p.push(v.x + S.x * s, v.y + S.y * s, v.z + S.z * s); for (const e of [0, 1, 1, 0, 1, 0]) c.push(...(e ? k2 : k)); } };
    const arc = (a, b, n, j, w) => { let q = a.clone(); for (let i = 1; i <= n; i++) { const t = b.clone().sub(a).multiplyScalar(i / n).add(a); if (i < n) t.add(V(any(j), any(j), any(j))); quad(q, t, w * 4.5, [.13, .11, .34], [.13, .11, .34]); quad(q, t, w, [.95, .92, 1], [.95, .92, 1]); if (n > 4 && R() < .3 * rich) { const e = t.clone().add(V(any(1.6), any(1.2), any(1.6))); quad(t, e, w * .5, [.6, .55, 1], [0, 0, 0]); } q = t; } };
    for (let i = 1; i < pts.length; i++) { arc(pts[i - 1], pts[i], Math.max(5, Math.min(12, Math.round(pts[i].distanceTo(pts[i - 1]) * 1.1))), .42, .045); const e = pts[i]; puff(e.x, e.y, e.z, { s: 2.2, e: .6, l: .2, c: '#cbbcff', k: 1, add: 1, a: .9 }); sparks(e.x, e.y, e.z, 4, '#e6deff', 5); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); const m = new THREE.Mesh(g, lightMat); m.frustumCulled = false; m.renderOrder = 5; world.add(m); strikes.push({ m, t: .2 }); const f = pts[1] || pts[0]; flash(f.x, f.y + 1, f.z, '#b9a8ff', 2.4, .2);
  }
  let lightMat;
  /* models: +z is forward */
  function models() {
    const S = () => new Shape(2), Z = PI / 2, out = {};
    { const s = S(); s.loft([[-.55, .022, .022], [.42, .022, .022]], 'wood', M(0, 0, 0, Z)); s.loft([[.36, .1, .1], [.42, .125, .125], [.5, .085, .085], [.53, .02, .02]], 'leather', M(0, 0, .0, Z)); s.loft([[.44, .085, .085], [.58, .095, .095], [.7, .055, .055], [.8, .006, .006]], 'wood', M(0, 0, 0, Z)); for (let i = 0; i < 3; i++) s.box(0, .075, -.44, .012, .13, .24, 'white', [.25, 0, 0]); s.box(.07, -.03, -.44, .13, .012, .24, 'white'); s.box(-.07, -.03, -.44, .13, .012, .24, 'white'); out.arrow = s.done(); }
    { const s = S(); s.loft([[-.85, .055, .045], [-.4, .042, .036], [.3, .045, .038], [.62, .05, .042]], 'wood', M(0, 0, 0, 0, 0, -Z)); s.loft([[-.86, .062, .055], [-.62, .06, .05]], 'leather', M(0, 0, 0, 0, 0, -Z)); for (const k of [1, -1]) s.loft([[0, .09, .055], [.16, .12, .035], [.36, .24, .012], [.42, .27, .002]], 'metal', M(.46, 0, 0, k * Z)); s.box(.46, 0, 0, .19, .14, .16, 'metal'); s.box(.46, .075, 0, .1, .02, .1, 'gold'); out.axe = s.done(); }
    { const s = S(); s.ball(0, 0, 0, .34, .34, .34, 'black'); s.loft([[-.045, .345, .345], [.045, .345, .345]], 'metal'); s.loft([[.3, .1, .1], [.4, .09, .09]], 'metal'); s.loft([[.38, .022, .022], [.5, .02, .02, .03], [.58, .018, .018, .08]], 'leather'); out.bomb = s.done(); }
    { const s = S(); s.loft([[-.8, .028, .028], [.35, .028, .028]], 'wood', M(0, 0, 0, Z)); s.loft([[.3, .05, .05], [.36, .05, .05]], 'gold', M(0, 0, 0, Z)); s.loft([[.34, .035, .035], [.5, .11, .03], [.78, .004, .004]], 'metal', M(0, 0, 0, Z)); for (const k of [-1, 1]) s.loft([[0, .03, .02], [.2, .004, .004]], 'metal', M(k * .06, 0, .5, -Z * .6, 0, k * .5)); out.harpoon = s.done(); }
    { const s = S(), a = M(0, 0, 0, 0, 0, Z); s.loft([[-1.05, .46, .46], [-.6, .5, .48], [0, .47, .5], [.55, .51, .49], [1.05, .46, .47]], 'wood', a); for (const k of [-1, 1]) { s.loft([[-.02, .42, .42], [.02, .42, .42]], 'white', M(k * 1.06, 0, 0, 0, 0, Z)); s.loft([[-.02, .29, .29], [.02, .29, .29]], 'leather', M(k * 1.07, 0, 0, 0, 0, Z)); s.loft([[-.02, .24, .24], [.02, .24, .24]], 'white', M(k * 1.08, 0, 0, 0, 0, Z)); } for (const [x, r] of [[-.5, .4], [.35, 2.4], [.7, 4.3]]) s.loft([[.4, .09, .09], [.68, .065, .065]], 'wood', M(x, 0, 0, r)); out.log = s.done(); }
    { const s = S(); s.ball(0, 0, .02, .13, .12, .13, 'leather'); for (const [z, r, c] of [[-.12, .135, 'gold'], [-.2, .13, 'black'], [-.28, .11, 'gold'], [-.35, .075, 'black']]) s.ball(0, -.01, z, r, r * .95, .07, c); s.ball(0, .01, .17, .095, .09, .08, 'black'); for (const k of [-1, 1]) { s.ball(k * .065, .03, .2, .035, .05, .04, 'glow'); s.ball(k * .2, .12, -.03, .17, .008, .075, 'white', [0, k * .35, k * .25]); s.loft([[0, .008, .008], [.12, .006, .006]], 'black', M(k * .04, .07, .2, .7, 0, -k * .3)); } s.loft([[0, .018, .018], [.1, .002, .002]], 'black', M(0, -.01, -.4, -Z)); out.bee = s.done(); }
    return out;
  }
  const wpool = {};
  function prop(k, s = 1) { const m = (wpool[k] ||= []).pop() || new THREE.Mesh(k === 'bubble' ? wgeo.bubble : wgeo[k], k === 'bubble' ? bubMat : wmat); m.fxk = k; m.rotation.set(0, 0, 0, 'YXZ'); m.scale.setScalar(s); m.castShadow = k !== 'bubble'; m.renderOrder = k === 'bubble' ? 2 : 0; world.add(m); return m; }
  const drop = m => { if (m?.parent) { m.parent.remove(m); wpool[m.fxk].push(m); } };
  let bubMat, arcGeo, arcMat; const arcs = [];
  function arc() { const m = arcs.pop() || new THREE.Mesh(arcGeo, arcMat); m.renderOrder = 4; world.add(m); return m; } const dropArc = m => { if (m?.parent) { world.remove(m); arcs.push(m); } };
  return {
    puff, many, any, sparks, dust, explode, lightning, flash, prop, drop, arc, dropArc, get waveMap() { return wave; }, sets,
    init(w, low) {
      world = w; rich = low ? .5 : 1; const t = atlasTex(); sets = [system(t, false), system(t, true)]; for (let i = 0; i < (low ? 1 : 2); i++) { const o = new THREE.PointLight('#ffffff', 0, 16, 1.6); world.add(o); lights.push({ o, t: 0, T: 1, p: 0 }); }
      wmat = realMat(HEROES[0]); wmat.metalness = 1; wmat.metalnessMap = wmat.roughnessMap; wgeo = models(); wgeo.bubble = new THREE.SphereGeometry(1, 22, 14);
      bubMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 N,P;void main(){N=normalize(mat3(modelMatrix)*normal);vec4 q=modelMatrix*vec4(position,1.);P=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: 'uniform float t;varying vec3 N,P;void main(){vec3 n=normalize(N),v=normalize(cameraPosition-P);float f=pow(1.-abs(dot(n,v)),2.2);vec3 film=.5+.5*cos(6.28*(f*1.3+n.y*.35+t*.15+vec3(0.,.33,.67)));vec3 c=mix(vec3(.55,.9,1.),film,.45);float s=pow(max(dot(n,normalize(normalize(vec3(45.,75.,30.))+v)),0.),90.)+.5*pow(max(dot(n,normalize(vec3(-.5,.4,-.3)+v)),0.),50.);gl_FragColor=vec4(c+s,clamp(.1+f*.85+s,0.,1.));}' });
      arcGeo = new THREE.RingGeometry(.84, 1.17, 14, 1, -1.05, 1.05).rotateX(PI / 2); const a = arcGeo.attributes.position, c = []; for (let i = 0; i < a.count; i++) { const k = Math.pow(1 - Math.abs(Math.atan2(a.getZ(i), a.getX(i))) / 1.05, 1.6) * .5; c.push(k * .85, k * .95, k); } arcGeo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); lightMat = arcMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const dc = document.createElement('canvas'); dc.width = dc.height = 128; let x = dc.getContext('2d'); for (let i = 0; i < 60; i++) { const q = hash(i, 41) * 6.28, d = hash(i, 42) * 40, r = 8 + hash(i, 43) * 20, g = x.createRadialGradient(64 + Math.cos(q) * d, 64 + Math.sin(q) * d, 0, 64 + Math.cos(q) * d, 64 + Math.sin(q) * d, r); g.addColorStop(0, 'rgba(26,16,20,.11)'); g.addColorStop(1, 'rgba(26,16,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } const dt = new THREE.CanvasTexture(dc), pg = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
      for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: dt, transparent: true, depthWrite: false })); m.visible = false; world.add(m); decals.push({ m, t: 0 }); }
      const wc = document.createElement('canvas'); wc.width = wc.height = 256; x = wc.getContext('2d'); const g = x.createRadialGradient(128, 128, 0, 128, 128, 127); [[0, 0], [.55, .02], [.82, .28], [.93, .95], [.965, 1], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, 256, 256); wave = new THREE.CanvasTexture(wc);
    },
    size(h, ratio) { H.value = h * ratio * .9; },
    step(dt, now) {
      bubMat.uniforms.t.value = now; for (const q of lights) { q.t = Math.max(0, q.t - dt); q.o.intensity = q.p * q.t / q.T; } for (const d of decals) if (d.t > 0) { d.t -= dt; d.m.material.opacity = Math.min(1, d.t); d.m.visible = d.t > 0; }
      strikes = strikes.filter(s => { s.t -= dt; s.m.visible = s.t > .13 || s.t < .1; if (s.t <= 0) { world.remove(s.m); s.m.geometry.dispose(); return false; } return true; });
      for (const S of sets) { let n = 0; S.l = S.l.filter(p => { p.l -= dt; if (p.l <= 0) return false; const k = 1 - Math.min(1, dt * p.d), u = 1 - p.l / p.L; p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt; S.pos[n * 3] = p.x; S.pos[n * 3 + 1] = p.y; S.pos[n * 3 + 2] = p.z; S.col4[n * 4] = p.c.r + (p.c2.r - p.c.r) * u; S.col4[n * 4 + 1] = p.c.g + (p.c2.g - p.c.g) * u; S.col4[n * 4 + 2] = p.c.b + (p.c2.b - p.c.b) * u; S.col4[n * 4 + 3] = p.a * Math.min(1, (1 - u) * 1.8) * Math.min(1, u * 12 + .3); S.dat[n * 3] = p.s + (p.e - p.s) * Math.sqrt(u); S.dat[n * 3 + 1] = p.r; S.dat[n * 3 + 2] = p.k; n++; return true; }); S.g.setDrawRange(0, n); for (const a of ['position', 'col4', 'dat']) S.g.attributes[a].needsUpdate = true; }
    },
    clear() { for (const S of sets) { S.l = []; S.g.setDrawRange(0, 0); } for (const d of decals) { d.t = 0; d.m.visible = false; } for (const s of strikes) { world.remove(s.m); s.m.geometry.dispose(); } strikes = []; for (const q of lights) { q.t = 0; q.o.intensity = 0; } }
  };
})();
