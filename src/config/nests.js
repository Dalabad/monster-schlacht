// Places on the map. Monsters come from nests: a nest wakes when a player is near, and stays quiet once its pack is beaten.
export const NEST = {
  wake: 48,
  size: 13,
  perMin: 5,
  max: 56,
  sight: 32,
  coins: 8,
  grow: 0.45,
  coGrow: 0.8,
  two: 2.5,
  breed: 2,
}; // grow: extra health of the heart per minute, coGrow: the same in a team. two: health with two players, and the same step again for each further one: all of them shoot at the same heart

// Each nest breeds one kind of monster. foe: index in ENEMIES, size: how many compared to a normal pack, out: how far from the start they may lie (0 centre, 1 edge), guard: the big monster that may protect it
export const NEST_KINDS = [
  { foe: 0, size: 1.15, out: 0, guard: 'antler', c: '#ffa040' },
  { foe: 1, size: 0.8, out: 0, guard: 'drown', c: '#ff5a24' },
  { foe: 2, size: 0.85, out: 0.36, guard: 'antler', c: '#ff4a5a' },
  { foe: 3, size: 0.9, out: 0.3, guard: 'antler', c: '#8ffff0' },
  { foe: 4, size: 0.5, out: 0.5, guard: 'drown', c: '#a090ff' },
];

// Roaming packs: while a hero runs, small packs come from ahead whenever fewer than `want` monsters are near. Only every second monster carries something.
export const ROAM = {
  from: 12,
  want: 4,
  wantMin: 1,
  two: 1.5,
  hard: 1.3,
  boss: 1.3,
  run: 13,
  pause: 2.2,
  near: 30,
  size: 3,
  sizeMin: 0.5,
};
