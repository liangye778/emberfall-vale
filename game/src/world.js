// Emberfall Vale — the world and its rules: terrain, resources, the day/night
// clock, hunger and health, wolves, gathering, building, and the floating
// messages the player reads. Pure simulation: no canvas, no sound here, so the
// same step runs for a live player and for a staged screenshot.
import { BUILD, COLORS, DAY, FOOD, GATHER, PLAYER, WOLF, WORLD } from './config.js';
import { angleTo, clamp, distance, mulberry32, pick, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export const KIND_TREE = 'tree';
export const KIND_PINE = 'pine';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_FLAX = 'flax';

export const BUILD_CAMPFIRE = 'campfire';
export const BUILD_WALL = 'wall';
export const BUILD_TORCH = 'torch';

const STEP = 1 / 60;

function makeResource(kind, x, y, rng) {
  const base = { kind, x, y, hits: 0, gone: false, regrow: 0 };
  if (kind === KIND_TREE || kind === KIND_PINE) {
    base.maxHits = GATHER.treeHits;
    base.radius = kind === KIND_PINE ? 20 : 24;
    base.shake = 0;
    base.size = range(rng, 0.85, 1.2);
  } else if (kind === KIND_ROCK) {
    base.maxHits = GATHER.rockHits;
    base.radius = 22;
    base.shake = 0;
    base.size = range(rng, 0.8, 1.25);
  } else if (kind === KIND_BUSH) {
    base.maxHits = 1;
    base.radius = 18;
    base.berries = GATHER.bushBerries;
    base.size = range(rng, 0.9, 1.15);
  } else {
    base.maxHits = GATHER.flaxHits;
    base.radius = 14;
    base.size = range(rng, 0.9, 1.2);
  }
  return base;
}

function makeWolf(x, y, rng) {
  return {
    x, y,
    angle: rng() * Math.PI * 2,
    health: WOLF.maxHealth,
    speed: WOLF.speed * range(rng, 0.9, 1.1),
    biteTimer: 0,
    walkPhase: rng() * 6,
    growlTimer: range(rng, 2, 6),
    flash: 0,
  };
}

function makeBuilding(kind, x, y) {
  const building = { kind, x, y, lit: kind === BUILD_CAMPFIRE || kind === BUILD_TORCH, flicker: Math.random() * 6 };
  if (kind === BUILD_WALL) building.radius = 26;
  else if (kind === BUILD_CAMPFIRE) building.radius = 22;
  else building.radius = 10;
  return building;
}

/** A fresh world for a seed: terrain, resources, the player, and day one. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const resources = [];
  const ponds = [];
  const tufts = [];
  const flowers = [];

  // Ponds first, so nothing else grows in the water.
  for (let i = 0; i < 4; i += 1) {
    ponds.push({
      x: range(rng, 300, WORLD.width - 300),
      y: range(rng, 300, WORLD.height - 300),
      rx: range(rng, 70, 130),
      ry: range(rng, 50, 85),
    });
  }
  const inPond = (x, y) => ponds.some((p) => ((x - p.x) / (p.rx + 30)) ** 2 + ((y - p.y) / (p.ry + 30)) ** 2 < 1);

  const scatter = (count, minGap, place) => {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 30) {
      tries += 1;
      const x = range(rng, 80, WORLD.width - 80);
      const y = range(rng, 80, WORLD.height - 80);
      if (inPond(x, y)) continue;
      if (resources.some((r) => distance(r.x, r.y, x, y) < minGap)) continue;
      place(x, y);
      placed += 1;
    }
  };
  scatter(64, 90, (x, y) => resources.push(makeResource(pick(rng, [KIND_TREE, KIND_TREE, KIND_PINE]), x, y, rng)));
  scatter(34, 80, (x, y) => resources.push(makeResource(KIND_ROCK, x, y, rng)));
  scatter(26, 90, (x, y) => resources.push(makeResource(KIND_BUSH, x, y, rng)));
  scatter(30, 70, (x, y) => resources.push(makeResource(KIND_FLAX, x, y, rng)));
  for (let i = 0; i < 420; i += 1) {
    const x = range(rng, 40, WORLD.width - 40);
    const y = range(rng, 40, WORLD.height - 40);
    if (!inPond(x, y)) tufts.push({ x, y, kind: Math.floor(rng() * 3) });
  }
  for (let i = 0; i < 90; i += 1) {
    const x = range(rng, 40, WORLD.width - 40);
    const y = range(rng, 40, WORLD.height - 40);
    if (!inPond(x, y)) flowers.push({ x, y, color: pick(rng, ['#e8e4f2', '#f2c94c', '#e98aa0']) });
  }

  const startX = WORLD.width / 2;
  const startY = WORLD.height / 2;
  // Clear the landing: no tree on the player's first steps.
  for (const resource of resources) {
    if (distance(resource.x, resource.y, startX, startY) < 150) resource.gone = true;
  }

  return {
    seed,
    rng,
    time: 0,
    day: 1,
    /** 0..1 through the current day/night cycle. */
    dayFrac: 0.06,
    screen: SCREEN_TITLE,
    player: {
      x: startX, y: startY, angle: -Math.PI / 2,
      health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
      moving: false, walkPhase: 0, swing: 0, swingAngle: 0, hurtFlash: 0,
      axeOut: false,
    },
    inventory: { wood: 0, stone: 0, fiber: 0, berries: 2, meat: 0 },
    buildSelected: BUILD_CAMPFIRE,
    resources,
    ponds,
    tufts,
    flowers,
    buildings: [],
    wolves: [],
    particles: [],
    floats: [],
    messages: [],
    stats: { gathered: 0, built: 0, wolvesSlain: 0, daysSurvived: 0 },
    nightSpawned: false,
    nightCount: 0,
    wasNight: false,
    gameOverAt: 0,
    events: [],
  };
}

/** What the sky is doing now: 'dawn' | 'day' | 'dusk' | 'night', and how dark. */
export function skyState(world) {
  const f = world.dayFrac;
  if (f < DAY.dawnEnd) return { phase: 'dawn', darkness: 0.25 };
  if (f < DAY.dayEnd) return { phase: 'day', darkness: 0 };
  if (f < DAY.duskEnd) return { phase: 'dusk', darkness: 0.22 };
  return { phase: 'night', darkness: 1 };
}

export function isNight(world) {
  return skyState(world).phase === 'night';
}

export function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color: color || '#ffffff', life: 1.4 });
}

export function addParticles(world, x, y, count, color, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const velocity = range(world.rng, speed * 0.4, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 30,
      life: range(world.rng, 0.4, 0.9),
      maxLife: 0.9,
      size: range(world.rng, 2, 5),
      color,
    });
  }
}

function nearestFire(world, x, y) {
  let best = Infinity;
  for (const building of world.buildings) {
    if (!building.lit) continue;
    const d = distance(building.x, building.y, x, y);
    if (d < best) best = d;
  }
  return best;
}

function blockedByBuilding(world, x, y, radius) {
  for (const building of world.buildings) {
    if (building.kind !== BUILD_WALL) continue;
    if (distance(building.x, building.y, x, y) < building.radius + radius) return true;
  }
  return false;
}

function blockedByResource(world, x, y, radius) {
  for (const resource of world.resources) {
    if (resource.gone) continue;
    if (distance(resource.x, resource.y, x, y) < resource.radius * 0.8 + radius) return true;
  }
  return false;
}

function eat(world, kind) {
  const player = world.player;
  if (kind === 'berry') {
    if (world.inventory.berries <= 0) return false;
    world.inventory.berries -= 1;
    player.hunger = clamp(player.hunger + FOOD.berryHunger, 0, PLAYER.maxHunger);
    player.health = clamp(player.health + FOOD.berryHealth, 0, PLAYER.maxHealth);
    addFloat(world, player.x, player.y - 30, '+berry', '#ff8fa3');
    world.events.push('eat');
    return true;
  }
  if (world.inventory.meat <= 0) return false;
  world.inventory.meat -= 1;
  player.hunger = clamp(player.hunger + FOOD.meatHunger, 0, PLAYER.maxHunger);
  player.health = clamp(player.health + FOOD.meatHealth, 0, PLAYER.maxHealth);
  addFloat(world, player.x, player.y - 30, '+meat', '#e8a06a');
  world.events.push('eat');
  return true;
}

function gather(world, resource) {
  const player = world.player;
  resource.hits += 1;
  resource.shake = 0.25;
  player.swing = PLAYER.swingSeconds;
  player.swingAngle = angleTo(player.x, player.y, resource.x, resource.y);
  world.events.push('chop');
  if (resource.kind === KIND_TREE || resource.kind === KIND_PINE) {
    addParticles(world, resource.x, resource.y - 10, 6, '#8a5a2b', 90);
    if (resource.hits >= resource.maxHits) {
      resource.gone = true;
      world.inventory.wood += GATHER.treeWood;
      world.stats.gathered += GATHER.treeWood;
      addFloat(world, resource.x, resource.y - 40, `+${GATHER.treeWood} wood`, '#e8c07a');
      addParticles(world, resource.x, resource.y, 14, '#7fb04a', 130);
      world.events.push('pickup');
    }
  } else if (resource.kind === KIND_ROCK) {
    addParticles(world, resource.x, resource.y - 6, 6, '#9a9aa2', 90);
    if (resource.hits >= resource.maxHits) {
      resource.gone = true;
      world.inventory.stone += GATHER.rockStone;
      world.stats.gathered += GATHER.rockStone;
      addFloat(world, resource.x, resource.y - 40, `+${GATHER.rockStone} stone`, '#c9c9d2');
      addParticles(world, resource.x, resource.y, 12, '#8d8d94', 120);
      world.events.push('pickup');
    }
  } else if (resource.kind === KIND_BUSH) {
    const take = Math.min(GATHER.bushBerries, resource.berries);
    resource.berries -= take;
    world.inventory.berries += take;
    world.stats.gathered += take;
    addFloat(world, resource.x, resource.y - 40, `+${take} berries`, '#ff8fa3');
    addParticles(world, resource.x, resource.y - 10, 8, '#c93a4e', 80);
    world.events.push('pickup');
    if (resource.berries <= 0) {
      resource.regrow = GATHER.bushRegrowSeconds;
      resource.gone = true;
    }
  } else {
    resource.gone = true;
    world.inventory.fiber += GATHER.flaxFiber;
    world.stats.gathered += GATHER.flaxFiber;
    addFloat(world, resource.x, resource.y - 30, `+${GATHER.flaxFiber} fiber`, '#f2d95c');
    addParticles(world, resource.x, resource.y, 8, '#d9c25a', 90);
    world.events.push('pickup');
  }
}

function tryAttack(world, wx, wy) {
  const player = world.player;
  const aim = angleTo(player.x, player.y, wx, wy);
  // Find the target first: a swing at empty air builds nothing and hits nothing.
  let bestWolf = null;
  let bestWolfD = Infinity;
  for (const wolf of world.wolves) {
    const d = distance(player.x, player.y, wolf.x, wolf.y);
    if (d < PLAYER.axeRange + WOLF.radius && Math.abs(angleDiff(aim, angleTo(player.x, player.y, wolf.x, wolf.y))) < PLAYER.axeArc) {
      if (d < bestWolfD) { bestWolf = wolf; bestWolfD = d; }
    }
  }
  let best = null;
  let bestD = Infinity;
  for (const resource of world.resources) {
    if (resource.gone) continue;
    const d = distance(player.x, player.y, resource.x, resource.y);
    if (d < PLAYER.gatherRange + resource.radius * 0.5 && d < bestD) {
      best = resource;
      bestD = d;
    }
  }
  if (!bestWolf && !best) return false;
  player.swing = PLAYER.swingSeconds;
  player.swingAngle = aim;
  player.angle = aim;
  if (bestWolf) {
    bestWolf.health -= PLAYER.axeDamage;
    bestWolf.flash = 0.2;
    const knock = angleTo(player.x, player.y, bestWolf.x, bestWolf.y);
    bestWolf.x += Math.cos(knock) * 22;
    bestWolf.y += Math.sin(knock) * 22;
    addParticles(world, bestWolf.x, bestWolf.y, 8, '#d94f4f', 120);
    world.events.push('chop');
    if (bestWolf.health <= 0) {
      world.wolves = world.wolves.filter((w) => w !== bestWolf);
      world.stats.wolvesSlain += 1;
      world.inventory.meat += 2;
      addFloat(world, bestWolf.x, bestWolf.y - 20, '+2 meat', '#e8a06a');
      addParticles(world, bestWolf.x, bestWolf.y, 16, '#8a8f9a', 140);
      world.events.push('wolfDie');
    }
    return true;
  }
  // Then the nearest gatherable in reach.
  gather(world, best);
  return true;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function buildCost(kind) {
  if (kind === BUILD_CAMPFIRE) return { wood: BUILD.campfire.wood, stone: BUILD.campfire.stone };
  if (kind === BUILD_WALL) return { wood: BUILD.wall.wood };
  return { wood: BUILD.torch.wood, fiber: BUILD.torch.fiber };
}

export function canAfford(world, kind) {
  const cost = buildCost(kind);
  return Object.entries(cost).every(([key, amount]) => world.inventory[key] >= amount);
}

function tryBuild(world, wx, wy) {
  const player = world.player;
  const kind = world.buildSelected;
  if (!canAfford(world, kind)) {
    addFloat(world, player.x, player.y - 30, 'need more', '#ff9a9a');
    return false;
  }
  const d = distance(player.x, player.y, wx, wy);
  if (d > 130) {
    addFloat(world, player.x, player.y - 30, 'too far', '#ff9a9a');
    return false;
  }
  if (world.buildings.some((b) => distance(b.x, b.y, wx, wy) < 60)) return false;
  if (world.ponds.some((p) => ((wx - p.x) / p.rx) ** 2 + ((wy - p.y) / p.ry) ** 2 < 1)) return false;
  const cost = buildCost(kind);
  for (const [key, amount] of Object.entries(cost)) world.inventory[key] -= amount;
  world.buildings.push(makeBuilding(kind, wx, wy));
  world.stats.built += 1;
  addFloat(world, wx, wy - 30, BUILD[kind].label + ' built', '#ffd27a');
  addParticles(world, wx, wy, 10, '#e8c07a', 100);
  world.events.push('build');
  return true;
}

function spawnNightWolves(world) {
  const count = 2 + (world.day - 1) * WOLF.nightlyExtra;
  const player = world.player;
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const radius = range(world.rng, 520, 640);
    const x = clamp(player.x + Math.cos(angle) * radius, 60, WORLD.width - 60);
    const y = clamp(player.y + Math.sin(angle) * radius, 60, WORLD.height - 60);
    world.wolves.push(makeWolf(x, y, world.rng));
  }
  world.nightSpawned = true;
  world.nightCount += 1;
  world.messages.push(`Night ${world.day}: ${count} wolves prowl the vale`);
  world.events.push('growl');
}

/** Advance the world one tick (dt seconds). `act` carries the player's intent. */
export function stepWorld(world, dt, act) {
  if (world.screen !== SCREEN_PLAY) return;
  const player = world.player;
  world.time += dt;
  world.dayFrac += dt / DAY.lengthSeconds;
  if (world.dayFrac >= 1) {
    world.dayFrac -= 1;
    world.day += 1;
    world.stats.daysSurvived = world.day - 1;
    world.nightSpawned = false;
    world.messages.push(`Day ${world.day} dawns over the vale`);
    world.events.push('daybreak');
  }
  const sky = skyState(world);
  const night = sky.phase === 'night';
  if (night && !world.wasNight) world.events.push('nightfall');
  if (night && !world.nightSpawned && world.time > WOLF.spawnDelay) spawnNightWolves(world);
  world.wasNight = night;

  // Movement, blocked by walls, trees and rocks.
  const speed = PLAYER.speed * (act.sprint ? 1.15 : 1);
  let mx = act.moveX;
  let my = act.moveY;
  const len = Math.hypot(mx, my);
  if (len > 0) {
    mx /= len;
    my /= len;
    player.moving = true;
    player.walkPhase += dt * 11;
    player.angle = Math.atan2(my, mx);
    const nx = clamp(player.x + mx * speed * dt, 40, WORLD.width - 40);
    const ny = clamp(player.y + my * speed * dt, 40, WORLD.height - 40);
    if (!blockedByBuilding(world, nx, player.y, PLAYER.radius) && !blockedByResource(world, nx, player.y, PLAYER.radius)) player.x = nx;
    if (!blockedByBuilding(world, player.x, ny, PLAYER.radius) && !blockedByResource(world, player.x, ny, PLAYER.radius)) player.y = ny;
  } else {
    player.moving = false;
  }

  // Hunger, health, and the campfire's warmth.
  player.hunger = clamp(player.hunger - PLAYER.hungerDrain * dt, 0, PLAYER.maxHunger);
  if (player.hunger <= 0) {
    player.health -= PLAYER.starveDamage * dt;
  } else if (nearestFire(world, player.x, player.y) < 170) {
    player.health = clamp(player.health + PLAYER.firesideHeal * dt, 0, PLAYER.maxHealth);
  }
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  if (player.swing > 0) player.swing -= dt;

  // Eating and building, from the player's keys.
  if (act.eatBerry) eat(world, 'berry');
  if (act.eatMeat) eat(world, 'meat');
  if (act.selectBuild) world.buildSelected = act.selectBuild;
  if (act.attackAt && player.swing <= 0) {
    // A click that hits nothing in reach places the selected building instead,
    // so one mouse button gathers, fights and builds.
    const hit = tryAttack(world, act.attackAt.x, act.attackAt.y);
    if (!hit && act.buildAt) tryBuild(world, act.buildAt.x, act.buildAt.y);
  } else if (act.buildAt) {
    // A build order with no attack (the screenshot stager places this way).
    tryBuild(world, act.buildAt.x, act.buildAt.y);
  }

  // Wolves hunt, keep away from fire, and bite.
  for (const wolf of world.wolves) {
    if (wolf.flash > 0) wolf.flash -= dt;
    if (wolf.biteTimer > 0) wolf.biteTimer -= dt;
    if (wolf.growlTimer > 0) {
      wolf.growlTimer -= dt;
      if (wolf.growlTimer <= 0) {
        wolf.growlTimer = range(world.rng, 5, 11);
        world.events.push('growl');
      }
    }
    const d = distance(wolf.x, wolf.y, player.x, player.y);
    const fireD = nearestFire(world, wolf.x, wolf.y);
    wolf.walkPhase += dt * 9;
    let tx = player.x;
    let ty = player.y;
    if (fireD < WOLF.fireKeepAway && d < 260) {
      // Circle the fire's edge instead of charging through it.
      const away = angleTo(player.x, player.y, wolf.x, wolf.y);
      tx = wolf.x + Math.cos(away) * 60;
      ty = wolf.y + Math.sin(away) * 60;
    }
    const angle = angleTo(wolf.x, wolf.y, tx, ty);
    wolf.angle = angle;
    const step = wolf.speed * dt;
    const nx = clamp(wolf.x + Math.cos(angle) * step, 40, WORLD.width - 40);
    const ny = clamp(wolf.y + Math.sin(angle) * step, 40, WORLD.height - 40);
    if (!blockedByBuilding(world, nx, wolf.y, WOLF.radius)) wolf.x = nx;
    if (!blockedByBuilding(world, wolf.x, ny, WOLF.radius)) wolf.y = ny;
    const after = distance(wolf.x, wolf.y, player.x, player.y);
    if (after < PLAYER.radius + WOLF.radius + 6 && wolf.biteTimer <= 0) {
      wolf.biteTimer = WOLF.biteSeconds;
      player.health -= WOLF.biteDamage;
      player.hurtFlash = 0.4;
      addFloat(world, player.x, player.y - 34, `-${WOLF.biteDamage}`, '#ff6b6b');
      addParticles(world, player.x, player.y, 8, '#ff6b6b', 110);
      world.events.push('hurt');
    }
  }

  // Berry bushes grow back.
  for (const resource of world.resources) {
    if (resource.shake > 0) resource.shake -= dt;
    if (resource.gone && resource.kind === KIND_BUSH && resource.regrow > 0) {
      resource.regrow -= dt;
      if (resource.regrow <= 0) {
        resource.gone = false;
        resource.berries = GATHER.bushBerries;
        resource.hits = 0;
      }
    }
  }

  // Campfire embers drift up; the fire's crackle follows the nearest flame.
  for (const building of world.buildings) {
    building.flicker += dt;
    if (building.lit && world.rng() < dt * 6) {
      world.particles.push({
        x: building.x + range(world.rng, -8, 8),
        y: building.y - 6,
        vx: range(world.rng, -6, 6),
        vy: range(world.rng, -70, -40),
        life: range(world.rng, 0.5, 1),
        maxLife: 1,
        size: range(world.rng, 2, 4),
        color: pick(world.rng, ['#ffb347', '#ff7b2f', '#ffd27a']),
      });
    }
  }
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floats.length - 1; i >= 0; i -= 1) {
    const f = world.floats[i];
    f.life -= dt;
    f.y -= 26 * dt;
    if (f.life <= 0) world.floats.splice(i, 1);
  }

  if (player.health <= 0) {
    player.health = 0;
    world.screen = SCREEN_OVER;
    world.gameOverAt = world.time;
    world.events.push('gameOver');
  }
}

/** Reset the world for a new run on the same seed. */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
  world.screen = SCREEN_PLAY;
}
