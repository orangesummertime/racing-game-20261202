// Ember Circuit — keyboard and mouse input, one job: turn raw events into
// a plain state object the game loop reads. Arrow keys and WASD both work;
// Space is the handbrake, P pauses, R restarts, Enter starts. Mouse click
// on the big buttons does the same as the matching key.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    up: false, down: false, left: false, right: false,
    brake: false, pause: false, restart: false, start: false,
    // Mouse: hold the left button to accelerate (for players who prefer it).
    mouseThrottle: false,
  };

  function sync() {
    state.up = keys.has('ArrowUp') || keys.has('KeyW') || state.mouseThrottle;
    state.down = keys.has('ArrowDown') || keys.has('KeyS');
    state.left = keys.has('ArrowLeft') || keys.has('KeyA');
    state.right = keys.has('ArrowRight') || keys.has('KeyD');
    state.brake = keys.has('Space');
  }

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === 'KeyP') state.pause = !state.pause;
    if (e.code === 'KeyR') state.restart = true;
    if (e.code === 'Enter') state.start = true;
    keys.add(e.code);
    sync();
  }
  function onKeyUp(e) {
    keys.delete(e.code);
    sync();
  }
  function onMouseDown(e) {
    if (e.button === 0) { state.mouseThrottle = true; sync(); }
  }
  function onMouseUp() {
    state.mouseThrottle = false; sync();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  return state;
}

// Steering/throttle values the physics step consumes, from input state.
export function driveInput(state) {
  const steer = (state.left ? -1 : 0) + (state.right ? 1 : 0);
  const throttle = state.up ? 1 : 0;
  const brake = (state.down ? 1 : 0) + (state.brake ? 1 : 0);
  return { steer, throttle, brake: Math.min(1, brake) };
}
