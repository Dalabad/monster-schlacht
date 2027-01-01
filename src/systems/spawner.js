import { snd } from '../audio/playback.js';
import { FIGHTS } from '../config/bossFights.js';
import { EASY, GROW, HARD } from '../config/difficulty.js';
import { ENEMIES, isNew, kindOf } from '../config/enemies.js';
import { NEST, NEST_KINDS, ROAM } from '../config/nests.js';
import { bits } from '../core/format.js';
import { R } from '../core/math.js';
import { G } from '../core/state.js';
import { AWAY, CORE, addFoe, awayBy, perHero } from '../entities/foes.js';
import { up } from '../entities/player.js';
import { MAXF } from '../render/foeMesh.js';
import { bossOf } from './cast.js';
import { logged } from './gameLog.js';
import { payOut } from './kills.js';
import { say, setMsgT } from '../ui/message.js';
import { map } from '../world/activeMap.js';

export function ringSpot(a = 24, b = 36) {
  const l = G.players.filter(up),
    p = l[Math.floor(R() * l.length)] || G.players[0];
  for (let i = 0; i < 12; i++) {
    const t = R() * 6.28,
      d = a + R() * (b - a),
      x = p.x + Math.cos(t) * d,
      z = p.z + Math.sin(t) * d;
    if (map.ground(x, z) !== null && awayBy(x, z) >= AWAY) return [x, z];
  }
  return null;
}

export function pickFoe(min) {
  const open = ENEMIES.map((d, k) => [d, k]).filter(
      ([d]) =>
        d.n &&
        G.cast.has(d.id) &&
        isNew(d) <= G.stage &&
        (isNew(d) ? G.t - G.stageAt > d.from * 60 || isNew(d) < G.stage : min >= d.from),
    ),
    tot = open.reduce((s, [d]) => s + d.n, 0);
  let r = R() * tot;
  return (open.find(([d]) => (r -= d.n) < 0) || open[0])[1];
}

const pickNew = () => {
  const l = ENEMIES.flatMap((d, k) =>
    d.stage && d.stage <= G.stage && G.cast.has(d.id)
      ? Array(d.n * (d.stage === G.stage ? 2 : 1)).fill(k)
      : [],
  );
  return l.length ? l[Math.floor(R() * l.length)] : 0;
};

export let huntSeen = 0;

export function huntCall() {
  if ((G.hunts || 0) === huntSeen) return;
  const more = G.hunts > huntSeen;
  huntSeen = G.hunts || 0;
  if (more) {
    say('A pack is hunting you!');
    snd('horn');
  }
}

/* small packs between the nests. They need the hero to run, so standing still never pays, except against the boss */
export const few = (n) => (G.easy ? Math.max(1, Math.round(n * EASY.count)) : n),
  gain = (v) => (G.easy ? v * EASY.gain : v);

function roam(dt, min) {
  for (const p of G.players) {
    const crowd = Math.max(
      Math.min(1, G.players.length - 1),
      G.players.filter((q) => q !== p && up(q) && Math.hypot(q.x - p.x, q.z - p.z) < 30).length,
    ); /* heroes who run together meet larger packs */
    const mx = p.x - (p.ox ?? p.x),
      mz = p.z - (p.oz ?? p.z),
      k = Math.min(1, dt * 5),
      l = Math.hypot(mx, mz);
    p.ox = p.x;
    p.oz = p.z;
    if (l > 4) continue;
    p.gx = (p.gx || 0) + (mx / dt - (p.gx || 0)) * k;
    p.gz = (p.gz || 0) + (mz / dt - (p.gz || 0)) * k;
    p.ran = (p.ran || 0) + l;
    p.rest = (p.rest || 0) - dt;
    if (!up(p) || G.t < ROAM.from || p.rest > 0 || (p.ran < ROAM.run && !G.boss) || G.foes.length > MAXF - 24)
      continue;
    const near = G.foes.filter(
      (f) => !f.d.core && !f.dead && Math.hypot(f.x - p.x, f.z - p.z) < ROAM.near,
    ).length;
    if (
      near >=
      (ROAM.want + min * ROAM.wantMin) *
        (1 + (ROAM.two - 1) * crowd) *
        (G.hard ? ROAM.hard : G.easy ? EASY.count : 1) *
        (G.boss ? ROAM.boss : 1)
    )
      continue;
    const a = Math.hypot(p.gx, p.gz) > 2 ? Math.atan2(p.gx, p.gz) + R() * 1.8 - 0.9 : R() * 6.28,
      r = 23 + R() * 8,
      x = p.x + Math.sin(a) * r,
      z = p.z + Math.cos(a) * r;
    if (map.ground(x, z) === null) continue;
    p.ran = 0;
    p.rest = ROAM.pause;
    const n = few(Math.round((ROAM.size + min * ROAM.sizeMin) * (1 + 0.2 * crowd))),
      kind = pickFoe(min);
    for (let i = 0; i < n; i++) {
      const f = addFoe(R() < 0.7 ? kind : pickFoe(min), x + R() * 6 - 3, z + R() * 6 - 3, {
        poor: i % 2 === 1,
      });
      if (f) f.roam = 1;
    }
  }
}

export function director(dt) {
  const min = G.t / 60,
    two = G.players.length > 1;
  G.spawn -= dt;
  roam(dt, min);
  /* a nest sends out its pack when a hero comes near, then breeds more until its heart is destroyed. The later ones carry nothing, so waiting there does not pay. */
  if (!G.boss)
    map.places.nest.forEach((o, i) => {
      if (G.cleared & (1 << i)) return;
      const kind = NEST_KINDS[o.breed],
        n = (G.nests[i] ||= { q: 0, on: 0, left: 0, hp: 1, next: 0 }),
        l = Math.min(...G.players.filter(up).map((p) => Math.hypot(p.x - o.x, p.z - o.z)));
      if (!n.on) {
        if (l > NEST.wake) return;
        const f = addFoe(CORE + o.breed, o.x, o.z, { nest: i });
        if (!f) return;
        f.hp *= n.hp;
        n.core = f;
        n.on = 1;
        const first = !n.size;
        n.size = Math.round(
          Math.min(NEST.max, NEST.size + min * NEST.perMin) *
            (two ? perHero(1.15) : GROW.soloPack) *
            (G.hard ? HARD.nest : G.easy ? EASY.count : 1) *
            kind.size,
        );
        n.q = first ? n.size : n.left;
        n.next = 4;
        if (
          first &&
          min > (G.hard ? HARD.guardFrom : 2) &&
          R() < (G.hard ? HARD.guard : G.easy ? 0.45 * EASY.count : 0.45)
        ) {
          const e = ENEMIES.map((d, k) => [d, k])
            .filter(([d]) => d.elite && G.cast.has(d.id) && min >= d.from - 0.4)
            .sort(([a], [b]) => (b.id === kind.guard) - (a.id === kind.guard));
          if (e.length) {
            const f = addFoe(e[0][1], o.x, o.z, { nest: i });
            if (f) say(`${f.d.name} guards this nest`);
          }
        }
      }
      if (!n.hit && n.core.hp < n.core.max) n.hit = G.t;
      if (n.core.dead) {
        logged(
          'nest',
          i,
          ENEMIES[CORE + o.breed].name,
          Math.round(G.t - (n.hit ?? G.t)),
          Math.round(n.core.max),
        );
        n.on = 0;
        G.cleared |= 1 << i;
        payOut(o.x, o.z, Math.round(NEST.coins + min * 1.5));
        for (const p of G.players) p.pts += 50;
        return;
      }
      const born = (poor) => {
        const a = R() * 6.28,
          d = 2 + R() * 8;
        /* in later valleys the nests also breed the new kinds */ const k =
          G.stage && R() < 0.45 ? pickNew() : kindOf(kind.foe);
        return addFoe(k, o.x + Math.cos(a) * d, o.z + Math.sin(a) * d, { nest: i, poor });
      };
      if (n.q > 0) {
        if (G.spawn <= 0 && G.foes.length < MAXF - 20) {
          G.spawn = 0.05;
          if (born(false)) n.q--;
        }
        return;
      }
      const pack = G.foes.filter((f) => f.nest === i && !f.dead && !f.d.core);
      n.next -= dt;
      if (n.next <= 0 && l < NEST.wake && pack.length < n.size * 0.5 && G.foes.length < MAXF - 20) {
        n.next = Math.max(0.8, NEST.breed - min * 0.12) * (G.hard ? 0.75 : G.easy ? 1 / EASY.count : 1);
        born(true);
      }
      if (l > 95 && pack.every((f) => G.players.every((p) => Math.hypot(p.x - f.x, p.z - f.z) > 50))) {
        n.left = pack.filter((f) => !f.poor).length;
        n.hp = n.core.hp / n.core.max;
        n.core.dead = 1;
        n.on = 0;
        for (const f of pack) f.dead = 1;
      }
    });
  if (!G.boss && G.t > (G.hunt ||= G.hard ? HARD.hunt : 150)) {
    const all = bits(G.cleared) === map.places.nest.length;
    G.hunt = G.t + Math.max(HARD.huntMin, HARD.hunt - min * 3) * (G.hard || all ? 1 : 1.5);
    G.hunts = (G.hunts || 0) + 1;
    const s = ringSpot(26, 32),
      n = few(
        Math.round(
          (HARD.pack + min * HARD.packGrow) *
            (two ? perHero(1.3) : GROW.soloPack) *
            (G.hard || all ? 1 : 0.6),
        ),
      );
    if (s) for (let i = 0; i < n; i++) addFoe(pickFoe(min + 0.7), s[0] + R() * 7 - 3.5, s[1] + R() * 7 - 3.5);
  }
  if (!G.boss && G.t >= G.bossAt) {
    const s = ringSpot(16, 22);
    if (s) {
      G.boss = addFoe(ENEMIES.indexOf(bossOf(G.run, G.stage)), ...s);
      if (!G.boss) {
        G.foes.find((f) => !f.d.core).dead = 1;
      } else {
        for (const f of G.foes) if (f.d.core) f.dead = 1;
        /* the nests fall silent */ G.slam = 5;
        say(`${G.boss.d.name} is here. ${FIGHTS[G.boss.d.id].tip}`);
        setMsgT(7);
      }
    }
  }
}

export function setHuntSeen(value) {
  return (huntSeen = value);
}
