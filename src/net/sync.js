import { snd } from '../audio/playback.js';
import { ENEMIES } from '../config/enemies.js';
import { BELL_TIME, MAGNET, SHRINE_TIME } from '../config/places.js';
import { SLOTS } from '../config/progress.js';
import { RUN_TIME } from '../config/rules.js';
import { MAX_WEAPONS } from '../config/upgrades.js';
import { $ } from '../core/dom.js';
import { personName } from '../core/format.js';
import { R, clamp } from '../core/math.js';
import { finish } from '../core/run.js';
import { cleanBans, nick } from '../core/settings.js';
import { G, me, now } from '../core/state.js';
import { pop } from '../effects/bursts.js';
import { turn } from '../entities/movement.js';
import { maxHp, up } from '../entities/player.js';
import { Board } from './Board.js';
import { AHEAD, TOP_SPEED, runOn, share, speedOf } from './glide.js';
import { Net } from './Net.js';
import { ABC, pack, packPos, unpack, unpackPos } from './pack.js';
import { cleanBuild, cleanCard, num } from './validate.js';
import { MAXF } from '../render/foeMesh.js';
import { GEMS, gemTier } from '../render/gemMesh.js';
import { purse } from '../systems/economy.js';
import { readState, stateOf } from '../systems/foeSkills.js';
import { packFight, readFight } from '../systems/bossFight.js';
import { packHazards, readHazards } from '../systems/hazards.js';
import { gotDrop } from '../systems/drops.js';
import { gotXp } from '../systems/gems.js';
import { heal } from '../systems/health.js';
import { blowNest } from '../systems/kills.js';
import { startMagnet } from '../systems/placeStep.js';
import { WAVE, warn } from '../systems/strikes.js';
import { painOf, readTally } from '../systems/tally.js';
import { mates } from '../systems/team.js';
import { readPower } from '../systems/teamAttack.js';
import { mateOf, readTeam } from '../systems/teamDraft.js';
import { moveOn } from '../systems/valley.js';
import { showGot } from '../ui/chosenCards.js';
import { deck } from '../ui/deck.js';
import { drawDeck } from '../ui/deckView.js';
import { alone, leftRun } from '../ui/lobby.js';
import { say } from '../ui/message.js';
import { shop } from '../ui/shop.js';
import { learn } from '../ui/unlockNote.js';
import { map } from '../world/activeMap.js';

/* ---------- network ---------- */
export let sendT = 0; /* what the others need to see of a hero. The host passes on what each guest sent, because guests only hear the host. */

const packOf = (p) => [
    +p.x.toFixed(2),
    +p.y.toFixed(2),
    +p.z.toFixed(2),
    +p.dir.toFixed(2),
    +(p.air > 0.08),
    +!!p.mv,
    p === me ? (shop ? 2 : 0) : p.picking || 0,
    p.id,
    +(p === me ? !$('stop').hidden : !!p.paused),
    1,
    p.slots,
    p.ban,
    +(p.runX || 0).toFixed(2),
    +(p.runZ || 0).toFixed(2),
  ],
  buildOf = (p) => ({ w: p.w, s: p.s, u: p.u });

/* how fast the heroes of this device run, measured from one message to the next. A hidden tab stands still. */
function clockHeroes() {
  for (const p of G.players) {
    if (p.kind === 'net') continue;
    const l = p.sentAt;
    if (l && now - l.t < 0.01 && !document.hidden) continue;
    [p.runX, p.runZ] = l && !document.hidden ? speedOf(p.x - l.x, p.z - l.z, now - l.t) : [0, 0];
    p.sentAt = { x: p.x, z: p.z, t: now };
  }
}

/* the same message is read again in every frame until a new one arrives. Meanwhile the hero runs on, but not into a wall or off the map. */
function aimOf(p, a) {
  const x = num(a[0], -200, 200, p.x),
    y = num(a[1], -60, 80, p.y),
    z = num(a[2], -200, 200, p.z);
  if (p.news !== a) {
    p.news = a;
    p.heard = now;
    p.runX = num(a[12], -TOP_SPEED, TOP_SPEED);
    p.runZ = num(a[13], -TOP_SPEED, TOP_SPEED);
    p.aim = [x, y, z];
  }
  if (!G.hold && !p.down && !a[8] && (p.runX || p.runZ)) {
    const [nx, nz] = runOn(x, z, p.runX, p.runZ, now - p.heard),
      g0 = map.ground(x, z),
      g = map.ground(nx, nz);
    if (g0 !== null && g !== null && g - p.aim[1] < 0.95 && !map.blocked(nx, nz, 0.38))
      p.aim = [nx, a[4] ? y : y + g - g0, nz];
  }
  return p.aim;
}

function readMate(p, a, dt) {
  if (!Array.isArray(a)) return;
  const [x, y, z] = aimOf(p, a),
    k = share(Math.hypot(x - p.x, z - p.z), dt);
  p.x += (x - p.x) * k;
  p.y += (y - p.y) * k;
  p.z += (z - p.z) * k;
  turn(p, num(a[3], -1e4, 1e4), dt);
  p.air = a[4] ? 1 : 0;
  p.mv = !!a[5] && now - p.heard < AHEAD;
  p.picking = Math.floor(num(a[6], 0, 2));
  p.paused = !!a[8];
  p.left = num(a[9], 0, 1, 1);
  p.slots = Math.floor(num(a[10], SLOTS, MAX_WEAPONS, SLOTS));
  p.ban = cleanBans(a[11]);
}

/* o: what this hero's own device sent, directly or passed on by the host */
function readPlayer(m, o, dt) {
  readMate(m, o.me, dt);
  m.act = o.act === 'r' ? 'r' : '';
  m.nick = Board.nick(o.nick) || m.nick;
  if (Array.isArray(o.got) && num(o.got[0], 0, 1e6) > (m.gotSeen || 0)) {
    m.gotSeen = num(o.got[0], 0, 1e6);
    const c = cleanCard(o.got[1]);
    if (c) showGot(m, c);
  }
  const b = cleanBuild(o.b);
  if (!Object.keys(b.w).length) return;
  const was = JSON.stringify(buildOf(m));
  m.w = b.w;
  m.s = b.s;
  m.u = b.u;
  if (deck && mateOf() && was !== JSON.stringify(buildOf(m))) drawDeck();
}

function fromGuest(p, o, dt) {
  p.stage = Math.floor(num(Array.isArray(o.st) ? o.st[0] : 0, 0, 99));
  p.ag = o.ag === 1;
  if (p.stage !== G.stage) return;
  if (G.ask) G.ask.v[p.i] = Math.floor(num(o.vt, 0, 2));
  readPlayer(p, o, dt);
  readTeam(o, p);
  readPower(o, p);
  p.purse = Math.floor(num(o.pu, 0, 1e7));
  const q = Math.floor(num(o.mags, 0, 31)) & ~G.mags;
  for (let i = 0; i < 5; i++) if (q & (1 << i)) startMagnet(i);
  if (num(o.heal, 0, 1e5) > (p.healSeen || 0)) {
    p.healSeen = num(o.heal, 0, 1e5);
    if (up(p)) heal(p, maxHp(p) * 0.6, 'soup');
  }
}

function fromHost(o, dt) {
  const st = Array.isArray(o.st) ? o.st : [0],
    stage = Math.floor(num(st[0], 0, 99));
  if (stage > G.stage) {
    G.heard = now;
    readTeam(o);
    moveOn(stage, num(st[1], 0, 1e5, G.t + RUN_TIME));
    return;
  }
  if (stage !== G.stage) return;
  if (!G.moving) {
    G.bossAt = num(st[1], 0, 1e5, G.bossAt);
    G.bell = num(o.bl, 0, BELL_TIME, 0);
  }
  const q = o.ak;
  learn(o.bk?.[me.i]);
  G.ask =
    Array.isArray(q) && Array.isArray(q[0])
      ? {
          v: G.players.map((p, i) => (p === me ? G.vote : Math.floor(num(q[0][i], 0, 2)))),
          l: num(q[1], 0, 1),
        }
      : null;
  for (const p of mates()) {
    if (!p.i) {
      readPlayer(p, o, dt);
      p.ag = o.ag === 1;
      continue;
    }
    const l = Array.isArray(o.ps) && o.ps[p.i];
    if (!Array.isArray(l)) continue;
    readPlayer(p, { me: l[0], b: l[1], act: l[2], got: l[3], nick: l[4] }, dt);
    p.ag = l[6] === 1;
    if (l[5] === 1 && !p.ai) {
      p.ai = true;
      if (!G.over) say(`${personName(p)} left. The computer takes over.`);
    }
  }
  readTeam(o);
  readPower(o);
  readWorld(o);
  if (!G) return;
  G.hunts = num(o.h, 0, 1e4);
  G.nestHp = Array.isArray(o.n)
    ? o.n
        .slice(0, 8)
        .filter(Array.isArray)
        .map((a) => [Math.floor(num(a[0], 0, 23)), num(a[1], 0, 1)])
    : [];
  if (o !== G.lastMsg) {
    G.lastMsg = o;
    G.heard = now;
  } /* the same message is read again in every frame until a new one arrives */
}

export function sync(dt) {
  if (G.mode !== 'host' && G.mode !== 'guest') return;
  if (G.mode === 'host') {
    const L = Net.guests();
    for (const p of G.players) {
      if (p.kind !== 'net') continue;
      const o = L.find((q) => q.peer === p.peer)?.p;
      if (!o || (o.lobby && o.left === G.run)) leftRun(p);
      else if (o.run === G.run) fromGuest(p, o, dt);
    }
    if (G.mode !== 'host') return;
  } else {
    const o = Net.other();
    if (!G || !Net.room) return;
    if (o?.lobby && o.left === G.run) {
      alone();
      return;
    }
    if (o?.run === G.run) fromHost(o, dt);
  }
  if (!G || !Net.room) return;
  sendT -= dt;
  if (sendT > 0) return;
  sendT = 1 / 15;
  clockHeroes();
  const out = {
    nick,
    act: me.act || '',
    got: me.gotMine || null,
    me: packOf(me),
    b: buildOf(me),
    run: G.run,
    lobby: 0,
    busy: 0,
    ls: null,
    st: [G.stage, G.bossAt],
    vt: G.vote || 0,
    dc: G.want || null,
    pr: G.pressed || 0,
    nq: G.nutAsk || null,
    heal: G.healed || 0,
    pu: purse(me),
    mags: G.askMags,
    ag: G.again ? 1 : 0,
  };
  if (G.mode === 'host') {
    const P = G.players,
      w = G.waves[G.waves.length - 1] || [0, 0],
      t = G.team,
      q = G.nut;
    out.to = seatsOf();
    out.ros = P.map((p) => p.id);
    out.go = 1;
    out.hard = G.hard;
    out.easy = G.easy;
    out.f = G.foes
      .map(
        (f) =>
          pack(f.id) +
          ABC[f.k * 2 + (f.kid ? 1 : 0)] +
          packPos(f.x) +
          packPos(f.z) +
          pack(Math.log2(Math.max(1, f.max)) * 300) +
          ABC[clamp(Math.ceil((f.hp / f.max) * 90), 0, 90)],
      )
      .join('');
    out.g = [...G.gems]
      .sort((a, b) => (b.k || 0) - (a.k || 0))
      .slice(0, 130)
      .map((g) => ABC[g.k || (gemTier(g.v) ? 4 + gemTier(g.v) : 0)] + packPos(g.x) + packPos(g.z))
      .join('');
    /* s: the state of the match, q: what only the host knows about each hero, ps: what the other guests sent */
    out.s = [
      +G.t.toFixed(1),
      G.lvl,
      +G.xp.toFixed(1),
      G.kills,
      G.open,
      G.bonus,
      +G.hold,
      G.over ? (G.won ? 2 : 1) : 0,
      G.boss ? +(Math.max(0, G.boss.hp) / G.boss.max).toFixed(3) : -1,
      G.slams,
      G.waveN,
      Math.round(w[0]),
      Math.round(w[1]),
      G.boomN,
      ...(G.booms[G.booms.length - 1] || [0, 0]).map(Math.round),
      G.cleared,
      G.shrines,
      G.mags,
      ...G.charge.map((v) => +v.toFixed(1)),
      ...G.pulls.map((v) => +v.toFixed(1)),
      ...map.peaks.map((p) => +(p.hold || 0).toFixed(2)),
    ];
    out.q = P.map((p) => [
      Math.round(p.hp),
      p.down ? 1 + (p.helpers || 0) : 0 /* down, and how many are helping */,
      +p.rev.toFixed(1),
      +(p.inv > 0),
      +p.fury.toFixed(1),
      +p.swift.toFixed(1),
      p.kills,
      p.pts,
      p.got2 || 0,
      p.last2 || 0,
      +(p.powT > 0),
      ...p.took,
      Math.round(p.earn),
    ]);
    out.ps = P.map((p) =>
      p === me
        ? 0
        : [packOf(p), buildOf(p), p.act || '', p.gotMine || null, p.nick || '', +(p.kind === 'bot'), +!!p.ag],
    );
    out.h = G.hunts || 0;
    out.k = G.strikes.map((q) => [
      q.id,
      +q.x.toFixed(1),
      +q.z.toFixed(1),
      q.r,
      +Math.max(0, q.t).toFixed(2),
      q.kind || 0,
    ]);
    out.hz = packHazards();
    out.wk = packFight(G.boss);
    out.fs = G.foes
      .filter(stateOf)
      .map((f) => pack(f.id) + ABC[stateOf(f)])
      .join('');
    out.d = t
      ? { n: t.n, w: t.w, c: t.c, p: t.p, r: t.r || null, l: +Math.max(0, t.l).toFixed(3), q: G.queue.length }
      : null;
    out.dr = P.map((p) => p.given || 0);
    out.bl = +(G.bell || 0).toFixed(1);
    out.tl = G.over
      ? P.map((p) => [
          Object.fromEntries(Object.entries(p.by || {}).map(([k, v]) => [k, v.map(Math.round)])),
          p.slain || {},
          Math.round(p.dealt || 0),
          Math.round(p.taken || 0),
          painOf(p),
        ])
      : null;
    out.bk = P.map((p) => p.book || []);
    out.ak = G.ask ? [G.ask.v, +Math.max(0, G.ask.l).toFixed(2)] : null;
    out.pw = [+G.pow.toFixed(2), G.powN, ...(G.powAt || [0, 0]).map(Math.round)];
    out.nu = [
      G.nutN,
      ...(G.nutAt2 || [0, 0]).map(Math.round),
      ...(q ? [q.id, +q.x.toFixed(1), +q.z.toFixed(1), q.by, q.to] : []),
    ];
    out.n = G.foes
      .filter((f) => f.d.core)
      .slice(0, 8)
      .map((f) => [f.nest, +(f.hp / f.max).toFixed(2)]);
  }
  Net.send(out);
}

/* the guests of this run in the order of their heroes, '' for one who left */
const seatsOf = () => G.players.slice(1).map((p) => (p.kind === 'net' ? p.peer : ''));

function readWorld(o) {
  const s = o.s;
  if (!Array.isArray(s) || o.run !== G.run) return;
  let at = 0;
  const n = (x, y) => num(s[at++], x, y);
  G.t = n(0, 1e5);
  G.lvl = n(1, 999);
  G.xp = n(0, 1e6);
  G.kills = n(0, 1e6);
  G.open = n(0, 15);
  at++;
  G.hold = !!s[at++];
  const end = s[at++],
    boss = n(0, 1);
  G.slams = n(0, 1e5);
  const wave = n(0, 1e5),
    wx = n(-200, 200),
    wz = n(-200, 200);
  if (wave !== G.waveN) {
    G.waveN = wave;
    G.waves.push([wx, wz]);
  }
  const boom = n(0, 1e5),
    bx = n(-200, 200),
    bz = n(-200, 200);
  if (boom !== G.boomN) {
    G.boomN = boom;
    G.booms.push([bx, bz]);
  }
  G.cleared = Math.floor(n(0, 2 ** 24 - 1));
  G.shrines = Math.floor(n(0, 63));
  G.mags = Math.floor(n(0, 31));
  G.charge = G.charge.map(() => n(0, SHRINE_TIME));
  G.pulls = G.pulls.map(() => n(0, MAGNET.time));
  map.peaks.forEach((p) => {
    p.hold = n(0, 3);
  });
  if (Array.isArray(o.q))
    for (const p of G.players) {
      const l = o.q[p.i];
      if (!Array.isArray(l)) continue;
      const v = (i, x, y) => num(l[i], x, y),
        was = p.hp;
      p.hp = v(0, 0, 1e4);
      p.down = !!l[1];
      p.helpers = p.down ? Math.max(0, Math.floor(v(1, 0, 4)) - 1) : 0;
      p.rev = v(2, 0, 3);
      p.inv = l[3] ? 0.1 : 0;
      p.fury = v(4, 0, 10);
      p.swift = v(5, 0, 10);
      p.kills = v(6, 0, 1e6);
      p.pts = v(7, 0, 1e8);
      p.earn = v(15, 0, 1e7);
      if (p !== me) {
        p.powT = l[10] ? 1 : 0;
        continue;
      }
      if (l[10]) p.powT = 1;
      if (p.hp < was - 2) {
        snd('ouch');
        G.shake = 0.3;
      }
      if (v(8, 0, 1e5) > (p.got2 || 0)) {
        p.got2 = v(8, 0, 1e5);
        const k = Math.floor(v(9, 0, 4));
        if (k) gotDrop(k);
      }
      p.took.forEach((n, i) => {
        const w = Math.floor(v(11 + i, 0, 1e6));
        if (w > n) {
          p.took[i] = w;
          gotXp(i, Math.min(30, w - n));
        }
      });
    }
  if (typeof o.f === 'string' && o.f !== G.lastF) {
    G.lastF = o.f;
    const byId = new Map(G.foes.map((f) => [f.id, f])),
      nextL = [];
    for (let i = 0; i + 9 < o.f.length && nextL.length < MAXF; i += 10) {
      const id = unpack(o.f, i),
        c = Math.max(0, ABC.indexOf(o.f[i + 2])),
        k = Math.min(ENEMIES.length - 1, c >> 1),
        x = unpackPos(o.f, i + 3),
        z = unpackPos(o.f, i + 5);
      let f = byId.get(id);
      if (f && f.k === k) byId.delete(id);
      else {
        const d = ENEMIES[k];
        f = {
          id,
          k,
          d,
          x,
          z,
          y: (map.ground(x, z) ?? 0) - 1,
          hp: 1,
          max: 1,
          sc: d.sc * (c & 1 ? 0.6 : 1),
          t: R() * 6,
          hit: 0,
          slow: 0,
          born: 0,
          dir: 0,
        };
      }
      f.tx = x;
      f.tz = z;
      f.max = Math.round(2 ** (unpack(o.f, i + 7) / 300));
      f.hp = (f.max * Math.max(0, ABC.indexOf(o.f[i + 9]))) / 90;
      nextL.push(f);
    }
    for (const f of byId.values())
      if (f.d.core) {
        if (Math.hypot(f.x - me.x, f.z - me.z) < 45) blowNest(f);
      } else if (!f.dead && Math.hypot(f.x - me.x, f.z - me.z) < 45) pop(f);
    G.foes = nextL;
    const states = new Map();
    if (typeof o.fs === 'string')
      for (let i = 0; i + 2 < o.fs.length; i += 3) states.set(unpack(o.fs, i), ABC.indexOf(o.fs[i + 2]));
    for (const f of nextL) readState(f, states.get(f.id) || 0);
    G.boss = nextL.find((f) => f.d.boss) || null;
  }
  if (G.boss) {
    G.boss.hp = boss * G.boss.max;
    readFight(G.boss, o.wk);
  }
  if (typeof o.g === 'string') {
    G.gems = [];
    for (let i = 0; i + 4 < o.g.length && G.gems.length < 130; i += 5) {
      const c = clamp(ABC.indexOf(o.g[i]), 0, 7);
      G.gems.push({
        v: c > 4 ? GEMS[c - 4][2] : c ? 0 : 1,
        k: c > 4 ? 0 : c,
        x: unpackPos(o.g, i + 1),
        z: unpackPos(o.g, i + 3),
      });
    }
  }
  if (Array.isArray(o.k))
    for (const q of o.k.slice(0, 40))
      if (Array.isArray(q) && num(q[0], 0, 1e6) > (G.strikeSeen || 0)) {
        G.strikeSeen = num(q[0], 0, 1e6);
        const x = num(q[1], -200, 200),
          z = num(q[2], -200, 200),
          r = num(q[3], 1, 15),
          t = num(q[4], 0, 2);
        G.strikes.push({ x, z, r, t, kind: Math.floor(num(q[5], 0, 9)) });
        if (q[5] !== WAVE) warn(x, z, r, Math.max(0.05, t));
      }
  readHazards(o.hz);
  if (o.tl && !G.over) readTally(o.tl);
  if (end && !G.over) finish(end === 2);
}

export function setSendT(value) {
  return (sendT = value);
}
