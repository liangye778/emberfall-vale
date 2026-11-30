// Emberfall Vale — tuning constants. One place for every number the rules use,
// so a balance pass touches this file and nothing else.
export const WORLD = {
  width: 2600,
  height: 1900,
  viewWidth: 1280,
  viewHeight: 720,
};

export const DAY = {
  /** Seconds in one full day/night cycle. */
  lengthSeconds: 150,
  /** Fractions of the cycle: dawn, day, dusk, night. */
  dawnEnd: 0.08,
  dayEnd: 0.55,
  duskEnd: 0.68,
};

export const PLAYER = {
  radius: 16,
  speed: 185,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger lost per second while walking the vale. */
  hungerDrain: 0.55,
  /** Health lost per second while starving. */
  starveDamage: 2.2,
  /** Health regained per second beside a lit campfire while fed. */
  firesideHeal: 2.5,
  axeDamage: 26,
  axeRange: 78,
  axeArc: 1.15,
  gatherRange: 92,
  swingSeconds: 0.28,
};

export const WOLF = {
  radius: 15,
  speed: 132,
  maxHealth: 52,
  biteDamage: 12,
  biteSeconds: 0.9,
  /** How close a wolf dares come to a lit campfire. */
  fireKeepAway: 150,
  /** Wolves arrive this many seconds after nightfall. */
  spawnDelay: 6,
  /** Extra wolves each night after the first. */
  nightlyExtra: 1,
};

export const GATHER = {
  treeHits: 3,
  treeWood: 3,
  rockHits: 3,
  rockStone: 2,
  bushBerries: 3,
  bushRegrowSeconds: 45,
  flaxHits: 1,
  flaxFiber: 2,
};

export const BUILD = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1' },
  wall: { wood: 4, stone: 0, label: 'Wooden Wall', key: '2' },
  torch: { wood: 2, stone: 0, fiber: 1, label: 'Torch', key: '3' },
};

export const FOOD = {
  berryHunger: 26,
  berryHealth: 4,
  meatHunger: 34,
  meatHealth: -6,
};

export const COLORS = {
  grassLight: '#7fae4e',
  grassDark: '#6b9a41',
  grassDry: '#a8b25a',
  dirt: '#8a6b48',
  water: '#4d8fb5',
  waterDeep: '#3a7398',
  pine: '#2e6b34',
  pineLight: '#3f8a44',
  oak: '#5d8a35',
  oakLight: '#7fb04a',
  trunk: '#6b4a2f',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berry: '#c93a4e',
  flax: '#d9c25a',
  night: 'rgba(8, 14, 42, 0.66)',
  dusk: 'rgba(46, 24, 54, 0.28)',
  dawn: 'rgba(255, 190, 110, 0.10)',
  fireGlow: 'rgba(255, 166, 66, 0.55)',
};
