import * as THREE from 'three';
import { FUR, RC, REAL, RR, rnd, setSeed } from '../entities/heroTexture.js';
import { picture } from './colors.js';

export let ENV = null; // sky reflections, set by scene.js

/* real materials: colour, roughness, metalness, bump and glow, painted at 256 px per part */
export function realMat(h) {
  const N = 256,
    mk = () => {
      const c = document.createElement('canvas');
      c.width = N * RC;
      c.height = N * RR;
      return c.getContext('2d');
    },
    C = mk(),
    S = mk(),
    B = mk(),
    E = mk();
  setSeed(5);
  E.fillStyle = '#000';
  E.fillRect(0, 0, N * RC, N * RR);
  REAL.forEach((name, k) => {
    const all = [C, S, B, E];
    all.forEach((x) => {
      x.save();
      x.beginPath();
      x.rect((k % RC) * N, Math.floor(k / RC) * N, N, N);
      x.clip();
      x.translate((k % RC) * N, Math.floor(k / RC) * N);
    });
    const f = (x, c) => {
        x.fillStyle = c;
        x.fillRect(0, 0, N, N);
      },
      ln = (x, c, a, b, d, e, w, o) => {
        x.globalAlpha = o;
        x.strokeStyle = c;
        x.lineWidth = w;
        x.beginPath();
        x.moveTo(a, b);
        x.lineTo(d, e);
        x.stroke();
        x.globalAlpha = 1;
      },
      dot = (x, c, a, b, r, o) => {
        x.globalAlpha = o;
        x.fillStyle = c;
        x.beginPath();
        x.arc(a, b, r, 0, 7);
        x.fill();
        x.globalAlpha = 1;
      };
    const srf = (rough, metal) => f(S, `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`);
    f(B, '#808080');
    if (name === 'metal' || name === 'gold') {
      const g = name === 'gold';
      f(C, g ? '#f0b64a' : '#e9e6e2');
      srf(g ? 0.26 : 0.3, 1);
      for (let i = 0; i < 260; i++) {
        const y = rnd() * N,
          x = rnd() * N,
          l = 20 + rnd() * 110;
        ln(C, rnd() > 0.5 ? '#ffffff' : g ? '#8a5a18' : '#66707e', x, y, x + l, y + rnd() * 4 - 2, 0.7, 0.22);
        ln(S, rnd() > 0.5 ? 'rgb(0,150,255)' : 'rgb(0,40,255)', x, y, x + l, y, 1, 0.4);
      }
      for (let i = 0; i < 26; i++) {
        const x = rnd() * N,
          y = rnd() * N,
          q = 2 + rnd() * 7;
        dot(C, g ? '#6a4212' : '#6b5a50', x, y, q, 0.3);
        dot(S, 'rgb(0,200,120)', x, y, q, 0.5);
        dot(B, '#606060', x, y, q, 0.5);
      }
    }
    if (name === 'wood') {
      f(C, '#6d4224');
      srf(0.62, 0);
      for (let i = 0; i < 90; i++) {
        const x = rnd() * N,
          w = rnd() * 3 + 0.5,
          c = rnd() > 0.4 ? '#4c2c18' : '#bb8450',
          a = 0.15 + rnd() * 0.35;
        for (const [q, k2] of [
          [C, c],
          [B, '#404040'],
        ]) {
          q.globalAlpha = a;
          q.strokeStyle = k2;
          q.lineWidth = w;
          q.beginPath();
          for (let y = 0; y <= N; y += 16) q.lineTo(x + Math.sin(y * 0.035 + i) * 4, y);
          q.stroke();
          q.globalAlpha = 1;
        }
      }
      for (let i = 0; i < 3; i++) {
        const x = rnd() * N,
          y = rnd() * N;
        for (let q = 12; q > 2; q -= 3) {
          dot(C, q % 2 ? '#3a2010' : '#7a4a2a', x, y, q, 0.6);
        }
      }
    }
    if (name === 'leather') {
      f(C, '#5e321a');
      srf(0.5, 0);
      for (let i = 0; i < 1500; i++) {
        const x = rnd() * N,
          y = rnd() * N,
          q = 1 + rnd() * 3.4;
        dot(C, rnd() > 0.5 ? '#5a3018' : '#a06a40', x, y, q, 0.22);
        dot(B, rnd() > 0.5 ? '#b0b0b0' : '#505050', x, y, q, 0.4);
      }
      for (const y of [22, N - 22])
        for (let x = 4; x < N; x += 14) {
          ln(C, '#e9c48a', x, y, x + 8, y, 3, 1);
          ln(B, '#ffffff', x, y, x + 8, y, 3, 0.8);
        }
      for (let i = 0; i < 18; i++) {
        const x = rnd() * N,
          y = rnd() * N;
        ln(C, '#c49468', x, y, x + rnd() * 40 - 20, y + rnd() * 20, 1, 0.5);
      }
    }
    if (name === 'glow') {
      const c = { owl: '#b7a0ff', hare: '#b6ff78', coon: '#59d4ff', penguin: '#8fe4ff' }[h.id] || '#ffe28a';
      f(C, c);
      srf(0.06, 0);
      f(E, c);
      E.globalAlpha = 0.55;
      E.fillStyle = '#000';
      E.fillRect(0, 0, N, N);
      E.globalAlpha = 1;
      for (let i = 0; i < 14; i++) ln(C, '#ffffff', rnd() * N, rnd() * N, rnd() * N, rnd() * N, 1.5, 0.4);
    }
    if (name === 'black') {
      f(C, '#1c1519');
      srf(0.24, 0);
      for (let i = 0; i < 700; i++) dot(B, rnd() > 0.5 ? '#a0a0a0' : '#606060', rnd() * N, rnd() * N, 2, 0.5);
    }
    if (name === 'white') {
      f(C, '#f4efe6');
      srf(0.7, 0);
      for (let i = 0; i < 200; i++) {
        const y = rnd() * N;
        ln(C, '#c9bfae', 0, y, N, y + 6, 0.8, 0.3);
      }
    }
    if (name === 'eye') {
      f(C, '#f4efe9');
      srf(0.05, 0);
      for (let i = 0; i < 26; i++) {
        const a = rnd() * 6.28;
        ln(
          C,
          '#d08a80',
          N / 2 + Math.cos(a) * 56,
          N / 2 + Math.sin(a) * 110,
          N / 2 + Math.cos(a) * 34,
          N / 2 + Math.sin(a) * 84,
          1,
          0.3,
        );
      }
      const ir = {
        fox: ['#5fae3c', '#234d18'],
        bear: ['#8a5228', '#3a1c0a'],
        otter: ['#4a90cc', '#173a5e'],
        owl: ['#ffb21e', '#a34e06'],
        hare: ['#a8622e', '#4a2008'],
        coon: ['#e39a26', '#6e3c08'],
        frog: ['#f0c02c', '#8a5606'],
        badger: ['#8a5a30', '#351a0a'],
        hog: ['#4a86c8', '#16305a'],
        squirrel: ['#6f9c40', '#2a4210'],
        penguin: ['#48b4dc', '#0e4460'],
        mole: ['#6a4a3a', '#2a1810'],
      }[h.id];
      const x = C;
      x.translate(N / 2, N / 2);
      x.scale(1, 2.65);
      const R = h.id === 'owl' ? 36 : 32;
      const g = x.createRadialGradient(0, 0, 4, 0, 0, R);
      g.addColorStop(0, ir[0]);
      g.addColorStop(0.72, ir[0]);
      g.addColorStop(1, ir[1]);
      x.fillStyle = '#120a0c';
      x.beginPath();
      x.arc(0, 0, R + 2, 0, 7);
      x.fill();
      x.fillStyle = g;
      x.beginPath();
      x.arc(0, 0, R, 0, 7);
      x.fill();
      for (let i = 0; i < 110; i++) {
        const a = rnd() * 6.28,
          r1 = 12 + rnd() * 8;
        ln(
          x,
          i % 2 ? '#fff2c0' : ir[1],
          Math.cos(a) * r1,
          Math.sin(a) * r1,
          Math.cos(a) * R * 0.95,
          Math.sin(a) * R * 0.95,
          0.6,
          0.4,
        );
      }
      x.fillStyle = '#070406';
      x.beginPath();
      x.ellipse(
        0,
        0,
        h.id === 'fox' ? 8 : h.id === 'frog' ? 22 : 14,
        h.id === 'fox' ? 17 : h.id === 'frog' ? 9 : 14,
        0,
        0,
        7,
      );
      x.fill();
    }
    all.forEach((x) => x.restore());
  });
  const T = (x, painted) => {
    const t = painted ? picture(x.canvas) : new THREE.CanvasTexture(x.canvas);
    t.anisotropy = 4;
    return t;
  };
  return new THREE.MeshStandardMaterial({
    map: T(C, true),
    roughnessMap: T(S),
    bumpMap: T(B),
    bumpScale: 0.5, // looks right at the distance of the menu and of a run
    emissiveMap: T(E),
    emissive: '#ffffff',
    roughness: 1,
    metalness: 0,
    envMap: ENV,
    envMapIntensity: 0.8,
  });
}

/* fur: thin see-through layers grown from the low poly skin */
const SHELLS = 12;

export function furGeo(g, list) {
  const P = g.attributes.position,
    N = g.attributes.normal,
    U = g.attributes.uv,
    I = g.index.array,
    p = [],
    n = [],
    u = [],
    f = [],
    idx = [];
  for (let k = 1; k <= SHELLS; k++)
    for (const a of list) {
      const o = p.length / 3 - a.v0,
        sh = k / SHELLS,
        len = FUR[a.cell];
      for (let v = a.v0; v < a.v1; v++) {
        p.push(P.getX(v), P.getY(v), P.getZ(v));
        n.push(N.getX(v), N.getY(v), N.getZ(v));
        u.push(U.getX(v), U.getY(v));
        const q = v - a.v0,
          col = (q % a.n) / (a.n - 1),
          row = Math.floor(q / a.n) / Math.max(1, Math.floor((a.v1 - a.v0) / a.n) - 1);
        const face = a.cell === 'head' && Math.abs(col - 0.5) < 0.2 && row > 0.15 && row < 0.75;
        f.push(col * a.girth, row * a.len, sh, len * (face ? 0.18 : 1));
      }
      for (let i = a.i0; i < a.i1; i++) idx.push(I[i] + o);
    }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  b.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  b.setAttribute('fu', new THREE.Float32BufferAttribute(f, 4));
  b.setIndex(idx);
  return b;
}

export function furMat(map) {
  const m = new THREE.MeshLambertMaterial({ map });
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'attribute vec4 fu;varying vec3 vF;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed=position+normal*fu.z*fu.w-vec3(0.,fu.z*fu.z*fu.w*.7,0.);vF=fu.xyz;',
      );
    s.fragmentShader =
      'varying vec3 vF;float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\nvec2 q=vF.xy*95.;vec2 c=floor(q);float h=hs(c);vec2 w=fract(q)-.5-(vec2(hs(c+3.),hs(c+7.))-.5)*.4;if(h<vF.z*.92||length(w)>.62*(1.-vF.z)+.12)discard;diffuseColor.rgb*=pow((.62+.62*vF.z)*(.86+.28*hs(c+11.)),2.2);',
      );
  };
  return m;
}

/* an angular river stone, about 1 unit wide */
let stoneGeo, stoneMat;

export function stone(size) {
  if (!stoneGeo) {
    stoneGeo = new THREE.IcosahedronGeometry(0.5, 0);
    const a = stoneGeo.attributes.position,
      c = [],
      tones = ['#7d8198', '#666a82', '#8b8fa5', '#70748b'].map((k) => new THREE.Color(k));
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i),
        y = a.getY(i),
        z = a.getZ(i),
        q = Math.sin(Math.round(x * 90) * 1.3 + Math.round(y * 90) * 2.1 + Math.round(z * 90) * 0.7),
        f = 1 + q * 0.17,
        t = tones[Math.floor(i / 3) % 4];
      a.setXYZ(i, x * f * 1.12, y * f * 0.84, z * f);
      c.push(t.r, t.g, t.b);
    }
    stoneGeo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    stoneGeo.computeVertexNormals();
    stoneMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.8,
      metalness: 0,
      envMap: ENV,
      envMapIntensity: 0.1,
    });
  }
  const m = new THREE.Mesh(stoneGeo, stoneMat);
  m.scale.setScalar(size);
  m.castShadow = true;
  return m;
}

export function setENV(value) {
  return (ENV = value);
}
