// Keyboard and mouse state, in the game's own logical coordinates.
// The renderer converts a pointer position into the 1280x720 playfield.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    // Movement vector from WASD / arrow keys, normalised, in playfield axes.
    moveX: 0,
    moveY: 0,
    sprint: false,
    // Pointer in logical playfield coordinates (null until the mouse moves).
    mouseX: null,
    mouseY: null,
    // Set true for one frame when the player clicks / taps.
    clicked: false,
    clickX: 0,
    clickY: 0,
    // Edge-triggered action keys, consumed by the game loop each step.
    pressed: new Set(),
  };

  const updateMove = () => {
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    const up = keys.has('ArrowUp') || keys.has('KeyW');
    const down = keys.has('ArrowDown') || keys.has('KeyS');
    let x = (right ? 1 : 0) - (left ? 1 : 0);
    let y = (down ? 1 : 0) - (up ? 1 : 0);
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    input.moveX = x;
    input.moveY = y;
    input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  };

  const toLogical = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      keys.add(e.code);
      input.pressed.add(e.code);
    }
    updateMove();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    updateMove();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    updateMove();
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = toLogical(e.clientX, e.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toLogical(e.clientX, e.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.clicked = true;
    input.clickX = p.x;
    input.clickY = p.y;
  });

  input.endStep = () => {
    input.pressed.clear();
    input.clicked = false;
  };
  return input;
}
