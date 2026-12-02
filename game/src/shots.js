// Ember Circuit — staged screenshot scenes. ?shot=cover|race|finish|title
// puts the game into a deterministic, photogenic state so each screenshot
// is a real render of the game's own code, not a mockup. The staged state
// is frozen (no physics advance) so the frame stays exactly as composed.

import { pointAt } from './track.js';
import { RACE_LAPS } from './config.js';

function placeOnTrack(car, distance, lateral) {
  const p = pointAt(distance);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.angle = p.angle;
  car.progress = distance;
  car._prevProgress = distance;
}

export function applyShot(name, api) {
  const { race, resetRace } = api;
  resetRace();
  race.frozen = true; // physics holds still for the staged frame
  const player = api.player();
  const rivals = api.rivals();

  if (name === 'title') {
    race.phase = 'title';
    return;
  }

  if (name === 'cover') {
    // Start straight, car on the asphalt just past the checkered line,
    // rivals close behind, lap counter and speed readout live.
    race.phase = 'racing';
    race.raceStart = 0;
    race.clock = 24.5;
    player.raceStart = 0;
    player.lapStart = 0;
    player.speed = 430;
    placeOnTrack(player, 420, -30);
    placeOnTrack(rivals[0], 300, 34);
    placeOnTrack(rivals[1], 240, -30);
    placeOnTrack(rivals[2], 180, 34);
    rivals.forEach((r) => { r.speed = 400; });
    return;
  }

  if (name === 'race') {
    // Lap 2, mid-corner on the sweeping S: the player drifting, a rival
    // alongside, skid marks already laid down behind the car.
    race.phase = 'racing';
    race.raceStart = 0;
    race.clock = 96.3;
    player.raceStart = 0;
    player.lapStart = 61.2;
    player.lap = 2;
    player.lapTimes = [61.2];
    player.bestLap = 61.2;
    player.speed = 380;
    player.drift = 0.8;
    placeOnTrack(player, 2350, 20);
    player.angle = pointAt(2350).angle + 0.35; // visibly sliding
    placeOnTrack(rivals[0], 2420, -40);
    rivals[0].speed = 390;
    placeOnTrack(rivals[1], 2250, 40);
    rivals[1].speed = 370;
    placeOnTrack(rivals[2], 2100, -20);
    rivals[2].speed = 360;
    // Skid marks trailing the player through the corner.
    for (let i = 0; i < 14; i++) {
      const d = 2350 - i * 22;
      const p = pointAt(d);
      race.skids.push({ x1: p.x - 10, y1: p.y + 8, x2: p.x + 10, y2: p.y + 8, w: 5, life: 0.9 });
    }
    race.message = `LAP 2 / ${RACE_LAPS}`;
    race.messageUntil = 999;
    return;
  }

  if (name === 'finish') {
    // Results screen: race won, three lap times and a best lap on the board.
    race.phase = 'finished';
    race.clock = 188.4;
    player.lap = 4;
    player.finished = true;
    player.lapTimes = [60.8, 62.4, 59.1];
    player.bestLap = 59.1;
    player.totalTime = 182.3;
    player.speed = 0;
    placeOnTrack(player, 60, -30);
    placeOnTrack(rivals[0], 40, 34);
    rivals[0].lapTimes = [62.1, 63.0, 61.5];
    rivals[0].finished = true;
    return;
  }

  // Unknown ?shot=: unfreeze and run the title screen as normal.
  race.frozen = false;
}
