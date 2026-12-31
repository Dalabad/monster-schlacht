// numbers packed as printable text, two characters for 0..8280
export const ABC = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i))
  .filter((c) => c !== '\\')
  .join('');
const B = ABC.length;

export const pack = (v) => {
  v = Math.max(0, Math.min(B * B - 1, Math.round(v)));
  return ABC[Math.floor(v / B)] + ABC[v % B];
};

export const unpack = (s, i) => {
  const a = ABC.indexOf(s[i]),
    b = ABC.indexOf(s[i + 1]);
  return a < 0 || b < 0 ? 0 : a * B + b;
};

export const packPos = (v) => pack((v + 200) * 20),
  unpackPos = (s, i) => unpack(s, i) / 20 - 200;
