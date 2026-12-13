// Pruebas de la lógica del juego (sin gráficos): física, pistas, puntuación, economía e IA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vehicle } from '../js/physics/vehicle.js';
import { buildSpec, carRatings } from '../js/physics/spec.js';
import { CARS, CAR_BY_ID } from '../js/data/cars.js';
import { TRACKS, TRACK_BY_ID } from '../js/data/tracks.js';
import { TrackPath, collideCar } from '../js/game/trackPath.js';
import { DriftScorer } from '../js/game/scoring.js';
import { AIDriver } from '../js/game/ai.js';
import * as E from '../js/core/economy.js';

const STEP = 1 / 240;
const flat = { surfaceAt: () => 'asphalt', heightAt: () => 0, grip: 1 };

test('todos los autos aceleran sin valores inválidos y con cifras razonables', () => {
  for (const car of CARS) {
    const v = new Vehicle(buildSpec(car, {}));
    let t100 = null;
    for (let i = 0; i < 240 * 30; i++) {
      v.step(STEP, { throttle: 1, steer: 0, auto: true }, flat);
      if (t100 == null && v.speed * 3.6 >= 100) t100 = i * STEP;
    }
    assert.ok(Number.isFinite(v.x) && Number.isFinite(v.speed), car.id);
    assert.ok(t100 != null && t100 > 3 && t100 < 12, `${car.id} 0-100 = ${t100}`);
    const r = carRatings(car, {});
    assert.ok(r.pi > 0 && r.topSpeed > 150, car.id);
  }
});

test('las mejoras aumentan la potencia', () => {
  const car = CAR_BY_ID.hoshi_ryusei;
  assert.ok(carRatings(car, { engine: 3, turbo: 3 }).power > carRatings(car, {}).power);
});

test('freno de mano y contravolante producen un derrape que se puede sostener', () => {
  const v = new Vehicle(buildSpec(CAR_BY_ID.kaze_sora, {}));
  while (v.speed * 3.6 < 70) v.step(STEP, { throttle: 1, steer: 0, auto: true }, flat);
  let drift = 0;
  for (let i = 0; i < 240 * 6; i++) {
    const t = i * STEP, b = -v.beta * 57.3;
    const inp = t < 0.45 ? { throttle: 0.5, steer: 1, handbrake: t > 0.15 ? 1 : 0, auto: true, assist: 0.7 }
      : { throttle: Math.max(0, Math.min(1, 0.6 + (30 - b) * 0.035)), steer: Math.max(-1, Math.min(1, 0.25 + (30 - b) * 0.03)), auto: true, assist: 0.7 };
    v.step(STEP, inp, flat);
    if (t > 1 && b > 12 && b < 70) drift += STEP;
  }
  assert.ok(drift > 2, `segundos derrapando: ${drift}`);
});

test('las pistas se construyen y el inicio está sobre el asfalto', () => {
  for (const def of TRACKS) {
    const tr = new TrackPath(def);
    const p = tr.startPose(0);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), def.id);
    if (def.points) {
      assert.ok(tr.length > 400, def.id);
      const pr = tr.project(p.x, p.z);
      assert.ok(Math.abs(pr.lat) < def.width / 2, `${def.id} lat ${pr.lat}`);
      assert.ok(tr.walls.length > 10, def.id);
    }
  }
});

test('un auto que choca contra un muro no lo atraviesa', () => {
  const tr = new TrackPath(TRACK_BY_ID.koyo);
  const car = CAR_BY_ID.hoshi_ryusei;
  const v = new Vehicle(buildSpec(car, {}));
  const p = tr.startPose(0);
  // de costado, directo hacia el muro izquierdo
  v.reset(p.x, p.z, p.heading + Math.PI / 2, p.y ?? 0);
  v.vx = Math.sin(v.heading) * 25; v.vz = Math.cos(v.heading) * 25;
  let hit = false;
  for (let i = 0; i < 240 * 3; i++) {
    v.step(STEP, { throttle: 0, steer: 0, auto: true }, flat);
    if (i % 8 === 0 && collideCar(v, tr, car.look.length / 2, car.look.width / 2).impact > 0) hit = true;
  }
  const pr = tr.project(v.x, v.z);
  assert.ok(hit, 'debe detectar el choque');
  assert.ok(Math.abs(pr.lat) < def_w(tr) / 2 + (TRACK_BY_ID.koyo.wallOffset ?? 3) + 1.5, `lat final ${pr.lat}`);
});
function def_w(tr) { return tr.samples[0].w; }

test('puntuación: un derrape suma y un choque borra la cadena', () => {
  const s = new DriftScorer();
  const car = { beta: -0.6, speed: 18, u: 15 };
  for (let i = 0; i < 60; i++) s.update(1 / 30, car, {});
  assert.ok(s.chain > 300, `cadena ${s.chain}`);
  s.update(1 / 30, car, { collided: true });
  assert.equal(s.chain, 0);
  for (let i = 0; i < 60; i++) s.update(1 / 30, car, {});
  for (let i = 0; i < 60; i++) s.update(1 / 30, { beta: 0, speed: 18, u: 18 }, {});
  assert.ok(s.total > 0, 'la cadena se banca al terminar');
});

test('la IA completa una vuelta en carrera', () => {
  const def = TRACK_BY_ID.koyo, tr = new TrackPath(def), car = CAR_BY_ID.kaze_sora;
  const v = new Vehicle(buildSpec(car, {}));
  const p = tr.startPose(0); v.reset(p.x, p.z, p.heading, p.y ?? 0);
  const hint = { i: null };
  const env = { surfaceAt: (x, z) => tr.surfaceAt(x, z, hint.i), heightAt: (x, z) => tr.heightAt(x, z, hint.i), grip: 1 };
  const ai = new AIDriver(tr, { style: 'race', skill: 0.9 });
  let dist = 0, last = null;
  for (let t = 0; t < 90; t += 1 / 30) {
    const c = ai.control(v, 1 / 30, [v]);
    for (let k = 0; k < 8; k++) v.step(STEP, c, env);
    const pr = tr.project(v.x, v.z, hint.i); hint.i = pr.i;
    collideCar(v, tr, car.look.length / 2, car.look.width / 2);
    if (last != null) { let ds = pr.s - last; if (ds < -tr.length / 2) ds += tr.length; if (ds > tr.length / 2) ds -= tr.length; dist += ds; }
    last = pr.s;
  }
  assert.ok(dist > tr.length, `recorrido ${dist.toFixed(0)} de ${tr.length.toFixed(0)}`);
});

test('economía: niveles, premios diarios y compras', () => {
  assert.equal(E.levelFromXp(0), 1);
  assert.ok(E.xpForLevel(5) > E.xpForLevel(4));
  const p = { coins: 1000, level: 1, garage: {}, stats: {} };
  const top = CARS.reduce((a, c) => (c.level > a.level ? c : a));
  assert.equal(E.buyCar(p, top.id).ok, false, 'no se puede comprar sin nivel ni monedas');
  assert.equal(p.coins, 1000, 'una compra fallida no cobra');
  const r = E.sessionReward({ mode: 'drift', score: 30000, finished: true, stars: 2 }, 1);
  assert.ok(r.coins > 0 && r.xp > 0);
});
