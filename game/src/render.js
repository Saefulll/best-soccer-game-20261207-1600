// Canvas drawing: stands and crowd, pitch markings, goals, players, ball,
// scoreboard and clock, and the title / goal / half-time / full-time cards.
// Reads the match state only; never changes it (except its own confetti).

import { FONT, GOAL, PALETTE, PITCH, TEAMS, VIEW } from './config.js';
import { makeRng, range } from './random.js';

// Crowd dots, fixed for the life of the page so they never shimmer.
const CROWD = (() => {
  const rng = makeRng(20261208);
  const dots = [];
  for (let i = 0; i < 520; i++) {
    const side = Math.floor(rng() * 4);
    let x = 0;
    let y = 0;
    if (side === 0) { x = range(rng, 8, VIEW.width - 8); y = range(rng, 6, 58); }
    else if (side === 1) { x = range(rng, 8, VIEW.width - 8); y = range(rng, 662, 714); }
    else if (side === 2) { x = range(rng, 6, 62); y = range(rng, 70, 650); }
    else { x = range(rng, 1218, 1274); y = range(rng, 70, 650); }
    dots.push({ x, y, c: ['#e8e3d3', '#d7c9a3', '#a8c6e8', '#e8a8a8', '#b8d8b8'][Math.floor(rng() * 5)], p: rng() * Math.PI * 2 });
  }
  return dots;
})();

let confetti = [];
let lastPhase = 'title';

function drawStands(ctx, state) {
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const excited = state.phase === 'goal';
  for (const d of CROWD) {
    const bounce = excited ? Math.abs(Math.sin(state.time * 9 + d.p)) * 7 : Math.abs(Math.sin(state.time * 2 + d.p)) * 1.5;
    ctx.fillStyle = d.c;
    ctx.fillRect(d.x, d.y - bounce, 3, 3);
  }
  ctx.strokeStyle = PALETTE.standLine;
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.x - 14, PITCH.y - 14, PITCH.width + 28, PITCH.height + 28);
}

function drawPitch(ctx) {
  // Mown stripes.
  const stripes = 8;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.pitch : PALETTE.pitchAlt;
    ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes, PITCH.height);
  }
  ctx.strokeStyle = PALETTE.pitchLine;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.pitchLine;
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, both ends.
  const boxW = 130;
  const boxH = 300;
  const boxY = PITCH.y + (PITCH.height - boxH) / 2;
  ctx.strokeRect(PITCH.x, boxY, boxW, boxH);
  ctx.strokeRect(PITCH.x + PITCH.width - boxW, boxY, boxW, boxH);
  const sixW = 58;
  const sixH = 180;
  const sixY = PITCH.y + (PITCH.height - sixH) / 2;
  ctx.strokeRect(PITCH.x, sixY, sixW, sixH);
  ctx.strokeRect(PITCH.x + PITCH.width - sixW, sixY, sixW, sixH);
  // Penalty spots.
  ctx.beginPath();
  ctx.arc(PITCH.x + 96, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.arc(PITCH.x + PITCH.width - 96, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI], [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.height / 2;
  const top = cy - GOAL.mouth / 2;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x0, top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.strokeRect(x0, top, GOAL.depth, GOAL.mouth);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + (GOAL.depth * i) / 4, top);
      ctx.lineTo(x0 + (GOAL.depth * i) / 4, top + GOAL.mouth);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x0, top + (GOAL.mouth * i) / 6);
      ctx.lineTo(x0 + GOAL.depth, top + (GOAL.mouth * i) / 6);
      ctx.stroke();
    }
  }
}

function drawPlayers(ctx, state) {
  const ordered = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) {
    const team = TEAMS[p.team];
    const idx = state.players.indexOf(p);
    const isCtrl = idx === state.controlledIndex && state.phase === 'play';
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 11, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled-player ring.
    if (isCtrl) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 26);
      ctx.lineTo(p.x - 6, p.y - 34);
      ctx.lineTo(p.x + 6, p.y - 34);
      ctx.closePath();
      ctx.fill();
    }
    // Shirt.
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.faceX * 11, p.y + p.faceY * 11);
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.slot + 1), p.x, p.y + 0.5);
    // Stamina bar under the controlled player.
    if (isCtrl) {
      const w = 34;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(p.x - w / 2, p.y + 21, w, 5);
      ctx.fillStyle = p.stamina > 30 ? '#7ee787' : '#f2c94c';
      ctx.fillRect(p.x - w / 2, p.y + 21, (w * p.stamina) / 100, 5);
    }
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  // Shadow stays on the ground; the ball lifts while its shot rises.
  ctx.fillStyle = PALETTE.ballShadow;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 5, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const lift = b.z * 0.45;
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(b.x, b.y - lift, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(b.x - 2, b.y - lift - 1, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawHUD(ctx, state) {
  // Scoreboard bar.
  ctx.fillStyle = PALETTE.hud;
  ctx.fillRect(0, 0, VIEW.width, 64);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillRect(330, 14, 150, 36);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillRect(800, 14, 150, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('KITES', 405, 33);
  ctx.fillText('HERONS', 875, 33);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(`${state.score.home}  –  ${state.score.away}`, 640, 23);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(`${formatClock(state.clock)}   ·   ${state.half === 1 ? '1ST HALF' : '2ND HALF'}`, 640, 50);
  // Controls hint, bottom strip.
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `13px ${FONT}`;
  ctx.fillText('WASD / arrows move   ·   SPACE pass   ·   CLICK shoot toward pointer   ·   SHIFT sprint   ·   P pause   ·   M mute', 640, 702);
}

function drawCard(ctx, title, lines, accent = PALETTE.gold) {
  ctx.fillStyle = PALETTE.banner;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText(title, 640, 300);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `22px ${FONT}`;
  lines.forEach((line, i) => ctx.fillText(line, 640, 370 + i * 34));
}

function drawOverlays(ctx, state) {
  if (state.phase === 'title') {
    drawCard(ctx, 'KAMPUNG KICKOFF', [
      'Street soccer · 5 v 5 · two 60-second halves',
      'Move with WASD or arrows · SPACE passes · CLICK shoots toward the pointer',
      'SHIFT sprints (watch stamina) · P pauses · M mutes',
      '',
      'Press ENTER or click to kick off',
    ]);
    return;
  }
  if (state.phase === 'goal') {
    if (lastPhase !== 'goal') {
      const rng = makeRng(99 + state.score.home * 7 + state.score.away * 13);
      confetti = Array.from({ length: 160 }, () => ({
        x: range(rng, 200, 1080), y: range(rng, -40, 200),
        vy: range(rng, 60, 190), vx: range(rng, -30, 30),
        c: ['#f2c94c', '#e5484d', '#2563eb', '#ffffff'][Math.floor(rng() * 4)],
        s: range(rng, 4, 8),
      }));
    }
    for (const c of confetti) {
      c.y += c.vy * (1 / 60);
      c.x += c.vx * (1 / 60);
      ctx.fillStyle = c.c;
      ctx.fillRect(c.x, c.y, c.s, c.s * 0.6);
    }
    const team = TEAMS[state.lastScorer];
    const pulse = 1 + Math.sin(state.time * 6) * 0.04;
    ctx.save();
    ctx.translate(640, 300);
    ctx.scale(pulse, pulse);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 84px ${FONT}`;
    ctx.fillText('GOAL!', 0, 0);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 28px ${FONT}`;
    ctx.fillText(`${team.name}  ${state.score.home} – ${state.score.away}`, 0, 70);
    ctx.restore();
    return;
  }
  if (state.phase === 'half') {
    drawCard(ctx, 'HALF TIME', [
      `${TEAMS.home.name}  ${state.score.home} – ${state.score.away}  ${TEAMS.away.name}`,
      'Second half kicks off in a moment — ends swap sides',
    ]);
    return;
  }
  if (state.phase === 'full') {
    const { home, away } = state.score;
    const result = home > away ? 'KITES WIN THE MATCH!' : away > home ? 'HERONS WIN THE MATCH!' : 'IT ENDS ALL SQUARE!';
    drawCard(ctx, 'FULL TIME', [
      `${TEAMS.home.name}  ${home} – ${away}  ${TEAMS.away.name}`,
      result,
      '',
      'Press R to play again',
    ]);
    return;
  }
  if (state.paused) {
    drawCard(ctx, 'PAUSED', ['Press P to resume']);
  }
}

/** Draw one frame of the match into ctx (already scaled to 1280x720). */
export function drawGame(ctx, state) {
  drawStands(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawHUD(ctx, state);
  drawOverlays(ctx, state);
  lastPhase = state.phase;
}
