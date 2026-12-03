// track.js — the loop itself: smooths Rosa's Yard Loop through its
// control points with a Catmull-Rom spline, samples it into a racing
// line, and answers "where on the track is this point?" for the cars,
// the parts and the minimap.

import { ROAD_HALF, TRACK_POINTS } from "./config.js";

const SAMPLES = 480; // points around the loop; more = smoother racing line

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (p2[0] - p0[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (3 * p1[0] - p0[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (p2[1] - p0[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (3 * p1[1] - p0[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// The sampled centreline: an array of {x, y, angle, curve} around the
// loop, starting on the start/finish straight. `angle` is the direction
// of travel; `curve` is how sharply the road turns here (radians per
// sample) — the AI and the autopilot brake for it.
function sampleLoop() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const steps = Math.ceil(SAMPLES / n);
    for (let s = 0; s < steps; s += 1) {
      raw.push(catmullRom(p0, p1, p2, p3, s / steps));
    }
  }
  // Re-space the samples evenly by arc length so "one sample" always
  // means the same distance, which keeps lap progress honest.
  const cum = [0];
  for (let i = 1; i <= raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[cum.length - 1];
  const out = [];
  let j = 0;
  for (let i = 0; i < SAMPLES; i += 1) {
    const target = (i / SAMPLES) * total;
    while (j < cum.length - 2 && cum[j + 1] < target) j += 1;
    const seg = cum[j + 1] - cum[j] || 1;
    const f = (target - cum[j]) / seg;
    const a = raw[j % raw.length];
    const b = raw[(j + 1) % raw.length];
    out.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, angle: 0, curve: 0 });
  }
  for (let i = 0; i < SAMPLES; i += 1) {
    const prev = out[(i - 1 + SAMPLES) % SAMPLES];
    const next = out[(i + 1) % SAMPLES];
    out[i].angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    let d = out[(i + 1) % SAMPLES].angle - out[i].angle;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    out[i].curve = d;
  }
  return { points: out, length: total };
}

export const TRACK = sampleLoop();
export const TRACK_LENGTH = TRACK.length;

// Nearest centreline sample to a point, with the signed distance off
// the road (negative = inside the loop). A coarse pass then a fine pass
// keeps it cheap: 480 samples, 4 cars, 60 times a second.
export function nearestSample(x, y, hint) {
  const pts = TRACK.points;
  const n = pts.length;
  let best = hint ?? 0;
  let bestD = Infinity;
  for (let i = 0; i < n; i += 16) {
    const dx = pts[i].x - x;
    const dy = pts[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let k = -16; k <= 16; k += 1) {
    const i = (best + k + n) % n;
    const dx = pts[i].x - x;
    const dy = pts[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = pts[best];
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  const side = (x - p.x) * nx + (y - p.y) * ny;
  return { index: best, dist: Math.sqrt(bestD), off: Math.abs(side) > ROAD_HALF, side };
}

// A point on the track at fraction `at` (0..1) around the loop, pushed
// `side` world units sideways from the centreline. Parts are placed
// this way; so is the starting grid.
export function pointAt(at, side) {
  const pts = TRACK.points;
  const i = Math.floor(((at % 1) + 1) % 1 * pts.length) % pts.length;
  const p = pts[i];
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  return { x: p.x + nx * side, y: p.y + ny * side, angle: p.angle };
}
