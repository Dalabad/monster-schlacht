import * as THREE from 'three';
import { mix, picture, raw, tone } from '../render/colors.js';

// The dice roll for a card that both heroes want: two twenty-sided low-poly dice in the colours of the heroes, in the style of the cards: flat faces, chunky numbers, a hexagon emblem behind each.
// Everything is a function of the time since the roll began, so both devices show the same roll. The rolled face always ends up facing the viewer.
export const Dice = (() => {
  const TAU = Math.PI * 2,
    HOPS = [
      [0, 0.31, 2.1],
      [0.31, 0.53, 1.05],
      [0.53, 0.7, 0.45],
      [0.7, 0.84, 0.15],
    ],
    DUST = 90;
  let S =
    null; /* the stage: made for the first roll, then kept. false: this device cannot draw it, the numbers are shown as text anyway */
  const ease = (u) => 1 - (1 - u) ** 3,
    clamp1 = (v) => Math.max(0, Math.min(1, v)),
    noise = (i, k) => {
      const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
  const canvas = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'));
    const t = picture(c);
    t.anisotropy = 4;
    return t;
  };
  /* the numbers 1 to 20 on the faces, opposite faces add up to 21 */
  const ORDER = [20, 8, 14, 2, 17, 5, 11, 6, 3, 9];
  function shape() {
    const g = new THREE.IcosahedronGeometry(1, 0),
      p = g.attributes.position,
      uv = new Float32Array(120),
      faces = [],
      v = (i) => new THREE.Vector3().fromBufferAttribute(p, i);
    for (let f = 0; f < 20; f++) {
      const a = v(f * 3),
        n = a
          .clone()
          .add(v(f * 3 + 1))
          .add(v(f * 3 + 2))
          .normalize();
      faces.push({ n, up: a.clone().addScaledVector(n, -a.dot(n)).normalize(), v: 0 });
    }
    let k = 0;
    for (const f of faces)
      if (!f.v) {
        f.v = ORDER[k++];
        faces.find((o) => o.n.dot(f.n) < -0.99).v = 21 - f.v;
      }
    faces.forEach((f, i) => {
      const c = (f.v - 1) % 5,
        r = Math.floor((f.v - 1) / 5);
      [
        [0.5, 0.95],
        [0.06, 0.188],
        [0.94, 0.188],
      ].forEach(([x, y], j) => {
        uv[i * 6 + j * 2] = (c + x) / 5;
        uv[i * 6 + j * 2 + 1] = 1 - (r + 1 - y) / 4;
      });
    });
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return { g, faces };
  }
  /* all twenty faces in one picture: each face in its own shade of the hero's colour, with a lighter rim, like the low-poly things in the game */
  const FONT = '"Londrina Solid",Impact,sans-serif',
    shade = (c, t) => {
      /* t below 0: towards a dark tone of the colour, above 0: towards white */ const k = new THREE.Color(c),
        h = k.getHSL({}, THREE.SRGBColorSpace);
      return (
        '#' +
        mix(
          k,
          t < 0
            ? new THREE.Color().setHSL(h.h, h.s * 0.7, 0.13, THREE.SRGBColorSpace)
            : new THREE.Color('#fff'),
          Math.abs(t),
        ).getHexString()
      );
    },
    /* a colour in the pictures on the dice, deeper than on the cards, because the light in front of the dice is strong */
    ink = (c, t = 0) => {
      const k = new THREE.Color(shade(c, t));
      return '#' + k.setRGB(tone(k.r), tone(k.g), tone(k.b)).getHexString();
    };
  const number = (x, n, X, Y, size, fill, line) => {
    x.font = `900 ${size}px ${FONT}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.lineJoin = 'round';
    if (line) {
      x.strokeStyle = line;
      x.lineWidth = size * 0.16;
      x.strokeText(n, X, Y + size * 0.05);
    }
    x.fillStyle = fill;
    x.fillText(n, X, Y);
    if (n === 6 || n === 9)
      x.fillRect(X - size * 0.2, Y + size * 0.46, size * 0.4, size * 0.08); /* tells 6 and 9 apart */
  };
  const Z = 230,
    tri = (x, X, Y, r) => {
      x.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = -Math.PI / 2 + (k * TAU) / 3;
        x[k ? 'lineTo' : 'moveTo'](X + Math.cos(a) * r, Y + Math.sin(a) * r);
      }
      x.closePath();
    };
  const atlas = (color) =>
    canvas(Z * 5, Z * 4, (x) => {
      x.fillStyle = ink(color, 0.4);
      x.fillRect(0, 0, Z * 5, Z * 4);
      for (let n = 1; n <= 20; n++) {
        const X = (((n - 1) % 5) + 0.5) * Z,
          Y = Math.floor((n - 1) / 5) * Z + Z * 0.575,
          q = x.createLinearGradient(0, Y - Z * 0.4, 0, Y + Z * 0.25),
          l = -0.3 + noise(n, 3) * 0.14;
        q.addColorStop(0, ink(color, l + 0.14));
        q.addColorStop(1, ink(color, l - 0.08));
        tri(x, X, Y, Z * 0.455);
        x.fillStyle = q;
        x.fill();
        number(x, n, X, Y, Z * 0.36, '#ffffff', ink(color, -0.85));
      }
    });
  /* the face that counts: bright, with a dark number and a golden rim */
  const plate = (canvas) => {
    const x = canvas.getContext('2d');
    return (n) => {
      x.clearRect(0, 0, 256, 256);
      tri(x, 128, 128, 126);
      x.fillStyle = ink('#ffc23c');
      x.fill();
      tri(x, 128, 128, 104);
      x.fillStyle = ink('#fffaf0');
      x.fill();
      number(x, n, 128, 130, 92, ink('#0b2530'));
    };
  };
  /* the emblem behind a die, the same hexagon as on the cards */
  const hexagon = (color) =>
    canvas(256, 256, (x) => {
      const hex = (r) => {
        x.beginPath();
        for (let i = 0; i < 6; i++)
          x[i ? 'lineTo' : 'moveTo'](
            128 + Math.cos((i * TAU) / 6) * r,
            128 + Math.sin((i * TAU) / 6) * r * 0.98,
          );
        x.closePath();
      };
      hex(120);
      x.fillStyle = ink(color, -0.95);
      x.fill();
      hex(114);
      x.strokeStyle = ink(color, -0.1);
      x.lineWidth = 7;
      x.stroke();
      const q = x.createRadialGradient(128, 110, 8, 128, 128, 104);
      q.addColorStop(0, ink(color, -0.45));
      q.addColorStop(1, ink(color, -0.85));
      hex(100);
      x.fillStyle = q;
      x.fill();
    });
  function stage(colors) {
    if (S !== null) return S;
    try {
      const ren = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      ren.setClearColor(0, 0);
      ren.domElement.className = 'dgl';
      const scene = new THREE.Scene(),
        cam = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
      cam.position.z = 12;
      scene.add(new THREE.HemisphereLight(raw('#e6f6ff'), raw('#4a5a80'), 0.85 * Math.PI));
      const key = new THREE.DirectionalLight(raw('#fff2e0'), 1.7 * Math.PI);
      key.position.set(-3, 6, 7);
      scene.add(key);
      const { g, faces } = shape(),
        edges = [],
        /* adds light without making the see-through canvas more solid */
        add = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor };
      const p = g.attributes.position;
      for (let f = 0; f < 20; f++)
        for (let e = 0; e < 3; e++) {
          const a = new THREE.Vector3().fromBufferAttribute(p, f * 3 + e),
            b = new THREE.Vector3().fromBufferAttribute(p, f * 3 + ((e + 1) % 3));
          if (
            !edges.some(
              ([c, d]) =>
                (c.distanceTo(a) < 0.01 && d.distanceTo(b) < 0.01) ||
                (c.distanceTo(b) < 0.01 && d.distanceTo(a) < 0.01),
            )
          )
            edges.push([a, b]);
        }
      const rod = new THREE.CylinderGeometry(0.03, 0.03, 1, 6),
        knob = new THREE.IcosahedronGeometry(0.05, 0),
        corners = [];
      for (const [a, b] of edges)
        for (const v of [a, b]) if (!corners.some((c) => c.distanceTo(v) < 0.01)) corners.push(v);
      const dice = colors.map((color) => {
        const die = new THREE.Group(),
          skin = atlas(color),
          shine = new THREE.CanvasTexture(
            skin.image,
          ) /* the same picture as amounts of light: the die glows a little */,
          body = new THREE.MeshLambertMaterial({
            map: skin,
            emissiveMap: shine,
            emissive: '#ffffff',
            emissiveIntensity: 0.2,
          }),
          rim = new THREE.Color(shade(color, 0.45)),
          metal = new THREE.MeshLambertMaterial({ color: rim });
        die.add(new THREE.Mesh(g, body));
        const rods = new THREE.InstancedMesh(rod, metal, 30),
          knobs = new THREE.InstancedMesh(knob, metal, 12),
          m = new THREE.Matrix4(),
          q = new THREE.Quaternion(),
          up = new THREE.Vector3(0, 1, 0);
        edges.forEach(([a, b], i) => {
          const d = b.clone().sub(a),
            l = d.length();
          q.setFromUnitVectors(up, d.normalize());
          rods.setMatrixAt(i, m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, l, 1)));
        });
        corners.forEach((c, i) => knobs.setMatrixAt(i, m.makeTranslation(c.x, c.y, c.z)));
        const face = document.createElement('canvas');
        face.width = face.height = 256;
        const pic = picture(face);
        pic.anisotropy = 4;
        const mark = new THREE.Mesh(
          new THREE.CircleGeometry(0.6, 3, Math.PI / 2),
          new THREE.MeshBasicMaterial({ map: pic, transparent: true, depthWrite: false, opacity: 0 }),
        );
        die.add(mark);
        rods.frustumCulled = knobs.frustumCulled = false;
        die.add(rods, knobs);
        scene.add(die);
        const flat = (geo) => {
            const o = new THREE.Mesh(
              geo,
              new THREE.MeshBasicMaterial({
                color,
                transparent: true,
                ...add,
                depthWrite: false,
                opacity: 0,
                toneMapped: false,
              }),
            );
            scene.add(o);
            return o;
          },
          dg = new THREE.BufferGeometry();
        dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3));
        dg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3));
        const dust = new THREE.Points(
          dg,
          new THREE.PointsMaterial({
            size: 0.13,
            vertexColors: true,
            transparent: true,
            ...add,
            depthWrite: false,
            map: canvas(32, 32, (x) => {
              const q = x.createRadialGradient(16, 16, 0, 16, 16, 16);
              q.addColorStop(0, '#fff');
              q.addColorStop(1, 'rgba(255,255,255,0)');
              x.fillStyle = q;
              x.fillRect(0, 0, 32, 32);
            }),
            toneMapped: false,
          }),
        );
        dust.frustumCulled = false;
        scene.add(dust);
        const badge = new THREE.Mesh(
          new THREE.PlaneGeometry(3.3, 3.3),
          new THREE.MeshBasicMaterial({
            map: hexagon(color),
            transparent: true,
            depthWrite: false,
            opacity: 0,
          }),
        );
        scene.add(badge);
        return {
          die,
          body,
          metal,
          rim,
          mark,
          write: plate(face),
          pic,
          badge,
          ring: flat(new THREE.RingGeometry(0.93, 1, 48)),
          dust,
        };
      });
      S = { ren, scene, cam, dice, faces };
    } catch (e) {
      S = false;
    }
    return S;
  }
  /* where a die is at part u of its throw: sideways and height, in die sizes */
  const path = (u, side, far) => {
    const e = ease(clamp1(u));
    let y = 0;
    for (const [a, b, h] of HOPS)
      if (u >= a && u < b) {
        const s = (u - a) / (b - a);
        y = a ? h * (1 - (2 * s - 1) ** 2) : h * (1 - s * s);
      }
    return [side * far * (1 - e), y];
  };
  /* host: the box over the cards that the roll fills. list: from left to right { die: 0 or 1, whose die it is, box: where the die belongs on the screen, v: number, ms: length of the throw, win }. a: ms since the roll began, end: ms when it is decided */
  function draw(host, list, colors, a, end, still) {
    const s = stage(colors);
    if (!s) return;
    const { ren, cam } = s,
      W = host.clientWidth,
      H = host.clientHeight,
      k = Math.min(devicePixelRatio || 1, 1.5);
    if (ren.domElement.parentNode !== host) host.prepend(ren.domElement);
    if (s.w !== W || s.h !== H) {
      s.w = W;
      s.h = H;
      ren.setPixelRatio(k);
      ren.setSize(W, H);
      cam.aspect = W / H;
      cam.updateProjectionMatrix();
    }
    const zero = ren.domElement.getBoundingClientRect(),
      unit = (2 * Math.tan((cam.fov * Math.PI) / 360) * cam.position.z) / H,
      done = a >= end,
      since = (a - end) / 1000,
      Q = new THREE.Quaternion(),
      M = new THREE.Matrix4(),
      X = new THREE.Vector3(),
      N = new THREE.Vector3();
    list.forEach((d, i) => {
      const o = s.dice[d.die],
        side = i ? 1 : -1,
        u = still ? 1 : clamp1(a / d.ms),
        R = d.box.width * 0.6 * unit,
        cx = (d.box.left - zero.left + d.box.width / 2 - W / 2) * unit,
        cy = (H / 2 - d.box.top + zero.top - d.box.height / 2) * unit,
        far = 9,
        [px, py] = path(u, side, far),
        pop =
          done && d.win && !still
            ? 1.2 + 0.28 * Math.max(0, 1 - since * 2.2)
            : done && d.win
              ? 1.2
              : done
                ? 1 - 0.2 * clamp1(since * 2.5)
                : 1;
      const hot = u < 1 && a > d.ms * 0.58 && d.late ? clamp1((a / d.ms - 0.58) * 3) : 0;
      o.die.position.set(cx + px * R, cy + py * R, 0);
      o.die.scale.setScalar(R * pop * (1 + hot * 0.16));
      o.die.visible = !still || done;
      /* the rolled face looks at the camera, its number upright */
      const f = s.faces.find((f) => f.v === d.v);
      X.crossVectors(f.up, f.n);
      Q.setFromRotationMatrix(M.makeBasis(X, f.up, f.n));
      if (o.v !== d.v) {
        o.v = d.v;
        o.write(d.v);
        o.pic.needsUpdate = true;
      }
      o.mark.quaternion.copy(Q);
      o.mark.position.copy(f.n).multiplyScalar(0.812);
      o.mark.material.opacity = still ? 1 : u < 1 ? 0 : clamp1((a - d.ms) / 90);
      Q.invert();
      N.copy(cam.position).sub(o.die.position).normalize();
      const face = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), N).multiply(Q);
      const left = (1 - u) ** (d.late ? 2 : 2.6),
        spin = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0.5 + i * 0.3, -side, 0.35).normalize(),
          left * (d.late ? 19 : 14),
        );
      spin.multiply(
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0.2, 0).normalize(), left * 8),
      );
      if (done && d.win && !still)
        spin.multiply(
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(Math.sin(since * 2.3), Math.cos(since * 2.3), 0),
            0.1,
          ),
        );
      o.die.quaternion.copy(spin.multiply(face));
      o.body.emissiveIntensity = done && d.win ? 0.32 + Math.sin(since * 7) * 0.1 : 0.2 + hot * 0.5;
      const dim = tone(done && !d.win ? 1 - 0.6 * clamp1(since * 2.5) : 1);
      o.body.color.setScalar(dim);
      o.mark.material.color.setScalar(dim);
      o.metal.color.copy(o.rim).multiplyScalar(dim);
      const r = o.badge;
      r.position.set(cx, cy, -1.4 * R);
      r.scale.setScalar(
        R *
          (still ? 1 : ease(clamp1(a / 220))) *
          (done && d.win ? 1.14 + 0.3 * Math.max(0, 1 - since * 2.5) : 1 + hot * 0.06),
      );
      r.material.opacity = done && !d.win ? 0.35 : 1;
      /* a ring of light at every hit on the table */
      let hit = 1e9;
      if (!still) for (const [, b] of HOPS) if (u >= b) hit = a - b * d.ms;
      if (done && d.win && !still) hit = (a - end) * 0.6;
      o.ring.visible = hit < 280;
      o.ring.position.set(cx + path(clamp1((a - hit) / d.ms), side, far)[0] * R, cy, -0.6 * R);
      o.ring.scale.setScalar(R * (1 + hit / 180));
      o.ring.material.opacity = Math.max(0, 1 - hit / 280) * 0.8;
      /* sparks along the way */
      const P = o.dust.geometry.attributes,
        c = new THREE.Color();
      o.dust.visible = !still;
      for (let j = 0; j < DUST; j++) {
        const born = (j / DUST) * d.ms * 0.92,
          age = a - born,
          l = age >= 0 && age < 420 ? 1 - age / 420 : 0,
          [x, y] = path(born / d.ms, side, far),
          w = age / 420;
        P.position.setXYZ(
          j,
          cx + (x + (noise(j, 1) - 0.5) * (1.5 + w * 3)) * R,
          cy + (y + (noise(j, 2) - 0.5) * (1.5 + w * 2.4) - w * w * 1.1) * R,
          (0.4 + noise(j, 3)) * R,
        );
        c.set(j % 3 ? colors[d.die] : '#ffffff').multiplyScalar(tone(l * l));
        P.color.setXYZ(j, c.r, c.g, c.b);
      }
      P.position.needsUpdate = P.color.needsUpdate = true;
    });
    ren.render(s.scene, cam);
  }
  return { draw, stage };
})();
