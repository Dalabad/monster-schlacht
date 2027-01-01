// How monsters grow: per minute, and per minute squared. two: extra health with two players, more: what each further one adds (less, because a third hero adds little damage).
export const GROW = {
  hp: 0.12,
  hp2: 0.16,
  dmg: 0.08,
  dmg2: 0.05,
  from: 2,
  easy: 0.6,
  two: 1.5,
  more: 0.25,
  coHp: 0.06,
  coDmg: 0.035,
  soloPack: 0.7,
  soloDmg: 0.5,
}; // solo: nobody can help you up, so packs are smaller and hits softer

// two heroes are far more than twice as strong late in a run, so monsters grow faster in co-op (coHp, coDmg: added per minute)
export const grown = (min, a, b, hard) =>
  1 + min * a + Math.max(0, min - GROW.from) ** 2 * b * (hard ? 1 : GROW.easy); // steep from minute 2 on, because the heroes' stats multiply each other. Normal mode: GROW.easy of the steep part

/* what a second hero adds to health and damage of the monsters, min: minutes since the start */
const coHp = (min, heroes) => (heroes > 1 ? min * GROW.coHp * (1 + min * 0.12) : 0),
  coDmg = (min, heroes) => (heroes > 1 ? min * GROW.coDmg : 0);

/* how the monsters grow: factors on the values in config/enemies.js. The guide shows the same numbers. least: nests grow at least this much */
export const foeHealth = (min, hard, heroes, least = 0) =>
    (hard ? HARD.hp : 1) * (Math.max(least, grown(min, GROW.hp, GROW.hp2, hard)) + coHp(min, heroes)),
  foeHit = (min, hard, heroes) => grown(min, GROW.dmg, GROW.dmg2, hard) + coDmg(min, heroes),
  foePace = (min) => 1 + min * 0.025,
  /* what a second hero multiplies the health by, every further one raises it by less */
  foeTeam = (heroes) => (heroes < 2 ? 1 : GROW.two + GROW.more * (heroes - 2));

// Bosses are fixed: health and damage depend only on the valley (and on Hard and the number of players), never on time or level. A strong team kills them at once, a weak one hardly at all.
const BOSS_FIX = { hp: [30000, 150000, 450000], dmg: [2.2, 6, 14], moreHp: 2.5, moreDmg: 1.8, two: 1.7 };

const bossOf = (l, stage, more) =>
  l[Math.min(stage, l.length - 1)] * more ** Math.max(0, stage - l.length + 1);
export const bossHp = (stage, hard, heroes) =>
    Math.round(
      bossOf(BOSS_FIX.hp, stage, BOSS_FIX.moreHp) *
        (hard ? HARD.hp : 1) *
        (1 + (BOSS_FIX.two - 1) * (heroes - 1)),
    ),
  bossHit = (stage) => bossOf(BOSS_FIX.dmg, stage, BOSS_FIX.moreDmg);

// Hard mode: factors on the normal values, plus packs that hunt the heroes wherever they are
/* Easy: half as many monsters, and they hit 30 % weaker. Each one gives more XP, coins and power for the team attack instead, so the heroes grow as fast as in Normal. */
export const EASY = { count: 0.5, dmg: 0.7, gain: 2, acorns: 0.7 };

export const HARD = {
  hp: 1.3,
  dmg: 1.35,
  speed: 1.08,
  nest: 1.25,
  hearts: 0.55,
  guard: 0.8,
  guardFrom: 1,
  slam: 22,
  slamEvery: 4,
  hunt: 45,
  huntMin: 24,
  pack: 5,
  packGrow: 1.8,
};
