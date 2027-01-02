// La plata, los niveles, los retos, los trofeos, la Copa y el fantasma. Aquí solo van las cuentas; las pantallas están en juego.js.
import { MOTOS } from './motos.js';
import { MECA } from './garaje.js';
const lim = (v, a, b) => v < a ? a : v > b ? b : v;
export const col = n => '₡' + Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, '.'), corto = n => n >= 1e6 ? '₡' + (n / 1e6).toFixed(n % 1e6 ? n % 1e5 ? 2 : 1 : 0).replace('.', ',') + ' M' : '₡' + Math.round(n / 1e3) + ' mil';
// precios inventados para el juego, no de mercado
const VALE = { pulsar: 1.1e6, dt175: 1.4e6, dual: 1.9e6, dt200: 2.1e6, banshee: 3.2e6, ktm390: 3.6e6, mt450: 4.5e6, nk675: 4.9e6, yz450: 5.2e6, crf450: 5.2e6, crf450l: 5.6e6, cb650: 5.9e6, t700: 7.4e6, mt09: 7.6e6, h2: 19.5e6 };
export const precio = id => VALE[id] || 4e6, venta = id => Math.round(precio(id) * .65 / 5e4) * 5e4;
const PIE = { mo: [0, .07, .15, .28], es: [0, .05, .11], tr: [0, .03, .03], pe: [0, .06, .14], fr: [0, .05, .11], su: [0, .05, .05] }, ADO = { pi: 6e4, ac: 45e3, ca: 3e4, ar: 8e4, ma: 35e3, lu: 4e4, ra: 14e4 }, ROPA = { t: 9e4, c: 25e3, h: 25e3, g: 2e4, m: 65e3, j: 7e4 };
const PIDE = { mo3: 8, mo2: 4, es2: 5, pe2: 5, fr2: 4 }; // nivel que pide cada pieza fuerte
export const pideN = (k, v) => PIDE[k + v] || 0;
// lo que vale una pieza, un adorno o la ropa (id '_p'); 0 es gratis
export const cuesta = (id, k, v) => !v ? 0 : id === '_p' ? ROPA[k] || 0 : PIE[k] ? Math.max(4e4, Math.round(precio(id) * PIE[k][+v] / 5e3) * 5e3) : ADO[k] || 0;
// ---------- el estado, que va dentro de lo guardado ----------
export const nueva = e => { const q = Object.assign({ on: 0, plata: 3e5, motos: ['dual'], gar: {}, pil: {}, hay: {}, xp: 0, log: {}, dia: {}, sem: {}, cam: { i: 0, p: [0, 0, 0, 0, 0, 0] }, n: 0 }, e); q.est = { km: 0, seg: 0, vel: 0, cab: 0, aire: 0, pts: 0, gan: 0, per: 0, dra: 0, sub: 0, fug: 0, rut: 0, cai: 0, cam: 0, tot: 0, ...e?.est }; q.motos = q.motos.filter(id => MOTOS.some(m => m.id === id)); if (!q.motos.length) q.motos = ['dual']; return q; };
export const compro = (e, id, k, v) => !cuesta(id, k, v) || !!e.hay[id]?.includes(k + v);
const sube = n => 250 * n * (n - 1); // experiencia que pide cada nivel
export const nivel = xp => { let n = 1; while (sube(n + 1) <= xp) n++; return { n, t: TIT.findLast(q => n >= q[0])[1], f: (xp - sube(n)) / (sube(n + 1) - sube(n)), falta: sube(n + 1) - xp }; };
const TIT = [[1, 'Novato'], [3, 'De barrio'], [5, 'Ruteador'], [8, 'De montaña'], [12, 'Corredor'], [17, 'Profesional'], [23, 'Leyenda']];
// ---------- retos ----------
const mil = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const DIA = [['km', [6, 10, 15], n => `Recorra ${n} km`], ['cab', [25, 50, 90], n => `Haga un caballito de ${n} m sin caerse`], ['gan', [1, 2, 3], n => n > 1 ? `Gane ${n} carreras` : 'Gane una carrera'], ['dra', [1, 2, 3], n => n > 1 ? `Gane ${n} veces en el drag` : 'Gane una vez en el drag'], ['fug', [1, 1, 2], n => n > 1 ? `Escápese ${n} veces de la policía` : 'Escápese de la policía'], ['vel', [110, 120, 130], n => `Llegue a ${n} km/h`], ['tot', [2000, 4000, 7000], n => `Sume ${mil(n)} puntos en Stunt`], ['rut', [1, 1, 2], n => n > 1 ? `Termine ${n} carreras` : 'Termine una carrera']];
const SEM = [['km', 70, 'Recorra 70 km en la semana'], ['gan', 8, 'Gane 8 carreras'], ['dra', 8, 'Gane 8 veces en el drag'], ['tot', 25000, 'Sume 25.000 puntos en Stunt'], ['rut', 12, 'Termine 12 carreras'], ['fug', 5, 'Escápese 5 veces de la policía']];
// solo salen retos de lo que ya se abrió en la historia; la lista queda fija al empezar el día o la semana
const SOLO = { dra: '3a', fug: '3b', tot: '4a' }, abre = e => Object.keys(SOLO).filter(k => e.his?.[SOLO[k]]).join();
const puede = (a, k) => !SOLO[k] || (a || '').split(',').includes(k);
const MAX = new Set(['cab', 'vel', 'pts', 'aire']); // de estos vale el mejor, no la suma
const clv = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, lunes = d => { const q = new Date(d.getFullYear(), d.getMonth(), d.getDate()); q.setDate(q.getDate() - (q.getDay() + 6) % 7); return q; };
const azar = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const g = () => { h = Math.imul(h ^ h >>> 15, 2246822519) + 0x9e3779b9 | 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; }; g(); g(); return g; };
export function retos(e, hoy = new Date()) {
  const d = clv(hoy), s = clv(lunes(hoy)); if (e.dia.f !== d) e.dia = { f: d, a: abre(e), v: [0, 0, 0], h: [0, 0, 0] }; if (e.sem.f !== s) e.sem = { f: s, a: abre(e), v: 0, h: 0 };
  const r = azar(d), P = DIA.filter(q => puede(e.dia.a, q[0])), Z = SEM.filter(q => puede(e.sem.a, q[0])), L = [0, 1, 2].map(i => { const q = P.splice(r() * P.length | 0, 1)[0], n = q[1][i]; return { k: q[0], n, t: q[2](n), p: [6e4, 1e5, 16e4][i], x: [60, 100, 160][i], v: Math.min(n, e.dia.v[i]), h: e.dia.h[i], i }; }), w = Z[azar('s' + s)() * Z.length | 0];
  L.push({ k: w[0], n: w[1], t: w[2], p: 6e5, x: 600, v: Math.min(w[1], e.sem.v), h: e.sem.h, i: 3 }); return L;
}
// ---------- trofeos ----------
export const LOGROS = [
  ['ini', 'Primera carrera', 'Termine una carrera', 5e4, s => s.rut >= 1], ['gan1', 'Primera victoria', 'Gane una carrera', 5e4, s => s.gan >= 1], ['gan25', 'Nadie lo alcanza', 'Gane 25 carreras', 5e5, s => s.gan >= 25],
  ['sub1', 'Rey de la montaña', 'Gane una subida de montaña', 1e5, s => s.sub >= 1], ['sub15', 'Nadie sube más rápido', 'Gane 15 subidas de montaña', 5e5, s => s.sub >= 15],
  ['dra1', 'Buena salida', 'Gane en el drag', 5e4, s => s.dra >= 1], ['dra20', 'Rey del drag', 'Gane 20 veces en el drag', 4e5, s => s.dra >= 20], ['fug1', 'Se les fue', 'Escápese de la policía', 1e5, s => s.fug >= 1], ['fug15', 'Fantasma de la Segunda', 'Escápese 15 veces de la policía', 5e5, s => s.fug >= 15],
  ['cab50', 'En una llanta', 'Caballito de 50 m', 5e4, s => s.cab >= 50], ['cab200', 'Buen equilibrio', 'Caballito de 200 m', 25e4, s => s.cab >= 200], ['cab600', 'Maestro del caballito', 'Caballito de 600 m', 8e5, s => s.cab >= 600],
  ['vel150', 'Ciento cincuenta', 'Llegue a 150 km/h', 5e4, s => s.vel >= 150], ['vel200', 'Doscientos', 'Llegue a 200 km/h', 15e4, s => s.vel >= 200], ['vel280', 'Como un avión', 'Llegue a 280 km/h', 4e5, s => s.vel >= 280],
  ['aire', 'Alas', 'Pase un segundo en el aire', 1e5, s => s.aire >= 1], ['stu', 'Artista', 'Haga 5.000 puntos en una ronda de Stunt', 2e5, s => s.pts >= 5000], ['km100', 'Cien kilómetros', 'Recorra 100 km', 15e4, s => s.km >= 100], ['km1000', 'Costa Rica entera', 'Recorra 1.000 km', 15e5, s => s.km >= 1000],
  ['mot5', 'Buena cochera', 'Tenga 5 motos', 3e5, (s, e) => e.motos.length >= 5], ['mott', 'Coleccionista', 'Tenga todas las motos', 2e6, (s, e) => e.motos.length >= MOTOS.length], ['camp', 'Campeón nacional', 'Gane la Copa nacional', 1e6, s => s.cam >= 1]];
// suma plata (solo si se juega con plata) y experiencia
export const paga = (e, p, x) => { if (e.on) e.plata = Math.max(0, e.plata + p); const a = nivel(e.xp).n; e.xp += x; const b = nivel(e.xp).n; return b > a ? [`Subió al nivel ${b}`] : []; };
// anota algo que pasó; devuelve lo que se cumplió con eso
export function anota(e, k, v) {
  if (!(v > 0)) return []; const o = [], R = retos(e), s = e.est, mas = a => MAX.has(k) ? Math.max(a, v) : a + v; s[k] = mas(s[k] || 0);
  for (const r of R) { if (r.k !== k || r.h) continue; const q = mas(r.i < 3 ? e.dia.v[r.i] : e.sem.v), ya = q >= r.n ? 1 : 0; if (r.i < 3) { e.dia.v[r.i] = q; e.dia.h[r.i] = ya; } else { e.sem.v = q; e.sem.h = ya; } if (ya) o.push(`Reto cumplido: ${r.t}${e.on ? '. ' + col(r.p) : ''}`, ...paga(e, r.p, r.x)); } return o;
}
export const trofeos = e => { const o = []; for (const [id, n, , p, f] of LOGROS) if (!e.log[id] && f(e.est, e)) { e.log[id] = 1; o.push(`Trofeo: ${n}${e.on ? '. ' + col(p) : ''}`, ...paga(e, p, 150)); } return o; };
// ---------- campeonato ----------
export const PILOTOS = ['Usted', 'Chepe Rojas', 'Mari Solano', 'Beto Vargas', 'Nano Quesada', 'Lucía Chaves'], PTS = [25, 20, 16, 13, 11, 10], GC = [45e4, 28e4, 18e4, 1e5, 8e4, 6e4];
export const FECHAS = [{ n: 'Drag de 200 m', re: 4, tr: 0 }, { n: 'Las Palomas', re: 30, tr: 0 }, { n: 'El Zaíno', re: 31, tr: 0 }, { n: 'Playa Cenízaro', re: 32, tr: 0, cl: 1 }, { n: 'Drag de 800 m', re: 4, tr: 2 }, { n: 'Puerto Amapola de noche', re: 33, tr: 0, cl: 3 }];
const FZA = [0, 1, .86, .74, .62, .5];
export function corrida(e, lugar) { // lugar de quien juega: 0 es primero
  const c = e.cam, L = [1, 2, 3, 4, 5].map(i => [Math.random() * .7 + FZA[i], i]).sort((a, b) => b[0] - a[0]).map(q => q[1]); L.splice(lugar, 0, 0); L.forEach((i, k) => { c.p[i] += PTS[k]; }); c.i++; const fin = c.i >= FECHAS.length, pu = tabla(e).findIndex(q => q[2] === 0); return { orden: L, fin, pu };
}
export const tabla = e => e.cam.p.map((p, i) => [PILOTOS[i], p, i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]);
// ---------- fantasma: por dónde iba en su mejor tiempo ----------
const DT = .2, CL = 'mirador-fan';
let FAN = null; const lee = () => { if (!FAN) try { FAN = JSON.parse(localStorage.getItem(CL) || '[]'); } catch { FAN = []; } return Array.isArray(FAN) ? FAN : FAN = []; };
export const creaCinta = () => { const L = []; return { L, pon(t, s, lat, phi) { while (L.length / 3 * DT <= t && L.length < 24000) L.push(Math.round(Math.max(0, s) * 2) & 65535, Math.round(lim(lat, -60, 60) * 500), Math.round(phi * 1e4)); }, limpia() { L.length = 0; } }; };
export const guardaFan = (k, L) => { const a = new Int16Array(L), b = new Uint8Array(a.buffer); let t = ''; for (const x of b) t += String.fromCharCode(x); FAN = [[k, btoa(t)], ...lee().filter(q => q[0] !== k)].slice(0, 14); for (; FAN.length; FAN.pop()) try { localStorage.setItem(CL, JSON.stringify(FAN)); return; } catch { } };
export const traeFan = k => { const q = lee().find(q => q[0] === k); if (!q) return null; try { const b = atob(q[1]), u = Uint8Array.from(b, c => c.charCodeAt(0)), a = new Int16Array(u.buffer), n = a.length / 3 | 0, s = i => (a[i * 3] & 65535) / 2; let j = 0; return n < 5 ? null : { n, t(d, otra) { if (otra) j = 0; while (j < n - 1 && s(j) < d) j++; return j * DT; }, en(t) { const x = t / DT, i = Math.floor(x); if (i >= n - 1) return null; const f = x - i, m = j => a[i * 3 + j] + (a[i * 3 + 3 + j] - a[i * 3 + j]) * f; return { s: s(i) + (s(i + 1) - s(i)) * f, lat: m(1) / 500, phi: m(2) / 1e4 }; } }; } catch { return null; } };
