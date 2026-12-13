// Física del vehículo (pura, sin Three.js: se prueba en Node).
// Modelo: cuerpo rígido plano (x, z, rumbo) + 2 ejes con velocidad angular propia
// (patinan y se bloquean de verdad), 4 neumáticos con fricción combinada,
// transferencia de peso, motor con curva de par, turbo, caja de cambios, embrague automático,
// freno de mano, aerodinámica, superficies y desgaste de neumáticos.
// Ejes del mundo: y arriba; rumbo psi=0 mira hacia +z; izquierda del auto = (cos psi, 0, -sin psi).
import { tireCurve, tireCurveSlope, SURFACES } from './tire.js';

const G = 9.81;
const RPM_PER_RAD = 60 / (2 * Math.PI);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

// Par del motor normalizado según rpm, a partir de par y potencia máximos.
export function makeTorqueCurve(e) {
  const red = e.redline;
  const rt = e.torqueRpm ?? red * 0.55;
  const rp = e.powerRpm ?? red * 0.88;
  const pW = e.power * 745.7;
  const tAtP = Math.min(e.torque, pW / (rp / RPM_PER_RAD));
  const x = (rp - rt) / Math.max(1, red - rt);
  const fall = clamp((1 - tAtP / e.torque) / (x * x || 1), 0, 0.9);
  return rpm => {
    if (rpm <= rt) {
      const t = clamp((rpm - e.idle) / Math.max(1, rt - e.idle), 0, 1);
      return e.torque * (0.62 + 0.38 * t * (2 - t));
    }
    const k = (rpm - rt) / Math.max(1, red - rt);
    return e.torque * Math.max(0.2, 1 - fall * k * k);
  };
}

export class Vehicle {
  constructor(spec) {
    this.setSpec(spec);
    this.reset(0, 0, 0, 0);
  }

  setSpec(spec) {
    this.spec = spec;
    const s = spec;
    this.L = s.wheelbase;
    this.b = s.frontWeight * s.wheelbase; // CG → eje trasero
    this.a = s.wheelbase - this.b;         // CG → eje delantero
    this.Iz = s.mass * this.a * this.b * (s.inertiaScale ?? 1);
    this.torqueAt = makeTorqueCurve(s.engine);
    const hw = s.trackWidth / 2;
    this.wheelPos = [[this.a, hw], [this.a, -hw], [-this.b, hw], [-this.b, -hw]];
    this.driveF = s.drivetrain === 'FWD' ? 1 : s.drivetrain === 'AWD' ? (s.awdFront ?? 0.35) : 0;
    this.driveR = 1 - this.driveF;
  }

  reset(x, z, heading, y = 0) {
    this.x = x; this.z = z; this.y = y; this.heading = heading;
    this.vx = 0; this.vz = 0; this.r = 0;
    this.omegaF = 0; this.omegaR = 0;
    this.rpm = this.spec.engine.idle;
    this.gear = 1; this.shiftTimer = 0; this.shiftCooldown = 0; this.reverseTimer = 0;
    this.boost = 0; this.steer = 0; this.limiter = 0;
    this.axS = 0; this.ayS = 0; // aceleraciones suavizadas (suspensión)
    this.pitch = 0; this.roll = 0; this.groundPitch = 0; this.groundRoll = 0;
    this.wheels = this.wheelPos.map(() => ({ load: 0, slip: 0, slipLat: 0, slipLong: 0, surface: 'asphalt', spin: 0, wear: this.wheels ? 0 : 0, grip: 1, x: 0, z: 0 }));
    this.wear = this.wear || [0, 0, 0, 0];
    this.speed = 0; this.u = 0; this.v = 0; this.beta = 0;
    this.blowoff = 0; this.shiftEvent = 0; this.odometer = 0;
    this.throttleApplied = 0; this.brakeApplied = 0;
  }

  get forwardX() { return Math.sin(this.heading); }
  get forwardZ() { return Math.cos(this.heading); }

  gearRatio(g = this.gear) {
    const s = this.spec;
    if (g === 0) return 0;
    if (g < 0) return -s.reverseRatio * s.finalDrive;
    return s.gears[g - 1] * s.finalDrive;
  }

  // input: { throttle 0..1, brake 0..1, steer -1..1 (positivo = izquierda), handbrake 0..1,
  //          shiftUp, shiftDown (pulsos), auto (bool), assist 0..1 }
  // env: { surfaceAt(x,z) -> clave de SURFACES, heightAt(x,z), grip (clima) }
  step(dt, input, env) {
    const s = this.spec;
    const m = s.mass;
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    const lx = fz, lz = -fx;
    let u = this.vx * fx + this.vz * fz;   // velocidad hacia adelante
    let v = this.vx * lx + this.vz * lz;   // velocidad hacia la izquierda
    const speed = Math.hypot(u, v);

    // ---------- Caja de cambios ----------
    this.shiftTimer = Math.max(0, this.shiftTimer - dt);
    this.shiftCooldown = Math.max(0, this.shiftCooldown - dt);
    let throttle = clamp(input.throttle || 0, 0, 1);
    let brake = clamp(input.brake || 0, 0, 1);
    const auto = input.auto !== false;
    if (auto) {
      // Reversa automática: frenando casi detenido.
      if (this.gear > 0 && u < 0.8 && brake > 0.3 && throttle < 0.1) {
        this.reverseTimer += dt;
        if (this.reverseTimer > 0.35) { this.gear = -1; this.reverseTimer = 0; this.shiftEvent++; }
      } else if (this.gear < 0 && u > -0.8 && throttle > 0.3 && brake < 0.1) {
        this.reverseTimer += dt;
        if (this.reverseTimer > 0.2) { this.gear = 1; this.reverseTimer = 0; this.shiftEvent++; }
      } else this.reverseTimer = 0;
      if (this.gear < 0) { const t = throttle; throttle = brake; brake = t; }
    } else {
      if (input.shiftUp && this.gear < s.gears.length) { this.gear = this.gear === -1 ? 0 : this.gear + 1; this.shiftTimer = s.shiftTime; this.shiftEvent++; }
      if (input.shiftDown && this.gear > -1) { this.gear = this.gear - 1; this.shiftTimer = this.gear === 0 ? 0 : s.shiftTime; this.shiftEvent++; }
    }

    // ---------- Dirección ----------
    const steerIn = clamp(input.steer || 0, -1, 1);
    const speedLimit = 1 / (1 + Math.max(0, speed - 8) / 28);
    const beta = speed > 1.5 ? Math.atan2(v, Math.abs(u)) : 0;
    const assist = clamp(input.assist ?? 0, 0, 1);
    const target = clamp(steerIn * s.maxSteer * (assist > 0 ? speedLimit : Math.max(0.45, speedLimit)) + assist * clamp(beta, -s.maxSteer, s.maxSteer) * (u > 2 ? 1 : 0), -s.maxSteer, s.maxSteer);
    const rate = s.steerSpeed * dt;
    this.steer += clamp(target - this.steer, -rate, rate);
    const delta = this.steer;

    // ---------- Superficie y pendiente ----------
    let gripEnv = env.grip ?? 1;
    const hF = env.heightAt ? env.heightAt(this.x + fx * this.a, this.z + fz * this.a) : 0;
    const hR = env.heightAt ? env.heightAt(this.x - fx * this.b, this.z - fz * this.b) : 0;
    this.groundPitch = Math.atan2(hF - hR, this.L);
    const hL = env.heightAt ? env.heightAt(this.x + lx * 0.8, this.z + lz * 0.8) : 0;
    const hRt = env.heightAt ? env.heightAt(this.x - lx * 0.8, this.z - lz * 0.8) : 0;
    this.groundRoll = Math.atan2(hL - hRt, 1.6);
    this.y = (hF + hR) / 2;

    // ---------- Cargas por rueda ----------
    const h = s.cgHeight;
    const downforce = 0.5 * 1.2 * (s.downforce || 0) * u * u;
    const Fz0F = (m * G * this.b / this.L + downforce * 0.45) / 2;
    const Fz0R = (m * G * this.a / this.L + downforce * 0.55) / 2;
    const dLong = m * this.axS * h / this.L / 2;
    const latTot = m * this.ayS * h / s.trackWidth;
    const rf = s.rollFront ?? 0.55;
    const loads = [
      Fz0F - dLong - latTot * rf, Fz0F - dLong + latTot * rf,
      Fz0R + dLong - latTot * (1 - rf), Fz0R + dLong + latTot * (1 - rf),
    ].map(f => Math.max(0, f) * Math.cos(this.groundPitch));

    // ---------- Motor ----------
    const ratio = this.gearRatio();
    const driveOmega = this.driveR > 0 ? (this.driveF > 0 ? this.driveR * this.omegaR + this.driveF * this.omegaF : this.omegaR) : this.omegaF;
    const wheelRpm = Math.abs(driveOmega * ratio) * RPM_PER_RAD;
    const e = s.engine;
    const inGear = ratio !== 0 && this.shiftTimer <= 0;
    let engTorque = 0;
    // turbo: la presión sube con acelerador y rpm, baja al soltar (blow-off)
    if (e.turbo) {
      const want = throttle * clamp((this.rpm - e.idle) / (e.redline * 0.5), 0, 1);
      const prev = this.boost;
      this.boost += (want - this.boost) * clamp(dt / (want > this.boost ? e.turboLag : 0.15), 0, 1);
      if (prev > 0.5 && throttle < 0.2 && this.blowoff <= 0) this.blowoff = 1;
    }
    this.blowoff = Math.max(0, this.blowoff - dt * 3);
    const turboMul = e.turbo ? 1 - e.turbo + e.turbo * (0.25 + 0.75 * this.boost) : 1;
    let thr = throttle;
    if (this.rpm >= e.redline) { this.limiter = 0.08; }
    if (this.limiter > 0) { this.limiter -= dt; thr = 0; }
    const clutchSlip = !inGear || wheelRpm < e.idle * 1.15;
    if (clutchSlip) {
      const launch = e.idle + thr * (e.redline * 0.62 - e.idle);
      const rpmTarget = inGear ? Math.max(wheelRpm, launch) : e.idle + thr * (e.redline - e.idle);
      this.rpm += (rpmTarget - this.rpm) * clamp(dt * (thr > 0 ? 6 : 4), 0, 1);
      if (inGear) engTorque = thr * this.torqueAt(this.rpm) * turboMul;
    } else {
      this.rpm += (wheelRpm - this.rpm) * clamp(dt * 30, 0, 1);
      engTorque = thr * this.torqueAt(this.rpm) * turboMul - (1 - thr) * e.engineBrake * (this.rpm / e.redline);
    }
    this.rpm = clamp(this.rpm, e.idle * 0.9, e.redline * 1.02);
    const axleTorque = inGear ? engTorque * ratio * (s.efficiency ?? 0.85) : 0;

    // Cambio automático: decide con la velocidad real para no subir de marcha por patinar.
    if (auto && this.gear > 0 && this.shiftTimer <= 0 && this.shiftCooldown <= 0) {
      const sliding = Math.abs(this.beta) > 0.26;
      const groundRpm = Math.abs(speed / s.wheelRadius * ratio) * RPM_PER_RAD;
      if (this.rpm > e.redline * 0.94 && groundRpm > e.redline * (sliding ? 0.9 : 0.8) && this.gear < s.gears.length) {
        this.gear++; this.shiftTimer = s.shiftTime; this.shiftCooldown = 0.6; this.shiftEvent++;
      } else if (this.gear > 1) {
        const lowerRpm = Math.abs(speed / s.wheelRadius * this.gearRatio(this.gear - 1)) * RPM_PER_RAD;
        if (groundRpm < e.redline * (sliding ? 0.3 : 0.42) && lowerRpm < e.redline * 0.82) {
          this.gear--; this.shiftTimer = s.shiftTime * 0.7; this.shiftCooldown = 0.5; this.shiftEvent++;
        }
      }
    }

    // ---------- Neumáticos ----------
    const R = s.wheelRadius;
    const tp = s.tire;
    const tanA = Math.tan(tp.slipAngle);
    let Fxb = 0, Fyb = 0, Mz = 0;
    const axleFx = [0, 0];   // suma de Fx longitudinal (marco rueda) por eje
    const axleK = [0, 0];    // dFx/dω por eje (para el integrador implícito)
    let slipEnergy = 0;
    for (let i = 0; i < 4; i++) {
      const [px, py] = this.wheelPos[i];
      const front = i < 2;
      const w = this.wheels[i];
      // posición mundial del contacto
      w.x = this.x + fx * px + lx * py;
      w.z = this.z + fz * px + lz * py;
      const surfKey = env.surfaceAt ? env.surfaceAt(w.x, w.z) : 'asphalt';
      const surf = SURFACES[surfKey] || SURFACES.asphalt;
      w.surface = surfKey;
      const cvx = u - this.r * py;
      const cvy = v + this.r * px;
      const d = front ? delta : 0;
      const cd = Math.cos(d), sd = Math.sin(d);
      const vxw = cvx * cd + cvy * sd;
      const vyw = -cvx * sd + cvy * cd;
      const omega = front ? this.omegaF : this.omegaR;
      const Dl = Math.max(Math.abs(vxw), 2.5);
      const kappa = (omega * R - vxw) / Dl;
      const sx = kappa / tp.slipRatio;
      const sy = vyw / Math.max(Math.abs(vxw), 2.0) / tanA;
      const sMag = Math.hypot(sx, sy);
      const gripAxle = front ? (s.gripFront ?? 1) : (s.gripRear ?? 1);
      const wearMul = 1 - 0.22 * this.wear[i];
      const mu = tp.mu * surf.mu * gripEnv * gripAxle * wearMul;
      const Fz = loads[i];
      // sensibilidad a la carga: más carga, menos μ efectivo (favorece el equilibrio)
      const loadSens = 1 - 0.08 * (Fz / (m * G / 4) - 1);
      const Fmax = mu * Fz * loadSens;
      let Fxw = 0, Fyw = 0, dFxdsx = 2 * Fmax;
      if (sMag > 1e-6) {
        const f = tireCurve(sMag, tp.slide);
        const fp = tireCurveSlope(sMag, tp.slide);
        const cx = sx / sMag, cy = sy / sMag;
        Fxw = Fmax * f * cx;
        Fyw = -Fmax * f * cy;
        dFxdsx = Fmax * (fp * cx * cx + (f / sMag) * (1 - cx * cx));
      }
      const ax = front ? 0 : 1;
      axleFx[ax] += Fxw;
      axleK[ax] += Math.max(0, dFxdsx) * R / (Dl * tp.slipRatio);
      // resistencia de rodadura / superficie
      const rollDrag = -(0.012 + surf.drag) * Fz * clamp(vxw / 0.6, -1, 1);
      const FxwT = Fxw + rollDrag;
      // de rueda a cuerpo
      const bx = FxwT * cd - Fyw * sd;
      const by = FxwT * sd + Fyw * cd;
      Fxb += bx; Fyb += by;
      Mz += px * by - py * bx;
      w.load = Fz;
      w.slipLong = omega * R - vxw;
      w.slipLat = vyw;
      w.slip = Math.hypot(w.slipLong, w.slipLat);
      w.sMag = sMag;
      w.spin = omega;
      w.grip = mu;
      const e2 = Math.hypot(Fxw, Fyw) * w.slip;
      slipEnergy += e2;
      this.wear[i] = Math.min(1, this.wear[i] + e2 * dt * (s.tireWearRate ?? 2.2e-8) * (surf.mu > 0.9 ? 1 : 0.4));
    }
    this.slipEnergy = slipEnergy;

    // ---------- Ejes (integración implícita linealizada) ----------
    const engI = (e.inertia ?? 0.12) * ratio * ratio * (inGear ? 1 : 0);
    const brakeT = brake * s.brakeTorque;
    const hbT = clamp(input.handbrake || 0, 0, 1) * s.handbrakeTorque;
    for (let ax = 0; ax < 2; ax++) {
      const front = ax === 0;
      const share = front ? this.driveF : this.driveR;
      const I = s.axleInertia + engI * share;
      const Td = axleTorque * share;
      let om = front ? this.omegaF : this.omegaR;
      const K = axleK[ax] * R;
      om = om + dt * (Td - R * axleFx[ax]) / I / (1 + dt * K / I);
      // frenos (fricción de Coulomb: llevan ω hacia 0 sin pasarse)
      let Tb = brakeT * (front ? s.brakeBias : 1 - s.brakeBias);
      if (!front) Tb += hbT;
      const dOm = Tb * dt / I;
      if (Math.abs(om) <= dOm) om = 0; else om -= Math.sign(om) * dOm;
      if (front) this.omegaF = om; else this.omegaR = om;
    }

    // ---------- Aerodinámica y pendiente ----------
    const drag = 0.5 * 1.2 * s.dragArea;
    Fxb += -drag * u * Math.abs(u) - m * G * Math.sin(this.groundPitch);
    Fyb += -drag * 0.5 * v * Math.abs(v);

    // ---------- Integración del cuerpo ----------
    const axB = Fxb / m, ayB = Fyb / m;
    // aceleraciones en marco cuerpo (sin términos centrípetos) → suspensión
    const kS = clamp(dt / (s.suspensionLag ?? 0.12), 0, 1);
    this.axS += (axB - this.axS) * kS;
    this.ayS += (ayB - this.ayS) * kS;
    const ax = axB * fx + ayB * lx;
    const az = axB * fz + ayB * lz;
    this.vx += ax * dt;
    this.vz += az * dt;
    this.r += (Mz / this.Iz) * dt;
    // amortiguación de giro a muy baja velocidad (evita trompos fantasma detenido)
    if (speed < 0.5 && throttle < 0.05) { this.r *= 0.9; this.vx *= 0.96; this.vz *= 0.96; }
    this.heading += this.r * dt;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.odometer += speed * dt;

    // estados derivados
    u = this.vx * Math.sin(this.heading) + this.vz * Math.cos(this.heading);
    v = this.vx * Math.cos(this.heading) - this.vz * Math.sin(this.heading);
    this.u = u; this.v = v;
    this.speed = Math.hypot(u, v);
    this.beta = this.speed > 2 ? Math.atan2(v, Math.abs(u) + 0.0001) : 0;
    const rollGain = s.rollGain ?? 0.012, pitchGain = s.pitchGain ?? 0.008;
    this.roll = clamp(-this.ayS * rollGain, -0.09, 0.09);
    this.pitch = clamp(-this.axS * pitchGain, -0.06, 0.06);
    this.throttleApplied = throttle; this.brakeApplied = brake;
    this.handbrake = hbT > 0;
  }

  // Impulso de colisión en un punto (world), normal n (desde el obstáculo hacia el auto).
  applyImpulse(px, pz, nx, nz, J, frictionJ = 0) {
    const m = this.spec.mass;
    const ix = nx * J - nz * frictionJ, iz = nz * J + nx * frictionJ;
    this.vx += ix / m; this.vz += iz / m;
    const rx = px - this.x, rz = pz - this.z;
    // torque en y: r × J (con y arriba: τy = rz*Jx - rx*Jz)
    this.r += (rz * ix - rx * iz) / this.Iz;
  }
}
