// Modelo de neumático: fricción combinada (círculo de fricción) con curva normalizada.
// s = deslizamiento normalizado (1 = pico de agarre). Devuelve la fracción de μ·Fz disponible.
// Más allá del pico baja suavemente hasta `slide` (agarre en deslizamiento), lo que hace
// el drift controlable: la cola no "se suelta" de golpe ni se pega de golpe.
export function tireCurve(s, slide) {
  if (s <= 1) return s * (2 - s);              // sube con pendiente 2 y llega a 1 en el pico
  const k = 1.6;
  return slide + (1 - slide) * Math.exp(-(s - 1) * k);
}

// Derivada numérica estable (para el integrador implícito del eje motriz).
export function tireCurveSlope(s, slide) {
  if (s <= 1) return 2 - 2 * s;
  return -(1 - slide) * 1.6 * Math.exp(-(s - 1) * 1.6);
}

// Superficies: μ multiplicador, resistencia extra (N por kg a 1 m/s) y si genera polvo/humo.
export const SURFACES = {
  asphalt: { mu: 1.0, drag: 0.0, smoke: 'smoke', marks: true },
  curb: { mu: 0.92, drag: 0.02, smoke: 'smoke', marks: true, rumble: 1 },
  concrete: { mu: 0.95, drag: 0.0, smoke: 'smoke', marks: true },
  grass: { mu: 0.55, drag: 0.35, smoke: 'dust', marks: false, rumble: 0.5 },
  gravel: { mu: 0.6, drag: 0.5, smoke: 'dust', marks: false, rumble: 0.8 },
  dirt: { mu: 0.68, drag: 0.25, smoke: 'dust', marks: false, rumble: 0.4 },
};

// Agarre según clima: lluvia reduce mucho, niebla un poco (humedad).
export function weatherGrip(weather, wetness) {
  const w = wetness ?? (weather === 'rain' ? 1 : weather === 'fog' ? 0.2 : 0);
  return 1 - 0.3 * w;
}
