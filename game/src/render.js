// render.js — everything the player sees: the junkyard ground, the
// loop, the scrap, the four cars (each upgrade bolts a visible piece
// onto the player's silhouette), the HUD, the minimap and the screens.
// One camera: the whole track fits on screen, so a single screenshot
// shows the complete race — track, cars, lap, speed, finish line.

import { CANVAS, LAPS, PART_TYPES, ROAD_HALF, WORLD } from "./config.js";
import { TRACK } from "./track.js";
import { positionOf, topSpeedKmh, KMH } from "./physics.js";
import { topSpeedOf } from "./parts.js";

const SCALE = Math.min(CANVAS.width / WORLD.width, CANVAS.height / WORLD.height);
const OFF_X = (CANVAS.width - WORLD.width * SCALE) / 2;
const OFF_Y = (CANVAS.height - WORLD.height * SCALE) / 2;

function toScreen(x, y) {
  return [OFF_X + x * SCALE, OFF_Y + y * SCALE];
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

function drawGround(ctx) {
  ctx.fillStyle = "#7a6a48";
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  // Junkyard dirt: deterministic speckles so every frame matches.
  ctx.fillStyle = "#6b5c3d";
  for (let i = 0; i < 240; i += 1) {
    const x = ((i * 7919) % 1500) * SCALE + OFF_X;
    const y = ((i * 104729) % 900) * SCALE + OFF_Y;
    ctx.fillRect(x, y, 3, 3);
  }
  // Scrap piles off the road: grey triangles with a rust tint.
  const piles = [[260, 420], [1180, 560], [900, 640], [420, 300], [1240, 150], [700, 420]];
  for (const [px, py] of piles) {
    const [sx, sy] = toScreen(px, py);
    ctx.fillStyle = "#8d8d8d";
    ctx.beginPath();
    ctx.moveTo(sx, sy - 16);
    ctx.lineTo(sx - 18, sy + 12);
    ctx.lineTo(sx + 18, sy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#a85b1e";
    ctx.fillRect(sx - 8, sy + 2, 16, 4);
  }
}

function drawTrack(ctx) {
  const pts = TRACK.points;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // Asphalt.
  ctx.beginPath();
  pts.forEach((p, i) => {
    const [x, y] = toScreen(p.x, p.y);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.strokeStyle = "#33363e";
  ctx.lineWidth = ROAD_HALF * 2 * SCALE;
  ctx.stroke();
  // Edge lines.
  ctx.strokeStyle = "#e8e8e8";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Centre dashes.
  ctx.beginPath();
  ctx.setLineDash([14, 18]);
  pts.forEach((p, i) => {
    const [x, y] = toScreen(p.x, p.y);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.strokeStyle = "#ffd43b";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);
  // Start/finish: a checkered band across the road at sample 0.
  const p0 = pts[0];
  const nx = Math.cos(p0.angle + Math.PI / 2);
  const ny = Math.sin(p0.angle + Math.PI / 2);
  for (let r = -2; r < 2; r += 1) {
    for (let c = -ROAD_HALF; c < ROAD_HALF; c += 14) {
      const x = p0.x + nx * c + Math.cos(p0.angle) * r * 7;
      const y = p0.y + ny * c + Math.sin(p0.angle) * r * 7;
      const [sx, sy] = toScreen(x, y);
      ctx.fillStyle = (r + Math.floor(c / 14)) % 2 === 0 ? "#f8f9fa" : "#212529";
      ctx.fillRect(sx - 7 * SCALE / 2, sy - 7 * SCALE / 2, 7 * SCALE, 7 * SCALE);
    }
  }
  // Pit arch: a gantry over the start/finish straight.
  const [ax, ay] = toScreen(p0.x, p0.y);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(p0.angle);
  ctx.fillStyle = "#ff7a1a";
  ctx.fillRect(-4, -ROAD_HALF * SCALE - 14, 8, 14);
  ctx.fillRect(-4, ROAD_HALF * SCALE, 8, 14);
  ctx.fillRect(-4, -ROAD_HALF * SCALE - 14, 8, ROAD_HALF * 2 * SCALE + 28);
  ctx.fillStyle = "#212529";
  ctx.font = `bold ${Math.round(11 * SCALE + 6)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("PIT ARCH", 0, -ROAD_HALF * SCALE - 18);
  ctx.restore();
}

function drawParts(ctx, parts) {
  for (const part of parts) {
    if (part.taken) continue;
    const t = PART_TYPES[part.type];
    const [x, y] = toScreen(part.x, part.y);
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fillStyle = t.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#212529";
    ctx.stroke();
    ctx.fillStyle = "#212529";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(t.letter, x, y + 0.5);
  }
}

function drawCar(ctx, car) {
  const [x, y] = toScreen(car.x, car.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(car.angle);
  const L = 34 * SCALE;
  const W = 20 * SCALE;
  // Wheels (wider once racing tires are bolted on).
  const wheelW = (car.upgrades.includes("tire") ? 9 : 7) * SCALE;
  ctx.fillStyle = "#141414";
  for (const [wx, wy] of [[-L * 0.28, -W / 2 - 2], [L * 0.28, -W / 2 - 2], [-L * 0.28, W / 2 - 2], [L * 0.28, W / 2 - 2]]) {
    ctx.fillRect(wx, wy, wheelW, 5 * SCALE);
  }
  // Body.
  ctx.fillStyle = car.def.color;
  roundRect(ctx, -L / 2, -W / 2, L, W, 5 * SCALE);
  ctx.fill();
  ctx.strokeStyle = car.def.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Nose stripe + windshield.
  ctx.fillStyle = car.def.dark;
  ctx.fillRect(L * 0.18, -W / 2 + 2, L * 0.14, W - 4);
  ctx.fillStyle = "#bfe3ff";
  ctx.fillRect(-L * 0.05, -W / 2 + 3, L * 0.16, W - 6);
  // Silhouette changes from bolt-ons: spoiler, scoop, skirts, pipes.
  if (car.upgrades.includes("spoiler")) {
    ctx.fillStyle = car.def.dark;
    ctx.fillRect(-L / 2 - 4 * SCALE, -W / 2 - 3 * SCALE, 4 * SCALE, W + 6 * SCALE);
  }
  if (car.upgrades.includes("turbo")) {
    ctx.fillStyle = "#ffd43b";
    ctx.fillRect(L * 0.05, -W * 0.22, L * 0.18, W * 0.44);
  }
  if (car.upgrades.includes("gear")) {
    ctx.fillStyle = car.def.dark;
    ctx.fillRect(-L * 0.3, -W / 2 - 4 * SCALE, L * 0.6, 3 * SCALE);
    ctx.fillRect(-L * 0.3, W / 2 + SCALE, L * 0.6, 3 * SCALE);
  }
  if (car.upgrades.includes("piston")) {
    ctx.fillStyle = "#adb5bd";
    ctx.fillRect(-L / 2 - 6 * SCALE, -W * 0.28, 6 * SCALE, 3 * SCALE);
    ctx.fillRect(-L / 2 - 6 * SCALE, W * 0.14, 6 * SCALE, 3 * SCALE);
  }
  if (car.upgrades.includes("battery")) {
    ctx.fillStyle = "#4dabf7";
    ctx.fillRect(-L * 0.28, -W * 0.18, L * 0.12, W * 0.36);
  }
  // Speed streaks behind a fast car.
  const kmh = Math.abs(car.speed) * KMH;
  if (kmh > topSpeedKmh(car) * 0.7) {
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const yy = -W / 2 + (i + 0.5) * (W / 3);
      ctx.beginPath();
      ctx.moveTo(-L / 2 - 6 * SCALE, yy);
      ctx.lineTo(-L / 2 - (18 + kmh * 0.12) * SCALE, yy);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Name tag above the car.
  ctx.fillStyle = "#fff";
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(car.name, x, y - 18 * SCALE - 6);
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const [x, y] = toScreen(p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, p.size * SCALE, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state) {
  const player = state.cars[0];
  const kmh = Math.round(Math.abs(player.speed) * KMH);
  const pos = positionOf(player, state.cars);
  // Round the total first: 59.99 s must read 1:00.0, never 0:60.0.
  const totalSecs = Math.floor(state.raceTime + 0.05);
  const mins = Math.floor(totalSecs / 60);
  const secs = String(totalSecs % 60).padStart(2, "0");
  ctx.fillStyle = "rgba(20,22,28,0.88)";
  ctx.fillRect(0, 0, CANVAS.width, 46);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 20px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 16, 24);
  ctx.fillText(`POS ${pos}/4`, 130, 24);
  ctx.fillText(`${kmh} km/h`, 250, 24);
  ctx.fillText(`TIME ${mins}:${secs}`, 400, 24);
  const taken = state.parts.filter((p) => p.taken).length;
  ctx.fillText(`SCRAP ${taken}/18`, 580, 24);
  ctx.fillText(`UPGRADES ${player.upgrades.length}/6`, 730, 24);
  ctx.fillStyle = "#ffd43b";
  ctx.fillText(`TOP ${topSpeedOf(player)} km/h`, 920, 24);
  // Parts inventory: one chip per type, count out of 3, ready ones glow.
  let chipX = 16;
  const chipY = 56;
  for (const [type, t] of Object.entries(PART_TYPES)) {
    const count = player.parts[type] ?? 0;
    const ready = count >= 3 && !player.upgrades.includes(type);
    ctx.fillStyle = ready ? t.color : "rgba(20,22,28,0.75)";
    roundRect(ctx, chipX, chipY, 92, 26, 6);
    ctx.fill();
    ctx.fillStyle = ready ? "#212529" : "#fff";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`${t.label} ${count}/3`, chipX + 8, chipY + 14);
    chipX += 100;
  }
  if (player.offRoad) {
    ctx.fillStyle = "#ffb703";
    ctx.font = "bold 15px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("OFF ROAD — SLOW!", CANVAS.width / 2, 84);
  }
  // Bolt-on banner.
  if (state.banner && state.bannerTime > 0) {
    ctx.fillStyle = "rgba(20,22,28,0.9)";
    const w = 560;
    roundRect(ctx, (CANVAS.width - w) / 2, 130, w, 64, 10);
    ctx.fill();
    ctx.fillStyle = "#ffd43b";
    ctx.font = "bold 22px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.banner.title, CANVAS.width / 2, 152);
    ctx.fillStyle = "#fff";
    ctx.font = "16px sans-serif";
    ctx.fillText(state.banner.sub, CANVAS.width / 2, 178);
  }
}

function drawMinimap(ctx, state) {
  const w = 190;
  const h = 112;
  const x0 = CANVAS.width - w - 14;
  const y0 = CANVAS.height - h - 14;
  ctx.fillStyle = "rgba(20,22,28,0.8)";
  roundRect(ctx, x0, y0, w, h, 8);
  ctx.fill();
  const sx = w / WORLD.width;
  const sy = h / WORLD.height;
  ctx.beginPath();
  TRACK.points.forEach((p, i) => {
    const x = x0 + p.x * sx;
    const y = y0 + p.y * sy;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.strokeStyle = "#e8e8e8";
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const car of state.cars) {
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.arc(x0 + car.x * sx, y0 + car.y * sy, car === state.cars[0] ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = "#fff";
  ctx.font = "bold 10px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("ROSA'S YARD LOOP", x0 + 6, y0 + 12);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = "rgba(15,17,22,0.72)";
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ff7a1a";
  ctx.font = "bold 64px sans-serif";
  ctx.fillText("SCRAPYARD ROCKET", CANVAS.width / 2, 240);
  ctx.fillStyle = "#fff";
  ctx.font = "italic 20px sans-serif";
  ctx.fillText("I built my race car from 18 pieces of scrap Rosa threw out.", CANVAS.width / 2, 292);
  ctx.fillText("Every 3 parts I bolt on make it faster — the sixth one makes a 214-hp rocket.", CANVAS.width / 2, 320);
  ctx.font = "bold 22px sans-serif";
  ctx.fillStyle = "#ffd43b";
  ctx.fillText("Press ENTER or click to race", CANVAS.width / 2, 400);
  ctx.fillStyle = "#fff";
  ctx.font = "18px sans-serif";
  ctx.fillText("Arrows / WASD to drive  •  3 laps  •  4 cars  •  18 scrap parts  •  6 upgrades", CANVAS.width / 2, 448);
  ctx.fillText("Grab scrap on the racing line, bolt it on at the PIT ARCH, outrun Bex, Marlo and Ida.", CANVAS.width / 2, 478);
}

function drawCountdown(ctx, state) {
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd43b";
  ctx.font = "bold 120px sans-serif";
  ctx.fillText(state.countdownText, CANVAS.width / 2, CANVAS.height / 2 - 40);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText("ROSA'S YARD LOOP  •  3 LAPS  •  12 CORNERS", CANVAS.width / 2, CANVAS.height / 2 + 30);
}

function drawFinish(ctx, state) {
  const player = state.cars[0];
  const pos = positionOf(player, state.cars);
  const totalSecs = Math.floor(player.finishTime + 0.05);
  const mins = Math.floor(totalSecs / 60);
  const secs = String(totalSecs % 60).padStart(2, "0");
  const taken = state.parts.filter((p) => p.taken).length;
  ctx.fillStyle = "rgba(15,17,22,0.78)";
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd43b";
  ctx.font = "bold 56px sans-serif";
  ctx.fillText(pos === 1 ? "YOU WIN THE YARD!" : `FINISHED ${pos}${pos === 2 ? "ND" : pos === 3 ? "RD" : "TH"}`, CANVAS.width / 2, 230);
  ctx.fillStyle = "#fff";
  ctx.font = "22px sans-serif";
  ctx.fillText(`Time ${mins}:${secs}  •  Scrap ${taken}/18  •  Upgrades ${player.upgrades.length}/6  •  Top speed ${topSpeedOf(player)} km/h`, CANVAS.width / 2, 300);
  ctx.fillText(player.upgrades.length === 6
    ? "Six bolt-ons. A wheelbarrow became a 214-horsepower rocket. Rosa wants rent."
    : "Rosa kept the rest of the scrap. Next race, bolt it all on.", CANVAS.width / 2, 336);
  ctx.font = "bold 20px sans-serif";
  ctx.fillStyle = "#ffd43b";
  ctx.fillText("Press R or click to race again", CANVAS.width / 2, 410);
}

export function draw(ctx, state) {
  ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
  drawGround(ctx);
  drawTrack(ctx);
  drawParts(ctx, state.parts);
  for (const p of state.particles) drawParticles(ctx, [p]);
  const ordered = [...state.cars].sort((a, b) => a.y - b.y);
  for (const car of ordered) drawCar(ctx, car);
  if (state.screen === "race" || state.screen === "countdown" || state.screen === "finish") {
    drawHud(ctx, state);
    drawMinimap(ctx, state);
  }
  if (state.screen === "title") drawTitle(ctx, state);
  if (state.screen === "countdown") drawCountdown(ctx, state);
  if (state.screen === "finish") drawFinish(ctx, state);
}

export const SCREEN_TITLE = "title";
export const SCREEN_COUNTDOWN = "countdown";
export const SCREEN_RACE = "race";
export const SCREEN_FINISH = "finish";
