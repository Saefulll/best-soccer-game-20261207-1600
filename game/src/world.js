// The match simulation: pure state and fixed-step updates, no DOM, no canvas.
// Node can import this file to play-test a whole match headlessly.
// AI decisions live in ai.js; this file owns physics, possession, goals and
// the clock. The renderer (render.js) only reads the state.

import { BALL, FORMATION, GOAL, GOAL_PAUSE, HALF_PAUSE, HALF_SECONDS, PASS, PITCH, PLAYER, SHOOT, STEP, TEAMS } from './config.js';
import { clamp, dist, makeRng } from './random.js';

export const PHASES = ['title', 'play', 'goal', 'half', 'full'];

/** Formation slot of a player, mirrored by the team's attack direction. */
export function formationPosition(teamKey, slot, attackDir) {
  const f = FORMATION[slot];
  const fx = attackDir === 1 ? f.x : 1 - f.x;
  return {
    x: PITCH.x + fx * PITCH.width,
    y: PITCH.y + f.y * PITCH.height,
  };
}

export function goalCenter(teamKey, attackDir) {
  // The goal the team attacks: its centre, on the pitch edge.
  const x = attackDir === 1 ? PITCH.x + PITCH.width : PITCH.x;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

export function ownGoalCenter(teamKey, attackDir) {
  const x = attackDir === 1 ? PITCH.x : PITCH.x + PITCH.width;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

export function createMatch(seed = 1) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng,
    phase: 'title',
    phaseT: 0,
    paused: false,
    half: 1,
    clock: HALF_SECONDS,
    score: { home: 0, away: 0 },
    lastScorer: null,
    attackDir: { home: 1, away: -1 },
    kickoffTeam: 'home',
    controlledIndex: 3, // a home midfielder, until the ball decides otherwise
    ball: { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, owner: null, freeT: 0, intended: null, deflectT: 0 },
    stealClock: 0, // pressure timer: a defender glued to the carrier wins it
    players: [],
    events: [],
    time: 0,
  };
  for (const teamKey of ['home', 'away']) {
    for (let i = 0; i < 5; i++) {
      state.players.push({
        team: teamKey,
        role: FORMATION[i].role,
        slot: i,
        x: 0, y: 0, vx: 0, vy: 0,
        faceX: teamKey === 'home' ? 1 : -1, faceY: 0,
        stamina: PLAYER.staminaMax,
        sprinting: false,
        moveX: 0, moveY: 0,
        tx: 0, ty: 0, // AI target
        aiT: rng() * 0.12,
        holdT: 0, // seconds this player has held the ball
      });
    }
  }
  resetKickoff(state, 'home');
  return state;
}

/** Put both teams in formation and the ball at the centre spot. */
export function resetKickoff(state, kickoffTeam) {
  state.kickoffTeam = kickoffTeam;
  for (const p of state.players) {
    const pos = formationPosition(p.team, p.slot, state.attackDir[p.team]);
    p.x = pos.x;
    p.y = pos.y;
    p.vx = 0;
    p.vy = 0;
    p.moveX = 0;
    p.moveY = 0;
    p.holdT = 0;
    p.faceX = state.attackDir[p.team];
    p.faceY = 0;
    p.tx = pos.x;
    p.ty = pos.y;
  }
  // The kickoff team's forward takes the ball at the centre spot.
  const kicker = state.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  kicker.x = PITCH.x + PITCH.width / 2;
  kicker.y = PITCH.y + PITCH.height / 2;
  kicker.faceX = state.attackDir[kickoffTeam];
  state.ball.x = kicker.x + state.attackDir[kickoffTeam] * BALL.dribbleOffset;
  state.ball.y = kicker.y;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.owner = state.players.indexOf(kicker);
  state.ball.freeT = 0;
  state.ball.intended = null;
  state.ball.deflectT = 0;
  state.controlledIndex = state.ball.owner;
}

export function ballOwner(state) {
  return state.ball.owner === null ? null : state.players[state.ball.owner];
}

export function nearestPlayer(state, x, y, teamKey = null) {
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (teamKey && p.team !== teamKey) continue;
    const d = dist(x, y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: bestD };
}

export function nearestOpponent(state, player, maxDist = Infinity) {
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.team === player.team) continue;
    const d = dist(player.x, player.y, p.x, p.y);
    if (d < bestD && d <= maxDist) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: bestD };
}

/** How open a player is: distance to the nearest opponent. */
export function openness(state, player) {
  return nearestOpponent(state, player).dist;
}

/** Pass the ball from its owner toward a teammate, with a lead on the run. */
export function passBall(state, toIndex, speed = PASS.speed) {
  const owner = ballOwner(state);
  if (!owner) return false;
  const to = state.players[toIndex];
  if (!to || to.team !== owner.team) return false;
  const dx = to.x + to.vx * PASS.lead - state.ball.x;
  const dy = to.y + to.vy * PASS.lead - state.ball.y;
  const len = Math.hypot(dx, dy) || 1;
  state.ball.vx = (dx / len) * speed;
  state.ball.vy = (dy / len) * speed;
  state.ball.vz = 0;
  state.ball.owner = null;
  state.ball.freeT = 0;
  state.ball.intended = toIndex; // the receiver traps it at any speed
  state.stealClock = 0;
  state.events.push({ type: 'kick', power: 0.5 });
  return true;
}

/** Shoot at a point (a goal mouth, or where the mouse clicked). */
export function shootBall(state, targetX, targetY, power = 1) {
  const owner = ballOwner(state);
  if (!owner) return false;
  const dx = targetX - state.ball.x;
  const dy = targetY - state.ball.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = SHOOT.minSpeed + (SHOOT.maxSpeed - SHOOT.minSpeed) * power;
  state.ball.vx = (dx / len) * speed;
  state.ball.vy = (dy / len) * speed;
  // A shot rises: the render lifts the ball while z > 0. The rise is kept
  // low enough that the ball is under the bar (z < 30) when it reaches the
  // goal line from any realistic shooting distance.
  state.ball.vz = 80 + power * 80;
  state.ball.z = 1;
  state.ball.owner = null;
  state.ball.freeT = 0;
  state.ball.intended = null; // nobody traps a shot; it must beat the keeper
  state.stealClock = 0;
  state.events.push({ type: 'kick', power });
  return true;
}

function goalScored(state, teamKey) {
  state.score[teamKey] += 1;
  state.lastScorer = teamKey;
  state.phase = 'goal';
  state.phaseT = 0;
  state.events.push({ type: 'goal', team: teamKey });
  state.ball.vx = 0;
  state.ball.vy = 0;
}

function endHalf(state) {
  if (state.half === 1) {
    state.phase = 'half';
    state.phaseT = 0;
    state.events.push({ type: 'whistle', long: false });
  } else {
    state.phase = 'full';
    state.phaseT = 0;
    state.events.push({ type: 'whistle', long: true });
    state.events.push({ type: 'fulltime' });
  }
}

/** Pick who the human controls: the carrier when home has the ball, else the
 *  home player nearest the ball (sticky: keep the current one while close). */
export function updateControlled(state) {
  const owner = ballOwner(state);
  if (owner && owner.team === 'home') {
    state.controlledIndex = state.ball.owner;
    return;
  }
  const cur = state.players[state.controlledIndex];
  const near = nearestPlayer(state, state.ball.x, state.ball.y, 'home');
  if (!cur || cur.team !== 'home') {
    state.controlledIndex = near.index;
    return;
  }
  const curD = dist(state.ball.x, state.ball.y, cur.x, cur.y);
  if (near.index !== state.controlledIndex && near.dist < curD - 50) {
    state.controlledIndex = near.index;
  }
}

/**
 * One fixed step of the match.
 * human: { moveX, moveY, sprint, pass, shoot, shootX, shootY } — pass/shoot
 * are edge-triggered (true for one step). dt is STEP in real play; the
 * headless test passes the same value.
 */
export function stepMatch(state, human, dt = STEP) {
  state.time += dt;
  state.events.length = 0;
  state.phaseT += dt;

  if (state.phase === 'goal' && state.phaseT >= GOAL_PAUSE) {
    const conceding = state.lastScorer === 'home' ? 'away' : 'home';
    resetKickoff(state, conceding);
    state.phase = 'play';
    state.phaseT = 0;
    return;
  }
  if (state.phase === 'half' && state.phaseT >= HALF_PAUSE) {
    state.half = 2;
    state.clock = HALF_SECONDS;
    state.attackDir.home = -1;
    state.attackDir.away = 1;
    resetKickoff(state, 'away');
    state.phase = 'play';
    state.phaseT = 0;
    return;
  }
  if (state.phase !== 'play') return;

  // --- clock ---
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    endHalf(state);
    return;
  }

  const ball = state.ball;
  const owner = ballOwner(state);

  // --- human actions (only the controlled player, only with the ball) ---
  const ctrl = state.players[state.controlledIndex];
  if (owner === ctrl && human) {
    if (human.pass) {
      const mates = state.players
        .map((p, i) => ({ p, i }))
        .filter(({ p, i }) => p.team === 'home' && i !== state.ball.owner);
      let best = null;
      let bestScore = -Infinity;
      for (const { p, i } of mates) {
        const dx = p.x - state.ball.x;
        const dy = p.y - state.ball.y;
        const len = Math.hypot(dx, dy) || 1;
        // Prefer the teammate in the direction the player is moving (or
        // facing), who is open, and who is further up the pitch.
        const dirX = human.moveX || ctrl.faceX;
        const dirY = human.moveY || ctrl.faceY;
        const align = (dx * dirX + dy * dirY) / len;
        const forward = ((p.x - state.ball.x) * state.attackDir.home) / PITCH.width;
        const score = align * 2 + openness(state, p) / 200 + forward;
        if (score > bestScore) {
          bestScore = score;
          best = i;
        }
      }
      if (best !== null) passBall(state, best);
    } else if (human.shoot) {
      const tx = human.shootX ?? goalCenter('home', state.attackDir.home).x;
      const ty = human.shootY ?? goalCenter('home', state.attackDir.home).y;
      shootBall(state, tx, ty, 0.9);
    }
  }

  // --- player movement ---
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    const isCtrl = i === state.controlledIndex;
    let mx = 0;
    let my = 0;
    let sprint = false;
    if (isCtrl && human) {
      mx = human.moveX;
      my = human.moveY;
      sprint = human.sprint;
    } else {
      mx = p.moveX;
      my = p.moveY;
      sprint = p.sprinting;
    }
    const wantSprint = sprint && p.stamina > PLAYER.staminaFloor;
    p.sprinting = wantSprint;
    // The carrier dribbles slower than a free runner: dribbling a ball is
    // slower than running, and it lets a defender actually catch up.
    const speedMul = state.ball.owner === i ? 0.85 : 1;
    const speed = (wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * speedMul;
    const tx = mx * speed;
    const ty = my * speed;
    p.vx += clamp(tx - p.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
    p.vy += clamp(ty - p.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
    p.x = clamp(p.x + p.vx * dt, PITCH.x - 8, PITCH.x + PITCH.width + 8);
    p.y = clamp(p.y + p.vy * dt, PITCH.y - 8, PITCH.y + PITCH.height + 8);
    if (Math.hypot(p.vx, p.vy) > 30) {
      const len = Math.hypot(p.vx, p.vy);
      p.faceX = p.vx / len;
      p.faceY = p.vy / len;
    }
    // Stamina: sprinting drains it, anything else recovers it.
    p.stamina = clamp(
      p.stamina + (wantSprint ? -PLAYER.staminaDrain : PLAYER.staminaRegen) * dt,
      0, PLAYER.staminaMax,
    );
    if (state.ball.owner === i) p.holdT += dt;
    else p.holdT = 0;
  }

  // --- tackling: a defender glued to the carrier for a moment wins it.
  // Goalkeepers are never tackled: they play it out at once, and losing
  // the ball in their own box to a tackle is a cheap goal, not a play.
  if (state.ball.owner !== null) {
    const carrier = state.players[state.ball.owner];
    if (carrier.role !== 'GK' && carrier.holdT > 0.5) {
      const opp = nearestOpponent(state, carrier, PLAYER.tackleRadius);
      if (opp.index !== null) {
        state.stealClock += dt;
        if (state.stealClock > 0.45) {
          state.stealClock = 0;
          if (state.rng() < 0.55) {
            state.ball.owner = opp.index;
            state.ball.freeT = 0;
            state.ball.intended = null;
            carrier.holdT = 0;
            state.players[opp.index].holdT = 0;
            state.events.push({ type: 'kick', power: 0.3 });
            updateControlled(state);
          }
        }
      } else {
        state.stealClock = 0;
      }
    }
  }

  // --- ball ---
  if (state.ball.owner !== null) {
    const carrier = state.players[state.ball.owner];
    ball.x = carrier.x + carrier.faceX * BALL.dribbleOffset;
    ball.y = carrier.y + carrier.faceY * BALL.dribbleOffset;
    ball.vx = carrier.vx;
    ball.vy = carrier.vy;
    ball.z = 0;
    ball.vz = 0;
    ball.freeT = 0;
  } else {
    ball.freeT += dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z = Math.max(0, ball.z + ball.vz * dt);
    ball.vz -= 520 * dt; // gravity on the shot's rise
    ball.vx *= Math.pow(BALL.friction, dt / STEP);
    ball.vy *= Math.pow(BALL.friction, dt / STEP);
    const cx = PITCH.x + PITCH.width / 2;
    const cy = PITCH.y + PITCH.height / 2;
    const top = cy - GOAL.mouth / 2;
    const bottom = cy + GOAL.mouth / 2;
    const inMouth = ball.y > top && ball.y < bottom;
    const lowEnough = ball.z < 30;
    // Left goal line: the away team's goal is on the left in half 1.
    if (ball.x - BALL.radius <= PITCH.x) {
      if (inMouth && lowEnough) {
        goalScored(state, state.attackDir.home === 1 ? 'away' : 'home');
        return;
      }
      if (inMouth && !lowEnough) {
        // Over the bar: bounce back in.
        ball.x = PITCH.x + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.6;
      } else if (Math.abs(ball.y - top) < 14 || Math.abs(ball.y - bottom) < 14) {
        // Off the post.
        ball.x = PITCH.x + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.55;
        ball.vy = -ball.vy * 0.5;
        state.events.push({ type: 'post' });
      } else {
        ball.x = PITCH.x + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.55;
      }
    }
    if (ball.x + BALL.radius >= PITCH.x + PITCH.width) {
      if (inMouth && lowEnough) {
        goalScored(state, state.attackDir.home === 1 ? 'home' : 'away');
        return;
      }
      if (inMouth && !lowEnough) {
        ball.x = PITCH.x + PITCH.width - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.6;
      } else if (Math.abs(ball.y - top) < 14 || Math.abs(ball.y - bottom) < 14) {
        ball.x = PITCH.x + PITCH.width - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.55;
        ball.vy = -ball.vy * 0.5;
        state.events.push({ type: 'post' });
      } else {
        ball.x = PITCH.x + PITCH.width - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.55;
      }
    }
    if (ball.y - BALL.radius <= PITCH.y) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.55;
    }
    if (ball.y + BALL.radius >= PITCH.y + PITCH.height) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }
    if (ball.deflectT > 0) ball.deflectT -= dt;
    // A loose ball, close to the ground, is settled three ways:
    // 1) its intended receiver traps a pass at any speed, at once;
    // 2) anyone else traps a slow ball, once it has travelled a moment;
    // 3) a fast ball hitting a player is blocked (deflected), never caught.
    // The old code gated all three on the travel timer, so a shot crossed
    // the line before anyone could touch it.
    if (ball.owner === null && ball.z < 24) {
      const speed = Math.hypot(ball.vx, ball.vy);
      let taken = false;
      const intended = state.ball.intended;
      if (intended !== null) {
        const ip = state.players[intended];
        if (ip && dist(ball.x, ball.y, ip.x, ip.y) < BALL.controlRadius + 8) {
          state.ball.owner = intended;
          taken = true;
        }
      }
      if (!taken && ball.freeT > BALL.stealCooldown) {
        const near = nearestPlayer(state, ball.x, ball.y);
        if (near.dist < BALL.controlRadius && speed < 400) {
          state.ball.owner = near.index;
          taken = true;
        }
      }
      // A fast ball hitting a player is blocked. A goalkeeper CATCHES most
      // shots (then passes out) and only parries the very fastest ones,
      // wide toward the touchline — parrying straight back into the box
      // just hands the rebound to an attacker for a tap-in.
      if (!taken && speed >= 400 && ball.deflectT <= 0) {
        const near = nearestPlayer(state, ball.x, ball.y);
        const nearPlayer = state.players[near.index];
        const blockR = nearPlayer.role === 'GK' ? 26 : 15;
        if (near.dist < blockR) {
          const p = nearPlayer;
          if (p.role === 'GK' && speed < 750) {
            state.ball.owner = near.index;
            state.ball.vx = 0;
            state.ball.vy = 0;
            state.ball.z = 0;
            state.ball.vz = 0;
            state.ball.intended = null;
            p.holdT = 0;
            state.events.push({ type: 'kick', power: 0.2 });
            taken = true;
            updateControlled(state);
          } else {
            let nx = ball.x - p.x;
            let ny = ball.y - p.y;
            const nl = Math.hypot(nx, ny) || 1;
            nx /= nl;
            ny /= nl;
            const dot = ball.vx * nx + ball.vy * ny;
            if (dot < 0) {
              ball.vx = (ball.vx - 2 * dot * nx) * 0.6;
              ball.vy = (ball.vy - 2 * dot * ny) * 0.6;
              // Push the rebound wide toward the nearer touchline: a
              // block that drops the ball at an attacker's feet in front
              // of goal is just a delayed tap-in.
              ball.vy += (ball.y > PITCH.y + PITCH.height / 2 ? 1 : -1) * 160;
              ball.x = p.x + nx * 17;
              ball.y = p.y + ny * 17;
              ball.deflectT = 0.25;
              state.events.push({ type: 'kick', power: 0.4 });
            }
          }
        }
      }
      if (taken) {
        state.ball.vx = 0;
        state.ball.vy = 0;
        state.ball.z = 0;
        state.ball.vz = 0;
        state.ball.intended = null;
        state.stealClock = 0;
        updateControlled(state);
      }
    }
  }
  updateControlled(state);
}
