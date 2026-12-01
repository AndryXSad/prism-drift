// PRISM DRIFT — everything the player sees. One canvas, drawn fresh every
// frame from the world state: background, drops, skiff, particles and the
// HUD (score top centre, lantern lives top left, wave top right), plus the
// title, pause and game-over screens.
import { FIELD, PLAYER, RULES, SHARD_COLORS, NOVA_COLOR, MINE_COLOR } from './config.js';
import { KIND_MINE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
const MONO = '"Lucida Console", "Courier New", monospace';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, world, time) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, '#0a0620');
  g.addColorStop(0.55, '#120b38');
  g.addColorStop(1, '#0d2b33');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // Slow aurora bands drifting across the sky.
  for (let band = 0; band < 2; band += 1) {
    ctx.beginPath();
    const baseY = 120 + band * 130;
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= FIELD.width; x += 24) {
      ctx.lineTo(x, baseY + Math.sin(x * 0.008 + time * 0.35 + band * 2.4) * 26);
    }
    ctx.lineTo(FIELD.width, baseY + 90);
    ctx.lineTo(0, baseY + 90);
    ctx.closePath();
    ctx.fillStyle = band === 0 ? 'rgba(57, 213, 255, 0.07)' : 'rgba(183, 140, 255, 0.06)';
    ctx.fill();
  }

  // Parallax starfield: nearer stars drift faster and twinkle harder.
  for (const star of world.stars) {
    const drift = (time * 6 * star.layer) % FIELD.height;
    const y = (star.y + drift) % FIELD.height;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * 1.4 + star.twinkle));
    ctx.globalAlpha = tw * (0.35 + star.layer * 0.2);
    ctx.fillStyle = '#cfe9ff';
    ctx.beginPath();
    ctx.arc(star.x, y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The floor the drops fall toward: a glowing horizon line.
  const floor = ctx.createLinearGradient(0, FIELD.groundY - 14, 0, FIELD.height);
  floor.addColorStop(0, 'rgba(57, 213, 255, 0.0)');
  floor.addColorStop(1, 'rgba(57, 213, 255, 0.16)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, FIELD.groundY - 14, FIELD.width, FIELD.height - FIELD.groundY + 14);
  ctx.fillStyle = 'rgba(127, 233, 255, 0.55)';
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 2);
}

function drawShard(ctx, item, time) {
  const color = item.kind === 'nova' ? NOVA_COLOR : item.color;
  const pulse = item.kind === 'nova' ? 1 + 0.18 * Math.sin(time * 7) : 1;
  const r = item.r * pulse;
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(item.rot);
  ctx.shadowColor = color.glow;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color.fill;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.72, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.72, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = color.core;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.45);
  ctx.lineTo(r * 0.32, 0);
  ctx.lineTo(0, r * 0.45);
  ctx.lineTo(-r * 0.32, 0);
  ctx.closePath();
  ctx.fill();
  if (item.kind === 'nova') {
    ctx.strokeStyle = 'rgba(255, 241, 130, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 7 + 3 * Math.sin(time * 5), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMine(ctx, item, time) {
  const pulse = 1 + 0.12 * Math.sin(time * 6 + item.swayPhase);
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.shadowColor = '#ff3b5c';
  ctx.shadowBlur = 14;
  ctx.fillStyle = MINE_COLOR.fill;
  ctx.strokeStyle = MINE_COLOR.edge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + item.rot;
    const a2 = a + Math.PI / 8;
    ctx.lineTo(Math.cos(a) * item.r * 1.35, Math.sin(a) * item.r * 1.35);
    ctx.lineTo(Math.cos(a2) * item.r * 0.85, Math.sin(a2) * item.r * 0.85);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = MINE_COLOR.core;
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 6 + item.swayPhase);
  ctx.beginPath();
  ctx.arc(0, 0, item.r * 0.38 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSkiff(ctx, state, time) {
  const p = state.player;
  const cx = p.x + p.width / 2;
  const cy = p.y + p.height / 2;
  const blink = state.time < p.invulnerableUntil && Math.floor(time * 12) % 2 === 0;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.tilt);
  if (blink) ctx.globalAlpha = 0.35;
  // Engine flame, flickering.
  const flame = 10 + 6 * Math.sin(time * 31) + 4 * Math.sin(time * 57);
  const fg = ctx.createLinearGradient(0, 8, 0, 8 + flame + 12);
  fg.addColorStop(0, 'rgba(255, 214, 90, 0.95)');
  fg.addColorStop(1, 'rgba(255, 59, 92, 0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-7, 8);
  ctx.lineTo(0, 8 + flame + 10);
  ctx.lineTo(7, 8);
  ctx.closePath();
  ctx.fill();
  // Hull: a swept prism with a glowing cockpit.
  ctx.shadowColor = '#39d5ff';
  ctx.shadowBlur = 18;
  const hull = ctx.createLinearGradient(-p.width / 2, 0, p.width / 2, 0);
  hull.addColorStop(0, '#1b6f8f');
  hull.addColorStop(0.5, '#39d5ff');
  hull.addColorStop(1, '#1b6f8f');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(-p.width / 2, 6);
  ctx.lineTo(-p.width * 0.28, -8);
  ctx.lineTo(0, -12);
  ctx.lineTo(p.width * 0.28, -8);
  ctx.lineTo(p.width / 2, 6);
  ctx.lineTo(p.width * 0.22, 10);
  ctx.lineTo(-p.width * 0.22, 10);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e8fbff';
  ctx.beginPath();
  ctx.ellipse(0, -4, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const part of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - part.age / part.life);
    ctx.fillStyle = part.color;
    ctx.beginPath();
    ctx.arc(part.x, part.y, part.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLantern(ctx, x, y, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = lit ? '#ffd27a' : 'rgba(255, 255, 255, 0.18)';
  ctx.strokeStyle = lit ? '#ffb02e' : 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  if (lit) {
    ctx.shadowColor = '#ffb02e';
    ctx.shadowBlur = 10;
  }
  ctx.beginPath();
  ctx.moveTo(-7, -8);
  ctx.lineTo(7, -8);
  ctx.lineTo(9, 2);
  ctx.lineTo(5, 9);
  ctx.lineTo(-5, 9);
  ctx.lineTo(-9, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = lit ? '#fff6df' : 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(-2, -5, 4, 10);
  ctx.restore();
}

function drawHud(ctx, state) {
  const surge = state.time < state.surgeUntil;
  // Score, top centre, always the biggest number on screen.
  ctx.textAlign = 'center';
  ctx.fillStyle = surge ? '#ffe14d' : '#eaf7ff';
  ctx.font = `700 34px ${MONO}`;
  ctx.shadowColor = surge ? '#ffb02e' : '#39d5ff';
  ctx.shadowBlur = 12;
  ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, FIELD.width / 2, 40);
  ctx.shadowBlur = 0;
  // Combo + surge line under the score.
  ctx.font = `700 15px ${MONO}`;
  ctx.fillStyle = surge ? '#ffe14d' : state.streak >= 4 ? '#7fe9ff' : 'rgba(234, 247, 255, 0.75)';
  const comboText = surge
    ? `SURGE ×2 · ${Math.ceil(state.surgeUntil - state.time)}s`
    : state.streak > 0
      ? `COMBO ×${state.multiplier} · ${state.streak} in a row`
      : 'catch shards · mind the mines';
  ctx.fillText(comboText, FIELD.width / 2, 62);

  // Lives: lanterns, top left corner.
  ctx.textAlign = 'left';
  ctx.font = `700 13px ${MONO}`;
  ctx.fillStyle = 'rgba(234, 247, 255, 0.8)';
  ctx.fillText('LIVES', 18, 26);
  for (let i = 0; i < RULES.startLives; i += 1) {
    drawLantern(ctx, 30 + i * 26, 44, i < state.lives);
  }

  // Wave, top right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#eaf7ff';
  ctx.font = `700 13px ${MONO}`;
  ctx.fillText('WAVE', FIELD.width - 18, 26);
  ctx.font = `700 30px ${MONO}`;
  ctx.shadowColor = '#b78cff';
  ctx.shadowBlur = 10;
  ctx.fillText(String(state.wave), FIELD.width - 18, 56);
  ctx.shadowBlur = 0;

  // Flare charges, bottom left.
  ctx.textAlign = 'left';
  ctx.font = `700 13px ${MONO}`;
  ctx.fillStyle = 'rgba(234, 247, 255, 0.8)';
  ctx.fillText('FLARE', 18, FIELD.height - 34);
  for (let i = 0; i < RULES.maxFlares; i += 1) {
    const lit = i < state.flares;
    ctx.save();
    ctx.translate(30 + i * 26, FIELD.height - 18);
    ctx.fillStyle = lit ? '#ff3b5c' : 'rgba(255, 255, 255, 0.15)';
    if (lit) {
      ctx.shadowColor = '#ff3b5c';
      ctx.shadowBlur = 8;
    }
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(234, 247, 255, 0.55)';
  ctx.font = `12px ${MONO}`;
  ctx.fillText('SPACE / CLICK', 104, FIELD.height - 14);

  // Wave / surge banner, centre screen.
  if (state.banner) {
    const remain = state.banner.until - state.time;
    ctx.globalAlpha = Math.min(1, remain * 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 44px ${FONT}`;
    ctx.shadowColor = '#39d5ff';
    ctx.shadowBlur = 18;
    ctx.fillText(state.banner.text, FIELD.width / 2, 210);
    ctx.shadowBlur = 0;
    ctx.font = `16px ${FONT}`;
    ctx.fillStyle = 'rgba(234, 247, 255, 0.85)';
    ctx.fillText(state.banner.sub, FIELD.width / 2, 238);
    ctx.globalAlpha = 1;
  }
}

function panel(ctx, title, lines, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 4, 22, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = `800 52px ${FONT}`;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 22;
  ctx.fillText(title, FIELD.width / 2, 168);
  ctx.shadowBlur = 0;
  ctx.font = `17px ${FONT}`;
  let y = 214;
  for (const line of lines) {
    ctx.fillStyle = line.dim ? 'rgba(234, 247, 255, 0.65)' : '#eaf7ff';
    ctx.font = line.big ? `700 30px ${MONO}` : `17px ${FONT}`;
    ctx.fillText(line.text, FIELD.width / 2, y);
    y += line.big ? 44 : 30;
  }
  ctx.restore();
}

export function drawTitle(ctx, world) {
  const { state } = world;
  const time = state.time;
  drawBackground(ctx, world, time);
  for (const item of state.items) {
    if (item.kind === KIND_MINE) drawMine(ctx, item, time);
    else drawShard(ctx, item, time);
  }
  drawSkiff(ctx, state, time);
  drawParticles(ctx, state);
  ctx.fillStyle = 'rgba(6, 4, 22, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf7ff';
  ctx.font = `800 64px ${FONT}`;
  ctx.shadowColor = '#39d5ff';
  ctx.shadowBlur = 26;
  ctx.fillText('PRISM DRIFT', FIELD.width / 2, 168);
  ctx.shadowBlur = 0;
  ctx.font = `19px ${FONT}`;
  ctx.fillStyle = '#b78cff';
  ctx.fillText('catch the falling shards · dodge the void mines', FIELD.width / 2, 202);
  ctx.fillStyle = '#eaf7ff';
  ctx.font = `17px ${FONT}`;
  ctx.fillText('← → or MOUSE to glide · SPACE or CLICK to flare', FIELD.width / 2, 258);
  ctx.fillText('3 of one colour in a row lights a SURGE · golden novas pay 100', FIELD.width / 2, 286);
  const blink = Math.floor(time * 1.6) % 2 === 0;
  if (blink) {
    ctx.font = `700 22px ${MONO}`;
    ctx.fillStyle = '#ffe14d';
    ctx.fillText('PRESS SPACE TO PLAY', FIELD.width / 2, 344);
  }
  if (state.best > 0) {
    ctx.font = `15px ${MONO}`;
    ctx.fillStyle = 'rgba(234, 247, 255, 0.7)';
    ctx.fillText(`BEST ${state.best}`, FIELD.width / 2, 386);
  }
  ctx.font = `13px ${MONO}`;
  ctx.fillStyle = 'rgba(234, 247, 255, 0.45)';
  ctx.fillText('P pause · M mute · R restart', FIELD.width / 2, 512);
}

export function drawPause(ctx, world) {
  drawWorld(ctx, world);
  panel(ctx, 'PAUSED', [
    { text: 'take a breath — the drift waits', dim: true },
    { text: 'P or SPACE to resume', dim: false },
  ], '#7fe9ff');
}

export function drawOver(ctx, world) {
  const { state } = world;
  drawWorld(ctx, world);
  panel(ctx, 'GAME OVER', [
    { text: state.deathCause, dim: true },
    { text: `FINAL SCORE  ${state.score}`, big: true },
    { text: `BEST  ${Math.max(state.best, state.score)}`, dim: false },
    { text: `WAVE ${state.wave} · ${state.catches} shards caught`, dim: true },
    { text: 'press R to drift again', dim: false },
  ], '#ff3b5c');
}

export function drawWorld(ctx, world) {
  const { state } = world;
  const time = state.time;
  ctx.save();
  if (state.time < state.shakeUntil) {
    const amp = state.shakeAmp * ((state.shakeUntil - state.time) / 0.45);
    ctx.translate((Math.random() - 0.5) * amp * 2, (Math.random() - 0.5) * amp * 2);
  }
  drawBackground(ctx, world, time);
  for (const item of state.items) {
    if (item.kind === KIND_MINE) drawMine(ctx, item, time);
    else drawShard(ctx, item, time);
  }
  drawParticles(ctx, state);
  if (state.flareRing) {
    const age = 1 - (state.flareRing.until - state.time) / 0.45;
    ctx.strokeStyle = `rgba(255, 59, 92, ${1 - age})`;
    ctx.lineWidth = 5 - age * 3;
    ctx.beginPath();
    ctx.arc(state.flareRing.x, state.flareRing.y, 12 + age * RULES.flareRadius, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (!state.over) drawSkiff(ctx, state, time);
  ctx.restore();
  drawHud(ctx, state);
}

export function draw(ctx, world, screen) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (screen === SCREEN_PAUSE) drawPause(ctx, world);
  else if (screen === SCREEN_OVER) drawOver(ctx, world);
  else drawWorld(ctx, world);
}

export { SHARD_COLORS };
