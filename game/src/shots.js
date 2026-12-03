// shots.js — the 4 screenshot scenes behind ?shot=race|start|pit|finish.
// Each one plays the real rules forward from a fresh world for a fixed
// time, steered by a part-hungry autopilot, so the frame is what a real
// race looks like and the same seed always gives the same frame. No
// hand-placed cars, no fake state: every screenshot is the game itself.

import { STEP } from "./config.js";
import { aiDrive } from "./physics.js";

const SAMPLE = STEP;

// Steer the player toward the racing line, but swing for any scrap
// part within reach — the same trade-off a human makes at a corner.
function autopilot(car, world) {
  const base = aiDrive(car, world.cars, world.raceTime);
  let part = null;
  let partD = Infinity;
  for (const p of world.parts) {
    if (p.taken) continue;
    const dx = p.x - car.x;
    const dy = p.y - car.y;
    const d = dx * dx + dy * dy;
    if (d < partD) { partD = d; part = p; }
  }
  if (part && partD < 220 * 220) {
    const want = Math.atan2(part.y - car.y, part.x - car.x);
    let diff = want - car.angle;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    return { throttle: 1, brake: 0, steer: Math.max(-1, Math.min(1, diff * 2.2)) };
  }
  return base;
}

// Run the world forward `seconds` with the autopilot driving the
// player and the AI driving the rivals. Returns true if the player
// bolted on an upgrade during the run.
function simulate(world, stepWorld, seconds) {
  let bolted = false;
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const before = world.cars[0].upgrades.length;
    stepWorld(world, autopilot(world.cars[0], world), SAMPLE);
    if (world.cars[0].upgrades.length > before) bolted = true;
    if (world.screen === "finish") break;
  }
  return bolted;
}

// Set `world` to the named scene and return the screen to draw.
export function stageShot(name, world, stepWorld, startRace) {
  if (name === "start") {
    startRace(world);
    world.screen = "countdown";
    world.countdownText = "GO!";
    return world;
  }
  if (name === "pit") {
    startRace(world);
    world.screen = "race";
    // Race until the player bolts on at the pit arch, in 1-second
    // slices, and stop right there: the banner stays up 3.5 s, so the
    // frame catches the bolt-on. Up to 3 laps.
    for (let s = 0; s < 450; s += 1) {
      const before = world.cars[0].upgrades.length;
      simulate(world, stepWorld, 1);
      if (world.cars[0].upgrades.length > before) {
        simulate(world, stepWorld, 0.5);
        break;
      }
      if (world.screen === "finish") break;
    }
    world.screen = "race";
    return world;
  }
  if (name === "finish") {
    startRace(world);
    world.screen = "race";
    simulate(world, stepWorld, 600);
    world.screen = "finish";
    return world;
  }
  // Default: "race" — 45 seconds in, lap 1, parts still on the road,
  // the field still close.
  startRace(world);
  world.screen = "race";
  simulate(world, stepWorld, 45);
  world.screen = "race";
  return world;
}
