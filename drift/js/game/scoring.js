// Puntuación de drift (pura, se prueba en Node).
// Puntos por segundo = ángulo × velocidad × multiplicador.
// El multiplicador sube con la continuidad, las transiciones y la proximidad a zonas/muros.
// La cadena se "banca" al terminar el derrape; si chocas o haces trompo, se pierde.
const DEG = 180 / Math.PI;

export const DRIFT_GRADES = [
  { min: 0, key: 'drift.good' },
  { min: 2500, key: 'drift.great' },
  { min: 8000, key: 'drift.epic' },
  { min: 20000, key: 'drift.legend' },
];

export class DriftScorer {
  constructor(opts = {}) {
    this.minAngle = opts.minAngle ?? 10;    // grados
    this.minSpeed = opts.minSpeed ?? 20;    // km/h
    this.chainTimeout = opts.chainTimeout ?? 1.6;
    this.reset();
  }

  reset() {
    this.total = 0;            // puntos bancados
    this.chain = 0;            // puntos de la cadena actual
    this.mult = 1;
    this.drifting = false;
    this.driftTime = 0;        // tiempo continuo en la cadena
    this.idle = 0;             // tiempo sin derrapar dentro de la cadena
    this.side = 0;
    this.angle = 0;
    this.best = 0;             // mejor cadena
    this.longest = 0;          // drift más largo (s)
    this.maxAngle = 0;
    this.transitions = 0;
    this.events = [];          // eventos para la UI: {type, value}
    this.proxBonus = 0;
    this.chains = 0;
    this.distance = 0;
  }

  // car: { beta (rad), speed (m/s), u }, ctx: { zoneFactor 0..1, wallDist m, collided bool, offroad bool, tandemDist }
  update(dt, car, ctx = {}) {
    const ang = Math.abs(car.beta) * DEG;
    const kmh = car.speed * 3.6;
    const reversing = car.u < -1;
    const isDrift = !reversing && ang >= this.minAngle && ang < 115 && kmh >= this.minSpeed && !ctx.offroad;
    this.angle = isDrift ? ang : 0;

    if (ctx.collided && this.chain > 0) {
      this.events.push({ type: 'fail', value: Math.round(this.chain) });
      this.chain = 0; this.mult = 1; this.driftTime = 0; this.idle = 0; this.drifting = false;
      return;
    }
    if (ang >= 115 && this.chain > 0 && kmh > 5) {
      this.events.push({ type: 'spin', value: Math.round(this.chain) });
      this.chain = 0; this.mult = 1; this.driftTime = 0; this.idle = 0; this.drifting = false;
      return;
    }

    if (isDrift) {
      const side = Math.sign(car.beta);
      if (this.drifting && this.side !== 0 && side !== this.side) {
        // transición: cambio de lado sin perder la cadena
        this.mult = Math.min(10, this.mult + 0.5);
        this.transitions++;
        this.events.push({ type: 'transition', value: this.mult });
      }
      if (!this.drifting && this.chain === 0) this.chains++;
      this.side = side;
      this.drifting = true;
      this.idle = 0;
      this.driftTime += dt;
      this.distance += car.speed * dt;
      this.maxAngle = Math.max(this.maxAngle, ang);
      this.longest = Math.max(this.longest, this.driftTime);
      // factor de ángulo: crece hasta ~50°, se mantiene y baja pasados 80°
      const aF = ang < 50 ? (ang - this.minAngle) / (50 - this.minAngle) * 0.8 + 0.2 : ang < 80 ? 1 : Math.max(0.4, 1 - (ang - 80) / 50);
      const sF = Math.min(2.2, kmh / 60);
      // multiplicador por continuidad: +0.1 por segundo hasta x5 (las transiciones y proximidad suman aparte)
      this.mult = Math.min(10, this.mult + dt * 0.1);
      let prox = 0;
      if (ctx.zoneFactor > 0) prox += ctx.zoneFactor * 1.0;
      if (ctx.wallDist != null && ctx.wallDist < 1.6) prox += (1.6 - ctx.wallDist) / 1.6 * 0.8;
      if (ctx.tandemDist != null && ctx.tandemDist < 8) prox += (8 - ctx.tandemDist) / 8 * 1.2;
      this.proxBonus = prox;
      const pts = 260 * aF * sF * (this.mult + prox) * dt;
      this.chain += pts;
      if (prox > 0.6) {
        this.proxTimer = (this.proxTimer || 0) + dt;
        if (this.proxTimer > 0.6) { this.events.push({ type: 'proximity', value: prox }); this.proxTimer = -1.5; }
      }
    } else {
      this.proxBonus = 0;
      if (this.chain > 0) {
        this.idle += dt;
        if (this.idle >= this.chainTimeout) this.bank();
      } else {
        this.drifting = false;
      }
      if (this.drifting && this.idle > 0.25) this.drifting = false;
    }
  }

  bank() {
    if (this.chain <= 0) return;
    const v = Math.round(this.chain);
    this.total += v;
    this.best = Math.max(this.best, v);
    let grade = DRIFT_GRADES[0].key;
    for (const g of DRIFT_GRADES) if (v >= g.min) grade = g.key;
    this.events.push({ type: 'bank', value: v, grade, mult: this.mult });
    this.chain = 0; this.mult = 1; this.driftTime = 0; this.idle = 0; this.drifting = false; this.side = 0;
  }

  // Al terminar la sesión se banca lo pendiente
  finish() { this.bank(); return this.total; }

  popEvents() { const e = this.events; this.events = []; return e; }
}
