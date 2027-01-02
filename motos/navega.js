// Las dos pantallas de la Dual 250: el tablero, calcado de la foto, y el navegador, que va guiando por la ruta.
import * as T from 'three';
const lim = (v, a, b) => v < a ? a : v > b ? b : v, lienzo = (W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return [c.getContext('2d'), t, new T.MeshBasicMaterial({ map: t, toneMapped: false })]; };

// ---------- tablero ----------
// números de palitos, un poco inclinados; (X, Y) es la esquina de abajo a la derecha
const PAL = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
function palitos(x, s, X, Y, w, h, g) {
  const t = .07, e = g * .55, pz = { a: [0, h, w, h], g: [0, h / 2, w, h / 2], d: [0, 0, w, 0], f: [0, h / 2, 0, h], e: [0, 0, 0, h / 2], b: [w, h / 2, w, h], c: [w, 0, w, h / 2] }; x.lineWidth = g; x.lineCap = 'butt'; let p = X - w;
  for (const c of [...s].reverse()) { if (c === '.') { x.fillRect(p + w + g * .55, Y - g / 2, g, g); continue; } for (const k of c === 'N' ? 'abcef' : PAL[c]) { const [a, b, q, r] = pz[k], ve = a === q, i = ve ? 0 : e, j = ve ? e : 0; x.beginPath(); x.moveTo(p + a + i + (b + j) * t, Y - b - j); x.lineTo(p + q - i + (r - j) * t, Y - r + j); x.stroke(); } p -= w + g * 2.1; }
}
const LUZ = '#f3f6ff', ALT = i => i === 0 || i === 12 ? 22 : i === 1 || i === 11 ? 9 : 0, NX = i => 44 + i * 43;
export function relojDu() {
  const W = 620, H = 196, [x, t, mt] = lienzo(W, H); let an = '';
  const pinta = (v, n, mar = 1, rpm = 0, km = 0) => {
    const k = Math.round(v * 3.6), b = Math.round(lim(rpm, 0, 12000) / 250), d = km.toFixed(1), q = [k, n, mar, b, d] + ''; if (q === an) return; an = q;
    x.fillStyle = '#0a0e12'; x.fillRect(0, 0, W, H); x.textBaseline = 'middle'; x.textAlign = 'center'; x.lineCap = 'round';
    for (let i = 0; i < 48; i++) { const u = i / 4, a = u | 0, y = 42 + ALT(a) + (ALT(a + 1) - ALT(a)) * (u - a); x.fillStyle = i < b ? i >= 36 ? '#ff4d3d' : LUZ : '#1a2229'; x.fillRect(NX(u) + 2, y, 8, 15); } // las vueltas se van llenando debajo de los números
    x.font = 'italic 900 21px Arial'; for (let i = 0; i <= 12; i++) { x.fillStyle = LUZ; x.fillText(i, NX(i), 24 + ALT(i)); if (i < 12) { const p = ALT(i), r = ALT(i + 1) - p; x.strokeStyle = LUZ; x.lineWidth = 4; x.beginPath(); x.moveTo(NX(i) + 14, 24 + p + r * .33); x.lineTo(NX(i) + 28, 24 + p + r * .66); x.stroke(); } }
    x.font = 'bold 14px Arial'; x.fillStyle = '#b9c2d2'; x.fillText('X1000RPM', 302, 76);
    x.strokeStyle = n ? '#4dff73' : LUZ; palitos(x, n ? 'N' : mar + '', 112, 144, 26, 56, 9); x.fillStyle = LUZ; x.font = 'bold 18px Arial'; x.fillText('GEAR', 104, 168); x.strokeStyle = LUZ; x.lineWidth = 4; x.beginPath(); x.moveTo(40, 162); x.lineTo(46, 168); x.lineTo(74, 168); x.stroke();
    x.fillText('TRIP', 176, 128); x.strokeStyle = LUZ; palitos(x, d, 352, 172, 27, 52, 8); x.textAlign = 'left'; x.fillText('km', 370, 166);
    x.strokeStyle = '#25d366'; x.lineWidth = 3; for (const s of [1, -1]) { x.beginPath(); x.arc(430 + s * 7, 176, 7, s > 0 ? -1.57 : 1.57, s > 0 ? 1.57 : 4.71); x.closePath(); x.stroke(); for (const u of [-6, 0, 6]) { x.beginPath(); x.moveTo(430 + s * 18, 176 + u); x.lineTo(430 + s * 25, 176 + u * 1.5); x.stroke(); } }
    x.strokeStyle = LUZ; palitos(x, k + '', 532, 142, 31, 60, 9); x.textAlign = 'right'; x.fillText('km/h', 538, 164);
    x.textAlign = 'center'; x.fillText('F', 578, 78); x.fillStyle = '#ff3b30'; x.fillText('E', 556, 164); x.fillStyle = LUZ; for (let i = 0; i < 4; i++) { const y = 160 - i * 17; x.beginPath(); x.moveTo(568, y + 1); x.lineTo(592, y - 4); x.lineTo(592, y + 6); x.lineTo(568, y + 11); x.fill(); } x.lineWidth = 4; x.beginPath(); x.moveTo(600, 70); x.lineTo(600, 166); x.quadraticCurveTo(600, 178, 588, 179); x.lineTo(562, 183); x.stroke();
    x.fillRect(549, 70, 11, 16); x.fillStyle = '#0a0e12'; x.fillRect(551, 72, 7, 5); x.strokeStyle = LUZ; x.lineWidth = 2; x.beginPath(); x.moveTo(560, 74); x.lineTo(565, 78); x.lineTo(565, 85); x.stroke(); t.needsUpdate = true; };
  pinta(0, true); return [mt, pinta];
}

// ---------- navegador ----------
const metros = d => d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(0, Math.round(d / (d > 300 ? 50 : 10)) * (d > 300 ? 50 : 10)) + ' m';
// La próxima curva de verdad del camino: cuánto falta, hacia dónde dobla y cuántos grados
export function proxima(v, s, lejos = 1500) {
  const D = v.D, N = v.N, id = i => v.cerrado ? (i % N + N) % N : lim(i, 0, N - 1), h = Math.max(1, Math.round(4 / D)), i0 = Math.round(s / D), fin = v.cerrado ? i0 + Math.round(Math.min(lejos, v.L) / D) : Math.min(N - 1 - h, i0 + Math.round(lejos / D)), gi = i => { const a = id(i), b = id(i + h); return Math.atan2(v.tx[a] * v.tz[b] - v.tz[a] * v.tx[b], v.tx[a] * v.tx[b] + v.tz[a] * v.tz[b]); };
  let g = 0, a = 0, flojo = 0; for (let i = i0; i <= fin; i += h) { const q = gi(i), r = Math.abs(q) / (h * D); if (g && (q * g < 0 && r > 1 / 300 || r < 1 / 220)) { if (q * g < 0 || ++flojo * h * D > 12) { if (Math.abs(g) > .40) break; g = 0; flojo = 0; } } else if (r > 1 / 160) { if (!g) a = i; g += q; flojo = 0; } else if (g) g += q; }
  return Math.abs(g) > .40 ? { d: Math.max(0, (a - i0) * D), g } : null; }
const CAJAS = new WeakMap(); // las calles de cada ruta con su cuadro, para dibujar solo las que están cerca
const cajas = C => { let o = CAJAS.get(C); if (!o) { o = C.map(c => { let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (let i = 1; i < c.length; i += 2) { a = Math.min(a, c[i]); b = Math.max(b, c[i]); d = Math.min(d, c[i + 1]); e = Math.max(e, c[i + 1]); } return [a, b, d, e, c]; }); CAJAS.set(C, o); } return o; };
export function relojNave() {
  const W = 448, H = 280, [x, t, mt] = lienzo(W, H); let zo = 1, gir = null;
  // q: via, s, x, z, psi, v, calles, pts, km, min, noche, reves, vuelta, fuera
  const pinta = q => {
    if (!q) { x.fillStyle = '#07090b'; x.fillRect(0, 0, W, H); t.needsUpdate = true; return; }
    const n = q.noche, v = q.via, me = lim(1.25 - q.v / 60, .62, 1.25); zo += (me - zo) * .12; { const d = gir === null ? 9 : Math.atan2(Math.sin(q.psi - gir), Math.cos(q.psi - gir)); gir = Math.abs(d) > 1.2 ? q.psi : gir + d * .5; } const ca = Math.cos(gir), sa = Math.sin(gir), fo = 260 / zo;
    const P = (X, Z) => { const a = X - q.x, b = Z - q.z, f = a * ca - b * sa, l = a * sa + b * ca; if (f < -70) return null; const w = 1 / (1 + Math.max(-40, f) / fo); return [W / 2 + l * 1.9 * zo * w, 204 - f * 1.25 * zo * w, f]; };
    const raya = (L, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); let m = 0; for (const p of L) { if (!p) { m = 0; continue; } m ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); m = 1; } x.stroke(); };
    x.fillStyle = n ? '#16212b' : '#dfe6dc'; x.fillRect(0, 0, W, H); x.lineJoin = x.lineCap = 'round';
    if (q.calles) { const G = []; for (const [a, b, d, e, c] of cajas(q.calles)) { if (a > q.x + 520 || b < q.x - 520 || d > q.z + 520 || e < q.z - 520) continue; const L = []; for (let i = 1; i < c.length; i += 2) L.push(P(c[i], c[i + 1])); G.push(L); } for (const L of G) raya(L, 13 * zo, n ? '#0d161d' : '#b9c2bb'); for (const L of G) raya(L, 9 * zo, n ? '#34475a' : '#ffffff'); }
    const i0 = Math.round(q.s / v.D), st = Math.max(1, Math.round(5 / v.D)), id = i => v.cerrado ? (i % v.N + v.N) % v.N : lim(i, 0, v.N - 1), A = [], B = [], lo = v.cerrado ? i0 - Math.round(60 / v.D) : 0, hi = v.cerrado ? i0 + Math.round(Math.min(560, v.L * .7) / v.D) : Math.min(v.N - 1, i0 + Math.round(620 / v.D)); for (let i = Math.max(lo, i0 - Math.round(60 / v.D)); i <= hi; i += st) { const p = P(v.x[id(i)], v.z[id(i)]); if (i <= i0 + st) A.push(p); if (i >= i0) B.push(p); }
    raya(A, 22 * zo, n ? '#3f566b' : '#a7b1ab'); raya(B, 24 * zo, n ? '#0b3f86' : '#1b55b4'); raya(B, 17 * zo, n ? '#3f9bff' : '#3d8dff');
    if (!v.cerrado) { const p = P(v.x[v.N - 1], v.z[v.N - 1]); if (p) { x.fillStyle = '#e0362c'; x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.arc(p[0], p[1] - 14, 12, 0, 7); x.fill(); x.stroke(); } }
    for (const [X, Z, c] of q.pts || []) { const p = P(X, Z); if (!p) continue; x.fillStyle = c; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(lim(p[0], 14, W - 14), lim(p[1], 90, 216), 9, 0, 7); x.fill(); x.stroke(); }
    x.save(); x.translate(W / 2, 204); x.rotate(Math.atan2(Math.sin(gir - q.psi), Math.cos(gir - q.psi))); x.fillStyle = '#fff'; x.strokeStyle = '#123a78'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, -24); x.lineTo(17, 16); x.lineTo(0, 7); x.lineTo(-17, 16); x.closePath(); x.stroke(); x.fill(); x.restore();
    // arriba: la próxima curva
    const c = q.reves ? null : proxima(v, q.s), fin = v.cerrado ? 1e9 : v.L - 60 - q.s, gr = c ? Math.abs(c.g) * 57.3 : 0, a = c ? Math.sign(c.g) : 0; let t1, t2, ic = 0; if (q.reves) { t1 = 'Dé la vuelta'; t2 = 'va al revés'; ic = 3; } else if (fin < 1500 && q.ultimo && (!c || fin < c.d)) { t1 = metros(fin); t2 = 'llega'; ic = 4; } else if (c) { t1 = c.d < 15 ? 'Ahora' : metros(c.d); t2 = gr > 120 ? 'curva cerrada' : gr > 55 ? 'curva fuerte' : 'curva suave'; ic = gr > 120 ? 2 : 1; } else { t1 = metros(Math.min(1500, fin)); t2 = 'siga recto'; }
    x.fillStyle = q.reves ? '#b3261e' : n ? '#0e5c46' : '#0c7a5b'; x.fillRect(0, 0, W, 78); x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 9; x.save(); x.translate(50, 40); if (a < 0) x.scale(-1, 1);
    const pun = (X, Y, r) => { x.save(); x.translate(X, Y); x.rotate(r); x.beginPath(); x.moveTo(0, -17); x.lineTo(15, 5); x.lineTo(-15, 5); x.closePath(); x.fill(); x.restore(); }; x.beginPath();
    if (ic === 4) { x.arc(0, -8, 14, 0, 7); x.fill(); x.beginPath(); x.moveTo(-11, 0); x.lineTo(0, 27); x.lineTo(11, 0); x.fill(); } else if (ic === 3 || ic === 2) { x.moveTo(-14, 28); x.lineTo(-14, -6); x.arc(0, -6, 14, Math.PI, 0); x.lineTo(14, 4); x.stroke(); pun(14, 10, Math.PI); } else if (ic === 1) { const r = lim(gr, 30, 100) / 57.3, e = r * .5; x.moveTo(-8, 28); x.lineTo(-8, 8); const X = -8 + Math.sin(r) * 20, Y = 2 - Math.cos(r) * 14; x.quadraticCurveTo(-8, -4 + e * 2, X, Y); x.stroke(); pun(X, Y, r); } else { x.moveTo(0, 28); x.lineTo(0, -8); x.stroke(); pun(0, -12, 0); } x.restore();
    x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = '700 50px "Barlow Condensed",Arial'; x.fillText(t1, 98, 41); const w = x.measureText(t1).width; x.font = '600 34px "Barlow Condensed",Arial'; x.fillText(t2, 98 + w + 16, 44, W - 116 - w - 8);
    // abajo: velocidad, cuánto falta
    x.fillStyle = n ? '#0c141b' : '#ffffff'; x.fillRect(0, 232, W, 48); x.fillStyle = n ? '#eaf1f7' : '#1a242c'; x.font = '700 40px "Barlow Condensed",Arial'; x.textAlign = 'left'; x.fillText(q.vuelta ? 'Vuelta ' + q.vuelta : q.min + ' min', 104, 258); x.textAlign = 'right'; x.fillText(q.vuelta ? metros(q.km * 1000) : q.km.toFixed(1).replace('.', ',') + ' km', W - 16, 258);
    t.needsUpdate = true; };
  pinta(null); return [mt, pinta];
}
