// Keyboard and mouse: arrows fly, W/S work the throttle, mouse can steer too.

export function createInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false, down: false };

  const actionKeys = {
    Enter: 'confirm', KeyH: 'help', KeyM: 'mute', KeyR: 'restart',
    KeyC: 'camera', KeyG: 'gear', KeyF: 'flaps', KeyX: 'drop',
    KeyP: 'pause', Escape: 'back', Digit1: 'mission1', Digit2: 'mission2',
    Digit3: 'mission3',
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat && actionKeys[e.code]) onAction(actionKeys[e.code]);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    mouse.active = mouse.down;
  });
  canvas.addEventListener('pointerdown', (e) => {
    mouse.down = true; mouse.active = true;
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    onAction('click');
  });
  window.addEventListener('pointerup', () => { mouse.down = false; mouse.active = false; });

  const held = (...codes) => codes.some((c) => keys.has(c));

  return {
    // One frame of flight controls, keyboard first, held mouse as a stick.
    controls() {
      let pitch = (held('ArrowUp') ? 1 : 0) - (held('ArrowDown') ? 1 : 0);
      let roll = (held('ArrowRight', 'KeyD') ? 1 : 0) - (held('ArrowLeft', 'KeyA') ? 1 : 0);
      if (mouse.active && pitch === 0 && roll === 0) {
        pitch = Math.max(-1, Math.min(1, -mouse.y * 1.5));
        roll = Math.max(-1, Math.min(1, mouse.x * 1.5));
      }
      return {
        pitch,
        roll,
        throttleDelta: (held('KeyW', 'ShiftLeft', 'ShiftRight') ? 1 : 0)
                     - (held('KeyS') ? 1 : 0),
        boost: held('Space'),
      };
    },
    anyKey: () => keys.size > 0,
  };
}
