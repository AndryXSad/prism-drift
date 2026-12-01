// PRISM DRIFT — the world: drops fall, the skiff catches shards and dodges
// void mines. One fixed step (STEP) moves everything; the renderer only
// draws what this file decides. Events are a bitmask the caller reads.
import {
  FIELD,
  PLAYER,
  RULES,
  SHARD_COLORS,
  fallSpeed,
  mineChance,
  novaChance,
  spawnIntervalSeconds,
  swaySpeed,
} from './config.js';
import { makeRandom, pick, range } from './random.js';
import { audio } from './audio.js';

export const EVENT_CATCH = 1;
export const EVENT_NOVA = 2;
export const EVENT_MISS = 4;
export const EVENT_HIT = 8;
export const EVENT_FLARE = 16;
export const EVENT_WAVE = 32;
export const EVENT_OVER = 64;
export const EVENT_SURGE = 128;

export const KIND_SHARD = 'shard';
export const KIND_NOVA = 'nova';
export const KIND_MINE = 'mine';

export function createWorld(seed) {
  const random = makeRandom(seed);
  const state = freshState();
  const stars = [];
  for (let i = 0; i < 90; i += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      r: 0.6 + random() * 1.6,
      layer: 1 + Math.floor(random() * 3),
      twinkle: random() * Math.PI * 2,
    });
  }
  return { state, stars, random, seed };
}

function freshState() {
  return {
    time: 0,
    score: 0,
    best: 0,
    lives: RULES.startLives,
    flares: RULES.startFlares,
    wave: 1,
    catches: 0,
    streak: 0,
    multiplier: 1,
    lastColor: null,
    colorStreak: 0,
    surgeUntil: -1,
    spawnIn: 0.6,
    player: {
      x: FIELD.width / 2 - PLAYER.width / 2,
      y: PLAYER.y,
      vx: 0,
      width: PLAYER.width,
      height: PLAYER.height,
      invulnerableUntil: -1,
      tilt: 0,
    },
    items: [],
    particles: [],
    banner: null, // { text, sub, until }
    shakeUntil: -1,
    shakeAmp: 0,
    flareRing: null, // { x, y, r, until }
    deathCause: '',
    over: false,
    started: false,
  };
}

export function resetWorld(world, seed) {
  const fresh = createWorld(seed ?? world.seed);
  world.state = fresh.state;
  world.stars = fresh.stars;
  world.random = fresh.random;
  world.seed = fresh.seed;
}

function spawnDrop(world) {
  const { state, random } = world;
  const wave = state.wave;
  const roll = random();
  let kind = KIND_SHARD;
  if (roll < mineChance(wave)) kind = KIND_MINE;
  else if (roll < mineChance(wave) + novaChance()) kind = KIND_NOVA;
  const speed = fallSpeed(wave) * range(random, 0.85, 1.25);
  const item = {
    kind,
    x: range(random, 24, FIELD.width - 24),
    y: -30,
    vy: speed,
    swayPhase: random() * Math.PI * 2,
    swayAmp: kind === KIND_MINE ? range(random, 4, 18) : range(random, 10, 42),
    swayRate: swaySpeed(wave) * range(random, 0.6, 1.4),
    r: kind === KIND_NOVA ? 17 : kind === KIND_MINE ? 16 : 13,
    rot: random() * Math.PI,
    vr: range(random, -1.6, 1.6),
    color: kind === KIND_SHARD ? pick(random, SHARD_COLORS) : null,
    active: true,
    born: state.time,
  };
  state.items.push(item);
}

function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + state.time;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed * (0.5 + Math.random() * 0.8),
      vy: Math.sin(angle) * speed * (0.5 + Math.random() * 0.8) - 40,
      life: 0.5 + Math.random() * 0.35,
      age: 0,
      color,
      r: 2 + Math.random() * 3,
    });
  }
}

function multiplierFor(streak) {
  return Math.min(RULES.maxMultiplier, 1 + Math.floor(streak / RULES.comboStep));
}

function surgeActive(state) {
  return state.time < state.surgeUntil;
}

function catchShard(world, item) {
  const { state } = world;
  item.active = false;
  state.catches += 1;
  state.streak += 1;
  state.multiplier = multiplierFor(state.streak);
  const isNova = item.kind === KIND_NOVA;
  const colorName = isNova ? 'nova' : item.color.name;
  if (colorName === state.lastColor) state.colorStreak += 1;
  else {
    state.lastColor = colorName;
    state.colorStreak = 1;
  }
  let events = EVENT_CATCH;
  if (state.colorStreak >= RULES.surgeStreak && !surgeActive(state)) {
    state.surgeUntil = state.time + RULES.surgeSeconds;
    state.banner = { text: 'SURGE ×2', sub: 'every catch pays double', until: state.time + 1.6 };
    events |= EVENT_SURGE;
    audio.wave();
  }
  const base = isNova ? RULES.novaPoints : RULES.shardPoints;
  let points = base * state.multiplier;
  if (surgeActive(state)) points *= 2;
  state.score += points;
  if (isNova) {
    events |= EVENT_NOVA;
    if (state.flares < RULES.maxFlares) state.flares += 1;
    audio.nova();
  } else {
    audio.catch(state.streak);
  }
  if (state.catches % RULES.flareCatchMilestone === 0 && state.flares < RULES.maxFlares) {
    state.flares += 1;
  }
  const color = isNova ? '#ffe14d' : item.color.fill;
  burst(state, item.x, item.y, color, isNova ? 22 : 10, 170);
  const nextWave = 1 + Math.floor(state.catches / RULES.catchesPerWave);
  if (nextWave !== state.wave) {
    state.wave = nextWave;
    state.score += RULES.waveBonus * nextWave;
    state.banner = { text: `WAVE ${nextWave}`, sub: 'faster drops · more mines', until: state.time + 1.8 };
    events |= EVENT_WAVE;
    audio.wave();
  }
  return events;
}

function hitMine(world, item) {
  const { state } = world;
  item.active = false;
  state.lives -= 1;
  state.streak = 0;
  state.multiplier = 1;
  state.colorStreak = 0;
  state.lastColor = null;
  state.surgeUntil = -1;
  state.player.invulnerableUntil = state.time + PLAYER.invulnerableSeconds;
  state.shakeUntil = state.time + 0.45;
  state.shakeAmp = 10;
  burst(state, item.x, item.y, '#ff3b5c', 26, 260);
  audio.hit();
  if (state.lives <= 0) {
    state.over = true;
    state.deathCause = `A void mine caught the skiff on wave ${state.wave}.`;
    audio.over();
    return EVENT_HIT | EVENT_OVER;
  }
  return EVENT_HIT;
}

function fireFlare(world) {
  const { state } = world;
  if (state.flares <= 0) return 0;
  state.flares -= 1;
  const px = state.player.x + state.player.width / 2;
  const py = state.player.y + state.player.height / 2;
  state.flareRing = { x: px, y: py, r: 12, until: state.time + 0.45 };
  let cleared = 0;
  for (const item of state.items) {
    if (!item.active || item.kind !== KIND_MINE) continue;
    const dx = item.x - px;
    const dy = item.y - py;
    if (dx * dx + dy * dy < RULES.flareRadius * RULES.flareRadius) {
      item.active = false;
      cleared += 1;
      state.score += RULES.flareMinePoints;
      burst(state, item.x, item.y, '#ff3b5c', 8, 200);
    }
  }
  audio.flare();
  return cleared > 0 ? EVENT_FLARE : 0;
}

/**
 * Advance the world one fixed step. `steer` is -1..1, `flare` fires a flare
 * this step. Returns an event bitmask. The player never moves while the
 * game is over; drops keep falling behind the game-over panel.
 */
export function stepWorld(world, dt, steer, flare) {
  const { state } = world;
  state.time += dt;
  let events = 0;

  if (!state.over) {
    const p = state.player;
    p.vx += steer * PLAYER.accel * dt;
    p.vx *= Math.pow(0.0001, dt); // snappy damping, same-frame answer
    p.x = Math.max(0, Math.min(FIELD.width - p.width, p.x + p.vx * dt));
    p.tilt = Math.max(-0.22, Math.min(0.22, (p.vx / PLAYER.speed) * 0.22));

    if (flare) events |= fireFlare(world);

    state.spawnIn -= dt;
    if (state.spawnIn <= 0) {
      spawnDrop(world);
      state.spawnIn = spawnIntervalSeconds(state.wave) * (0.75 + world.random() * 0.5);
    }
  }

  const p = state.player;
  const catchTop = p.y - 4;
  const catchBottom = p.y + p.height + 6;
  const catchLeft = p.x - PLAYER.catchPad;
  const catchRight = p.x + p.width + PLAYER.catchPad;
  const invulnerable = state.time < p.invulnerableUntil;

  for (const item of state.items) {
    if (!item.active) continue;
    item.y += item.vy * dt;
    item.x += Math.sin(state.time * item.swayRate * 0.12 + item.swayPhase) * item.swayAmp * dt;
    item.rot += item.vr * dt;
    if (item.y - item.r > FIELD.floorY) {
      item.active = false;
      if (item.kind !== KIND_MINE && !state.over) {
        state.streak = 0;
        state.multiplier = 1;
        state.colorStreak = 0;
        state.lastColor = null;
        events |= EVENT_MISS;
        audio.miss();
      }
      continue;
    }
    if (state.over || item.y < catchTop - item.r || item.y > catchBottom + item.r) continue;
    if (item.x < catchLeft - item.r || item.x > catchRight + item.r) continue;
    if (item.kind === KIND_MINE) {
      if (!invulnerable) events |= hitMine(world, item);
    } else {
      events |= catchShard(world, item);
    }
  }

  state.items = state.items.filter((item) => item.active);
  for (const part of state.particles) {
    part.age += dt;
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.vy += 320 * dt;
  }
  state.particles = state.particles.filter((part) => part.age < part.life);
  if (state.banner && state.time > state.banner.until) state.banner = null;
  if (state.flareRing && state.time > state.flareRing.until) state.flareRing = null;
  return events;
}

export function startGame(world) {
  const { state } = world;
  state.started = true;
  state.over = false;
  audio.start();
}
