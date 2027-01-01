// El garaje: qué piezas hay, cuánto cambian la moto y cómo se mide el antes y el después.
// Lo guardado por moto es un objeto chiquito: { es, mo, tr, pe, fr, su, pi, ac, ca, ar, ma, re, lu, pl }. Sin nada guardado la moto queda de fábrica.
import { fuerza } from './motos.js';
const lim = (v, a, b) => v < a ? a : v > b ? b : v;
// mecánica: cada opción dice qué hace. i: 0 es lo de fábrica
export const MECA = [
  { k: 'mo', t: 'Motor', op: ['De fábrica', 'Etapa 1', 'Etapa 2', 'Etapa 3'], no: ['', 'Filtro y carburación. Un poco más de fuerza.', 'Árbol de levas y culata trabajada. Gira más alto.', 'Motor de competencia. Mucha fuerza arriba, menos en bajas.'] },
  { k: 'es', t: 'Escape', op: ['De fábrica', 'Deportivo', 'De carrera'], no: ['', 'Más ronco, más liviano y con un poco más de fuerza.', 'El más ruidoso y liviano. Gana arriba y pierde algo en bajas.'] },
  { k: 'tr', t: 'Transmisión', op: ['De fábrica', 'Corta', 'Larga'], no: ['', 'Sale más rápido y topa antes.', 'Sale más lento y corre más, si el motor da.'] },
  { k: 'pe', t: 'Peso', op: ['De fábrica', 'Aligerada', 'Al hueso'], no: ['', 'Aros, tornillos y batería livianos.', 'Solo lo necesario. Acelera, frena y dobla mejor.'] },
  { k: 'fr', t: 'Frenos', op: ['De fábrica', 'Deportivos', 'De carrera'], no: ['', 'Mejores pastillas y mangueras.', 'Discos y mordazas de competencia. Muerden más fuerte.'] },
  { k: 'su', t: 'Suspensión', op: ['De fábrica', 'De calle', 'De montaña'], no: ['', 'Más baja y firme: agarra más en pavimento y menos en tierra.', 'Más alta y suave: agarra más en tierra y menos en pavimento.'] }];
export const tiene = K => !!K && MECA.some(p => +K[p.k]);
const M0 = [1, .68, .64, .44, .78];
export function conPiezas(m, K) {
  if (!K || !Object.keys(K).length) return m; const q = { ...m, ca: { ...m.ca }, gar: K }, es = +K.es || 0, mo = +K.mo || 0, tr = +K.tr || 0, pe = +K.pe || 0, fr = +K.fr || 0, su = +K.su || 0;
  if (mo || es) { const gi = [0, .01, .035, .07][mo] * m.corte, x = 1 + gi / m.corte; // u: qué tan arriba va el motor, de 0 a 1
    q.par = m.par.map(([r, n]) => { const u = lim((r / m.corte - .2) / .7, 0, 1), a = [1, 1.05, 1.06 + .05 * u, .97 + .22 * u][mo], b = [1, 1.02 + .02 * u, .97 + .10 * u][es]; return [r * x, n * a * b]; }); q.corte = Math.round(m.corte * x); q.sube = m.sube * x; q.baja = m.baja * x; q.inercia = m.inercia * [1, 1, .92, .82][mo]; }
  if (tr) q.fin = m.fin * [1, 1.10, .91][tr];
  q.peso = Math.round(m.peso * [1, .955, .90][pe] - [0, 2, 3.5][es]); if (pe) q.ca.ra = (m.ca.ra || 1) * [1, 1.03, 1.06][pe];
  if (fr) { q.freno = m.freno * [1, 1.08, 1.15][fr]; q.fk = [1, 1.06, 1.11][fr]; q.ca.mor = (m.ca.mor || 14) * [1, 1.15, 1.3][fr]; }
  if (su) { const M = m.mu || M0, c = su === 1; q.mu = c ? [M[0] * 1.03, M[1] * .95, M[2] * .95, M[3] * .93, M[4] * .95] : [M[0] * .97, M[1] * 1.05, M[2] * 1.06, M[3] * 1.08, M[4] * 1.05]; q.ca.hu = (m.ca.hu || 1) * (c ? .7 : 1.12); q.ca.ra = (q.ca.ra || 1) * (c ? 1.06 : .97); q.baj = c ? .024 : -.030; }
  return q;
}
// mide la moto en seco y a nivel, con las mismas cuentas del juego
export function rinde(m, ag = 1) {
  const M = m.peso + 78, G = 9.81, mu = (m.mu || M0)[0], tope = mu * G * .78; let v = 0, t = 0, mar = 1, c100 = 0, c = 0, vm = 0, pr = 0;
  while (t < 90) { const rel = m.prim * m.fin * m.caja[mar - 1], a = rel / m.Rt * 9.5493; let r = v * a; if (r > m.sube && mar < m.caja.length) { mar++; c = .08; continue; } if (r > m.corte) break; r = Math.max(r, m.ral + (m.ciclo === 2 ? 4300 : 3000)); c = Math.max(0, c - .02);
    const F = c ? 0 : fuerza(m, r) * .9 * rel / m.Rt, ac = Math.min(F / M, tope) - (.5 * 1.15 * m.cda * v * v) / M - G * .017; v = Math.max(0, v + ac * .02); t += .02; if (!c100 && v > 27.78) c100 = t; if (v > vm) vm = v; if (t > 20 && t - pr > 5) { if (vm - (m._u || 0) < .05) break; m._u = vm; pr = t; } } delete m._u;
  const k = m.fk || 1, d = Math.min(ag * m.freno * 1.02, mu * G * 1.02 * ag * k) + Math.min(ag * m.freno * .26, mu * G * .36 * ag * k);
  const hp = Math.max(...m.par.map(p => p[0] * p[1])) / 7127;
  return { hp, nm: Math.max(...m.par.map(p => p[1])), kg: m.peso, c100, vm: vm * 3.6, fre: 22.22 ** 2 / 2 / d, est: lim(128 - 34 * (m.ca.hu || 1) + (m.L - 1.4) * 60 - (m.baj || 0) * -260, 20, 100) };
}
// colores para pintura, aros y traje
export const COL = ['#c3141c', '#f26a10', '#f2c40f', '#2f9e3f', '#1560cf', '#5a2ca0', '#f1f3f2', '#8d9398', '#15171a', '#c79a3a', '#e2356f', '#16b3b0'], NCO = ['Rojo', 'Anaranjado', 'Amarillo', 'Verde', 'Azul', 'Morado', 'Blanco', 'Gris', 'Negro', 'Dorado', 'Rosado', 'Turquesa'];
export const LUZ = [null, ['#e4efff', 1.35], ['#ffcf6b', 1.1]];
