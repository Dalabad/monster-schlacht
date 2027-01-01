/* what the guide says about each monster that the player has unlocked, by the id in config/enemies.js */
export const MONSTER_TEXTS = {
  stump: 'Runs straight at you, mostly in large groups.',
  mud: 'Splits into two small ones when you beat it.',
  fuse: 'Fast. It explodes when it touches you or falls, and that also hurts other monsters.',
  gust: 'Flies and blows you away when it is near.',
  shard: 'Its shell blocks 70% of the damage from the front. Attack it from behind.',
  drown: 'Strong and often guards a nest. You walk slowly near it.',
  antler:
    'Strong and often guards a nest. It stops for a moment, then charges in a straight line. Step aside.',
  spit: 'Stops 10 m away and spits seeds at you. Sidestep them, then run at it.',
  mole: 'Digs towards you and cannot be hit below ground. Keep moving and hit it when it comes up.',
  spore: 'Leaves a poison cloud for 3 s when it falls. Beat it from afar or step away.',
  hop: 'Jumps far. The red circle shows where it lands: leave it or jump over it.',
  moss: 'Strong and often guards a nest. Monsters within 8 m of it take only half damage. Beat it first.',
  root: 'Strong and often guards a nest. It calls roots from red circles below you. Keep moving.',
  boar: 'Stops for a moment, then charges in a straight line. Step aside.',
  wasp: 'The fastest one. It flies and comes in swarms.',
  shaman: 'Heals the monsters around it and stays away from you. Beat it first.',
  snail: 'Slow. Its trail burns for 4 s, so do not run behind it.',
  pie: 'Drops stones on you: leave the red circles. Its touch hurts and steals up to 5 coins. Beat it within 10 s and you get back twice as much.',
  wolf: 'Fast, hunts in packs and charges in a straight line.',
  golem:
    'Slow and hard to beat. Its armour blocks 70% of the damage from the front, and it splits into two small ones.',
  wisp: 'Flies, vanishes and appears right behind you.',
  bell: 'Rings every 5 s. Jump over the ring of ice, or you run at half speed for 2 s.',
  roll: 'Grows and hits harder the longer it rolls, but turns slowly. Step aside, and lure it into a rock.',
  fir: 'Roots protect it. Stand next to each glowing root to tear it out, then attack. Later its roots run at you in rows.',
  gloom:
    'It fears light. Lure it to a light cap and touch the cap when it is close. That also clears its poison clouds. Later it spits seeds all around.',
  tusk: 'Shows its path and then charges. Lure it into a rock or a tree, then attack. Later it charges up to three times in a row.',
  colos:
    'Armoured in front. Run around it and hit the red heart on its back until the armour breaks. Later it turns faster and sends more rings of ice.',
  crow: 'Calls lightning into circles at your feet. Lure the bolts into the lightning rods to bring it down. Each phase takes one rod more.',
  grim: 'Leaps at whoever is far away. Stand next to a beehive and step aside: the bees make it weak. Later it leaps up to three times in a row.',
};
