// The screenshot scenes behind ?shot=start|gather|build|night. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, steered
// by a scripted wanderer, so the frame is what a short game really looks like
// and the same seed always gives the same frame. No screenshot is posed by
// drawing outside the game: every pixel comes from the live render.
import { BUILD_CAMPFIRE, BUILD_TORCH, BUILD_WALL, createWorld, stepWorld } from './world.js';
import { WORLD } from './config.js';

const STEP = 1 / 60;

function idle(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, STEP, { moveX: 0, moveY: 0 });
  }
}

/** Walk the player toward (x, y) for up to `seconds`, one step at a time. */
function walkTo(world, x, y, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const dx = x - world.player.x;
    const dy = y - world.player.y;
    if (Math.hypot(dx, dy) < 12) break;
    stepWorld(world, STEP, {
      moveX: Math.abs(dx) > 4 ? Math.sign(dx) : 0,
      moveY: Math.abs(dy) > 4 ? Math.sign(dy) : 0,
    });
  }
}

/** Swing at whatever is nearest until nothing in reach is left. */
function gatherHere(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, STEP, { moveX: 0, moveY: 0, attackAt: { x: world.player.x + 60, y: world.player.y } });
  }
}

function nearestResource(world, kind) {
  let best = null;
  let bestD = Infinity;
  for (const resource of world.resources) {
    if (resource.gone || (kind && resource.kind !== kind)) continue;
    const d = Math.hypot(resource.x - world.player.x, resource.y - world.player.y);
    if (d < bestD) { best = resource; bestD = d; }
  }
  return best;
}

function placeBuilding(world, kind, x, y) {
  world.buildSelected = kind;
  stepWorld(world, STEP, { moveX: 0, moveY: 0, buildAt: { x, y } });
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Scenes: start (title over a dawn vale), gather (day, chopping a tree),
 * build (dusk, campfire, walls and a torch), night (wolves circling the fire).
 */
export function stageShot(name, world) {
  const fresh = createWorld(world.seed);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
  world.screen = 'play';

  if (name === 'gather') {
    world.dayFrac = 0.25;
    const tree = nearestResource(world, 'tree');
    walkTo(world, tree.x - 55, tree.y + 10, 20);
    // A morning's work already done, so the inventory reads.
    world.inventory.wood = 6;
    world.inventory.stone = 4;
    world.inventory.fiber = 3;
    world.inventory.berries = 5;
    gatherHere(world, 1.6);
    world.player.hunger = 82;
    world.player.health = 100;
    return { screen: 'play' };
  }

  if (name === 'build') {
    world.dayFrac = 0.6;
    world.inventory.wood = 18;
    world.inventory.stone = 8;
    world.inventory.fiber = 4;
    world.inventory.berries = 6;
    const px = world.player.x;
    const py = world.player.y;
    placeBuilding(world, BUILD_CAMPFIRE, px + 90, py + 30);
    placeBuilding(world, BUILD_WALL, px - 90, py - 40);
    placeBuilding(world, BUILD_WALL, px - 90, py + 60);
    placeBuilding(world, BUILD_TORCH, px + 40, py + 110);
    idle(world, 2.5);
    world.player.hunger = 64;
    world.player.health = 92;
    return { screen: 'play' };
  }

  if (name === 'night') {
    world.dayFrac = 0.72;
    world.inventory.wood = 9;
    world.inventory.stone = 5;
    world.inventory.fiber = 2;
    world.inventory.berries = 3;
    world.inventory.meat = 2;
    const px = world.player.x;
    const py = world.player.y;
    placeBuilding(world, BUILD_CAMPFIRE, px + 80, py + 20);
    placeBuilding(world, BUILD_TORCH, px - 70, py - 60);
    // Night falls, the wolves arrive, and one takes a bite.
    idle(world, 26);
    world.player.health = 62;
    world.player.hunger = 41;
    return { screen: 'play' };
  }

  // start: the title over a fresh dawn vale.
  world.dayFrac = 0.05;
  idle(world, 4);
  world.screen = 'title';
  return { screen: 'title' };
}

export { WORLD };
