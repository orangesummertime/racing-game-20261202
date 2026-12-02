// Ember Circuit — car physics: one model for the player and the rivals.
// Arcade, not simulation: throttle accelerates along the nose, steering
// turns faster when the car is moving, off-track drag and a lower top speed
// punish leaving the asphalt, and the edges push the car back instead of
// letting it escape the world.

import { CAR, RACE_LAPS, TRACK_WIDTH } from './config.js';
import { CHECKPOINTS, TRACK_LENGTH, nearestOnTrack, pointAt } from './track.js';

export function makeCar(x, y, angle, colour, name) {
  return {
    x, y, angle, speed: 0, colour, name,
    offTrack: false, drift: 0, // drift: 0..1, how hard the car is sliding
    lap: 1, progress: 0, nextCheckpoint: 0, finished: false,
    lapTimes: [], lapStart: 0, bestLap: null, totalTime: 0,
    _prevProgress: 0,
  };
}

// One physics step. `steer` is -1..1, `throttle` 0..1, `brake` 0..1.
export function stepCar(car, steer, throttle, brake, dt) {
  const near = nearestOnTrack(car.x, car.y);
  car.offTrack = near.distance > TRACK_WIDTH;
  car.progress = near.progress;

  const top = car.offTrack ? CAR.offTrackMax : CAR.maxSpeed;
  if (throttle > 0) car.speed += CAR.accel * throttle * dt;
  if (brake > 0) car.speed -= CAR.brake * brake * dt;
  // Drag: gentle on asphalt, heavy in the grass.
  car.speed -= car.speed * (car.offTrack ? CAR.offTrackDrag : CAR.drag) * dt;
  car.speed = Math.max(-140, Math.min(top, car.speed));

  // Steering only bites while moving; hard cornering scrubs a little speed,
  // which is what makes braking early for a corner the fast line.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 220);
  const turn = steer * CAR.steerRate * speedFactor * (car.speed >= 0 ? 1 : -1);
  car.angle += turn * dt;
  if (Math.abs(turn) > 1.6 && Math.abs(car.speed) > 300) car.speed -= 60 * dt;
  car.drift = Math.min(1, Math.abs(turn) * 0.45 + (car.offTrack ? 0.3 : 0));

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // Track edge: a soft wall. Push the car back inside and scrub speed,
  // instead of stopping it dead or letting it drive off the map.
  const after = nearestOnTrack(car.x, car.y);
  if (after.distance > TRACK_WIDTH + 26) {
    const p = pointAt(after.progress);
    const nx = (car.x - p.x) / (after.distance || 1);
    const ny = (car.y - p.y) / (after.distance || 1);
    car.x = p.x + nx * (TRACK_WIDTH + 26);
    car.y = p.y + ny * (TRACK_WIDTH + 26);
    car.speed *= 0.55;
  }
  return car;
}

// Lap logic: crossing the start line only counts after all three
// checkpoints were passed, in order, since the last crossing — so cutting
// the loop never earns a lap. Returns 'lap', 'finished', or null.
export function updateLap(car, now) {
  if (car.finished) return null;
  const wrapped = nearestOnTrack(car.x, car.y).progress;
  const cp = CHECKPOINTS[car.nextCheckpoint];
  // Checkpoint passed when progress comes within a window of it.
  const diff = Math.abs(wrapped - cp);
  if (diff < 100 || diff > TRACK_LENGTH - 100) {
    car.nextCheckpoint = (car.nextCheckpoint + 1) % CHECKPOINTS.length;
  }
  // Finish-line crossing: progress wraps from near the end back to ~0.
  let result = null;
  if (car._prevProgress > TRACK_LENGTH * 0.9 && wrapped < TRACK_LENGTH * 0.1) {
    if (car.nextCheckpoint === 0) {
      const lapTime = now - car.lapStart;
      car.lapTimes.push(lapTime);
      if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lap += 1;
      car.lapStart = now;
      if (car.lap > RACE_LAPS) {
        car.finished = true;
        car.totalTime = now - car.raceStart;
        result = 'finished';
      } else {
        result = 'lap';
      }
    }
  }
  car._prevProgress = wrapped;
  return result;
}
