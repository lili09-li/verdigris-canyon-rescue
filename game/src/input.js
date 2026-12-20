// Keyboard and mouse input. Keys map to helicopter controls; the mouse
// wheel trims collective and dragging banks the aircraft for mouse pilots.
export function createInput(canvas, hooks) {
  const input = {
    pitchDown: false, pitchUp: false, rollLeft: false, rollRight: false,
    collectiveUp: false, collectiveDown: false, yawLeft: false, yawRight: false,
    wheel: 0, mouseRoll: 0,
  };
  const keyMap = {
    KeyW: 'pitchDown', ArrowUp: 'pitchDown',
    KeyS: 'pitchUp', ArrowDown: 'pitchUp',
    KeyA: 'rollLeft', ArrowLeft: 'rollLeft',
    KeyD: 'rollRight', ArrowRight: 'rollRight',
    KeyR: 'collectiveUp', ShiftLeft: 'collectiveUp', ShiftRight: 'collectiveUp',
    KeyF: 'collectiveDown', ControlLeft: 'collectiveDown', ControlRight: 'collectiveDown',
    KeyQ: 'yawLeft', KeyE: 'yawRight',
  };
  window.addEventListener('keydown', (e) => {
    if (keyMap[e.code]) { input[keyMap[e.code]] = true; e.preventDefault(); }
    if (e.repeat) return; // held keys must not retrigger camera/pause/confirm
    if (e.code === 'Enter' || e.code === 'Space') { hooks.onConfirm(); e.preventDefault(); }
    if (e.code === 'KeyC') hooks.onCamera();
    if (e.code === 'KeyH') hooks.onHoverHold();
    if (e.code === 'KeyP' || e.code === 'Escape') hooks.onPause();
    if (e.code === 'KeyM') hooks.onMute();
  });
  window.addEventListener('keyup', (e) => {
    if (keyMap[e.code]) input[keyMap[e.code]] = false;
  });
  canvas.addEventListener('wheel', (e) => {
    input.wheel += e.deltaY < 0 ? 1 : -1;
    e.preventDefault();
  }, { passive: false });
  let dragging = null;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = { x: e.clientX, y: e.clientY };
    hooks.onPointer();
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    input.mouseRoll = Math.max(-1, Math.min(1, (e.clientX - dragging.x) / 140));
    input.pitchDown = e.clientY - dragging.y > 34;
    input.pitchUp = dragging.y - e.clientY > 34;
  });
  window.addEventListener('pointerup', () => {
    dragging = null; input.mouseRoll = 0;
    input.pitchDown = false; input.pitchUp = false;
  });
  return input;
}
