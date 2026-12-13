// Lanternfin Bay — keyboard and mouse input. Holding Space or the mouse button charges a
// cast in aim, strikes on a bite, and reels during a fight: one honest verb, three moments.
// One-shot presses (start, pause, spot changes, shop keys) are queued as flags and taken
// once by the loop, so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SPOT_1 = 4;
export const ACTION_SPOT_2 = 8;
export const ACTION_SPOT_3 = 16;
export const ACTION_CANCEL = 32;

const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SPOTS = new Map([['Digit1', ACTION_SPOT_1], ['Digit2', ACTION_SPOT_2], ['Digit3', ACTION_SPOT_3]]);
const CANCEL = new Set(['KeyR']);

export function createInput(canvas) {
  let held = false;
  let heldKey = false;
  let heldMouse = false;
  let actions = 0;
  let mouseX = 640;
  let mouseY = 360;
  let clicks = [];

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      if (!event.repeat) { heldKey = true; }
      event.preventDefault();
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SPOTS.has(event.code)) {
      if (!event.repeat) actions |= SPOTS.get(event.code);
    } else if (CANCEL.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CANCEL;
    }
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') heldKey = false;
  });
  window.addEventListener('blur', () => { heldKey = false; heldMouse = false; });

  function toLocal(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    mouseY = ((event.clientY - rect.top) / rect.height) * 720;
  }

  canvas.addEventListener('pointermove', toLocal);
  canvas.addEventListener('pointerdown', (event) => {
    toLocal(event);
    heldMouse = true;
    clicks.push({ x: mouseX, y: mouseY });
  });
  window.addEventListener('pointerup', () => { heldMouse = false; });

  return {
    /** True while the player holds Space or the mouse button: charge / strike / reel. */
    holding() {
      held = heldKey || heldMouse;
      return held;
    },
    /** Consume the held state edge: returns 'down' | 'up' | null since the last call. */
    takeHoldEdge(wasHeld) {
      const now = heldKey || heldMouse;
      if (now && !wasHeld) return 'down';
      if (!now && wasHeld) return 'up';
      return null;
    },
    mouse() { return { x: mouseX, y: mouseY }; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
  };
}
