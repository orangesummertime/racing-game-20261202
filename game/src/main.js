// Ember Circuit — the game loop and race state: title, countdown, racing,
// results. Owns the camera, the HUD, the minimap and the race clock, and
// hands the drawing of the world and the cars to render.js.

import { RACE_LAPS, PLAYER_COLOUR, WORLD } from './config.js';
import { CENTRELINE, START, TRACK_LENGTH, pointAt } from './track.js';
import { makeCar, stepCar, updateLap } from './car.js';
import { makeRivals, stepRival } from './rivals.js';
import { createInput, driveInput } from './input.js';
import { createAudio } from './audio.js';
import { buildWorldCanvas, drawCar, drawSkids, drawSmoke, formatTime, formatSpeed } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();
const world = buildWorldCanvas();

const params = new URLSearchParams(location.search);
const shotName = params.get('shot'); // cover | race | finish | title

let W = 1280, H = 800;
function resize() {
  W = canvas.clientWidth || window.innerWidth;
  H = canvas.clientHeight || window.innerHeight;
  canvas.width = W;
  canvas.height = H;
}
window.addEventListener('resize', resize);
resize();

const race = {
  phase: 'title', // title | countdown | racing | finished
  countdown: 3.2,
  lastCount: 4,
  clock: 0,
  raceStart: 0,
  skids: [],
  puffs: [],
  message: '',
  messageUntil: 0,
};

let player, rivals;
function resetRace() {
  const grid = [0, -60, -120, -180]; // player on pole, rivals behind
  const lane = [-34, 34, -34, 34];
  const p = pointAt(grid[0]);
  player = makeCar(p.x + Math.cos(p.angle + Math.PI / 2) * lane[0], p.y + Math.sin(p.angle + Math.PI / 2) * lane[0], p.angle, PLAYER_COLOUR, 'You');
  rivals = makeRivals();
  for (const r of rivals) {
    const rp = pointAt(grid[rivals.indexOf(r) + 1]);
    r.x = rp.x + Math.cos(rp.angle + Math.PI / 2) * lane[rivals.indexOf(r) + 1];
    r.y = rp.y + Math.sin(rp.angle + Math.PI / 2) * lane[rivals.indexOf(r) + 1];
    r.angle = rp.angle;
  }
  for (const c of [player, ...rivals]) {
    c.lap = 1; c.lapTimes = []; c.bestLap = null; c.finished = false;
    c.nextCheckpoint = 0; c._prevProgress = 0; c.raceStart = 0; c.lapStart = 0;
  }
  race.skids = [];
  race.puffs = [];
  race.phase = 'countdown';
  race.countdown = 3.2;
  race.lastCount = 4;
  race.clock = 0;
  race.message = '';
}
resetRace();
race.phase = 'title'; // the opening screen; Enter starts the countdown

// Position among the four cars, by lap then progress along the track.
function positionOf(car) {
  const all = [player, ...rivals];
  const rank = [...all].sort((a, b) => {
    const la = a.finished ? 99 : a.lap, lb = b.finished ? 99 : b.lap;
    if (la !== lb) return lb - la;
    return b.progress - a.progress;
  });
  return rank.indexOf(car) + 1;
}

function kmh() { return formatSpeed(player.speed); }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  audio.ensure();
  step(now, dt);
  draw(now);
  requestAnimationFrame(frame);
}

function step(now, dt) {
  // Staged screenshot scenes hold still: no physics, no clock advance,
  // so the composed frame is exactly what the screenshot captures.
  if (race.frozen) return;
  if (input.restart) { input.restart = false; resetRace(); return; }
  if (race.phase === 'title') {
    if (input.start || input.up) { audio.ensure(); resetRace(); input.start = false; }
    return;
  }
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const n = Math.ceil(race.countdown);
    if (n !== race.lastCount && n > 0) { race.lastCount = n; audio.countBeep(); }
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.raceStart = now / 1000;
      // Lap times are measured on the race clock (0 at the green light),
      // not on performance.now(): lapStart/totalTime use race-clock seconds.
      for (const c of [player, ...rivals]) { c.raceStart = 0; c.lapStart = 0; }
      audio.goBeep();
    }
    return;
  }
  if (race.phase === 'finished') {
    if (input.start || input.restart) { input.start = false; resetRace(); }
    return;
  }
  // Racing.
  race.clock = now / 1000 - race.raceStart;
  const d = driveInput(input);
  const prevX = player.x, prevY = player.y;
  stepCar(player, d.steer, d.throttle, d.brake, dt);
  if (player.drift > 0.55 && Math.abs(player.speed) > 240) {
    race.skids.push({ x1: prevX, y1: prevY, x2: player.x, y2: player.y, w: 5, life: 1 });
    if (Math.random() < 0.5) {
      race.puffs.push({ x: player.x - Math.cos(player.angle) * 20, y: player.y - Math.sin(player.angle) * 20, r: 6 + Math.random() * 8, life: 1 });
    }
  }
  for (const s of race.skids) s.life -= dt * 0.06;
  race.skids = race.skids.filter((s) => s.life > 0).slice(-400);
  for (const p of race.puffs) { p.life -= dt * 1.4; p.r += dt * 14; }
  race.puffs = race.puffs.filter((p) => p.life > 0);

  const res = updateLap(player, race.clock);
  if (res === 'lap') { race.message = `LAP ${player.lap} / ${RACE_LAPS}`; race.messageUntil = race.clock + 2; audio.lapBeep(); }
  if (res === 'finished') {
    race.phase = 'finished';
    race.message = '';
    audio.finishFanfare();
  }
  for (const r of rivals) stepRival(r, race.clock, dt, race.clock);
  audio.update(kmh(), player.drift, true);
  statusEl.textContent = `Lap ${Math.min(player.lap, RACE_LAPS)} of ${RACE_LAPS}, ${kmh()} kilometres per hour, position ${positionOf(player)} of 4.`;
}

function draw(now) {
  ctx.clearRect(0, 0, W, H);
  // Camera: follow the player, clamped to the world.
  const scale = Math.max(0.55, Math.min(1.15, Math.min(W / 1100, H / 800)));
  const camX = Math.max(W / 2 / scale, Math.min(WORLD.w - W / 2 / scale, player.x));
  const camY = Math.max(H / 2 / scale, Math.min(WORLD.h - H / 2 / scale, player.y));
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(scale, scale);
  ctx.translate(-camX, -camY);
  ctx.drawImage(world, 0, 0);
  drawSkids(ctx, race.skids);
  drawSmoke(ctx, race.puffs);
  for (const r of rivals) drawCar(ctx, r);
  drawCar(ctx, player);
  // Speed lines at high speed: short streaks past the camera.
  if (Math.abs(player.speed) > 420 && race.phase === 'racing') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const r0 = 260 + Math.random() * 260;
      const x = player.x + Math.cos(a) * r0, y = player.y + Math.sin(a) * r0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(player.angle) * 34, y + Math.sin(player.angle) * 34);
      ctx.stroke();
    }
  }
  ctx.restore();
  drawHud(now);
}

function drawHud(now) {
  const pad = 16;
  // Top-left: lap + position.
  ctx.fillStyle = 'rgba(12, 12, 18, 0.72)';
  roundRect(pad, pad, 250, 92, 10); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(player.lap, RACE_LAPS)}/${RACE_LAPS}`, pad + 14, pad + 38);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText(`${positionOf(player)}${['st', 'nd', 'rd', 'th'][positionOf(player) - 1]}  ·  ${race.clock.toFixed(1)}s`, pad + 14, pad + 68);
  // Top-right: speed.
  ctx.fillStyle = 'rgba(12, 12, 18, 0.72)';
  roundRect(W - 216, pad, 200, 92, 10); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${kmh()}`, W - pad - 58, pad + 56);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('km/h', W - pad - 14, pad + 56);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#ddd';
  ctx.fillText(player.offTrack ? 'OFF TRACK — SLOW!' : 'on track', W - pad - 14, pad + 80);
  // Bottom-left: best lap + last lap.
  ctx.fillStyle = 'rgba(12, 12, 18, 0.72)';
  roundRect(pad, H - 92, 300, 76, 10); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`BEST LAP  ${formatTime(player.bestLap)}`, pad + 14, H - 58);
  const lastLap = player.lapTimes.length ? player.lapTimes[player.lapTimes.length - 1] : null;
  ctx.fillText(`LAST LAP  ${formatTime(lastLap)}`, pad + 14, H - 30);
  drawMinimap();
  drawOverlays(now);
}

function drawMinimap() {
  const mw = 210, mh = 150, mx = W - mw - 16, my = H - mh - 16;
  ctx.fillStyle = 'rgba(12, 12, 18, 0.72)';
  roundRect(mx - 8, my - 8, mw + 16, mh + 16, 10); ctx.fill();
  const sx = mw / WORLD.w, sy = mh / WORLD.h;
  ctx.strokeStyle = '#8a8a96';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < CENTRELINE.pts.length; i++) {
    const p = CENTRELINE.pts[i];
    const x = mx + p[0] * sx, y = my + p[1] * sy;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  // Start line tick on the minimap.
  const s = START;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mx + (s.x - 14) * sx, my + (s.y - 14) * sy);
  ctx.lineTo(mx + (s.x + 14) * sx, my + (s.y + 14) * sy);
  ctx.stroke();
  const dot = (car, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(mx + car.x * sx, my + car.y * sy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const r of rivals) dot(r, r.colour, 4);
  dot(player, '#ff5a3c', 6);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mx + player.x * sx, my + player.y * sy, 8, 0, Math.PI * 2);
  ctx.stroke();
}

function drawOverlays(now) {
  ctx.textAlign = 'center';
  if (race.phase === 'title') {
    ctx.fillStyle = 'rgba(10, 8, 16, 0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('EMBER CIRCUIT', W / 2, H / 2 - 90);
    ctx.fillStyle = '#fff';
    ctx.font = '28px system-ui, sans-serif';
    ctx.fillText('Dusk Grand Prix  ·  3 laps  ·  4 cars', W / 2, H / 2 - 40);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#ddd';
    ctx.fillText('Arrow keys / WASD to drive  ·  Space to brake  ·  P pause  ·  R restart', W / 2, H / 2 + 10);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Press ENTER to race', W / 2, H / 2 + 70);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#aaa';
    ctx.fillText('Stay on the asphalt — the grass is slow. Beat Mara, Juno and Pip.', W / 2, H / 2 + 110);
    return;
  }
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdown);
    ctx.fillStyle = n <= 0 ? '#7ee081' : '#fff';
    ctx.font = 'bold 120px system-ui, sans-serif';
    ctx.fillText(n > 0 ? String(n) : 'GO!', W / 2, H / 2 - 40);
    ctx.fillStyle = '#ddd';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Hold UP to launch', W / 2, H / 2 + 20);
    return;
  }
  if (race.message && race.clock < race.messageUntil) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(race.message, W / 2, 130);
  }
  if (race.phase === 'finished') {
    ctx.fillStyle = 'rgba(10, 8, 16, 0.72)';
    ctx.fillRect(0, 0, W, H);
    const pos = positionOf(player);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText(pos === 1 ? 'YOU WIN!' : `FINISHED ${pos}${['st', 'nd', 'rd', 'th'][pos - 1]}`, W / 2, H / 2 - 110);
    ctx.fillStyle = '#fff';
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillText(`Total time  ${formatTime(player.totalTime)}`, W / 2, H / 2 - 55);
    ctx.fillText(`Best lap  ${formatTime(player.bestLap)}`, W / 2, H / 2 - 15);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#ddd';
    player.lapTimes.forEach((t, i) => {
      ctx.fillText(`Lap ${i + 1}   ${formatTime(t)}`, W / 2, H / 2 + 30 + i * 30);
    });
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press ENTER to race again', W / 2, H / 2 + 40 + player.lapTimes.length * 30);
  }
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Staged screenshots: ?shot=cover|race|finish|title drives the scene.
if (shotName) {
  applyShot(shotName, { race, resetRace, player: () => player, rivals: () => rivals });
}

// Debug/test hook: lets a play-test read race state without touching the
// game. Harmless in normal play; the game never reads it back.
window.__ember = {
  race,
  get player() { return player; },
  get rivals() { return rivals; },
  resetRace,
};

requestAnimationFrame(frame);
