// The orchard circuit: a closed Catmull-Rom spline sampled into a centerline.
// Everything (road ribbon, AI line, lap timing, minimap) reads these samples.
import { TRACK_HALF_WIDTH } from "./config.js";

// Hand-placed control points: a fast top straight, a hairpin in the orchard,
// an S-bend past the pond and a long sweep home to the start gantry.
const CONTROL = [
  [420, 1180], [420, 760], [560, 430], [940, 300], [1400, 300],
  [1780, 420], [1980, 720], [1860, 1030], [1520, 1120], [1330, 900],
  [1080, 820], [900, 1010], [760, 1260], [560, 1330],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export const SAMPLES = [];
{
  const per = 26;
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / per);
      SAMPLES.push({ x, y, tx: 0, ty: 0, nx: 0, ny: 0, dist: 0 });
    }
  }
  let total = 0;
  for (let i = 0; i < SAMPLES.length; i++) {
    const a = SAMPLES[i], b = SAMPLES[(i + 1) % SAMPLES.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
    a.dist = total;
  }
  for (let i = 0; i < SAMPLES.length; i++) {
    const prev = SAMPLES[(i - 1 + SAMPLES.length) % SAMPLES.length];
    const next = SAMPLES[(i + 1) % SAMPLES.length];
    const dx = next.x - prev.x, dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    SAMPLES[i].tx = dx / len; SAMPLES[i].ty = dy / len;
    SAMPLES[i].nx = -dy / len; SAMPLES[i].ny = dx / len;
  }
}
export const TRACK_LENGTH = SAMPLES[SAMPLES.length - 1].dist;
export const START_INDEX = 92; // middle of the top straight, heading east

// The dirt shortcut: cuts the inside of the orchard hairpin. It is slower
// dirt, but far shorter — worth it with a boost, risky without one.
export const SHORTCUT = [[1705, 880], [1560, 985], [1420, 1045]];

export function sampleAt(index) {
  const n = SAMPLES.length;
  return SAMPLES[((Math.round(index) % n) + n) % n];
}

export function pointAt(index, lane) {
  const s = sampleAt(index);
  return { x: s.x + s.nx * lane, y: s.y + s.ny * lane, angle: Math.atan2(s.ty, s.tx) };
}

// Nearest centerline sample near a hint index (karts move continuously,
// so a local window search is both fast and unambiguous at crossings).
export function nearestIndex(x, y, hint) {
  const n = SAMPLES.length;
  let best = hint, bestD = Infinity;
  for (let k = -42; k <= 42; k++) {
    const i = (((hint + k) % n) + n) % n;
    const dx = SAMPLES[i].x - x, dy = SAMPLES[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function distanceToRoad(x, y, hint) {
  const i = nearestIndex(x, y, hint);
  const s = SAMPLES[i];
  return { index: i, dist: Math.hypot(s.x - x, s.y - y) };
}

function distToSegment(x, y, a, b) {
  const vx = b[0] - a[0], vy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(x - (a[0] + vx * t), y - (a[1] + vy * t));
}

// Surface under a kart: "road", "dirt" (the shortcut) or "grass".
export function surfaceAt(x, y, hint) {
  const road = distanceToRoad(x, y, hint);
  if (road.dist <= TRACK_HALF_WIDTH) return { kind: "road", index: road.index };
  for (let i = 0; i < SHORTCUT.length - 1; i++) {
    if (distToSegment(x, y, SHORTCUT[i], SHORTCUT[i + 1]) <= 62) {
      return { kind: "dirt", index: road.index };
    }
  }
  return { kind: "grass", index: road.index };
}

// Item crate rows and boost pads, placed by centerline index + lane.
export const CRATE_ROWS = [128, 214, 292, 20];
export const BOOST_PADS = [
  { index: 158, lane: -46 }, { index: 158, lane: 46 },
  { index: 248, lane: 0 }, { index: 330, lane: -46 }, { index: 330, lane: 46 },
  { index: 44, lane: 0 },
];
export const WORLD = { w: 2400, h: 1650 };
