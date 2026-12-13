// Sesión de juego: une física, mundo, autos (jugador + IA), puntuación, vueltas, cámara,
// audio, efectos, repetición y recompensas. Modos: free, practice, drift, driftbattle, tandem,
// race, timeattack (campeonato, desafío diario y eventos se arman con estos).
import * as THREE from 'three';
import { Vehicle } from '../physics/vehicle.js';
import { buildSpec } from '../physics/spec.js';
import { collideCar } from './trackPath.js';
import { CarModel } from './carModel.js';
import { World } from './world.js';
import { Environment, TIME_PRESETS } from './environment.js';
import { Effects } from './effects.js';
import { CameraRig } from './cameraRig.js';
import { DriftScorer } from './scoring.js';
import { t } from '../core/i18n.js';
import { AIDriver } from './ai.js';
import { CAR_BY_ID, CARS } from '../data/cars.js';
import { TRACK_BY_ID } from '../data/tracks.js';
import { EngineSound, TireAudio, crash, countdownBeep, audioCtx } from '../audio/audio.js';
import { defaultCarState } from '../core/save.js';

const STEP = 1 / 240;
const tmpV = new THREE.Vector3();

export const MODE_INFO = {
  free: { laps: 0, time: 0, ai: 0 },
  practice: { laps: 0, time: 0, ai: 0 },
  drift: { laps: 2, time: 150, ai: 0 },
  driftbattle: { laps: 2, time: 150, ai: 3 },
  tandem: { laps: 2, time: 150, ai: 1 },
  race: { laps: 3, time: 0, ai: 5 },
  timeattack: { laps: 3, time: 0, ai: 0 },
};

let aiPalette = ['#19e3ff', '#ff3cc1', '#ffd21a', '#a6e22e', '#ff7a1a', '#f2f2f2', '#2a7fff'];

export class Session {
  constructor(app, cfg) {
    this.app = app;
    this.cfg = cfg;
    this.mode = cfg.mode;
    this.def = TRACK_BY_ID[cfg.track];
    // los modos con rivales o vueltas necesitan un trazado; en explanadas se juega drift libre
    if (!this.def.points && ['race', 'timeattack', 'driftbattle', 'tandem'].includes(this.mode)) this.mode = 'drift';
    const info = MODE_INFO[this.mode] || MODE_INFO.free;
    const hasPath = !!this.def.points;
    this.laps = hasPath && info.laps ? (cfg.laps ?? info.laps) : 0;
    this.timeLimit = hasPath ? (this.laps ? 0 : info.time) : (['drift', 'driftbattle', 'tandem'].includes(this.mode) ? (cfg.timeLimit ?? 120) : 0);
    this.scene = app.scene;
    this.quality = app.quality;
    this.time = 0; this.raceTime = 0;
    this.state = 'loading';
    this.paused = false;
    this.events = [];
    this.replay = [];
    this.recAcc = 0;
    this.build();
  }

  build() {
    const cfg = this.cfg, app = this.app;
    this.env = new Environment(app.renderer, this.scene, this.quality);
    this.env.dynamic = cfg.time === 'dynamic';
    this.env.setTime(cfg.time === 'dynamic' ? 17.2 : TIME_PRESETS[cfg.time || this.def.time] ?? 13);
    this.world = new World(this.def, this.scene, this.env, this.quality);
    this.track = this.world.track;
    this.env.setWeather(cfg.weather || this.def.weather || 'clear');
    this.world.setWet(this.env.wetness);
    this.effects = new Effects(this.scene, this.quality);
    this.rig = new CameraRig(app.camera);
    this.rig.setMode(app.profile.settings.camera || 0);
    // jugador
    const carState = cfg.carState || defaultCarState(cfg.car);
    this.player = this.makeCar(CAR_BY_ID[cfg.car], carState, 0, true);
    // rivales
    const info = MODE_INFO[this.mode] || {};
    let nAI = cfg.opponents ?? info.ai ?? 0;
    if (!this.def.points || !info.ai) nAI = 0; // libre, escuela y contrarreloj: sin rivales
    if (this.mode === 'tandem') nAI = 1;
    const pool = CARS.filter(c => c.level <= Math.max(3, (app.profile.level || 1) + 2));
    for (let i = 0; i < nAI; i++) {
      const car = this.mode === 'tandem' ? CAR_BY_ID[cfg.car] : pool[(i * 5 + 3) % pool.length];
      const st = defaultCarState(car.id);
      st.custom.paint = { color: aiPalette[i % aiPalette.length], finish: 'metallic', vinyl: ['stripes', 'side', 'number', 'flames'][i % 4], color2: '#111111', number: 10 + i };
      st.custom.rims = (i * 3) % 7; st.custom.spoiler = i % 3 === 0 ? 3 : 0;
      // los rivales mejoran con el nivel del jugador
      const lvl = Math.min(3, Math.floor((app.profile.level || 1) / 4));
      for (const k of ['engine', 'tires', 'suspension', 'steering']) st.up[k] = lvl;
      const c = this.makeCar(car, st, i + 1, false);
      const style = ['driftbattle', 'tandem'].includes(this.mode) ? 'drift' : 'race';
      c.ai = new AIDriver(this.track, { style, skill: (cfg.aiSkill ?? 0.86) + i * 0.025 - (this.mode === 'race' ? 0 : 0.05), lane: ((i % 3) - 1) * 2 });
      c.name = ['Kenta', 'Lucía', 'Marco', 'Aiko', 'Diego', 'Sofía', 'Ryo'][i % 7];
    }
    this.cars = [this.player, ...(this.ais || [])];
    // salida
    if (this.mode === 'tandem' && this.ais?.length) {
      // el líder sale adelante
      const lead = this.ais[0];
      const p0 = this.track.startPose(0);
      this.placeAt(lead, p0);
      const N = this.track.samples.length;
      const back = this.track.samples[(p0.i - 6 + N) % N];
      this.placeAt(this.player, { x: back.x, z: back.z, heading: Math.atan2(back.tx, back.tz) });
    } else {
      this.cars.forEach((c, i) => this.placeAt(c, this.track.startPose(this.mode === 'race' ? i : (i === 0 ? 0 : i + 1))));
      if (this.mode === 'race') { const pl = this.cars.length - 1; this.placeAt(this.player, this.track.startPose(pl)); this.ais.forEach((c, i) => this.placeAt(c, this.track.startPose(i))); }
    }
    // luz de faros del jugador
    if (this.quality.level > 0) {
      const spot = new THREE.SpotLight(0xf2f6ff, 0, 70, 0.55, 0.6, 1.2);
      spot.position.set(0, 0.8, 2.2);
      spot.target.position.set(0, 0, 14);
      this.player.model.root.add(spot, spot.target);
      this.headlight = spot;
    }
    this.scorer = this.player.scorer;
    this.env.nightListeners.push(n => this.onNight(n));
    this.onNight(this.env.night);
    // audio
    if (audioCtx()) {
      this.engine = new EngineSound(CAR_BY_ID[cfg.car].sound);
      this.tires = new TireAudio();
    }
    this.countdown = this.mode === 'free' || this.mode === 'practice' ? 0 : 3.5;
    this.state = this.countdown > 0 ? 'countdown' : 'running';
    this.lastBeep = 4;
    this.rig.update(0.016, this.player.veh, this.player.model, this.track);
    this.tutorialStep = 0;
  }

  makeCar(car, st, idx, isPlayer) {
    const veh = new Vehicle(buildSpec(car, st.up, st.tune));
    const model = new CarModel(car, st.custom, { quality: isPlayer ? Math.max(1, this.quality.level) : Math.min(1, this.quality.level) });
    this.scene.add(model.root);
    const c = { car, st, veh, model, idx, isPlayer, hint: { i: null }, lap: 0, lapStart: 0, lastLap: null, bestLap: null, cp: 0, progress: 0, finished: false, finishTime: null, scorer: new DriftScorer(), wrongWay: 0, damage: 0, lastS: null };
    c.env = this.world.physicsEnv(c.hint);
    const self = this;
    Object.defineProperty(c.env, 'grip', { get() { return self.env.grip; } });
    if (!isPlayer) (this.ais ||= []).push(c);
    return c;
  }

  placeAt(c, pose) {
    const y = this.track.heightAt(pose.x, pose.z);
    c.veh.reset(pose.x, pose.z, pose.heading, y);
    c.hint.i = null;
    const pr = this.track.samples.length ? this.track.project(pose.x, pose.z) : null;
    c.lastS = pr ? pr.s : 0;
    c.hint.i = pr ? pr.i : null;
    c.model.sync(c.veh, 0);
  }

  onNight(n) {
    const lightsOn = n > 0.25 || this.env.weather !== 'clear';
    for (const c of this.cars || []) c.lightsOn = lightsOn;
    if (this.headlight) this.headlight.intensity = lightsOn ? 60 + n * 90 : 0;
    this.effects.setLight(0.35 + (1 - n) * 0.65);
  }

  // Lleva el auto a la pista (botón reiniciar)
  resetCar(c) {
    if (this.track.samples.length) {
      const pr = this.track.project(c.veh.x, c.veh.z, c.hint.i);
      const p = this.track.samples[pr.i];
      this.placeAt(c, { x: p.x, z: p.z, heading: Math.atan2(p.tx, p.tz) });
      c.lastS = p.s;
    } else {
      const s = this.def.start;
      this.placeAt(c, s);
    }
    if (c.isPlayer) { c.scorer.bank(); this.rig.snap = true; }
  }

  // ---------- bucle ----------
  update(dt, input) {
    if (this.paused || this.state === 'loading') return;
    dt = Math.min(dt, 1 / 20);
    this.time += dt;
    const ctl = input.read(dt);
    if (input.take('camera')) { this.rig.next(); this.app.profile.settings.camera = this.rig.mode; }
    if (input.take('reset')) this.resetCar(this.player);
    if (input.take('pause')) { this.app.ui.pauseSession?.(); return; }

    if (this.state === 'countdown') {
      this.countdown -= dt;
      const n = Math.ceil(this.countdown);
      if (n < this.lastBeep && n >= 0) { this.lastBeep = n; countdownBeep(n === 0); this.app.ui.hud.countdown(n); }
      ctl.throttle = Math.min(ctl.throttle, 1); ctl.brake = 1; ctl.handbrake = 1;
      if (this.countdown <= 0) { this.state = 'running'; this.raceTime = 0; this.cars.forEach(c => { c.lapStart = 0; }); }
    }
    // 'waiting': el jugador ya terminó la batalla y los rivales completan su recorrido
    const running = this.state === 'running' || this.state === 'waiting';
    if (running) this.raceTime += dt;
    if (this.state === 'waiting') {
      this.waitT += dt;
      if (this.ais.every(c => c.finished) || this.waitT > 45) this.finalize();
    }
    if (this.state === 'finished' || this.state === 'waiting') { ctl.throttle = 0; ctl.brake = 0.3; ctl.steer = 0; ctl.handbrake = 0; }

    // controles de IA
    const vehs = this.cars.map(c => c.veh);
    for (const c of this.ais || []) {
      c.ctl = this.state === 'countdown' ? { throttle: 0, brake: 1, steer: 0, handbrake: 0, auto: true } : c.ai.control(c.veh, dt, vehs);
      if (c.finished) { c.ctl.throttle = 0.3; }
    }
    // física con paso fijo
    this.acc = (this.acc || 0) + dt;
    let steps = 0;
    while (this.acc >= STEP && steps < 12) {
      for (const c of this.cars) c.veh.step(STEP, c.isPlayer ? ctl : c.ctl, c.env);
      this.collisions();
      this.acc -= STEP; steps++;
    }
    if (steps >= 12) this.acc = 0;

    // estado por auto: vueltas, puntuación, efectos
    for (const c of this.cars) this.carLogic(c, dt, running);
    const hits = this.world.updateCones(dt, this.player.veh);
    if (hits) { this.player.conesHit = (this.player.conesHit || 0) + hits; }
    this.effects.update(dt);
    this.env.update(dt, this.app.camera, tmpV.set(this.player.veh.x, this.player.veh.y, this.player.veh.z), { x: this.player.veh.vx, z: this.player.veh.vz });

    // cámara
    if ((this.state === 'finished' || this.state === 'waiting') && this.finishCam) this.rig.cinematic(dt, this.player.veh.x, this.player.veh.y, this.player.veh.z, this.player.veh.heading, this.player.veh.speed, this.track, this.time);
    else this.rig.update(dt, this.player.veh, this.player.model, this.track);

    // audio
    const v = this.player.veh;
    if (this.engine) {
      this.engine.update(v.rpm, v.throttleApplied, v.boost, v.blowoff, v.limiter, v.shiftEvent, v.spec.engine.redline);
      const wheels = v.wheels;
      const slip = Math.max(...wheels.map(w => (w.surface === 'asphalt' || w.surface === 'concrete' || w.surface === 'curb') ? w.slip : 0));
      const rumble = Math.max(...wheels.map(w => w.surface === 'curb' ? 1 : w.surface === 'grass' || w.surface === 'gravel' || w.surface === 'dirt' ? 0.6 : 0));
      this.tires.update(slip, v.speed, rumble, this.env.weather === 'rain', this.env.wetness > 0.5);
    }
    // llamaradas en cortes de inyección
    if ((v.limiter > 0.05 || v.blowoff > 0.95) && Math.random() < 0.35 && this.player.model.exhaustPos) {
      const p = this.player.model.exhaustPos.clone();
      this.player.model.body.localToWorld(p);
      this.effects.flame(0, p, 0.35 + Math.random() * 0.3);
    }

    // repetición (30 Hz)
    this.recAcc += dt;
    if (this.recAcc >= 1 / 30 && this.replay.length < 30 * 60 * 6) {
      this.recAcc = 0;
      this.replay.push(this.cars.map(c => { const q = c.veh; return [q.x, q.y, q.z, q.heading, q.pitch, q.roll, q.groundPitch, q.groundRoll, q.steer, q.omegaF, q.omegaR, ...q.wheels.map(w => w.slip), q.rpm, q.throttleApplied, q.brakeApplied]; }));
    }

    // fin por tiempo
    if (this.state === 'running' && this.timeLimit && this.raceTime >= this.timeLimit) this.finish();
    // tutorial
    if (this.mode === 'practice') this.tutorial(ctl);
    // HUD
    this.app.ui.hud.update(this, dt);
    for (const e of this.scorer.popEvents()) this.app.ui.hud.driftEvent(e);
  }

  carLogic(c, dt, running) {
    const v = c.veh;
    // colisiones con muros (con daño visual y sonido)
    // (las aplica collisions(); aquí solo visual y audio del impacto más fuerte)
    if (c.impact > 3) {
      const strength = Math.min(1, (c.impact - 3) / 14);
      if (c.hitPoint) {
        const local = new THREE.Vector3(c.hitPoint.x - v.x, 0.55, c.hitPoint.z - v.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -v.heading);
        const dir = new THREE.Vector3(c.hitPoint.nx, 0, c.hitPoint.nz).applyAxisAngle(new THREE.Vector3(0, 1, 0), -v.heading);
        c.model.damage(local, dir, strength * 0.12);
        if (c.hitPoint.scrape > 4 || c.impact > 6) this.effects.spark(c.hitPoint.x, v.y, c.hitPoint.z, v.vx, v.vz, Math.round(6 + strength * 14));
      }
      c.damage = Math.min(1, c.damage + strength * 0.08);
      if (c.isPlayer) { crash(strength); this.rig.bump(strength); this.app.ui.hud.flash?.(); if (this.app.profile.settings.haptics && navigator.vibrate) navigator.vibrate(Math.round(20 + strength * 60)); this.player.crashes = (this.player.crashes || 0) + 1; }
    }
    const collided = c.impact > 4.5;
    c.impact = 0;
    // progreso de vuelta
    if (this.track.samples.length) {
      const pr = this.track.project(v.x, v.z, c.hint.i);
      c.hint.i = pr.i;
      const L = this.track.length;
      let ds = pr.s - c.lastS;
      if (ds < -L / 2) ds += L; else if (ds > L / 2) ds -= L;
      c.progress += ds;
      c.lastS = pr.s;
      const p = pr.sample;
      // sentido contrario
      const dot = Math.sin(v.heading) * p.tx + Math.cos(v.heading) * p.tz;
      c.wrongWay = dot < -0.4 && v.speed > 4 ? c.wrongWay + dt : 0;
      if (running && !c.finished && this.laps) {
        const lapsDone = Math.floor(c.progress / L);
        if (lapsDone > c.lap) {
          const lapTime = this.raceTime - c.lapStart;
          c.lap = lapsDone; c.lapStart = this.raceTime; c.lastLap = lapTime;
          if (c.bestLap == null || lapTime < c.bestLap) c.bestLap = lapTime;
          if (c.isPlayer) this.app.ui.hud.lap(c.lap, this.laps, lapTime, c.bestLap === lapTime);
          if (c.lap >= this.laps) { c.finished = true; c.finishTime = this.raceTime; if (c.isPlayer) this.finish(); }
        }
      }
      // rival atascado más de 6 s sin avanzar: se reubica en la pista (como el botón del jugador)
      if (running && !c.isPlayer && !c.finished) {
        if (c.progress > (c.stallP ?? -1e9) + 6) { c.stallP = c.progress; c.stallT = 0; } else c.stallT = (c.stallT || 0) + dt;
        if (c.stallT > 6) { this.resetCar(c); c.stallT = 0; if (c.ai) { c.ai.recover = 0; c.ai.phase = 'grip'; c.ai.stuck = 0; } }
      }
      // fuera de pista
      c.offroad = Math.abs(pr.lat) > p.w / 2 + 1.5;
      // muy lejos (atravesó algo): reiniciar
      if (Math.abs(pr.lat) > p.w / 2 + (this.def.wallOffset ?? 3) + 6) this.resetCar(c);
    } else {
      c.offroad = false;
      const pad = this.track.padAt(v.x, v.z);
      if (!pad) this.resetCar(c);
    }
    // puntuación de drift
    if (running && !c.finished) {
      const ctx = { collided, offroad: c.offroad && !this.track.padAt(v.x, v.z), zoneFactor: this.track.zoneFactor(v.x, v.z) };
      if (c.isPlayer || ['driftbattle', 'tandem'].includes(this.mode)) {
        if (c.isPlayer) {
          const rx = v.x - Math.sin(v.heading) * 1.8, rz = v.z - Math.cos(v.heading) * 1.8;
          ctx.wallDist = this.track.wallDistance(rx, rz);
          if (this.mode === 'tandem' && this.ais?.[0]) { const l = this.ais[0].veh; ctx.tandemDist = Math.hypot(l.x - v.x, l.z - v.z); this.tandemDist = ctx.tandemDist; }
        }
        c.scorer.update(dt, v, ctx);
      }
    }
    // efectos de llantas
    const surfMarks = s => s === 'asphalt' || s === 'concrete' || s === 'curb';
    const wet = this.env.wetness > 0.5;
    v.wheels.forEach((w, i) => {
      const slip = w.slip;
      const dirX = Math.sin(v.heading), dirZ = Math.cos(v.heading);
      const sliding = w.sMag > 1.05 && v.speed > 2;
      const markI = sliding && surfMarks(w.surface) ? Math.min(1, (w.sMag - 1.05) * 0.8 + 0.15) : 0;
      this.effects.skid(c.idx * 4 + i, w.x, v.y, w.z, dirX, dirZ, wet ? markI * 0.4 : markI);
      const near = c.isPlayer || Math.hypot(v.x - this.player.veh.x, v.z - this.player.veh.z) < 60;
      if (!near) return;
      if (slip > 3.2 && v.speed > 1) {
        const kind = surfMarks(w.surface) ? (wet ? 'spray' : 'smoke') : 'dust';
        const rate = (slip - 3) * (kind === 'smoke' ? 2.2 : 1.6) * (this.quality.particles > 0 ? 1 : 0.5);
        c.smokeAcc = (c.smokeAcc || 0) + rate * dt;
        while (c.smokeAcc > 1) { c.smokeAcc -= 1; this.effects.emitSmoke(w.x, v.y, w.z, v.vx, v.vz, Math.min(1, slip / 16), kind); }
      } else if (wet && i >= 2 && v.speed > 12 && Math.random() < v.speed * 0.012) this.effects.emitSmoke(w.x, v.y, w.z, v.vx, v.vz, 0.3, 'spray');
    });
    c.model.sync(v, dt);
    c.model.setLights(c.lightsOn, v.brakeApplied > 0.1 ? 1 : 0, v.gear < 0);
  }

  // muros + autos entre sí
  collisions() {
    for (const c of this.cars) {
      const hl = c.car.look.length / 2 - 0.05, hw = c.car.look.width / 2 - 0.02;
      // el modelo está desplazado respecto al CG: aproximamos con el centro del cuerpo
      const r = collideCar(c.veh, this.track, hl, hw);
      if (r.impact > (c.impact || 0)) { c.impact = r.impact; c.hitPoint = r.hit; }
    }
    const n = this.cars.length;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) this.carPair(this.cars[i], this.cars[j]);
  }

  carPair(A, B) {
    const a = A.veh, b = B.veh;
    if (Math.abs(a.x - b.x) > 7 || Math.abs(a.z - b.z) > 7) return;
    const circles = (v, car) => { const fx = Math.sin(v.heading), fz = Math.cos(v.heading); const L = car.look.length * 0.32; return [-L, 0, L].map(k => [v.x + fx * k, v.z + fz * k]); };
    const ca = circles(a, A.car), cb = circles(b, B.car);
    const R = (A.car.look.width + B.car.look.width) / 2 * 0.52;
    for (const [ax, az] of ca) for (const [bx, bz] of cb) {
      const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz);
      if (d >= R || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d, pen = R - d;
      const ma = a.spec.mass, mb = b.spec.mass;
      a.x -= nx * pen * mb / (ma + mb); a.z -= nz * pen * mb / (ma + mb);
      b.x += nx * pen * ma / (ma + mb); b.z += nz * pen * ma / (ma + mb);
      const px = (ax + bx) / 2, pz = (az + bz) / 2;
      const vax = a.vx + a.r * (pz - a.z), vaz = a.vz - a.r * (px - a.x);
      const vbx = b.vx + b.r * (pz - b.z), vbz = b.vz - b.r * (px - b.x);
      const vn = (vbx - vax) * nx + (vbz - vaz) * nz;
      if (vn >= 0) continue;
      const J = -(1.2) * vn / (1 / ma + 1 / mb);
      a.applyImpulse(px, pz, -nx, -nz, J);
      b.applyImpulse(px, pz, nx, nz, J);
      if (-vn > 3) { A.impact = Math.max(A.impact || 0, -vn); B.impact = Math.max(B.impact || 0, -vn); A.hitPoint = { x: px, z: pz, nx: -nx, nz: -nz, scrape: 0 }; B.hitPoint = { x: px, z: pz, nx, nz, scrape: 0 }; }
    }
  }

  // Posiciones (carrera): por vueltas/progreso; drift: por puntos
  standings() {
    if (['driftbattle', 'tandem', 'drift'].includes(this.mode)) {
      return [...this.cars].sort((x, y) => (y.scorer.total + y.scorer.chain) - (x.scorer.total + x.scorer.chain));
    }
    return [...this.cars].sort((x, y) => {
      if (x.finished && y.finished) return x.finishTime - y.finishTime;
      if (x.finished) return -1; if (y.finished) return 1;
      return y.progress - x.progress;
    });
  }

  position() { return this.standings().indexOf(this.player) + 1; }

  tutorial(ctl) {
    const steps = this.app.ui.hud.tutorialSteps;
    if (!steps) return;
    const v = this.player.veh, s = this.scorer;
    const checks = [
      () => v.speed * 3.6 > 40,
      () => ctl.brake > 0.5 && v.speed > 5,
      () => ctl.handbrake > 0.5 && Math.abs(v.beta) > 0.25,
      () => s.drifting && s.driftTime > 1.5,
      () => s.transitions > 0,
      () => s.best > 3000,
    ];
    if (this.tutorialStep < checks.length && checks[this.tutorialStep]()) {
      this.tutorialStep++;
      this.app.ui.hud.tutorialAdvance(this.tutorialStep);
    }
  }

  finish() {
    if (this.state === 'finished' || this.state === 'waiting') return;
    this.finishCam = true;
    this.player.finished = true;
    this.player.scorer.finish();
    // en la batalla de drift se espera a que los rivales terminen su recorrido (máx. 45 s)
    if (this.mode === 'driftbattle' && this.laps && this.ais?.some(c => !c.finished)) {
      this.state = 'waiting'; this.waitT = 0;
      this.app.ui.hud.center?.(t('hud.waiting'), 3);
      return;
    }
    this.finalize();
  }

  finalize() {
    if (this.state === 'finished') return;
    this.state = 'finished';
    for (const c of this.cars) c.scorer.finish();
    this.app.ui.onSessionFinished?.(this.results());
  }

  results() {
    const p = this.player;
    const st = this.standings();
    const pos = st.indexOf(p) + 1;
    const score = p.scorer.total;
    const len = this.track.length || 600;
    const isDriftMode = ['drift', 'driftbattle', 'tandem', 'free', 'practice'].includes(this.mode);
    const target = Math.round((len * (this.laps || 2)) * 9 * (this.cfg.targetMul || 1) / 100) * 100;
    const stars = isDriftMode && this.mode !== 'free' ? (score >= target * 2 ? 3 : score >= target * 1.2 ? 2 : score >= target * 0.6 ? 1 : 0) : 0;
    return {
      mode: this.mode, track: this.def.id, car: this.cfg.car,
      score, best: p.scorer.best, longest: p.scorer.longest, transitions: p.scorer.transitions, maxAngle: p.scorer.maxAngle,
      driftKm: p.scorer.distance / 1000, distanceKm: p.veh.odometer / 1000,
      position: ['race', 'driftbattle', 'tandem'].includes(this.mode) ? pos : 0,
      field: this.cars.length,
      bestLap: p.bestLap, totalTime: p.finishTime ?? this.raceTime,
      finished: this.state === 'finished',
      clean: !(p.crashes > 0), crashes: p.crashes || 0, cones: p.conesHit || 0,
      stars, target,
      standings: st.map(c => ({ name: c.isPlayer ? this.app.profile.name : c.name, car: c.car.id, score: c.scorer.total, time: c.finishTime, bestLap: c.bestLap, player: c.isPlayer, progress: c.progress })),
      tandemAvg: this.tandemDist,
      wear: p.veh.wear.slice(), damage: p.damage,
    };
  }

  // Repetición: aplica un cuadro guardado a los modelos
  replayFrame(i, dt) {
    const f = this.replay[Math.max(0, Math.min(this.replay.length - 1, i))];
    if (!f) return;
    f.forEach((d, k) => {
      const c = this.cars[k]; if (!c) return;
      const fake = { x: d[0], y: d[1], z: d[2], heading: d[3], pitch: d[4], roll: d[5], groundPitch: d[6], groundRoll: d[7], steer: d[8], omegaF: d[9], omegaR: d[10], spec: c.veh.spec };
      c.model.sync(fake, dt);
      for (let w = 0; w < 4; w++) {
        const slip = d[11 + w];
        if (slip > 4 && Math.random() < 0.5) {
          const [px, py] = c.veh.wheelPos[w];
          const fx = Math.sin(d[3]), fz = Math.cos(d[3]);
          this.effects.emitSmoke(d[0] + fx * px + fz * py, d[1], d[2] + fz * px - fx * py, 0, 0, Math.min(1, slip / 16), this.env.wetness > 0.5 ? 'spray' : 'smoke');
        }
      }
      if (c.isPlayer && this.engine) this.engine.update(d[15], d[16], 0, 0, 0, this.engine.lastShift, c.veh.spec.engine.redline);
    });
    const p = f[0];
    this.effects.update(dt);
    this.env.update(dt, this.app.camera, tmpV.set(p[0], p[1], p[2]), null);
    this.rig.cinematic(dt, p[0], p[1], p[2], p[3], 20, this.track, this.time);
  }

  dispose() {
    this.engine?.stop(); this.tires?.stop();
    for (const c of this.cars) { this.scene.remove(c.model.root); c.model.dispose(); }
    this.effects.dispose();
    this.world.dispose();
    this.scene.remove(this.env.sky, this.env.hemi, this.env.sun, this.env.sun.target);
    this.env.dispose();
    this.scene.environment = null;
    this.scene.fog = null;
  }
}
