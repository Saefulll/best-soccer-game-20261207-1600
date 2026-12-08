// Team AI: every non-controlled player decides where to run and, with the
// ball, when to pass or shoot. Decisions tick every AI_TICK seconds; the
// sim still integrates movement at 60/s. Imports only the world's helpers.

import { AI_TICK, GOAL, PITCH, SHOOT } from './config.js';
import { clamp, dist, range } from './random.js';
import { ballOwner, formationPosition, goalCenter, nearestOpponent, nearestPlayer, openness, ownGoalCenter, passBall, shootBall } from './world.js';

/** The spot a player holds when their team is set: formation, shifted
 *  toward the ball so the team keeps its shape around the play. */
function shapeSpot(state, p) {
  const base = formationPosition(p.team, p.slot, state.attackDir[p.team]);
  const ball = state.ball;
  const shift = p.role === 'GK' ? 0 : 0.22;
  return {
    x: clamp(base.x + (ball.x - base.x) * shift, PITCH.x + 20, PITCH.x + PITCH.width - 20),
    y: clamp(base.y + (ball.y - base.y) * shift, PITCH.y + 20, PITCH.y + PITCH.height - 20),
  };
}

function moveToward(p, tx, ty, sprint = false) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) {
    p.moveX = 0;
    p.moveY = 0;
  } else {
    p.moveX = dx / len;
    p.moveY = dy / len;
  }
  p.sprinting = sprint && len > 60;
}

function choosePassTarget(state, carrier) {
  const mates = state.players
    .map((p, i) => ({ p, i }))
    .filter(({ p, i }) => p.team === carrier.team && i !== state.ball.owner);
  let best = null;
  let bestScore = -Infinity;
  for (const { p, i } of mates) {
    const forward = ((p.x - carrier.x) * state.attackDir[carrier.team]) / PITCH.width;
    const score = openness(state, p) / 150 + forward * 1.5 + (p.role === 'FW' ? 0.3 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

function shootAtGoal(state, carrier, rng) {
  const goal = goalCenter(carrier.team, state.attackDir[carrier.team]);
  const cy = PITCH.y + PITCH.height / 2;
  // Aim at the far post from the carrier's angle, with a little error.
  const farY = carrier.y < cy ? cy + GOAL.mouth / 2 - 22 : cy - GOAL.mouth / 2 + 22;
  const aimY = goal.y + (farY - goal.y) * 0.7 + range(rng, -28, 28);
  const d = dist(carrier.x, carrier.y, goal.x, goal.y);
  const power = clamp(0.55 + d / 700, 0.55, 1);
  shootBall(state, goal.x, aimY, power);
}

function decideCarrier(state, p, rng) {
  const goal = goalCenter(p.team, state.attackDir[p.team]);
  const dGoal = dist(p.x, p.y, goal.x, goal.y);
  const pressed = nearestOpponent(state, p, 42).index !== null;
  // Goalkeepers with the ball play it out quickly, never dribble.
  if (p.role === 'GK') {
    if (p.holdT > 0.5) {
      const to = choosePassTarget(state, p);
      if (to !== null) passBall(state, to);
    }
    return;
  }
  // Shoot when in range and the lane is there — but not while pressed
  // unless very close; a pressed carrier plays the pass instead.
  if (dGoal < 260 && p.holdT > 0.25) {
    const gk = state.players.find((q) => q.team !== p.team && q.role === 'GK');
    const gkDist = gk ? dist(gk.x, gk.y, goal.x, goal.y) : 999;
    if ((gkDist > 45 || dGoal < 170 || rng() < 0.3) && (!pressed || dGoal < 170)) {
      shootAtGoal(state, p, rng);
      return;
    }
  }
  // Pressed, or held it too long: pass to the most open mate.
  if ((pressed && p.holdT > 0.35) || p.holdT > 3.5) {
    const to = choosePassTarget(state, p);
    if (to !== null) {
      passBall(state, to);
      return;
    }
  }
  // Otherwise dribble at the goal, drifting sideways to open a lane.
  const drift = Math.sin(state.time * 1.7 + p.slot * 2.1) * 0.35;
  const tx = goal.x;
  const ty = clamp(p.y + drift * 120, PITCH.y + 30, PITCH.y + PITCH.height - 30);
  moveToward(p, tx, ty, dGoal > 260);
}

function decideOffBall(state, p, rng) {
  const ball = state.ball;
  const owner = ballOwner(state);
  const myBall = owner && owner.team === p.team;
  if (p.role === 'GK') {
    const own = ownGoalCenter(p.team, state.attackDir[p.team]);
    // A slow loose ball near the goal is the keeper's to collect. A FAST
    // ball is a shot: never chase where it is now (it outruns the keeper
    // sideways) — the intercept below cuts across to where it will arrive.
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const looseNear = ball.owner === null && ballSpeed < 350 && dist(ball.x, ball.y, own.x, own.y) < 190;
    if (looseNear) {
      moveToward(p, ball.x, ball.y, true);
      return;
    }
    // Track the ball along the line, a step INSIDE the pitch — standing
    // behind the line lets a block push the ball over it for an own goal —
    // and when a fast ball is coming at the goal, cut across to where it
    // will arrive (its projected y at the goal line), not where it is now.
    const out = 10;
    const gx = own.x + (state.attackDir[p.team] === 1 ? out : -out);
    let gy = clamp(ball.y, PITCH.y + PITCH.height / 2 - GOAL.mouth / 2 + 8, PITCH.y + PITCH.height / 2 + GOAL.mouth / 2 - 8);
    let sprint = false;
    if (ball.owner === null) {
      const towardGoal = (own.x - ball.x) * Math.sign(ball.vx) > 0;
      const dGoal = Math.abs(ball.x - own.x);
      if (towardGoal && dGoal < 380 && Math.abs(ball.vx) > 200) {
        const t = dGoal / Math.abs(ball.vx);
        const projectedY = ball.y + ball.vy * t;
        gy = clamp(projectedY, PITCH.y + PITCH.height / 2 - GOAL.mouth / 2 + 10, PITCH.y + PITCH.height / 2 + GOAL.mouth / 2 - 10);
        sprint = true;
      }
    }
    moveToward(p, gx, gy, sprint);
    return;
  }
  if (ball.owner === null) {
    // Loose ball: the nearest of my team chases it, the rest hold shape.
    const near = nearestPlayer(state, ball.x, ball.y, p.team);
    if (near.index === state.players.indexOf(p)) {
      moveToward(p, ball.x, ball.y, true);
    } else {
      const spot = shapeSpot(state, p);
      moveToward(p, spot.x, spot.y);
    }
    return;
  }
  if (myBall) {
    // Support the carrier: spread into space ahead of the ball.
    const spot = shapeSpot(state, p);
    const ahead = 60 * state.attackDir[p.team];
    moveToward(p, clamp(spot.x + ahead, PITCH.x + 20, PITCH.x + PITCH.width - 20), spot.y);
    return;
  }
  // Defending: the nearest presses the carrier, the rest fall goal-side.
  // The presser cuts the lane to the goal, not the carrier's heels: a
  // carrier running at full speed is never caught from behind.
  const carrierPos = { x: ball.x, y: ball.y };
  const near = nearestPlayer(state, ball.x, ball.y, p.team);
  if (near.index === state.players.indexOf(p)) {
    const carrier = ballOwner(state);
    const goal = goalCenter(carrier.team, state.attackDir[carrier.team]);
    const gx2 = goal.x - carrier.x;
    const gy2 = goal.y - carrier.y;
    const gl = Math.hypot(gx2, gy2) || 1;
    moveToward(p, carrier.x + (gx2 / gl) * 35, carrier.y + (gy2 / gl) * 35, true);
  } else {
    const spot = shapeSpot(state, p);
    const own = ownGoalCenter(p.team, state.attackDir[p.team]);
    const gx = spot.x + (own.x - spot.x) * 0.25;
    moveToward(p, gx, spot.y);
  }
}

/** Decide for every player except the human-controlled one. Call once per
 *  fixed step; each player re-decides only when its aiT timer expires. */
export function updateAI(state, dt) {
  const owner = ballOwner(state);
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (i === state.controlledIndex) continue;
    p.aiT -= dt;
    if (p.aiT > 0) continue;
    p.aiT = AI_TICK + state.rng() * 0.05;
    if (owner && state.ball.owner === i) decideCarrier(state, p, state.rng);
    else decideOffBall(state, p, state.rng);
  }
}
