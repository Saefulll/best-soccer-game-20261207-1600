// Deterministic staged scenes for the screenshots (?shot=start|play|goal|end).
// Each builds a fixed, good-looking moment by hand — no randomness, no
// waiting for the game to reach it — then the page renders exactly one frame.

import { PITCH } from './config.js';
import { createMatch, resetKickoff } from './world.js';

function setPlayer(state, team, slot, x, y, faceX = 1) {
  const p = state.players.find((q) => q.team === team && q.slot === slot);
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.faceX = faceX;
  p.faceY = 0;
  return p;
}

/** Mid-match spread: ball with the home forward near the away box, both
 *  teams in play, scoreboard reading 1–0 with 37 seconds left in the half. */
function stagePlay(state) {
  state.phase = 'play';
  state.phaseT = 0;
  state.half = 1;
  state.clock = 37;
  state.score = { home: 1, away: 0 };
  const cx = PITCH.x + PITCH.width / 2;
  const cy = PITCH.y + PITCH.height / 2;
  setPlayer(state, 'home', 0, PITCH.x + 34, cy, 1); // GK
  setPlayer(state, 'home', 1, 420, 210, 1);
  setPlayer(state, 'home', 2, 430, 540, 1);
  setPlayer(state, 'home', 3, 700, 300, 1);
  const fw = setPlayer(state, 'home', 4, 905, 380, 1);
  setPlayer(state, 'away', 0, PITCH.x + PITCH.width - 34, cy + 40, -1); // GK
  setPlayer(state, 'away', 1, 980, 250, -1);
  setPlayer(state, 'away', 2, 960, 500, -1);
  setPlayer(state, 'away', 3, 820, 300, -1);
  setPlayer(state, 'away', 4, 640, 470, -1);
  state.ball.owner = state.players.indexOf(fw);
  state.ball.x = fw.x + 20;
  state.ball.y = fw.y;
  state.ball.z = 0;
  state.controlledIndex = state.ball.owner;
  void cx;
}

/** Goal celebration: the ball is in the net, the banner is up, 2–1. */
function stageGoal(state) {
  stagePlay(state);
  state.score = { home: 2, away: 1 };
  state.phase = 'goal';
  state.phaseT = 0.9;
  state.lastScorer = 'home';
  state.ball.owner = null;
  state.ball.x = PITCH.x + PITCH.width - 6;
  state.ball.y = PITCH.y + PITCH.height / 2 - 20;
  state.ball.vx = 0;
  state.ball.vy = 0;
}

/** Full-time: the final whistle has gone, 3–2 to the Kites. */
function stageEnd(state) {
  state.phase = 'full';
  state.phaseT = 0;
  state.half = 2;
  state.clock = 0;
  state.score = { home: 3, away: 2 };
  resetKickoff(state, 'home');
  state.phase = 'full';
}

/** Kickoff: the title card over the opening formation. */
function stageStart(state) {
  resetKickoff(state, 'home');
  state.phase = 'title';
  state.phaseT = 0;
}

/** Build a fresh match staged for the named shot. Unknown names get 'play'. */
export function stageShot(name, seed = 1) {
  const state = createMatch(seed);
  if (name === 'start') stageStart(state);
  else if (name === 'goal') stageGoal(state);
  else if (name === 'end') stageEnd(state);
  else stagePlay(state);
  return state;
}
