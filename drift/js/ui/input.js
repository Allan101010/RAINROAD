// Entrada unificada: táctil (flechas, volante virtual o giroscopio, con botones configurables),
// teclado y control (gamepad). Produce: throttle, brake, steer (+ izquierda), handbrake y pulsos.
import { t } from '../core/i18n.js';

export const BUTTONS = [
  { id: 'left', label: '◀', x: 7, y: 78, size: 1, mode: ['arrows'] },
  { id: 'right', label: '▶', x: 21, y: 78, size: 1, mode: ['arrows'] },
  { id: 'wheel', label: '', x: 14, y: 72, size: 1.6, mode: ['wheel'] },
  { id: 'gas', labelKey: 'ctl.gas', x: 91, y: 74, size: 1.25, mode: ['*'] },
  { id: 'brake', labelKey: 'ctl.brake', x: 78, y: 82, size: 0.95, mode: ['*'] },
  { id: 'handbrake', labelKey: 'ctl.handbrake', x: 79, y: 60, size: 1.05, mode: ['*'] },
  { id: 'shiftUp', label: '+', x: 92, y: 46, size: 0.65, mode: ['manual'] },
  { id: 'shiftDown', label: '−', x: 85, y: 46, size: 0.65, mode: ['manual'] },
  { id: 'camera', label: '◉', x: 74, y: 11, size: 0.6, mode: ['*'] },
  { id: 'reset', label: '↺', x: 67, y: 11, size: 0.6, mode: ['*'] },
];

export class Input {
  constructor(root, settings) {
    this.root = root;
    this.settings = settings;
    this.keys = new Set();
    this.touch = {};
    this.pulses = {};
    this.steer = 0;
    this.wheelAngle = 0;
    this.gyro = 0; this.gyroZero = null;
    this.enabled = false;
    this.onKey = e => this.key(e);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
    this.onOrient = e => this.orient(e);
    this.build();
  }

  key(e) {
    const down = e.type === 'keydown';
    const k = e.code;
    if (down && !this.keys.has(k)) {
      if (k === 'KeyE' || k === 'ShiftLeft') this.pulse('shiftUp');
      if (k === 'KeyQ' || k === 'ControlLeft') this.pulse('shiftDown');
      if (k === 'KeyC') this.pulse('camera');
      if (k === 'KeyR') this.pulse('reset');
      if (k === 'Escape' || k === 'KeyP') this.pulse('pause');
      if (k === 'KeyL') this.pulse('lights');
    }
    if (down) this.keys.add(k); else this.keys.delete(k);
    if (this.enabled && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k)) e.preventDefault();
  }

  pulse(name) { this.pulses[name] = true; }
  take(name) { const v = !!this.pulses[name]; this.pulses[name] = false; return v; }

  // Construye los botones táctiles según el modo
  build() {
    this.root.innerHTML = '';
    const s = this.settings;
    const mode = s.controls;
    this.els = {};
    for (const b of BUTTONS) {
      const visible = b.mode.includes('*') || b.mode.includes(mode) || (b.mode.includes('manual') && !s.autoGear) || (mode === 'buttons' && b.mode.includes('arrows'));
      if (!visible) continue;
      const lay = s.layout[b.id] || {};
      const el = document.createElement('div');
      el.className = 'tbtn tbtn-' + b.id;
      el.dataset.id = b.id;
      el.textContent = b.labelKey ? t(b.labelKey) : b.label;
      const size = (lay.size ?? b.size) * s.buttonScale;
      el.style.setProperty('--sz', size);
      el.style.left = (lay.x ?? b.x) + '%';
      el.style.top = (lay.y ?? b.y) + '%';
      el.style.opacity = lay.opacity ?? s.buttonOpacity;
      if (b.id === 'wheel') { el.innerHTML = '<div class="wheel-rim"><div class="wheel-spoke"></div></div>'; }
      this.root.appendChild(el);
      this.els[b.id] = el;
    }
    this.bindTouch();
    if (mode === 'gyro') this.enableGyro(); else window.removeEventListener('deviceorientation', this.onOrient);
  }

  bindTouch() {
    const active = new Map(); // pointerId → id
    const press = (id, on) => {
      this.touch[id] = on;
      this.els[id]?.classList.toggle('on', on);
      if (on && ['shiftUp', 'shiftDown', 'camera', 'reset'].includes(id)) this.pulse(id);
      if (on && this.settings.haptics && navigator.vibrate) navigator.vibrate(8);
    };
    const hit = (x, y) => {
      let best = null, bd = Infinity;
      for (const [id, el] of Object.entries(this.els)) {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const d = Math.hypot(x - cx, y - cy);
        const rad = Math.max(r.width, r.height) * 0.62;
        if (d < rad && d < bd) { bd = d; best = id; }
      }
      return best;
    };
    this.root.onpointerdown = e => {
      const id = hit(e.clientX, e.clientY);
      if (!id) return;
      e.preventDefault();
      this.root.setPointerCapture?.(e.pointerId);
      active.set(e.pointerId, id);
      if (id === 'wheel') this.wheelStart(e); else press(id, true);
    };
    this.root.onpointermove = e => {
      const id = active.get(e.pointerId);
      if (!id) return;
      if (id === 'wheel') return this.wheelMove(e);
      // deslizar el dedo entre flechas / gas-freno cambia de botón
      const now = hit(e.clientX, e.clientY);
      if (now && now !== id && !['wheel', 'camera', 'reset', 'shiftUp', 'shiftDown'].includes(now)) { press(id, false); press(now, true); active.set(e.pointerId, now); }
    };
    const up = e => {
      const id = active.get(e.pointerId);
      if (!id) return;
      active.delete(e.pointerId);
      if (id === 'wheel') { this.wheelDrag = null; return; }
      press(id, false);
    };
    this.root.onpointerup = up; this.root.onpointercancel = up;
  }

  wheelStart(e) {
    const r = this.els.wheel.getBoundingClientRect();
    this.wheelCenter = [r.left + r.width / 2, r.top + r.height / 2];
    this.wheelDrag = { a0: Math.atan2(e.clientY - this.wheelCenter[1], e.clientX - this.wheelCenter[0]), w0: this.wheelAngle };
  }
  wheelMove(e) {
    if (!this.wheelDrag) return;
    const a = Math.atan2(e.clientY - this.wheelCenter[1], e.clientX - this.wheelCenter[0]);
    let d = a - this.wheelDrag.a0; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.wheelAngle = Math.max(-2.2, Math.min(2.2, this.wheelDrag.w0 + d));
    this.wheelDrag.a0 = a; this.wheelDrag.w0 = this.wheelAngle;
  }

  async enableGyro() {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission();
    } catch { /* sin permiso: se usan flechas */ }
    this.gyroZero = null;
    window.addEventListener('deviceorientation', this.onOrient);
  }
  calibrateGyro() { this.gyroZero = null; }
  orient(e) {
    const ang = (screen.orientation && screen.orientation.angle) || window.orientation || 90;
    let v = e.beta ?? 0;
    if (ang === 270 || ang === -90) v = -v;
    if (this.gyroZero == null) this.gyroZero = v;
    this.gyro = v - this.gyroZero;
  }

  // Estado de control para el auto
  read(dt) {
    const k = this.keys;
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    const gp = pads[0];
    let throttle = (k.has('KeyW') || k.has('ArrowUp') || this.touch.gas) ? 1 : 0;
    let brake = (k.has('KeyS') || k.has('ArrowDown') || this.touch.brake) ? 1 : 0;
    let handbrake = (k.has('Space') || this.touch.handbrake) ? 1 : 0;
    let digital = 0;
    if (k.has('KeyA') || k.has('ArrowLeft') || this.touch.left) digital += 1;
    if (k.has('KeyD') || k.has('ArrowRight') || this.touch.right) digital -= 1;
    let analog = null;
    if (gp) {
      const ax = gp.axes[0] || 0;
      if (Math.abs(ax) > 0.08) analog = -Math.sign(ax) * Math.pow((Math.abs(ax) - 0.08) / 0.92, 1.4);
      throttle = Math.max(throttle, gp.buttons[7]?.value || 0);
      brake = Math.max(brake, gp.buttons[6]?.value || 0);
      if (gp.buttons[0]?.pressed || gp.buttons[1]?.pressed) handbrake = 1;
      const edge = (i, name) => { const p = !!gp.buttons[i]?.pressed; if (p && !this['gp' + i]) this.pulse(name); this['gp' + i] = p; };
      edge(5, 'shiftUp'); edge(4, 'shiftDown'); edge(3, 'camera'); edge(9, 'pause'); edge(2, 'reset');
    }
    const s = this.settings;
    if (s.controls === 'wheel' && this.els.wheel) {
      if (!this.wheelDrag) this.wheelAngle *= Math.max(0, 1 - dt * 6);
      analog = -this.wheelAngle / 2.2;
      this.els.wheel.firstChild.style.transform = `rotate(${this.wheelAngle}rad)`;
    } else if (s.controls === 'gyro') {
      const g = this.gyro * (s.invertGyro ? -1 : 1);
      analog = Math.max(-1, Math.min(1, -g / (28 / s.gyroSensitivity)));
    }
    let steer;
    if (analog != null && digital === 0) steer = analog;
    else {
      // rampa para teclas/flechas: rápida y vuelve al centro más rápido
      const target = digital;
      const rate = (target === 0 ? 7 : Math.sign(target) !== Math.sign(this.steer) ? 9 : 4.2) * s.steerSensitivity;
      this.steer += Math.max(-rate * dt, Math.min(rate * dt, target - this.steer));
      steer = this.steer;
    }
    return { throttle, brake, handbrake, steer, auto: s.autoGear, assist: s.assist, shiftUp: this.take('shiftUp'), shiftDown: this.take('shiftDown') };
  }

  show(on) { this.enabled = on; this.root.classList.toggle('hidden', !on); if (!on) { this.touch = {}; Object.values(this.els).forEach(e => e.classList.remove('on')); } }

  dispose() {
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
    window.removeEventListener('deviceorientation', this.onOrient);
  }
}
