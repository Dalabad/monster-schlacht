// Animal heroes, generated in code. Every hero has a PS1-style body (few triangles, pixel texture).
// The mix decides what turns realistic: 0 nothing, 1 gear and eyes, 2 gear, eyes and fur.
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1));
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const LEVELS = [{ sides: 6, sub: 0, cell: 4 }, { sides: 9, sub: 0, cell: 64 }, { sides: 24, sub: 4, cell: 256 }]; // tessellation: body uses 1, real parts use 2
const MIXES = [{ name: 'Pure PS1', text: 'All low poly' }, { name: 'Real gear', text: 'Gear and eyes are real' }, { name: 'Real gear and fur', text: 'Fur is real as well' }];

const HEROES = [
  { id: 'fox', name: 'Fenn', role: 'Fox scout', weapon: 'Acorn bow', text: 'Fast and fragile. Hood, scarf, quiver.', fur: '#ef7d37', dark: '#c9581f', pale: '#fff2e0', shirt: '#1f8a83', shirt2: '#14655f', pants: '#5b4636', boot: '#3c2a28', w: .22, d: .18, hw: .29, hd: .27 },
  { id: 'bear', name: 'Bruna', role: 'Bear woodcutter', weapon: 'Splitter axes', text: 'Slow and tough. Plaid shirt, beanie, big axe.', fur: '#7d4a34', dark: '#5c3325', pale: '#d8a980', shirt: '#cf3f36', shirt2: '#7f1f28', pants: '#3b5480', boot: '#4a2f22', w: .36, d: .3, hw: .34, hd: .31 },
  { id: 'otter', name: 'Otto', role: 'Otter rock thrower', weapon: 'River rocks', text: 'Quick in water. Yellow raincoat and rain hat.', fur: '#74503f', dark: '#553729', pale: '#ecd2b0', shirt: '#f5c234', shirt2: '#c98f1c', pants: '#2f5f8c', boot: '#27465f', w: .25, d: .22, hw: .28, hd: .26 },
  { id: 'owl', name: 'Juno', role: 'Owl storm mage', weapon: 'Storm feather', text: 'Fragile, strong against crowds. Bent hat, robe, staff.', fur: '#7a74bd', dark: '#544d96', pale: '#ddd6f6', shirt: '#37306f', shirt2: '#221c4d', pants: '#e0a045', boot: '#d08a30', w: .27, d: .24, hw: .33, hd: .29 },
  { id: 'hare', name: 'Hazel', role: 'Hare medic', weapon: 'Spore cloud', text: 'New. Jumps highest. Takes over the healing cloud.', fur: '#cbb39a', dark: '#a58a70', pale: '#fff6ea', shirt: '#7fae5c', shirt2: '#557d3c', pants: '#7a5a48', boot: '#4e3a34', w: .21, d: .18, hw: .26, hd: .25 },
  { id: 'coon', name: 'Rocco', role: 'Raccoon tinkerer', weapon: 'Chimney cannon', text: 'New. Goggles and a stovepipe backpack. Takes over the cannon.', fur: '#8b90a0', dark: '#3a3b4a', pale: '#eef0f4', shirt: '#b8623a', shirt2: '#7d3d24', pants: '#4c5a4a', boot: '#35302f', w: .27, d: .23, hw: .32, hd: .28 },
  { id: 'frog', name: 'Pip', role: 'Frog sailor', weapon: 'Rope whip', text: 'Jumps high, long reach. Striped shirt, red scarf, cap.', fur: '#6cb845', dark: '#3d7a33', pale: '#e9f3b6', shirt: '#f3efe4', shirt2: '#2f5f9c', pants: '#2d4a78', boot: '#5b3a2a', w: .25, d: .22, hw: .36, hd: .28 },
  { id: 'badger', name: 'Magda', role: 'Badger blacksmith', weapon: 'Forge hammer', text: 'Tough, strong up close. Leather apron, headband, hammer.', fur: '#7c7f8c', dark: '#2b2932', pale: '#f6f3ec', shirt: '#7d3a5a', shirt2: '#54233c', pants: '#45414f', boot: '#38261f', w: .34, d: .28, hw: .32, hd: .3 },
  { id: 'hog', name: 'Iggy', role: 'Hedgehog fencer', weapon: 'Quill burst', text: 'Spines all over. Burgundy coat, white collar, rapier.', fur: '#d2a57c', dark: '#54392b', pale: '#f7e3c4', shirt: '#93283c', shirt2: '#5e1526', pants: '#efe3cd', boot: '#2f2430', w: .26, d: .23, hw: .28, hd: .27 },
  { id: 'squirrel', name: 'Tilda', role: 'Squirrel courier', weapon: 'Boomerang', text: 'Quick feet, huge tail. Blue uniform, cap, mail bag.', fur: '#7d5a48', dark: '#452c24', pale: '#f3dfc4', shirt: '#3a62b0', shirt2: '#223f7c', pants: '#e2c48c', boot: '#4d2f22', w: .22, d: .19, hw: .27, hd: .26 },
  { id: 'penguin', name: 'Nils', role: 'Penguin explorer', weapon: 'Frost horn', text: 'Cold follows them. Orange parka with fur trim, horn.', fur: '#2c3552', dark: '#1a2036', pale: '#f7f9fc', shirt: '#ef7a2e', shirt2: '#b54d17', pants: '#2c3552', boot: '#f2a531', w: .3, d: .27, hw: .3, hd: .28 },
  { id: 'mole', name: 'Mo', role: 'Mole miner', weapon: 'Fuse mines', text: 'Sees little, blows up a lot. Helmet lamp, dark glasses, dungarees.', fur: '#5a5366', dark: '#38323f', pale: '#f4aaa2', shirt: '#cf4a3c', shirt2: '#8a2620', pants: '#3c62a0', boot: '#4a3322', w: .3, d: .26, hw: .29, hd: .28 }];

const CELLS = ['fur', 'head', 'muzzle', 'torso', 'sleeve', 'paw', 'pants', 'boot', 'ear', 'tail', 'cloth', 'wood', 'metal', 'black', 'gold', 'white', 'glow', 'leather', 'cloth2', 'feather'];
const COLS = 5, ROWS = 4;
const REAL = ['wood', 'metal', 'gold', 'leather', 'glow', 'black', 'eye', 'white'], RC = 4, RR = 2; // cells with real materials
const FUR = { fur: .034, head: .03, tail: .06, paw: .016, ear: .011, muzzle: .007 }; // hair length in metres
let ENV = null; // sky reflections, set by main.js

/* ---- painted texture: every cell is drawn on a 0..1 square, u .5 is the front, y 0 is the top ---- */
function atlas(h, L, mix) {
  const n = LEVELS[L].cell, cv = document.createElement('canvas'); cv.width = COLS * n; cv.height = ROWS * n;
  const x = cv.getContext('2d'); seed = 77;
  const fill = c => { x.fillStyle = c; x.fillRect(0, 0, 1, 1); };
  const rect = (c, a, b, w, d, o = 1) => { x.globalAlpha = o; x.fillStyle = c; x.fillRect(a, b, w, d); x.globalAlpha = 1; };
  const oval = (c, a, b, rx, ry, o = 1) => { x.globalAlpha = o; x.fillStyle = c; x.beginPath(); x.ellipse(a, b, rx, ry, 0, 0, 7); x.fill(); x.globalAlpha = 1; };
  const px = 1 / Math.min(n, 64);
  const strokes = (c, k, len, o) => { for (let i = 0; i < k * (L > 1 ? 5 : 1); i++) rect(c, rnd(), rnd(), L > 1 ? .006 : px, len * (.5 + rnd()), o); };
  const shade = (o = .35) => { const g = x.createLinearGradient(0, 0, 0, 1); g.addColorStop(0, 'rgba(255,240,220,.14)'); g.addColorStop(.45, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(30,10,50,${o})`); x.fillStyle = g; x.fillRect(0, 0, 1, 1); };
  const fur = (a, b) => { fill(a); if (L) { strokes(b, 90, .07, .55); strokes('#ffffff', 40, .05, .16); shade(); } };
  const cloth = (a, b) => { fill(a); if (L) { strokes(b, 60, .03, .4); for (let i = 0; i < 5; i++) rect(b, .06 + i * .2 + rnd() * .06, .25, px * 1.5, .7, .4); rect(b, 0, .93, 1, .07); shade(.28); } };
  const eyes = (y, gap, s, iris) => { if (mix) { for (const k of [-1, 1]) oval('#1d1420', .5 + k * gap, y, s * 1.3, s * 2.2, .85); return; } for (const k of [-1, 1]) { const u = .5 + k * gap; oval('#1d1420', u, y, s * 1.25, s * 2.1); oval('#ffffff', u, y + .004, s, s * 1.8); oval(iris, u - k * s * .25, y + .01, s * .72, s * 1.35); oval('#140d18', u - k * s * .25, y + .015, s * .42, s * .9); rect('#ffffff', u - s * .3, y - s * 1.0, s * .42, s * .6); } };
  const brow = (y, gap, c) => { if (L) for (const k of [-1, 1]) { x.save(); x.translate(.5 + k * gap, y); x.rotate(k * .38); rect(c, -.055, -.018, .11, .036); x.restore(); } };
  const P = {
    fur: () => fur(h.fur, h.dark), paw: () => { h.id === 'mole' ? fur(h.pale, '#d9857c') : fur(['fox', 'coon', 'badger', 'squirrel'].includes(h.id) ? h.dark : h.fur, h.dark); },
    head() {
      fur(h.fur, h.dark);
      if (h.id === 'fox') { oval(h.pale, .33, .78, .13, .2); oval(h.pale, .67, .78, .13, .2); oval(h.pale, .5, .88, .2, .16); rect(h.dark, .485, .02, .03, .3, .6); }
      if (h.id === 'bear') { oval(h.pale, .5, .78, .13, .17); oval(h.dark, .5, .05, .5, .1, .5); }
      if (h.id === 'otter') { oval(h.pale, .5, .86, .25, .25); }
      if (h.id === 'owl') { for (const u of [.4, .6]) { oval(h.dark, u, .5, .125, .31); oval(h.pale, u, .5, .108, .27); if (L) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; rect(h.fur, u + Math.cos(a) * .088, .5 + Math.sin(a) * .22, .009, .03, .7); } } }
      if (h.id === 'hare') { oval(h.pale, .5, .84, .17, .21); oval('#ff9a9a', .36, .7, .035, .05, .5); oval('#ff9a9a', .64, .7, .035, .05, .5); }
      if (h.id === 'coon') { rect(h.pale, .24, .24, .52, .13); oval(h.dark, .38, .5, .12, .16); oval(h.dark, .62, .5, .12, .16); oval(h.pale, .5, .86, .19, .19); rect(h.dark, .48, .02, .04, .42); }
      if (h.id === 'frog') { oval(h.pale, .5, .95, .42, .2); if (L) { for (let i = 0; i < 9; i++) oval(h.dark, rnd() * .3 + (i % 2 ? .02 : .68), .15 + rnd() * .5, .022, .05, .55); rect(h.dark, .3, .735, .4, .025, .9); for (const u of [.47, .53]) oval(h.dark, u, .6, .009, .02); oval('#ff9a8a', .31, .66, .035, .05, .55); oval('#ff9a8a', .69, .66, .035, .05, .55); } return; }
      if (h.id === 'badger') { oval(h.pale, .5, .5, .27, .62); for (const k of [-1, 1]) { x.fillStyle = h.dark; x.beginPath(); x.moveTo(.5 + k * .075, 0); x.lineTo(.5 + k * .155, 0); x.lineTo(.5 + k * .145, .62); x.lineTo(.5 + k * .095, .72); x.lineTo(.5 + k * .062, .5); x.fill(); } }
      if (h.id === 'hog') { oval(h.pale, .5, .72, .24, .34); rect(h.dark, 0, 0, .2, 1); rect(h.dark, .8, 0, .2, 1); rect(h.dark, 0, 0, 1, .2); if (L) for (let i = 0; i < 16; i++) rect(h.dark, .2 + i * .038, .16, .024, .06 + (i % 3) * .035); oval('#f08a7a', .37, .72, .035, .05, .5); oval('#f08a7a', .63, .72, .035, .05, .5); }
      if (h.id === 'squirrel') { oval(h.pale, .5, .9, .13, .16); for (const u of [.4, .6]) oval('#a98468', u, .5, .062, .14); for (const k of [-1, 1]) { rect(h.dark, .5 + k * .03 - .012, 0, .024, .3); oval('#f0917c', .5 + k * .15, .74, .03, .05, .5); } }
      if (h.id === 'penguin') { oval(h.pale, .41, .55, .105, .26); oval(h.pale, .59, .55, .105, .26); oval(h.pale, .5, .8, .17, .26); oval('#ffb35a', .33, .8, .035, .07, .8); oval('#ffb35a', .67, .8, .035, .07, .8); }
      if (h.id === 'mole') { oval(h.pale, .5, .85, .13, .16, .65); oval(h.dark, .5, .1, .4, .14, .5); }
      eyes(h.id === 'owl' ? .5 : .5, h.id === 'owl' ? .1 : h.id === 'bear' ? .085 : .1, h.id === 'owl' ? .05 : .036, { fox: '#3f9a4a', bear: '#5b3420', otter: '#2f6fb0', owl: '#ffb52e', hare: '#8a4a2a', coon: '#e0a02c', badger: '#7a4a2a', hog: '#3c6fae', squirrel: '#5f8a3c', penguin: '#3aa0c8', mole: '#3a2a30' }[h.id]);
      if (h.id !== 'owl' && h.id !== 'penguin' && h.id !== 'mole') brow(.33, h.id === 'bear' ? .09 : .105, h.id === 'coon' ? h.pale : h.dark);
    },
    muzzle() { if (h.id === 'penguin') { fur('#f7a531', '#c9701a'); if (L) rect('#a8520f', 0, .47, 1, .05, .8); return; } if (h.id === 'frog') { fur(h.pale, '#c5d98a'); if (L) rect(h.dark, .12, .62, .76, .07, .9); return; } fur(h.id === 'fox' ? h.fur : h.id === 'owl' ? '#f0a733' : h.pale, h.id === 'owl' ? '#c47a18' : '#d9b896'); if (h.id === 'fox') oval(h.pale, .5, .5, .27, .7); if (L && h.id !== 'owl') { rect('#4a2530', .47, .55, .06, .3, .8); for (const u of [.3, .35, .65, .7]) rect('#4a2530', u, .45, px, px * 2); } },
    torso() {
      cloth(h.shirt, h.shirt2);
      if (!L) return;
      if (h.id === 'bear') { for (let i = 0; i < 8; i++) { rect(h.shirt2, i / 8, 0, .055, 1, .62); rect(h.shirt2, 0, i / 6, 1, .06, .62); rect('#ffd9a0', i / 8 + .085, 0, px, 1, .45); rect('#ffd9a0', 0, i / 6 + .1, 1, px, .45); } for (const u of [.4, .6, .05, .95]) rect('#33466e', u - .022, 0, .044, 1); }
      if (h.id === 'fox') { rect('#e8c27a', .482, .08, .036, .62); for (let i = 0; i < 5; i++) rect('#5b3a22', .47, .14 + i * .11, .06, .022); rect(h.pale, .42, 0, .16, .08); }
      if (h.id === 'otter') { rect(h.shirt2, .488, 0, .024, 1); for (let i = 0; i < 4; i++) { rect('#3a5a74', .515, .14 + i * .2, .055, .035); oval('#ffffff', .52, .157 + i * .2, .012, .02); } rect(h.shirt2, .28, .58, .12, .2, .7); rect(h.shirt2, .6, .58, .12, .2, .7); }
      if (h.id === 'owl') { oval(h.pale, .5, .3, .13, .42); for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) oval(h.fur, .43 + i * .046 + (j % 2) * .02, .06 + j * .12, .014, .03, .75); for (const u of [.36, .64]) rect('#ffcf55', u - .012, 0, .024, 1); }
      if (h.id === 'hare') { rect(h.pale, .39, .18, .22, .8); rect('#d9483f', .478, .3, .044, .26); rect('#d9483f', .43, .39, .14, .08); rect(h.shirt2, .39, .18, px, .8); rect(h.shirt2, .61, .18, px, .8); }
      if (h.id === 'coon') { rect(h.shirt2, .4, .0, .2, .42); rect(h.pale, .43, 0, .14, .34); rect('#6a4a2a', .3, 0, .045, 1); rect('#6a4a2a', .655, 0, .045, 1); rect('#4a3020', .55, .5, .14, .2); rect('#dfe6ee', .58, .42, .02, .14); rect('#dfe6ee', .63, .44, .02, .12); }
      if (h.id === 'frog') for (let i = 0; i < 6; i++) rect(h.shirt2, 0, .06 + i * .15, 1, .065);
      if (h.id === 'badger') { rect('#ffffff', .44, 0, .12, .1, .7); for (const k of [-1, 1]) rect('#6a4028', .5 + k * .1 - .02, 0, .04, .5); }
      if (h.id === 'hog') { rect(h.shirt2, .44, .1, .12, .8); for (let i = 0; i < 4; i++) for (const u of [.455, .545]) oval('#ffd060', u, .2 + i * .15, .013, .024); for (const k of [-1, 1]) rect('#ffd060', .5 + k * .075 - .005, .1, .01, .74); rect('#ffffff', .4, 0, .2, .1); }
      if (h.id === 'squirrel') { rect(h.shirt2, .488, 0, .024, 1); for (let i = 0; i < 4; i++) oval('#ffd060', .515, .16 + i * .17, .014, .026); rect('#ffd060', .33, .24, .07, .035); rect(h.shirt2, .6, .28, .09, .14); rect('#ffd060', .6, .28, .09, .02); }
      if (h.id === 'penguin') { rect('#ffffff', .485, 0, .03, 1, .75); for (let i = 0; i < 9; i++) rect(h.shirt2, .49, .05 + i * .1, .02, .035); for (const u of [.27, .6]) { rect(h.shirt2, u, .5, .13, .22, .8); rect('#ffffff', u, .5, .13, .03, .8); } }
      if (h.id === 'mole') { for (let i = 0; i < 10; i++) rect(h.shirt2, i / 10, 0, .045, 1, .55); for (let i = 0; i < 5; i++) rect(h.shirt2, 0, i / 5, 1, .08, .55); rect(h.pants, .36, .26, .28, .74); rect(h.pants, 0, .6, 1, .4); for (const k of [-1, 1]) { rect(h.pants, .5 + k * .115 - .02, 0, .04, .4); oval('#ffd060', .5 + k * .115, .31, .016, .03); } rect('#2c4a7c', .43, .4, .14, .17); }
      rect('#4a2c1c', 0, .84, 1, .1); rect('#ffd060', .455, .825, .09, .13); rect('#4a2c1c', .475, .86, .05, .06);
    },
    sleeve() { cloth(h.shirt, h.shirt2); if (L && h.id === 'frog') for (let i = 0; i < 4; i++) rect(h.shirt2, 0, .08 + i * .25, 1, .11); if (L && h.id === 'bear') for (let i = 0; i < 6; i++) { rect(h.shirt2, i / 6, 0, .08, 1, .6); rect(h.shirt2, 0, i / 4, 1, .1, .6); } },
    pants() { cloth(h.pants, '#241a26'); if (L) { rect('#000000', .5, 0, px, 1, .3); rect('#ffffff', .3, .3, .22, .2, .14); } },
    boot() { fill(h.boot); if (L) { strokes('#ffffff', 25, .04, .12); rect('#1c1214', 0, .84, 1, .16); for (let i = 0; i < 4; i++) rect('#e8d5b0', .43, .1 + i * .15, .14, .03); shade(.3); } },
    ear() { fur(h.fur, h.dark); oval(h.id === 'coon' ? h.pale : '#f3a9a0', .5, .66, .14, .34); if (h.id === 'fox') rect('#3a2226', 0, 0, 1, .34); if (h.id === 'coon') rect(h.dark, 0, 0, 1, .2); },
    tail() { fur(h.fur, h.dark); if (h.id === 'fox') { rect(h.pale, 0, 0, 1, .3); if (L) for (let i = 0; i < 16; i++) rect(h.pale, i / 16, .28, .035, .04 + rnd() * .1); } if (h.id === 'coon') for (let i = 0; i < 5; i++) rect(h.dark, 0, i * .2, 1, .1); if (h.id === 'bear' || h.id === 'hare') fur(h.pale, h.fur); if (h.id === 'hog') { fill(h.dark); rect('#8a6248', 0, .3, 1, .2); rect('#f2dcb4', 0, 0, 1, .3); } if (h.id === 'badger') rect(h.pale, 0, 0, 1, .25); if (h.id === 'squirrel') for (let i = 0; i < 14; i++) rect('#c9a07a', i / 14, .05 + rnd() * .2, .035, .6, .6); },
    cloth: () => cloth({ fox: '#d9483f', bear: '#2f6f7a', otter: h.shirt, owl: h.shirt, hare: '#e58a4a', coon: '#4a6a7a', frog: '#d9402f', badger: '#d0473a', hog: '#f6f1e6', squirrel: '#3a62b0', penguin: '#ef7a2e', mole: '#f7c62f' }[h.id], { fox: '#8f2530', bear: '#1d4954', otter: h.shirt2, owl: h.shirt2, hare: '#b05a2a', coon: '#2c4454', frog: '#8f2018', badger: '#8a2620', hog: '#93283c', squirrel: '#223f7c', penguin: '#b54d17', mole: '#b98412' }[h.id]),
    cloth2: () => { cloth(h.shirt2, '#120c1c'); if (L && h.id === 'owl') for (let i = 0; i < 10; i++) oval('#ffd978', rnd(), rnd() * .8, .018, .03, .9); },
    wood() { fill('#94603a'); if (L) { for (let i = 0; i < 9; i++) rect('#5e3820', rnd(), 0, px * 1.4, 1, .55); shade(.2); } },
    metal() { fill('#c4d0dd'); if (L) { rect('#ffffff', .1, 0, .16, 1, .6); rect('#7d8aa0', .6, 0, .25, 1, .6); strokes('#5b667a', 24, .05, .5); } },
    black: () => { fill('#231a28'); if (L) oval('#ffffff', .5, .25, .1, .08, .6); }, gold: () => { fill('#ffc94a'); if (L) { rect('#fff2b8', .1, 0, .2, 1, .6); rect('#c07f1c', .7, 0, .2, 1, .5); } },
    white: () => fill('#ffffff'), glow: () => { fill({ owl: '#c9b6ff', hare: '#c6ff8f', coon: '#7fe0ff', penguin: '#9fe8ff' }[h.id] || '#ffe28a'); if (L) oval('#ffffff', .5, .5, .25, .3, .8); },
    leather() { fill('#7a4a2c'); if (L) { strokes('#4a2a18', 40, .05, .5); rect('#d9a868', 0, .1, 1, .03, .7); rect('#d9a868', 0, .88, 1, .03, .7); shade(.3); } },
    feather() { fill(h.fur); if (L) { for (let j = 0; j < 6; j++) for (let i = 0; i < 9; i++) { oval(h.dark, (i + (j % 2) * .5) / 8, .1 + j * .17, .055, .1); oval(j > 3 ? h.pale : h.fur, (i + (j % 2) * .5) / 8, .075 + j * .17, .048, .085); } shade(); } }
  };
  CELLS.forEach((c, i) => { x.save(); x.beginPath(); x.rect((i % COLS) * n, Math.floor(i / COLS) * n, n, n); x.clip(); x.translate((i % COLS) * n, Math.floor(i / COLS) * n); x.scale(n, n); P[c](); x.restore(); });
  const t = new THREE.CanvasTexture(cv); t.magFilter = L > 1 ? THREE.LinearFilter : THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.anisotropy = 4; return t;
}

/* ---- shape builder ---- */
class Shape {
  constructor(L, mix = 0) { this.L = L; this.mix = mix; this.p = []; this.u = []; this.i = []; this.f = []; this.real = mix && L < 2 ? new Shape(2) : null; }
  uv(cell, u, v) { if (this.L === 2) { const k = REAL.indexOf(cell), e = 2 / 256; this.u.push((k % RC + e + u * (1 - 2 * e)) / RC, 1 - (Math.floor(k / RC) + e + (1 - v) * (1 - 2 * e)) / RR); return; } const k = CELLS.indexOf(cell), e = .5 / LEVELS[this.L].cell; this.u.push(((k % COLS) + e + u * (1 - 2 * e)) / COLS, 1 - (Math.floor(k / COLS) + e + (1 - v) * (1 - 2 * e)) / ROWS); }
  // rings: [y, radiusX, radiusZ, offsetZ, offsetX] stacked along y
  loft(rings, cell, m = M(), sides) {
    if (this.real && REAL.includes(cell)) { this.real.loft(rings, cell, m, sides); return this; }
    const i0 = this.i.length, v0 = this.p.length / 3;
    const { sides: s0, sub } = LEVELS[this.L], n = sides ? Math.max(3, Math.round(sides * [.8, 1, 1.8][this.L])) : s0;
    let r = rings.map(a => [a[0], a[1], a[2], a[3] || 0, a[4] || 0]);
    if (sub && r.length > 2) { const o = []; for (let i = 0; i < r.length - 1; i++) { const a = r[Math.max(0, i - 1)], b = r[i], c = r[i + 1], d = r[Math.min(r.length - 1, i + 2)]; for (let k = 0; k < sub; k++) { const t = k / sub; o.push(b.map((_, j) => { const v = .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); return j === 1 || j === 2 ? Math.max(.002, v) : v; })); } } o.push(r[r.length - 1]); r = o; }
    const y0 = r[0][0], y1 = r[r.length - 1][0], base = this.p.length / 3, v = V(0, 0, 0);
    r.forEach(q => { for (let k = 0; k <= n; k++) { const a = (k / n - .5) * 2 * PI; v.set(Math.sin(a) * q[1] + q[4], q[0], Math.cos(a) * q[2] + q[3]).applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.uv(cell, k / n, (q[0] - y0) / (y1 - y0 || 1)); } });
    for (let j = 0; j < r.length - 1; j++) for (let k = 0; k < n; k++) { const a = base + j * (n + 1) + k, b = a + n + 1; this.i.push(a, a + 1, b, a + 1, b + 1, b); }
    for (const e of [0, 1]) { const q = r[e ? r.length - 1 : 0], c = this.p.length / 3, s = base + (e ? (r.length - 1) * (n + 1) : 0); v.set(q[4], q[0], q[3]).applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.uv(cell, .5, e); for (let k = 0; k < n; k++) e ? this.i.push(s + k, s + k + 1, c) : this.i.push(s + k + 1, s + k, c); }
    if (this.mix === 2 && FUR[cell]) this.f.push({ i0, i1: this.i.length, v0, v1: this.p.length / 3, cell, n: n + 1, girth: 2 * PI * Math.max(...r.map(q => (q[1] + q[2]) / 2)), y0, len: y1 - y0 });
    return this;
  }
  ball(x, y, z, rx, ry, rz, cell, rot = [0, 0, 0]) { if (this.real && REAL.includes(cell)) { this.real.ball(x, y, z, rx, ry, rz, cell, rot); return this; } const n = [3, 4, 14][this.L], r = []; for (let i = 0; i <= n; i++) { const a = -PI / 2 + i / n * PI; r.push([Math.sin(a) * ry, Math.max(.001, Math.cos(a) * rx), Math.max(.001, Math.cos(a) * rz)]); } const s = LEVELS[this.L].sub; LEVELS[this.L].sub = 0; this.loft(r, cell, M(x, y, z, ...rot), rx < .06 && this.L < 2 ? 6 : 0); LEVELS[this.L].sub = s; return this; }
  box(x, y, z, a, b, c, cell, rot = [0, 0, 0]) { if (this.real && REAL.includes(cell)) { this.real.box(x, y, z, a, b, c, cell, rot); return this; } const m = M(x, y, z, ...rot), v = V(0, 0, 0); for (const [n, s, t] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]]) { const o = this.p.length / 3; for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set((n[0] + s[0] * e + t[0] * f) * a / 2, (n[1] + s[1] * e + t[1] * f) * b / 2, (n[2] + s[2] * e + t[2] * f) * c / 2).applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.uv(cell, (e + 1) / 2, (f + 1) / 2); } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } return this; }
  done() { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); if (!this.L) g = g.toNonIndexed(); g.computeVertexNormals(); return g; }
}

/* ---- rig: joints with one mesh each ---- */
const rigCache = {};
function heroParts(h, mix) {
  const L = 1, key = h.id + mix; if (rigCache[key]) return rigCache[key];
  const J = {}, j = (n, parent, x, y, z) => (J[n] = { parent, at: [x, y, z], s: new Shape(L, mix) }).s, D = true, R = false;
  const { id, w, d, hw, hd } = h, owl = id === 'owl', bird = owl || id === 'penguin', hip = .6, face = hd * .9;
  const body = j('body', null, 0, hip, 0);
  body.loft([[-.08, w * .7, d * .7], [.03, w, d], [.2, w * 1.02, d * 1.04], [.36, w * .92, d * .9], [.48, w * .62, d * .64], [.54, w * .4, d * .42]], 'torso');
  const head = j('head', 'body', 0, .5, 0);
  head.loft([[-.03, hw * .55, hd * .55], [.05, hw * .88, hd * .86], [.19, hw * 1.02, hd], [.33, hw * .96, hd * .96], [.45, hw * .7, hd * .72], [.52, hw * .25, hd * .28]], 'head');
  if (!L) for (const k of [-1, 1]) head.ball(k * hw * .45, .26, hd * .88, .04, .06, .03, 'black');
  if (id === 'frog') for (const k of [-1, 1]) { head.ball(k * .2, .5, .06, .115, .115, .11, 'fur'); if (mix) { head.ball(k * .205, .53, .115, .078, .078, .078, 'eye', [-.05, k * .22, 0]); head.ball(k * .205, .575, .105, .1, .055, .095, 'paw', [.25, k * .2, -k * .16]); } }
  else if (mix && id !== 'mole') for (const k of [-1, 1]) { const u = (owl ? .1 : id === 'bear' ? .085 : .1) * k * 2 * PI, e = owl ? .076 : .05, ex = Math.sin(u) * hw * .93, ez = Math.cos(u) * hd * .9; head.ball(ex, .245, ez, e, e, e, 'eye', [0, u * .55, 0]); head.ball(ex * 1.02, .245 + e * .62, ez - .004, e * 1.22, e * .72, e * 1.16, 'paw', [.12, u * .6, k * (id === 'bear' ? -.1 : -.26)]); }
  const mz = { fox: [[0, .15, .11], [.12, .1, .075], [.24, .045, .04]], bear: [[0, .15, .12], [.1, .13, .1], [.16, .08, .06]], otter: [[0, .17, .11], [.07, .15, .1], [.12, .08, .06]], owl: [[0, .055, .07], [.08, .045, .05, .015], [.16, .008, .01, .06]], hare: [[0, .11, .09], [.07, .1, .08], [.12, .05, .04]], coon: [[0, .13, .1], [.12, .08, .065], [.19, .04, .035]], frog: [[-.04, .24, .085], [.03, .2, .07], [.06, .1, .035]], badger: [[0, .135, .105], [.13, .09, .075], [.21, .055, .045]], hog: [[0, .115, .095], [.13, .065, .055], [.22, .03, .028]], squirrel: [[0, .1, .075], [.06, .075, .058], [.1, .045, .035]], penguin: [[0, .085, .055], [.11, .055, .038], [.21, .01, .012]], mole: [[0, .12, .09], [.13, .075, .06], [.24, .05, .045]] }[id];
  head.loft(mz, 'muzzle', M(0, .13, face, PI / 2)); const tip = mz[2][0];
  if (id === 'mole') head.ball(0, .145, face + tip + .01, .062, .052, .045, 'paw'); else if (!bird && id !== 'frog') head.ball(0, .16, face + tip, .042, .034, .03, 'black');
  if ((id === 'hare' || id === 'squirrel') && D) head.box(0, .055, face + .08, .055, .07, .02, 'white');
  for (const k of [-1, 1]) {
    if (id === 'fox') head.loft([[0, .11, .055], [.14, .085, .04], [.32, .008, .008]], 'ear', M(k * .17, .41, -.01, -.1, -k * .25, -k * .22));
    if (id === 'bear') head.ball(k * .27, .45, -.02, .11, .11, .055, 'ear');
    if (id === 'otter') head.ball(k * .27, .33, -.05, .055, .06, .035, 'ear');
    if (id === 'badger') head.ball(k * .25, .42, -.04, .08, .08, .04, 'ear'); if (id === 'hog') head.ball(k * .235, .37, .04, .07, .075, .035, 'ear', [0, k * .5, 0]);
    if (id === 'squirrel') { head.ball(k * .235, .42, -.01, .085, .1, .04, 'ear', [0, k * .35, -k * .3]); head.loft([[0, .04, .025], [.05, .028, .018], [.11, .002, .002]], 'fur', M(k * .255, .49, -.01, -.15, 0, -k * .3), 6); head.ball(k * .15, .09, hd * .72, .115, .095, .1, 'fur'); }
    if (id === 'owl') head.loft([[0, .07, .05], [.1, .05, .035], [.2, .005, .005]], 'feather', M(k * .24, .4, .04, 0, 0, -k * .7));
    if (id === 'hare') head.loft([[0, .05, .035], [.2, .085, .035, -.02], [.42, .075, .03, -.07], [.6, .01, .01, -.13]], 'ear', M(k * .1, .45, -.03, -.05, -k * .2, -k * .16));
    if (id === 'coon') head.loft([[0, .1, .05], [.1, .085, .045], [.19, .03, .02]], 'ear', M(k * .22, .4, -.01, 0, 0, -k * .35));
    if (D && ['fox', 'coon'].includes(id)) head.loft([[0, .07, .06], [.08, .05, .04], [.17, .005, .005]], id === 'fox' ? 'white' : 'fur', M(k * hw * .82, .1, .05, .2, 0, -k * 1.9), 6);
    if (R) for (let i = 0; i < 3; i++) { if (['fox', 'otter', 'coon', 'hare'].includes(id)) head.box(k * (.16 + i * .01), .12 - i * .02, face + .07, .2, .004, .004, 'black', [0, k * -.3, k * (.15 - i * .15)]); }
  }
  /* arms and legs */
  for (const k of [-1, 1]) {
    const s = k < 0 ? 'L' : 'R', a = j('arm' + s, 'body', k * (w * .78), .41, 0), f = j('fore' + s, 'arm' + s, k * .03, -.23, 0), t = id === 'bear' ? 1.35 : 1;
    if (id === 'penguin') { a.loft([[-.25, .06, .11], [-.1, .075, .12], [.05, .055, .08]], 'sleeve'); f.loft([[-.02, .078, .125], [.04, .075, .12]], 'white'); f.loft([[-.3, .012, .035, .02], [-.18, .035, .085, .02], [.02, .05, .1]], 'fur'); }
    else if (owl) { a.loft([[-.27, .06, .15], [-.1, .07, .15], [.04, .06, .08]], 'feather'); f.loft([[-.34, .01, .03, -.08], [-.2, .035, .13, -.03], [.03, .055, .15]], 'feather'); }
    else {
      a.loft([[-.25, .062 * t, .062 * t], [-.12, .072 * t, .07 * t], [.0, .08 * t, .078 * t], [.06, .045 * t, .045 * t]], 'sleeve');
      f.loft([[-.19, .058 * t, .056 * t], [-.08, .066 * t, .064 * t], [.02, .06 * t, .06 * t]], ['bear', 'coon', 'badger', 'mole'].includes(id) ? 'fur' : 'sleeve');
      const pw = id === 'mole' ? 1.35 : t; f.ball(0, -.25, .01, .078 * pw, .08 * pw, .08 * pw, 'paw'); if (id === 'mole') for (let i = -1; i < 2; i++) f.loft([[0, .02, .02], [.09, .003, .003]], 'white', M(i * .05, -.33, .05, 2.6), 5);
      if (D) { f.ball(-k * .06 * t, -.24, .05, .032, .045, .032, 'paw'); f.loft([[-.03, .074 * t, .072 * t], [.03, .074 * t, .072 * t]], ['bear', 'coon', 'badger', 'mole'].includes(id) ? 'sleeve' : 'leather', M(0, ['bear', 'coon', 'badger', 'mole'].includes(id) ? -.02 : -.16, 0)); }
      if (R) for (let i = 0; i < 3; i++) f.ball(k * .045 - k * i * .04, -.315, .035, .024, .035, .028, 'paw');
    }
    const g = j('leg' + s, null, k * w * .52, hip - .02, 0), q = j('shin' + s, 'leg' + s, 0, -.27, 0), lt = { bear: 1.4, badger: 1.25, penguin: 1.25 }[id] || 1;
    g.loft([[-.28, .075 * lt, .075 * lt], [-.12, .092 * lt, .092 * lt], [.04, .1 * lt, .1 * lt]], owl ? 'feather' : 'pants');
    q.loft([[-.16, .06 * lt, .06 * lt], [.02, .075 * lt, .075 * lt]], 'pants');
    if (owl) for (const o of [-.4, 0, .4]) q.loft([[0, .03, .025], [.17, .012, .012]], 'boot', M(0, -.27, .0, PI / 2, 0, 0).multiply(M(0, 0, 0, 0, 0, -o)), 5);
    const fl = id === 'hare' ? 1.35 : 1;
    if (id === 'penguin') { q.loft([[-.29, .05, .05], [-.12, .055, .055], [.04, .09, .09]], 'muzzle'); q.ball(0, -.285, .07, .1, .045, .16, 'muzzle'); for (const o of [-1, 0, 1]) q.ball(o * .06, -.295, .2, .035, .03, .05, 'muzzle'); }
    if (!bird) { /* the boot and its sole are round below, because they are seen from there when a hero lies, swims or turns over */ q.loft([[-.324, .05 * lt, .072 * lt * fl, .045 * fl], [-.316, .078 * lt, .104 * lt * fl, .045 * fl], [-.295, .093 * lt, .121 * lt * fl, .045 * fl], [-.24, .095 * lt, .12 * lt * fl, .045 * fl], [-.17, .075 * lt, .078 * lt, .005], [-.07, .082 * lt, .082 * lt]], 'boot'); if (D) q.loft([[-.329, .046 * lt, .066 * lt * fl, .045 * fl], [-.323, .076 * lt, .102 * lt * fl, .045 * fl], [-.31, .092 * lt, .12 * lt * fl, .045 * fl], [-.299, .096 * lt, .124 * lt * fl, .045 * fl]], 'black'); if (D) q.loft([[-.025, .092 * lt, .092 * lt], [.025, .092 * lt, .092 * lt]], 'leather', M(0, -.08, 0)); }
  }
  /* tail */
  const tail = j('tail', 'body', 0, .02, -d * .85);
  const tl = { fox: [[0, .05, .05], [.16, .12, .12, .02], [.38, .17, .17, .1], [.6, .13, .13, .24], [.8, .01, .01, .4]], coon: [[0, .06, .06], [.2, .12, .12, .03], [.45, .13, .13, .12], [.65, .09, .09, .24], [.75, .01, .01, .3]], otter: [[0, .12, .09], [.25, .1, .07, -.02], [.5, .065, .045, -.02], [.72, .01, .01, .02]], badger: [[0, .08, .07], [.16, .1, .08, .02], [.32, .02, .02, .05]] }[id];
  if (id === 'squirrel') tail.loft([[-.04, .05, .05, .02], [.08, .11, .11, -.15], [.28, .16, .16, -.24], [.52, .19, .18, -.28], [.78, .2, .18, -.31], [.96, .18, .17, -.39], [1.06, .13, .13, -.5], [1.11, .03, .03, -.58]], 'tail'); else if (id === 'mole') tail.loft([[0, .035, .035], [.16, .022, .022], [.3, .006, .006]], 'paw', M(0, 0, 0, -PI / 2 - .3)); else if (id === 'penguin') tail.loft([[0, .09, .04], [.14, .06, .03], [.24, .01, .01]], 'fur', M(0, -.02, 0, -2.2)); else if (id === 'frog') { /* no tail */ } else if (tl) tail.loft(tl, 'tail', M(0, 0, 0, -PI / 2 - (id === 'otter' ? .45 : -.1))); else if (owl) for (const k of [-1, 0, 1]) tail.loft([[0, .05, .02], [.16, .06, .02], [.28, .01, .01]], 'feather', M(0, .02, 0, -2.5, 0, k * .35), 6); else tail.ball(0, .04, -.04, .09, .09, .09, 'tail');
  if (!D) return rigCache[key] = finish(J, h, mix);

  /* outfits and gear, from the Megabonk-like level up */
  const hand = J.foreR.s, off = J.foreL.s, belt = () => { for (const k of [-1, 1]) body.box(k * w * .82, .03, d * .62, .1, .12, .07, 'leather', [0, k * .75, 0]); };
  const pole = (s, y0, y1, r, c = 'wood') => s.loft([[y0, r, r], [y1, r, r]], c, M(0, -.25, .06, PI / 2), 6);
  const skirt = (cell, flare, len) => body.loft([[-len, w * flare, d * flare * 1.1], [-.05, w * 1.12, d * 1.14], [.06, w * 1.04, d * 1.07]], cell);
  if (id === 'fox') {
    belt(); body.loft([[.4, w * .98, d * 1.05], [.46, w * 1.05, d * 1.18], [.53, w * .8, d * .9]], 'cloth'); body.box(.1, .3, d * 1.05, .08, .3, .025, 'cloth', [-.12, 0, .12]);
    body.loft([[-.22, w * 1.35, .025, -.1], [.1, w * 1.2, .03, -.03], [.42, w * .85, .035, .04]], 'cloth2', M(0, .04, -d * 1.12));
    const q = M(.1, .24, -d * 1.55, .1, 0, -.45); body.loft([[-.22, .055, .055], [.18, .075, .075]], 'leather', q, 7);
    for (let i = 0; i < (R ? 5 : 3); i++) { const o = (i - 1) * .035; body.loft([[.1, .007, .007], [.3, .007, .007]], 'wood', q.clone().multiply(M(o, 0, (i % 2) * .03)), 4); body.box(0, 0, 0, .001, .001, .001, 'white'); body.loft([[.27, .004, .025], [.36, .004, .03]], 'white', q.clone().multiply(M(o, 0, (i % 2) * .03)), 4); }
    for (let i = -4; i < 4; i++) { const a = i * .24 + .12; off.box(0, -.25 + Math.sin(a) * .52, .09 + Math.cos(a) * .52 - .42, .035, .135, .045, i === 0 || i === -1 ? 'leather' : 'wood', [-a, 0, 0]); }
    off.box(0, -.25, -.0, .008, .86, .008, 'white');
  }
  if (id === 'bear') {
    head.loft([[.33, hw * 1.05, hd * 1.06], [.43, hw * 1.04, hd * 1.05], [.55, hw * .72, hd * .75], [.62, hw * .2, hd * .2]], 'cloth'); head.loft([[.32, hw * 1.12, hd * 1.13], [.4, hw * 1.1, hd * 1.11]], 'cloth2'); head.ball(0, .65, 0, .075, .07, .075, 'white');
    pole(hand, -.55, .75, .03); const bl = [.0, -.25, .06];
    for (const k of [1]) { hand.loft([[0, .05, .1], [.14, .035, .15], [.27, .008, .24]], 'metal', M(0, bl[1] - .02, bl[2] + .62, 0, 0, 0).multiply(M(0, 0, 0, PI)), 6); hand.box(0, bl[1] + .06, bl[2] + .62, .09, .13, .17, 'metal'); }
    belt(); if (R) { body.box(0, .3, d * 1.02, .1, .1, .02, 'gold', [0, 0, .78]); }
  }
  if (id === 'otter') {
    skirt('cloth', 1.45, .26); body.loft([[.42, w * .85, d * .95], [.5, w * .95, d * 1.08], [.55, w * .7, d * .8]], 'cloth2');
    head.loft([[.31, hw * 1.55, hd * 1.6, -.05], [.35, hw * 1.12, hd * 1.14, -.02], [.36, hw * 1.05, hd * 1.08], [.5, hw * .85, hd * .88], [.58, hw * .3, hd * .3]], 'cloth'); head.loft([[.36, hw * 1.1, hd * 1.12], [.41, hw * 1.08, hd * 1.1]], 'cloth2');
    belt(); body.loft([[-.13, .07, .06], [-.06, .12, .1], [.04, .115, .095], [.06, .125, .105]], 'leather', M(-w * 1.05, -.02, .06), 9); if (R) for (let i = 0; i < 4; i++) body.loft([[-.015, .1, .1], [.015, .1, .1]], 'wood', M(w * 1.05, -.05 + i * .03, 0, 0, 0, .2), 9);
  }
  if (id === 'owl') {
    skirt('cloth2', 1.55, .32); body.loft([[.4, w * .95, d * 1.02], [.5, w * 1.08, d * 1.18], [.57, w * .7, d * .8]], 'cloth');
    head.loft([[.4, hw * 1.65, hd * 1.7], [.43, hw * 1.1, hd * 1.12], [.44, hw * .92, hd * .95], [.66, hw * .55, hd * .58, -.05], [.86, hw * .3, hd * .3, -.16], [1.0, .01, .01, -.32]], 'cloth2'); head.loft([[.44, hw * .97, hd * 1], [.51, hw * .88, hd * .92]], 'gold'); head.box(0, .475, hd * .97, .1, .1, .03, 'glow');
    pole(hand, -.55, .65, .025); hand.loft([[-.14, .01, .01], [0, .085, .085], [.18, .01, .01]], 'glow', M(0, -.25, .84, PI / 2), 5); for (const k of [-1, 1]) hand.box(k * .08, -.25, .78, .03, .03, .2, 'gold', [0, k * .5, 0]);
  }
  if (id === 'hare') {
    body.loft([[.42, w * .98, d * 1.05], [.48, w * 1.08, d * 1.2], [.54, w * .8, d * .92]], 'cloth'); body.box(-w * 1.15, .0, .02, .12, .2, .22, 'leather'); body.box(-w * 1.15 - .065, .0, .02, .01, .11, .035, 'white'); body.box(-w * 1.15 - .065, .0, .02, .01, .035, .11, 'white'); body.box(0, .22, d * 1.04, .035, .52, .02, 'leather', [0, 0, .75]);
    pole(hand, -.5, .7, .022); hand.box(0, -.25, .78, .028, .028, .1, 'gold'); hand.loft([[-.1, .06, .06], [-.05, .08, .08], [.06, .08, .08], [.12, .03, .03]], 'glow', M(0, -.42, .74), 6); hand.loft([[-.02, .095, .095], [.02, .095, .095]], 'gold', M(0, -.33, .74), 6); hand.loft([[-.02, .085, .085], [.02, .085, .085]], 'gold', M(0, -.52, .74), 6);
    for (const k of [-1, 1]) body.ball(k * .08, .54, d * .9, .045, .035, .035, k < 0 ? 'white' : 'gold');
  }
  if (id === 'coon') {
    belt(); head.loft([[.36, hw * 1.03, hd * 1.05], [.42, hw * .92, hd * .95]], 'leather'); for (const k of [-1, 1]) { head.loft([[0, .085, .085], [.06, .08, .08]], 'gold', M(k * .095, .39, hd * .86, PI / 2 - .35), 8); head.loft([[.055, .06, .06], [.066, .055, .055]], 'glow', M(k * .095, .39, hd * .86, PI / 2 - .35), 8); }
    body.box(0, .24, -d * 1.55, .4, .42, .22, 'leather'); body.box(0, .4, -d * 1.55, .43, .09, .25, 'cloth'); body.loft([[-.2, .065, .065], [.46, .065, .065], [.5, .09, .09], [.55, .09, .09]], 'metal', M(.17, .42, -d * 1.6), 7);
    hand.loft([[-.22, .1, .1], [-.12, .13, .13], [.4, .105, .105], [.44, .14, .14], [.52, .14, .14]], 'metal', M(0, -.25, .08, PI / 2)); hand.loft([[.0, .112, .112], [.03, .112, .112]], 'black', M(0, -.25, .58, PI / 2)); hand.box(0, -.13, .02, .05, .1, .1, 'wood'); for (const z of [.02, .3]) hand.loft([[-.02, .135, .135], [.02, .135, .135]], 'gold', M(0, -.25, z + .08, PI / 2));
  }
  /* a cone that points away from the body */
  const spike = (s, x, y, z, dx, dy, dz, r, l) => s.loft([[0, r, r], [l, .003, .003]], 'tail', new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(dx, dy, dz).normalize()), V(1, 1, 1)), 5);
  if (id === 'frog') {
    body.loft([[.39, w * 1.02, d * 1.08], [.45, w * 1.16, d * 1.3], [.52, w * .8, d * .95]], 'cloth'); body.ball(0, .4, d * 1.2, .05, .045, .04, 'cloth2'); for (const k of [-1, 1]) body.box(k * .05, .3, d * 1.17, .06, .17, .025, 'cloth', [-.1, 0, k * .28]); belt();
    const cap = M(.01, .5, -.05, -.12, 0, -.1); head.loft([[0, .1, .1], [.05, .105, .105]], 'cloth2', cap); head.loft([[.045, .15, .15], [.1, .155, .155], [.13, .1, .1]], 'white', cap); head.ball(.03, .64, -.06, .03, .025, .03, 'cloth');
    for (let i = 0; i < 3; i++) body.loft([[-.018, .115 - i * .012, .115 - i * .012], [.018, .115 - i * .012, .115 - i * .012]], 'wood', M(-w * 1.12, -.06 + i * .036, .02, 0, 0, .12), 9);
    hand.loft([[-.14, .034, .034], [.16, .03, .03]], 'leather', M(0, -.25, .06, PI / 2), 7); for (const z of [-.13, .15]) hand.loft([[-.015, .042, .042], [.015, .042, .042]], 'gold', M(0, -.25, .06 + z, PI / 2), 7);
    { const at = u => V(Math.sin(u * 5) * .1 * u, -.25 + Math.sin(u * PI * 1.15) * .16 - u * u * .34, .2 + u * .62), up = V(0, 1, 0); for (let i = 0; i < 11; i++) { const a = at(i / 11), b = at((i + 1) / 11), D = b.clone().sub(a), l = D.length(), r = .024 - i * .0013; hand.loft([[-.006, r, r], [l + .006, r * .95, r * .95]], 'wood', new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(up, D.normalize()), V(1, 1, 1)), 5); } }
  }
  if (id === 'badger') {
    body.box(0, .13, d * 1.06, w * 1.25, .5, .035, 'leather', [-.03, 0, 0]); body.box(0, -.02, d * 1.1, w * .7, .13, .025, 'leather', [-.03, 0, 0]); for (const k of [-1, 1]) body.box(k * w * .42, .42, d * .72, .05, .2, .03, 'leather', [-.75, 0, k * .1]); skirt('cloth2', 1.1, .1);
    head.loft([[.33, hw * 1.03, hd * 1.05], [.42, hw * .94, hd * .96]], 'cloth'); head.ball(.02, .37, -hd * 1.04, .05, .045, .04, 'cloth'); for (const k of [-1, 1]) head.box(k * .06, .29, -hd * 1.1, .06, .16, .02, 'cloth', [.25, 0, k * .4]);
    pole(hand, -.45, .72, .032); hand.box(0, -.25, .74, .19, .46, .19, 'metal'); for (const k of [-1, 1]) { hand.box(0, -.25 + k * .2, .74, .23, .09, .23, 'metal'); hand.box(0, -.25 + k * .125, .74, .21, .03, .21, 'gold'); } hand.loft([[-.47, .045, .045], [-.4, .045, .045]], 'gold', M(0, -.25, .06, PI / 2), 7);
    body.box(-w * .95, .0, .05, .05, .22, .05, 'metal', [0, 0, .1]); body.box(-w * .95, -.12, .05, .04, .12, .04, 'wood', [0, 0, .1]);
  }
  if (id === 'hog') {
    for (let j = 0; j < 5; j++) { const y = [.1, .22, .34, .44, .5][j], q = [1, 1.02, .95, .72, .4][j], n = [7, 8, 8, 7, 4][j]; for (let i = 0; i < n; i++) { const a = PI + ((i + (j % 2) * .5) / (n - .5) - .5) * (j > 2 ? 4.6 : 3.7), sx = Math.sin(a), cz = Math.cos(a); spike(head, sx * hw * q * .92, y, cz * hd * q * .92, sx, .15 + j * .22, cz - .25, .05, .2 + (i % 2) * .04); } }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const a = PI + ((i + (j % 2) * .5) / 4.5 - .5) * 2.3, sx = Math.sin(a), cz = Math.cos(a); spike(body, sx * w * .88, .06 + j * .11, cz * d * .88, sx, .35, cz - .2, .048, .2); }
    skirt('cloth2', 1.4, .24); belt(); body.loft([[.42, w * .82, d * .9], [.47, w * 1.08, d * 1.22], [.53, w * .8, d * .92]], 'white'); body.box(0, .38, d * 1.12, .1, .13, .03, 'white', [-.12, 0, 0]);
    hand.loft([[-.12, .024, .024], [.06, .024, .024]], 'leather', M(0, -.25, .06, PI / 2), 6); hand.ball(0, -.25, -.08, .035, .035, .035, 'gold'); hand.loft([[0, .1, .1], [.03, .085, .085], [.05, .03, .03]], 'gold', M(0, -.25, .12, PI / 2), 9); hand.loft([[.1, .014, .014], [.85, .004, .004]], 'metal', M(0, -.25, .06, PI / 2), 5);
  }
  if (id === 'squirrel') {
    belt(); body.loft([[.42, w * .95, d * 1.02], [.48, w * 1.06, d * 1.2], [.54, w * .8, d * .92]], 'gold'); skirt('cloth', 1.22, .1);
    head.loft([[.37, hw * 1.0, hd * 1.02], [.43, hw * 1.02, hd * 1.04], [.5, hw * .92, hd * .95], [.56, hw * .5, hd * .52]], 'cloth'); head.loft([[.355, hw * 1.03, hd * 1.05], [.4, hw * 1.03, hd * 1.05]], 'cloth2'); head.loft([[-.012, .19, .12], [.012, .18, .11]], 'black', M(0, .37, hd * .98, .22), 10); head.box(0, .45, hd * .99, .09, .09, .03, 'gold', [-.15, 0, PI / 4]);
    body.box(-w * 1.35, -.03, .02, .13, .25, .3, 'leather'); body.box(-w * 1.35 - .07, .05, .02, .02, .13, .31, 'leather'); body.box(-w * 1.35 - .085, .0, .02, .015, .04, .05, 'gold'); for (const [x, z, r] of [[-.02, -.06, .15], [.02, .04, -.1], [0, .1, .25]]) body.box(-w * 1.35 + x, .13, z, .012, .13, .12, 'white', [r, 0, 0]); body.box(0, .22, d * 1.06, .04, .56, .02, 'leather', [0, 0, -.72]); body.box(0, .22, -d * 1.08, .04, .56, .02, 'leather', [0, 0, .72]);
    for (const k of [-1, 1]) { const m = M(0, -.25, .1, PI / 2, 0, 0).multiply(M(0, 0, 0, 0, 0, k * .95)); hand.loft([[0, .075, .028], [.28, .065, .024], [.46, .045, .018], [.5, .01, .01]], 'wood', m, 8); hand.loft([[.32, .07, .032], [.38, .066, .03]], 'gold', m, 8); }
  }
  if (id === 'penguin') {
    skirt('cloth', 1.3, .2); body.loft([[-.23, w * 1.36, d * 1.44], [-.17, w * 1.36, d * 1.46]], 'white'); belt();
    head.loft([[-.05, hw * .95, hd * .95, -.11], [.15, hw * 1.16, hd * 1.08, -.13], [.36, hw * 1.12, hd * 1.06, -.13], [.52, hw * .72, hd * .74, -.12], [.6, hw * .15, hd * .15, -.13]], 'cloth'); for (let i = 0; i < 15; i++) { const a = -.55 + i / 14 * (PI + 1.1); head.ball(Math.cos(a) * hw * 1.03, .25 + Math.sin(a) * .315, .015 + .05 * Math.abs(Math.sin(a)), .062, .062, .062, 'white'); }
    body.box(0, .24, -d * 1.35, .34, .36, .2, 'leather'); body.loft([[-.22, .07, .07], [.22, .07, .07]], 'cloth2', M(0, .47, -d * 1.35, 0, 0, PI / 2), 8);
    { const m = M(0, -.25, .1, PI / 2); hand.loft([[-.26, .022, .022, .1], [-.12, .045, .045, .02], [.1, .075, .075, 0], [.34, .125, .125, -.07], [.46, .17, .17, -.13]], 'white', m, 9); for (const [y, r, z] of [[-.1, .054, .018], [.12, .088, -.002], [.45, .176, -.125]]) hand.loft([[y - .02, r, r, z], [y + .02, r, r, z]], 'gold', m, 9); hand.loft([[.462, .14, .14, -.13], [.47, .13, .13, -.13]], 'glow', m, 9); }
  }
  if (id === 'mole') {
    belt(); head.loft([[.32, hw * 1.32, hd * 1.36], [.345, hw * 1.1, hd * 1.12], [.44, hw * 1.0, hd * 1.02], [.53, hw * .7, hd * .72], [.57, hw * .2, hd * .2]], 'cloth'); head.box(0, .48, 0, .06, .16, hd * 1.75, 'cloth2');
    { const m = M(0, .43, hd * .98, PI / 2 - .15); head.loft([[0, .085, .085], [.07, .095, .095]], 'metal', m, 10); head.loft([[.065, .075, .075], [.08, .065, .065]], 'glow', m, 10); }
    for (const k of [-1, 1]) { const m = M(k * .115, .235, hd * .9, PI / 2 - .05, 0, -k * .32); head.loft([[0, .092, .092], [.035, .092, .092]], 'gold', m, 10); head.loft([[.03, .078, .078], [.045, .07, .07]], 'black', m, 10); } head.box(0, .25, hd * 1.02, .07, .02, .02, 'gold');
    for (let i = 0; i < 3; i++) { const m = M(-w * 1.02, .02, .13 - i * .085, 0, 0, .12); body.loft([[-.13, .04, .04], [.12, .04, .04]], 'cloth2', m, 7); body.loft([[.12, .008, .008], [.19, .008, .008]], 'white', m, 4); }
    { const m = M(.02, .22, -d * 1.2, 0, 0, .7); body.loft([[-.42, .026, .026], [.4, .024, .024]], 'wood', m, 6); body.loft([[-.3, .008, .012], [-.12, .035, .03], [.12, .035, .03], [.3, .008, .012]], 'metal', m.clone().multiply(M(0, .38, 0, 0, 0, PI / 2)), 6); }
    for (let i = 0; i < 3; i++) { const a = i * 2.094, m = M(Math.cos(a) * .045, -.27 + Math.sin(a) * .045, .16, PI / 2); hand.loft([[-.16, .044, .044], [.17, .044, .044]], 'cloth2', m, 7); hand.loft([[.17, .008, .008], [.23, .008, .008]], 'white', m, 4); } for (const z of [.07, .25]) hand.loft([[-.02, .1, .1], [.02, .1, .1]], 'gold', M(0, -.27, z, PI / 2), 9); hand.ball(0, -.25, .42, .035, .035, .04, 'glow');
  }
  if (R) for (let i = 0; i < 7; i++) { const a = (i / 7) * 2 * PI; if (!owl) head.loft([[0, .035, .03], [.05, .025, .02], [.11, .003, .003]], ['fox', 'coon'].includes(id) ? 'white' : 'fur', M(Math.sin(a) * hw * .7, .03, Math.cos(a) * hd * .7, PI - .5 * Math.cos(a), 0, .5 * Math.sin(a)), 5); }
  return rigCache[key] = finish(J, h, mix);
}
/* real materials: colour, roughness, metalness, bump and glow, painted at 256 px per part */
function realMat(h) {
  const N = 256, mk = () => { const c = document.createElement('canvas'); c.width = N * RC; c.height = N * RR; return c.getContext('2d'); }, C = mk(), S = mk(), B = mk(), E = mk(); seed = 5;
  E.fillStyle = '#000'; E.fillRect(0, 0, N * RC, N * RR);
  REAL.forEach((name, k) => {
    const all = [C, S, B, E]; all.forEach(x => { x.save(); x.beginPath(); x.rect(k % RC * N, Math.floor(k / RC) * N, N, N); x.clip(); x.translate(k % RC * N, Math.floor(k / RC) * N); });
    const f = (x, c) => { x.fillStyle = c; x.fillRect(0, 0, N, N); }, ln = (x, c, a, b, d, e, w, o) => { x.globalAlpha = o; x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke(); x.globalAlpha = 1; }, dot = (x, c, a, b, r, o) => { x.globalAlpha = o; x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.globalAlpha = 1; };
    const srf = (rough, metal) => f(S, `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`); f(B, '#808080');
    if (name === 'metal' || name === 'gold') { const g = name === 'gold'; f(C, g ? '#f0b64a' : '#e9e6e2'); srf(g ? .26 : .3, 1); for (let i = 0; i < 260; i++) { const y = rnd() * N, x = rnd() * N, l = 20 + rnd() * 110; ln(C, rnd() > .5 ? '#ffffff' : g ? '#8a5a18' : '#66707e', x, y, x + l, y + rnd() * 4 - 2, .7, .22); ln(S, rnd() > .5 ? 'rgb(0,150,255)' : 'rgb(0,40,255)', x, y, x + l, y, 1, .4); } for (let i = 0; i < 26; i++) { const x = rnd() * N, y = rnd() * N, q = 2 + rnd() * 7; dot(C, g ? '#6a4212' : '#6b5a50', x, y, q, .3); dot(S, 'rgb(0,200,120)', x, y, q, .5); dot(B, '#606060', x, y, q, .5); } }
    if (name === 'wood') { f(C, '#6d4224'); srf(.62, 0); for (let i = 0; i < 90; i++) { const x = rnd() * N, w = rnd() * 3 + .5, c = rnd() > .4 ? '#4c2c18' : '#bb8450', a = .15 + rnd() * .35; for (const [q, k2] of [[C, c], [B, '#404040']]) { q.globalAlpha = a; q.strokeStyle = k2; q.lineWidth = w; q.beginPath(); for (let y = 0; y <= N; y += 16) q.lineTo(x + Math.sin(y * .035 + i) * 4, y); q.stroke(); q.globalAlpha = 1; } } for (let i = 0; i < 3; i++) { const x = rnd() * N, y = rnd() * N; for (let q = 12; q > 2; q -= 3) { dot(C, q % 2 ? '#3a2010' : '#7a4a2a', x, y, q, .6); } } }
    if (name === 'leather') { f(C, '#5e321a'); srf(.5, 0); for (let i = 0; i < 1500; i++) { const x = rnd() * N, y = rnd() * N, q = 1 + rnd() * 3.4; dot(C, rnd() > .5 ? '#5a3018' : '#a06a40', x, y, q, .22); dot(B, rnd() > .5 ? '#b0b0b0' : '#505050', x, y, q, .4); } for (const y of [22, N - 22]) for (let x = 4; x < N; x += 14) { ln(C, '#e9c48a', x, y, x + 8, y, 3, 1); ln(B, '#ffffff', x, y, x + 8, y, 3, .8); } for (let i = 0; i < 18; i++) { const x = rnd() * N, y = rnd() * N; ln(C, '#c49468', x, y, x + rnd() * 40 - 20, y + rnd() * 20, 1, .5); } }
    if (name === 'glow') { const c = { owl: '#b7a0ff', hare: '#b6ff78', coon: '#59d4ff', penguin: '#8fe4ff' }[h.id] || '#ffe28a'; f(C, c); srf(.06, 0); f(E, c); E.globalAlpha = .55; E.fillStyle = '#000'; E.fillRect(0, 0, N, N); E.globalAlpha = 1; for (let i = 0; i < 14; i++) ln(C, '#ffffff', rnd() * N, rnd() * N, rnd() * N, rnd() * N, 1.5, .4); }
    if (name === 'black') { f(C, '#1c1519'); srf(.24, 0); for (let i = 0; i < 700; i++) dot(B, rnd() > .5 ? '#a0a0a0' : '#606060', rnd() * N, rnd() * N, 2, .5); }
    if (name === 'white') { f(C, '#f4efe6'); srf(.7, 0); for (let i = 0; i < 200; i++) { const y = rnd() * N; ln(C, '#c9bfae', 0, y, N, y + 6, .8, .3); } }
    if (name === 'eye') { f(C, '#f4efe9'); srf(.05, 0); for (let i = 0; i < 26; i++) { const a = rnd() * 6.28; ln(C, '#d08a80', N / 2 + Math.cos(a) * 56, N / 2 + Math.sin(a) * 110, N / 2 + Math.cos(a) * 34, N / 2 + Math.sin(a) * 84, 1, .3); } const ir = { fox: ['#5fae3c', '#234d18'], bear: ['#8a5228', '#3a1c0a'], otter: ['#4a90cc', '#173a5e'], owl: ['#ffb21e', '#a34e06'], hare: ['#a8622e', '#4a2008'], coon: ['#e39a26', '#6e3c08'], frog: ['#f0c02c', '#8a5606'], badger: ['#8a5a30', '#351a0a'], hog: ['#4a86c8', '#16305a'], squirrel: ['#6f9c40', '#2a4210'], penguin: ['#48b4dc', '#0e4460'], mole: ['#6a4a3a', '#2a1810'] }[h.id]; const x = C; x.translate(N / 2, N / 2); x.scale(1, 2.65); const R = h.id === 'owl' ? 36 : 32; const g = x.createRadialGradient(0, 0, 4, 0, 0, R); g.addColorStop(0, ir[0]); g.addColorStop(.72, ir[0]); g.addColorStop(1, ir[1]); x.fillStyle = '#120a0c'; x.beginPath(); x.arc(0, 0, R + 2, 0, 7); x.fill(); x.fillStyle = g; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill(); for (let i = 0; i < 110; i++) { const a = rnd() * 6.28, r1 = 12 + rnd() * 8; ln(x, i % 2 ? '#fff2c0' : ir[1], Math.cos(a) * r1, Math.sin(a) * r1, Math.cos(a) * R * .95, Math.sin(a) * R * .95, .6, .4); } x.fillStyle = '#070406'; x.beginPath(); x.ellipse(0, 0, h.id === 'fox' ? 8 : h.id === 'frog' ? 22 : 14, h.id === 'fox' ? 17 : h.id === 'frog' ? 9 : 14, 0, 0, 7); x.fill(); }
    all.forEach(x => x.restore());
  });
  const T = x => { const t = new THREE.CanvasTexture(x.canvas); t.anisotropy = 4; return t; };
  return new THREE.MeshStandardMaterial({ map: T(C), roughnessMap: T(S), bumpMap: T(B), bumpScale: .004, emissiveMap: T(E), emissive: '#ffffff', roughness: 1, metalness: 0, envMap: ENV, envMapIntensity: .8 });
}
/* fur: thin see-through layers grown from the low poly skin */
const SHELLS = 12;
function furGeo(g, list) {
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index.array, p = [], n = [], u = [], f = [], idx = [];
  for (let k = 1; k <= SHELLS; k++) for (const a of list) { const o = p.length / 3 - a.v0, sh = k / SHELLS, len = FUR[a.cell];
    for (let v = a.v0; v < a.v1; v++) { p.push(P.getX(v), P.getY(v), P.getZ(v)); n.push(N.getX(v), N.getY(v), N.getZ(v)); u.push(U.getX(v), U.getY(v)); const q = v - a.v0, col = (q % a.n) / (a.n - 1), row = Math.floor(q / a.n) / Math.max(1, Math.floor((a.v1 - a.v0) / a.n) - 1); const face = a.cell === 'head' && Math.abs(col - .5) < .2 && row > .15 && row < .75; f.push(col * a.girth, row * a.len, sh, len * (face ? .18 : 1)); }
    for (let i = a.i0; i < a.i1; i++) idx.push(I[i] + o); }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); b.setAttribute('fu', new THREE.Float32BufferAttribute(f, 4)); b.setIndex(idx); return b;
}
function furMat(map) {
  const m = new THREE.MeshLambertMaterial({ map }); m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec4 fu;varying vec3 vF;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position+normal*fu.z*fu.w-vec3(0.,fu.z*fu.z*fu.w*.7,0.);vF=fu.xyz;');
    s.fragmentShader = 'varying vec3 vF;float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nvec2 q=vF.xy*95.;vec2 c=floor(q);float h=hs(c);vec2 w=fract(q)-.5-(vec2(hs(c+3.),hs(c+7.))-.5)*.4;if(h<vF.z*.92||length(w)>.62*(1.-vF.z)+.12)discard;diffuseColor.rgb*=(.62+.62*vF.z)*(.86+.28*hs(c+11.));');
  }; return m;
}
function finish(J, h, mix) {
  let tris = 0; const count = g => (g.index ? g.index.count : g.attributes.position.count) / 3, map = atlas(h, 1, mix);
  for (const k in J) { const s = J[k].s; J[k].g = s.done(); tris += count(J[k].g); if (s.real && s.real.i.length) { J[k].real = s.real.done(); tris += count(J[k].real); } if (s.f.length) { J[k].fur = furGeo(J[k].g, s.f); tris += count(J[k].fur); } delete J[k].s; }
  const mats = { mat: new THREE.MeshLambertMaterial({ map }) };
  if (mix) { const m = realMat(h); m.metalness = 1; m.metalnessMap = m.roughnessMap; mats.real = m; } if (mix === 2) mats.fur = furMat(map);
  return { J, tris, mats };
}
/* an angular river stone, about 1 unit wide */
let stoneGeo, stoneMat;
function stone(size) {
  if (!stoneGeo) { stoneGeo = new THREE.IcosahedronGeometry(.5, 0); const a = stoneGeo.attributes.position, c = [], tones = ['#7d8198', '#666a82', '#8b8fa5', '#70748b'].map(k => new THREE.Color(k)); for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), q = Math.sin(Math.round(x * 90) * 1.3 + Math.round(y * 90) * 2.1 + Math.round(z * 90) * .7), f = 1 + q * .17, t = tones[Math.floor(i / 3) % 4]; a.setXYZ(i, x * f * 1.12, y * f * .84, z * f); c.push(t.r, t.g, t.b); } stoneGeo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); stoneGeo.computeVertexNormals(); stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, envMap: ENV, envMapIntensity: .1 }); }
  const m = new THREE.Mesh(stoneGeo, stoneMat); m.scale.setScalar(size); m.castShadow = true; return m;
}
function makeHero(id, mix) {
  const h = HEROES.find(x => x.id === id), { J, tris, mats } = heroParts(h, mix), root = new THREE.Group(), j = {};
  for (const k in J) { const m = new THREE.Mesh(J[k].g, mats.mat); m.castShadow = m.receiveShadow = true; if (J[k].real) { const q = new THREE.Mesh(J[k].real, mats.real); q.castShadow = q.receiveShadow = true; m.add(q); } if (J[k].fur) m.add(new THREE.Mesh(J[k].fur, mats.fur)); m.position.set(...J[k].at); j[k] = m; }
  for (const k in J) (J[k].parent ? j[J[k].parent] : root).add(j[k]);
  if (id === 'otter' && j.foreR) { const put = (at, size, x, y, z, a) => { const m = stone(size); m.position.set(x, y, z); m.rotation.set(a, a * 2, a); at.add(m); }; put(j.foreR, .27, 0, -.29, .1, .5); put(j.body, .13, -h.w * 1.05, .08, .1, 1); put(j.body, .12, -h.w * 1.05 - .05, .07, .01, 2); } // a rock in the paw and two in the pouch
  return { h, root, j, tris, t: Math.random() * 9 };
}
/* state: idle, run, jump, attack */
function pose(r, state, dt) {
  const j = r.j, owl = r.h.id === 'owl', heavy = r.h.id === 'bear'; r.t += dt; const k = Math.min(1, dt * 14), t = r.t * (heavy ? 9.5 : 12), s = Math.sin(t), S = { hop: 0, sink: 0, spin: 0, tip: 0, roll: 0, sit: 0, step: 0 };
  const ease = (n, x = 0, y = 0, z = 0) => { const q = j[n].rotation; q.x += (x - q.x) * k; q.y += (y - q.y) * k; q.z += (z - q.z) * k; };
  let bob = 0; const b = Math.sin(r.t * 2.4);
  if (state === 'run') { bob = Math.abs(Math.cos(t)) * .07; ease('body', .22, s * .12); ease('head', -.16, -s * .1); ease('legL', -s * .95); ease('legR', s * .95); ease('shinL', .35 + Math.max(0, Math.cos(t)) * 1.1); ease('shinR', .35 + Math.max(0, -Math.cos(t)) * 1.1); ease('armL', s * .75, 0, -.2); ease('armR', -s * .45, 0, .2); ease('foreL', -.8); ease('foreR', -.75); ease('tail', .15 + Math.sin(t * 2) * .12, s * .3); }
  else if (state === 'climb') { ease('body', .12); ease('head', -.1); ease('legL', -.9); ease('legR', .25); ease('shinL', 1.2); ease('shinR', .9); ease('armL', -.4, 0, -1.1); ease('armR', -.4, 0, 1.0); ease('foreL', -.4); ease('foreR', -.5); ease('tail', -.5); }
  else if (state === 'jump') leap(r, dt);
  else if (state === 'cpr') { /* kneeling, straight arms, the whole upper body pushes */ const u = r.pump || 0; S.sink = .4 + u * .05; ease('body', .62 + u * .2); ease('head', .1); for (const q of ['L', 'R']) { const f = q === 'L' ? 1 : -1; ease('leg' + q, -.45, 0, -f * .16); ease('shin' + q, 2.05); ease('arm' + q, -1.5 - u * .12, 0, f * .3); ease('fore' + q, -.08 - (1 - u) * .16); } ease('tail', .25, Math.sin(r.t * 2) * .15); }
  else if (state === 'attack') { const p = (r.t * 1.5) % 1, a = p < .45 ? p / .45 : 1 - (p - .45) / .55, sw = p > .45 && p < .7 ? 1 : 0; ease('body', sw * .25, -.5 + a * .9); ease('head', 0, .3 - a * .6); ease('legL', -.35); ease('legR', .3); ease('shinL', .35); ease('shinR', .3); ease('armR', sw ? -1.1 : -2.3 * a, 0, .15); ease('foreR', -.5 - a * .4); ease('armL', -1.1, 0, -.1); ease('foreL', -.5); ease('tail', 0, Math.sin(r.t * 6) * .3); }
  else {
    const P = { body: [0, 0, 0], head: [b * .03, Math.sin(r.t * .7) * .25, 0], legL: [-.04, 0, -.05], legR: [.04, 0, .05], shinL: [.05, 0, 0], shinR: [.05, 0, 0], armL: [b * .05, 0, -.18], armR: [-.35 + b * .05, 0, .2], foreL: [-.35, 0, 0], foreR: [-.75, 0, 0], tail: [b * .06, Math.sin(r.t * 1.8) * .35, 0] };
    idle(r, dt, P, S); const fix = r.move && CLEAR[r.h.id]?.[r.move]; if (fix) for (const q of ['L', 'R']) if (fix[q]) { const [x, z, f] = fix[q]; P['arm' + q][0] += x; P['arm' + q][2] += q === 'L' ? -z : z; P['fore' + q][0] += f; } const bend = Math.acos(1 - Math.min(.5, S.sink / .57)); /* knees bend so that the feet stay on the ground */
    for (const k of ['L', 'R']) { const f = k === 'L' ? 1 : -1, up = Math.max(0, S.step * f); P['leg' + k][0] -= bend + up * .7; P['shin' + k][0] += bend * 2 + up * .9; if (S.sit) { P['leg' + k][0] += (-1.45 - P['leg' + k][0]) * S.sit; P['leg' + k][2] -= f * .25 * S.sit; P['shin' + k][0] *= 1 - S.sit; } }
    for (const n in P) ease(n, ...P[n]);
  }
  tumble(r, state, dt); if (state !== 'idle' && r.move) stopMove(r);
  const breath = state === 'idle' ? b : 0; j.body.scale.set(1 + breath * .012, 1 + breath * .018, 1 + breath * .012);
  const G0 = r.sway ||= { hop: 0, sink: 0, tip: 0, roll: 0 }; for (const n in G0) G0[n] += ((n === 'sink' ? S.sink + S.sit * .5 : S[n]) - G0[n]) * k; bob -= G0.sink;
  if (S.spin) r.root.rotation.y += S.spin; if (G0.hop > .001 || G0.tip > .001) r.root.position.y += G0.hop + G0.tip * .22; if (G0.tip > .001) { r.root.rotation.order = 'YXZ'; r.root.rotation.x -= G0.tip * PI / 2; r.root.rotation.z = G0.roll; }
}
