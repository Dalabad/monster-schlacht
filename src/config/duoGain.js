// How much more damage a weapon does as a duo, in percent: [against one monster, against six]. It was measured in the stage of the guide, two runs of two minutes each without upgrades, and rounded to 5.
// Measure a pair again when its weapon or its effect changes.
export const DUO_GAIN = {
  'bow-cannon': [75, 190],
  'axe-bubble': [70, 65],
  'bubble-storm': [0, 190],
  'log-cannon': [215, 145],
  'bees-axe': [25, 125],
  'hammer-frost': [75, 125],
  'twig-mine': [30, 30],
  'mine-rock': [35, 65],
  'bow-storm': [0, 120],
  'rock-storm': [0, 160],
  'spore-cannon': [50, 30],
  'log-rock': [85, 205],
  'whip-storm': [0, 80],
  'quill-spore': [105, 30],
  'twig-bow': [75, 165],
  'mine-storm': [0, 40],
  'axe-bow': [70, 275],
  'rock-axe': [55, 35],
  'spore-bubble': [70, 35],
  'bees-spore': [20, 20],
  'whip-hammer': [55, 20],
  'quill-frost': [70, 20],
  'frost-bubble': [70, 15],
};

export const duoKey = (D) => `${D.a}-${D.b}`;
