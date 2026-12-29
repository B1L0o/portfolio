// Clavier, souris et commandes tactiles
export const keys = {};
export const input = { jump: false, roll: 0, mount: false, interact: false, reset: false, escape: false, camDX: 0, camDY: 0, wheel: 0, joy: { x: 0, y: 0, id: null } };

addEventListener('keydown', e => {
  keys[e.code] = true;
  if (!e.repeat) {
    if (e.code === 'Space') input.jump = true;
    if (e.code === 'KeyQ') input.roll = -1;   // A sur AZERTY
    if (e.code === 'KeyE') input.roll = 1;
    if (e.code === 'KeyF') input.mount = input.interact = true;   // F : ouvrir ce qui est proche, sinon monter sur la planche
    if (e.code === 'Enter') input.interact = true;
    if (e.code === 'KeyR') input.reset = true;                      // R : recommencer (drone)
    if (e.code === 'Escape') input.escape = true;
  }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

export function bindCanvas(cv) {
  // Glisser pour tourner la caméra ; pincer à deux doigts pour zoomer
  const pts = new Map(); let pinch = 0;
  const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId); if (pts.size === 2) pinch = spread(); });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 1) { input.camDX += e.clientX - p.x; input.camDY += e.clientY - p.y; }
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2) { const d = spread(); input.wheel -= (d - pinch) * 4; pinch = d; }
  });
  const end = e => pts.delete(e.pointerId);
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  // Molette et pavé tactile partout sur la page (sauf dans les fenêtres qui défilent) ; le pincement du pavé arrive avec ctrlKey
  addEventListener('wheel', e => {
    if (e.target.closest && e.target.closest('.overlay, .panel-body, #resume')) return;
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    input.wheel += e.deltaY * k * (e.ctrlKey ? 6 : 1); e.preventDefault();
  }, { passive: false });
}

// Joystick et boutons tactiles
const joy = input.joy, joyEl = document.getElementById('joy'), knob = document.getElementById('knob');
const joyMove = e => {
  const r = joyEl.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const l = Math.hypot(dx, dy), m = 42;
  if (l > m) { dx *= m / l; dy *= m / l; }
  joy.x = dx / m; joy.y = -dy / m;
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
};
joyEl.addEventListener('pointerdown', e => { e.stopPropagation(); joy.id = e.pointerId; joyEl.setPointerCapture(e.pointerId); joyMove(e); });
joyEl.addEventListener('pointermove', e => { if (e.pointerId === joy.id) joyMove(e); });
const joyEnd = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);
const tap = (id, fn) => document.getElementById(id).addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
tap('jumpBtn', () => { input.jump = true; });
tap('rollBtn', () => { input.roll = joy.x < -0.2 ? -1 : 1; });
tap('waveBtn', () => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG' })));
tap('boardBtn', () => { input.mount = true; });
tap('prompt', () => { input.interact = true; });

export function readMove() {
  let ix = 0, iy = 0;
  if (keys.KeyW) iy += 1;
  if (keys.KeyS) iy -= 1;
  if (keys.KeyA) ix -= 1;
  if (keys.KeyD) ix += 1;
  ix += joy.x; iy += joy.y;
  return { ix, iy, sprint: !!(keys.ShiftLeft || keys.ShiftRight) || Math.hypot(joy.x, joy.y) > 0.95 };
}

export function consume() {
  input.jump = false; input.roll = 0; input.mount = false; input.interact = false; input.reset = false; input.escape = false;
  input.camDX = input.camDY = input.wheel = 0;
}
