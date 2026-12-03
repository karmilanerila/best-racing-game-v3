// main.js — boots Scrapyard Rocket: the world, the fixed-step loop,
// the screens (title -> countdown -> race -> finish) and the ?shot=
// scenes the screenshots are taken from. One step is STEP seconds;
// the race is deterministic from its seed, so a screenshot staged
// today is the same frame tomorrow.

import { CANVAS, CARS, LAPS, STEP } from "./config.js";
import { aiDrive, makeCar, positionOf, separateCars, stepCar } from "./physics.js";
import { boltOnAtArch, collectParts, crossedPitArch, makeParts, rivalBoltOn, topSpeedOf } from "./parts.js";
import { draw } from "./render.js";
import { confirmPressed, driveFromKeys, endFrame, makeInput } from "./input.js";
import { playBeep, playBoltOn, playFinish, playPickup, setEngine, unlockSound } from "./sound.js";
import { stageShot } from "./shots.js";

const COUNTDOWN_SECONDS = 3;

export function createWorld() {
  return {
    cars: CARS.map((def, i) => makeCar(def, i)),
    parts: makeParts(),
    particles: [],
    raceTime: 0,
    screen: "title",
    countdown: 0,
    countdownText: "3",
    banner: null,
    bannerTime: 0,
    lastBeep: "",
  };
}

function addDust(world, car) {
  if (world.particles.length > 120) return;
  world.particles.push({
    x: car.x - Math.cos(car.angle) * 18,
    y: car.y - Math.sin(car.angle) * 18,
    life: 0.7, max: 0.7, size: 5 + Math.random() * 5, color: "#a68d5b",
  });
}

// One fixed step of the race. `playerDrive` is {throttle, brake,
// steer}. Advances every car, collects scrap, bolts upgrades on at
// the pit arch, and flips to the finish screen when the player ends.
export function stepWorld(world, playerDrive, dt) {
  const player = world.cars[0];
  const prevProgress = world.cars.map((c) => c.progress);
  stepCar(player, playerDrive, world.raceTime);
  for (let i = 1; i < world.cars.length; i += 1) {
    stepCar(world.cars[i], aiDrive(world.cars[i], world.cars, world.raceTime), world.raceTime);
  }
  separateCars(world.cars);
  world.raceTime += dt;

  // Scrap: only the player collects; rivals bolt on one upgrade per
  // lap at the arch instead, which keeps the field close.
  const taken = collectParts(player, world.parts);
  if (taken) playPickup();
  for (let i = 0; i < world.cars.length; i += 1) {
    const car = world.cars[i];
    if (!crossedPitArch(prevProgress[i], car)) continue;
    if (i === 0) {
      const bolted = boltOnAtArch(car);
      if (bolted.length > 0) {
        const up = bolted[0];
        world.banner = {
          title: `${up.name} BOLTED ON!`,
          sub: `${up.blurb} — top speed now ${topSpeedOf(car)} km/h`,
        };
        world.bannerTime = 3.5;
        playBoltOn();
      }
    } else if (car.lap > 1 && car.lap <= LAPS) {
      // Rivals bolt on one upgrade per completed lap, starting after
      // lap 1 — not at the start, when they first cross the line from
      // the grid.
      rivalBoltOn(car);
    }
  }
  if (player.offRoad && Math.abs(player.speed) > 5) addDust(world, player);
  for (const p of world.particles) p.life -= dt;
  world.particles = world.particles.filter((p) => p.life > 0);
  if (world.bannerTime > 0) world.bannerTime -= dt;
  if (player.finished && world.screen === "race") {
    world.screen = "finish";
    playFinish();
  }
  setEngine(Math.abs(player.speed) * 3.6);
}

// From the title screen into the countdown: cars back on the grid,
// scrap back on the track, clock at zero.
export function startRace(world) {
  const fresh = createWorld();
  world.cars = fresh.cars;
  world.parts = fresh.parts;
  world.particles = [];
  world.raceTime = 0;
  world.banner = null;
  world.bannerTime = 0;
  world.screen = "countdown";
  world.countdown = COUNTDOWN_SECONDS;
  world.countdownText = "3";
  world.lastBeep = "";
}

function boot() {
  const canvas = document.getElementById("game");
  canvas.width = CANVAS.width;
  canvas.height = CANVAS.height;
  const ctx = canvas.getContext("2d");
  const input = makeInput(canvas);
  const world = createWorld();
  const params = new URLSearchParams(window.location.search);
  const shot = params.get("shot");

  if (shot) {
    // Screenshot mode: stage the scene from the real simulation and
    // draw exactly one frame, then stop. No loop, no input.
    stageShot(shot, world, stepWorld, startRace);
    draw(ctx, world);
    document.title = `Scrapyard Rocket — ${shot}`;
    return;
  }

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (world.screen === "title" && confirmPressed(input)) {
      unlockSound();
      startRace(world);
    } else if (world.screen === "finish" && (input.keys.has("KeyR") || confirmPressed(input))) {
      unlockSound();
      startRace(world);
    } else if (world.screen === "countdown") {
      world.countdown -= dt;
      const n = Math.ceil(world.countdown);
      const text = world.countdown <= 0 ? "GO!" : String(Math.max(1, n));
      if (text !== world.countdownText) {
        world.countdownText = text;
        playBeep(text === "GO!");
      }
      if (world.countdown <= -0.4) world.screen = "race";
    } else if (world.screen === "race") {
      acc += dt;
      while (acc >= STEP) {
        stepWorld(world, driveFromKeys(input), STEP);
        acc -= STEP;
      }
    }
    draw(ctx, world);
    endFrame(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
