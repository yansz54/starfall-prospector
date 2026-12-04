// STARFALL PROSPECTOR — input.js
// Keyboard and mouse, the two ways the game is played. WASD or arrows thrust,
// Space brakes, E interacts (mine / survey / dock / collect), F scans, M opens the
// star map, U mutes, Esc closes panels. Clicking a planet sets a nav target;
// clicking a dock button runs it.

export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    brake: false, interact: false, scan: false,
    mouseX: 0, mouseY: 0, clicked: null, // {x, y} consumed by the game each frame
    pressed: {}, // edge-triggered keys, consumed by the game each frame
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'brake',
  KeyE: 'interact',
  KeyF: 'scan',
};

export function bindInput(input, canvas, onKey) {
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    const action = KEYMAP[e.code];
    if (action) input[action] = true;
    if (!e.repeat) {
      input.pressed[e.code] = true;
      if (onKey) onKey(e.code);
    }
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) input[action] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.clicked = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Clear the edge-triggered state after each frame's update.
export function endFrameInput(input) {
  input.pressed = {};
  input.clicked = null;
}
