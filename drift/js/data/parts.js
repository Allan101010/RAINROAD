// Mejoras mecánicas (afectan la física de verdad) y piezas visuales.
// Nivel 0 = de fábrica; 1 = Calle; 2 = Deportivo; 3 = Competición.

export const UPGRADE_LEVELS = 3;

export const UPGRADES = [
  { id: 'engine', icon: '⚙', costMul: 0.16 },
  { id: 'turbo', icon: '🌀', costMul: 0.18 },
  { id: 'transmission', icon: '⛓', costMul: 0.1 },
  { id: 'differential', icon: '◎', costMul: 0.08 },
  { id: 'suspension', icon: '⇕', costMul: 0.1 },
  { id: 'brakes', icon: '⛔', costMul: 0.07 },
  { id: 'tires', icon: '◯', costMul: 0.06 },
  { id: 'ecu', icon: '▦', costMul: 0.09 },
  { id: 'steering', icon: '⟲', costMul: 0.09 },
];

// Costo de una mejora: crece con el nivel y con el precio del auto (mínimo para los baratos).
export function upgradeCost(car, upId, level) {
  const up = UPGRADES.find(u => u.id === upId);
  const basePrice = Math.max(car.price, 9000);
  return Math.round((basePrice * up.costMul * [0, 0.6, 1.3, 2.4][level]) / 50) * 50;
}

// Aplica mejoras y ajustes a la especificación física base del auto.
export function applyUpgrades(p, up = {}, tune = {}) {
  const lv = k => up[k] || 0;
  const q = { ...p };
  // Motor: más potencia y par
  q.power *= 1 + [0, 0.1, 0.2, 0.32][lv('engine')];
  q.torque *= 1 + [0, 0.09, 0.18, 0.28][lv('engine')];
  // Turbo: si es atmosférico lo agrega; si ya tiene, sube la presión y reduce el retraso
  const t = lv('turbo');
  if (t) {
    if (!p.turbo) { q.turbo = [0, 0.25, 0.33, 0.42][t]; q.turboLag = [0, 0.7, 0.6, 0.5][t]; q.power *= 1 + [0, 0.12, 0.24, 0.38][t]; q.torque *= 1 + [0, 0.15, 0.28, 0.42][t]; }
    else { q.power *= 1 + [0, 0.1, 0.2, 0.32][t]; q.torque *= 1 + [0, 0.1, 0.2, 0.3][t]; q.turboLag = p.turboLag * [1, 0.85, 0.72, 0.6][t]; }
  }
  // ECU: potencia y corte más alto
  q.power *= 1 + [0, 0.04, 0.08, 0.13][lv('ecu')];
  q.redline = p.redline + [0, 200, 400, 650][lv('ecu')];
  // Transmisión: cambios más rápidos y relaciones más cerradas
  q.shiftTime = Math.min(p.shiftTime, [p.shiftTime, 0.12, 0.08, 0.05][lv('transmission')]);
  q.efficiency = p.efficiency + [0, 0.02, 0.04, 0.06][lv('transmission')];
  // Diferencial (autoblocante): sostiene el derrape y entrega mejor el par
  q.tireSlide = p.tireSlide + [0, 0.012, 0.024, 0.036][lv('differential')];
  q.gripRear = 1 + [0, 0.01, 0.02, 0.03][lv('differential')];
  // Suspensión: menos balanceo, respuesta más rápida, centro de gravedad más bajo
  const s = lv('suspension');
  q.rollGain = 0.012 * [1, 0.85, 0.7, 0.55][s];
  q.pitchGain = 0.008 * [1, 0.85, 0.7, 0.55][s];
  q.suspensionLag = [0.12, 0.1, 0.085, 0.07][s];
  q.cgHeight = p.cgHeight - [0, 0.02, 0.035, 0.05][s];
  q.gripFront = 1 + [0, 0.02, 0.04, 0.06][s];
  // Frenos
  q.brakeTorque = p.brakeTorque * (1 + [0, 0.15, 0.3, 0.45][lv('brakes')]);
  q.handbrakeTorque = p.handbrakeTorque * (1 + [0, 0.2, 0.4, 0.6][lv('brakes')]);
  // Neumáticos: más agarre y menos desgaste
  q.tireMu = p.tireMu * (1 + [0, 0.04, 0.08, 0.12][lv('tires')]);
  q.tireWearRate = 2.2e-8 * [1, 0.85, 0.7, 0.55][lv('tires')];
  // Dirección: kit de ángulo (clave para el drift)
  q.maxSteerDeg = p.maxSteerDeg + [0, 6, 12, 18][lv('steering')];
  q.steerSpeed = p.steerSpeed * (1 + [0, 0.1, 0.2, 0.3][lv('steering')]);

  // Ajustes finos del jugador (taller): valores -1..1 alrededor de lo de fábrica
  if (tune.brakeBias != null) q.brakeBias = 0.5 + 0.3 * (tune.brakeBias + 1) / 2; // 0.5..0.8
  if (tune.steerLock != null) q.maxSteerDeg *= 0.8 + 0.2 * (tune.steerLock + 1) / 2;
  if (tune.rearGrip != null) q.gripRear = (q.gripRear || 1) * (1 + 0.06 * tune.rearGrip);
  if (tune.frontGrip != null) q.gripFront = (q.gripFront || 1) * (1 + 0.06 * tune.frontGrip);
  if (tune.stiffness != null) q.rollGain = q.rollGain * (1 - 0.3 * tune.stiffness);
  if (tune.finalDrive != null) q.finalDrive = p.finalDrive * (1 + 0.12 * tune.finalDrive);
  return q;
}

// Piezas visuales: cada pieza tiene variantes; precio en monedas.
export const VISUAL_PARTS = {
  spoiler: { prices: [0, 1500, 2500, 4000, 6000] },        // ninguno, labio, ducktail, GT, ala grande
  frontBumper: { prices: [0, 1800, 2600, 3500] },
  rearBumper: { prices: [0, 1500, 2200] },
  hood: { prices: [0, 1600, 2400, 3000] },                  // fábrica, ventilado, toma de aire, fibra de carbono
  skirts: { prices: [0, 1400] },
  diffuser: { prices: [0, 1600, 2800] },
  rims: { prices: [0, 1200, 1500, 1800, 2200, 2600, 3200] },
  rideHeight: { price: 600 },
  tint: { price: 500 },
  underglow: { price: 2500 },
  headlights: { price: 900 },
};

export const PAINT_FINISHES = [
  { id: 'gloss', price: 500, metalness: 0.0, roughness: 0.32, clearcoat: 1 },
  { id: 'metallic', price: 1200, metalness: 0.55, roughness: 0.35, clearcoat: 1 },
  { id: 'pearl', price: 2000, metalness: 0.3, roughness: 0.3, clearcoat: 1, iridescence: 0.6 },
  { id: 'matte', price: 1500, metalness: 0.1, roughness: 0.85, clearcoat: 0 },
  { id: 'chrome', price: 6000, metalness: 1.0, roughness: 0.08, clearcoat: 1 },
];

export const PAINT_COLORS = [
  '#f2f2f2', '#c8ccd2', '#7c8189', '#2a2d33', '#0b0c0e', '#d8102e', '#ff4d1a', '#ff9f1a',
  '#ffd21a', '#a6e22e', '#19c37d', '#0f8a6a', '#19e3ff', '#2a7fff', '#1a3cff', '#14215c',
  '#7b3cff', '#c13cff', '#ff3cc1', '#ff7aa8', '#8a5a2b', '#d8c27a', '#5a6b3a', '#9e1b32',
];

export const VINYLS = [
  { id: 'none', price: 0 }, { id: 'stripes', price: 1500 }, { id: 'side', price: 1800 },
  { id: 'flames', price: 3200 }, { id: 'camo', price: 2600 }, { id: 'checker', price: 2400 },
  { id: 'gradient', price: 2200 }, { id: 'sakura', price: 3500 }, { id: 'lightning', price: 3000 },
  { id: 'number', price: 800 },
];

export const RIM_STYLES = ['5 radios', 'Malla', 'Seis radios', 'Disco', 'Multirradio', 'Tres radios', 'Profundo'];
