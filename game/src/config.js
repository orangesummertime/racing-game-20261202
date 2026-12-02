// Ember Circuit — tunables and the track's control points.
// One file, one job: every number the rest of the game shares lives here,
// so a track redesign is a single edit, not a hunt through the code.

export const RACE_LAPS = 3;
export const TRACK_WIDTH = 150; // half-width of the asphalt, in world units
export const WORLD = { w: 2400, h: 1700 };

// Control points of the closed circuit, clockwise from the start straight.
// The shape is a lopsided loop: a long start straight, a tight hairpin at
// the far end, a sweeping S through the middle, and a fast kink home — a
// silhouette you can recognise from one screenshot.
export const CONTROL_POINTS = [
  [300, 850], [520, 1380], [1050, 1520], [1560, 1380],
  [1980, 1180], [2140, 820], [1980, 480], [1650, 300],
  [1180, 260], [820, 330], [560, 480], [380, 620],
];

export const CAR = {
  length: 46,
  width: 24,
  accel: 620,       // world units / s^2 at full throttle
  brake: 1100,
  drag: 0.55,       // per-second speed decay on asphalt
  offTrackDrag: 2.4,
  maxSpeed: 560,
  offTrackMax: 210,
  steerRate: 2.9,   // rad/s at full lock, scaled by speed
  grip: 8.0,
};

// Rival cars: same physics, different pace and colour, so the field spreads
// out but stays close enough to race against for all three laps.
export const RIVALS = [
  { name: 'Mara',   colour: '#e8b23a', pace: 0.94, wobble: 0.10 },
  { name: 'Juno',   colour: '#3aa7e8', pace: 0.90, wobble: 0.16 },
  { name: 'Pip',    colour: '#7ee081', pace: 0.86, wobble: 0.22 },
];

export const PLAYER_COLOUR = '#ff5a3c'; // ember orange-red, the player's car
