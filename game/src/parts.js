// parts.js — the scrap chain, the heart of Scrapyard Rocket:
//   scrap on the track -> 3 of one type -> pit arch -> bolt-on upgrade
//   -> +12 km/h, better handling, a new silhouette piece.
// The chain is the third mechanism family: V1 had hazard boosts, V2
// had a changing track; V3 has a progression you build while racing.

import {
  FINAL_HORSEPOWER, PARTS_PER_UPGRADE, PART_SPOTS, PART_TYPES, UPGRADES,
} from "./config.js";
import { pointAt, TRACK } from "./track.js";

const PICKUP_RADIUS = 26;
const PIT_ARCH_AT = 0.0; // the pit arch sits on the start/finish line

export function makeParts() {
  return PART_SPOTS.map((spot) => {
    const p = pointAt(spot.at, spot.side);
    return { type: spot.type, x: p.x, y: p.y, taken: false };
  });
}

export function partsOfType(parts, type) {
  return parts.filter((p) => p.type === type);
}

// Drive over a part to collect it. Returns the part taken, or null.
export function collectParts(car, parts) {
  for (const part of parts) {
    if (part.taken) continue;
    const dx = part.x - car.x;
    const dy = part.y - car.y;
    if (dx * dx + dy * dy < PICKUP_RADIUS * PICKUP_RADIUS) {
      part.taken = true;
      car.parts[part.type] = (car.parts[part.type] ?? 0) + 1;
      return part;
    }
  }
  return null;
}

// Has the car crossed the pit arch (the start/finish line) since the
// last step? Detected by lap progress crossing a whole multiple of the
// track length — robust where a sample-index jump is not (a car pushed
// across the line region can skip the sample window entirely).
export function crossedPitArch(prevProgress, car) {
  const total = TRACK.length;
  return Math.floor(car.progress / total) > Math.floor(prevProgress / total);
}

// At the pit arch, every complete set of 3 parts of one type bolts on
// at once (oldest complete set first). Returns the upgrades bolted on
// this pass, each with its banner text.
export function boltOnAtArch(car) {
  const bolted = [];
  for (const up of UPGRADES) {
    if (car.upgrades.includes(up.type)) continue;
    if ((car.parts[up.type] ?? 0) >= PARTS_PER_UPGRADE) {
      car.parts[up.type] -= PARTS_PER_UPGRADE;
      car.upgrades.push(up.type);
      car.topSpeedBonus += up.speed;
      car.accelBonus += car.def.accel * up.accel;
      car.gripBonus += up.grip;
      bolted.push(up);
    }
  }
  return bolted;
}

// Rival cars bolt on one upgrade per lap at the arch (they collect off
// screen, same as the player). Keeps the field close: a rival that
// started slower catches up a little each lap.
export function rivalBoltOn(car) {
  const next = UPGRADES.find((up) => !car.upgrades.includes(up.type));
  if (!next) return null;
  car.upgrades.push(next.type);
  car.topSpeedBonus += next.speed;
  car.accelBonus += car.def.accel * next.accel;
  car.gripBonus += next.grip;
  return next;
}

// Top speed in km/h, upgrades included — the number the HUD shows.
// The player's car starts at 142 and ends at 214 after all 6 bolt-ons.
export function topSpeedOf(car) {
  return car.def.topSpeed + car.topSpeedBonus;
}

export { PART_TYPES };
