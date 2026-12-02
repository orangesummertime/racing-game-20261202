// Ember Circuit — the rival drivers. Each rival follows the centreline
// with its own pace and a little wobble, brakes for the tight corners, and
// never leaves the track. They are the field: beat them, and the race is
// yours; ignore them, and they pull away on the straights.

import { RIVALS } from './config.js';
import { CENTRELINE, TRACK_LENGTH, pointAt } from './track.js';
import { makeCar, stepCar, updateLap } from './car.js';

export function makeRivals() {
  return RIVALS.map((r, i) => {
    // Staggered grid slots just behind the start line.
    const p = pointAt(-60 - i * 55);
    const car = makeCar(p.x, p.y, p.angle, r.colour, r.name);
    car.pace = r.pace;
    car.wobble = r.wobble;
    car.ahead = -60 - i * 55; // distance along the track
    car.raceStart = 0;
    car.lapStart = 0;
    return car;
  });
}

// Steer a rival toward a point a short way ahead on the centreline, at its
// own pace. Corners ahead slow it down: the tighter the bend, the earlier
// it lifts off.
export function stepRival(car, now, dt, t) {
  const lookAhead = 130 + car.pace * 90;
  const target = pointAt(car.ahead + lookAhead);
  // Corner tightness: angle change between now and the look-ahead point.
  const here = pointAt(car.ahead);
  let bend = Math.abs(((target.angle - here.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const wobble = Math.sin(t * 0.7 + car.ahead * 0.01) * car.wobble * 40;
  const aimX = target.x + Math.cos(target.angle + Math.PI / 2) * wobble;
  const aimY = target.y + Math.sin(target.angle + Math.PI / 2) * wobble;
  const want = Math.atan2(aimY - car.y, aimX - car.x);
  let diff = ((want - car.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));
  const throttle = bend > 0.55 ? 0.35 : 1; // lift for the hairpin
  stepCar(car, steer, throttle, 0, dt);
  car.ahead = car.progress;
  updateLap(car, now);
  return car;
}
