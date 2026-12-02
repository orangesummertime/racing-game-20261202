// Ember Circuit — everything the eye sees: the dusk track, the cars, the
// skid marks and drift smoke, and the HUD (lap, speed, position, minimap).
// The camera follows the player; the world is drawn in world coordinates,
// the HUD in screen coordinates on top.

import { CENTRELINE, START, pointAt } from './track.js';
import { RACE_LAPS, TRACK_WIDTH, WORLD } from './config.js';

const GRASS_A = '#3d5a2e'; // dusk meadow green
const GRASS_B = '#345028';
const ASPHALT = '#3a3a42';
const ASPHALT_EDGE = '#e8e4d8';
const KERB_RED = '#c0392b';
const KERB_WHITE = '#f2ede0';

// Pre-render the static world once (grass, track, kerbs, start line) to an
// offscreen canvas; each frame just blits the visible part of it.
let worldCanvas = null;
export function buildWorldCanvas() {
  worldCanvas = document.createElement('canvas');
  worldCanvas.width = WORLD.w;
  worldCanvas.height = WORLD.h;
  const g = worldCanvas.getContext('2d');
  // Grass: two-tone dusk meadow with soft blotches.
  g.fillStyle = GRASS_A;
  g.fillRect(0, 0, WORLD.w, WORLD.h);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    g.fillStyle = rnd() > 0.5 ? GRASS_B : '#476636';
    g.globalAlpha = 0.25;
    g.beginPath();
    g.ellipse(rnd() * WORLD.w, rnd() * WORLD.h, 40 + rnd() * 120, 30 + rnd() * 70, rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // A few dusk trees outside the track, for the skyline feel.
  for (let i = 0; i < 60; i++) {
    const x = rnd() * WORLD.w, y = rnd() * WORLD.h;
    g.fillStyle = '#24401f';
    g.beginPath(); g.arc(x, y, 16 + rnd() * 14, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2e5230';
    g.beginPath(); g.arc(x - 6, y - 6, 12 + rnd() * 10, 0, Math.PI * 2); g.fill();
  }
  // Track: wide asphalt stroke along the centreline, then edge lines.
  const pts = CENTRELINE.pts;
  const stroke = (width, colour) => {
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.stroke();
  };
  stroke(TRACK_WIDTH * 2 + 26, '#2c2c33'); // outer kerb bed
  stroke(TRACK_WIDTH * 2, ASPHALT);
  // Red/white kerbs on the tight corners: dashes along the outer edge.
  g.save();
  g.strokeStyle = KERB_RED;
  g.lineWidth = 12;
  g.setLineDash([26, 26]);
  g.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]);
  }
  g.closePath();
  g.stroke();
  g.restore();
  // Edge lines.
  stroke(TRACK_WIDTH * 2 - 14, ASPHALT);
  g.strokeStyle = ASPHALT_EDGE;
  g.lineWidth = 4;
  g.setLineDash([34, 26]);
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.stroke();
  g.setLineDash([]);
  // Start/finish: a checkered band across the track at progress 0.
  drawStartLine(g);
  // Dusk sun glow in the top-left sky corner of the world.
  const glow = g.createRadialGradient(240, 200, 20, 240, 200, 520);
  glow.addColorStop(0, 'rgba(255, 170, 90, 0.35)');
  glow.addColorStop(1, 'rgba(255, 170, 90, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 900, 700);
  return worldCanvas;
}

function drawStartLine(g) {
  const p = START;
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  const cell = 16, rows = 2, cols = Math.ceil((TRACK_WIDTH * 2) / cell);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const along = (r - 1) * cell;
      const across = -TRACK_WIDTH + c * cell;
      g.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f5f5';
      g.save();
      g.translate(p.x + Math.cos(p.angle) * along + nx * across, p.y + Math.sin(p.angle) * along + ny * across);
      g.rotate(p.angle);
      g.fillRect(0, 0, cell, cell);
      g.restore();
    }
  }
}

// A top-down car: body, cabin, nose stripe and wheels, in its own colour,
// so each car reads by silhouette as well as by colour.
export function drawCar(g, car) {
  g.save();
  g.translate(car.x, car.y);
  g.rotate(car.angle);
  // Shadow.
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.ellipse(2, 4, 26, 15, 0, 0, Math.PI * 2); g.fill();
  // Wheels.
  g.fillStyle = '#141414';
  const wl = 12, ww = 6;
  for (const [wx, wy] of [[-14, -13], [14, -13], [-14, 13], [14, 13]]) {
    g.fillRect(wx - wl / 2, wy - ww / 2, wl, ww);
  }
  // Body.
  g.fillStyle = car.colour;
  g.beginPath();
  g.moveTo(24, 0);
  g.lineTo(16, -11);
  g.lineTo(-18, -11);
  g.lineTo(-23, -6);
  g.lineTo(-23, 6);
  g.lineTo(-18, 11);
  g.lineTo(16, 11);
  g.closePath();
  g.fill();
  // Cabin + nose stripe.
  g.fillStyle = 'rgba(20, 24, 34, 0.9)';
  g.beginPath(); g.ellipse(2, 0, 10, 7.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillRect(14, -2, 6, 4);
  // Headlight glow at dusk.
  g.fillStyle = 'rgba(255, 240, 180, 0.5)';
  g.beginPath(); g.ellipse(28, 0, 8, 6, 0, 0, Math.PI * 2); g.fill();
  g.restore();
}

// Skid marks and drift smoke live in the game state; this draws them.
export function drawSkids(g, skids) {
  g.save();
  g.strokeStyle = 'rgba(15, 15, 18, 0.55)';
  g.lineCap = 'round';
  for (const s of skids) {
    g.lineWidth = s.w;
    g.globalAlpha = Math.max(0, s.life);
    g.beginPath();
    g.moveTo(s.x1, s.y1);
    g.lineTo(s.x2, s.y2);
    g.stroke();
  }
  g.restore();
}

export function drawSmoke(g, puffs) {
  g.save();
  for (const p of puffs) {
    g.globalAlpha = Math.max(0, p.life * 0.4);
    g.fillStyle = '#cfd4d8';
    g.beginPath();
    g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function formatSpeed(speedUnits) {
  // World units map to km/h at ~0.36 so a flat-out straight reads ~200.
  return Math.max(0, Math.round(Math.abs(speedUnits) * 0.36));
}
