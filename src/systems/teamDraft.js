import { snd } from '../audio/playback.js';
import { CAP, WHY, makeUp } from '../config/upgrades.js';
import { COL } from '../core/constants.js';
import { $ } from '../core/dom.js';
import { G, frameMs, me } from '../core/state.js';
import { st } from '../entities/player.js';
import { cleanCard, cleanShared, num } from '../net/validate.js';
import { barred, canArm, canUp, lootRarity, roll, sameCard, take } from './cards.js';
import { mates } from './team.js';
import { Dice } from '../ui/Dice.js';
import { showGot } from '../ui/chosenCards.js';
import { deck, setDeck, setTeamKey, setTeamSeen, settle, teamKey, teamSeen } from '../ui/deck.js';
import { drawDeck, setPicked } from '../ui/deckView.js';
import { DICE_FREE, DICE_ROLL, diceOdds, drawDice, rollAge, wonBy } from '../ui/diceRoll.js';
import { wideMap } from '../ui/minimap.js';
import { closeDeck, setShop, shop } from '../ui/shop.js';

/* mateOf: the partner in a team of two, who shares cards with me. In a larger team nobody shares cards, so there is none. */
export const mateOf = () => (G.players.length === 2 ? G.players[1 - me.i] : undefined),
  online = () => G.players.some((p) => p.kind === 'net');
const worth = (c) => (c.t === 'w' ? 1.5 : c.r);
export const asFor = (p, c) =>
    c.alt?.[p.i]
      ? c.alt[p.i]
      : c.t === 's' || c.heal
        ? c
        : (c.t === 'u') === !!p.w[c.k]
          ? c
          : { ...c, t: p.w[c.k] ? 'u' : 'w' },
  canUse = (p, c) =>
    c.solo
      ? !!c.alt[p.i]
      : ((c = c.alt?.[p.i] || c), G.players.length > 1 && barred(p, c.k))
        ? false
        : c.t === 's'
          ? st(p, c.k) < (CAP[c.k] || 999)
          : p.w[c.k]
            ? canUp(p, c.k, c.up)
            : canArm(p, c.k),
  bare = (c) => ({ t: c.t, k: c.k, r: c.r, n: c.n, ...(c.up ? { up: c.up } : {}) });

/* The shared draft. Level-ups, shrines, golden chests and giant acorns lay out five cards for each hero: three shared ones, each of which can be taken only once, and two that only this hero sees (alt, one card per hero in the same place).
   The host's device keeps it in G.team: n number, w reason, c cards, p what each player holds (-1 nothing), l time left (1 to 0). The guest asks for a card with G.want.
   Alone it is the same with three cards. With three or four heroes nothing is shared: everybody has three cards of their own, as if alone (solo). */
export const PICK_TIME = 40000;
const SHARED = 3,
  OWN = 2;
export const isOwn = (c) => !!(c?.solo || (c?.alt?.[0] && c.alt[1]));

function rollTeam(why) {
  const loot = why === 3 ? 1 : 0 /* the giant acorn gives rare cards or better */,
    [a, b] = G.players;
  if (!b) return roll(a, loot);
  if (G.players.length > 2) {
    const own = G.players.map((p) => roll(p, loot));
    return [0, 1, 2]
      .map((n) => {
        const alt = own.map((l) => (l[n] ? bare(l[n]) : null)),
          c = alt.find(Boolean);
        return c && { ...c, alt, solo: 1 };
      })
      .filter(Boolean);
  }
  const l = [],
    ai = b.kind === 'bot';
  let both = true;
  /* shared cards are ones that both can use, as long as there are enough of them */ const add = (c) => {
      if (
        c &&
        l.length < SHARED &&
        (both ? canUse(a, c) && canUse(b, c) : !ai || canUse(a, c)) &&
        /* with the computer partner every card is one the player can use */ !l.some((q) =>
          sameCard(q, c, G.players),
        )
      ) {
        const q = bare(c);
        if (q.t === 'w') {
          q.r = lootRarity(loot, Math.max(st(a, 'luck'), st(b, 'luck')));
          q.up = makeUp(q.k, q.r, (a.w[q.k] ? a : b).u[q.k]);
          if (!q.up.length) return;
        }
        l.push(q);
      }
    },
    A = roll(a, loot),
    B = roll(b, loot),
    take2 = (own) => own.filter((c) => c.t !== 's').forEach(add);
  take2(A);
  take2(B);
  for (let i = 0; i < 3; i++) {
    add(A[i]);
    add(B[i]);
  }
  for (let i = 0; l.length < SHARED && i < 40; i++) {
    both = i < 28;
    roll(i % 2 ? a : b, loot).forEach(add);
  }
  /* everybody needs a card of their own, whatever the other one takes */
  for (const p of G.players)
    for (let i = 0; l.filter((c) => canUse(p, c)).length < 2 && i < 20; i++) {
      const c = roll(p, loot).find(
          (c) => c.t === 's' && (!ai || canUse(a, c)) && !l.some((q) => q.k === c.k),
        ),
        j = l.findIndex((c) => !canUse(p, c));
      if (c && j >= 0) l[j] = bare(c);
    }
  /* a card that one of two people switched off, or a weapon card they cannot use (no free slot, or fully upgraded): they see another one in its place, which only they can take */
  if (!ai)
    for (const c of l)
      for (const p of G.players)
        if (barred(p, c.k) || (c.t !== 's' && !canUse(p, c)))
          for (let i = 0; i < 20 && !c.alt?.[p.i]; i++) {
            const o = roll(p, loot).find(
              (o) =>
                o.t !== 'u' &&
                !barred(p, o.k) &&
                canUse(p, o) &&
                !l.some((q) => q.k === o.k || q.alt?.[p.i]?.k === o.k),
            );
            if (o) (c.alt ||= [null, null])[p.i] = bare(o);
          }
  /* two more for each hero, which the other one neither sees nor can take */
  const mine = G.players.map((p, i) => {
    const own = [];
    for (let n = 0; own.length < OWN && n < 40; n++)
      for (const c of n ? roll(p, loot) : i ? B : A)
        if (
          own.length < OWN &&
          canUse(p, c) &&
          ![...own, ...l].some((q) => sameCard(q, c, [p]) || (q.alt?.[i] && sameCard(q.alt[i], c, [p])))
        )
          own.push(bare(c));
    return own;
  });
  for (let n = 0; n < OWN; n++)
    if (mine[0][n] && mine[1][n]) l.push({ ...mine[0][n], alt: [mine[0][n], mine[1][n]] });
  return l;
}

export const heldBy = (i) => {
  const t = G.team;
  return !t ? -1 : rollAge(t) < DICE_ROLL ? t.r[0] : i === me.i && G.want?.[0] === t.n ? G.want[1] : t.p[i];
};

const bestFor = (p) => {
  const t = G.team;
  let b = -1;
  t.c.forEach((c, i) => {
    if (
      canUse(p, c) &&
      (c.alt || !t.p.includes(i)) &&
      (b < 0 || worth(asFor(p, c)) > worth(asFor(p, t.c[b])))
    )
      b = i;
  });
  return b;
};

export function draft() {
  const host = G.mode !== 'guest';
  if (host && !G.team && G.queue.length && !G.over) {
    const w = G.queue.shift(),
      c = rollTeam(w);
    G.teamN = (G.teamN || 0) + 1;
    if (c.length) G.team = { n: G.teamN, w, c, p: G.players.map(() => -1), l: 1, wait: 0 };
  }
  const t = G.team;
  if (!t) {
    if (!$('dice').hidden) $('dice').hidden = true;
    if (deck && !shop) closeDeck();
    return;
  }
  drawDice(t);
  if (t.n !== teamSeen || deck !== t.c) {
    const fresh = t.n !== teamSeen;
    setTeamSeen(t.n);
    setShop(null);
    setDeck(t.c);
    if (fresh) G.offer = { at: performance.now(), w: t.w, c: t.c };
    setPicked(null);
    setTeamKey('');
    wideMap(false);
    if (document.pointerLockElement) document.exitPointerLock?.();
    $('cards').classList.toggle('loot', t.w === 3);
    if (fresh) {
      settle();
      snd('lvl');
      if (deck.some((c) => c.r > 1)) snd('rare');
      if (online() && mateOf())
        setTimeout(async () => {
          await document.fonts?.load('900 70px "Londrina Solid"', '0123456789').catch(() => 0);
          Dice.stage([COL[0], COL[1]]);
        }, 600); /* ready before it is needed */
    }
    drawDeck(fresh);
  }
  const held = G.players.map((p) => heldBy(p.i)),
    key = [mateOf() ? held : held[me.i], rollAge(t) < DICE_ROLL, JSON.stringify(mateOf()?.w)].join();
  if (t.held && mates().some((p) => held[p.i] >= 0 && held[p.i] !== t.held[p.i])) snd('mate');
  t.held = held;
  if (key !== teamKey) {
    setTeamKey(key);
    drawDeck();
  }
  if (!host) return;
  const m = mateOf(),
    still = paused2();
  if (
    m?.kind === 'net' &&
    !t.r &&
    t.p[0] >= 0 &&
    t.p[0] === t.p[1] &&
    !t.c[t.p[0]].alt /* two different cards in one place: no conflict */
  ) {
    const a = 1 + Math.floor(Math.random() * 20),
      b = 1 + ((a + Math.floor(Math.random() * 19)) % 20),
      hi = Math.max(a, b),
      lo = Math.min(a, b);
    t.r = [t.p[0], ...(Math.random() < diceOdds(0) ? [hi, lo] : [lo, hi])];
    t.at = performance.now();
    t.p[1 - wonBy(t)] = -1;
    t.l = Math.max(t.l, 0.5);
    t.wait = 0;
    drawDice(t);
  }
  if (rollAge(t) < DICE_FREE) return;
  if (online() && !still) t.l -= frameMs / PICK_TIME;
  /* the computer partner always waits for the player, and gives way when the player changes their mind */
  if (m?.kind === 'bot' && wonBy(t) !== 1) {
    if (t.p[0] < 0 && bestFor(G.players[0]) >= 0) {
      t.p[1] = -1;
      t.think = 0;
    } else if (t.p[1] < 0 && !still && (t.think = (t.think || 0) + frameMs) > 450) t.p[1] = bestFor(m);
  }
  if (G.players.length > 2 && !still && (t.think = (t.think || 0) + frameMs) > 450)
    for (const p of G.players) if (p.kind === 'bot' && t.p[p.i] < 0) t.p[p.i] = bestFor(p);
  const late = t.l <= 0,
    open = G.players.filter((p) => t.p[p.i] < 0 && bestFor(p) >= 0);
  if (late) for (const p of open) t.p[p.i] = bestFor(p); /* time is up: the rarest card that is left */
  const now2 = t.p.join();
  if (now2 !== t.was) {
    t.was = now2;
    t.wait = 0;
  }
  if (open.length && !late) return;
  t.wait += still ? 0 : frameMs;
  if (t.wait < (G.players[1] ? (t.r ? 700 : online() ? 1200 : 1100) : 0)) return;
  for (const p of G.players) {
    let c = t.c[t.p[p.i]];
    if (!c) continue;
    c = asFor(p, c);
    if (p.kind === 'net') {
      (p.given ||= []).push([t.n, bare(c)]);
      if (p.given.length > 3) p.given.shift();
    } else {
      take(p, c);
      showGot(p, c);
    }
  }
  G.team = null;
  snd('take');
  closeDeck();
}

export const paused2 = () => !$('stop').hidden || mates().some((p) => p.paused);

/* hold a card, or let it go again. The partner's card is taken: talk about it */
export function claim(i) {
  const t = G.team,
    c = t?.c[i];
  if (!c || !canUse(me, c) || rollAge(t) < DICE_FREE || wonBy(t) === me.i || (t.r && t.r[0] === i)) return;
  if (mateOf()?.kind === 'bot' && t.p[1] === i) {
    t.p[1] = -1;
    t.think = 0;
  }
  if (t.r) t.skip = true;
  const v = heldBy(me.i) === i ? -1 : i;
  if (G.mode === 'guest') G.want = [t.n, v];
  else t.p[me.i] = v;
  snd('tick');
  setPicked(null);
  setTeamKey('');
}

export function readTeam(o, from) {
  if (G.mode === 'host') {
    const t = G.team,
      w = o.dc;
    if (!t || !Array.isArray(w) || w[0] !== t.n || wonBy(t) === from.i) return;
    const i = Math.floor(num(w[1], -1, SHARED + OWN - 1, -1));
    if (t.r && i === t.r[0]) return;
    /* lost in the dice roll */ if (i !== t.p[from.i] && (i < 0 || (t.c[i] && canUse(from, t.c[i]))))
      t.p[from.i] = i;
    return;
  }
  const q = o.d,
    c = Array.isArray(q?.c) ? q.c.slice(0, SHARED + OWN).map(cleanShared) : [];
  const mineOf = Array.isArray(o.dr) && o.dr[me.i];
  if (Array.isArray(mineOf))
    for (const r of mineOf.slice(0, 3))
      if (Array.isArray(r) && num(r[0], 0, 1e6) > (G.givenSeen || 0)) {
        G.givenSeen = num(r[0], 0, 1e6);
        const k = cleanCard(r[1]);
        if (k) {
          take(me, k);
          showGot(me, k);
          snd('take');
        }
      }
  if (!c.length || !c.every(Boolean)) {
    G.team = null;
    G.want = null;
    return;
  }
  const n = num(q.n, 1, 1e6),
    p = G.players.map((_, i) => Math.floor(num(q.p?.[i], -1, SHARED + OWN - 1, -1)));
  if (G.team?.n !== n) {
    if (n <= (G.givenSeen || 0)) return;
    G.team = { n, c, w: 0, p, l: 1 };
    G.want = null;
  }
  Object.assign(G.team, {
    p,
    w: Math.floor(num(q.w, 0, WHY.length - 1)),
    l: num(q.l, 0, 1),
    q: num(q.q, 0, 99),
  });
  const r = Array.isArray(q.r)
    ? [num(q.r[0], 0, c.length - 1), num(q.r[1], 1, 20), num(q.r[2], 1, 20)].map(Math.floor)
    : null;
  if (r && !G.team.r && r[1] !== r[2]) {
    G.team.r = r;
    G.team.at = performance.now();
    G.want = [n, wonBy(G.team) === 1 ? r[0] : -1];
  }
}
