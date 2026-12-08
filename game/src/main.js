// Boot, fixed-step loop, and the screens between matches.
// With ?shot=start|play|goal|end the page renders one staged frame and
// stops, so screenshots are deterministic.

import { STEP, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { updateAI } from './ai.js';
import { drawGame } from './render.js';
import { createMatch, stepMatch } from './world.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1');
const shotName = params.get('shot');
const audio = createAudio();
const input = createInput(canvas);

// Exposed for headless checks (CDP Runtime.evaluate can read it).
window.__game = null;

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const scale = Math.min(w / VIEW.width, h / VIEW.height) * dpr;
  const ox = (w * dpr - VIEW.width * scale) / 2;
  const oy = (h * dpr - VIEW.height * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  ctx.fillStyle = '#0b0f14';
  ctx.fillRect(0, 0, w, h);
}

window.addEventListener('resize', fitCanvas);
fitCanvas();

let state;
if (shotName) {
  // Screenshot mode: one staged frame, no loop, no audio.
  state = stageShot(shotName, seed);
  window.__game = state;
  drawGame(ctx, state);
} else {
  state = createMatch(seed);
  window.__game = state;
  let last = performance.now();
  let acc = 0;

  const playSounds = () => {
    for (const e of state.events) {
      if (e.type === 'kick') audio.kick(e.power ?? 0.7);
      else if (e.type === 'goal') audio.cheer();
      else if (e.type === 'whistle') audio.whistle(e.long);
      else if (e.type === 'post') audio.post();
    }
  };

  const frame = (now) => {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    if (state.paused) {
      drawGame(ctx, state);
      input.endStep();
      return;
    }
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      // Screen-level keys.
      if (state.phase === 'title' && (input.pressed.has('Enter') || input.clicked)) {
        audio.unlock();
        state.phase = 'play';
        state.phaseT = 0;
        state.events.push({ type: 'whistle', long: false });
      } else if (state.phase === 'full' && input.pressed.has('KeyR')) {
        state = createMatch(seed);
        window.__game = state;
      }
      if (input.pressed.has('KeyP') && state.phase === 'play') state.paused = true;
      if (input.pressed.has('KeyM')) audio.toggleMute();
      if (input.clicked) audio.unlock();
      if (state.phase === 'play' && !state.paused) {
        const human = {
          moveX: input.moveX,
          moveY: input.moveY,
          sprint: input.sprint,
          pass: input.pressed.has('Space'),
          shoot: input.pressed.has('KeyK') || input.clicked,
          shootX: input.clicked ? input.clickX : undefined,
          shootY: input.clicked ? input.clickY : undefined,
        };
        updateAI(state, STEP);
        stepMatch(state, human, STEP);
        playSounds();
      } else {
        // Goal / half-time / full-time: the world still advances its timers.
        updateAI(state, STEP);
        stepMatch(state, { moveX: 0, moveY: 0, sprint: false, pass: false, shoot: false }, STEP);
        playSounds();
      }
      input.endStep();
    }
    drawGame(ctx, state);
  };
  requestAnimationFrame(frame);
}
