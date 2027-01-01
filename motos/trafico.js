// Tráfico: carros, camiones, buses y otras motos que suben y bajan por su carril. Ejes: x adelante, y arriba, z derecha.
import * as T from 'three';
import { cuerpo, fusiona, proyecta, materiales, construyeMoto, construyePiloto, MOTOS } from './motos.js';
const lim = (v, a, b) => v < a ? a : v > b ? b : v, V = (x, y, z = 0) => new T.Vector3(x, y, z), azar = (a, b) => a + Math.random() * (b - a);
const mt = (c, r = .5, me = 0, o) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: me, ...o });
const M = { vid: mt('#1c2529', .08, .4), neg: mt('#17181a', .7), goma: mt('#141517', .92), aro: mt('#a9adb0', .35, .8), gris: mt('#5b6063', .6, .3), faro: mt('#fbfbf4', .15, 0, { emissive: '#fff4d6', emissiveIntensity: .5 }), pla: mt('#eceee8', .5), ambar: mt('#ff8a12', .3), alu: mt('#c7cbce', .32, .85), blanco: mt('#eceae2', .55), ropa: mt('#2b3138', .85), piel: mt('#3a3f46', .8) };
const caja = (x, y, z, a, b, c, m, rz = 0, ry = 0) => { const o = new T.Mesh(new T.BoxGeometry(a, b, c), m); o.position.set(x, y, z); o.rotation.set(0, ry, rz); return o; };
const disco = (x, y, z, r, an, m, n = 20) => { const o = new T.Mesh(new T.CylinderGeometry(r, r, an, n), m); o.rotation.x = Math.PI / 2; o.position.set(x, y, z); return o; };
const palo = (a, b, r, m, r2 = r) => { const d = b.clone().sub(a), o = new T.Mesh(new T.CylinderGeometry(r2, r, d.length(), 8), m); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V(0, 1), d.normalize()); return o; };
// rueda: la goma va con el chasis y el aro gira aparte
const llantas = (G, ejes, R, z, an, doble) => { for (const x of ejes) for (const s of [1, -1]) { G.add(disco(x, R, s * (z - an / 2), R, an * (doble && x < 0 ? 2 : 1), M.goma, 26)); } };
const aros = (ejes, R, z, pernos = 5) => ejes.map(x => { const A = new T.Group(); for (const s of [1, -1]) { A.add(disco(0, 0, s * (z + .004), R * .62, .02, M.aro, 24), disco(0, 0, s * (z + .014), R * .20, .02, M.gris, 12)); for (let i = 0; i < pernos; i++) { const a = i / pernos * 6.283; A.add(caja(Math.cos(a) * R * .40, Math.sin(a) * R * .40, s * (z + .016), R * .16, R * .15, .006, M.neg, a)); } } const g = fusiona(A); g.position.set(x, R, 0); return g; });
const luces = (G, xf, xr, y, yr, z, rojo, al = .13) => { for (const s of [1, -1]) { G.add(caja(xf, y, s * z, .07, al, .30, M.faro, -.25), caja(xr, yr, s * (z + .03), .06, al * 1.35, .24, rojo), caja(xr - .01, yr - al * 1.1, s * (z + .03), .05, .06, .22, M.ambar)); } };
const placas = (G, xf, xr, y) => G.add(caja(xf, y, 0, .02, .15, .30, M.pla), caja(xr, y + .12, 0, .02, .15, .30, M.pla));
const espejos = (G, x, y, z, m) => { for (const s of [1, -1]) G.add(caja(x, y, s * (z + .10), .09, .13, .19, m)); };
const arcos = (G, ejes, R, z) => { for (const x of ejes) G.add(disco(x, R + .02, 0, R + .065, z * 2 - .012, M.neg, 24)); };

const HACE = {
  sedan(P, rojo, taxi) {
    const G = new T.Group(), e = [1.30, -1.27]; G.add(cuerpo([[-2.18, .40, .90, .72, 5], [-2.06, .28, 1.00, .82, 6], [-1.3, .22, 1.02, .86, 7], [0, .21, .98, .87, 7], [1.1, .23, .95, .86, 7], [1.85, .27, .86, .82, 6], [2.16, .36, .70, .70, 5]], P, 3, 22));
    G.add(cuerpo([[-1.78, .95, 1.01, .66, 4], [-1.06, .95, 1.38, .66, 5], [-.2, .94, 1.44, .66, 5], [.35, .93, 1.41, .65, 5], [1.12, .90, .96, .69, 4]], M.vid, 4, 22), cuerpo([[-1.14, 1.365, 1.395, .58, 4], [-.9, 1.39, 1.44, .625, 5], [-.2, 1.42, 1.475, .63, 5], [.22, 1.40, 1.45, .61, 5], [.42, 1.365, 1.39, .56, 4]], P, 3, 22));
    for (const s of [1, -1]) G.add(palo(V(.40, 1.385, s * .60), V(1.10, .94, s * .69), .030, P), palo(V(-1.08, 1.38, s * .60), V(-1.78, .98, s * .66), .045, P), caja(-.32, 1.18, s * .675, .09, .46, .03, M.neg, -.08), caja(-.02, .60, s * .872, 2.2, .035, .02, M.neg), caja(-.62, .84, s * .872, .16, .03, .03, M.neg), caja(.42, .82, s * .872, .16, .03, .03, M.neg));
    arcos(G, e, .315, .872); llantas(G, e, .315, .875, .20); luces(G, 2.06, -2.13, .68, .80, .58, rojo); placas(G, 2.19, -2.20, .46); espejos(G, .78, .98, .80, P); G.add(caja(2.13, .46, 0, .06, .14, 1.05, M.neg), caja(-2.15, .40, 0, .06, .16, 1.25, M.neg), caja(2.10, .68, 0, .05, .09, .74, M.neg)); if (taxi) G.add(caja(-.3, 1.53, 0, .20, .12, .42, mt('#f4c51c', .4, 0, { emissive: '#6a5000' })));
    return { G, ejes: aros(e, .315, .875), R: .315, L: 4.4, W: 1.76, H: 1.5 };
  },
  suv(P, rojo) {
    const G = new T.Group(), e = [1.36, -1.30]; G.add(cuerpo([[-2.16, .48, 1.05, .76, 6], [-2.06, .36, 1.14, .88, 7], [-1.3, .30, 1.15, .91, 8], [0, .29, 1.12, .92, 8], [1.1, .31, 1.09, .91, 8], [1.9, .35, 1.02, .87, 7], [2.18, .44, .86, .78, 5]], P, 3, 22));
    G.add(cuerpo([[-2.05, 1.08, 1.50, .70, 6], [-1.4, 1.08, 1.66, .74, 7], [-.2, 1.07, 1.70, .74, 7], [.40, 1.06, 1.65, .72, 6], [1.10, 1.02, 1.10, .76, 4]], M.vid, 4, 22), cuerpo([[-2.08, 1.60, 1.66, .68, 5], [-1.4, 1.65, 1.72, .72, 6], [-.2, 1.67, 1.75, .72, 6], [.32, 1.63, 1.70, .69, 5], [.48, 1.58, 1.62, .64, 4]], P, 3, 22));
    for (const s of [1, -1]) G.add(palo(V(.44, 1.62, s * .67), V(1.08, 1.08, s * .76), .035, P), caja(-2.0, 1.36, s * .70, .16, .55, .10, P), caja(-.30, 1.36, s * .755, .10, .58, .03, M.neg), caja(-1.25, 1.36, s * .755, .12, .58, .03, P), caja(0, .50, s * .925, 1.9, .16, .02, M.neg), caja(-.8, 1.79, s * .58, 1.7, .03, .03, M.neg));
    arcos(G, e, .37, .925); llantas(G, e, .37, .93, .23); luces(G, 2.08, -2.14, .84, .98, .62, rojo, .15); placas(G, 2.21, -2.20, .56); espejos(G, .80, 1.14, .86, M.neg); G.add(caja(2.13, .52, 0, .08, .20, 1.3, M.neg), caja(-2.14, .48, 0, .07, .22, 1.5, M.neg), caja(2.13, .82, 0, .05, .15, .84, M.neg));
    return { G, ejes: aros(e, .37, .93), R: .37, L: 4.45, W: 1.86, H: 1.78 };
  },
  pickup(P, rojo) {
    const G = new T.Group(), e = [1.62, -1.52]; G.add(cuerpo([[-.35, .42, 1.18, .88, 8], [.4, .40, 1.17, .91, 8], [1.3, .42, 1.13, .90, 8], [2.2, .46, 1.07, .88, 7], [2.56, .54, .92, .82, 5]], P, 3, 22), caja(-1.55, .62, 0, 2.3, .34, 1.72, M.neg), caja(-1.60, .74, 0, 2.2, .05, 1.6, M.gris));
    for (const s of [1, -1]) G.add(caja(-1.55, .90, s * .87, 2.32, .52, .09, P)); G.add(caja(-2.68, .90, 0, .08, .52, 1.82, P), caja(-.42, .92, 0, .08, .52, 1.76, P));
    G.add(cuerpo([[-.40, 1.14, 1.68, .74, 6], [.1, 1.13, 1.78, .76, 7], [.75, 1.12, 1.74, .74, 6], [1.45, 1.06, 1.12, .78, 4]], M.vid, 4, 22), cuerpo([[-.44, 1.70, 1.76, .70, 5], [.1, 1.75, 1.83, .74, 6], [.64, 1.71, 1.78, .70, 5], [.82, 1.66, 1.70, .64, 4]], P, 3, 22)); for (const s of [1, -1]) G.add(palo(V(.78, 1.70, s * .68), V(1.42, 1.10, s * .78), .035, P), caja(-.36, 1.45, s * .75, .14, .56, .06, P), caja(.28, 1.44, s * .77, .09, .60, .03, M.neg));
    arcos(G, e, .39, .905); llantas(G, e, .39, .93, .25); luces(G, 2.47, -2.72, .90, .95, .66, rojo, .16); placas(G, 2.60, -2.75, .60); espejos(G, 1.10, 1.20, .88, M.neg); G.add(caja(2.52, .58, 0, .10, .22, 1.5, M.neg), caja(-2.74, .56, 0, .12, .16, 1.6, M.alu), caja(2.52, .88, 0, .05, .20, .92, M.neg));
    return { G, ejes: aros(e, .39, .93), R: .39, L: 5.4, W: 1.90, H: 1.85 };
  },
  bus(P, rojo, franja) {
    const G = new T.Group(), e = [3.05, -2.75], F = mt(franja || '#1f6e8c', .4); G.add(cuerpo([[-5.35, .55, 2.95, 1.14, 9], [-5.2, .42, 3.05, 1.22, 11], [0, .40, 3.08, 1.24, 12], [5.05, .42, 3.05, 1.22, 11], [5.32, .52, 2.85, 1.12, 8]], P, 2, 30));
    for (const s of [1, -1]) { G.add(caja(-.3, 1.0, s * 1.238, 10.0, .30, .02, F), caja(-.3, 1.30, s * 1.238, 10.0, .07, .021, M.neg)); for (let i = 0; i < 7; i++) G.add(caja(-4.55 + i * 1.28, 2.06, s * 1.238, 1.16, .92, .025, M.vid)); G.add(caja(4.45, 1.86, s * 1.236, .82, 1.32, .025, M.vid), caja(5.35, 2.20, s * 1.34, .14, .42, .20, M.neg), palo(V(5.15, 2.66, s * 1.12), V(5.37, 2.42, s * 1.34), .025, M.neg)); }
    G.add(caja(4.45, 1.28, 1.246, .84, 1.60, .02, M.vid), caja(4.45, 1.28, 1.256, .03, 1.60, .02, M.neg), caja(5.335, 1.95, 0, .05, 1.35, 2.04, M.vid, .05), caja(5.30, 2.80, 0, .07, .26, 1.5, M.neg), caja(-5.37, 2.30, 0, .03, .70, 1.9, M.vid), caja(-5.37, 1.15, 0, .03, .60, 1.6, M.gris), caja(5.36, .62, 0, .10, .30, 2.2, M.neg), caja(-5.38, .58, 0, .10, .28, 2.2, M.neg), caja(-1, 3.13, 0, 2.2, .14, 1.4, M.blanco));
    const c = document.createElement('canvas'); c.width = 256; c.height = 40; const x = c.getContext('2d'); x.fillStyle = '#0b0c0d'; x.fillRect(0, 0, 256, 40); x.fillStyle = '#ffb42e'; x.font = 'bold 32px Arial'; x.textAlign = 'center'; x.fillText('EXPRESO', 128, 32); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const r = new T.Mesh(new T.PlaneGeometry(1.35, .21), new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: .6 })); r.position.set(5.345, 2.80, 0); r.rotation.y = Math.PI / 2; G.add(r);
    arcos(G, e, .50, 1.243); llantas(G, e, .48, 1.25, .30, 1); luces(G, 5.37, -5.40, .88, 1.05, .88, rojo, .20); placas(G, 5.43, -5.44, .56); return { G, ejes: aros(e, .48, 1.25, 8), R: .48, L: 10.8, W: 2.52, H: 3.2, pesado: 1 };
  },
  camion(P, rojo, tanque) {
    const G = new T.Group(), e = [2.55, -1.95]; G.add(caja(-.3, .72, 0, 6.6, .22, .86, M.neg), cuerpo([[1.95, .62, 2.35, 1.02, 9], [2.2, .55, 2.50, 1.08, 9], [3.1, .55, 2.45, 1.08, 8], [3.45, .58, 1.55, 1.05, 7], [3.56, .62, 1.30, 1.00, 6]], P, 3, 26), caja(3.38, 1.88, 0, .05, .82, 1.86, M.vid, .28));
    for (const s of [1, -1]) G.add(caja(2.68, 1.86, s * 1.082, .90, .72, .02, M.vid), caja(2.65, 1.30, s * 1.09, 1.0, .03, .01, M.neg), caja(3.35, 1.95, s * 1.27, .10, .44, .20, M.neg), palo(V(3.1, 2.2, s * 1.06), V(3.36, 2.14, s * 1.27), .02, M.neg), caja(2.55, .48, s * 1.0, .6, .06, .25, M.neg), caja(-.1, .66, s * .95, 1.0, .42, .40, M.alu)); G.add(caja(3.56, .66, 0, .12, .30, 2.1, M.neg), caja(3.57, 1.12, 0, .03, .34, 1.3, M.neg));
    if (tanque) { G.add(cuerpo([[-3.55, 1.10, 2.35, .62, 2.2], [-3.40, .92, 2.55, 1.02, 2.3], [-1, .90, 2.58, 1.06, 2.3], [1.55, .92, 2.55, 1.02, 2.3], [1.72, 1.10, 2.35, .62, 2.2]], M.alu, 3, 28)); for (const x of [-2.3, -.9, .5]) G.add(cuerpo([[x - .05, .88, 2.60, 1.075, 2.3], [x + .05, .88, 2.60, 1.075, 2.3]], M.gris, 1, 28), disco(x, 2.64, 0, .22, .08, M.gris)); G.children.filter(o => o.geometry.type === 'CylinderGeometry' && o.position.y > 2.6).forEach(o => { o.rotation.x = 0; }); }
    else { G.add(caja(-.95, 2.02, 0, 5.2, 2.20, 2.26, M.blanco), caja(-3.56, 2.02, 0, .03, 2.1, 2.16, M.alu), caja(-3.58, 2.02, 0, .02, 2.1, .03, M.neg)); for (const s of [1, -1]) { G.add(caja(-.95, 1.35, s * 1.135, 5.1, .36, .015, P), caja(-.95, .94, s * 1.14, 5.24, .07, .04, M.alu), caja(-.95, 3.10, s * 1.13, 5.24, .07, .04, M.alu)); } }
    llantas(G, e, .46, 1.10, .28, 1); for (const s of [1, -1]) G.add(caja(-1.95, 1.0, s * .98, 1.15, .04, .32, M.neg)); luces(G, 3.60, -3.60, .94, .78, .80, rojo, .18); placas(G, 3.64, -3.62, .58); return { G, ejes: aros(e, .46, 1.10, 8), R: .46, L: 7.3, W: 2.3, H: 3.15, pesado: 1 };
  }
};
// ---------- las motos del juego, en copia liviana ----------
// junta los vértices que caen en la misma celda y miran para el mismo lado; lo liso queda en dos materiales con el color en el vértice
const LISO = mt('#ffffff', .52, .08, { vertexColors: true, side: T.DoubleSide }), METAL = mt('#ffffff', .30, .82, { vertexColors: true, side: T.DoubleSide });
function junta(G) { // mallas del grupo, puestas en su lugar
  G.updateMatrixWorld(true); const inv = G.matrixWorld.clone().invert(), L = []; G.traverse(o => { if (!o.isMesh) return; let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(inv.clone().multiply(o.matrixWorld)); if (o.material.userData.perfil) g = proyecta(g); L.push([g, o.material]); }); return L;
}
function aliviana(L, celda) {
  const R = new T.Group(), B = new Map(), ci = new Map(); for (const [g, m] of L) { const ya = m.vertexColors, suyo = !ya && (m.map || m.transparent || m.userData.suyo), k = suyo || ya ? m : m.metalness > .6 ? METAL : LISO; if (!B.has(k)) B.set(k, { pos: [], nor: [], uv: [], col: [], n: [], id: new Map(), ix: [] }); const b = B.get(k), P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv?.array, C = ya && g.attributes.color.array, I = g.index?.array, t = [0, 0, 0], tono = (r, v, a) => { const h = (r * 1023 | 0) * 1048576 + (v * 1023 | 0) * 1024 + (a * 1023 | 0); let q = ci.get(h); if (q === undefined) ci.set(h, q = ci.size); return q; }; let { r: cr, g: cg, b: cb } = m.color, cl = suyo ? 0 : tono(cr, cg, cb);
    for (let e = 0, E = I ? I.length : P.length / 3; e < E; e++) { const i = I ? I[e] : e, x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), la = ax > ay && ax > az ? nx > 0 ? 0 : 1 : ay > az ? ny > 0 ? 2 : 3 : nz > 0 ? 4 : 5; if (C) cl = tono(cr = C[i * 3], cg = C[i * 3 + 1], cb = C[i * 3 + 2]);
      const q = ((((Math.round(x / celda) + 512) * 1024 + Math.round(y / celda) + 512) * 1024 + Math.round(z / celda) + 512) * 6 + la) * 512 + cl * 2 + (suyo && U && U[i * 2 + 1] >= .5 ? 1 : 0); let v = b.id.get(q); if (v === undefined) { v = b.n.length; b.id.set(q, v); b.n.push(0); b.pos.push(0, 0, 0); b.nor.push(0, 0, 0); b.uv.push(0, 0); b.col.push(cr, cg, cb); }
      b.n[v]++; b.pos[v * 3] += x; b.pos[v * 3 + 1] += y; b.pos[v * 3 + 2] += z; b.nor[v * 3] += nx; b.nor[v * 3 + 1] += ny; b.nor[v * 3 + 2] += nz; if (U) { b.uv[v * 2] += U[i * 2]; b.uv[v * 2 + 1] += U[i * 2 + 1]; } t[e % 3] = v; if (e % 3 === 2 && t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) b.ix.push(t[0], t[1], t[2]); } }
  for (const [m, b] of B) { if (!b.ix.length) continue; b.n.forEach((n, v) => { for (let e = 0; e < 3; e++) b.pos[v * 3 + e] /= n; b.uv[v * 2] /= n; b.uv[v * 2 + 1] /= n; const l = Math.hypot(b.nor[v * 3], b.nor[v * 3 + 1], b.nor[v * 3 + 2]) || 1; for (let e = 0; e < 3; e++) b.nor[v * 3 + e] /= l; }); const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', b.pos, 3], ['normal', b.nor, 3], ['uv', b.uv, 2], ...(m.vertexColors ? [['color', b.col, 3]] : [])]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); g.setIndex(b.ix); const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = !m.transparent; R.add(o); }
  return R;
}
const ROPA = [['#eceeec', '#c8371e', '#33373c'], ['#1b1e21', '#8f959b', '#22262b'], ['#b3271e', '#f0f0ee', '#2b3138'], ['#1f3f8f', '#eceeec', '#3a4048'], ['#f0b81e', '#1b1e21', '#2a2d31'], ['#eceeec', '#2c7a58', '#4a4f45']];
function copia(m, iCol, ropa) {
  const MT = materiales(), c0 = MT.casco.color.clone(), c1 = MT.casco2.color.clone(), moto = construyeMoto(m, iCol), pil = construyePiloto(); MT.casco.color.copy(c0); MT.casco2.color.copy(c1); pil.userData.pose(moto, { adel: .44 });
  const rojo = mt('#a5120f', .3, 0, { emissive: '#ff2010', emissiveIntensity: .12 }), otra = (k, c) => { const q = MT[k].clone(); q.color.set(c); return q; }, W = new Map([[MT.rojo, rojo], [MT.casco, otra('casco', ropa[0])], [MT.casco2, otra('casco2', ropa[1])], [MT.chaqueta, otra('chaqueta', ropa[2])]]); rojo.userData.suyo = 1;
  const chico = q => { const f = q.map.image, k = Math.min(1, 768 / f.width), c = document.createElement('canvas'); c.width = f.width * k; c.height = f.height * k; c.getContext('2d').drawImage(f, 0, 0, c.width, c.height); const t = new T.CanvasTexture(c), n = q.clone(); t.colorSpace = q.map.colorSpace; t.anisotropy = 4; n.map = t; if (n.emissiveMap) n.emissiveMap = t; n.userData.perfil = q.userData.perfil; q.map.dispose(); return n; };
  const pone = o => o.traverse(q => { if (!q.isMesh) return; if (q.material.map && !W.has(q.material)) W.set(q.material, chico(q.material)); q.material = W.get(q.material) || q.material; });
  const u = moto.userData, g = new T.Group(), D = new T.Group(), ruedas = [u.rd, u.rt].map(r => { const p = r.getWorldPosition(V(0, 0)); return [r, p]; }); moto.updateMatrixWorld(true); for (const e of ruedas) { e[0].getWorldPosition(e[1]); e[0].removeFromParent(); e[0].position.set(0, 0, 0); e[0].rotation.set(0, 0, 0); pone(e[0]); } D.add(moto, pil); pone(D); const todo = junta(D); for (const q of todo) q[0].translate(-m.L / 2, 0, 0); MT.faro.userData.suyo = 1;
  const dos = L => { const a = aliviana(L, .030), b = aliviana(a.children.map(o => [o.geometry, o.material]), .078); b.visible = false; return [a, b]; }, cu = dos(todo), ejes = ruedas.map(([r, p]) => { const e = new T.Group(); e.add(...dos(junta(r))); e.position.set(p.x - m.L / 2, p.y, 0); return e; }); g.add(...cu, ...ejes); for (const o of [moto, pil, ruedas[0][0], ruedas[1][0]]) o.traverse(q => q.geometry?.dispose());
  let lej = false; return { m, iCol, g, ejes, rojo, R: (m.Rd + m.Rt) / 2, L: m.L + .62, W: .78, H: 1.65, moto: 1, t: 'moto', uso: 0, detalle(k) { const l = k > (lej ? 30 : 36); if (l === lej) return; lej = l; for (const q of [g, ...ejes]) { q.children[0].visible = !l; q.children[1].visible = l; } } };
}
// flota: lo que puede salir; cada uno aparece una sola vez a la vez
const FLOTA = [['sedan', '#c9ccce'], ['sedan', '#23262a'], ['sedan', '#b01f1a', 1], ['sedan', '#2d4f7c'], ['suv', '#ecebe6'], ['suv', '#5d2430'], ['suv', '#4e5a55'], ['pickup', '#d8d9d6'], ['pickup', '#8f2a1f'], ['bus', '#eceae2', '#1f6e8c'], ['bus', '#e6e2d4', '#b5451f'], ['camion', '#2f6b4f'], ['camion', '#c9452a'], ['camion', '#e9e7df', 1]];
const CRUC = { sedan: [14.5, 19], suv: [14, 19], pickup: [13, 18], bus: [11, 13.5], camion: [9.5, 12.5], moto: [15, 21] };

export function creaTrafico() {
  const raiz = new T.Group(), cola = MOTOS.map((m, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map(q => q[1]), ropas = ROPA.slice().sort(() => Math.random() - .5); let hechas = 0, mia = -1, banco = null, act = [], RU = null, esc = 1, prox = [0, 0], cerca = null, lleno = 0;
  const arma = () => { banco = FLOTA.map(([t, c, x]) => { const P = mt(c, .28, .25), rojo = mt('#a5120f', .3, 0, { emissive: '#ff2010', emissiveIntensity: .12 }), h = HACE[t](P, rojo, x), g = new T.Group(); g.add(fusiona(h.G), ...h.ejes); g.visible = false; g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); raiz.add(g); return { ...h, g, t, rojo, uso: 0 }; }); };
  const una = () => { if (!banco) arma(); if (!cola.length) return 0; const i = cola.shift(), m = MOTOS[i], o = copia(m, Math.random() * m.colores.filter(c => !c.pol).length | 0, ropas[hechas++ % ropas.length]); o.cual = i; o.g.visible = false; raiz.add(o.g); banco.push(o); return 1; };
  const quita = o => { o.uso = 0; o.g.visible = false; act = act.filter(q => q !== o); };
  const vacia = () => { for (const o of act.slice()) quita(o); prox = [0, 0]; lleno = 0; cerca = null; };
  const carril = o => o.d * (o.moto ? 1.35 : o.pesado ? 1.78 : 1.68);
  const mete = (d, s) => { if (s < 8 || s > RU.via.L - 8 || act.some(o => o.d === d && Math.abs(o.s - s) < 34 + o.L)) return 0; const r = Math.random(), t = r < .30 ? 'moto' : r < .66 ? 'carro' : r < .80 ? 'bus' : 'camion', L = banco.filter(o => !o.uso && (t === 'carro' ? /sedan|suv|pickup/.test(o.t) : o.t === t && o.cual !== mia)); if (!L.length) return 0; const o = L[Math.random() * L.length | 0], [a, b] = CRUC[o.t]; Object.assign(o, { uso: 1, d, s, v0: azar(a, b) * esc, lat: 0, adel: 0, esp: 0, quieto: 0, pito: 0, antes: null, par: 0 }); o.lat = carril(o); o.v = tope(o, 99); o.g.visible = true; act.push(o); pinta(o); return 1; };
  // velocidad que permiten las curvas que vienen y la cuesta
  const tope = (o, v) => { const w = RU.via, i = Math.round(o.s / w.D), ac = o.pesado ? 1.5 : 2.3; let m = Math.min(v, o.v0); for (let n = 0; n <= 22; n++) { const k = Math.abs(w.k[lim(i + o.d * n, 0, w.N - 1)]); if (k > .002) m = Math.min(m, Math.sqrt(ac / k + 3.2 * n * w.D)); } const pe = (w.y[lim(i + 4, 0, w.N - 1)] - w.y[lim(i - 4, 0, w.N - 1)]) / (8 * w.D) * o.d; return Math.max(3.2, m * (1 - lim(pe * (o.pesado ? 3.4 : 1.1), -.05, .45))); };
  const A = V(0, 0), B = V(0, 0);
  const pinta = o => { const h = Math.abs(o.ejes[0].position.x), t = Math.abs(o.ejes[1].position.x), p = RU.punto(o.s + o.d * h, o.lat), q = RU.punto(o.s - o.d * t, o.lat), w = RU.via, pe = w.pe[lim(Math.round(o.s / w.D), 0, w.N - 1)]; A.set(p.x, p.y - o.lat * pe, p.z); B.set(q.x, q.y - o.lat * pe, q.z); const dx = A.x - B.x, dy = A.y - B.y, dz = A.z - B.z, l = h + t, psi = Math.atan2(-dz, dx); o.psi = psi; o.x = B.x + dx * t / l; o.z = B.z + dz * t / l; o.y = B.y + dy * t / l + .02; o.g.position.set(o.x, o.y, o.z); const giro = o.moto ? Math.atan(o.v * o.v / 9.81 * w.k[lim(Math.round(o.s / w.D), 0, w.N - 1)]) * o.d : Math.atan(pe) * o.d; o.g.rotation.set(giro, psi, Math.atan2(dy, Math.hypot(dx, dz)), 'YZX'); };
  return {
    raiz, get act() { return act; }, get cerca() { return cerca; }, vacia, una, get hechas() { return hechas; }, get faltan() { return cola.length; }, set mia(i) { mia = i; },
    ruta(r, e = 1) { RU = r; esc = e; vacia(); },
    corre(ds) { for (const o of act.slice()) { o.s += ds; if (o.s < 8 || o.s > RU.via.L - 8) quita(o); } },
    cambia(r, ds) { RU = r; this.corre(ds); }, // mismo tráfico en el tramo que sigue
    despeja(s, r = 32) { for (const o of act.slice()) if (Math.abs(o.s - s) < r + o.L / 2) quita(o); },
    // lo que va adelante en el carril de quien juega
    delante(s, lat, d) { let g = 1e9, v = 0; for (const o of act) { const u = (o.s - s) * d - o.L / 2 - 1.4; if (u > -2 && u < g && Math.abs(o.lat - lat) < o.W / 2 + .6) { g = u; v = o.v * o.d * d; } } return g < 1e9 ? { g, v } : null; },
    topa(x, z, r) { for (const o of act) { const dx = x - o.x, dz = z - o.z; if (dx * dx + dz * dz > 60) continue; const c = Math.cos(o.psi), s = Math.sin(o.psi), u = dx * c - dz * s, w = dx * s + dz * c, a = o.L / 2 + r - Math.abs(u), b = o.W / 2 + r - Math.abs(w); if (a <= 0 || b <= 0) continue; const f = b < a, g = Math.sign(f ? w : u) || 1; return { q: o.moto ? 'moto' : o.pesado ? o.t : 'carro', h: f ? b : a, nx: f ? s * g : c * g, nz: f ? c * g : -s * g, vx: c * o.v, vz: -s * o.v, o }; } return null; },
    golpe(o) { o.par = 4.5; },
    cada(dt, J, n) { // J: { s, lat, v (a lo largo de la vía), d (hacia dónde mira), caida }
      if (!banco) arma(); cerca = null; if (!n) { if (act.length) vacia(); return; }
      const [nE, nM] = n === 2 ? [5, 4] : [3, 2], d = J.d, ve = act.filter(o => o.d !== d).length, mi = act.length - ve; prox[0] -= dt; prox[1] -= dt;
      if (!lleno) { lleno = 1; for (let i = 0; i < 9 && act.filter(o => o.d !== d).length < nE; i++) mete(-d, J.s + d * azar(110, 390)); for (let i = 0; i < 9 && act.filter(o => o.d === d).length < nM; i++) mete(d, J.s + d * azar(85, 330)); }
      if (ve < nE && prox[0] <= 0) prox[0] = mete(-d, J.s + d * azar(310, 400)) ? azar(1, n === 2 ? 3 : 6) : .5;
      if (mi < nM && prox[1] <= 0) { const atras = J.v < 11 && Math.random() < .5; prox[1] = mete(d, J.s + d * (atras ? -azar(110, 135) : azar(270, 390))) ? azar(2, n === 2 ? 5 : 9) : .5; }
      let mejor = 1e9; for (const o of act.slice()) {
        let vt = tope(o, 99), fr = 0; o.par = Math.max(0, o.par - dt);
        const frena = (g, v) => { vt = Math.min(vt, g < 2.2 ? 0 : Math.sqrt(Math.max(0, v) ** 2 + 2 * 3.2 * Math.max(0, g - 3.5))); };
        for (const q of act) if (q !== o && q.d === o.d) { const u = (q.s - o.s) * o.d - (q.L + o.L) / 2; if (u > -4 && (q.s - o.s) * o.d > 0 && u < 90) frena(u, q.v); }
        const u = (J.s - o.s) * o.d, g = u - o.L / 2 - 1.0, enV = Math.abs(J.lat) < RU.ANCHO + .7, tapa = enV && u > 0 && Math.abs(J.lat - o.lat) < o.W / 2 + .6, vj = J.v * o.d * d; let la = carril(o);
        if (tapa && !o.adel && g < 90) { frena(g, vj); if (vj < 0 && g < 60 || g < 14 && vj < 3) { if (o.pito <= 0) { o.pito = azar(2.6, 5); o.toca = 1; } if (vj < 0) la = o.d * Math.min(RU.ANCHO - o.W / 2 - .05, Math.abs(la) + .35); } }
        // si uno va muy lento o está parado, espera un momento y lo pasa por el otro carril
        if (enV && !o.adel && u > 0 && g < 16 && Math.abs(vj) < 5 && J.lat * o.d > 0) { o.esp += dt; if (o.esp > 2.2 && !act.some(q => q.d !== o.d && (q.s - o.s) * o.d > -12 && (q.s - o.s) * o.d < 130)) o.adel = 1; } else if (!o.adel) o.esp = 0;
        if (o.adel) { la = -o.d * 1.5; vt = Math.min(vt, 8); if (Math.abs(o.lat - la) > 1.2 && g < 3) vt = Math.min(vt, 2.2); if (u < -o.L / 2 - 5) o.adel = o.esp = 0; }
        if (o.par) vt = 0; o.pito -= dt; const ac = lim((vt - o.v) * 1.6, -7.5, o.pesado ? .9 : 2.1); fr = ac < -.9 || o.v < .3; o.v = Math.max(0, o.v + ac * dt); o.lat += lim(la - o.lat, -1.5 * dt, 1.5 * dt) * Math.min(1, o.v / 2.5); o.s += o.d * o.v * dt; o.rojo.emissiveIntensity = fr ? 1.5 : .12; o.quieto = o.v < .3 ? o.quieto + dt : 0;
        const k = (o.s - J.s) * d; if (k < -150 || k > 440 || o.s < 7 || o.s > RU.via.L - 7 || o.quieto > 14 && Math.abs(k) > 50) { quita(o); continue; }
        pinta(o); for (const e of o.ejes) e.rotation.z -= o.v / o.R * dt; const di = Math.abs(k); o.detalle?.(di); if (o.antes !== null && o.antes > 0 !== k > 0 && di < 12) o.paso = 1; o.antes = k; if (di < mejor) { mejor = di; cerca = o; }
      }
    } };
}
