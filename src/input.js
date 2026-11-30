// PC: WASD + mouse look (pointer lock), left click shoot, right click scope (sniper), Space jump, 1-5 / wheel switch.
// Mobile: left joystick (adapted from Iceberg ui/touchControls.js), drag-to-look on the right, SHOOT, ZOOM, JUMP, gun switch.
// Sprint: Shift (PC) or the RUN toggle (mobile). G = throw grenade, V = first/third person. Hotbar: 1-9 or tap the slots.
export class Input {
  constructor(canvas, { mobile }) {
    this.canvas = canvas; this.mobile = mobile;
    this.keys = new Set(); this.move = { x: 0, y: 0 }; this.look = { dx: 0, dy: 0 };
    this.firing = false; this.firePressed = false; this.zoom = false; this.jump = false; this.switchTo = null; this.cycle = 0;
    this.enabled = false; this.locked = false; this.scoreboard = false;
    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      this.keys.add(e.code);
      if (/^Digit[1-9]$/.test(e.code)) this.switchTo = Number(e.code.slice(5)) - 1;
      if (e.code === 'KeyG') this.nade = true;
      if (e.code === 'KeyV') this.viewToggle = true;
      if (e.code === 'KeyQ') this.cycle = 1;
      if (e.code === 'Tab') { this.scoreboard = true; e.preventDefault(); }
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'Tab') this.scoreboard = false; });
    addEventListener('blur', () => { this.keys.clear(); this.firing = false; this.zoom = false; });
    canvas.addEventListener('mousedown', (e) => {
      if (this.mobile || !this.enabled) return;
      if (!this.locked) { canvas.requestPointerLock?.(); return; }
      if (e.button === 0) { this.firing = true; this.firePressed = true; }
      if (e.button === 2) this.zoom = true;
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.firing = false; if (e.button === 2) this.zoom = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => { if (this.enabled && this.locked) this.cycle = Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; if (!this.locked) { this.firing = false; this.zoom = false; } this.onLockChange?.(this.locked); });
    addEventListener('mousemove', (e) => { if (this.locked) { this.look.dx += e.movementX; this.look.dy += e.movementY; } });
    if (mobile) this._touch();
  }
  readMove() {
    let x = this.move.x, y = this.move.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; }
    return { x, y };
  }
  takeLook() { const l = { ...this.look }; this.look.dx = this.look.dy = 0; return l; }
  get sprinting() { return this.sprintToggle || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }
  get crouching() { return this.crouchToggle || this.keys.has('ControlLeft') || this.keys.has('ControlRight') || this.keys.has('KeyC'); }
  wantsJump() { const j = this.jump || this.keys.has('Space'); this.jump = false; return j; }
  takeFirePressed() { const f = this.firePressed; this.firePressed = false; return f; }
  showTouch(on, { sniper = false } = {}) { if (this.touchEl) { this.touchEl.classList.toggle('hidden', !on); this.zoomBtn.classList.toggle('hidden', !sniper); } }

  _touch() {
    const ui = document.createElement('div'); ui.className = 'touch-ui hidden'; ui.id = 'touch-ui';
    ui.innerHTML = `<div class="touch-look" id="touch-look"></div>
      <div class="touch-stick" id="touch-stick"><div class="touch-knob"></div></div>
      <button class="tbtn tshoot" id="touch-shoot">SHOOT</button>
      <button class="tbtn tzoom hidden" id="touch-zoom">ZOOM</button>
      <button class="tbtn tjump" id="touch-jump">JUMP</button>
      <button class="tbtn tswap" id="touch-swap">RUN</button>
      <button class="tbtn tboard" id="touch-board">☰</button>
      <button class="tbtn tview" id="touch-view">VIEW</button>
      <button class="tbtn tcrouch" id="touch-crouch">CROUCH</button>`;
    document.body.append(ui); this.touchEl = ui; this.zoomBtn = ui.querySelector('#touch-zoom');
    const stick = ui.querySelector('#touch-stick'), knob = stick.firstElementChild;
    let stickId = null;
    const moveStick = (e) => {
      const r = stick.getBoundingClientRect(), R = r.width / 2;
      let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
      const len = Math.hypot(dx, dy); if (len > R) { dx *= R / len; dy *= R / len; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`; this.move.x = dx / R; this.move.y = -dy / R;
    };
    const release = () => { stickId = null; this.move.x = this.move.y = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerdown', (e) => { stickId = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch {} moveStick(e); e.preventDefault(); });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) moveStick(e); });
    stick.addEventListener('pointerup', release); stick.addEventListener('pointercancel', release);
    // drag-to-look: any touch on the look layer (and dragging from the shoot button too)
    const lookPts = new Map();
    const lookDown = (e) => { lookPts.set(e.pointerId, [e.clientX, e.clientY]); };
    const lookMove = (e) => { const p = lookPts.get(e.pointerId); if (!p) return; this.look.dx += (e.clientX - p[0]) * 2.2; this.look.dy += (e.clientY - p[1]) * 2.2; p[0] = e.clientX; p[1] = e.clientY; };
    const lookUp = (e) => lookPts.delete(e.pointerId);
    const look = ui.querySelector('#touch-look');
    look.addEventListener('pointerdown', (e) => { try { look.setPointerCapture(e.pointerId); } catch {} lookDown(e); });
    look.addEventListener('pointermove', lookMove); look.addEventListener('pointerup', lookUp); look.addEventListener('pointercancel', lookUp);
    const shoot = ui.querySelector('#touch-shoot');
    shoot.addEventListener('pointerdown', (e) => { try { shoot.setPointerCapture(e.pointerId); } catch {} this.firing = true; this.firePressed = true; shoot.classList.add('on'); lookDown(e); e.preventDefault(); });
    shoot.addEventListener('pointermove', lookMove);
    const shootUp = (e) => { this.firing = false; shoot.classList.remove('on'); lookUp(e); };
    shoot.addEventListener('pointerup', shootUp); shoot.addEventListener('pointercancel', shootUp);
    this.zoomBtn.addEventListener('pointerdown', (e) => { this.zoom = !this.zoom; this.zoomBtn.classList.toggle('on', this.zoom); e.preventDefault(); });
    ui.querySelector('#touch-jump').addEventListener('pointerdown', (e) => { this.jump = true; e.preventDefault(); });
    const run = ui.querySelector('#touch-swap'); run.addEventListener('pointerdown', (e) => { this.sprintToggle = !this.sprintToggle; run.classList.toggle('on', this.sprintToggle); e.preventDefault(); });
    const cr = ui.querySelector('#touch-crouch'); cr.addEventListener('pointerdown', (e) => { this.crouchToggle = !this.crouchToggle; cr.classList.toggle('on', this.crouchToggle); e.preventDefault(); });
    ui.querySelector('#touch-view').addEventListener('pointerdown', (e) => { this.viewToggle = true; e.preventDefault(); });
    const board = ui.querySelector('#touch-board');
    board.addEventListener('pointerdown', (e) => { this.scoreboard = !this.scoreboard; e.preventDefault(); });
  }
}
