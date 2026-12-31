export const points = (d) => (d.boss ? 1000 : d.elite ? 150 : d.xp * 10),
  coinsFor = (d) => (d.boss ? 0 : d.elite ? 10 : d.xp);

export const COIN_NEAR = 20; // metres: a hero gets coins only for monsters and nests that fall this close to them. Everybody near gets the full amount

export const chestPrice = (n) => 5 * n * n + 15 * n + 30; // 30, 50, 80, 120, 170, 230 … coins for a player's first, second, third … chest

// the trader: the price of a plain common card. It rises with the team's level and with each purchase; the value of the card multiplies it
export const priceOf = (buys, lvl = 1) => 12 + 5 * buys + 1.5 * (lvl - 1);
