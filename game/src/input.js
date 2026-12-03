// input.js — keyboard and mouse, nothing else. Arrow keys or WASD
// drive; Enter/Space/click starts, restarts and confirms.

export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    clicked: false,
    clickX: 0,
    clickY: 0,
    pressed: new Set(),
  };
  const code = (e) => e.code;
  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(code(e));
    keys.add(code(e));
  });
  window.addEventListener("keyup", (e) => keys.delete(code(e)));
  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    input.clicked = true;
    input.clickX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.clickY = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  return input;
}

function held(input, ...codes) {
  return codes.some((c) => input.keys.has(c));
}

// {throttle, brake, steer} from the current keys, -1..1 each.
export function driveFromKeys(input) {
  return {
    throttle: held(input, "ArrowUp", "KeyW") ? 1 : 0,
    brake: held(input, "ArrowDown", "KeyS") ? 1 : 0,
    steer: (held(input, "ArrowLeft", "KeyA") ? -1 : 0) + (held(input, "ArrowRight", "KeyD") ? 1 : 0),
  };
}

export function confirmPressed(input) {
  const hit = input.pressed.has("Enter") || input.pressed.has("Space") || input.clicked;
  return hit;
}

export function endFrame(input) {
  input.pressed.clear();
  input.clicked = false;
}
