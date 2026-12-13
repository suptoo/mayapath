// Keyboard, mouse, touch and gamepad folded into one state.
export const input = { x: 0, z: 0, pressed: new Set() };
export const isTouchDevice = () => document.body.classList.contains('touch');

const keys = new Set();
const stick = { x: 0, z: 0 };
const pad = { x: 0, z: 0, buttons: [] };
const KEYMAP = {
  KeyJ: 'attack', KeyF: 'attack', Space: 'roll', ShiftLeft: 'roll', KeyK: 'bolt', KeyZ: 'bolt', KeyE: 'special', KeyR: 'special',
  Enter: 'confirm', NumpadEnter: 'confirm', Escape: 'pause', KeyP: 'pause',
};

export const press = (a) => input.pressed.add(a);
export function initInput(onGesture) {
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const inMenu = e.target.closest && e.target.closest('button, input, select');
    if (inMenu && (e.code === 'Enter' || e.code === 'Space' || e.code.startsWith('Arrow'))) return;
    if (e.code in KEYMAP || e.code.startsWith('Arrow')) e.preventDefault();
    onGesture();
    keys.add(e.code);
    if (!e.repeat && e.code in KEYMAP) { press(KEYMAP[e.code]); if (e.code === 'Space') press('confirm'); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', releaseAll);
  addEventListener('pointerdown', (e) => {
    onGesture();
    if (e.pointerType === 'touch') document.body.classList.add('touch');
  });
  const canvas = document.getElementById('game');
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    if (e.button === 0) press('attack');
    if (e.button === 2) press('bolt');
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // phones and tablets: coarse pointer, or touch points with no hover
  if (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && matchMedia('(hover: none)').matches)) document.body.classList.add('touch');
  // a mouse or a key press on a laptop with a touch screen brings the keyboard HUD back
  addEventListener('mousemove', (e) => { if (e.movementX || e.movementY) document.body.classList.remove('touch'); }, { passive: true });

  const stickEl = document.getElementById('stick'), knob = document.getElementById('knob');
  let id = null;
  const move = (e) => {
    const r = stickEl.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2.6), z = (e.clientY - r.top - r.height / 2) / (r.height / 2.6);
    const len = Math.hypot(x, z);
    if (len > 1) { x /= len; z /= len; }
    stick.x = len < 0.15 ? 0 : x; stick.z = len < 0.15 ? 0 : z;
    knob.style.transform = `translate(${stick.x * 75}%, ${stick.z * 75}%)`;
  };
  stickEl.addEventListener('pointerdown', (e) => { id = e.pointerId; stickEl.setPointerCapture(id); move(e); });
  stickEl.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stickEl.addEventListener(t, (e) => {
    if (e.pointerId !== id) return;
    id = null; stick.x = stick.z = 0; knob.style.transform = '';
  });
  for (const b of document.querySelectorAll('#pad button')) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(b.dataset.act); b.classList.add('down'); navigator.vibrate?.(12); });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => b.classList.remove('down'));
  }
}
export function releaseAll() {
  keys.clear();
  stick.x = stick.z = 0;
  document.getElementById('knob').style.transform = '';
}

export function pollInput() {
  const gp = [...(navigator.getGamepads?.() || [])].find(Boolean);
  pad.x = pad.z = 0;
  if (gp) {
    const down = gp.buttons.map((b) => b.pressed);
    const dead = (v) => (Math.abs(v) < 0.2 ? 0 : v);
    pad.x = dead(gp.axes[0] || 0) + (down[15] ? 1 : 0) - (down[14] ? 1 : 0);
    pad.z = dead(gp.axes[1] || 0) + (down[13] ? 1 : 0) - (down[12] ? 1 : 0);
    const tap = (i) => down[i] && !pad.buttons[i];
    if (tap(0)) { press('roll'); press('confirm'); }
    if (tap(2)) press('attack');
    if (tap(1) || tap(5)) press('bolt');
    if (tap(3)) press('special');
    if (tap(9)) press('pause');
    pad.buttons = down;
  }
  const has = (...c) => (c.some((k) => keys.has(k)) ? 1 : 0);
  let x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + stick.x + pad.x;
  let z = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp') + stick.z + pad.z;
  const len = Math.hypot(x, z);
  if (len > 1) { x /= len; z /= len; }
  input.x = x; input.z = z;
}
