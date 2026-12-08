// Keyboard and mouse for Nova Drift Pinball. The game reads held state every
// step; discrete actions (start, pause, mute, nudge) are queued and taken once.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_NUDGE = 8;

export function createInput(canvas, onFirstGesture) {
  const held = { left: false, right: false, launch: false };
  let actions = 0;
  let gestureSeen = false;

  function gesture() {
    if (gestureSeen) return;
    gestureSeen = true;
    if (onFirstGesture) onFirstGesture();
  }

  const LEFT_KEYS = new Set(['KeyZ', 'ArrowLeft', 'ShiftLeft', 'KeyA']);
  const RIGHT_KEYS = new Set(['Slash', 'ArrowRight', 'ShiftRight', 'KeyL']);

  window.addEventListener('keydown', (event) => {
    gesture();
    if (event.repeat) {
      if (event.code === 'Space') event.preventDefault();
      return;
    }
    if (LEFT_KEYS.has(event.code)) held.left = true;
    else if (RIGHT_KEYS.has(event.code)) held.right = true;
    else if (event.code === 'Space') {
      held.launch = true;
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyM') actions |= ACTION_MUTE;
    else if (event.code === 'KeyN') actions |= ACTION_NUDGE;
    else if (event.code === 'Enter') actions |= ACTION_CONFIRM;
  });

  window.addEventListener('keyup', (event) => {
    if (LEFT_KEYS.has(event.code)) held.left = false;
    else if (RIGHT_KEYS.has(event.code)) held.right = false;
    else if (event.code === 'Space') held.launch = false;
  });

  // Mouse (and touch): the half of the screen you press is the flipper you get.
  // Pressing in the plunger lane charges the plunger instead.
  function pointerSide(event) {
    const rect = canvas.getBoundingClientRect();
    return (event.clientX - rect.left) / rect.width;
  }

  canvas.addEventListener('pointerdown', (event) => {
    gesture();
    const side = pointerSide(event);
    if (side > 0.86) {
      held.launch = true;
    } else if (side < 0.5) {
      held.left = true;
    } else {
      held.right = true;
    }
    actions |= ACTION_CONFIRM;
    event.preventDefault();
  });

  const releasePointer = (event) => {
    const side = pointerSide(event);
    if (side > 0.86) held.launch = false;
    else if (side < 0.5) held.left = false;
    else held.right = false;
  };
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('pointerleave', releasePointer);

  return {
    get leftHeld() {
      return held.left;
    },
    get rightHeld() {
      return held.right;
    },
    get launchHeld() {
      return held.launch;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
