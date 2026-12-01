// PRISM DRIFT — the frame loop and the screen state machine: title, play,
// pause, game over. With ?shot=<name>&seed=<n> in the URL it stages one
// fixed scene and draws it once, so screenshots are reproducible.
import { FIELD, STEP } from './config.js';
import { createInput } from './input.js';
import { audio } from './audio.js';
import { createWorld, resetWorld, startGame, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE, draw } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;
const world = createWorld(seed);
const input = createInput(canvas);

let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number(window.localStorage.getItem('prism-drift-best') ?? 0) || 0;
} catch {
  best = 0;
}
world.state.best = best;

function saveBest() {
  if (world.state.score > best) {
    best = world.state.score;
    try {
      window.localStorage.setItem('prism-drift-best', String(best));
    } catch {
      // Private mode or no storage: the best score just lives for the session.
    }
  }
  world.state.best = best;
}

function announce(text) {
  if (status) status.textContent = text;
}

if (shotName) {
  // Screenshot mode: stage the scene, draw one frame, stop.
  document.title = `PRISM DRIFT — ${shotName}`;
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  if (screen === SCREEN_OVER) saveBest();
  draw(ctx, world, screen);
  announce(`PRISM DRIFT screenshot ${shotName}: score ${world.state.score}, wave ${world.state.wave}.`);
} else {
  let last = performance.now();
  let accumulator = 0;
  let announcedOver = false;

  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    const pressed = input.consume();

    if (pressed.mute) {
      const isMuted = audio.toggleMute();
      announce(isMuted ? 'Sound off.' : 'Sound on.');
    }

    if (screen === SCREEN_TITLE) {
      if (pressed.start) {
        audio.unlock();
        resetWorld(world, (Math.random() * 0xffffffff) >>> 0);
        world.state.best = best;
        startGame(world);
        screen = SCREEN_PLAY;
        announce('Game on. Catch shards, dodge mines.');
      } else {
        accumulator += elapsed;
        while (accumulator >= STEP) {
          stepWorld(world, STEP, 0, false);
          accumulator -= STEP;
        }
      }
    } else if (screen === SCREEN_PLAY) {
      if (pressed.pause) {
        screen = SCREEN_PAUSE;
        announce('Paused.');
      } else if (pressed.restart) {
        resetWorld(world, (Math.random() * 0xffffffff) >>> 0);
        world.state.best = best;
        startGame(world);
        announce('Restarted.');
      } else {
        accumulator += elapsed;
        while (accumulator >= STEP) {
          const steer = input.steer(world.state.player.x + world.state.player.width / 2);
          const events = stepWorld(world, STEP, steer, pressed.flare);
          pressed.flare = false;
          if (events & 64) {
            screen = SCREEN_OVER;
            saveBest();
            announce(
              `Game over. Final score ${world.state.score}, wave ${world.state.wave}. Press R to play again.`,
            );
            announcedOver = true;
          }
          accumulator -= STEP;
        }
      }
    } else if (screen === SCREEN_PAUSE) {
      if (pressed.pause || pressed.start) {
        screen = SCREEN_PLAY;
        announce('Resumed.');
      } else if (pressed.restart) {
        resetWorld(world, (Math.random() * 0xffffffff) >>> 0);
        world.state.best = best;
        startGame(world);
        screen = SCREEN_PLAY;
      }
    } else if (screen === SCREEN_OVER) {
      if (pressed.restart || pressed.start) {
        resetWorld(world, (Math.random() * 0xffffffff) >>> 0);
        world.state.best = best;
        startGame(world);
        screen = SCREEN_PLAY;
        announcedOver = false;
        announce('Game on. Catch shards, dodge mines.');
      }
    }

    // Drops keep drifting behind the game-over panel.
    if (screen === SCREEN_OVER && !announcedOver) {
      announcedOver = true;
    }
    draw(ctx, world, screen);
    requestAnimationFrame(frame);
  }

  // Keep the canvas at the game's own aspect inside any window.
  function fitCanvas() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
  }
  window.addEventListener('resize', fitCanvas);
  fitCanvas();
  announce('PRISM DRIFT. Press Space to play.');
  requestAnimationFrame(frame);
}
