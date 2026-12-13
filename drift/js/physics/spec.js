// Convierte datos del catálogo (+ mejoras + ajustes) en la especificación que usa Vehicle.
import { applyUpgrades } from '../data/parts.js';

const DEG = Math.PI / 180;

export function buildSpec(car, upgrades = {}, tune = {}) {
  const p = applyUpgrades(car.physics, upgrades, tune);
  return {
    mass: p.mass,
    wheelbase: p.wheelbase,
    frontWeight: p.frontWeight,
    cgHeight: p.cgHeight,
    trackWidth: p.trackWidth,
    wheelRadius: p.wheelRadius,
    inertiaScale: p.inertiaScale ?? 1,
    drivetrain: p.drivetrain,
    awdFront: p.awdFront,
    engine: {
      power: p.power, torque: p.torque, redline: p.redline, idle: p.idle,
      engineBrake: 35 + p.torque * 0.06, inertia: 0.12,
      turbo: p.turbo || 0, turboLag: p.turboLag || 0.6,
    },
    gears: p.gears,
    finalDrive: p.finalDrive,
    reverseRatio: p.reverseRatio,
    shiftTime: p.shiftTime,
    efficiency: Math.min(0.95, p.efficiency),
    brakeTorque: p.brakeTorque,
    brakeBias: p.brakeBias,
    handbrakeTorque: p.handbrakeTorque,
    axleInertia: p.axleInertia,
    tire: { mu: p.tireMu, slide: Math.min(0.95, p.tireSlide), slipAngle: p.slipAngleDeg * DEG, slipRatio: p.slipRatio },
    gripFront: p.gripFront ?? 1,
    gripRear: p.gripRear ?? 1,
    tireWearRate: p.tireWearRate,
    maxSteer: p.maxSteerDeg * DEG,
    steerSpeed: p.steerSpeed,
    dragArea: p.dragArea,
    downforce: p.downforce,
    rollGain: p.rollGain, pitchGain: p.pitchGain, suspensionLag: p.suspensionLag,
    rollFront: 0.55,
  };
}

// Valoraciones 0..100 para las fichas (velocidad, aceleración, manejo, derrape).
export function carRatings(car, upgrades = {}) {
  const p = applyUpgrades(car.physics, upgrades);
  const pw = p.power * 745.7;
  // velocidad máxima limitada por aerodinámica y por la relación más larga
  let v = 30;
  for (let i = 0; i < 40; i++) v = Math.cbrt(Math.max(1, pw * 0.85 - 0.012 * p.mass * 9.81 * v) / (0.6 * p.dragArea));
  const gearV = (p.redline / 60) * 2 * Math.PI * p.wheelRadius / (p.gears[p.gears.length - 1] * p.finalDrive);
  const top = Math.min(v, gearV) * 3.6;
  const p2w = p.power / p.mass * 1000; // hp por tonelada
  const t0100 = Math.max(2.6, 2.1 + 520 / (p2w + 15) * (p.drivetrain === 'AWD' ? 0.85 : 1));
  const handling = Math.min(100, 30 + p.tireMu * 40 + (1 - p.cgHeight) * 25 - p.mass / 200 + (p.downforce || 0) * 6);
  const drift = Math.min(100, (p.drivetrain === 'RWD' ? 42 : p.drivetrain === 'AWD' ? 26 : 8) + p.maxSteerDeg * 0.7 + Math.min(20, p2w / 14) + (p.tireSlide - 0.8) * 60);
  return {
    topSpeed: Math.round(top),
    accel0100: Math.round(t0100 * 10) / 10,
    power: Math.round(p.power), torque: Math.round(p.torque), mass: Math.round(p.mass),
    steer: Math.round(p.maxSteerDeg),
    speedR: Math.round(Math.min(100, top / 3.4)),
    accelR: Math.round(Math.min(100, Math.max(5, 110 - t0100 * 11))),
    handlingR: Math.round(Math.max(5, handling)),
    driftR: Math.round(Math.max(5, drift)),
    pi: Math.round((Math.min(100, top / 3.4) + Math.max(5, 110 - t0100 * 11) + handling + drift) * 2.5),
  };
}
