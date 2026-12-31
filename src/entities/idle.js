import { PI } from '../core/math.js';
import { butterfly, clod, props, puff, sleepZ } from '../effects/heroProps.js';
import { stone } from '../render/materials.js';

// What heroes do while they stand still: normal moves and funny ones, some shared, some for one animal only.
// Every move writes joint angles into P for the time t (seconds) and progress p (0..1). pose() eases towards them.
// S moves the whole hero: hop (up), sink (knees bend), spin (turn), tip (lie back), sit (0..1).
export const SIN = Math.sin,
  wave = (t, f, a = 1) => Math.sin(t * f * 2 * PI) * a,
  glide = (p, a, b) => {
    const u = Math.min(1, Math.max(0, (p - a) / (b - a)));
    return u * u * (3 - 2 * u);
  },
  during = (p, a, b, e = 0.06) => glide(p, a, a + e) * (1 - glide(p, b - e, b));

// both arms or legs at once; z points away from the body
export const both = (P, n, x, y = 0, z = 0) => {
  P[n + 'L'] = [x, -y, -z];
  P[n + 'R'] = [x, y, z];
};

const snore = (r, t, y, z) =>
  props(r, 'z', 3, sleepZ, (m, i) => {
    const u = (t * 0.45 + i / 3) % 1;
    m.position.set(0.2 + u * 0.25 + SIN(u * 9) * 0.05, y + u * 0.7, z);
    m.scale.setScalar(0.08 + 0.16 * SIN(u * PI));
  });

const MOVES = {
  /* ---- everyone, normal ---- */
  lookout: [
    3.4,
    (p, t, P) => {
      P.armL = [-2.15, 0.5, -0.35];
      P.foreL = [-1.5, 0, 0];
      P.head = [-0.05, SIN(p * 2 * PI) * 0.75, 0];
      P.body = [0.1, SIN(p * 2 * PI) * 0.3, 0];
    },
  ],
  stretch: [
    3,
    (p, t, P, S) => {
      const u = during(p, 0.05, 0.85, 0.2);
      both(P, 'arm', -2.9 * u, 0, 0.35);
      both(P, 'fore', -0.25);
      P.body = [-0.24 * u, 0, wave(t, 0.5, 0.12) * u];
      P.head = [-0.35 * u, 0, 0];
      S.hop = 0.03 * u;
      P.tail = [-0.5 * u, 0, 0];
    },
  ],
  scratch: [
    2.6,
    (p, t, P) => {
      P.armL = [-2.5, 0.2, -0.25];
      P.foreL = [-1.75 + wave(t, 4, 0.3), 0, 0];
      P.head = [0.12, 0.2, 0.28 + wave(t, 4, 0.04)];
    },
  ],
  tap: [
    3,
    (p, t, P) => {
      both(P, 'arm', -0.2, 0, 0.55);
      both(P, 'fore', -1.5);
      P.legR = [-0.3, 0, 0.1];
      P.shinR = [0.3 - Math.max(0, wave(t, 2.2)) * 0.4, 0, 0];
      P.head = [0.05, 0.35, wave(t, 2.2, 0.05)];
      P.body = [0, 0, 0.06];
    },
  ],
  /* ---- everyone, funny ---- */
  dance: [
    4.4,
    (p, t, P, S) => {
      const b = wave(t, 1),
        c = Math.abs(wave(t, 1));
      P.body = [0.05, b * 0.35, b * 0.2];
      P.head = [0, -b * 0.3, -b * 0.25];
      P.armL = [-1.7 - b * 0.9, 0, -0.5];
      P.armR = [-1.7 + b * 0.9, 0, 0.5];
      both(P, 'fore', -0.9);
      S.sink = 0.1 * c;
      P.tail = [0.2, -b * 0.8, 0];
      if (p > 0.72) S.spin = glide(p, 0.72, 0.95) * 2 * PI;
    },
  ],
  nap: [
    6,
    (p, t, P, S, r) => {
      const d = during(p, 0.03, 0.88, 0.16),
        jolt = during(p, 0.88, 1, 0.03);
      P.head = [0.6 * d + wave(t, 0.4, 0.08) * d - 0.3 * jolt, 0, 0.2 * d];
      P.body = [0.18 * d - 0.15 * jolt, 0, wave(t, 0.3, 0.1) * d];
      both(P, 'arm', -0.05 - 1.2 * jolt, 0, 0.1 + 0.9 * jolt);
      both(P, 'fore', -0.1 - 0.5 * jolt);
      S.hop = 0.22 * SIN((jolt * PI) / 2) * (p > 0.88 ? 1 : 0);
      if (d > 0.7) snore(r, t, 1.35, 0.1);
    },
  ],
  /* ---- Fenn ---- */
  sniff: [
    3.2,
    (p, t, P) => {
      P.head = [-0.45 + wave(t, 3.5, 0.06), SIN(p * 2 * PI) * 0.6, 0];
      P.body = [0.16, SIN(p * 2 * PI) * 0.2, 0];
      P.tail = [-0.2, wave(t, 1.5, 0.4), 0];
      both(P, 'arm', 0.35, 0, 0.25);
    },
  ],
  chase: [
    4.4,
    (p, t, P, S) => {
      const u = during(p, 0.08, 0.8, 0.1);
      S.spin = glide(p, 0.08, 0.8) * 6 * PI;
      S.sink = 0.12 * u;
      P.body = [0.4 * u, 0.5 * u, 0];
      P.head = [0.1, 1.05 * u, 0];
      P.tail = [0.1, -1.0 * u, 0];
      P.armL = [-1.2 * u, 0, -0.7];
      P.armR = [-1.1 * u, 0, 0.7];
      if (u > 0.5) {
        P.legL = [wave(t, 3, 0.6), 0, 0];
        P.legR = [-wave(t, 3, 0.6), 0, 0];
      }
      if (p > 0.82) {
        P.head = [0.1, 0, wave(t, 1.6, 0.35)];
        P.body = [0, 0, wave(t, 1.6, 0.2)];
      }
    },
  ],
  butterfly: [
    5,
    (p, t, P, S, r) => {
      const on = p > 0.4 && p < 0.8,
        a = t * 3;
      props(r, 'fly', 1, butterfly, (m) => {
        const far = on ? 0 : p <= 0.4 ? 1 - glide(p, 0, 0.4) : glide(p, 0.8, 1);
        m.position.set(
          SIN(a) * 0.8 * far,
          1.36 + far * (0.35 + SIN(a * 1.7) * 0.15),
          0.52 + Math.cos(a) * 0.4 * far,
        );
        m.rotation.y = SIN(a) * far;
        const f = SIN(t * (on ? 5 : 22)) * 0.9;
        m.children[0].rotation.z = f;
        m.children[1].rotation.z = -f;
      });
      const x = on ? 0 : SIN(a) * 0.5;
      P.head = [on ? 0.22 : -0.25, x, on ? wave(t, 0.8, 0.08) : 0];
      if (on) {
        both(P, 'arm', -0.3, 0, 0.8);
        both(P, 'fore', -0.4);
      }
      if (p > 0.8) {
        P.head = [-0.45, SIN(a) * 0.4, 0];
        P.armL = [-2.6, 0, -0.2];
        P.foreL = [-0.1 + wave(t, 3, 0.4), 0, 0];
      }
    },
  ],
  /* ---- Bruna ---- */
  backrub: [
    3.4,
    (p, t, P, S) => {
      P.body = [-0.12, 0, wave(t, 1.6, 0.13)];
      S.sink = 0.09 + wave(t, 1.6, 0.07);
      P.head = [-0.3, 0, -wave(t, 1.6, 0.15)];
      both(P, 'arm', 0.3, 0, 0.35);
      both(P, 'fore', -1.2);
    },
  ],
  belly: [
    3.6,
    (p, t, P) => {
      const b = wave(t, 2.4);
      P.armL = [-0.75 - Math.max(0, b) * 0.5, 0, 0.12];
      P.foreL = [-1.15, 0, 0.5];
      P.armR = [-0.2, 0, 0.35];
      P.foreR = [-0.4, 0, 0];
      P.body = [-0.18, 0, b * 0.05];
      P.head = [-0.15, 0, b * 0.1];
    },
  ],
  sitnap: [
    7,
    (p, t, P, S, r) => {
      const d = during(p, 0, 0.92, 0.1);
      S.sit = d;
      P.head = [0.5 * d + wave(t, 0.35, 0.1), 0, 0.25 * d];
      P.body = [0.1 * d + wave(t, 0.35, 0.05), 0, 0];
      both(P, 'arm', -0.35, 0, 0.15);
      both(P, 'fore', -0.6);
      if (d > 0.9) snore(r, t, 1.05, 0.15);
    },
  ],
  /* ---- Otto ---- */
  shake: [
    2.6,
    (p, t, P, S) => {
      const u = during(p, 0.15, 0.8, 0.1);
      P.body = [0.25 * u, wave(t, 5, 0.4) * u, 0];
      P.head = [0.15 * u, -wave(t, 5, 0.5) * u, 0];
      both(P, 'arm', -0.1, 0, 0.2 + 0.6 * u);
      S.sink = 0.07 * u;
      P.tail = [0, wave(t, 5, 0.9) * u, 0];
    },
  ],
  juggle: [
    5.4,
    (p, t, P, S, r) => {
      P.armL = [-0.85 + wave(t, 1.7, 0.25), 0, -0.15];
      P.armR = [-0.85 - wave(t, 1.7, 0.25), 0, 0.15];
      both(P, 'fore', -0.85);
      P.head = [-0.3, wave(t, 0.85, 0.2), 0];
      const fall = glide(p, 0.9, 1);
      props(
        r,
        'juggle',
        3,
        () => stone(0.17),
        (m, i) => {
          const u = (t * 0.85 + i / 3) % 1,
            h = (u * 2) % 1,
            side = u < 0.5 ? 1 : -1;
          m.position.set(side * (0.27 - h * 0.54), 0.88 + 4 * h * (1 - h) * 0.85 - fall * 0.8, 0.46);
          m.rotation.set(t * 6 + i, t * 4, i);
        },
      );
    },
  ],
  float: [
    6,
    (p, t, P, S) => {
      const d = during(p, 0, 0.93, 0.13);
      S.tip = d;
      S.hop = d * 0.06 + wave(t, 0.5, 0.03) * d;
      S.roll = wave(t, 0.5, 0.12) * d;
      P.armL = [-1.0, 0, 0.2];
      P.foreL = [-1.3 - Math.max(0, wave(t, 2.5)) * 0.4, 0, 0.3];
      P.armR = [-0.75 - Math.max(0, wave(t, 2.5)) * 0.3, 0, 0.05];
      P.foreR = [-1.25, 0, -0.3];
      P.head = [0.4 * d, 0, 0];
      P.legL = [-0.35 + wave(t, 1, 0.2), 0, -0.15];
      P.legR = [-0.35 - wave(t, 1, 0.2), 0, 0.15];
      P.tail = [0.9 * d, 0, 0];
    },
  ],
  /* ---- Juno ---- */
  preen: [
    3.4,
    (p, t, P) => {
      P.armL = [-0.5, 0, -1.0];
      P.foreL = [-0.5, 0, 0];
      P.head = [0.45 + wave(t, 3, 0.1), -1.1, 0];
      P.body = [0, -0.15, 0];
    },
  ],
  headturn: [
    4,
    (p, t, P) => {
      P.head = [0, glide(p, 0.1, 0.7) * 2 * PI, p > 0.74 ? wave(t, 1.4, 0.25) : 0];
      both(P, 'arm', 0, 0, 0.12);
    },
  ],
  hover: [
    4.2,
    (p, t, P, S) => {
      const u = during(p, 0.12, 0.7, 0.16),
        b = wave(t, 4.5);
      both(P, 'arm', 0, 0, 0.2 + (1.1 + b * 0.7) * u);
      both(P, 'fore', -0.2, 0, b * 0.3 * u);
      S.hop = u * (0.5 + wave(t, 1, 0.06));
      both(P, 'leg', 0.1 - wave(t, 2, 0.3) * u, 0, 0.08);
      P.head = [-0.15 * u, 0, 0];
      if (p > 0.7) {
        S.sink = 0.24 * during(p, 0.7, 0.84, 0.05);
        P.head = [0.1, 0, wave(t, 1.5, 0.3)];
      }
    },
  ],
  /* ---- Hazel ---- */
  thump: [
    2.8,
    (p, t, P) => {
      P.legR = [-0.35, 0, 0.06];
      P.shinR = [0.45 - Math.max(0, wave(t, 5)) * 0.7, 0, 0];
      P.head = [-0.1, SIN(p * 4 * PI) * 0.6, 0];
      P.body = [-0.06, 0, 0.05];
    },
  ],
  boxing: [
    4.2,
    (p, t, P, S) => {
      const b = wave(t, 1.9),
        l = Math.max(0, b) ** 2,
        q = Math.max(0, -b) ** 2,
        up = during(p, 0.8, 1, 0.08);
      P.armL = [-0.7 - l * 0.9, 0, 0.05];
      P.foreL = [-1.9 + l * 1.8, 0, 0];
      P.armR = [-0.7 - q * 0.9, 0, -0.05];
      P.foreR = [-1.9 + q * 1.8, 0, 0];
      P.body = [0.12, (q - l) * 0.4, 0];
      P.head = [0.1, (l - q) * 0.35, 0];
      S.hop = Math.abs(wave(t, 1.9)) * 0.07;
      if (up > 0.1) {
        both(P, 'arm', -2.9, 0, 0.3);
        both(P, 'fore', -0.2);
        P.head = [-0.25, 0, 0];
        S.hop = 0.2 * Math.abs(wave(t, 1.5));
      }
    },
  ],
  binky: [
    3.4,
    (p, t, P, S) => {
      const n = p * 3,
        h = n % 1,
        u = 4 * h * (1 - h),
        k = Math.floor(n) % 2 ? -1 : 1;
      S.hop = u * 0.5;
      S.sink = h < 0.12 || h > 0.9 ? 0.12 : 0;
      P.body = [0, k * 0.5 * u, k * 0.3 * u];
      P.head = [0, -k * 0.6 * u, 0];
      both(P, 'leg', 0.7 * u, 0, 0.12);
      both(P, 'shin', 0.6 * u);
      both(P, 'arm', -0.4 - u, 0, 0.5);
    },
  ],
  /* ---- Rocco ---- */
  polish: [
    3.4,
    (p, t, P) => {
      /* polishes the cannon */ P.armL = [-0.8 + wave(t, 2.5, 0.12), 0.3, 0.45];
      P.foreL = [-1.05 + wave(t, 2.5, 0.25), 0, 0.5];
      P.armR = [-0.25, 0, 0.05];
      P.foreR = [-0.55, 0, 0];
      P.head = [0.3, 0.4 + wave(t, 0.4, 0.1), wave(t, 1.2, 0.06)];
      P.body = [0.14, 0, 0];
    },
  ],
  sneak: [
    4.8,
    (p, t, P, S) => {
      const b = wave(t, 0.85),
        u = during(p, 0, 1, 0.08);
      S.sink = 0.15 * u;
      P.body = [0.38, 0, b * 0.05];
      P.head = [-0.25, p > 0.35 && p < 0.6 ? 0.95 : p >= 0.6 ? -0.95 : 0, 0];
      both(P, 'arm', -1.05, 0, 0.1);
      P.foreL = [-1.2 + b * 0.2, 0, 0];
      P.foreR = [-1.2 - b * 0.2, 0, 0];
      S.step = b * u;
      P.tail = [0.3, b * 0.5, 0];
    },
  ],
  misfire: [
    4.6,
    (p, t, P, S, r) => {
      const look = during(p, 0.04, 0.56, 0.1),
        bang = p > 0.56 ? 1 - glide(p, 0.6, 0.8) : 0;
      P.armR = [-1.35 * look - 0.4, 0, -0.1];
      P.foreR = [-1.0, 0, -0.25 * look];
      P.armL = [-1.0 * look, 0, -0.1];
      P.foreL = [-0.9, 0, 0.4 * look];
      P.head = [0.3 * look - 0.6 * bang, 0.3 * look, p > 0.72 ? wave(t, 2.5, 0.22) : wave(t, 0.8, 0.08)];
      P.body = [0.15 * look - 0.5 * bang, 0, 0];
      S.hop = bang * SIN(Math.min(1, (p - 0.56) / 0.1) * PI) * 0.3;
      if (p > 0.56)
        props(r, 'puff', 6, puff, (m, i) => {
          const u = (p - 0.56) / 0.44;
          m.position.set(
            SIN(i * 2.4) * u * 0.45,
            1.2 + u * (0.5 + (i % 3) * 0.2),
            0.42 + Math.cos(i * 2.4) * u * 0.35,
          );
          m.scale.setScalar(Math.max(0.001, 0.13 * SIN(Math.min(1, u * 1.1 + 0.15) * PI)));
          m.rotation.set(i, t, i);
        });
    },
  ],
  /* ---- Pip ---- */
  croak: [
    3,
    (p, t, P, S) => {
      const b = Math.max(0, wave(t, 1.3));
      P.head = [-0.25 - b * 0.15, 0, 0];
      P.body = [-0.1 - b * 0.06, 0, 0];
      both(P, 'arm', -0.15, 0, 0.5 + b * 0.12);
      both(P, 'fore', -1.3);
      S.sink = 0.05 * (1 - b);
    },
  ],
  leap: [
    3.6,
    (p, t, P, S) => {
      const n = p * 2,
        h = n % 1,
        u = h > 0.25 && h < 0.75 ? SIN(((h - 0.25) / 0.5) * PI) : 0;
      S.sink = h < 0.25 ? 0.32 * glide(h, 0, 0.2) : h > 0.72 ? 0.3 * (1 - glide(h, 0.75, 1)) : 0;
      S.hop = u * 0.95;
      both(P, 'arm', -0.3 - u * 2.1, 0, 0.25 + u * 0.3);
      both(P, 'leg', u * 0.35, 0, 0.16 + u * 0.2);
      both(P, 'shin', u * 0.3);
      P.head = [-0.2 * u, 0, 0];
      if (n > 1) S.spin = h > 0.25 && h < 0.75 ? glide(h, 0.25, 0.75) * 2 * PI : h >= 0.75 ? 2 * PI : 0;
    },
  ],
  snap: [
    4.6,
    (p, t, P, S, r) => {
      const got = p > 0.62,
        a = t * 3.4;
      props(r, 'fly', 1, butterfly, (m) => {
        m.visible = !got;
        m.position.set(SIN(a) * 0.5, 1.35 + SIN(a * 1.6) * 0.16, 0.8 + Math.cos(a) * 0.15);
        m.rotation.y = a;
        const f = SIN(t * 24) * 0.9;
        m.children[0].rotation.z = f;
        m.children[1].rotation.z = -f;
      });
      const lunge = during(p, 0.55, 0.68, 0.04);
      P.head = [got ? wave(t, 3, 0.1) : -0.15, got ? 0 : SIN(a) * 0.4, 0];
      P.body = [0.12 + lunge * 0.5, 0, 0];
      S.sink = 0.16 * (1 - lunge) * (got ? 0 : 1);
      if (p > 0.74) {
        P.armL = [-1.1, 0, 0.25];
        P.foreL = [-1.2 + wave(t, 1.6, 0.15), 0, 0.5];
        P.head = [-0.1, 0, 0.12];
      }
    },
  ],
  /* ---- Magda ---- */
  wipe: [
    3,
    (p, t, P) => {
      const u = during(p, 0.1, 0.8, 0.12);
      P.armL = [-2.3 * u, 0.3 * u, -0.45];
      P.foreL = [-1.35 * u, 0, wave(t, 1.3, 0.35) * u];
      P.head = [0.1 * u, 0.1, 0.12 * u];
      P.body = [0.08, 0, 0];
    },
  ],
  flex: [
    4.2,
    (p, t, P, S) => {
      const u = during(p, 0.06, 0.92, 0.12),
        b = Math.max(0, wave(t, 1.1));
      P.armL = [-0.3 * u, 0, -1.45 * u];
      P.foreL = [-0.3, 0, -1.7 * u - b * 0.3];
      P.head = [-0.05, -0.75 * u, 0.05];
      P.body = [-0.12 * u, 0, -0.08 * u];
      S.sink = 0.04 * b;
    },
  ],
  toes: [
    4,
    (p, t, P, S) => {
      /* the hammer lands on a foot */ const hit = p > 0.3,
        u = during(p, 0.32, 0.9, 0.06);
      P.armR = [hit ? -0.5 : -1.2 * glide(p, 0, 0.22), 0, 0.2];
      if (!hit) {
        P.body = [0.1, 0, 0];
        P.head = [0.3, 0, 0];
        return;
      }
      S.hop = Math.abs(wave(t, 1.7)) * 0.2 * u;
      P.legL = [-1.1 * u, 0, -0.1];
      P.shinL = [1.7 * u, 0, 0];
      P.armL = [-1.1 * u, 0, 0.1];
      P.foreL = [-0.8 * u, 0, 0];
      P.head = [-0.45 * u, wave(t, 2.6, 0.35) * u, 0];
      P.body = [0.12, 0, wave(t, 1.7, 0.1) * u];
    },
  ],
  /* ---- Iggy ---- */
  salute: [
    3.2,
    (p, t, P) => {
      const u = during(p, 0.05, 0.5, 0.1),
        q = during(p, 0.55, 0.98, 0.1);
      P.armR = [-1.2 * u - 0.2, 0, 0.15 - 0.1 * u];
      P.foreR = [-1.75 * u - 0.3, 0, 0];
      P.armL = [0.35 * q, 0, -0.3 - 0.5 * q];
      P.body = [0.65 * q, 0, 0];
      P.head = [0.25 * q - 0.08 * u, 0, 0];
    },
  ],
  fence: [
    4,
    (p, t, P, S) => {
      const b = Math.max(0, wave(t, 1.25)) ** 2,
        u = during(p, 0.04, 0.94, 0.1);
      P.body = [0.1 + b * 0.25, -0.55 * u, 0];
      P.head = [0, 0.5 * u, 0];
      P.armR = [-0.9 - b * 0.65, 0, 0.1];
      P.foreR = [-1.1 + b * 1.05, 0, 0];
      P.armL = [0.5 * u, 0, -1.5 * u];
      P.foreL = [-0.9, 0, -0.6];
      P.legR = [-0.35 - b * 0.45, 0, 0.05];
      P.legL = [0.35 + b * 0.15, 0, -0.08];
      P.shinR = [0.35 + b * 0.3, 0, 0];
      S.sink = 0.06 + b * 0.07;
    },
  ],
  curl: [
    4.4,
    (p, t, P, S) => {
      /* rolls up into a ball and peeks out */ const u = during(p, 0.05, 0.85, 0.1),
        peek = during(p, 0.42, 0.6, 0.05);
      S.sink = 0.36 * u;
      P.body = [1.0 * u, 0, wave(t, 6, 0.03) * u];
      P.head = [(0.75 - peek * 1.4) * u, peek * wave(t, 0.9, 0.5), 0];
      both(P, 'arm', -1.3 * u, 0, 0.1);
      both(P, 'fore', -1.6 * u);
    },
  ],
  /* ---- Tilda ---- */
  twitch: [
    2.8,
    (p, t, P) => {
      const k = Math.floor(p * 7),
        y = [0, 0.8, -0.6, 0.3, -0.9, 0.7, 0][Math.min(6, k)];
      P.head = [k % 2 ? -0.15 : 0.08, y, k % 3 ? 0.1 : -0.1];
      P.tail = [wave(t, 4, 0.12), wave(t, 3, 0.3), 0];
      P.armL = [-0.9, 0, 0.12];
      P.foreL = [-1.3, 0, 0.2];
    },
  ],
  nibble: [
    4.2,
    (p, t, P, S) => {
      P.armL = [-1.0, 0, 0.2];
      P.foreL = [-1.65 + wave(t, 7, 0.06), 0, 0.5];
      P.armR = [-0.55, 0, 0];
      P.foreR = [-1.0, 0, -0.2];
      P.head = [0.18 + wave(t, 7, 0.07), p > 0.5 && p < 0.62 ? 0.9 : 0, 0];
      S.sink = 0.1;
      P.body = [0.14, 0, 0];
      P.tail = [wave(t, 1.5, 0.1), 0, 0];
    },
  ],
  chasetail: [
    4,
    (p, t, P, S) => {
      const u = during(p, 0.06, 0.8, 0.1);
      S.spin = -glide(p, 0.06, 0.8) * 6 * PI;
      P.body = [0.3 * u, -0.5 * u, 0];
      P.head = [0.05, -1 * u, 0];
      P.tail = [0, 0.7 * u, 0.3 * u];
      P.armL = [-1.1 * u, 0, -0.5];
      P.legL = [wave(t, 3.4, 0.55) * u, 0, 0];
      P.legR = [-wave(t, 3.4, 0.55) * u, 0, 0];
      if (p > 0.82) {
        P.head = [0.12, 0, wave(t, 1.7, 0.32)];
        P.body = [0, 0, wave(t, 1.7, 0.16)];
      }
    },
  ],
  /* ---- Nils ---- */
  shiver: [
    2.8,
    (p, t, P, S) => {
      const b = wave(t, 9),
        u = during(p, 0.05, 0.9, 0.1);
      P.body = [0.1 * u, b * 0.05 * u, b * 0.03 * u];
      P.head = [0.18 * u, -b * 0.07 * u, 0];
      P.armL = [-0.55 * u, 0, 0.3 * u];
      P.foreL = [-1.2 * u, 0, 0.5 * u];
      S.sink = 0.05 * u;
    },
  ],
  waddle: [
    4,
    (p, t, P, S) => {
      const b = wave(t, 1.5),
        u = during(p, 0.02, 0.96, 0.08);
      P.body = [0, b * 0.12, b * 0.24 * u];
      P.head = [0, 0, -b * 0.16 * u];
      both(P, 'arm', 0, 0, 0.7 * u);
      S.step = b * 0.7 * u;
      S.spin = glide(p, 0.1, 0.9) * 2 * PI;
    },
  ],
  slide: [
    5,
    (p, t, P, S) => {
      /* slips on its own ice and stays down for a moment */ const w = during(p, 0.04, 0.3, 0.05),
        d = during(p, 0.3, 0.92, 0.07);
      S.tip = d * 0.96;
      S.hop = d * 0.05;
      S.spin = glide(p, 0.34, 0.8) * 4 * PI;
      both(P, 'arm', -wave(t, 3, 1.2) * w, 0, 0.3 + 0.9 * d + 0.4 * w);
      P.body = [0.25 * w * wave(t, 2.4), 0, 0];
      both(P, 'leg', -0.5 * d + wave(t, 1.8, 0.25) * d, 0, 0.15);
      P.head = [0.35 * d, 0, 0];
    },
  ],
  /* ---- Mo ---- */
  squint: [
    3.2,
    (p, t, P) => {
      P.body = [0.28, SIN(p * 2 * PI) * 0.3, 0];
      P.head = [-0.12, SIN(p * 2 * PI) * 0.7, 0.06];
      P.armL = [-1.9, 0.5, -0.3];
      P.foreL = [-1.35, 0, 0];
    },
  ],
  dig: [
    4.4,
    (p, t, P, S, r) => {
      const b = wave(t, 2.6),
        u = during(p, 0.05, 0.82, 0.1);
      S.sink = 0.3 * u;
      P.body = [0.75 * u, 0, b * 0.05];
      P.head = [0.05, 0, 0];
      P.armL = [(-1.1 + b * 0.5) * u, 0, 0.05];
      P.foreL = [-0.5 + b * 0.35, 0, 0];
      P.armR = [(-1.0 - b * 0.35) * u, 0, 0.1];
      if (u > 0.5)
        props(r, 'clod', 5, clod, (m, i) => {
          const q = (t * 1.6 + i / 5) % 1,
            s = i % 2 ? 1 : -1;
          m.position.set(s * (0.15 + q * 0.5), 0.08 + 2.6 * q * (1 - q), 0.5 - q * 1.3);
          m.scale.setScalar(0.07);
          m.rotation.set(q * 7, i, q * 5);
        });
      if (p > 0.85) P.head = [-0.3, wave(t, 1, 0.4), 0];
    },
  ],
  fuse: [
    4.8,
    (p, t, P, S, r) => {
      /* the fuse is shorter than expected */ const look = during(p, 0.04, 0.5, 0.1),
        run = during(p, 0.5, 0.66, 0.04),
        bang = p > 0.68 ? 1 - glide(p, 0.72, 0.85) : 0;
      P.armR = [-1.25 * look - 0.3 + run * 0.8, 0, 0.1];
      P.foreR = [-0.95, 0, 0];
      P.head = [0.25 * look - 0.5 * bang, wave(t, 3, 0.5) * run, p > 0.8 ? wave(t, 2.4, 0.2) : 0];
      P.body = [0.15 * look - 0.35 * bang, 0, 0];
      S.step = wave(t, 4) * run;
      P.armL = [-2.6 * run, 0, -0.3];
      S.hop = p > 0.68 ? SIN(Math.min(1, (p - 0.68) / 0.1) * PI) * 0.32 : 0;
      if (p > 0.68)
        props(r, 'puff', 6, puff, (m, i) => {
          const u = (p - 0.68) / 0.32;
          m.position.set(
            SIN(i * 2.4) * u * 0.5,
            1 + u * (0.6 + (i % 3) * 0.2),
            0.45 + Math.cos(i * 2.4) * u * 0.35,
          );
          m.scale.setScalar(Math.max(0.001, 0.14 * SIN(Math.min(1, u * 1.1 + 0.15) * PI)));
          m.rotation.set(i, t, i);
        });
    },
  ],
};

/* heads and gear differ in size: per hero and move, how far each arm goes forward or back, outwards, and bends less, so that nothing cuts into the head */
export const CLEAR = {
  coon: {
    lookout: { L: [0.25, 0.75, 0.6] },
    stretch: { L: [0.5, 0, 0], R: [0.5, 0, 0.3] },
    scratch: { L: [-0.3, 0.75, 0.3] },
    tap: { R: [0.5, 0, 0.3] },
    dance: { R: [0, 0.5, 0.6] },
    sneak: { R: [0.5, 0, 0.3] },
    misfire: { R: [0.8, 0, 0.6] },
  },
  fox: {
    lookout: { L: [-0.6, 0.75, 0.3] },
    stretch: { L: [0, 0.75, 0], R: [0, 0.75, 0] },
    scratch: { L: [-0.3, 0.75, 0.3] },
    butterfly: { L: [0.25, 0.75, 0] },
  },
  bear: {
    lookout: { L: [0.25, 0.3, 0.6] },
    scratch: { L: [-0.3, 0.75, 0.3] },
    tap: { R: [0, 0, 0.6] },
    dance: { R: [0.8, 0, 0.3] },
  },
  otter: {
    lookout: { L: [-0.6, 0.5, 0.3] },
    stretch: { L: [0.25, 0.15, 0], R: [0.25, 0.15, 0] },
    scratch: { L: [-0.6, 0.75, 0] },
    float: { L: [0.25, 0.3, 0.3], R: [0, 0.3, 0] },
  },
  owl: {
    lookout: { L: [-0.6, 0.5, 0.3] },
    scratch: { L: [-0.6, 0.75, 0] },
    tap: { R: [0.25, 0, 0.3] },
    dance: { R: [0.25, 0.3, 0.3] },
  },
  hare: {
    lookout: { L: [0.25, 0.5, 0.6] },
    scratch: { L: [0.8, 0.75, 0.9] },
    tap: { R: [0.25, 0, 0] },
    dance: { R: [0, 0, 0.6] },
    boxing: { L: [0.25, 0.3, 0], R: [0.5, 0, 0.3] },
    binky: { R: [0.25, 0, 0] },
  },
  frog: {
    lookout: { L: [0.8, 0, 0.3] },
    stretch: { L: [0, 0.3, 0], R: [0, 0.3, 0] },
    scratch: { L: [0, 1, 0.6] },
    tap: { R: [0, 0, 0.6] },
    dance: { R: [0, 0, 0.6] },
    nap: { L: [-0.6, 0, 0] },
    leap: { R: [0, 0, 0.3] },
  },
  badger: {
    lookout: { L: [0, 0, 0.9] },
    scratch: { L: [0, 0.5, 0.6] },
    tap: { R: [0, 0, 0.9] },
    dance: { R: [0, 0, 0.6] },
    wipe: { L: [0, 0.5, 0.3] },
  },
  hog: {
    lookout: { L: [1.1, 0, 0] },
    stretch: { L: [0, 0, 0.3], R: [0.25, 0, 0] },
    scratch: { L: [1.1, 0, 0.9] },
    salute: { R: [0, 0, 0.9] },
    curl: { L: [0, 0, 0.6], R: [0, 0, 0.9] },
  },
  squirrel: {
    lookout: { L: [0, 0.3, 0.9] },
    stretch: { R: [0, 0.5, 0] },
    scratch: { L: [0, 1, 0.3] },
    dance: { R: [0, 0, 0.9] },
    nibble: { L: [0.25, 0, 0] },
    chasetail: { L: [-0.6, 0, 0] },
  },
  penguin: {
    lookout: { L: [1.1, 0, 0] },
    scratch: { L: [0.5, 0.3, 0] },
    tap: { R: [0, 0, 0.6] },
    dance: { R: [0, 0, 0.6] },
  },
  mole: {
    lookout: { L: [0, 0.5, 0.6] },
    scratch: { L: [0, 0.75, 0.3] },
    tap: { R: [0, 0, 0.6] },
    dance: { R: [0, 0, 0.3] },
    squint: { L: [0, 0.3, 0.6] },
    dig: { R: [0, 0, 0.3] },
    fuse: { R: [0, 0, 0.6] },
  },
};

const IDLE = {
  all: [
    ['lookout', 'stretch', 'scratch', 'tap'],
    ['dance', 'nap'],
  ],
  fox: [['sniff'], ['chase', 'butterfly']],
  bear: [['backrub'], ['belly', 'sitnap']],
  otter: [['shake'], ['juggle', 'float']],
  owl: [['preen'], ['headturn', 'hover']],
  hare: [['thump'], ['boxing', 'binky']],
  coon: [['polish'], ['sneak', 'misfire']],
  frog: [['croak'], ['leap', 'snap']],
  badger: [['wipe'], ['flex', 'toes']],
  hog: [['salute'], ['fence', 'curl']],
  squirrel: [['twitch'], ['nibble', 'chasetail']],
  penguin: [['shiver'], ['waddle', 'slide']],
  mole: [['squint'], ['dig', 'fuse']],
};

/* the next move: normal and funny take turns by chance, a hero's own moves come more often, never the same twice in a row */
function nextMove(r) {
  const funny = !r.calm && Math.random() < 0.5 ? 1 : 0,
    own = IDLE[r.h.id][funny],
    l = (Math.random() < 0.6 ? own : IDLE.all[funny]).filter((k) => k !== r.lastMove);
  return l.length ? l[Math.floor(Math.random() * l.length)] : IDLE.all[funny].find((k) => k !== r.lastMove);
}

/* start a move now; without a name, one of the hero's own funny moves */
export function perform(r, name) {
  r.move = name || IDLE[r.h.id][1][Math.floor(Math.random() * 2)];
  r.moveT = 0;
}

export function stopMove(r) {
  r.move = null;
  r.rest = 2.5 + Math.random() * 3.5;
  for (const k in r.props) for (const m of r.props[k]) m.visible = false;
  const q = r.j.head.rotation;
  q.y -= Math.round(q.y / (2 * PI)) * 2 * PI;
}

/* one frame of standing still; returns how the whole hero moves */
export function idle(r, dt, P, S) {
  if (r.busy) {
    if (r.move) stopMove(r);
    return;
  }
  if (!r.move) {
    r.rest = (r.rest ?? 2.5 + Math.random() * 3) - dt;
    if (r.rest > 0) return;
    perform(r, r.hello ? null : nextMove(r));
    r.hello = 0;
  }
  const [secs, f] = MOVES[r.move];
  r.moveT += dt;
  if (r.moveT >= secs) {
    r.lastMove = r.move;
    stopMove(r);
    return;
  }
  for (const k in r.props) for (const m of r.props[k]) m.visible = false;
  f(r.moveT / secs, r.moveT, P, S, r);
}
