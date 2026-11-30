// Emberfall Vale — entry point. The game loop, the screens, and the wiring
// between input, world, render and sound. With ?shot=<scene> in the URL the
// game stages that scene from the seed and draws one frame, for screenshots.
import { WORLD } from './config.js';
import { createAudio } from './audio.js';
import { consumeClick, consumePress, createInput, moveDirection } from './input.js';
import { renderWorld } from './render.js';
import { stageShot } from './shots.js';
import { BUILD_CAMPFIRE, BUILD_TORCH, BUILD_WALL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, createWorld, resetWorld, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = createAudio();
const input = createInput(canvas);

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '7', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 7;
const shot = params.get('shot');
const world = createWorld(seed);

canvas.width = WORLD.viewWidth;
canvas.height = WORLD.viewHeight;

/** Canvas pixels (as the input layer reports them) into world coordinates. */
function worldPoint(canvasX, canvasY) {
  const camX = Math.max(0, Math.min(WORLD.width - WORLD.viewWidth, world.player.x - WORLD.viewWidth / 2));
  const camY = Math.max(0, Math.min(WORLD.height - WORLD.viewHeight, world.player.y - WORLD.viewHeight / 2));
  return { x: canvasX + camX, y: canvasY + camY };
}

function playEvents() {
  for (const event of world.events) {
    if (event === 'chop') audio.chop();
    else if (event === 'pickup') audio.pickup();
    else if (event === 'build') audio.build();
    else if (event === 'eat') audio.eat();
    else if (event === 'hurt') audio.hurt();
    else if (event === 'wolfDie') audio.wolfDie();
    else if (event === 'growl') audio.growl();
    else if (event === 'daybreak') audio.daybreak();
    else if (event === 'nightfall') audio.nightfall();
    else if (event === 'gameOver') audio.gameOver();
  }
  world.events.length = 0;
  const nearFire = world.buildings.some((b) => b.lit && Math.hypot(b.x - world.player.x, b.y - world.player.y) < 260);
  audio.setFireCrackle(nearFire && world.screen === SCREEN_PLAY);
}

function announce() {
  const player = world.player;
  const text = world.screen === SCREEN_TITLE
    ? 'Emberfall Vale. Click to begin.'
    : world.screen === SCREEN_OVER
      ? `Game over. You survived ${world.stats.daysSurvived} days. Click to play again.`
      : `Day ${world.day}. Health ${Math.ceil(player.health)}, hunger ${Math.ceil(player.hunger)}. Wood ${world.inventory.wood}, stone ${world.inventory.stone}, berries ${world.inventory.berries}. ${world.wolves.length} wolves near.`;
  if (status.textContent !== text) status.textContent = text;
}

if (shot) {
  // Screenshot mode: stage the scene, draw one frame, stop.
  stageShot(shot, world);
  renderWorld(ctx, world);
  announce();
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (world.screen === SCREEN_TITLE) {
      world.time += dt;
      const click = consumeClick(input);
      if (click || consumePress(input, 'Enter') || consumePress(input, 'Space')) {
        audio.unlock();
        world.screen = SCREEN_PLAY;
      }
    } else if (world.screen === SCREEN_PLAY) {
      if (consumePress(input, 'KeyM')) audio.toggleMute();
      if (consumePress(input, 'KeyP')) {
        world.screen = 'paused';
      } else {
        const dir = moveDirection(input);
        const click = consumeClick(input);
        const act = {
          moveX: dir.x,
          moveY: dir.y,
          sprint: input.keys.has('ShiftLeft') || input.keys.has('ShiftRight'),
          eatBerry: consumePress(input, 'KeyQ'),
          eatMeat: consumePress(input, 'KeyF'),
          selectBuild: consumePress(input, 'Digit1') ? BUILD_CAMPFIRE : consumePress(input, 'Digit2') ? BUILD_WALL : consumePress(input, 'Digit3') ? BUILD_TORCH : null,
          buildAt: null,
          attackAt: null,
        };
        if (click) {
          const point = worldPoint(click.x, click.y);
          // One button for everything: the world decides whether the click
          // gathers, fights, or builds.
          act.attackAt = point;
          act.buildAt = point;
        }
        stepWorld(world, dt, act);
        playEvents();
      }
    } else if (world.screen === 'paused') {
      if (consumePress(input, 'KeyP') || consumeClick(input)) world.screen = SCREEN_PLAY;
    } else if (world.screen === SCREEN_OVER) {
      const click = consumeClick(input);
      if ((click || consumePress(input, 'Enter')) && world.time - world.gameOverAt > 0.8) {
        resetWorld(world);
        audio.unlock();
      }
    }
    input.pressed.clear();
    renderWorld(ctx, world);
    announce();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
