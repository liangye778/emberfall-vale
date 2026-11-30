// Emberfall Vale — everything the player sees: the vale itself, the wanderer,
// the wolves, the fires, the day/night light, and the HUD that must read at a
// glance (health, hunger, inventory, day and clock). All drawing is canvas 2D,
// all art is drawn code — no image files, nothing fetched.
import { BUILD, COLORS, DAY, PLAYER, WOLF, WORLD } from './config.js';
import { clamp, distance } from './random.js';
import {
  BUILD_CAMPFIRE, BUILD_TORCH, BUILD_WALL, KIND_BUSH, KIND_FLAX, KIND_PINE,
  KIND_ROCK, KIND_TREE, SCREEN_OVER, SCREEN_TITLE, isNight, skyState,
} from './world.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

function circle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrain(ctx, world, cam) {
  const { x: cx, y: cy } = cam;
  const vw = WORLD.viewWidth;
  const vh = WORLD.viewHeight;
  // Grass, patched so the ground reads as meadow, not a flat sheet. Patches
  // sit at fixed world positions, so they never slide against the terrain.
  ctx.fillStyle = COLORS.grassLight;
  ctx.fillRect(0, 0, vw, vh);
  ctx.fillStyle = COLORS.grassDark;
  for (let i = 0; i < 90; i += 1) {
    const gx = (i * 397 + 131) % WORLD.width;
    const gy = (i * 211 + 57) % WORLD.height;
    const x = gx - cx;
    const y = gy - cy;
    if (x < -90 || x > vw + 90 || y < -60 || y > vh + 60) continue;
    ellipse(ctx, x, y, 70, 44);
  }
  ctx.fillStyle = COLORS.grassDry;
  for (let i = 0; i < 40; i += 1) {
    const gx = (i * 613 + 300) % WORLD.width;
    const gy = (i * 347 + 500) % WORLD.height;
    const x = gx - cx;
    const y = gy - cy;
    if (x < -70 || x > vw + 70 || y < -50 || y > vh + 50) continue;
    ellipse(ctx, x, y, 55, 34);
  }
  // Ponds.
  for (const pond of world.ponds) {
    ctx.fillStyle = '#c8a06a';
    ellipse(ctx, pond.x - cx, pond.y - cy, pond.rx + 5, pond.ry + 5);
    ctx.fillStyle = COLORS.water;
    ellipse(ctx, pond.x - cx, pond.y - cy, pond.rx, pond.ry);
    ctx.fillStyle = COLORS.waterDeep;
    ellipse(ctx, pond.x - cx + pond.rx * 0.15, pond.y - cy + pond.ry * 0.12, pond.rx * 0.55, pond.ry * 0.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(pond.x - cx - pond.rx * 0.3, pond.y - cy - pond.ry * 0.25, pond.rx * 0.3, pond.ry * 0.16, -0.3, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Grass tufts and flowers.
  ctx.strokeStyle = '#5d8a35';
  ctx.lineWidth = 2;
  for (const tuft of world.tufts) {
    const x = tuft.x - cx;
    const y = tuft.y - cy;
    if (x < -20 || x > vw + 20 || y < -20 || y > vh + 20) continue;
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x - 6, y - 8);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 10);
    ctx.moveTo(x + 4, y);
    ctx.lineTo(x + 6, y - 8);
    ctx.stroke();
  }
  for (const flower of world.flowers) {
    const x = flower.x - cx;
    const y = flower.y - cy;
    if (x < -10 || x > vw + 10 || y < -10 || y > vh + 10) continue;
    ctx.fillStyle = flower.color;
    circle(ctx, x, y, 3);
    circle(ctx, x - 4, y - 2, 2);
    circle(ctx, x + 4, y - 2, 2);
  }
}

function drawResource(ctx, resource, cx, cy) {
  const x = resource.x - cx;
  const y = resource.y - cy;
  if (x < -80 || x > WORLD.viewWidth + 80 || y < -100 || y > WORLD.viewHeight + 80) return;
  const shake = resource.shake > 0 ? Math.sin(resource.shake * 40) * 3 * resource.shake : 0;
  const s = resource.size;
  // Soft ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ellipse(ctx, x, y + 6, resource.radius * 0.9, resource.radius * 0.35);
  if (resource.kind === KIND_TREE || resource.kind === KIND_PINE) {
    ctx.fillStyle = COLORS.trunk;
    ctx.fillRect(x - 5 * s + shake, y - 18 * s, 10 * s, 24 * s);
    if (resource.kind === KIND_PINE) {
      ctx.fillStyle = COLORS.pine;
      ctx.beginPath();
      ctx.moveTo(x + shake, y - 78 * s);
      ctx.lineTo(x - 26 * s + shake, y - 18 * s);
      ctx.lineTo(x + 26 * s + shake, y - 18 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = COLORS.pineLight;
      ctx.beginPath();
      ctx.moveTo(x + shake, y - 78 * s);
      ctx.lineTo(x - 16 * s + shake, y - 30 * s);
      ctx.lineTo(x + 16 * s + shake, y - 30 * s);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = COLORS.oak;
      circle(ctx, x - 14 * s + shake, y - 34 * s, 17 * s);
      circle(ctx, x + 14 * s + shake, y - 34 * s, 17 * s);
      circle(ctx, x + shake, y - 48 * s, 20 * s);
      ctx.fillStyle = COLORS.oakLight;
      circle(ctx, x - 6 * s + shake, y - 44 * s, 11 * s);
      circle(ctx, x + 10 * s + shake, y - 36 * s, 9 * s);
    }
    if (resource.hits > 0) {
      ctx.fillStyle = '#e8e4d8';
      ctx.font = `bold ${15 * s}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('×'.repeat(resource.hits), x + shake, y - 58 * s);
    }
  } else if (resource.kind === KIND_ROCK) {
    ctx.fillStyle = COLORS.rockDark;
    ctx.beginPath();
    ctx.moveTo(x - 22 * s + shake, y + 8);
    ctx.lineTo(x - 14 * s + shake, y - 18 * s);
    ctx.lineTo(x + 6 * s + shake, y - 24 * s);
    ctx.lineTo(x + 22 * s + shake, y - 6);
    ctx.lineTo(x + 16 * s + shake, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.rock;
    ctx.beginPath();
    ctx.moveTo(x - 16 * s + shake, y + 4);
    ctx.lineTo(x - 10 * s + shake, y - 14 * s);
    ctx.lineTo(x + 6 * s + shake, y - 18 * s);
    ctx.lineTo(x + 16 * s + shake, y - 4);
    ctx.lineTo(x + 10 * s + shake, y + 6);
    ctx.closePath();
    ctx.fill();
  } else if (resource.kind === KIND_BUSH) {
    ctx.fillStyle = '#3f7a2e';
    circle(ctx, x - 10 * s, y - 6, 12 * s);
    circle(ctx, x + 10 * s, y - 6, 12 * s);
    circle(ctx, x, y - 14 * s, 13 * s);
    if (resource.berries > 0) {
      ctx.fillStyle = COLORS.berry;
      circle(ctx, x - 8 * s, y - 12 * s, 4);
      circle(ctx, x + 6 * s, y - 18 * s, 4);
      circle(ctx, x + 10 * s, y - 6 * s, 4);
      circle(ctx, x - 2 * s, y - 4 * s, 4);
    }
  } else if (resource.kind === KIND_FLAX) {
    ctx.strokeStyle = '#c9a83a';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * 6, y + 4);
      ctx.quadraticCurveTo(x + i * 7, y - 12, x + i * 9, y - 20);
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.flax;
    circle(ctx, x - 12, y - 20, 3);
    circle(ctx, x + 12, y - 22, 3);
    circle(ctx, x, y - 26, 3);
  }
}

function drawBuilding(ctx, building, cx, cy) {
  const x = building.x - cx;
  const y = building.y - cy;
  if (x < -90 || x > WORLD.viewWidth + 90 || y < -90 || y > WORLD.viewHeight + 90) return;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ellipse(ctx, x, y + 8, building.radius, building.radius * 0.4);
  if (building.kind === BUILD_WALL) {
    ctx.fillStyle = '#7a5a34';
    roundRect(ctx, x - 26, y - 26, 52, 44, 6);
    ctx.fill();
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(x - 26, y - 26, 52, 10);
    ctx.fillStyle = '#5d4226';
    ctx.fillRect(x - 2, y - 26, 4, 44);
    ctx.fillStyle = '#a8825a';
    ctx.fillRect(x - 22, y - 20, 44, 4);
  } else if (building.kind === BUILD_CAMPFIRE) {
    ctx.fillStyle = '#6f6f76';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      circle(ctx, x + Math.cos(a) * 15, y + Math.sin(a) * 8 + 4, 6);
    }
    ctx.fillStyle = '#3a2a1a';
    ellipse(ctx, x, y + 4, 14, 7);
    const flick = 1 + Math.sin(building.flicker * 9) * 0.12 + Math.sin(building.flicker * 23) * 0.06;
    ctx.fillStyle = '#ff7b2f';
    ctx.beginPath();
    ctx.moveTo(x, y - 26 * flick);
    ctx.quadraticCurveTo(x + 12, y - 8, x, y + 4);
    ctx.quadraticCurveTo(x - 12, y - 8, x, y - 26 * flick);
    ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.moveTo(x, y - 16 * flick);
    ctx.quadraticCurveTo(x + 7, y - 4, x, y + 4);
    ctx.quadraticCurveTo(x - 7, y - 4, x, y - 16 * flick);
    ctx.fill();
    // Crossed logs.
    ctx.strokeStyle = '#5d3a1e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 2);
    ctx.lineTo(x + 12, y + 8);
    ctx.moveTo(x + 12, y + 2);
    ctx.lineTo(x - 12, y + 8);
    ctx.stroke();
  } else {
    // Torch: a post with a flame.
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(x - 3, y - 18, 6, 26);
    ctx.fillStyle = '#ff7b2f';
    const flick = 1 + Math.sin(building.flicker * 11) * 0.15;
    ctx.beginPath();
    ctx.moveTo(x, y - 34 * flick);
    ctx.quadraticCurveTo(x + 8, y - 22, x, y - 14);
    ctx.quadraticCurveTo(x - 8, y - 22, x, y - 34 * flick);
    ctx.fill();
    ctx.fillStyle = '#ffd27a';
    circle(ctx, x, y - 20, 4);
  }
}

function drawWolf(ctx, wolf, cx, cy) {
  const x = wolf.x - cx;
  const y = wolf.y - cy;
  if (x < -60 || x > WORLD.viewWidth + 60 || y < -60 || y > WORLD.viewHeight + 60) return;
  const bob = Math.sin(wolf.walkPhase) * 2;
  const dir = Math.cos(wolf.angle) >= 0 ? 1 : -1;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, x, y + 10, 20, 7);
  ctx.fillStyle = wolf.flash > 0 ? '#e8e8e8' : '#7d838f';
  // Tail.
  ctx.beginPath();
  ctx.moveTo(x - dir * 18, y - 2 + bob);
  ctx.quadraticCurveTo(x - dir * 32, y - 10 + bob, x - dir * 28, y - 18 + bob);
  ctx.quadraticCurveTo(x - dir * 20, y - 12 + bob, x - dir * 16, y - 4 + bob);
  ctx.fill();
  // Body.
  ellipse(ctx, x, y + bob, 20, 11);
  // Head.
  const hx = x + dir * 20;
  circle(ctx, hx, y - 6 + bob, 11);
  // Ears.
  ctx.beginPath();
  ctx.moveTo(hx - 6, y - 14 + bob);
  ctx.lineTo(hx - 3, y - 24 + bob);
  ctx.lineTo(hx + 1, y - 14 + bob);
  ctx.moveTo(hx + 4, y - 14 + bob);
  ctx.lineTo(hx + 8, y - 23 + bob);
  ctx.lineTo(hx + 10, y - 13 + bob);
  ctx.fill();
  // Snout.
  ctx.fillStyle = '#5d616b';
  ellipse(ctx, hx + dir * 9, y - 3 + bob, 7, 5);
  // Eyes: red, so the threat reads even in the dark.
  ctx.fillStyle = '#ff3b30';
  circle(ctx, hx + dir * 3, y - 9 + bob, 2.2);
  circle(ctx, hx + dir * 8, y - 9 + bob, 2.2);
  // Legs.
  ctx.strokeStyle = '#6a6f7a';
  ctx.lineWidth = 4;
  const step = Math.sin(wolf.walkPhase) * 4;
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 6);
  ctx.lineTo(x - 12 + step, y + 14);
  ctx.moveTo(x + 12, y + 6);
  ctx.lineTo(x + 12 - step, y + 14);
  ctx.stroke();
  // Health pips above a hurt wolf.
  if (wolf.health < WOLF.maxHealth) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 18, y - 34, 36, 6);
    ctx.fillStyle = '#ff5b5b';
    ctx.fillRect(x - 17, y - 33, 34 * clamp(wolf.health / WOLF.maxHealth, 0, 1), 4);
  }
}

function drawPlayer(ctx, player, cx, cy) {
  const x = player.x - cx;
  const y = player.y - cy;
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 3 : Math.sin(player.walkPhase * 0.2) * 1;
  const flash = player.hurtFlash > 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, x, y + 14, 16, 6);
  // Cloak body.
  ctx.fillStyle = flash ? '#ff8f8f' : '#3f6db5';
  ctx.beginPath();
  ctx.moveTo(x, y - 26 - bob);
  ctx.quadraticCurveTo(x + 13, y - 12 - bob, x + 11, y + 12);
  ctx.lineTo(x - 11, y + 12);
  ctx.quadraticCurveTo(x - 13, y - 12 - bob, x, y - 26 - bob);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = flash ? '#ff8f8f' : '#355e9e';
  circle(ctx, x, y - 22 - bob, 11);
  ctx.fillStyle = '#f2c9a0';
  circle(ctx, x + Math.cos(player.angle) * 3, y - 20 - bob, 7);
  // Eyes.
  ctx.fillStyle = '#222';
  circle(ctx, x + Math.cos(player.angle) * 3 - 2.5, y - 21 - bob, 1.4);
  circle(ctx, x + Math.cos(player.angle) * 3 + 2.5, y - 21 - bob, 1.4);
  // Belt and satchel.
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(x - 10, y - 2 - bob, 20, 4);
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(x - 14, y + 2 - bob, 7, 9);
  // Axe: rests on the shoulder, swings out on a strike.
  const swinging = player.swing > 0;
  const swingT = swinging ? 1 - player.swing / PLAYER.swingSeconds : 0;
  const axeAngle = swinging
    ? player.swingAngle - 1.2 + swingT * 2.4
    : player.angle + 0.5;
  const hx = x + Math.cos(axeAngle) * 14;
  const hy = y - 6 - bob + Math.sin(axeAngle) * 14;
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y - 4 - bob);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#c9c9d2';
  ctx.beginPath();
  ctx.arc(hx, hy, 8, axeAngle - 1.1, axeAngle + 1.1);
  ctx.lineTo(hx, hy);
  ctx.fill();
  // Swing arc.
  if (swinging) {
    ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - swingT)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 6 - bob, 52, player.swingAngle - 1.1, player.swingAngle + 1.1);
    ctx.stroke();
  }
}

function drawParticles(ctx, world, cx, cy) {
  for (const p of world.particles) {
    const alpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    circle(ctx, p.x - cx, p.y - cy, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, world, cx, cy) {
  ctx.textAlign = 'center';
  ctx.font = `bold 17px ${FONT}`;
  for (const f of world.floats) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText(f.text, f.x - cx, f.y - cy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cx, f.y - cy);
  }
  ctx.globalAlpha = 1;
}

/** Night and dusk fall over the vale; fires and the wanderer hold the light. */
const darkCanvas = document.createElement('canvas');
darkCanvas.width = WORLD.viewWidth;
darkCanvas.height = WORLD.viewHeight;

function drawLighting(ctx, world, cam) {
  const sky = skyState(world);
  if (sky.darkness <= 0) return;
  const vw = WORLD.viewWidth;
  const vh = WORLD.viewHeight;
  const lights = [];
  const px = world.player.x - cam.x;
  const py = world.player.y - cam.y;
  lights.push({ x: px, y: py, radius: 190, warm: false });
  for (const building of world.buildings) {
    if (!building.lit) continue;
    const flick = 1 + Math.sin(building.flicker * 9) * 0.08;
    const radius = building.kind === BUILD_CAMPFIRE ? 230 * flick : 130 * flick;
    lights.push({ x: building.x - cam.x, y: building.y - cam.y, radius, warm: true });
  }
  // Darkness layer with holes cut where the lights are.
  const dctx = darkCanvas.getContext('2d');
  dctx.globalCompositeOperation = 'source-over';
  dctx.clearRect(0, 0, vw, vh);
  const alpha = sky.phase === 'night' ? 0.72 : sky.phase === 'dusk' ? 0.3 : 0.2;
  dctx.fillStyle = sky.phase === 'night' ? `rgba(6, 10, 34, ${alpha})` : `rgba(40, 20, 60, ${alpha})`;
  dctx.fillRect(0, 0, vw, vh);
  dctx.globalCompositeOperation = 'destination-out';
  for (const light of lights) {
    const gradient = dctx.createRadialGradient(light.x, light.y, 10, light.x, light.y, light.radius);
    gradient.addColorStop(0, 'rgba(0,0,0,0.95)');
    gradient.addColorStop(0.6, 'rgba(0,0,0,0.55)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = gradient;
    dctx.beginPath();
    dctx.arc(light.x, light.y, light.radius, 0, Math.PI * 2);
    dctx.fill();
  }
  ctx.drawImage(darkCanvas, 0, 0);
  // Warm tint around the fires.
  if (sky.phase !== 'day') {
    for (const light of lights) {
      if (!light.warm) continue;
      const gradient = ctx.createRadialGradient(light.x, light.y, 5, light.x, light.y, light.radius * 0.8);
      gradient.addColorStop(0, 'rgba(255, 166, 66, 0.20)');
      gradient.addColorStop(1, 'rgba(255, 166, 66, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(light.x, light.y, light.radius * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    roundRect(ctx, x, y, w * clamp(frac, 0, 1), h, 6);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon ? `${icon} ${label}` : label, x + 10, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawHud(ctx, world) {
  const player = world.player;
  const sky = skyState(world);
  // Top-left: health and hunger, big enough to read on a contact sheet.
  ctx.textAlign = 'left';
  bar(ctx, 18, 16, 250, 26, player.health / PLAYER.maxHealth, '#d94f4f', `Health ${Math.ceil(player.health)}`, '');
  bar(ctx, 18, 50, 250, 26, player.hunger / PLAYER.maxHunger, '#e8912d', `Hunger ${Math.ceil(player.hunger)}`, '');
  // Top-center: day and the sun/moon clock.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, WORLD.viewWidth / 2 - 150, 14, 300, 62, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `bold 24px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${world.day}`, WORLD.viewWidth / 2, 40);
  ctx.font = `bold 16px ${FONT}`;
  const phaseName = sky.phase === 'day' ? 'Day' : sky.phase === 'night' ? 'Night' : sky.phase === 'dawn' ? 'Dawn' : 'Dusk';
  ctx.fillText(phaseName, WORLD.viewWidth / 2, 64);
  // Top-right: inventory counts, as plain words — no emoji font to depend on.
  const inv = world.inventory;
  ctx.font = `bold 16px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, WORLD.viewWidth - 398, 14, 380, 40, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(`Wood ${inv.wood}   Stone ${inv.stone}   Fiber ${inv.fiber}   Berry ${inv.berries}   Meat ${inv.meat}`, WORLD.viewWidth - 30, 40);
  // Bottom: build hotbar with costs.
  const builds = [
    { kind: BUILD_CAMPFIRE, label: '1 Campfire', cost: '5 wood · 3 stone' },
    { kind: BUILD_WALL, label: '2 Wall', cost: '4 wood' },
    { kind: BUILD_TORCH, label: '3 Torch', cost: '2 wood · 1 fiber' },
  ];
  const bw = 190;
  const gap = 12;
  const total = builds.length * bw + (builds.length - 1) * gap;
  let bx = (WORLD.viewWidth - total) / 2;
  const by = WORLD.viewHeight - 64;
  ctx.textAlign = 'center';
  for (const build of builds) {
    const selected = world.buildSelected === build.kind;
    const afford = build.kind === BUILD_CAMPFIRE
      ? inv.wood >= 5 && inv.stone >= 3
      : build.kind === BUILD_WALL ? inv.wood >= 4 : inv.wood >= 2 && inv.fiber >= 1;
    ctx.fillStyle = selected ? 'rgba(255, 210, 122, 0.92)' : 'rgba(0,0,0,0.6)';
    roundRect(ctx, bx, by, bw, 48, 10);
    ctx.fill();
    ctx.fillStyle = selected ? '#3a2a10' : '#fff';
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText(build.label, bx + bw / 2, by + 20);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = selected ? '#6b4a1e' : afford ? '#cfe8a8' : '#ff9a9a';
    ctx.fillText(build.cost, bx + bw / 2, by + 40);
    bx += bw + gap;
  }
  // Objective line, top-center below the clock.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, WORLD.viewWidth / 2 - 260, 86, 520, 30, 10);
  ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = `16px ${FONT}`;
  ctx.fillText(
    world.day === 1 && world.time < 20
      ? 'Gather wood, stone and berries — build a campfire before dark'
      : isNight(world)
        ? 'Night: stay by the fire — the wolves are out'
        : 'Gather by day, build by dusk, survive the night',
    WORLD.viewWidth / 2,
    106,
  );
  // Wolf warning.
  if (world.wolves.length > 0) {
    ctx.fillStyle = 'rgba(120, 10, 10, 0.75)';
    roundRect(ctx, WORLD.viewWidth / 2 - 110, 122, 220, 30, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText(`${world.wolves.length} ${world.wolves.length === 1 ? 'wolf' : 'wolves'} near!`, WORLD.viewWidth / 2, 143);
  }
  // Eating hints, bottom-left.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, 18, WORLD.viewHeight - 64, 230, 48, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `15px ${FONT}`;
  ctx.fillText('Q eat berry   F eat meat', 30, WORLD.viewHeight - 42);
  ctx.fillText('Click: gather / attack', 30, WORLD.viewHeight - 22);
  // Hurt vignette.
  if (player.hurtFlash > 0) {
    const gradient = ctx.createRadialGradient(
      WORLD.viewWidth / 2, WORLD.viewHeight / 2, WORLD.viewHeight * 0.3,
      WORLD.viewWidth / 2, WORLD.viewHeight / 2, WORLD.viewHeight * 0.75,
    );
    gradient.addColorStop(0, 'rgba(255,0,0,0)');
    gradient.addColorStop(1, `rgba(255,0,0,${0.45 * player.hurtFlash})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, WORLD.viewWidth, WORLD.viewHeight);
  }
  // Low health pulse.
  if (player.health < 30 && world.screen === 'play') {
    ctx.fillStyle = `rgba(200,0,0,${0.08 + 0.05 * Math.sin(world.time * 5)})`;
    ctx.fillRect(0, 0, WORLD.viewWidth, WORLD.viewHeight);
  }
}

function drawTitle(ctx, world, cam) {
  ctx.fillStyle = 'rgba(8, 14, 30, 0.45)';
  ctx.fillRect(0, 0, WORLD.viewWidth, WORLD.viewHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('EMBERFALL VALE', WORLD.viewWidth / 2, 190);
  ctx.fillStyle = '#fff';
  ctx.font = `28px ${FONT}`;
  ctx.fillText('A survival game — one wanderer, one vale, every night a test', WORLD.viewWidth / 2, 238);
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText('Gather wood, stone and berries by day. Build a campfire before dark.', WORLD.viewWidth / 2, 300);
  ctx.fillText('Wolves hunt at night. Eat to stay alive. How many days can you last?', WORLD.viewWidth / 2, 330);
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fff';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('— Click to begin —', WORLD.viewWidth / 2, 410);
  ctx.globalAlpha = 1;
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = '#d8e4f2';
  ctx.fillText('WASD / arrows move   ·   Click gathers and fights   ·   1/2/3 build   ·   Q eat berry   ·   F eat meat', WORLD.viewWidth / 2, 470);
  ctx.fillText('M mute   ·   P pause', WORLD.viewWidth / 2, 498);
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(10, 6, 12, 0.72)';
  ctx.fillRect(0, 0, WORLD.viewWidth, WORLD.viewHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8f8f';
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText('The vale claims another wanderer', WORLD.viewWidth / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = `28px ${FONT}`;
  ctx.fillText(`You survived ${world.stats.daysSurvived} ${world.stats.daysSurvived === 1 ? 'day' : 'days'} — ${world.stats.gathered} gathered, ${world.stats.built} built, ${world.stats.wolvesSlain} wolves slain`, WORLD.viewWidth / 2, 310);
  ctx.font = `22px ${FONT}`;
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText('Click to wander the vale again', WORLD.viewWidth / 2, 380);
}

/** Camera: follows the player, clamped to the vale's edges. */
export function cameraFor(world) {
  return {
    x: clamp(world.player.x - WORLD.viewWidth / 2, 0, WORLD.width - WORLD.viewWidth),
    y: clamp(world.player.y - WORLD.viewHeight / 2, 0, WORLD.height - WORLD.viewHeight),
  };
}

/** Draw one frame of the world onto the canvas. */
export function renderWorld(ctx, world) {
  const cam = cameraFor(world);
  drawTerrain(ctx, world, cam);
  // Draw in depth order: buildings and resources sorted by y, then wolves,
  // then the player, so near things overlap far ones.
  const drawables = [];
  for (const resource of world.resources) {
    if (!resource.gone) drawables.push({ y: resource.y, draw: () => drawResource(ctx, resource, cam.x, cam.y) });
  }
  for (const building of world.buildings) {
    drawables.push({ y: building.y, draw: () => drawBuilding(ctx, building, cam.x, cam.y) });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();
  const wolvesSorted = [...world.wolves].sort((a, b) => a.y - b.y);
  for (const wolf of wolvesSorted) drawWolf(ctx, wolf, cam.x, cam.y);
  drawPlayer(ctx, world.player, cam.x, cam.y);
  drawParticles(ctx, world, cam.x, cam.y);
  drawFloats(ctx, world, cam.x, cam.y);
  drawLighting(ctx, world, cam);
  if (world.screen === 'play' || world.screen === 'over') drawHud(ctx, world);
  if (world.screen === 'title') drawTitle(ctx, world, cam);
  if (world.screen === 'over') drawGameOver(ctx, world);
  if (world.screen === 'paused') {
    ctx.fillStyle = 'rgba(8, 14, 30, 0.55)';
    ctx.fillRect(0, 0, WORLD.viewWidth, WORLD.viewHeight);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText('Paused', WORLD.viewWidth / 2, WORLD.viewHeight / 2);
    ctx.font = `20px ${FONT}`;
    ctx.fillText('Press P or click to continue', WORLD.viewWidth / 2, WORLD.viewHeight / 2 + 44);
  }
}
