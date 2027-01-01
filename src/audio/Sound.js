import { pitcher } from './pitch.js';
import { SAMPLES } from './samples.js';

/* All sound of the game: recorded hits, steps and coins (sounds.js), sounds made here from noise and tones, room echo, wind, birds, water,
   and music that is composed while you play and follows the action. */
export const Sound = (() => {
  let ac = null,
    master,
    fx,
    wep,
    mus,
    musLow,
    amb,
    echo,
    musEcho,
    wind,
    river,
    noiseBuf,
    ready = false,
    vol = { fx: 0.7, wep: 0.6, mus: 0.5 },
    off = false;
  const bank = {},
    strings = {},
    last = {},
    turnOf = {};
  const R = Math.random,
    vary = (v, k = 0.08) => v * (1 + (R() - 0.5) * 2 * k);
  const clampv = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- building blocks ---------- */
  function gainNode(v, to) {
    const g = ac.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  }
  function route(o) {
    /* volume, left or right, and a share of echo */ const g = ac.createGain();
    let end = g;
    if (o.pan && ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = clampv(o.pan, -1, 1);
      g.connect(p);
      end = p;
    }
    end.connect(o.bus || fx);
    if (o.echo && o.bus !== wep) {
      const e = gainNode(o.echo, o.bus === musLow ? musEcho : echo);
      end.connect(e);
    }
    return g;
  }
  function sample(name, o = {}) {
    const l = bank[name];
    if (!l?.length) return;
    let i = Math.floor(R() * l.length);
    if (l.length > 1 && i === turnOf[name]) i = (i + 1) % l.length;
    turnOf[name] = i;
    const s = ac.createBufferSource(),
      t = ac.currentTime + (o.at || 0),
      g = route(o);
    s.buffer = l[i];
    /* with a pitch of its own (see pitch.js) only a small chance part is left */
    s.playbackRate.value = (o.pitch || 1) * vary(o.rate || 1, (o.vary ?? 0.07) * (o.pitch ? 0.15 : 1));
    let n = s;
    if (o.low) {
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.low;
      n.connect(f);
      n = f;
    }
    g.gain.setValueAtTime(o.v ?? 0.5, t);
    if (o.cut) g.gain.setTargetAtTime(0, t + o.cut, 0.03);
    n.connect(g);
    s.start(t);
  }
  function tone(f, o = {}) {
    f *= o.pitch || 1;
    const t = ac.currentTime + (o.at || 0),
      d = o.d || 0.3,
      g = route(o),
      n = ac.createOscillator();
    n.type = o.type || 'sine';
    n.frequency.setValueAtTime(f, t);
    if (o.to) n.frequency.exponentialRampToValueAtTime(o.to, t + (o.slide || d));
    if (o.wob) {
      const w = ac.createOscillator(),
        wg = ac.createGain();
      w.frequency.value = o.wob;
      wg.gain.value = f * (o.deep || 0.02);
      w.connect(wg).connect(n.frequency);
      w.start(t);
      w.stop(t + d + 0.1);
    }
    const a = o.a ?? 0.004,
      v = o.v ?? 0.2;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.setTargetAtTime(0, t + a + (o.hold || 0), d / 4);
    let q = n;
    if (o.low) {
      const l = ac.createBiquadFilter();
      l.type = 'lowpass';
      l.frequency.value = o.low;
      q.connect(l);
      q = l;
    }
    q.connect(g);
    n.start(t);
    n.stop(t + a + (o.hold || 0) + d * 1.4);
  }
  function noise(o = {}) {
    const t = ac.currentTime + (o.at || 0),
      d = o.d || 0.3,
      g = route(o),
      n = ac.createBufferSource(),
      l = ac.createBiquadFilter();
    n.buffer = noiseBuf;
    n.loop = true;
    l.type = o.type || 'lowpass';
    l.Q.value = o.q || 0.7;
    l.frequency.setValueAtTime(o.f || 1000, t);
    if (o.to) l.frequency.exponentialRampToValueAtTime(o.to, t + d);
    const a = o.a ?? 0.004,
      v = o.v ?? 0.3;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.setTargetAtTime(0, t + a, d / 4);
    n.connect(l).connect(g);
    n.start(t, R() * 1.5);
    n.stop(t + a + d * 1.5);
  }
  const chime = (list, o = {}) =>
    list.forEach((m, i) => {
      const f = hz(m),
        at = (o.at || 0) + i * (o.step ?? 0.07),
        v = o.v ?? 0.12;
      tone(f, { ...o, at, v, d: o.d || 0.9, echo: o.echo ?? 0.35 });
      tone(f * 2.76, { ...o, at, v: v * 0.28, d: (o.d || 0.9) * 0.35 });
      tone(f * 5.4, { ...o, at, v: v * 0.1, d: 0.1 });
    });
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const boom = (o, size) => {
    noise({ ...o, f: 3200, to: 90, d: 0.5 + size * 0.5, v: 0.55 * o.v, echo: 0.3 });
    noise({ ...o, f: 900, to: 60, d: 0.9 + size * 0.6, v: 0.5 * o.v, a: 0.02 });
    tone(120, { ...o, to: 30, d: 0.55 + size * 0.4, v: 0.8 * o.v });
    sample('stone', { ...o, rate: 0.55, v: 0.5 * o.v });
    sample('smash', { ...o, rate: 0.6, v: 0.6 * o.v });
    for (let i = 0; i < 4 * size; i++)
      sample('stone', { ...o, at: 0.12 + R() * 0.5, rate: 1.1 + R() * 0.8, v: 0.1 * o.v });
  };

  /* ---------- effects: name → what is heard. o holds loudness and direction of the place it happens at ---------- */
  const FX = {
    shotbow: (o) => {
      sample('w_bow', { ...o, v: 0.28 * o.v, vary: 0.1 });
      sample('w_throw', { ...o, at: 0.03, rate: 1.25, v: 0.13 * o.v });
    },
    shotrock: (o) => sample('w_throw', { ...o, rate: 0.8, v: 0.34 * o.v, vary: 0.16 }),
    shotbubble: (o) => sample('w_bubble', { ...o, rate: 0.95, v: 0.4 * o.v, vary: 0.16 }),
    shotlog: (o) => {
      sample('w_log', { ...o, rate: 0.7, v: 0.55 * o.v });
      sample('w_log', { ...o, at: 0.19, rate: 0.8, v: 0.25 * o.v });
      sample('w_log', { ...o, at: 0.36, rate: 0.75, v: 0.16 * o.v });
    },
    shotbees: (o) => {
      sample('w_throw', { ...o, rate: 0.65, v: 0.14 * o.v });
      for (let i = 0; i < 4; i++) {
        const f = vary(205, 0.16);
        tone(f, {
          ...o,
          at: i * 0.035,
          type: 'sawtooth',
          wob: 5 + R() * 6,
          deep: 0.05,
          a: 0.08,
          d: 0.3,
          v: 0.012 * o.v,
          low: 900,
          pan: (o.pan || 0) + (R() - 0.5) * 0.5,
        });
      }
    },
    shot: (o) => sample('w_throw', { ...o, v: 0.26 * o.v }),
    shotwhip: (o) => {
      sample('w_throw', { ...o, rate: 1.35, v: 0.24 * o.v, vary: 0.12 });
      sample('w_wood', { ...o, at: 0.07, rate: 1.7, v: 0.17 * o.v, vary: 0.12, cut: 0.09 });
    },
    shothammer: (o) => {
      sample('w_log', { ...o, rate: 0.8, v: 0.42 * o.v, low: 2600 });
      sample('w_stone', { ...o, at: 0.02, rate: 0.75, v: 0.26 * o.v });
    },
    shotquill: (o) => {
      for (const at of [0, 0.035, 0.07])
        sample('w_throw', { ...o, at, rate: 1.55, v: 0.11 * o.v, vary: 0.15 });
    },
    shottwig: (o) => {
      for (const at of [0, 0.16, 0.32])
        sample('w_throw', { ...o, at, rate: 1.05 + at, v: (0.24 - at * 0.4) * o.v, vary: 0.06 });
    },
    shotfrost: (o) => {
      sample('w_bubble', { ...o, rate: 0.55, v: 0.2 * o.v, low: 2600 });
      sample('w_throw', { ...o, rate: 0.5, v: 0.2 * o.v, vary: 0.1, low: 3000 });
    },
    shotmine: (o) => {
      sample('w_wood', { ...o, rate: 1.25, v: 0.15 * o.v });
      sample('click', { ...o, at: 0.06, v: 0.12 * o.v, rate: 0.8 });
    },
    swing: (o) => {
      sample('slice', { ...o, rate: 1.25, v: 0.16 * o.v });
      noise({ ...o, type: 'bandpass', f: 500, to: 1600, d: 0.18, v: 0.12 * o.v, a: 0.05, q: 2 });
    },
    boomer: (o) => sample('w_cannon', { ...o, rate: 0.85, v: 0.3 * o.v, low: 3200 }),
    bang: (o) => {
      sample('w_blast', { ...o, rate: 0.9, v: 0.8 * o.v, low: 3800 });
      sample('w_stone', { ...o, at: 0.16, rate: 0.9, v: 0.12 * o.v });
    },
    blast: (o) => boom({ ...o, v: o.v * 1.25 }, 1.4),
    slam: (o) => {
      boom({ ...o, v: o.v * 0.8 }, 0.8);
      sample('log', { ...o, rate: 0.45, v: 0.9 * o.v });
      tone(55, { ...o, to: 26, d: 1, v: 0.7 * o.v });
    },
    zap: (o) => {
      sample('w_spark', { ...o, rate: 0.8, v: 0.26 * o.v, low: 5200 });
      sample('w_thunder', { ...o, at: 0.03, rate: 1.25, v: 0.42 * o.v, cut: 0.7 });
    },
    hit: (o) => sample('w_hit', { ...o, v: 0.22 * o.v, vary: 0.2, low: 3200 }),
    crit: (o) => sample('w_crit', { ...o, v: 0.42 * o.v, vary: 0.12, low: 4200 }),
    knock: (o) => sample('w_stone', { ...o, v: 0.3 * o.v, rate: 0.85, vary: 0.18 }),
    bark: (o) => sample('w_wood', { ...o, v: 0.32 * o.v, rate: 0.9, vary: 0.15 }),
    pop: (o) => {
      sample('w_hit', { ...o, v: 0.26 * o.v, rate: 0.72, low: 1800 });
      sample('w_throw', { ...o, v: 0.1 * o.v, rate: 0.6, low: 2200 });
    },
    /* a monster in the bond, asked for as long as it burns: pieces of sizzle and crackle that run into each other. n: how many burn, first: the touch itself also sparkles */
    burn: (o, { n = 1, first } = {}) => {
      const v = o.v * (1 + 0.15 * Math.min(4, n - 1));
      sample('w_burn', { ...o, v: 0.27 * v });
      if (!first) return;
      sample('w_touch', { ...o, v: 0.2 * v });
      sample('bell', { ...o, at: 0.03, rate: 3, v: 0.05 * v });
      sample('bell', { ...o, at: 0.11, rate: 4, v: 0.035 * v });
    },
    fall: (o) => {
      sample('w_blast', { ...o, rate: 0.8, v: 0.32 * o.v, low: 2600 });
      sample('w_fall', { ...o, v: 0.5 * o.v, at: 0.05 });
      sample('w_fall', { ...o, v: 0.45 * o.v, at: 0.32, rate: 0.85 });
    },
    // n: which crystal, 0 blue to 3 red: the better, the more notes
    gem: (o, n) => {
      const i = Math.min(3, Math.floor(n || 0));
      [[79], [79, 84], [77, 81, 86], [74, 81, 86, 93]][i].forEach((s, k) => {
        tone(hz(s), { at: k * 0.055, v: 0.06 + i * 0.008, d: 0.28 + i * 0.12, echo: 0.25 });
        tone(hz(s) * 3, { at: k * 0.055, v: 0.016, d: 0.12 });
      });
      sample('glass', { v: 0.05 + i * 0.03, rate: 1.7 - i * 0.15 });
    },
    ouch: (o) => {
      sample('smash', { ...o, v: 0.85, rate: 0.8 });
      sample('thud', { ...o, v: 0.8 });
      tone(190, { ...o, type: 'triangle', to: 70, d: 0.25, v: 0.2 });
    },
    jump: (o) => {
      sample('cloth', { v: 0.22, rate: 1.5, cut: 0.18 });
      noise({ type: 'bandpass', f: 380, to: 900, d: 0.16, v: 0.09, q: 1.2 });
    },
    land: (o) => {
      sample('grass', { v: 0.4, rate: 0.8 });
      sample('soft', { v: 0.22, rate: 0.8 });
    },
    step: (o) => sample('grass', { v: 0.15, vary: 0.14 }),
    splash: (o) => {
      noise({ type: 'bandpass', f: 1300, to: 500, d: 0.22, v: 0.13, q: 0.8 });
      tone(vary(420, 0.3), { to: 800, d: 0.08, v: 0.03 });
    },
    coin: (o) => sample('coins', { v: 0.35, rate: 1.15 }),
    chest: (o) => {
      sample('latch', { v: 0.5 });
      sample('creak', { v: 0.45, at: 0.08, rate: 0.9 });
      sample('coins', { v: 0.5, at: 0.34 });
      chime([74, 78, 81, 86], { at: 0.38, v: 0.09 });
    },
    royal: (o) => {
      sample('creak', { v: 0.5, rate: 0.7 });
      sample('coins', { v: 0.6, at: 0.25 });
      sample('bell', { v: 0.28, rate: 0.75, echo: 0.5 });
      noise({ type: 'highpass', f: 3500, d: 1.6, v: 0.06, a: 0.5, echo: 0.4 });
      chime([62, 66, 69, 74, 78, 81, 86, 90], { step: 0.06, v: 0.11, d: 1.4 });
      for (const m of [50, 57, 62])
        tone(hz(m), { type: 'triangle', v: 0.12, a: 0.1, hold: 0.6, d: 1.4, echo: 0.3 });
    },
    charge: (o, u) => {
      tone(220 * 2 ** (u * 1.6), { v: 0.07, d: 0.4, wob: 7, echo: 0.5 });
      tone(330 * 2 ** (u * 1.6), { v: 0.05, d: 0.35, echo: 0.5 });
      noise({ type: 'bandpass', f: 1200 + u * 3000, d: 0.25, v: 0.05, q: 6, echo: 0.4 });
    },
    lvl: (o) => {
      for (const m of [50, 57, 62, 66])
        tone(hz(m), { type: 'sawtooth', low: 1500, v: 0.05, a: 0.02, hold: 0.25, d: 0.8, echo: 0.3 });
      chime([74, 78, 81, 86, 90], { v: 0.11 });
      sample('cloth', { v: 0.25, at: 0.1 });
      for (const at of [0.16, 0.27, 0.38]) sample('page', { v: 0.3, at, rate: 1.4 });
    },
    rare: (o) => {
      chime([81, 85, 88, 93, 97], { step: 0.055, v: 0.09, d: 1.2, at: 0.3 });
      sample('bell', { v: 0.2, rate: 1.5, at: 0.3, echo: 0.5 });
    },
    dice: (o, u) => {
      sample('boards', { v: 0.5 * u, rate: 1.5 + (1 - u) * 0.6 });
      sample('click', { v: 0.5 * u, rate: 0.8 });
    },
    drum: (o) => {
      for (let i = 0; i < 11; i++) sample('thud', { v: 0.1 + i * 0.028, at: i * 0.05, rate: 1.5 + i * 0.04 });
      noise({ type: 'bandpass', f: 400, to: 2600, d: 0.15, a: 0.5, v: 0.07, q: 2 });
    },
    dicewin: (o) => {
      sample('thud', { v: 0.7, rate: 0.7, echo: 0.4 });
      sample('coins', { v: 0.5, at: 0.1 });
      for (const m of [50, 57, 62, 66])
        tone(hz(m), { type: 'sawtooth', low: 1700, v: 0.06, a: 0.02, hold: 0.35, d: 0.9, echo: 0.4 });
      chime([74, 78, 81, 86, 90, 93], { step: 0.07, v: 0.12, d: 1.2 });
    },
    dicelose: (o) => {
      sample('thud', { v: 0.6, rate: 0.7, echo: 0.4 });
      chime([69, 65, 62], { step: 0.14, v: 0.1, d: 0.7 });
    },
    tick: (o) => sample('click', { v: 0.4 }),
    over: (o) => sample('over', { v: 0.16 }),
    take: (o) => {
      sample('page', { v: 0.5, rate: 1.1 });
      sample('soft', { v: 0.4, at: 0.08 });
      chime([69, 76], { at: 0.06, v: 0.1, d: 0.6 });
    },
    count: (o, u) => {
      tone(hz(62 + Math.round(u * 5) * 2), { v: 0.13, d: 0.45, echo: 0.3 });
      tone(hz(74 + Math.round(u * 5) * 2), { v: 0.05, d: 0.3 });
    },
    trade: (o) => {
      sample('page', { v: 0.45 });
      sample('page', { v: 0.45, at: 0.13, rate: 1.2 });
      chime([72, 76, 79, 84], { v: 0.1 });
    },
    ask: (o) => chime([76, 81, 76, 81], { step: 0.11, v: 0.13, d: 0.5 }),
    shop: (o) => {
      sample('bell', { v: 0.16, rate: 1.9 });
      sample('boards', { v: 0.3, at: 0.05 });
      sample('coins', { v: 0.22, at: 0.16 });
    },
    heal: (o) => chime([79, 83, 86], { step: 0.05, v: 0.05, d: 0.6 }),
    magnet: (o) => {
      sample('pot', { v: 0.35, rate: 0.8 });
      sample('latch', { v: 0.5, at: 0.1 });
      tone(60, {
        type: 'sawtooth',
        to: 240,
        d: 1.4,
        a: 0.1,
        hold: 0.5,
        v: 0.09,
        low: 700,
        wob: 13,
        deep: 0.03,
      });
      noise({ type: 'bandpass', f: 200, to: 1800, d: 1.6, a: 0.5, v: 0.2, q: 2 });
    },
    pull: (o) => {
      noise({ ...o, type: 'bandpass', f: 1100, to: 260, d: 0.5, a: 0.12, v: 0.15 * o.v, q: 2 });
      sample('tin', { ...o, v: 0.1 * o.v, rate: 0.7 });
    },
    horn: (o) => {
      for (const [m, d] of [
        [45, 0],
        [52, 0.02],
        [45.1, 0],
      ])
        tone(hz(m), {
          type: 'sawtooth',
          v: 0.13,
          a: 0.12,
          hold: 0.7,
          d: 0.7,
          low: 900,
          wob: 5,
          deep: 0.008,
          at: d,
          echo: 0.5,
        });
      for (const at of [0.9, 1.15]) sample('thud', { v: 0.6, at, rate: 0.6, echo: 0.3 });
    },
    clear: (o) => {
      chime([62, 69, 74, 78, 81], { v: 0.12, step: 0.09 });
      sample('coins', { v: 0.4, at: 0.3 });
    },
    drop: (o) => {
      chime([76, 83, 88], { step: 0.05, v: 0.12, d: 0.5 });
      sample('glass', { v: 0.12, rate: 1.3 });
    },
    rev: (o) => {
      for (const m of [50, 57, 62, 69])
        tone(hz(m), { type: 'triangle', v: 0.1, a: 0.15, hold: 0.4, d: 1.3, echo: 0.4 });
      chime([74, 81, 86], { v: 0.12, at: 0.15 });
    },
    pump: (o) => {
      tone(85, { to: 45, d: 0.16, v: 0.4 });
      sample('cloth', { v: 0.16, rate: 0.9, cut: 0.14 });
    },
    heart: (o) => {
      tone(130, { to: 80, d: 0.1, v: 0.12 });
      tone(62, { to: 40, d: 0.16, v: 0.42 });
      tone(56, { to: 36, d: 0.2, v: 0.32, at: 0.17 });
    },
    down: (o) => {
      for (const [m, at] of [
        [62, 0],
        [58, 0.16],
        [53, 0.32],
        [50, 0.5],
      ])
        tone(hz(m), { type: 'triangle', v: 0.16, at, d: 0.8, echo: 0.4 });
    },
    mate: (o) => chime([81, 76], { v: 0.09, step: 0.1, d: 0.5 }),
    learn: (o) => chime([74, 78, 81, 86], { step: 0.08, v: 0.1, d: 0.7 }),
    need: (o) => {
      chime([74, 81, 74, 81], { step: 0.13, v: 0.15, d: 0.5 });
    },
    nut: (o) => {
      sample('wood', { v: 0.3, rate: 1.8 });
      chime([86, 93], { v: 0.11, step: 0.08, d: 0.7 });
    },
    win: (o) => {
      [
        [62, 66, 69],
        [67, 71, 74],
        [69, 73, 76],
        [74, 78, 81],
      ].forEach((c, i) =>
        c.forEach((m) =>
          tone(hz(m), {
            type: 'sawtooth',
            low: 1800,
            v: 0.07,
            at: i * 0.26,
            a: 0.02,
            hold: i === 3 ? 1.2 : 0.12,
            d: i === 3 ? 2 : 0.3,
            echo: 0.4,
          }),
        ),
      );
      chime([86, 90, 93, 98], { at: 0.8, v: 0.1, d: 1.6 });
      for (const at of [0, 0.26, 0.52, 0.78]) sample('thud', { v: 0.7, at, rate: 0.6 });
    },
    lose: (o) => {
      [
        [62, 65, 69],
        [60, 63, 67],
        [58, 62, 65],
        [50, 57, 62],
      ].forEach((c, i) =>
        c.forEach((m) =>
          tone(hz(m - 12), {
            type: 'triangle',
            v: 0.13,
            at: i * 0.42,
            a: 0.04,
            hold: i === 3 ? 1 : 0.2,
            d: i === 3 ? 2.4 : 0.6,
            echo: 0.5,
          }),
        ),
      );
      sample('bell', { v: 0.3, rate: 0.5, at: 1.3, echo: 0.6 });
    },
    roar: (o) => {
      for (const k of [1, 1.03, 0.5])
        tone(95 * k, {
          type: 'sawtooth',
          to: 42,
          d: 1.6,
          a: 0.15,
          hold: 0.5,
          v: 0.2,
          low: 700,
          wob: 17,
          deep: 0.09,
          echo: 0.4,
        });
      noise({ f: 800, to: 150, d: 1.8, a: 0.2, v: 0.35, echo: 0.4 });
      sample('creak', { v: 0.7, rate: 0.4 });
    },
  };
  const GAP = {
    hit: 0.08,
    pop: 0.07,
    bark: 0.09,
    knock: 0.08,
    shotbow: 0.09,
    shotrock: 0.09,
    step: 0.1,
    gem: 0.03,
    crit: 0.08,
    shotbees: 0.12,
    shotwhip: 0.1,
    shothammer: 0.1,
    shotquill: 0.1,
    shottwig: 0.12,
    shotfrost: 0.15,
    shotmine: 0.12,
    swing: 0.12,
    over: 0.04,
    bang: 0.07,
    heal: 0.5,
    burn: 0.35, // a piece lasts 0.7 s
  };
  const WEAPON = /^(burn|shot|boomer|bang|zap|hit|crit|knock|bark|pop|swing)/;
  /* how far the pitch of each damage sound moves, in semitones. Large and deep ones move less, so that they stay heavy */
  const SWAY = {
      hit: 4,
      pop: 4,
      knock: 4,
      crit: 3,
      burn: 2.5,
      bang: 2.5,
      boomer: 2.5,
      blast: 2,
      slam: 2,
      zap: 2.5,
      ouch: 2,
    },
    pitches = {},
    pitchOf = (id) => {
      const range = SWAY[id] ?? (WEAPON.test(id) ? 3 : 0);
      return range ? (pitches[id] ||= pitcher(range))() : undefined;
    };
  let gemN = 0,
    gemT = 0,
    lately = 0;
  /* at: { v, pan } from the game, how far away and on which side it happens */
  function play(id, at, x) {
    if (!ready || off || (ac.state !== 'running' && !ac.startRendering)) return;
    const t = ac.currentTime,
      f = FX[id] || (id.startsWith('shot') && FX.shot);
    if (!f || t - (last[id] ?? -9) < (GAP[id] ?? 0.05)) return;
    if (at && at.v < 0.03) return;
    lately = Math.max(0, lately - (t - (play.t || t)) * 24);
    play.t = t;
    if (lately > 14 && /^(hit|pop|shot|knock|bark)/.test(id)) return;
    lately++;
    last[id] = t;
    if (id === 'gem') {
      gemN = t - gemT < 0.7 ? gemN + 1 : 0;
      gemT = t;
      x = gemN;
    }
    const o = { ...(at || { v: 1 }) },
      pitch = pitchOf(id);
    if (pitch) o.pitch = pitch;
    if (WEAPON.test(id)) {
      o.bus = wep;
      o.v /= 1 + lately * 0.14; /* the more at once, the quieter each */
    }
    f(o, x);
  }

  /* ---------- music ---------- */
  function string(f) {
    /* a plucked string: noise that runs through a short, slowly duller loop */ const sr = ac.sampleRate,
      n = Math.floor(sr * 1.7),
      b = ac.createBuffer(1, n, sr),
      d = b.getChannelData(0),
      N = Math.max(2, Math.round(sr / f)),
      l = new Float32Array(N);
    let q = 0;
    for (let i = 0; i < N; i++) {
      q = q * 0.45 + (R() * 2 - 1) * 0.55;
      l[i] = q;
    }
    for (let i = 0, k = 0; i < n; i++) {
      const v = l[k],
        w = l[(k + 1) % N];
      d[i] = v * Math.min(1, (n - i) / 4000);
      l[k] = (v + w) * 0.5 * 0.9965;
      k = (k + 1) % N;
    }
    return b;
  }
  function pluck(m, at, v, pan = 0) {
    const base = Math.round(m / 4) * 4;
    strings[base] ||= string(hz(base));
    const s = ac.createBufferSource(),
      g = route({ pan, bus: musLow, echo: 0.22 });
    s.buffer = strings[base];
    s.playbackRate.value = 2 ** ((m - base) / 12);
    g.gain.setValueAtTime(v, at);
    s.connect(g);
    s.start(at);
  }
  const M = (m, at, o) => tone(hz(m), { ...o, at: Math.max(0, at - ac.currentTime), bus: musLow });
  const marimba = (m, at, v, pan) => {
    M(m, at, { v, d: 0.5, pan, echo: 0.2 });
    M(m + 24, at, { v: v * 0.22, d: 0.12, pan });
  };
  const flute = (m, at, len, v) => {
    M(m, at, { v, a: 0.06, hold: Math.max(0.05, len - 0.16), d: 0.3, wob: 5.2, deep: 0.006, echo: 0.45 });
    M(m + 12, at, { v: v * 0.16, a: 0.08, hold: Math.max(0.05, len - 0.2), d: 0.2 });
    noise({
      at: Math.max(0, at - ac.currentTime),
      type: 'bandpass',
      f: hz(m) * 2,
      q: 4,
      d: 0.16,
      a: 0.03,
      v: v * 0.28,
      bus: musLow,
    });
  };
  const pad = (c, at, len, v) => {
    for (const m of c)
      for (const k of [-0.06, 0.06])
        M(m + k, at, {
          type: 'sawtooth',
          low: 620,
          v: v / c.length,
          a: len * 0.3,
          hold: len * 0.55,
          d: len * 0.6,
          pan: k * 9,
          echo: 0.35,
        });
  };
  const kick = (at, v) => {
      const a = Math.max(0, at - ac.currentTime);
      tone(120, { at: a, to: 42, slide: 0.12, d: 0.32, v, bus: musLow });
    },
    tom = (at, v, r = 0.7) =>
      sample('thud', { at: Math.max(0, at - ac.currentTime), v, rate: r, bus: musLow, echo: 0.15 }),
    shake = (at, v) =>
      noise({ at: Math.max(0, at - ac.currentTime), type: 'highpass', f: 6500, d: 0.06, v, bus: musLow }),
    rim = (at, v) => sample('wood', { at: Math.max(0, at - ac.currentTime), v, rate: 1.5, bus: musLow });
  const MOOD = {
    menu: {
      bpm: 84,
      prog: [
        [50, 'M'],
        [55, 'M'],
        [59, 'm'],
        [57, 'M'],
      ],
    },
    calm: {
      bpm: 92,
      prog: [
        [50, 'm'],
        [58, 'M'],
        [53, 'M'],
        [48, 'M'],
        [50, 'm'],
        [55, 'm'],
        [58, 'M'],
        [57, 'M'],
      ],
    },
    fight: {
      bpm: 116,
      prog: [
        [50, 'm'],
        [50, 'm'],
        [58, 'M'],
        [48, 'M'],
        [50, 'm'],
        [55, 'm'],
        [58, 'M'],
        [57, 'M'],
      ],
    },
    boss: {
      bpm: 138,
      prog: [
        [50, 'm'],
        [51, 'M'],
        [50, 'm'],
        [57, 'M'],
        [50, 'm'],
        [58, 'M'],
        [55, 'm'],
        [57, 'M'],
      ],
    },
  };
  const chord = ([r, q]) => [r, r + (q === 'm' ? 3 : 4), r + 7],
    RHY = [
      [0, 3, 4, 6],
      [0, 2, 3, 6],
      [0, 4, 6, 7],
      [0, 1, 4],
      [0, 3, 6],
    ];
  let mood = 'menu',
    next = null,
    step = 0,
    nextT = 0,
    heat = 0,
    motif = null,
    song = 0;
  function newMotif(minor) {
    const seq = [],
      sc = minor ? [0, 2, 3, 5, 7, 9, 10] : [0, 2, 4, 5, 7, 9, 11];
    let p = 7 + Math.floor(R() * 3);
    for (let b = 0; b < 2; b++) {
      const r = RHY[Math.floor(R() * RHY.length)];
      r.forEach((e, i) => {
        p = clampv(p + [-2, -1, -1, 1, 1, 2][Math.floor(R() * 6)], 4, 12);
        seq.push({ e: b * 8 + e, p, l: (r[i + 1] ?? 8) - e });
      });
    }
    return { seq, sc };
  }
  const degree = (sc, p) => sc[((p % 7) + 7) % 7] + 12 * Math.floor(p / 7);
  const fit = (m, c) => {
    let b = m,
      d = 9;
    for (let k = m - 2; k <= m + 2; k++)
      if (c.some((x) => (x - k) % 12 === 0) && Math.abs(k - m) < d) {
        d = Math.abs(k - m);
        b = k;
      }
    return b;
  };
  function eighth(at, len) {
    const S = MOOD[mood],
      bar = Math.floor(step / 8),
      e = step % 8,
      c = chord(S.prog[bar % S.prog.length]),
      root = c[0],
      hot = mood === 'boss' ? 1 : mood === 'fight' ? 0.55 + heat * 0.45 : heat * 0.4,
      sec = Math.floor(bar / 8) % 4;
    if (step % 64 === 0 || !motif) {
      if (!motif || song++ % 2 === 0) motif = newMotif(mood !== 'menu');
    }
    if (e === 0) {
      pad(
        c.map((m) => m + (m < 53 ? 12 : 0)),
        at,
        len * 8,
        mood === 'boss' ? 0.1 : 0.085,
      );
    }
    /* bass */ if (mood === 'fight' || mood === 'boss') {
      if ([0, 3, 6].includes(e) || (hot > 0.8 && e % 2))
        M(root - 12 + (e === 6 ? 7 : 0), at, { type: 'triangle', v: 0.2, d: 0.28 });
    } else if (e === 0 || e === 5) M(root - 12, at, { type: 'triangle', v: 0.15, d: 0.8 });
    /* strings that ripple through the chord */ const up = [0, 1, 2, 3, 2, 1, 2, 1][e],
      arp = c[up % 3] + 12 + (up > 2 ? 12 : 0);
    if (mood !== 'boss' || e % 2 === 0)
      pluck(
        arp,
        at + R() * 0.008,
        (e ? 0.13 : 0.19) * (mood === 'calm' || mood === 'menu' ? 1 : 0.8),
        e % 2 ? 0.35 : -0.35,
      );
    if (hot > 0.7) marimba(c[(e * 2) % 3] + 24, at + len / 2, 0.035, 0.4);
    /* tune: rests in every fourth part, so it does not get tiring */ if (sec !== 3 || mood === 'boss') {
      const n = motif.seq.find((q) => q.e === step % 16);
      if (n) {
        let m = 50 + degree(motif.sc, n.p) + (bar % 8 >= 4 ? -2 : 0);
        if (n.e % 4 === 0) m = fit(m, c);
        if (mood === 'fight' || mood === 'boss') {
          marimba(m + 12, at, 0.13, 0.1);
          if (mood === 'boss') M(m, at, { type: 'sawtooth', low: 1300, v: 0.07, d: 0.4, a: 0.01 });
        } else if (sec % 2) pluck(m + 12, at, 0.22, 0.1);
        else flute(m + 12, at, n.l * len, 0.085);
      }
    }
    /* drums */ if (mood === 'fight' || mood === 'boss') {
      if (e === 0 || e === 4 || (hot > 0.75 && e === 3)) kick(at, 0.42);
      if (e === 2 || e === 6) {
        rim(at, 0.16);
        noise({
          at: Math.max(0, at - ac.currentTime),
          type: 'bandpass',
          f: 1700,
          d: 0.14,
          v: 0.12,
          bus: musLow,
        });
      }
      shake(at, e % 2 ? 0.035 : 0.06);
      if (hot > 0.6 && [1, 5, 7].includes(e)) tom(at, 0.26, e === 7 ? 0.95 : 0.7);
      if (bar % 8 === 7 && e > 3) tom(at + len / 2, 0.32, 1.1 - e * 0.07);
    } else {
      if (e % 4 === 2) shake(at, 0.022);
      if (e === 0 && bar % 2 === 0 && mood === 'calm') tom(at, 0.14, 0.6);
    }
    step++;
    if (next && step % 8 === 0) {
      mood = next;
      next = null;
      step = 0;
      motif = null;
    }
  }
  function pump() {
    if (!ready || ac.state !== 'running') return;
    const t = ac.currentTime;
    if (nextT < t) nextT = t + 0.08;
    while (nextT < t + 0.28) {
      const len = 30 / MOOD[mood].bpm;
      if (vol.mus > 0 && !off) eighth(nextT, len);
      nextT += len;
    }
    if (mood !== 'boss' && t > pump.bird && vol.fx > 0 && !off) {
      pump.bird = t + 2.5 + R() * 6;
      if (heat < 0.5) bird();
    }
  }
  pump.bird = 3;
  function bird() {
    const p = (R() - 0.5) * 1.7,
      f = 2300 + R() * 1900,
      n = 2 + Math.floor(R() * 4),
      k = R() < 0.5 ? 1.35 : 0.78;
    for (let i = 0; i < n; i++)
      tone(vary(f, 0.05), {
        at: i * (0.1 + R() * 0.05),
        to: f * k,
        d: 0.09,
        v: 0.018,
        pan: p,
        echo: 0.8,
        bus: amb,
      });
  }
  /* told by the game several times a second: mood, heat 0 to 1, water 0 to 1, hush while cards or menus are open */
  function scene(s) {
    if (!ready) return;
    const t = ac.currentTime;
    heat += (clampv(s.heat || 0, 0, 1) - heat) * 0.06;
    if (s.mood !== mood) {
      if (next !== s.mood) next = s.mood;
    } else next = null;
    musLow.frequency.setTargetAtTime(s.hush ? 750 : 16000, t, 0.15);
    river.gain.setTargetAtTime((s.water || 0) * 0.075, t, 0.4);
    wind.gain.setTargetAtTime(s.quiet ? 0.012 : 0.03, t, 1);
  }

  /* squared, so that the middle of the slider is a quiet background */
  const musicLevel = () => (off ? 0 : 0.7 * vol.mus ** 2);
  const fxLevel = () => (off ? 0 : 0.45 * vol.fx ** 2),
    wepLevel = () => (off ? 0 : 0.8 * vol.wep ** 2);
  function volumes() {
    if (!ac) return;
    const t = ac.currentTime;
    fx.gain.setTargetAtTime(fxLevel(), t, 0.03);
    amb.gain.setTargetAtTime(fxLevel(), t, 0.03);
    wep.gain.setTargetAtTime(wepLevel(), t, 0.03);
    mus.gain.setTargetAtTime(musicLevel(), t, 0.05);
  }
  async function build(ctx) {
    ac = ctx;
    master = ac.createDynamicsCompressor();
    master.threshold.value = -14;
    master.knee.value = 12;
    master.ratio.value = 5;
    master.attack.value = 0.004;
    master.release.value = 0.18;
    const end = gainNode(0.95, ac.destination);
    master.connect(end);
    fx = gainNode(fxLevel(), master);
    amb = gainNode(fxLevel(), master);
    wep = gainNode(wepLevel(), master);
    mus = gainNode(musicLevel(), master);
    musLow = ac.createBiquadFilter();
    musLow.type = 'lowpass';
    musLow.frequency.value = 16000;
    musLow.connect(mus);
    const sr = ac.sampleRate;
    noiseBuf = ac.createBuffer(1, sr * 2, sr);
    {
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    }
    /* echo of a valley */ const conv = ac.createConvolver(),
      ir = ac.createBuffer(2, Math.floor(sr * 1.9), sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let q = 0;
      for (let i = 0; i < d.length; i++) {
        const u = i / d.length;
        q += (R() * 2 - 1 - q) * (0.6 - u * 0.5);
        d[i] = q * (1 - u) ** 3.2 * (i < sr * 0.012 ? 0 : 1);
      }
    }
    conv.buffer = ir;
    echo = ac.createGain();
    echo.connect(conv);
    conv.connect(gainNode(0.9, fx));
    /* the echo of the music has its own way, so that each slider also turns down its echo */ const conv2 =
      ac.createConvolver();
    conv2.buffer = ir;
    musEcho = ac.createGain();
    musEcho.connect(conv2);
    conv2.connect(gainNode(0.9, musLow));
    const loop = (type, f, q, to) => {
      const n = ac.createBufferSource(),
        l = ac.createBiquadFilter(),
        g = ac.createGain();
      n.buffer = noiseBuf;
      n.loop = true;
      l.type = type;
      l.frequency.value = f;
      l.Q.value = q;
      g.gain.value = 0;
      n.connect(l).connect(g).connect(to);
      n.start();
      return [g, l];
    };
    let wl;
    [wind, wl] = loop('bandpass', 420, 0.8, amb);
    [river] = loop('bandpass', 950, 0.5, amb);
    const w = ac.createOscillator(),
      wg = ac.createGain();
    w.frequency.value = 0.09;
    wg.gain.value = 190;
    w.connect(wg).connect(wl.frequency);
    w.start();
    await Promise.all(
      Object.entries(SAMPLES).map(async ([k, l]) => {
        bank[k] = (
          await Promise.all(
            l.map(async (s) => {
              try {
                const data = await (await fetch(s)).arrayBuffer();
                return await new Promise((ok, no) => {
                  const p = ac.decodeAudioData(data, ok, no);
                  p?.catch?.(no);
                });
              } catch (e) {
                return null;
              }
            }),
          )
        ).filter(Boolean);
      }),
    );
    ready = true;
  }
  return {
    /* browsers allow sound only after a click or key */
    wake() {
      try {
        if (!ac) {
          build(new (window.AudioContext || window.webkitAudioContext)()).catch(() => {});
          setInterval(pump, 70);
          document.addEventListener('visibilitychange', () => {
            document.hidden ? ac.suspend() : ac.resume();
          });
        }
        if (ac.state === 'suspended' && !document.hidden) ac.resume();
      } catch (e) {}
    },
    play,
    scene,
    set(v) {
      if ('fx' in v) vol.fx = clampv(v.fx, 0, 1);
      if ('wep' in v) vol.wep = clampv(v.wep, 0, 1);
      if ('mus' in v) vol.mus = clampv(v.mus, 0, 1);
      if ('off' in v) off = v.off;
      volumes();
    },
    get vol() {
      return { ...vol };
    },
    get state() {
      return ac?.state;
    },
    get ready() {
      return ready;
    },
    /* for tests: render into any audio context */ build,
    names: () => Object.keys(FX),
    eighth,
    MOOD,
    mood(m, h = 0) {
      mood = m;
      next = null;
      step = 0;
      motif = null;
      heat = h;
    },
    raw: (id) => FX[id]({ v: 1, ...(WEAPON.test(id) ? { bus: wep } : {}) }, 0.5),
  };
})();
