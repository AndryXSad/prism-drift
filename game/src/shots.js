// The screenshot scenes behind ?shot=start|play|surge|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (look ahead each way the skiff could move,
// keep clear of mines, chase the lowest shard when that is safe), so the
// frame is what a real game looks like and the same seed always gives the
// same frame.
import { FIELD, PLAYER, RULES, STEP } from './config.js';
import { EVENT_OVER, KIND_MINE, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const SURGE_SECONDS = 44;
const END_LIMIT_SECONDS = 600;
const HORIZON_PLAY = 0.7;
const HORIZON_END = 0.25;
const SAMPLE = 1 / 30;
const DIRECTIONS = [0, -1, 1];
const MARGIN = 12;

/** Seconds until moving in `direction` runs the skiff into a mine; Infinity when it never does. */
function timeToHit(state, direction, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(
      FIELD.width - player.width,
      Math.max(0, player.x + direction * PLAYER.speed * t),
    );
    for (const item of state.items) {
      if (!item.active || item.kind !== KIND_MINE) continue;
      const y = item.y + item.vy * t;
      if (
        y + item.r > player.y &&
        y - item.r < player.y + player.height &&
        item.x < x + player.width + MARGIN &&
        item.x + item.r > x - MARGIN
      ) {
        return t;
      }
    }
  }
  return Infinity;
}

/** Of the safe ways to move, the one toward the lowest shard (or the centre); else the one hit last. */
function autopilot(state, horizon) {
  const player = state.player;
  let shard = null;
  for (const item of state.items) {
    if (item.active && item.kind !== KIND_MINE && (shard === null || item.y > shard.y)) shard = item;
  }
  const target = shard === null ? FIELD.width / 2 : shard.x;
  const centre = player.x + player.width / 2;
  const wanted = target > centre + 8 ? 1 : target < centre - 8 ? -1 : 0;
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (let index = 0; index < DIRECTIONS.length && bestTime !== Infinity; index += 1) {
    const time = timeToHit(state, DIRECTIONS[index], horizon);
    if (time > bestTime) {
      bestTime = time;
      best = DIRECTIONS[index];
    }
  }
  return best;
}

/** Fire a flare when a mine is about to reach the skiff and charges remain. */
function flareNow(state) {
  if (state.flares <= 0) return false;
  const px = state.player.x + state.player.width / 2;
  const py = state.player.y;
  for (const item of state.items) {
    if (!item.active || item.kind !== KIND_MINE) continue;
    const dx = item.x - px;
    const dy = item.y - py;
    if (dx * dx + dy * dy < 150 * 150 && item.y > py - 200) return true;
  }
  return false;
}

/** Keep playing until the frame is busy (at least 6 live drops) or time runs out. */
function fillFrame(world, horizon, seconds) {
  const { state } = world;
  for (let i = 0; i < seconds / STEP; i += 1) {
    if (state.items.filter((item) => item.active).length >= 6) return;
    const events = stepWorld(world, STEP, autopilot(state, horizon), flareNow(state));
    if (events & EVENT_OVER) return;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title over a live attract world. play: mid-game, wave 2-3.
 * surge: a later wave with the surge lit. end: a game over, the pilot
 * caught out once the drops speed up.
 */
export function stageShot(name, world) {
  const { state } = world;
  state.best = 1240;
  if (name !== 'play' && name !== 'surge' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      stepWorld(world, STEP, 0, false);
    }
    return { screen: SCREEN_TITLE };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'surge' ? SURGE_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  let events = 0;
  if (name === 'surge') {
    // Play until a surge lights, then stop half a second later so the
    // banner and the SURGE line in the HUD are both on screen.
    for (let i = 0; i < limit / STEP; i += 1) {
      const steer = autopilot(state, horizon);
      events = stepWorld(world, STEP, steer, flareNow(state));
      if (events & EVENT_OVER) break;
      if (state.time < state.surgeUntil) {
        for (let j = 0; j < 0.5 / STEP; j += 1) {
          stepWorld(world, STEP, autopilot(state, horizon), false);
        }
        break;
      }
    }
  } else {
    for (let i = 0; i < limit / STEP; i += 1) {
      const steer = autopilot(state, horizon);
      const flare = name !== 'end' && flareNow(state);
      events = stepWorld(world, STEP, steer, flare);
      if (events & EVENT_OVER) break;
    }
  }
  if (name === 'play' || name === 'surge') fillFrame(world, horizon, 6);
  const over = state.lives === 0;
  state.best = Math.max(state.best, state.score);
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY };
}

export { RULES };
