import * as THREE from 'three';
import { M, PI, V } from '../core/math.js';
import { CELLS, COLS, FUR, LEVELS, RC, REAL, ROWS, RR } from '../entities/heroTexture.js';

/* ---- shape builder ---- */
export class Shape {
  constructor(L, mix = 0) {
    this.L = L;
    this.mix = mix;
    this.p = [];
    this.u = [];
    this.i = [];
    this.f = [];
    this.real = mix && L < 2 ? new Shape(2) : null;
  }
  uv(cell, u, v) {
    if (this.L === 2) {
      const k = REAL.indexOf(cell),
        e = 2 / 256;
      this.u.push(
        ((k % RC) + e + u * (1 - 2 * e)) / RC,
        1 - (Math.floor(k / RC) + e + (1 - v) * (1 - 2 * e)) / RR,
      );
      return;
    }
    const k = CELLS.indexOf(cell),
      e = 0.5 / LEVELS[this.L].cell;
    this.u.push(
      ((k % COLS) + e + u * (1 - 2 * e)) / COLS,
      1 - (Math.floor(k / COLS) + e + (1 - v) * (1 - 2 * e)) / ROWS,
    );
  }
  // rings: [y, radiusX, radiusZ, offsetZ, offsetX] stacked along y
  loft(rings, cell, m = M(), sides) {
    if (this.real && REAL.includes(cell)) {
      this.real.loft(rings, cell, m, sides);
      return this;
    }
    const i0 = this.i.length,
      v0 = this.p.length / 3;
    const { sides: s0, sub } = LEVELS[this.L],
      n = sides ? Math.max(3, Math.round(sides * [0.8, 1, 1.8][this.L])) : s0;
    let r = rings.map((a) => [a[0], a[1], a[2], a[3] || 0, a[4] || 0]);
    if (sub && r.length > 2) {
      const o = [];
      for (let i = 0; i < r.length - 1; i++) {
        const a = r[Math.max(0, i - 1)],
          b = r[i],
          c = r[i + 1],
          d = r[Math.min(r.length - 1, i + 2)];
        for (let k = 0; k < sub; k++) {
          const t = k / sub;
          o.push(
            b.map((_, j) => {
              const v =
                0.5 *
                (2 * b[j] +
                  (c[j] - a[j]) * t +
                  (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
                  (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
              return j === 1 || j === 2 ? Math.max(0.002, v) : v;
            }),
          );
        }
      }
      o.push(r[r.length - 1]);
      r = o;
    }
    const y0 = r[0][0],
      y1 = r[r.length - 1][0],
      base = this.p.length / 3,
      v = V(0, 0, 0);
    r.forEach((q) => {
      for (let k = 0; k <= n; k++) {
        const a = (k / n - 0.5) * 2 * PI;
        v.set(Math.sin(a) * q[1] + q[4], q[0], Math.cos(a) * q[2] + q[3]).applyMatrix4(m);
        this.p.push(v.x, v.y, v.z);
        this.uv(cell, k / n, (q[0] - y0) / (y1 - y0 || 1));
      }
    });
    for (let j = 0; j < r.length - 1; j++)
      for (let k = 0; k < n; k++) {
        const a = base + j * (n + 1) + k,
          b = a + n + 1;
        this.i.push(a, a + 1, b, a + 1, b + 1, b);
      }
    for (const e of [0, 1]) {
      const q = r[e ? r.length - 1 : 0],
        c = this.p.length / 3,
        s = base + (e ? (r.length - 1) * (n + 1) : 0);
      v.set(q[4], q[0], q[3]).applyMatrix4(m);
      this.p.push(v.x, v.y, v.z);
      this.uv(cell, 0.5, e);
      for (let k = 0; k < n; k++) e ? this.i.push(s + k, s + k + 1, c) : this.i.push(s + k + 1, s + k, c);
    }
    if (this.mix === 2 && FUR[cell])
      this.f.push({
        i0,
        i1: this.i.length,
        v0,
        v1: this.p.length / 3,
        cell,
        n: n + 1,
        girth: 2 * PI * Math.max(...r.map((q) => (q[1] + q[2]) / 2)),
        y0,
        len: y1 - y0,
      });
    return this;
  }
  ball(x, y, z, rx, ry, rz, cell, rot = [0, 0, 0]) {
    if (this.real && REAL.includes(cell)) {
      this.real.ball(x, y, z, rx, ry, rz, cell, rot);
      return this;
    }
    const n = [3, 4, 14][this.L],
      r = [];
    for (let i = 0; i <= n; i++) {
      const a = -PI / 2 + (i / n) * PI;
      r.push([Math.sin(a) * ry, Math.max(0.001, Math.cos(a) * rx), Math.max(0.001, Math.cos(a) * rz)]);
    }
    const s = LEVELS[this.L].sub;
    LEVELS[this.L].sub = 0;
    this.loft(r, cell, M(x, y, z, ...rot), rx < 0.06 && this.L < 2 ? 6 : 0);
    LEVELS[this.L].sub = s;
    return this;
  }
  box(x, y, z, a, b, c, cell, rot = [0, 0, 0]) {
    if (this.real && REAL.includes(cell)) {
      this.real.box(x, y, z, a, b, c, cell, rot);
      return this;
    }
    const m = M(x, y, z, ...rot),
      v = V(0, 0, 0);
    for (const [n, s, t] of [
      [
        [0, 0, 1],
        [1, 0, 0],
        [0, 1, 0],
      ],
      [
        [0, 0, -1],
        [-1, 0, 0],
        [0, 1, 0],
      ],
      [
        [1, 0, 0],
        [0, 0, -1],
        [0, 1, 0],
      ],
      [
        [-1, 0, 0],
        [0, 0, 1],
        [0, 1, 0],
      ],
      [
        [0, 1, 0],
        [1, 0, 0],
        [0, 0, -1],
      ],
      [
        [0, -1, 0],
        [1, 0, 0],
        [0, 0, 1],
      ],
    ]) {
      const o = this.p.length / 3;
      for (const [e, f] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        v.set(
          ((n[0] + s[0] * e + t[0] * f) * a) / 2,
          ((n[1] + s[1] * e + t[1] * f) * b) / 2,
          ((n[2] + s[2] * e + t[2] * f) * c) / 2,
        ).applyMatrix4(m);
        this.p.push(v.x, v.y, v.z);
        this.uv(cell, (e + 1) / 2, (f + 1) / 2);
      }
      this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    return this;
  }
  done() {
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.i);
    if (!this.L) g = g.toNonIndexed();
    g.computeVertexNormals();
    return g;
  }
}
