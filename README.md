[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/orangesummertime/racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/orangesummertime/racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Ember Circuit — Dusk Grand Prix

A complete, original 2D top-down racing game that plays offline in a desktop browser. Race 3 laps around the Ember Circuit at dusk — a lopsided loop with a long start straight, a tight hairpin, and a sweeping S — against three rival drivers (Mara, Juno and Pip). Brake early for the corners, stay on the asphalt (the grass is slow), drift through the S-bends, and cross the checkered finish line first.

- **Track you can recognise at a glance:** a closed circuit with red/white kerbs, a checkered start/finish line, and a live minimap.
- **Race essentials:** lap counter, speed readout in km/h, race clock, best and last lap times, live position (1st–4th), and a results screen with all three lap times.
- **Feel:** countdown start, engine hum and drift scrape synthesised live with WebAudio (no audio files), skid marks, drift smoke, and speed lines at full throttle.
- **Controls:** Arrow keys / WASD to steer and accelerate, Space to brake, mouse hold to accelerate, P pause, R restart, Enter to start.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network requests — every file the game loads is under `game/`.

## Shots

`shots.json` lists the staged screenshot scenes (`?shot=cover|race|finish|title`).

---

Built for the [best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000?ref=j6ctznzy) bounty on make.fun.
