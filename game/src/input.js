// Keyboard and mouse input. Arrows or A/D glide the skiff, Space or a click
// fires a flare, P pauses, R restarts instantly, M mutes. The mouse steers
// by position: the skiff chases the pointer's x while it is held or moved.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    left: false,
    right: false,
    flarePressed: false,
    pausePressed: false,
    restartPressed: false,
    startPressed: false,
    mutePressed: false,
    mouseX: null, // canvas x the pointer wants, null when the mouse is idle
    mouseDown: false,
  };

  function toCanvasX(clientX) {
    const rect = canvas.getBoundingClientRect();
    return ((clientX - rect.left) / rect.width) * canvas.width;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') state.left = true;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') state.right = true;
    if (event.code === 'Space') {
      state.flarePressed = true;
      state.startPressed = true;
      event.preventDefault();
    }
    if (event.code === 'KeyP' || event.code === 'Escape') state.pausePressed = true;
    if (event.code === 'KeyR') state.restartPressed = true;
    if (event.code === 'KeyM') state.mutePressed = true;
    if (event.code === 'Enter') state.startPressed = true;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') state.left = false;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') state.right = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    state.mouseX = toCanvasX(event.clientX);
  });
  canvas.addEventListener('pointerdown', (event) => {
    state.mouseX = toCanvasX(event.clientX);
    state.mouseDown = true;
    state.flarePressed = true;
    state.startPressed = true;
  });
  canvas.addEventListener('pointerup', () => {
    state.mouseDown = false;
  });
  // Keep the pointer's hold from selecting text or scrolling the page.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    state,
    // Steering: -1 left, 0 still, +1 right. Keys win over the mouse.
    steer(playerCentreX) {
      if (state.left && !state.right) return -1;
      if (state.right && !state.left) return 1;
      if (state.mouseX !== null) {
        const diff = state.mouseX - playerCentreX;
        if (Math.abs(diff) > 6) return Math.max(-1, Math.min(1, diff / 60));
      }
      return 0;
    },
    // One-shot flags: read them once per frame, then clear.
    consume() {
      const out = {
        flare: state.flarePressed,
        pause: state.pausePressed,
        restart: state.restartPressed,
        start: state.startPressed,
        mute: state.mutePressed,
      };
      state.flarePressed = false;
      state.pausePressed = false;
      state.restartPressed = false;
      state.startPressed = false;
      state.mutePressed = false;
      return out;
    },
  };
}
