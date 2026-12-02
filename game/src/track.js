// Ember Circuit — the track itself: a closed Catmull-Rom spline through the
// control points, sampled into a dense polyline, plus the queries the game
// needs: how far a point is from the centreline, and where the finish line
// and the lap checkpoints sit along it.

import { CONTROL_POINTS, TRACK_WIDTH } from './config.js';

const SAMPLES_PER_SEGMENT = 48;

// Catmull-Rom interpolation between p1 and p2, with p0 and p3 as neighbours.
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildCentreline() {
  const pts = [];
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      pts.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  // Cumulative distance along the loop, for lap progress and checkpoints.
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return { pts, cum, length: cum[pts.length] };
}

export const CENTRELINE = buildCentreline();
export const TRACK_LENGTH = CENTRELINE.length;

// Nearest centreline sample to (x, y): index, distance, and distance along
// the track (progress). Linear scan is fine: ~576 samples, called a few
// times per frame per car.
export function nearestOnTrack(x, y) {
  const { pts, cum } = CENTRELINE;
  let best = 0, bestD = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const dx = pts[i][0] - x, dy = pts[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, distance: Math.sqrt(bestD), progress: cum[best] };
}

export function isOnTrack(x, y) {
  return nearestOnTrack(x, y).distance <= TRACK_WIDTH;
}

// Point and tangent at a given distance along the track (wraps around).
export function pointAt(distance) {
  const { pts, cum } = CENTRELINE;
  let d = ((distance % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  let i = 0;
  while (i < pts.length - 1 && cum[i + 1] < d) i++;
  const segLen = cum[i + 1] - cum[i] || 1;
  const t = (d - cum[i]) / segLen;
  const a = pts[i], b = pts[(i + 1) % pts.length];
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, angle };
}

// Start/finish line sits at progress 0 (the first control point's segment),
// on the long start straight. Checkpoints at 25/50/75% stop a driver
// cutting the loop and claiming a lap they never drove.
export const CHECKPOINTS = [0.25, 0.5, 0.75].map((f) => f * TRACK_LENGTH);
export const START = pointAt(0);
