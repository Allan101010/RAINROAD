// Piloto automático (rivales de carrera y líder del tandem). Usa la misma física que el jugador:
// sigue la línea de la pista mirando adelante, calcula la velocidad segura de cada curva y,
// en modo drift, provoca el derrape con freno de mano y lo sostiene con el acelerador.

export class AIDriver {
  constructor(track, opts = {}) {
    this.track = track;
    this.skill = opts.skill ?? 0.9;
    this.style = opts.style || 'race'; // race | drift
    this.lane = opts.lane ?? 0;
    this.hint = null;
    this.hb = 0;
    this.stuck = 0;
    this.lastS = 0;
    this.laneDrift = Math.random() * 6.28;
  }

  control(veh, dt, others = []) {
    const tr = this.track, S = tr.samples, N = S.length;
    const pr = tr.project(veh.x, veh.z, this.hint);
    this.hint = pr.i;
    const speed = veh.speed;
    const look = Math.round(4 + speed * 0.35); // muestras (2 m c/u)
    const tgt = S[(pr.i + look) % N];
    // carril: pequeña variación para que no vayan todos en fila perfecta
    this.laneDrift += dt * 0.2;
    const lane = this.lane + Math.sin(this.laneDrift) * 0.6;
    const tx = tgt.x + tgt.lx * lane, tz = tgt.z + tgt.lz * lane;
    const dx = tx - veh.x, dz = tz - veh.z;
    const want = Math.atan2(dx, dz);
    let err = want - veh.heading; err = Math.atan2(Math.sin(err), Math.cos(err));
    // velocidad segura según la curva más cerrada de los próximos metros
    let maxCurv = 0;
    const horizon = Math.round(10 + speed * 1.1);
    for (let k = 2; k < horizon; k += 2) {
      const c = Math.abs(S[(pr.i + k) % N].curv);
      // a mayor distancia, más margen para frenar
      const dist = k * 2;
      const allowed = Math.sqrt(Math.max(0, (speed * speed) - 2 * 7 * dist));
      maxCurv = Math.max(maxCurv, c * (allowed > 0 ? 1 : 0.7));
    }
    const mu = 1.05 * (veh.spec.tire.mu / 1.05);
    const drift = this.style === 'drift';
    let vSafe = Math.sqrt((mu * 9.81 * (drift ? 0.9 : 1.05)) / Math.max(0.004, maxCurv)) * this.skill;
    vSafe = Math.min(vSafe, drift ? 34 : 75);
    if (drift) vSafe = Math.max(vSafe, 13);
    let throttle = speed < vSafe ? 1 : speed < vSafe * 1.08 ? 0.35 : 0;
    let brake = speed > vSafe * 1.12 ? Math.min(1, (speed - vSafe) / 8) : 0;
    let steer = Math.max(-1, Math.min(1, err * 2.2 + veh.r * -0.08));
    let handbrake = 0;
    if (drift) {
      // curvatura de los próximos ~30 m: decide si derrapar y hacia qué lado
      let cA = 0;
      for (let k = 3; k < 18; k++) cA += S[(pr.i + k) % N].curv;
      cA /= 15;
      const dir = -Math.sign(cA) || 1; // curv + = derecha; dir + = izquierda (como la dirección)
      const b = -veh.beta * 57.3 * dir; // ángulo de derrape hacia el lado de la curva (grados)
      const turn = Math.abs(cA) > 0.0055;
      // dirección de la velocidad respecto al punto objetivo (corrige la línea durante el derrape)
      const velH = Math.atan2(veh.vx, veh.vz);
      let errV = want - velH; errV = Math.atan2(Math.sin(errV), Math.cos(errV)) * dir;
      // fases: grip → inicio (freno de mano) → compromiso (gas y giro) → sostener → salida
      this.phT = (this.phT || 0) + dt;
      const ph = this.phase || 'grip';
      const go = (p) => { this.phase = p; this.phT = 0; };
      if (ph === 'grip' && turn && speed > 11 && (this.cool = Math.max(0, (this.cool || 0) - dt)) <= 0) { go('init'); this.dir = dir; }
      const d = this.dir || dir;
      const bd = -veh.beta * 57.3 * d;
      if (this.phase === 'init') {
        handbrake = this.phT > 0.08 ? 1 : 0; throttle = 0.7; brake = 0; steer = d;
        if (this.phT > 0.32) go('commit');
      } else if (this.phase === 'commit') {
        throttle = 0.85; brake = 0; steer = d * 0.6;
        if (bd > 9 || veh.r * d > 0.9) go('hold'); else if (this.phT > 0.7) { go('grip'); this.cool = 1; }
      } else if (this.phase === 'hold') {
        // el gas controla el ángulo; la dirección (además del contravolante) controla la línea
        const narrow = pr.sample.w < 11 ? 0.7 : 1;
        const bt = turn && dir === d ? (24 + Math.min(16, Math.abs(cA) * 700)) * narrow : 6;
        const ev = errV * (dir === d ? 1 : -1);
        const latIn = pr.lat * d; // + = hacia el interior de la curva
        const e = bt - bd;
        throttle = Math.max(0.15, Math.min(1, 0.6 + e * 0.04));
        const cap = bd > 35 ? 0.15 : bd > 25 ? 0.4 : 1;
        steer = d * Math.max(-1, Math.min(cap, 0.12 + ev * 2.2 - latIn * 0.03 - Math.max(0, veh.r * d - 1.2) * 0.8));
        brake = 0; handbrake = 0;
        if (bd > 55) { throttle = 0.05; steer = -d; }
        // cambio de lado: la curva siguiente va al revés → transición
        if (turn && dir !== d && Math.abs(cA) > 0.009) { this.dir = dir; this.phase = 'commit'; this.phT = 0; }
        else if (bd < 4 && this.phT > 0.5) { go('grip'); this.cool = 0.4; }
        else if (!turn && bd < 12) { go('grip'); this.cool = 0.4; }
      }
    }
    // evitar al de adelante
    for (const o of others) {
      if (o === veh) continue;
      const ox = o.x - veh.x, oz = o.z - veh.z;
      const fwd = ox * Math.sin(veh.heading) + oz * Math.cos(veh.heading);
      const lat = ox * Math.cos(veh.heading) - oz * Math.sin(veh.heading);
      if (fwd > 0 && fwd < 9 && Math.abs(lat) < 2.2) { steer += lat > 0 ? -0.35 : 0.35; if (o.speed < speed - 2) { throttle *= 0.4; } }
    }
    // atascado contra un muro: reversa breve
    const sNow = pr.s;
    // (se mide el avance real: si no avanza sobre el trazado durante 2 s, retrocede 1,5 s girando al revés)
    if (this.recover > 0) {
      this.recover -= dt;
      this.lastS = sNow;
      // en reversa, girar al revés para que el frente quede mirando a lo largo de la pista
      const p0 = pr.sample;
      let he = Math.atan2(p0.tx, p0.tz) - veh.heading; he = Math.atan2(Math.sin(he), Math.cos(he));
      return { throttle: 0, brake: 1, steer: -Math.sign(he || 1), handbrake: 0, auto: true, assist: 0 };
    }
    const L = this.track.length;
    let ds = sNow - (this.lastS ?? sNow); if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L;
    if (throttle > 0.3 && ds < 1.2 * dt) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2);
    if (this.stuck > 2) { this.stuck = 0; this.recover = 1.5; }
    this.lastS = sNow;
    return { throttle, brake, steer, handbrake, auto: true, assist: drift ? 1 : 0.3 };
  }
}
