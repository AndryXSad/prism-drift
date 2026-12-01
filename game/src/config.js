// PRISM DRIFT — tuning constants. One place holds every number the rules
// use, so balancing the game means editing this file and nothing else.
export const VIEW = { width: 960, height: 540 };

export const FIELD = {
  width: 960,
  height: 540,
  floorY: 512, // shards that pass this line are missed
  groundY: 520,
};

export const PLAYER = {
  width: 72,
  height: 20,
  y: 472,
  speed: 460, // pixels per second at full tilt
  accel: 3400, // how fast the skiff answers the controls
  catchPad: 10, // extra catch width beyond the hull
  invulnerableSeconds: 2,
};

export const STEP = 1 / 60;

export const RULES = {
  startLives: 3,
  startFlares: 3,
  maxFlares: 3,
  catchesPerWave: 20, // catches that open the next wave
  flareRadius: 230, // pixels a flare clears mines in
  flareMinePoints: 25,
  shardPoints: 10,
  novaPoints: 100,
  surgeStreak: 3, // same-colour catches in a row that light the surge
  surgeSeconds: 10,
  comboStep: 4, // catches per extra multiplier step
  maxMultiplier: 5,
  flareCatchMilestone: 20, // catches that earn one flare charge back
  waveBonus: 50, // points per wave number on a wave change
};

export const SHARD_COLORS = [
  { name: 'cyan', fill: '#39d5ff', glow: '#7fe9ff', core: '#e8fbff' },
  { name: 'amber', fill: '#ffb02e', glow: '#ffd27a', core: '#fff6df' },
  { name: 'violet', fill: '#b78cff', glow: '#d3b3ff', core: '#f4edff' },
];

export const NOVA_COLOR = { name: 'nova', fill: '#ffe14d', glow: '#fff3a0', core: '#ffffff' };
export const MINE_COLOR = { fill: '#1c1030', edge: '#ff3b5c', core: '#ff3b5c' };

// Spawn pacing per wave: the interval between drops shrinks and the mine
// share grows, so later waves read as faster and meaner.
export function spawnIntervalSeconds(wave) {
  return Math.max(0.3, 0.72 - 0.05 * wave);
}
export function mineChance(wave) {
  return Math.min(0.42, 0.14 + 0.03 * wave);
}
export function novaChance() {
  return 0.05;
}
export function fallSpeed(wave) {
  return 150 + 26 * wave;
}
export function swaySpeed(wave) {
  return 26 + 4 * wave;
}
