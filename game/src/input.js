export const ACTION_SHOOT = 1;
export const ACTION_PASS = 2;
export const ACTION_PAUSE = 4;
export const ACTION_CONFIRM = 8;

export function createInput(target) {
  const held = {
    up: false,
    down: false,
    left: false,
    right: false
  };

  let pendingActions = 0;
  let lastPassTarget = null;

  function onKeyDown(e) {
    if (e.repeat) return;
    const k = e.code;
    if (k === 'KeyW' || k === 'ArrowUp') { held.up = true; e.preventDefault(); }
    else if (k === 'KeyS' || k === 'ArrowDown') { held.down = true; e.preventDefault(); }
    else if (k === 'KeyA' || k === 'ArrowLeft') { held.left = true; e.preventDefault(); }
    else if (k === 'KeyD' || k === 'ArrowRight') { held.right = true; e.preventDefault(); }
    else if (k === 'Space' || k === 'KeyJ') { pendingActions |= ACTION_SHOOT; e.preventDefault(); }
    else if (k === 'KeyX' || k === 'KeyK') { pendingActions |= ACTION_PASS; e.preventDefault(); }
    else if (k === 'KeyP' || k === 'Escape') { pendingActions |= ACTION_PAUSE; e.preventDefault(); }
    else if (k === 'Enter') { pendingActions |= ACTION_CONFIRM; e.preventDefault(); }
  }

  function onKeyUp(e) {
    const k = e.code;
    if (k === 'KeyW' || k === 'ArrowUp') { held.up = false; }
    else if (k === 'KeyS' || k === 'ArrowDown') { held.down = false; }
    else if (k === 'KeyA' || k === 'ArrowLeft') { held.left = false; }
    else if (k === 'KeyD' || k === 'ArrowRight') { held.right = false; }
  }

  function onBlur() {
    held.up = false;
    held.down = false;
    held.left = false;
    held.right = false;
  }

  function onPointerDown(e) {
    pendingActions |= ACTION_PASS;
    pendingActions |= ACTION_CONFIRM;

    if (target) {
      const rect = target.getBoundingClientRect();
      const clientX = e.clientX;
      const clientY = e.clientY;
      const scale = target.clientWidth / 1280;
      const x = (clientX - rect.left) / scale;
      const y = (clientY - rect.top) / scale;
      lastPassTarget = { x, y };
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  if (target) {
    target.addEventListener('pointerdown', onPointerDown);
  }

  return {
    direction() {
      let x = 0;
      let y = 0;
      if (held.left) x -= 1;
      if (held.right) x += 1;
      if (held.up) y -= 1;
      if (held.down) y += 1;

      if (x !== 0 && y !== 0) {
        x /= Math.SQRT2;
        y /= Math.SQRT2;
      }
      return { x, y };
    },
    takeActions() {
      const actions = pendingActions;
      pendingActions = 0;
      return actions;
    },
    passTarget() {
      return lastPassTarget;
    }
  };
}
