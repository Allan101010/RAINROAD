// Subida de montaña: la calle cerrada, salen de uno en uno y gana el mejor tiempo. Aquí se calcula cuánto duran los demás, con la fuerza de su moto y las curvas de la ruta.
import { fuerza } from './motos.js';
import { PILOTOS } from './carrera.js';
const G = 9.81, lim = (v, a, b) => v < a ? a : v > b ? b : v;
// segundos que dura una moto desde s0 parada, cada 5 m. ag: cuánto se acuesta; ga: cuánto gas usa; fr: cuánto frena
export function dura(R, s0, s1, m, ag, ga, fr) {
  const D = 5, n = Math.max(2, Math.ceil((s1 - s0) / D) + 1), V = new Float32Array(n), T = new Float32Array(n), M = m.peso + 80;
  for (let i = 0; i < n; i++) { let k = 0; for (const q of [-4, 0, 4]) k = Math.max(k, Math.abs(R.k(s0 + i * D + q))); V[i] = Math.min(R.tope || 99, k > .0015 ? Math.sqrt(ag * (R.mu || 1) * G / k) : 99); }
  for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * fr * (R.mu || 1) * D));
  const fz = v => { let b = 0; for (const c of m.caja) { const r = m.prim * m.fin * c / m.Rt, w = Math.max(v * r * 9.5493, m.corte * .45); if (w <= m.corte) b = Math.max(b, fuerza(m, w) * .9 * r); } return b; };
  let v = 0, y = R.p(s0).y; for (let i = 1; i < n; i++) { const y1 = R.p(s0 + i * D).y, p = lim((y1 - y) / D, -.25, .25); y = y1; const a = Math.min(fz(v) * ga / M, 6.2 * (R.mu || 1)) - .565 * m.cda * v * v / M - G * p - .17, v1 = Math.min(V[i], Math.sqrt(Math.max(1, v * v + 2 * a * D))); T[i] = T[i - 1] + 2 * D / Math.max(.8, v + v1); v = v1; }
  return d => { const u = lim(d / D, 0, n - 1.001), i = u | 0; return T[i] + (T[i + 1] - T[i]) * (u - i); };
}
const MANO = [1, .965, .93, .895, .86]; // del mejor al más lento
// las motos que no son tan fuertes como la de quien juega vienen preparadas, y las que son mucho más fuertes van con menos gas
export function rivales(R, s0, s1, motos, h, f0, fuerzaKg, N = PILOTOS.slice(1)) { const de = (a, b) => a + (b - a) * h; return MANO.map((q, i) => { const f = q * (1 + (Math.random() - .5) * .03); return { n: N[i], m: motos[i], t: dura(R, s0, s1, motos[i], de(.40, .90) * f * f, de(.86, 1.04) * f * lim(Math.sqrt(f0 / fuerzaKg(motos[i])), .8, 1.35), de(4.5, 8.5) * f) }; }); }
// en qué puesto va y contra quién se compara: el que tiene adelante o, si va de primero, el que lo sigue
export function puesto(L, d, t) { const o = L.map(r => [r.t(d), r]).sort((a, b) => a[0] - b[0]), i = o.filter(q => q[0] < t).length, c = o[i ? i - 1 : 0]; return { lugar: i + 1, dif: t - c[0], con: c[1].n }; }
