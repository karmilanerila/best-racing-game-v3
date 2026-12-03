// config.js — every number that defines Scrapyard Rocket: the world, the
// track, the four cars, the 18 scrap parts and the 6 bolt-on upgrades.
// No logic here, only data, so tuning the race means editing this file.

export const WORLD = { width: 1500, height: 900 };
export const CANVAS = { width: 1280, height: 800 };
export const ROAD_HALF = 58; // half the road width, in world units
export const LAPS = 3;
export const STEP = 1 / 60; // fixed physics step, seconds

// Rosa's Yard Loop — 16 control points, smoothed by Catmull-Rom in
// track.js. The loop has 12 named corners; the start/finish straight
// runs along the bottom (y ~ 800) and the pit arch sits on it.
export const TRACK_POINTS = [
  [150, 700], [300, 782], [700, 800], [1100, 800], [1330, 758],
  [1400, 600], [1380, 420], [1280, 260], [1080, 180], [880, 200],
  [760, 300], [700, 180], [500, 150], [280, 180], [160, 300], [140, 500],
];

export const CORNER_NAMES = [
  "Rosa's Hairpin", "Scrap Chicane", "Turbo Bend", "Piston Corner",
  "Battery kink", "Gearbox Turn", "Wrench Hairpin", "Axle Bend",
  "Radiator Curve", "Muffler Esses", "Junkyard Sweeper", "Pit Entry",
];

// The four cars. The player starts 4th on the grid and has to race
// through the field. Top speeds are km/h; rivals bolt on one upgrade
// per lap at the pit arch, so the field stays close all race.
export const CARS = [
  {
    id: "you", name: "YOU", color: "#ff7a1a", dark: "#b34d00",
    topSpeed: 142, accel: 96, grip: 1.0, skill: 1.0, shape: "rocket",
  },
  {
    id: "bex", name: "BEX", color: "#2f7bff", dark: "#174a9e",
    topSpeed: 138, accel: 92, grip: 0.98, skill: 0.97, shape: "sedan",
  },
  {
    id: "marlo", name: "MARLO", color: "#37b24d", dark: "#1e6b2e",
    topSpeed: 134, accel: 88, grip: 0.96, skill: 0.94, shape: "pickup",
  },
  {
    id: "ida", name: "IDA", color: "#b04dff", dark: "#6d1fa8",
    topSpeed: 130, accel: 84, grip: 0.94, skill: 0.91, shape: "coupe",
  },
];

// The 18 scrap parts: 6 types, 3 of each. A part is picked up by driving
// over it. `at` is the track sample (0..1 around the loop) it sits near,
// `side` is the lateral offset from the centreline in world units:
// positive = outside of the corner, negative = inside. The 6 parts with
// |side| > ROAD_HALF sit just off the road — a risk/reward grab that
// costs speed to reach.
export const PART_TYPES = {
  turbo: { label: "TURBO", color: "#ffd43b", letter: "T" },
  tire: { label: "TIRE", color: "#adb5bd", letter: "W" },
  spoiler: { label: "SPOILER", color: "#ff6b6b", letter: "S" },
  battery: { label: "BATTERY", color: "#4dabf7", letter: "B" },
  piston: { label: "PISTON", color: "#da77f2", letter: "P" },
  gear: { label: "GEAR", color: "#63e6be", letter: "G" },
};

export const PART_SPOTS = [
  { type: "turbo", at: 0.06, side: -28 },
  { type: "tire", at: 0.11, side: 30 },
  { type: "gear", at: 0.16, side: -70 },
  { type: "piston", at: 0.22, side: -28 },
  { type: "battery", at: 0.28, side: 32 },
  { type: "spoiler", at: 0.33, side: -28 },
  { type: "turbo", at: 0.38, side: 72 },
  { type: "gear", at: 0.43, side: -30 },
  { type: "tire", at: 0.48, side: 28 },
  { type: "piston", at: 0.53, side: -72 },
  { type: "battery", at: 0.58, side: -28 },
  { type: "spoiler", at: 0.63, side: 30 },
  { type: "turbo", at: 0.68, side: -28 },
  { type: "gear", at: 0.73, side: 30 },
  { type: "tire", at: 0.78, side: -70 },
  { type: "piston", at: 0.83, side: 28 },
  { type: "battery", at: 0.88, side: -28 },
  { type: "spoiler", at: 0.94, side: 32 },
];

// The 6 bolt-on upgrades. Driving through the pit arch with 3 parts of
// one type bolts that type on: the 3 parts are consumed, the car gains
// the upgrade's speed and handling, and its silhouette changes on
// screen. Every upgrade adds +12 km/h top speed: 142 + 6 x 12 = 214.
export const UPGRADES = [
  {
    type: "turbo", name: "TURBOCHARGER", speed: 12, accel: 0.08, grip: 0,
    blurb: "bolted on a turbo — the wheelbarrow whistles now",
  },
  {
    type: "tire", name: "RACING TIRES", speed: 12, accel: 0, grip: 0.15,
    blurb: "fresh rubber — corners stop sliding",
  },
  {
    type: "spoiler", name: "REAR SPOILER", speed: 12, accel: 0, grip: 0.10,
    blurb: "a wing from a fridge door — downforce is downforce",
  },
  {
    type: "battery", name: "BIG BATTERY", speed: 12, accel: 0.12, grip: 0,
    blurb: "a battery the size of a lunchbox — launches like a rocket",
  },
  {
    type: "piston", name: "FORGED PISTONS", speed: 12, accel: 0.05, grip: 0,
    blurb: "pistons that used to be a tractor — 214 horses live here now",
  },
  {
    type: "gear", name: "AERO KIT", speed: 12, accel: 0, grip: 0.05,
    blurb: "side skirts from a washing machine — the air gives up",
  },
];

export const FINAL_HORSEPOWER = 214;
export const PARTS_PER_UPGRADE = 3;
