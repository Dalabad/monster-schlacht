import { EASY } from './difficulty.js';

export const SLOTS = 2,
  SLOT_COST = [60, 180],
  acornsFor = (t, won, hard, easy) =>
    Math.round((Math.floor(t / 60) + (won ? 5 : 0)) * (hard ? 1.5 : easy ? EASY.acorns : 1));

// Items page: with golden acorns a player buys places, and each place switches off one weapon or stat. It is then never offered to this player.
export const BAN_COST = [20, 40, 60, 90, 130, 180];
