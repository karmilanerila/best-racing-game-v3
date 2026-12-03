// physics.js — how cars move: arcade acceleration, steering that bites
// harder the slower you go, grip that falls off the road, and the AI
// rivals that chase the racing line. One step is STEP seconds; the
// whole race is deterministic from its seed.

import { LAPS, STEP } from "./config.js";
import { nearestSample, TRACK } from "./track.js";

const KMH = 3.6; // world units per second -> km/h (1 unit = 1 m, scaled)
const CAR_RADIUS = 16;

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

// A fresh car on the grid: `gridSlot` 0 is the front row.
export function makeCar(def, gridSlot) {
  const start = TRACK.points[0];
  const behind = 46 * (gridSlot + 1);
  const lane = gridSlot % 2 === 0 ? -24 : 24;
  const nx = Math.cos(start.angle + Math.PI / 2);
  const ny = Math.sin(start.angle + Math.PI / 2);
  return {
    def, name: def.name, x: start.x - Math.cos(start.angle) * behind + nx * lane,
    y: start.y - Math.sin(start.angle) * behind + ny * lane,
    angle: start.angle, speed: 0, lap: 1, progress: -behind,
    sample: 0, offRoad: false, finished: false, finishTime: 0,
    upgrades: [], parts: {}, topSpeedBonus: 0, accelBonus: 0, gripBonus: 0,
  };
}

// Current top speed in km/h, upgrades included.
export function topSpeedKmh(car) {
  return car.def.topSpeed + car.topSpeedBonus;
}

// One physics step for one car. `drive` is {throttle, brake, steer}
// (-1..1 each). Returns nothing; mutates the car.
export function stepCar(car, drive, raceTime) {
  const top = topSpeedKmh(car) / KMH; // world units per second
  const grip = car.def.grip + car.gripBonus;
  const accel = (car.def.accel + car.accelBonus) * (car.offRoad ? 0.45 : 1);
  if (drive.throttle > 0) car.speed += accel * drive.throttle * STEP;
  if (drive.brake > 0) car.speed -= accel * 1.6 * drive.brake * STEP;
  car.speed -= car.speed * 0.12 * STEP; // drag
  if (car.speed < 0) car.speed = Math.max(car.speed, -top * 0.25);
  const cap = car.offRoad ? top * 0.55 : top;
  if (car.speed > cap) car.speed = cap;
  const steerAuthority = 2.6 * grip * Math.min(1, Math.abs(car.speed) / 40 + 0.25);
  car.angle += drive.steer * steerAuthority * STEP * Math.sign(car.speed || 1);
  car.x += Math.cos(car.angle) * car.speed * STEP;
  car.y += Math.sin(car.angle) * car.speed * STEP;

  const near = nearestSample(car.x, car.y, car.sample);
  car.sample = near.index;
  car.offRoad = near.off;
  // Lap progress: the sample index, unwrapped, in world units along the
  // loop. Crossing the start/finish line bumps the lap.
  const total = TRACK.points.length;
  let delta = near.index - (car.lastIndex ?? near.index);
  if (delta > total / 2) delta -= total;
  if (delta < -total / 2) delta += total;
  car.progress += (delta / total) * TRACK.length;
  car.lastIndex = near.index;
  const lap = Math.max(1, Math.floor(car.progress / TRACK.length) + 1);
  if (lap !== car.lap) {
    car.lap = lap;
    if (lap > LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = raceTime;
    }
  }
}

// The AI: chase a point a little ahead on the racing line, brake for
// sharp corners, and ease off when the player is far behind (so the
// field stays close for the whole race — a race that is decided on
// lap 1 is no race at all).
export function aiDrive(car, cars, raceTime) {
  const pts = TRACK.points;
  const n = pts.length;
  const look = 14;
  const target = pts[(car.sample + look) % n];
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const want = Math.atan2(dy, dx);
  const diff = wrapAngle(want - car.angle);
  let steer = Math.max(-1, Math.min(1, diff * 2.2));
  // Brake for the corner ahead: the sharper the curve, the slower.
  let corner = 0;
  for (let i = 0; i < 10; i += 1) corner += Math.abs(pts[(car.sample + i) % n].curve);
  const cornerSpeed = Math.max(0.35, 1 - corner * 2.4);
  const top = topSpeedKmh(car) / KMH;
  let throttle = car.speed < top * cornerSpeed * car.def.skill ? 1 : 0.25;
  let brake = car.speed > top * cornerSpeed + 12 ? 1 : 0;
  // Rubber band: rivals ahead of the player ease off, rivals behind
  // push a little harder. The gap is measured in lap progress.
  const player = cars[0];
  if (car !== player && !car.finished) {
    const gap = car.progress - player.progress;
    if (gap > 260) throttle *= 0.55;
    else if (gap < -260) throttle = 1;
  }
  return { throttle, brake, steer };
}

// Push overlapping cars apart (circles) so nobody drives through a rival.
export function separateCars(cars) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = CAR_RADIUS * 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const tmp = a.speed;
        a.speed = a.speed * 0.92 + b.speed * 0.08;
        b.speed = b.speed * 0.92 + tmp * 0.08;
      }
    }
  }
}

// Race position of a car (1..4) by lap progress.
export function positionOf(car, cars) {
  let pos = 1;
  for (const other of cars) {
    if (other !== car && other.progress > car.progress) pos += 1;
  }
  return pos;
}

export { KMH };
