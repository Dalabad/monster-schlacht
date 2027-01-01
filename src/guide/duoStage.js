import { silence } from '../audio/playback.js';
import { build } from '../core/build.js';
import { PI, R, clamp } from '../core/math.js';
import { begin } from '../core/run.js';
import { initSettings, setHero } from '../core/settings.js';
import { G, now, setNow } from '../core/state.js';
import { warmUp } from '../core/warmUp.js';
import { ENEMIES } from '../config/enemies.js';
import { DUOS } from '../config/team.js';
import { HERO_STATS } from '../config/heroes.js';
import { Fx } from '../effects/Fx.js';
import { clearBonds } from '../effects/bond.js';
import { blasts } from '../effects/bursts.js';
import { addFoe } from '../entities/foes.js';
import { show } from '../entities/playerView.js';
import { maxHp } from '../entities/player.js';
import { drawFoes, pv } from '../render/drawFoes.js';
import { foeFar } from '../render/foeMesh.js';
import { drawGlow } from '../render/glow.js';
import { free } from '../render/pool.js';
import { gfxLevel, look, pace, ratio } from '../render/quality.js';
import { cam, ren, sun, world } from '../render/scene.js';
import { fit, fxc, vh, vw } from '../render/viewport.js';
import { bondStep } from '../systems/bond.js';
import { duoStep } from '../systems/duo.js';
import { moveFoes } from '../systems/foeStep.js';
import { hitNumber } from '../ui/hitNumbers.js';
import { fire } from '../weapons/fire.js';
import { moveShots } from '../weapons/shots.js';
import { dressAsDummy } from './dummy.js';
import { map, mapSeed } from '../world/activeMap.js';
import { SUN } from '../world/palette.js';

/* The live pictures of the guide. They run in a frame of their own, see main.js, so a paused run stays untouched.
   Two small fights in one world of the real game: left or above a hero alone, right or below the same hero with a friend. They are far apart, so that only the second one has a duo. */

const SEED = 7; // a valley with enough level ground for both fights
const DUMMY_KIND = 1; // the dummy takes the place of this monster, in this frame only
const OWNER = { bubble: 'coon', log: 'coon', bees: 'fox' }; // heroes for weapons that nobody starts with
const heroFor = (w) => Object.keys(HERO_STATS).find((h) => HERO_STATS[h].w === w) || OWNER[w];
const MATE = [-2.7, 1]; // where the friend stands, seen from the hero
const MINE_NEARER = 0.9; // m
const SPOTS = [
  [2.9, 0.4],
  [2.5, 2.5],
  [3, -2.2],
  [4.9, 1.7],
  [4.9, -1],
  [6.7, 0.5],
];

let at = [], // the two places in the valley
  duo = DUOS[0],
  mode = 'six',
  speed = 1,
  clock = 0,
  waits = [0, 0];

/* level ground without trees around it */
function findSpots() {
  const good = [];
  for (let x = -150; x <= 150; x += 2.5)
    for (let z = -150; z <= 150; z += 2.5) {
      const y = map.ground(x, z);
      if (y === null || map.tileAt(x, z)?.river) continue;
      let bad = 0;
      for (let u = -5; u <= 11 && bad < 9; u += 1.6)
        for (let w = -5; w <= 13; w += 1.6) {
          const g = map.ground(x + u, z + w),
            near1 = w < 5;
          if (g === null || map.tileAt(x + u, z + w)?.river) bad += 1;
          else if (near1 && Math.abs(g - y) > 0.3) bad += 1;
          else if (!near1 && g > y + 1) bad += 1;
          if (map.blocked(x + u, z + w, near1 ? 0.8 : 0.3)) bad += near1 ? 1 : 0.6;
        }
      good.push([bad, x, z]);
    }
  good.sort((a, b) => a[0] - b[0]);
  const a = good[0],
    b = good.find((q) => Math.hypot(q[1] - a[1], q[2] - a[2]) > 50);
  return [a.slice(1), b.slice(1)];
}

const put = (p, x, z, dir) =>
  Object.assign(p, {
    x,
    z,
    y: map.ground(x, z) ?? 0,
    dir,
    hp: maxHp(p),
    inv: 0,
    mv: 0,
    air: 0,
    px: 0,
    pz: 0,
  });

function foe(side, i) {
  const [x, z] = at[side],
    f = addFoe(mode === 'attack' ? 0 : DUMMY_KIND, x, z);
  if (!f) return;
  const home = SPOTS[i] || [9, 0];
  Object.assign(f, { side, home, born: 1, max: 1e9, hp: 1e9 });
  if (mode === 'attack') {
    Object.assign(f, { x: x + 8 + R() * 2.5, z: z + Fx.any(3.4), born: 0, max: 45, hp: 45 });
  } else Object.assign(f, { x: x + home[0], z: z + home[1] });
  f.y = map.ground(f.x, f.z) ?? 0;
}

function start() {
  const a = heroFor(duo.a),
    b = heroFor(duo.b);
  setHero(a);
  if (G) G.over = true; // without this, begin() would count the last fight as a run of the player
  begin('bot', [a, b === a ? 'hog' : b], mapSeed);
  G.t = 2;
  G.bondTip = G.demo = true;
  const [one, two, mate] = G.players;
  for (const p of G.players) Object.assign(p, { kind: 'doll', s: {}, u: {} });
  one.w = { [duo.a]: 1 };
  two.w = { [duo.a]: 1 };
  mate.w = { [duo.b]: 1 };
  clock = 0;
  waits = [0, 0];
  const n = mode === 'one' ? 1 : mode === 'six' ? 6 : 0;
  for (const side of [0, 1]) for (let i = 0; i < n; i++) foe(side, i);
  for (const p of [one, two]) p.cd[duo.a] = 0.5;
  hold();
}

/* everybody stays in place */
function hold(dt = 0) {
  const [one, two, mate] = G.players,
    dir = duo.a === 'mine' ? -PI / 2 : PI / 2;
  put(one, ...at[0], dir);
  put(two, ...at[1], dir);
  put(mate, at[1][0] + MATE[0], at[1][1] + MATE[1], PI / 2);
  for (const k in mate.w) mate.cd[k] = 1e9;
  for (const f of G.foes) {
    f.wait = 1; // never hurts a hero
    if (mode === 'attack') continue;
    /* mines need targets that come to them */
    const sway = duo.a === 'mine' ? 0.9 * (1 + Math.cos(clock * 2.3)) : 0;
    f.x = at[f.side][0] + f.home[0] + sway;
    f.z = at[f.side][1] + f.home[1];
    f.y = map.ground(f.x, f.z) ?? f.y;
    f.hp = 1e9;
    f.dir = Math.atan2(at[f.side][0] - f.x, at[f.side][1] - f.z); // it looks at the hero who attacks
    /* it stands still and shakes for a moment after a hit */
    f.shake = f.hit > 0 ? 1 : Math.max(0, (f.shake || 0) - dt * 3);
    f.t = Math.sin(clock * 24) * 0.05 * f.shake;
  }
}

/* one step of a run without everything that the two fights do not need: no spawner, no camera, no pickups */
function step(dt) {
  setNow(now + dt);
  clock += dt;
  for (const p of G.players) {
    /* the mines of the hero land nearer to the dummies, because these never come close enough to set off one at its feet */
    const mines = duo.a === 'mine' && mode !== 'attack',
      nearer = mines ? MINE_NEARER : 0;
    p.x += nearer;
    /* one mine at a time: the wait for the next one starts when the last one went off */
    if (!mines || !G.shots.some((s) => s.mine === p.i)) fire(p, dt);
    p.x -= nearer;
    show(p, dt);
  }
  moveFoes(dt);
  moveShots(dt);
  blasts();
  duoStep(dt);
  bondStep(dt);
  Fx.step(dt, now);
  for (const b of G.bits) {
    b.l -= dt;
    b.v.y -= 20 * dt;
    b.m.position.addScaledVector(b.v, dt);
    b.m.rotation.x += dt * 9;
    if (b.l <= 0) b.end = 1;
  }
  for (const f of G.fx) {
    f.l -= dt;
    const u = 1 - f.l / f.L;
    if (f.bolt) f.m.scale.x = f.m.scale.z = 0.06 * (1 - u);
    else if (f.still) f.m.scale.setScalar(f.r);
    else if (f.pop)
      f.m.scale.set(f.r * 0.5, Math.max(0.01, f.r * 2.4 * Math.sin(Math.min(1, u * 1.15) * PI)), f.r * 0.5);
    else f.m.scale.setScalar(Math.max(0.01, f.r * Math.sqrt(clamp(u, 0, 1))));
    if (f.l <= 0) f.end = 1;
  }
  for (const k of ['shots', 'bits', 'fx'])
    G[k] = G[k].filter((e) => {
      if (e.end) free(e.m);
      return !e.end;
    });
  G.foes = G.foes.filter((f) => !f.dead);
  G.gems = [];
  G.coinSrc = [];
  for (const n of G.nums) n.l -= dt;
  G.nums = G.nums.filter((n) => n.l > 0);
  if (mode === 'attack')
    for (const side of [0, 1])
      if ((waits[side] -= dt) <= 0 && G.foes.filter((f) => f.side === side).length < 9) {
        waits[side] = 0.45;
        foe(side, 9);
      }
  hold(dt);
}

/* ---------- picture ---------- */
let boxes = [];
const LENS = 34;

/* the two halves of the stage: always one above the other, because each fight is wider than high */
function split() {
  boxes = [0, 1].map((i) => [0, (i * vh) / 2, vw, vh / 2]);
  Fx.size((boxes[0][3] * Math.tan((29 * PI) / 180)) / Math.tan((LENS * PI) / 360), ratio);
  return true;
}

function aim(side) {
  const [, , w, h] = boxes[side],
    [x, z] = at[side],
    tan = Math.tan((LENS * PI) / 360),
    full = w / h > 1.4,
    wide = full ? 13.5 : 10.4,
    d = Math.max(wide / (2 * tan * (w / h)), (full ? 6.6 : 7) / (2 * tan)),
    cx = x + (full ? 2.2 : 1.9),
    cy = (map.ground(x, z) ?? 0) + 0.75,
    tilt = full ? 0.42 : 0.5;
  cam.fov = LENS;
  cam.aspect = w / h;
  cam.position.set(cx - d * 0.12, cy + d * Math.sin(tilt), z + d * Math.cos(tilt));
  cam.lookAt(cx, cy, z);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}

function draw(side) {
  const [bx, by, w, h] = boxes[side],
    [x, z] = at[side],
    y = map.ground(x, z) ?? 0;
  aim(side);
  drawFoes();
  world.sky.position.copy(cam.position);
  sun.position.set(x + SUN[0], y + SUN[1], z + SUN[2]);
  sun.target.position.set(x, y, z);
  const S = map.seen;
  S[2].copy(cam.position);
  S[0].set(x, y, z);
  S[1].set(x + 4, y, z);
  map.cull(cam.position.x, cam.position.z, look.view);
  ren.shadowMap.needsUpdate = true;
  drawGlow();
  ren.setViewport(bx, vh - by - h, w, h);
  ren.setScissor(bx, vh - by - h, w, h);
  ren.render(world, cam);
  /* the numbers of the hits */
  fxc.save();
  fxc.beginPath();
  fxc.rect(bx, by, w, h);
  fxc.clip();
  for (const n of G.nums) {
    if (Math.hypot(n.x - x, n.z - z) > 30) continue;
    pv.set(n.x, n.y, n.z).project(cam);
    if (pv.z < 1) hitNumber(n, [bx + ((pv.x + 1) / 2) * w, by + ((1 - pv.y) / 2) * h]);
  }
  fxc.restore();
}

let last = 0,
  paused = false,
  slow = 0,
  frames = 0;

function picture() {
  if (!boxes.length) return; // another page of the guide was open all the time, so there is no size yet
  fxc.clearRect(0, 0, vw, vh);
  ren.setScissorTest(true);
  for (const side of [0, 1]) draw(side);
  const w = map.group.userData.water;
  if (w) w.time.value = now;
}

function loop(t) {
  const raw = (t - last) / 1000;
  last = t;
  if (!document.hidden && !paused) {
    step(clamp(raw, 0, 0.05) * speed);
    picture();
    if (raw < 0.5) {
      slow += raw;
      if (++frames && slow >= 1) {
        pace(slow / frames, true, false);
        split();
        frames = slow = 0;
      }
    }
  }
  requestAnimationFrame(loop);
}

function resize() {
  if (!document.getElementById('c').clientWidth) return; // another page of the guide is open
  fit();
  tell('split', split());
}

/* what the guide can do with the stage */
const api = {
  /* show another pair or other monsters */
  set(next, monsters = mode) {
    duo = DUOS[next];
    mode = monsters;
    start();
  },
  set speed(v) {
    speed = v;
  },
  set paused(v) {
    paused = v;
  },
  /* what both heroes did since the last start */
  get score() {
    const [a, b] = G.players;
    return { t: clock, dealt: [a.dealt || 0, b.dealt || 0], kills: [a.kills, b.kills] };
  },
  /* gives the memory of the graphics chip back at once. Some tablets would keep it for a while */
  close() {
    paused = true;
    ren.dispose();
    ren.forceContextLoss();
  },
};

const tell = (name, detail) => window.frameElement.dispatchEvent(new CustomEvent(name, { detail })),
  breath = () => new Promise((done) => setTimeout(done, 20));

/* called by main.js. The guide hears about it through events of the frame: progress, split, ready and fail */
export async function openStage() {
  document.body.classList.add('stage');
  document.getElementById('c').removeAttribute('tabindex'); // begin() gives it the focus, which has to stay in the guide
  silence();
  try {
    ENEMIES[DUMMY_KIND] = { ...ENEMIES[0] };
    initSettings();
    await build((share) => {
      tell('progress', share);
      return breath();
    }, SEED);
    gfxLevel();
    foeFar[DUMMY_KIND] = null; // no simple model for far away
    dressAsDummy(DUMMY_KIND);
    at = findSpots();
    tell('progress', 0.8);
    await breath();
    warmUp();
    resize();
    new ResizeObserver(() => setTimeout(resize)).observe(document.getElementById('c'));
    start();
    clearBonds();
    requestAnimationFrame(loop);
    tell('ready', api);
  } catch (e) {
    console.error(e);
    tell('fail');
  }
}
