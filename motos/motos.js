// Las motos: datos y modelo 3D. Ejes de la moto: x adelante, y arriba, z derecha. Origen: suelo, bajo el eje trasero.
import * as T from 'three';

// par: [rpm, N·m]. Relaciones de caja: Dual 250 del manual; las de las DT son estimadas para dar su velocidad real.
export const MOTOS = [
  { id: 'dual', nom: 'CFLite Dual 250', dato: '249 cc · 4 tiempos · 24 hp · 150 kg', ciclo: 4, peso: 150, L: 1.415, Rd: .347, Rt: .325, asiento: .84,
    par: [[1000, 11], [2500, 16], [4000, 19.5], [5500, 21.6], [7000, 22.5], [8000, 21.5], [9000, 18], [9600, 11]],
    prim: 2.8, fin: 2.929, caja: [3.333, 2.118, 1.571, 1.304, 1.115, .963], ral: 1500, corte: 9300, sube: 8300, baja: 4300, cda: .5, inercia: 1, freno: 8.6,
    colores: [{ n: 'Blanca con verde', a: '#f4f6f5', b: '#4a5058', c: '#0f6a45', caja: 1 }, { n: 'Verde lima', a: '#a4d117', b: '#1b1e20', c: '#f2f4ee' }, { n: 'Gris', a: '#6a7378', b: '#24282b', c: '#e4572e' }] },
  { id: 'dt200', nom: 'Yamaha DT200R', dato: '195 cc · 2 tiempos · 33 hp · 122 kg', ciclo: 2, peso: 122, L: 1.41, Rd: .347, Rt: .322, asiento: .865,
    par: [[1000, 6], [3000, 12], [5000, 17], [6000, 21], [7000, 26], [8000, 28], [8700, 27.2], [9500, 20], [10300, 9]],
    prim: 3.227, fin: 2.929, caja: [2.833, 1.875, 1.412, 1.143, .957, .818], ral: 1350, corte: 10000, sube: 9100, baja: 5900, cda: .47, inercia: .62, freno: 8.8,
    colores: [{ n: 'Blanca y azul', a: '#f3f4f2', b: '#1a4fb4', c: '#e2356f' }, { n: 'Negra', a: '#191a1f', b: '#6a3fb0', c: '#e9e9ec' }, { n: 'Azul', a: '#1846a8', b: '#f1f1ee', c: '#ffcf23' }] },
  { id: 'dt175', nom: 'Yamaha DT175', dato: '171 cc · 2 tiempos · 17 hp · 107 kg', ciclo: 2, aire: true, peso: 107, L: 1.34, Rd: .342, Rt: .318, asiento: .83,
    par: [[1000, 7], [2500, 12.5], [4000, 16.5], [5500, 18.6], [6500, 18.1], [7000, 17.5], [7800, 13], [8600, 6]],
    prim: 3.227, fin: 3.0, caja: [2.833, 1.875, 1.368, 1.091, .923, .81], ral: 1300, corte: 8200, sube: 7300, baja: 4200, cda: .5, inercia: .7, freno: 6.6,
    colores: [{ n: 'Blanca y roja', a: '#f1efe8', b: '#c3201f', c: '#1b1b1d' }, { n: 'Azul', a: '#1c4fa6', b: '#f0efe9', c: '#101114' }, { n: 'Roja', a: '#b81d1c', b: '#f3efe6', c: '#141416' }] },
  { id: 'pulsar', nom: 'Bajaj Pulsar 180', dato: '179 cc · 4 tiempos · 17 hp · 147 kg', ciclo: 4, aire: true, calle: true, peso: 147, L: 1.35, Rd: .297, Rt: .312, asiento: .785, mu: [1.04, .54, .42, .28, .50],
    par: [[1000, 7], [2500, 10.5], [4000, 12.8], [5500, 14], [6500, 14.2], [7500, 14.3], [8500, 14], [9300, 11], [10000, 6]],
    prim: 3.47, fin: 2.8, caja: [2.833, 1.824, 1.333, 1.08, .9], ral: 1400, corte: 9700, sube: 8700, baja: 4700, cda: .46, inercia: .95, freno: 8.4,
    colores: [{ n: 'Negra y roja', a: '#17181b', b: '#b3141a', c: '#c9ccd0' }, { n: 'Azul', a: '#173f92', b: '#15171a', c: '#d5dade' }, { n: 'Roja', a: '#a5131a', b: '#17181b', c: '#d8dadd' }] },
  // Potencia, torque, peso y distancia entre ejes: fichas publicadas. Curvas de torque y cajas sin dato publicado: estimadas para su velocidad real.
  { id: 'nk675', nom: 'CFMOTO 675NK', dato: '674 cc · 3 cilindros · 94 hp · 189 kg', ciclo: 4, calle: true, peso: 189, L: 1.40, Rd: .300, Rt: .315, asiento: .81, mu: [1.16, .50, .38, .22, .45], fm: 7,
    par: [[1000, 32], [2500, 48], [4000, 58], [6000, 65], [8250, 70], [9500, 67], [11000, 60.8], [12000, 48], [12600, 25]],
    prim: 1.9, fin: 2.98, caja: [2.85, 2.05, 1.65, 1.40, 1.23, 1.12], ral: 1350, corte: 12200, sube: 11200, baja: 4600, cda: .50, inercia: .8, freno: 10,
    colores: [{ n: 'Blanca', a: '#eceff0', b: '#1b1e22', c: '#1fa3c9' }, { n: 'Negra', a: '#1c1e22', b: '#4b5157', c: '#38c1d8' }, { n: 'Gris', a: '#767e85', b: '#17191c', c: '#e2ff3a' }] },
  { id: 'cb650', nom: 'Honda CB650R', dato: '649 cc · 4 cilindros · 94 hp · 207 kg', ciclo: 4, calle: true, peso: 207, L: 1.45, Rd: .300, Rt: .315, asiento: .81, mu: [1.16, .50, .38, .22, .45], fm: 7,
    par: [[1000, 28], [2500, 42], [4000, 51], [6000, 57], [8000, 61], [9500, 63], [11000, 59], [12000, 55], [12700, 40], [13200, 18]],
    prim: 1.69, fin: 2.8, caja: [3.071, 2.352, 1.889, 1.560, 1.370, 1.214], ral: 1250, corte: 12700, sube: 11700, baja: 4800, cda: .50, inercia: .8, freno: 10,
    colores: [{ n: 'Roja', a: '#b3121b', b: '#17181b', c: '#d5d8db' }, { n: 'Negra', a: '#1a1b1e', b: '#5a5f64', c: '#b3121b' }, { n: 'Gris', a: '#8b9196', b: '#17181b', c: '#b3121b' }] },
  { id: 'ktm390', nom: 'KTM 390 Duke', dato: '399 cc · 1 cilindro · 44 hp · 165 kg', ciclo: 4, calle: true, peso: 165, L: 1.357, Rd: .296, Rt: .306, asiento: .82, mu: [1.12, .52, .40, .24, .47], fm: 4.5,
    par: [[1000, 18], [2500, 27], [4000, 33], [5500, 37], [7000, 39], [8500, 37], [9500, 31], [10300, 16]],
    prim: 2.667, fin: 3.0, caja: [2.667, 1.857, 1.421, 1.143, .957, .84], ral: 1600, corte: 10000, sube: 9000, baja: 4600, cda: .47, inercia: .75, freno: 9.6,
    colores: [{ n: 'Naranja', a: '#f26a10', b: '#17181b', c: '#f4f4f2' }, { n: 'Azul', a: '#1b3a78', b: '#17181b', c: '#f26a10' }, { n: 'Negra', a: '#1d1f22', b: '#4d5257', c: '#f26a10' }] },
  { id: 'crf450', nom: 'Honda CRF450R', dato: '450 cc · 4 tiempos · 55 hp · 108 kg', ciclo: 4, cross: true, peso: 108, L: 1.48, Rd: .347, Rt: .335, asiento: .92, mu: [.92, .74, .74, .54, .92], fm: 6,
    par: [[1000, 20], [2500, 33], [4000, 42], [5500, 48], [7000, 50], [8000, 47.5], [9500, 41.3], [10500, 34], [11500, 16]],
    prim: 2.357, fin: 3.769, caja: [2.0, 1.65, 1.40, 1.22, 1.08], ral: 1900, corte: 11200, sube: 9700, baja: 5000, cda: .52, inercia: .55, freno: 9,
    colores: [{ n: 'Roja', a: '#d4141c', b: '#f3f3f1', c: '#17181b' }, { n: 'Blanca', a: '#f1f1ee', b: '#d4141c', c: '#17181b' }] },
  { id: 'yz450', nom: 'Yamaha YZ450F', dato: '450 cc · 4 tiempos · 53 hp · 109 kg', ciclo: 4, cross: true, peso: 109, L: 1.48, Rd: .347, Rt: .335, asiento: .925, mu: [.92, .74, .74, .54, .92], fm: 6,
    par: [[1000, 19], [2500, 32], [4000, 41], [5500, 47], [7000, 49], [8000, 46.5], [9500, 39.7], [10500, 33], [11500, 16]],
    prim: 2.4, fin: 3.7, caja: [2.0, 1.65, 1.40, 1.22, 1.08], ral: 1950, corte: 11200, sube: 9700, baja: 5000, cda: .52, inercia: .55, freno: 9,
    colores: [{ n: 'Azul', a: '#1238b0', b: '#f2f3f4', c: '#17181b' }, { n: 'Negra', a: '#1b1c20', b: '#1f58e0', c: '#e9e9ec' }] },
  // ficha de Kawasaki: 170 kW a 11 500 rpm, 141,7 N·m a 11 000, caja, pesos y medidas; la curva entre esos puntos es estimada
  { id: 'h2', nom: 'Kawasaki Ninja H2', dato: '998 cc · 4 cilindros con supercargador · 231 hp · 238 kg', ciclo: 4, calle: true, soplo: 9.2, peso: 238, L: 1.455, Rd: .300, Rt: .326, asiento: .825, mu: [1.24, .48, .35, .20, .42], fm: 9,
    par: [[1000, 48], [2500, 74], [4000, 96], [6000, 116], [8000, 128], [9500, 135], [11000, 141.7], [11500, 141.2], [12500, 116], [13400, 60]],
    prim: 1.551, fin: 2.444, caja: [3.188, 2.526, 2.045, 1.727, 1.524, 1.348], ral: 1150, corte: 13000, sube: 12200, baja: 5200, cda: .38, inercia: .75, freno: 11,
    colores: [{ n: 'Plateada y negra', a: '#b4b9bc', b: '#1a1c1f', c: '#2c9a1a' }, { n: 'Negra', a: '#2a2d31', b: '#0e0f11', c: '#2c9a1a' }, { n: 'Verde', a: '#3aa51c', b: '#141618', c: '#3aa51c' }] }];

export const fuerza = (m, rpm) => { const P = m.par; if (rpm <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (rpm <= P[i][0]) { const [a, x] = P[i - 1], [b, y] = P[i]; return x + (y - x) * (rpm - a) / (b - a); } return 0; };

// ---------- piezas básicas ----------
const V = (x, y, z = 0) => new T.Vector3(x, y, z);
const MAT = {};
export function materiales() {
  if (MAT.goma) return MAT;
  const m = (c, r, me, o) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: me, ...o });
  Object.assign(MAT, { goma: m('#17181a', .92, 0), negro: m('#1b1d1f', .55, .15), plastico: m('#141618', .68, 0), acero: m('#b9bec2', .3, .95), alu: m('#a7abad', .42, .85), oscuro: m('#3a3d40', .5, .75), cromo: m('#e4e7ea', .12, 1), motor: m('#6b6f72', .5, .7), motorN: m('#26282a', .55, .5), asiento: m('#1d1e21', .88, 0), oro: m('#b98f3c', .38, .85),
    cadena: m('#6f6552', .5, .8), radiador: m('#0f1011', .8, .4), rojo: m('#c01512', .3, 0, { emissive: '#3a0000' }), ambar: m('#ff8a12', .3, 0, { emissive: '#2a1000' }), faro: m('#ffffff', .1, 0, { emissive: '#dfe9ff', emissiveIntensity: 1.1 }), vidrio: m('#2a3034', .08, .3), espejo: m('#cfdbe4', .03, 1),
    chaqueta: m('#3a4148', .85, 0), chaq2: m('#c9ced0', .82, 0), pantalon: m('#23272c', .9, 0), bota: m('#17181a', .6, 0), guante: m('#202326', .8, 0), casco: m('#eceeec', .22, 0), casco2: m('#c8371e', .25, 0), piel: m('#b98566', .7, 0) });
  return MAT;
}
const tinte = (c, r = .45, me = 0) => MAT['t' + c + r + me] ??= new T.MeshStandardMaterial({ color: c, roughness: r, metalness: me });
const malla = (g, m) => new T.Mesh(g, m);
const caja = (x, y, z, sx, sy, sz, m, rz = 0) => { const o = malla(new T.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.rotation.z = rz; return o; };
function palo(a, b, r, m, r2 = r, n = 12) { const d = b.clone().sub(a), o = malla(new T.CylinderGeometry(r2, r, d.length(), n), m); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V(0, 1), d.normalize()); return o; }
const tubo = (P, r, m, n = 28, c = 10) => malla(new T.TubeGeometry(new T.CatmullRomCurve3(P, false, 'centripetal'), n, r, c), m);
// eje a lo ancho (z)
const disco = (x, y, z, r, an, m, n = 32) => { const o = malla(new T.CylinderGeometry(r, r, an, n), m); o.rotation.x = Math.PI / 2; o.position.set(x, y, z); return o; };
const esfera = (x, y, z, sx, sy, sz, m) => { const o = malla(new T.SphereGeometry(1, 20, 14), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return o; };

// cuerpo por secciones: [x, abajo, arriba, medio ancho, cuadratura]. Se suaviza entre secciones.
export function cuerpo(S, m, sub = 5, N = 24) {
  const P = [], I = [], K = S[0].length, cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), F = [];
  for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < sub; k++) F.push(Array.from({ length: K }, (_, j) => cat(S[Math.max(0, i - 1)][j], S[i][j], S[i + 1][j], S[Math.min(S.length - 1, i + 2)][j], k / sub)));
  F.push(S.at(-1));
  for (const [x, a, b, w, e = 2.4] of F) for (let k = 0; k < N; k++) { const t = k / N * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), q = 2 / e; P.push(x, (a + b) / 2 + (b - a) / 2 * Math.sign(s) * Math.abs(s) ** q, Math.max(.001, w) * Math.sign(c) * Math.abs(c) ** q); }
  for (let i = 0; i < F.length - 1; i++) for (let k = 0; k < N; k++) { const a = i * N + k, b = i * N + (k + 1) % N; I.push(a, a + N, b, b, a + N, b + N); }
  for (const [q, inv] of [[0, 1], [F.length - 1, 0]]) { const c = P.length / 3; P.push(F[q][0], (F[q][1] + F[q][2]) / 2, 0); for (let k = 0; k < N; k++) { const a = q * N + k, b = q * N + (k + 1) % N; inv ? I.push(c, a, b) : I.push(c, b, a); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return malla(g, m);
}
// lámina lateral con contorno suave, en los dos lados; `dobla(x, y)` da la separación z desde el centro
function lamina(C, dobla, m, { gr = .012, lados = [1, -1], curva = true } = {}) {
  const G = new T.Group(), pts = C.map(p => V(p[0], p[1])), cont = curva ? new T.CatmullRomCurve3(pts, true, 'centripetal').getPoints(C.length * 7) : pts;
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of cont) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  // malla interior por rejilla para poder curvarla
  const base = new T.ShapeGeometry(new T.Shape(cont.map(p => new T.Vector2(p.x, p.y)))), tri = []; const p = base.attributes.position, ix = base.index.array;
  const parte = (a, b, c, n) => { const l = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)); if (n && l > .05) { const L = [[a, b, c], [b, c, a], [c, a, b]].sort((p, q) => q[0].distanceTo(q[1]) - p[0].distanceTo(p[1]))[0], M = L[0].clone().lerp(L[1], .5); parte(L[0], M, L[2], n - 1); parte(M, L[1], L[2], n - 1); } else tri.push(a, b, c); };
  for (let i = 0; i < ix.length; i += 3) parte(...[0, 1, 2].map(k => new T.Vector3().fromBufferAttribute(p, ix[i + k])), 9);
  for (const s of lados) {
    const P = [], Nn = [], e = .004, nor = (x, y) => { const dx = (dobla(x + e, y) - dobla(x - e, y)) / (2 * e), dy = (dobla(x, y + e) - dobla(x, y - e)) / (2 * e); return V(-dx, -dy, 1).normalize(); };
    const pon = (v, dz, sg) => { const n = nor(v.x, v.y); P.push(v.x, v.y, s * (dobla(v.x, v.y) + dz)); Nn.push(n.x * sg, n.y * sg, n.z * s * sg); };
    for (let i = 0; i < tri.length; i += 3) { const A = [tri[i], tri[i + 1], tri[i + 2]]; for (const q of s > 0 ? A : [A[0], A[2], A[1]]) pon(q, 0, 1); for (const q of s > 0 ? [A[0], A[2], A[1]] : A) pon(q, -gr, -1); }
    for (let i = 0; i < cont.length - 1; i++) { const a = cont[i], b = cont[i + 1], n = V(b.y - a.y, a.x - b.x).normalize(); const q = [[a, 0], [a, -gr], [b, 0], [b, 0], [a, -gr], [b, -gr]]; for (const [v, dz] of s > 0 ? q : [q[0], q[2], q[1], q[3], q[5], q[4]]) { P.push(v.x, v.y, s * (dobla(v.x, v.y) + dz)); Nn.push(n.x, n.y, 0); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); G.add(malla(g, m));
  }
  return G;
}

// ---------- pintura: un dibujo de la moto de perfil, derecha arriba e izquierda abajo ----------
const PX = [-.55, 1.95], PY = [.35, 1.35];
function proyecta(g) { // uv por triángulo según el lado
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, u = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) { const izq = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2) < 0; for (let k = i; k < i + 3; k++) { const a = (p.getX(k) - PX[0]) / (PX[1] - PX[0]), b = (p.getY(k) - PY[0]) / (PY[1] - PY[0]); u[k * 2] = izq ? 1 - a : a; u[k * 2 + 1] = (izq ? 0 : .5) + b * .5; } }
  g.setAttribute('uv', new T.BufferAttribute(u, 2)); return g;
}
const iB = c => c.a === '#f1f1ee';
function pintura(m, col) {
  const W = 2048, H = 819, c = document.createElement('canvas'); c.width = W; c.height = H * 2; const x = c.getContext('2d');
  for (const izq of [0, 1]) {
    x.save(); x.translate(0, izq * H); x.beginPath(); x.rect(0, 0, W, H); x.clip();
    const X = v => { const a = (v - PX[0]) / (PX[1] - PX[0]); return (izq ? 1 - a : a) * W; }, Y = v => (1 - (v - PY[0]) / (PY[1] - PY[0])) * H, E = W / (PX[1] - PX[0]);
    const pol = (C, P) => { x.fillStyle = C; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(X(p[0]), Y(p[1])) : x.moveTo(X(p[0]), Y(p[1]))); x.closePath(); x.fill(); };
    const txt = (s, px, py, t, C, ang = 0, f = 'italic 900', borde) => { x.save(); x.translate(X(px), Y(py)); x.rotate((izq ? 1 : -1) * ang); x.font = `${f} ${t * E}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; if (borde) { x.lineWidth = t * E * .16; x.strokeStyle = borde; x.lineJoin = 'round'; x.strokeText(s, 0, 0); } x.fillStyle = C; x.fillText(s, 0, 0); x.restore(); };
    x.fillStyle = col.a; x.fillRect(0, 0, W, H);
    if (m.id === 'dual') { // calcado de la foto de perfil de la moto
      const g = col.b, ancho = (s, px, py, h, an, C, ang, f = 'bold') => { x.save(); x.translate(X(px), Y(py)); x.rotate((izq ? 1 : -1) * ang); x.font = `${f} 100px Arial,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.scale(an * E / x.measureText(s).width, h * E / 72); x.fillStyle = C; x.fillText(s, 0, 4); x.restore(); };
      for (const P of [[[.095, .835], [.145, .852], [.205, .815], [.172, .788], [.11, .80]], [[.155, .765], [.19, .787], [.235, .776], [.262, .735], [.215, .692], [.17, .72]], [[.27, .745], [.30, .785], [.36, .765], [.372, .73], [.33, .702], [.28, .706]], [[.40, .756], [.44, .767], [.495, .735], [.46, .722], [.40, .732]], [[.28, .692], [.345, .690], [.385, .642], [.315, .664]], [[.355, .697], [.385, .703], [.405, .672], [.478, .572], [.445, .595], [.385, .655]], [[.725, .715], [.77, .697], [.865, .745], [.84, .778], [.78, .768]], [[.865, .757], [.925, .728], [.938, .785], [.865, .80]], [[.79, .825], [.90, .880], [.985, .872], [.915, .838], [.815, .795]]]) pol(g, P);
      pol(col.c, [[.452, .777], [.66, .712], [.692, .696], [.668, .692], [.468, .764]]); pol(col.c, [[.695, .692], [.747, .673], [.742, .664], [.692, .681]]); pol(col.c, [[.305, .757], [.395, .734], [.412, .716], [.31, .745]]);
      ancho('DUAL', .855, .806, .050, .275, '#14161a', .46, 'italic bold'); ancho('CFMOTO', 1.125, .806, .030, .215, '#14161a', -.20);
      ancho('CF', izq ? 1.158 : 1.108, .713, .019, .036, '#14161a', -.07); { const d = izq ? -.040 : 0; pol('#14161a', [[1.130 + d, .723], [1.176 + d, .719], [1.176 + d, .701], [1.130 + d, .705]]); } ancho('LITE', izq ? 1.113 : 1.153, .712, .010, .036, '#fff', -.07); ancho('GRUPO', 1.085, .692, .009, .040, '#50565c', -.05); ancho('PURDY', 1.085, .680, .009, .040, '#50565c', -.05); pol('#50565c', [[1.045, .694], [1.060, .686], [1.045, .677], [1.050, .686]]);
      pol(g, [[1.285, .822], [1.37, .818], [1.39, .808], [1.30, .806]]);
    } else if (m.id === 'dt200') {
      pol(col.b, [[.78, .56], [1.2, .56], [1.2, .72], [.98, .78], [.80, .90], [.62, .92], [.70, .72]]);
      pol(col.c, [[.80, .915], [.99, .80], [1.2, .735], [1.2, .72], [.98, .78], [.80, .895]]);
      pol(col.b, [[-.35, 1.0], [.02, .95], [.36, .87], [.5, .80], [.5, .72], [.25, .8], [-.05, .88]]); pol(col.c, [[-.35, 1.02], [.02, .97], [.40, .87], [.40, .855], [.02, .95], [-.35, 1.0]]);
      txt('YAMAHA', .79, .995, .046, col.b === '#f1f1ee' ? '#f1f1ee' : col.b, -.12); txt('DT200R', 1.01, .715, .046, '#ffffff', -.30); txt('DT', .33, .775, .05, col.a, .2);
    } else if (m.id === 'pulsar') {
      pol(col.b, [[.66, .80], [1.02, .80], [1.02, .72], [.66, .70]]); pol(col.c, [[.42, .815], [.70, .835], [1.0, .845], [1.0, .838], [.70, .825], [.42, .80]]); pol(col.b, [[-.5, .97], [-.1, .86], [.2, .795], [.2, .775], [-.1, .835], [-.5, .93]]);
      txt('PULSAR', .72, .885, .062, col.c, -.06); txt('180', -.01, .795, .055, col.c, .20); txt('DTS-i', .90, .745, .036, '#fff', -.35);
    } else if (m.id === 'h2') {
      const n = col.b; pol(n, [[.50, .73], [.62, .905], [.80, .893], [.985, .912], [1.15, .90], [1.15, .80], [.985, .865], [.84, .808], [.72, .742], [.575, .682]]); pol(col.a, [[.525, .715], [.57, .747], [.70, .795], [.86, .860], [.985, .905], [.965, .865], [.84, .808], [.72, .742], [.575, .682]]);
      pol(n, [[.005, .962], [.135, .940], [.200, .852], [.065, .862]]); pol(n, [[1.14, .775], [1.28, .825], [1.40, .80], [1.30, .770]]); pol(n, [[1.17, .605], [1.27, .600], [1.345, .545], [1.25, .525], [1.14, .56]]);
      txt('Kawasaki', .875, .932, .042, iB({ a: col.a }) ? n : col.a === '#b4b9bc' ? '#3b4044' : '#d5d9dc', -.10, '900'); txt('Ninja', .105, .910, .050, '#eef0f1', -.16, 'italic 700'); txt('SUPERCHARGED', .125, .874, .017, '#eef0f1', -.10, 'bold');
    } else if (m.calle) {
      pol(col.b, [[.40, .84], [.70, .80], [1.0, .84], [1.2, .80], [1.2, .5], [.40, .5]]);
      if (m.id === 'nk675') { pol(col.c, [[.62, .835], [1.06, .925], [1.06, .905], [.62, .815]]); pol(col.c, [[-.3, .90], [.12, .84], [.12, .825], [-.3, .885]]); txt('675NK', .75, .905, .075, col.b, -.10); txt('CFMOTO', 1.02, .745, .042, '#fff', -.35); }
      else if (m.id === 'cb650') { txt('HONDA', .74, .915, .062, col.c, -.04, '900'); txt('CB650R', 1.02, .745, .042, '#fff', -.30); pol(col.c, [[-.3, .872], [.12, .838], [.12, .832], [-.3, .866]]); }
      else { pol(col.c, [[.55, .80], [.95, .93], [1.0, .93], [.66, .80]]); txt('390', .93, .765, .10, '#fff', -.25); txt('DUKE', .70, .93, .055, col.c, -.06, 'italic 900', col.b); txt('KTM', -.04, .875, .05, col.c, .14); }
    } else if (m.cross) {
      pol(col.b, [[.60, .82], [.86, .80], [1.12, .70], [1.05, .60], [.90, .62], [.60, .72]]); pol(col.c, [[.70, .86], [.92, .84], [1.20, .755], [1.19, .735], [.92, .815], [.70, .84]]);
      pol(col.b, [[-.28, 1.0], [.10, .93], [.42, .86], [.50, .66], [.22, .66], [-.05, .86], [-.28, .95]]);
      const o = m.id === 'crf450'; txt(o ? 'HONDA' : 'YAMAHA', 1.0, .885, .058, o && iB(col) ? '#d4141c' : '#fff', -.28, '900'); txt(o ? 'CRF450R' : 'YZ450F', .94, .725, .045, col.b === '#f3f3f1' || col.b === '#f2f3f4' ? col.a : '#fff', -.30); txt('19', .24, .80, .13, col.b === '#f3f3f1' || col.b === '#f2f3f4' ? '#17181b' : '#fff', .10, '900');
    } else {
      pol(col.b, [[.44, .83], [.98, .83], [1.02, .89], [.80, .90], [.44, .885]]); pol(col.c, [[.44, .895], [.80, .91], [1.02, .90], [1.02, .894], [.80, .902], [.44, .886]]);
      txt('YAMAHA', .74, .945, .055, col.a === '#f1efe8' ? col.c : '#f6f4ee', -.05); txt('DT175', .352, .69, .055, col.b, .02, 'italic 900', col.c === '#1b1b1d' ? null : null); txt('ENDURO', .352, .635, .032, col.a === '#f1efe8' ? col.c : '#fff', .02);
    }
    // uso: polvo abajo y rayones finos
    const g = x.createLinearGradient(0, Y(.85), 0, Y(.45)); g.addColorStop(0, 'rgba(120,95,65,0)'); g.addColorStop(1, 'rgba(120,95,65,.32)'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.restore();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return new T.MeshStandardMaterial({ map: t, roughness: .32, metalness: 0, side: T.DoubleSide });
}

// ---------- ruedas ----------
function rueda(R, ancho, disc, tras, aire, calle, tono, doble, filo) {
  const M = MAT, G = new T.Group(), dep = calle === 2, rA = R - ancho * (dep ? .70 : .95), mAro = tono || M.oscuro, sec = [], h = ancho * .5;
  for (let i = 0; i <= 14; i++) { const t = -2.35 + 4.7 * i / 14; sec.push(new T.Vector2(R - ancho * (dep ? .37 : .5) + Math.cos(t) * ancho * (dep ? .37 : .46), Math.sin(t) * h)); }
  const llanta = malla(new T.LatheGeometry(sec, 56), M.goma); llanta.rotation.x = Math.PI / 2; G.add(llanta);
  const n = Math.round(2 * Math.PI * R / (tras ? .052 : .046)); // tacos
  if (calle) { for (let i = 0; i < 40; i++) for (const s of [1, -1]) { const a = (i + (s > 0 ? .5 : 0)) / 40 * 6.2832, q = R - .0035; G.add(palo(V(Math.cos(a) * (q + .0005), Math.sin(a) * (q + .0005), s * ancho * .05), V(Math.cos(a + .10) * (q - .010), Math.sin(a + .10) * (q - .010), s * ancho * .33), .0022, M.negro, .0022, 4)); } } else for (let i = 0; i < n; i++) for (const [z, w, d] of i % 2 ? [[-.27, .3, 0], [.27, .3, 0]] : [[0, .34, 0], [-.43, .17, .010], [.43, .17, .010]]) { const a = i / n * 2 * Math.PI, b = malla(new T.BoxGeometry(.017, .024, ancho * w), M.goma); b.position.set(Math.cos(a) * (R - .008 - d), Math.sin(a) * (R - .008 - d), z * ancho); b.rotation.z = a; b.rotation.order = 'ZXY'; b.rotation.y = 0; b.scale.set(.8, 1, 1); G.add(b); }
  const aro = malla(new T.LatheGeometry([[-.022, .0], [-.004, -.5], [.008, -.46], [-.012, -.2], [-.012, .2], [.008, .46], [-.004, .5], [-.022, 0]].map(p => new T.Vector2(rA + p[0], p[1] * ancho * .72)), 56), aire && !calle ? M.cromo : mAro); aro.rotation.x = Math.PI / 2; G.add(aro);
  const rc = aire ? .062 : .034; if (filo) { const pu = tinte('#c3c7ca', .26, .9); for (let i = 0; i < 5; i++) { const g = new T.Group(); g.rotation.z = i / 5 * 6.2832 + .314; g.add(cuerpo([[.02, -.034, .034, .030, 4], [rA * .45, -.024, .024, .022, 4], [rA - .006, -.011, .011, .026, 4]], mAro, 3, 12)); for (const s of [1, -1]) for (const e of [1, -1]) g.add(palo(V(.045, e * .029, s * .026), V(rA - .008, e * .009, s * .026), .0062, pu, .0045, 6)); G.add(g); } for (const s of [1, -1]) { const o = malla(new T.TorusGeometry(rA + .004, .0022, 6, 60), filo); o.position.z = s * ancho * .345; G.add(o); } G.add(disco(0, 0, 0, .046, .075, M.oscuro)); } else if (calle) { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; for (const d of [-.10, .10]) { const o = cuerpo([[.03, -.013, .013, .020, 4], [rA * .55, -.010, .010, .013, 4], [rA - .006, -.013, .013, .019, 4]], mAro, 2, 10); o.rotation.z = a + d; G.add(o); } } G.add(disco(0, 0, 0, .042, .07, M.oscuro)); } else for (let i = 0; i < 36; i++) { const a = i / 36 * 2 * Math.PI, l = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? .42 : -.42); G.add(palo(V(Math.cos(b) * rc, Math.sin(b) * rc, l * .038), V(Math.cos(a) * (rA - .012), Math.sin(a) * (rA - .012), l * .006), .0016, M.acero, .0016, 5)); }
  G.add(disco(0, 0, 0, aire && !calle ? .07 : .03, .09, M.alu, 28)); if (aire && !calle) for (const z of [-.03, 0, .03]) G.add(disco(0, 0, z, .075, .006, M.alu, 28));
  if (disc) for (const z of doble ? [.062, -.062] : [tras ? .062 : -.062]) { const r = disc, s = new T.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2); const o = new T.Path(); o.absarc(0, 0, r * .72, 0, Math.PI * 2); s.holes.push(o); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, q = r * (i % 2 ? .82 : .91), p = new T.Path(); p.absarc(Math.cos(a) * q, Math.sin(a) * q, .0055, 0, Math.PI * 2); s.holes.push(p); } const g = new T.ExtrudeGeometry(s, { depth: .004, bevelEnabled: false, curveSegments: 40 }), d = malla(g, M.acero); d.position.z = z - .002; G.add(d); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; G.add(palo(V(Math.cos(a) * .03, Math.sin(a) * .03, z), V(Math.cos(a + .5) * r * .75, Math.sin(a + .5) * r * .75, z), .006, M.oscuro)); } }
  if (tras) { const s = new T.Shape(), D = 44, r = .108; for (let i = 0; i < D * 2; i++) { const a = i / D / 2 * 6.283, q = r + (i % 2 ? .004 : -.003); i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(q, 0); } for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, p = new T.Path(); p.absarc(Math.cos(a) * .072, Math.sin(a) * .072, .017, 0, Math.PI * 2); s.holes.push(p); } const d = malla(new T.ExtrudeGeometry(s, { depth: .006, bevelEnabled: false }), M.acero); d.position.z = -.078; G.add(d); }
  return fusiona(G);
}
// une las mallas quietas de un grupo por material: menos trabajo para la tarjeta gráfica
export function fusiona(G) {
  G.updateMatrixWorld(true); const inv = G.matrixWorld.clone().invert(), M = new Map();
  G.traverse(o => { if (o.isMesh) { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(inv.clone().multiply(o.matrixWorld)); if (o.material.userData.perfil) g = proyecta(g); if (!M.has(o.material)) M.set(o.material, []); M.get(o.material).push(g); } });
  const R = new T.Group(); for (const [m, L] of M) { const n = L.reduce((a, g) => a + g.attributes.position.count, 0), g = new T.BufferGeometry(); for (const [k, c] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * c); let i = 0; for (const q of L) { a.set(q.attributes[k].array, i); i += q.attributes[k].array.length; } g.setAttribute(k, new T.BufferAttribute(a, c)); } const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; R.add(o); }
  return R;
}

// ---------- moto completa ----------
export function construyeMoto(m, iCol = 0) {
  if (m.id === 'h2') return construyeH2(m, iCol);
  const M = materiales(), col = m.colores[iCol], P = pintura(m, col); P.userData.perfil = 1;
  const raiz = new T.Group(), { L, Rd, Rt } = m, dual = m.id === 'dual', dt2 = m.id === 'dt200', dt1 = m.id === 'dt175', pul = m.id === 'pulsar', nk = m.id === 'nk675', cb = m.id === 'cb650', kt = m.id === 'ktm390', nak = nk || cb || kt, cx = !!m.cross, yz = m.id === 'yz450', pu = pul || nak, fin = dt1 || pul, bj = pu ? -.075 : 0, av = pu ? .44 : .47, sn = Math.sin(av), cs = Math.cos(av);
  const eje = V(-sn, cs), enEje = (y, f = .035) => V(L - f * cs - (y - Rd - f * sn) * Math.tan(av), y); // punto del eje de dirección a esa altura
  const cab = enEje(.90 + bj), F = new T.Group(); // F: todo lo fijo al chasis
  const add = (...o) => F.add(...o);
  const mCh = kt ? tinte('#f26a10', .4) : M.negro, mHor = nk || cb ? M.oro : kt ? tinte('#2b2d30', .35, .6) : cx ? tinte('#26282b', .35, .5) : M.negro, mAro = kt ? tinte('#f26a10', .4) : yz ? tinte('#1d49c8', .35, .5) : cx ? tinte('#1c1d20', .4, .4) : null;
  if (cx) for (const s of [1, -1]) { const v = [V(cab.x - .02, .90, s * .035), V(cab.x - .20, .80, s * .085), V(.66, .66, s * .098), V(.51, .50, s * .095), V(.50, .36, s * .09)]; for (let i = 0; i < 4; i++) add(palo(v[i], v[i + 1], .024, M.alu, .024, 10), esfera(v[i + 1].x, v[i + 1].y, v[i + 1].z, .024, .024, .024, M.alu)); }
  if (nak) for (const s of [1, -1]) { const v = [V(cab.x - .03, .80, s * .04), V(cab.x - .20, .74, s * .11), V(.70, .68, s * .125), V(.52, .55, s * .115), V(.50, .40, s * .10)]; if (kt) { const w = [V(cab.x - .05, .68, s * .05), V(.86, .60, s * .12), V(.66, .52, s * .125), V(.51, .42, s * .11)]; for (let i = 0; i < 4; i++) add(palo(v[i], v[i + 1], .013, mCh)); for (let i = 0; i < 3; i++) add(palo(w[i], w[i + 1], .012, mCh), palo(w[i], v[i + 1], .009, mCh), palo(v[i + 1], w[i + 1], .009, mCh)); } else for (let i = 0; i < 4; i++) add(palo(v[i], v[i + 1], .026, M.negro, .026, 10), esfera(v[i + 1].x, v[i + 1].y, v[i + 1].z, .026, .026, .026, M.negro)); }

  // chasis
  const n1 = V(cab.x - .02, .93 + bj), piv = V(.50, .40);
  add(palo(V(cab.x - eje.x * .06, cab.y - eje.y * .06), V(cab.x + eje.x * .07, cab.y + eje.y * .07), .030, M.negro));
  add(tubo([n1, V(cab.x + .015, .74), V(cab.x - .02, .55), V(cab.x - .10, .36), V(cab.x - .22, .275)], .017, M.negro));
  for (const s of [1, -1]) {
    add(tubo([V(cab.x - .22, .275, .0), V(cab.x - .28, .262, s * .075), V(.66, .262, s * .085), V(.52, .30, s * .085), V(.485, .42, s * .085), V(.46, .60, s * .075), V(.42, .74 + bj, s * .07)], .0135, M.negro));
    add(tubo([n1, V(cab.x - .16, .865 + bj, s * .05), V(.62, .80 + bj, s * .075), V(.42, .74 + bj, s * .07), V(.10, .80 + bj, s * .07), V(-.16, .875 + bj * .4, s * .055)], .013, M.negro));
    add(tubo([V(.47, .52, s * .08), V(.26, .66, s * .075), V(.02, .815 + bj, s * .07)], .010, M.negro));
    // estribos
    add(palo(V(.55, .345, s * .10), V(.55, .355, s * .20), .009, M.acero)); add(caja(.55, .362, s * .185, .05, .014, .085, M.oscuro)); for (let i = 0; i < 4; i++) add(caja(.55, .372, s * (.15 + i * .023), .05, .010, .004, M.acero));
    add(palo(V(.28, .47, s * .105), V(.28, .47, s * .19), .012, M.goma)); add(palo(V(.47, .55, s * .08), V(.28, .47, s * .11), .008, M.negro));
  }
  // motor
  const mx = dual ? .77 : .70, gris = tinte('#26292c', .62), blan = tinte(col.a, .3), cobre = tinte('#b9824c', .35, .85), cil = dual ? .12 : dt2 ? .20 : nk || cb ? .42 : yz ? -.10 : .10, cz = Math.cos(cil), sz = Math.sin(cil), C = (d, z = 0) => V(mx + .035 + sz * d, .43 + cz * d, z);
  add(cuerpo([[mx - .20, .30, .46, .075, 3], [mx - .14, .275, .485, .098, 3.2], [mx, .265, .475, .105, 3.4], [mx + .09, .27, .45, .10, 3.2], [mx + .15, .30, .41, .07, 2.6]], dt1 ? M.motor : dual ? M.alu : M.motorN));
  if (dual) { add(disco(.735, .437, .100, .074, .05, M.alu, 44), disco(.735, .437, .124, .066, .014, tinte('#c9cdcf', .3, .8), 44), disco(.735, .437, .131, .055, .004, M.oscuro, 40), disco(.735, .437, .135, .050, .009, M.alu, 40), letrero('CFMOTO', .735, .437, .1405, .068, .0125), disco(.825, .358, .108, .032, .03, M.alu, 30), disco(.825, .365, -.105, .074, .045, M.alu, 40), disco(.825, .365, -.13, .052, .012, M.motor, 36)); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; add(disco(.735 + Math.cos(a) * .069, .437 + Math.sin(a) * .069, .127, .005, .006, M.acero, 8)); } for (let i = 0; i < 5; i++) add(caja(.87 + i * .004, .40 + i * .022, .088, .055, .008, .03, M.alu, .3)); } else add(disco(mx - .055, .375, .108, .088, .035, dt1 ? M.motor : M.oscuro, 40), disco(mx - .055, .375, .128, .066, .012, M.motor, 40), disco(mx + .055, .365, -.105, .074, .045, dt1 ? M.motor : M.oscuro, 40), disco(mx + .055, .365, -.13, .052, .012, M.motor, 36), disco(mx + .095, .335, .112, .034, .022, M.motor, 28));
  for (let i = 0; i < (dual ? 0 : 6); i++) { const a = i / 6 * 6.283; add(disco(mx - .055 + Math.cos(a) * .078, .375 + Math.sin(a) * .078, .128, .006, .008, M.acero, 8), disco(mx + .055 + Math.cos(a) * .064, .365 + Math.sin(a) * .064, -.13, .005, .008, M.acero, 8)); }
  if (fin) { // aletas: enfriado por aire
    for (let i = 0; i < 9; i++) { const o = caja(0, 0, 0, .165 - (i > 6 ? .01 : 0), .006, .20 - Math.abs(i - 5) * .004, M.motor); o.position.copy(C(.055 + i * .019)); o.rotation.z = -cil; add(o); } add(palo(C(.0), C(.21), .056, M.motor));
    for (let i = 0; i < 6; i++) { const o = caja(0, 0, 0, .10, .034, .005, M.motor); o.position.copy(C(.243, (i - 2.5) * .03)); o.rotation.z = -cil; add(o); }
  } else if (nk || cb) { // cilindros en línea, a lo ancho
    const w = cb ? .205 : .175, n = cb ? 4 : 3, b = cuerpo([[-.085, 0, .13, w - .02, 7], [0, 0, .14, w - .01, 7], [.085, 0, .13, w - .02, 7]], M.motorN), h = cuerpo([[-.09, 0, .115, w - .012, 7], [0, 0, .125, w, 7], [.09, 0, .10, w - .012, 7]], M.motor), t = cuerpo([[-.08, 0, .03, w - .03, 6], [0, 0, .045, w - .02, 6], [.08, 0, .03, w - .03, 6]], cb ? tinte('#8a6a3a', .4, .7) : M.motorN);
    b.position.copy(C(.02)); h.position.copy(C(.15)); t.position.copy(C(.265)); for (const o of [b, h, t]) { o.rotation.z = -cil; add(o); }
    for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * (cb ? .088 : .10); add(disco(C(.31).x, C(.31).y, z, .016, .03, M.goma, 12)); }
    add(cuerpo([[cab.x - .075, .47, .72, .165, 8], [cab.x - .04, .47, .72, .165, 8]], M.radiador, 2)); for (let i = 0; i < 12; i++) add(caja(cab.x - .034, .485 + i * .020, 0, .008, .003, .31, M.oscuro));
  } else {
    const b = cuerpo([[-.075, 0, .15, .062, 3.6], [0, 0, .155, .070, 3.6], [.075, 0, .15, .062, 3.6]], dual ? M.alu : M.motorN); b.position.copy(C(.03)); b.rotation.z = -cil; add(b);
    const h = cuerpo([[-.08, 0, dual ? .135 : .07, .068, 3], [0, 0, dual ? .15 : .078, .074, 3], [.08, 0, dual ? .125 : .07, .066, 3]], M.motor); h.position.copy(C(.185)); h.rotation.z = -cil; add(h);
    for (let i = 0; i < 4; i++) { const o = caja(0, 0, 0, .135, .004, .135, M.motor); o.position.copy(C(.06 + i * .03)); o.rotation.z = -cil; add(o); }
    for (const s of dual ? [1] : [1, -1]) { add(cuerpo([[cab.x - .055, .62, .86, .055, 5], [cab.x - .015, .62, .86, .055, 5]], M.radiador, 2)); F.children.at(-1).position.z = s * .085; for (let i = 0; i < 11; i++) add(caja(cab.x - .010, .635 + i * .021, s * .085, .008, .003, .10, M.oscuro)); }
    add(tubo([V(cab.x - .05, .64, .10), V(cab.x - .10, .57, .10), C(.12, .07)], .011, M.goma));
  }
  if (!nk && !cb) { const buj = C(dual ? .30 : fin ? .26 : .27, dual ? .075 : 0); add(palo(buj, buj.clone().add(V(.0, .035, dual ? .02 : 0)), .009, M.goma), tubo([buj.clone().add(V(0, .035)), buj.clone().add(V(-.03, .075, .01)), V(mx - .05, .76, .01)], .004, M.goma)); }
  // admisión: carburador, tobera y caja de filtro
  const ca = C(dual ? .235 : .10).add(V(-.10, .0)); add(palo(ca.clone().add(V(.05, .0)), ca.clone().add(V(-.10, .015)), .024, M.goma, .028)); add(cuerpo([[ca.x - .055, ca.y - .05, ca.y + .045, .03, 3], [ca.x - .02, ca.y - .055, ca.y + .055, .034, 3], [ca.x + .005, ca.y - .04, ca.y + .04, .028, 3]], M.alu));
  add(cuerpo([[.30, .56, .72, .06, 4], [.40, .53, .75, .075, 4], [.475, .56, .72, .055, 4]], M.plastico));
  // cárter protector, pedales, soporte
  add(cuerpo([[.60, .245, .262, .09, 6], [.80, .235, .255, .095, 6], [.92, .27, .285, .06, 6], [.965, .33, .345, .035, 6]], nak || dual ? gris : M.alu, 3, 16)); if (dual) { add(lamina([[.72, .305], [.84, .325], [.97, .425], [1.015, .41], [1.02, .35], [.955, .285], [.86, .262], [.74, .262]], x => .120 - .35 * Math.max(0, x - .88), gris, { curva: false })); for (let i = 0; i < 3; i++) add(caja(.965 + i * .012, .352 + i * .018, .098, .028, .007, .012, M.negro, .9)); add(lamina([[.505, .50], [.585, .47], [.60, .36], [.57, .315], [.515, .33]], () => .112, gris, { curva: false })); }
  add(tubo([V(.55, .33, -.12), V(.62, .315, -.135), V(.69, .345, -.14)], .006, M.acero), palo(V(.69, .345, -.135), V(.69, .345, -.17), .008, M.goma), tubo([V(.52, .33, .12), V(.60, .30, .14), V(.70, .325, .14)], .007, M.acero), caja(.70, .333, .15, .03, .01, .035, M.oscuro));
  add(palo(V(.50, .30, -.11), V(.36, .385, -.145), .010, M.negro), caja(.35, .39, -.147, .05, .018, .025, M.negro, -.5));
  if (!dual && !pu && !cx) add(tubo([V(.64, .39, .135), V(.60, .50, .155), V(.555, .555, .15)], .008, M.acero), palo(V(.555, .555, .13), V(.555, .555, .19), .009, M.goma));

  // escape
  if (nk || cb) {
    const n = cb ? 4 : 3, cu = M.oro; for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * (cb ? .088 : .10), a = C(.20, z).add(V(.085, -.03)); add(tubo([a, V(a.x + .07, a.y - .06, z), V(cab.x - .08, .42, cb ? z * .8 + .035 : z * .85), V(cab.x - .16, .275, cb ? z * .45 + .055 : z * .6 + .02), V(.80, .235, z * .35 + .05), V(.66, .235, .06)], .0185, cb ? cu : M.acero, 40)); }
    add(cuerpo([[.36, .19, .30, .085, 4], [.50, .175, .30, .115, 4], [.66, .18, .285, .11, 4], [.72, .20, .265, .06, 3]], M.oscuro)); const s = cuerpo([[0, -.035, .035, .035, 2.6], [.03, -.055, .055, .048, 3], [.22, -.058, .058, .050, 3], [.27, -.035, .04, .034, 3]], nk ? M.negro : M.acero); s.rotation.z = Math.PI - .30; s.position.set(.43, .265, .145); add(s, palo(V(.165, .345, .145), V(.140, .353, .145), .022, M.negro));
  } else if (kt) {
    add(tubo([C(.21).add(V(.07, 0, .0)), V(mx + .20, .56, .02), V(mx + .19, .40, .03), V(mx + .10, .27, .05), V(.62, .235, .05)], .019, M.acero, 40)); add(cuerpo([[.36, .18, .30, .08, 4], [.50, .17, .31, .12, 4], [.66, .18, .29, .11, 4], [.73, .20, .26, .05, 3]], M.oscuro)); const s = cuerpo([[0, -.03, .03, .03, 2.6], [.03, -.045, .045, .042, 3], [.19, -.048, .048, .044, 3], [.23, -.03, .034, .03, 3]], M.negro); s.rotation.z = Math.PI - .32; s.position.set(.42, .26, .14); add(s, palo(V(.195, .334, .14), V(.172, .342, .14), .019, M.acero));
  } else if (cx) {
    add(tubo([C(.25).add(V(yz ? -.07 : .07, 0, .02)), ...(yz ? [V(mx - .13, .72, .09), V(mx - .06, .60, .15), V(mx - .16, .56, .15)] : [V(mx + .19, .62, .03), V(mx + .19, .50, .07), V(mx + .08, .46, .135), V(.58, .52, .15)]), V(.42, .62, .145), V(.26, .70, .135)], .0185, tinte('#a08f7c', .3, .9), 50));
    const s = cuerpo([[0, -.028, .028, .028, 2.4], [.03, -.052, .052, .043, 3], [.27, -.056, .056, .046, 3], [.33, -.026, .030, .026, 2.6]], M.alu); s.rotation.z = Math.PI - .33; s.position.set(.27, .70, .135); add(s, palo(V(-.043, .807, .135), V(-.075, .818, .135), .018, M.negro));
  } else if (dual) {
    add(tubo([C(.22).add(V(.06, 0, .02)), V(.965, .60, .045), V(1.035, .535, .075), V(1.03, .49, .11), V(.95, .505, .14), V(.86, .54, .148)], .0195, cobre, 40), tubo([V(.87, .535, .148), V(.80, .562, .147), V(.70, .572, .135), V(.58, .550, .118), V(.44, .535, .118), V(.33, .575, .135)], .0185, gris, 40));
    add(lamina([[.690, .552], [.700, .588], [.745, .612], [.81, .604], [.885, .572], [.955, .548], [.975, .524], [.950, .503], [.88, .518], [.80, .540], [.735, .540]], (x, y) => .182 - 5 * (y - .557 + .25 * (x - .82)) ** 2, tinte('#c6cacc', .34, .7), { lados: [1], gr: .006 })); for (let i = 0; i < 3; i++) add(caja(.835 + i * .024, .575 - i * .008, .183, .007, .036, .004, M.negro, .75));
    const an = .60, s = cuerpo([[0, -.030, .030, .028, 2.4], [.05, -.050, .050, .042, 2.8], [.34, -.058, .058, .048, 2.8], [.345, -.058, .058, .048, 2.8]], M.negro), q = cuerpo([[.345, -.060, .060, .050, 2.8], [.40, -.058, .058, .048, 2.8], [.425, -.040, .040, .034, 2.6]], tinte('#7d8488', .4, .7)); for (const o of [s, q]) { o.rotation.z = Math.PI - an; o.position.set(.335, .575, .135); add(o); } const e = V(.335 - .42 * Math.cos(an), .575 + .42 * Math.sin(an), .135); add(palo(e, e.clone().add(V(-.018, .012)), .02, M.negro)); add(lamina([[.13, .76], [.22, .69], [.29, .625], [.27, .60], [.19, .655], [.115, .725]], () => .186, gris, { lados: [1], gr: .006, curva: false }));
  } else if (pu) {
    add(tubo([C(.21).add(V(.075, 0, 0)), V(mx + .20, .55, .02), V(mx + .21, .40, .05), V(mx + .12, .275, .10), V(mx - .10, .255, .13), V(.44, .285, .14), V(.30, .33, .15)], .0175, M.oscuro, 50));
    const s = cuerpo([[0, -.03, .03, .03, 2.4], [.05, -.05, .05, .046, 2.6], [.40, -.062, .058, .052, 2.8], [.47, -.045, .04, .038, 2.6]], M.negro); s.rotation.z = Math.PI - .24; s.position.set(.33, .32, .165); add(s); const e = cuerpo([[0, -.04, .04, .006, 5], [.03, -.045, .045, .008, 5], [.24, -.04, .04, .008, 5], [.27, -.02, .02, .005, 5]], M.alu); e.rotation.z = Math.PI - .24; e.position.set(.26, .345, .216); add(e); const p = V(.33 - .47 * Math.cos(.24), .32 + .47 * Math.sin(.24), .165); add(palo(p, p.clone().add(V(-.03, .008)), .017, M.acero));
  } else if (dt2) { // cámara de expansión
    const K = [C(.13).add(V(.075, 0, 0)), V(mx + .21, .50, .03), V(mx + .24, .36, .07), V(mx + .12, .285, .115), V(mx - .02, .33, .135), V(.56, .47, .13), V(.42, .60, .13), V(.27, .70, .125)], cu = new T.CatmullRomCurve3(K, false, 'centripetal'), ra = [.02, .022, .027, .038, .05, .052, .05, .036, .022, .016, .016]; add(manga(cu, ra, dt1 ? M.negro : M.oscuro));
    const s = cuerpo([[0, -.03, .03, .03, 2], [.02, -.042, .042, .042, 2], [.30, -.042, .042, .042, 2], [.33, -.022, .022, .022, 2]], M.alu); s.rotation.z = Math.PI - .36; s.position.set(.28, .695, .125); add(s); const p = V(.28 - .33 * Math.cos(.36), .695 + .33 * Math.sin(.36), .125); add(palo(p, p.clone().add(V(-.045, -.01)), .012, M.oscuro));
  } else {
    const K = [C(.10).add(V(.075, 0, 0)), V(mx + .19, .52, .05), V(mx + .17, .44, .115), V(mx + .04, .50, .15), V(.60, .585, .155), V(.40, .66, .15), V(.20, .715, .15)], cu = new T.CatmullRomCurve3(K, false, 'centripetal'); add(manga(cu, [.02, .021, .024, .034, .045, .047, .044, .034, .024, .02, .02], M.negro));
    const s = cuerpo([[0, -.026, .026, .026, 2], [.025, -.036, .036, .036, 2], [.32, -.036, .036, .036, 2], [.345, -.018, .018, .018, 2]], M.negro); s.rotation.z = Math.PI - .22; s.position.set(.22, .71, .15); add(s); add(palo(V(-.115, .785, .15), V(-.165, .785, .15), .010, M.oscuro));
    const e = cuerpo([[0, -.03, .03, .005, 6], [.02, -.034, .034, .007, 6], [.21, -.034, .034, .007, 6], [.23, -.03, .03, .005, 6]], M.cromo); e.rotation.z = Math.PI - .30; e.position.set(.60, .59, .206); add(e); for (let i = 0; i < 5; i++) { const o = caja(.56 - i * .042, .605 + i * .0125, .214, .022, .012, .004, M.oscuro, -.30); add(o); }
  }

  // carrocería
  const sa = m.asiento;
  if (dual) { // formas medidas sobre la foto de perfil, en metros
    const tq = tinte('#202327', .42), fl = (x, y) => .124 + .11 * Math.max(0, x - .70) - .12 * Math.max(0, .12 - x) + .05 * Math.max(0, .72 - y) - .25 * Math.max(0, y - .84) ** 1.2;
    add(cuerpo([[.66, .735, .80, .070, 2.8], [.74, .735, .865, .108, 2.8], [.84, .75, .915, .134, 2.7], [.94, .76, .935, .138, 2.7], [1.03, .78, .915, .110, 2.6], [1.09, .82, .875, .06, 2.4]], tq));
    add(lamina([[.005, .915], [.12, .890], [.25, .838], [.45, .787], [.62, .742], [.685, .742], [.73, .778], [.81, .846], [.90, .888], [1.02, .878], [1.05, .84], [1.05, .77], [.96, .742], [.755, .652], [.70, .680], [.60, .703], [.43, .724], [.385, .700], [.50, .538], [.34, .610], [.20, .690], [.10, .795]], fl, P, { curva: false }));
    add(lamina([[.985, .800], [1.0, .872], [1.09, .874], [1.19, .838], [1.262, .795], [1.278, .745], [1.262, .722], [1.10, .738], [1.035, .762]], (x, y) => .182 - 1.6 * (x - 1.08) ** 2 - .5 * Math.abs(y - .805) ** 1.5, P, { curva: false }));
    add(lamina([[.962, .688], [1.05, .731], [1.252, .719], [1.135, .640], [1.098, .592], [1.092, .505], [1.040, .535], [.992, .615]], (x, y) => .178 - 1.2 * (x - 1.06) ** 2 - .10 * Math.max(0, .68 - y), P, { curva: false }));
    add(lamina([[.99, .775], [1.05, .760], [1.25, .735], [1.20, .705], [1.05, .715], [.95, .69], [.90, .72]], x => .160 - 1.2 * (x - 1.06) ** 2, gris, { curva: false }));
    add(lamina([[.425, .717], [.53, .715], [.735, .650], [.68, .600], [.515, .545], [.40, .695]], () => .112, gris, { curva: false })); add(lamina([[.47, .685], [.54, .69], [.66, .648], [.53, .60]], () => .118, tinte('#33373b', .6), { curva: false, gr: .004 }));
    add(cuerpo([[-.08, .895, .918, .060, 3], [.05, .875, .925, .088, 3.2], [.17, .835, .928, .112, 3.4], [.30, .800, .905, .122, 3.4], [.42, .775, .862, .126, 3.4], [.54, .745, .822, .122, 3.2], [.66, .735, .818, .102, 3], [.76, .78, .862, .078, 2.6]], tinte('#3b3f42', .88)));
    add(cuerpo([[-.36, .60, .612, .050, 5], [-.28, .715, .735, .062, 5], [-.17, .815, .845, .070, 5], [-.05, .855, .895, .078, 5], [.06, .84, .885, .078, 5]], M.plastico)); add(cuerpo([[-.185, .862, .895, .045, 4], [-.14, .865, .902, .060, 4], [-.10, .87, .90, .055, 4]], M.rojo));
    for (const s of [1, -1]) { add(tubo([V(.20, .855, s * .135), V(.10, .925, s * .150), V(0, .958, s * .130), V(-.16, .972, s * .120), V(-.30, .985, s * .10)], .010, M.negro), disco(.235, .835, s * .135, .014, .02, M.negro, 12)); } for (const x of [0, -.10, -.20, -.28]) add(caja(x, .966 - x * .07, 0, .022, .008, .24, M.negro));
    if (col.caja) { const G = new T.Group(), ne = tinte('#17191c', .5), lid = tinte('#1d2023', .4); G.add(cuerpo([[-.205, 0, .235, .185, 9], [-.20, 0, .24, .20, 9], [.20, .0, .24, .20, 9], [.205, 0, .235, .185, 9]], ne, 1, 32), caja(0, .262, 0, .435, .05, .425, lid), caja(0, .300, 0, .40, .030, .39, ne)); for (const s of [1, -1]) { for (const x of [-.190, .190]) G.add(caja(x * 1.04, .12, s * .203, .020, .24, .010, M.alu), caja(x * 1.09, .12, s * .190, .010, .24, .022, M.alu)); G.add(caja(0, .320, s * .17, .38, .016, .016, M.alu), caja(0, .240, s * .214, .435, .010, .006, M.alu), caja(0, .006, s * .203, .41, .016, .012, M.alu)); const d = malla(new T.PlaneGeometry(.335, .205), arenal()); d.position.set(0, .125, s * .2065); if (s < 0) d.rotation.y = Math.PI; G.add(d); } G.add(caja(-.218, .225, 0, .016, .05, .07, M.alu)); G.position.set(-.150, .985, 0); G.rotation.z = -.07; add(G); }
  } else if (nak) {
    const g = cb ? .014 : 0; add(cuerpo([[.44, .745, .81, .07, 2.8], [.52, .735, .885, .105, 2.8], [.64, .735, .965, .145 + g, 2.6], [.80, .75, .995, .165 + g, cb ? 2.4 : 2.8], [.94, .77, .965, .145 + g, 2.6], [1.03, .79, .90, .08, 2.3]], P));
    add(lamina(nk ? [[.72, .80], [.90, .90], [1.10, .93], [1.17, .88], [1.13, .76], [1.03, .66], [.96, .68], [.92, .76]] : kt ? [[.66, .79], [.84, .88], [1.02, .92], [1.20, .84], [1.12, .74], [1.02, .62], [.95, .64], [.90, .74]] : [[.84, .80], [.94, .87], [1.08, .86], [1.12, .78], [1.07, .66], [1.0, .64], [.94, .70]], (x, y) => .165 + .06 * Math.max(0, x - .88) - .30 * Math.max(0, y - .86) ** 1.3, P, { curva: cb }));
    add(lamina([[.44, .74], [.44, .80], [.22, .825], [-.04, .90], [-.22, .955], [-.235, .93], [-.06, .84], [.12, .755], [.30, .72]], (x, y) => .112 - .20 * Math.max(0, .02 - x) + .02 * Math.max(0, .8 - y), P, { curva: cb }));
    add(cuerpo([[-.235, .915, .955, .03, 4], [-.12, .87, .945, .065, 4], [.02, .82, .905, .095, 4], [.14, .79, .85, .105, 4]], P));
    add(cuerpo([[-.19, .945, .965, .04, 3], [-.08, .915, .965, .080, 3.4], [.06, .87, .935, .095, 3.5], [.13, .82, .86, .11, 3.5], [.28, sa - .05, sa + .012, .125, 3.5], [.42, sa - .05, sa + .02, .10, 3.2], [.50, sa - .03, sa + .035, .075, 3]], M.asiento));
    add(cuerpo([[-.40, .60, .615, .045, 5], [-.30, .70, .72, .05, 5], [-.16, .82, .845, .055, 5], [0, .82, .84, .06, 5]], M.plastico)); for (const s of [1, -1]) add(caja(-.225, .928, s * .020, .02, .016, .034, M.rojo));
  } else if (cx) {
    add(cuerpo([[.60, .84, .93, .075, 2.8], [.70, .82, .985, .105, 2.8], [.84, .82, 1.0, .115, 2.7], [.96, .85, .97, .07, 2.4]], M.negro));
    add(lamina([[.62, .87], [.76, .955], [.94, .965], [1.13, .90], [1.22, .80], [1.12, .67], [1.02, .585], [.95, .60], [.90, .71], [.78, .785], [.64, .80]], (x, y) => .125 + .13 * Math.max(0, x - .80) - .22 * Math.max(0, y - .88) ** 1.25, P));
    add(lamina([[.60, .86], [.42, .855], [.16, .905], [-.08, .96], [-.24, .995], [-.25, .955], [-.08, .87], [.10, .76], [.24, .67], [.44, .655], [.54, .73]], (x, y) => .118 - .09 * Math.max(0, .15 - x) + .03 * Math.max(0, .8 - y), P));
    add(cuerpo([[-.21, .945, .975, .05, 3], [-.05, .92, .965, .075, 3.2], [.15, sa - .035, sa + .035, .088, 3.4], [.40, sa - .045, sa + .01, .092, 3.4], [.60, sa - .02, sa + .045, .078, 3], [.80, sa + .05, sa + .095, .055, 2.6]], M.asiento));
    add(cuerpo([[-.50, .955, .968, .04, 5], [-.38, .975, .992, .07, 5], [-.15, .945, .965, .085, 5], [.05, .88, .905, .08, 5]], P));
  } else if (pul) {
    add(cuerpo([[.47, .72, .80, .075, 2.8], [.54, .715, .885, .115, 2.8], [.66, .72, .955, .15, 2.5], [.80, .735, .965, .155, 2.5], [.92, .76, .93, .125, 2.4], [1.0, .79, .88, .065, 2.2]], P));
    add(lamina([[.62, .735], [.78, .80], [.94, .85], [1.05, .83], [1.10, .765], [1.07, .70], [1.00, .625], [.955, .63], [.92, .70], [.78, .705]], (x, y) => .152 + .055 * Math.max(0, x - .85) - .3 * Math.max(0, y - .80) ** 1.3, P));
    add(lamina([[.52, .70], [.38, .715], [.24, .705], [.27, .60], [.36, .545], [.48, .56]], (x, y) => .115 + .012 * Math.cos((x - .38) * 9), P));
    add(lamina([[.44, .72], [.44, .775], [.20, .80], [-.10, .875], [-.36, .95], [-.38, .925], [-.14, .81], [.10, .72], [.25, .70]], (x, y) => .118 - .15 * Math.max(0, -x + .02) + .02 * Math.max(0, .8 - y), P));
    add(lamina([[.62, .36], [.98, .40], [1.03, .355], [.96, .27], [.66, .235], [.56, .275]], (x, y) => .112 - .22 * Math.max(0, x - .84), P));
    add(cuerpo([[-.26, .93, .965, .055, 3], [-.12, .88, .945, .095, 3.2], [.06, .82, .895, .118, 3.4], [.12, .78, .835, .125, 3.5], [.30, sa - .05, sa + .015, .13, 3.5], [.46, sa - .05, sa + .02, .10, 3.2], [.54, sa - .03, sa + .035, .08, 3]], M.asiento));
    add(cuerpo([[-.40, .915, .935, .035, 4], [-.32, .885, .945, .062, 4], [-.18, .86, .91, .085, 4]], P)); for (const s of [1, -1]) { add(tubo([V(.02, .86, s * .13), V(-.10, .945, s * .145), V(-.26, .985, s * .12), V(-.30, .955, s * .06)], .010, M.alu)); add(caja(-.385, .925, s * .026, .02, .034, .016, M.rojo)); add(resorte(V(.13, .705, s * .135), V(.035, .385, s * .135), .029, 9, M.acero), palo(V(.13, .73, s * .135), V(.10, .62, s * .135), .021, M.oro), palo(V(.12, .70, s * .135), V(.02, .33, s * .135), .011, M.acero)); }
    add(cuerpo([[-.44, .52, .53, .055, 5], [-.36, .66, .675, .07, 5], [-.24, .80, .815, .08, 5], [-.10, .83, .845, .085, 5]], M.plastico));
  } else if (dt2) {
    add(cuerpo([[.56, .82, .90, .08, 2.8], [.66, .79, .985, .118, 2.9], [.79, .78, 1.045, .138, 2.8], [.91, .80, 1.035, .115, 2.6], [.985, .85, .97, .06, 2.4]], P));
    add(lamina([[.70, .86], [.80, .955], [.96, .94], [1.13, .865], [1.17, .81], [1.09, .68], [1.00, .595], [.94, .60], [.90, .70], [.80, .78], [.71, .80]], (x, y) => .138 + .11 * Math.max(0, x - .82) - .22 * Math.max(0, y - .86) ** 1.25, P));
    add(lamina([[.60, .86], [.45, .845], [.20, .875], [-.05, .925], [-.30, .99], [-.33, .96], [-.08, .87], [.12, .77], [.26, .665], [.44, .655], [.54, .73]], (x, y) => .112 - .08 * Math.max(0, .15 - x) + .03 * Math.max(0, .8 - y), P));
    const sm = M.asiento.clone(); sm.color.set(iCol === 0 ? '#1f4aa8' : iCol === 1 ? '#23232a' : '#2a2d33');
    add(cuerpo([[-.20, .935, .965, .06, 3], [-.05, .90, .945, .088, 3.2], [.15, sa - .035, sa + .035, .105, 3.4], [.40, sa - .045, sa, .112, 3.4], [.56, sa - .03, sa + .035, .092, 3], [.72, sa + .05, sa + .165, .078, 2.6]], sm));
    add(cuerpo([[-.47, .905, .918, .05, 5], [-.38, .955, .972, .075, 5], [-.15, .925, .945, .088, 5], [.05, .86, .885, .08, 5]], P)); add(caja(-.355, .925, 0, .05, .05, .10, M.rojo, .2));
  } else {
    add(cuerpo([[.46, .80, .86, .07, 2.6], [.55, .795, .925, .108, 2.6], [.70, .80, .985, .135, 2.5], [.84, .815, .995, .13, 2.5], [.96, .84, .965, .095, 2.4], [1.03, .86, .92, .05, 2.2]], P));
    add(lamina([[.47, .765], [.27, .775], [.215, .72], [.24, .60], [.34, .565], [.46, .60], [.495, .70]], (x, y) => .112 + .012 * Math.cos((x - .35) * 9) * Math.cos((y - .68) * 9), P));
    add(cuerpo([[-.27, .86, .905, .075, 3.4], [-.18, .84, .92, .105, 3.6], [0, .825, .905, .118, 3.8], [.22, sa - .045, sa + .035, .12, 3.8], [.44, sa - .05, sa + .02, .112, 3.6], [.57, sa - .02, sa + .055, .085, 3]], M.asiento)); for (const s of [1, -1]) add(tubo([V(-.24, .862, s * .092), V(0, .832, s * .121), V(.3, .797, s * .122), V(.5, .795, s * .10)], .004, M.cromo));
    add(cuerpo([[-.44, .725, .738, .06, 5], [-.36, .80, .815, .075, 5], [-.20, .835, .85, .085, 5], [.05, .80, .82, .08, 5]], P)); add(caja(-.335, .86, 0, .05, .055, .11, M.rojo)); add(caja(-.30, .845, 0, .09, .02, .07, M.negro));
  }
  if (dual) { const t = palo(V(.925, .925), V(.918, .946), .046, M.alu, .043, 30); add(t, palo(V(.918, .946), V(.9165, .950), .030, M.acero, .028, 24)); } else add(disco(dt1 ? .72 : pu ? .74 : .80, nak ? .985 : cx ? .995 : pu ? .965 : dt2 ? 1.036 : .985, 0, .032, .02, M.negro, 24)); if (!dual) F.children.at(-1).rotation.x = 0;
  const cola = nak ? [-.30, .74] : pu ? [-.33, .80] : dual ? [-.255, .79] : dt2 ? [-.36, .905] : [-.33, .82]; if (!cx) for (const s of [1, -1]) { add(palo(V(cola[0], cola[1], s * .05), V(cola[0], cola[1], s * .13), .007, M.goma)); add(dt1 ? disco(cola[0], cola[1], s * .155, .034, .0, M.ambar) : esfera(cola[0] - .005, cola[1], s * .155, .02, .018, .034, M.ambar)); if (dt1) { F.children.pop(); const o = palo(V(cola[0] - .02, cola[1], s * .16), V(cola[0] + .03, cola[1], s * .16), .036, M.ambar, .028, 20); add(o); } }
  const pl = placa(); pl.position.set(cola[0] - .06, cola[1] - .10, 0); pl.rotation.y = -Math.PI / 2; pl.rotation.x = 0; if (!cx) add(pl);
  // amortiguador
  if (!pul) add(palo(V(.44, .73), V(.40, .43), .017, M.acero), palo(V(.44, .73), V(.425, .62), .024, M.oscuro), resorte(V(.437, .71), V(.408, .48), .033, 8, dual ? M.negro : dt2 ? M.rojo : M.oro));
  raiz.add(fusiona(F));

  // ---------- dirección ----------
  const dir = new T.Group(); dir.position.copy(cab); dir.rotation.z = av; const gira = new T.Group(); dir.add(gira); const des = new T.Group(); des.rotation.z = -av; des.position.set(...cab.clone().negate().applyAxisAngle(V(0, 0, 1), -av).toArray()); gira.add(des); raiz.add(dir);
  const D = new T.Group(), B = new T.Group(), ax = V(L, Rd), zf = pu ? .088 : .098, off = V(.035 * cs, .035 * sn), Q = (y, z = 0) => enEje(y + (pu ? (y > .7 ? bj : -.05) : 0)).add(off).setZ(z);
  for (const s of [1, -1]) { if (nak || cx) { D.add(palo(Q(nak ? .52 : .60, s * zf), Q(1.0, s * zf), .027, mHor, .029)); B.add(palo(ax.clone().setZ(s * zf), Q(.66, s * zf), .0215, M.cromo), palo(ax.clone().setZ(s * zf).add(V(0, -.02)), Q(nak ? .42 : .44, s * zf), .026, M.negro, .024)); if (cx) B.add(palo(ax.clone().setZ(s * (zf + .018)).add(V(.03, .02)), Q(.62, s * (zf + .018)).add(V(.03, 0)), .024, tinte('#f0f0ee', .5), .020)); } else { D.add(palo(Q(.60, s * zf), Q(1.0, s * zf), dual ? .0205 : .0195, dt1 || dual ? M.cromo : M.acero)); D.add(palo(Q(dual ? .86 : .80, s * zf), Q(.99, s * zf), dual ? .026 : .0225, dual ? M.negro : M.acero)); B.add(palo(ax.clone().setZ(s * zf).add(V(.0, -.015)), Q(dual ? .52 : .655, s * zf), .027, dt1 ? M.alu : dual ? M.oscuro : M.alu, .026)); } B.add(disco(L, Rd, s * zf, .022, .05, M.alu, 18)); if (dual) { const u = Q(.655).sub(ax).setZ(0).normalize(), n = V(u.y, -u.x), G = (d, p) => [ax.x + u.x * d + n.x * p, ax.y + u.y * d + n.y * p], pe = (x, y) => (x - ax.x) * n.x + (y - ax.y) * n.y; B.add(lamina([G(-.050, -.018), G(-.045, .035), G(.03, .050), G(.13, .046), G(.27, .042), G(.285, -.028), G(.14, -.030), G(.03, -.034)], (x, y) => .140 - 9 * (pe(x, y) - .005) ** 2, blan, { lados: [s], gr: .022 })); const r = caja(...G(.13, -.030), s * .134, .026, .062, .014, M.ambar, av); B.add(r); D.add(disco(...Q(1.0).toArray().slice(0, 2), s * zf, .001, .001, M.alu, 6), palo(Q(.985, s * zf), Q(1.004, s * zf), .026, M.alu, .024, 20)); } if (!dual && !pu && !cx) for (let i = 0; i < 9; i++) D.add(palo(Q(.665 + i * .016, s * zf), Q(.679 + i * .016, s * zf), .030, M.goma, .026, 16)); }
  for (const y of [.83, .985]) { const o = cuerpo([[-.045, -.013, .013, .10, 5], [0, -.016, .016, .128, 5], [.05, -.013, .013, .118, 5]], dual || pu ? M.negro : M.alu); o.position.copy(Q(y).addScaledVector(off, -.3)); o.rotation.z = av; D.add(o); }
  B.add(palo(V(L, Rd, -.12), V(L, Rd, .12), .009, M.acero));
  if (!dt1) { const a = ax.clone().add(V(-.085, .085)); B.add(cuerpo([[a.x - .035, a.y - .03, a.y + .045, .022, 3], [a.x + .01, a.y - .045, a.y + .05, .028, 3], [a.x + .04, a.y - .03, a.y + .03, .02, 3]], M.oro)); B.children.at(-1).position.z = -.068; if (nk || cb) { const o = B.children.at(-1).clone(); o.position.z = .068; B.add(o); } D.add(tubo([V(a.x, a.y + .04, -.085), Q(.62, -.14), Q(.85, -.11), Q(1.02, -.02), V(cab.x - .10, 1.10 + bj, .22)], .004, M.goma)); } else { B.add(disco(L, Rd, .045, .078, .02, M.alu)); D.add(tubo([V(L - .05, Rd + .05, .07), Q(.62, .15), Q(.9, .11), V(cab.x - .08, 1.10, .20)], .004, M.goma)); }
  // guardabarro alto, muy por encima de la llanta
  if (pu) { const g = malla(new T.LatheGeometry([[Rd + .016, -.062], [Rd + .030, -.052], [Rd + .040, -.02], [Rd + .040, .02], [Rd + .030, .052], [Rd + .016, .062]].map(p => new T.Vector2(...p)), 30, .15, 2.35), P); g.rotation.x = Math.PI / 2; g.rotation.y = Math.PI * .5; const w = new T.Group(); w.add(g); w.position.copy(ax); w.rotation.z = Math.PI * .5 + .42; g.rotation.set(Math.PI / 2, 0, 0); B.add(w); for (const s of [1, -1]) B.add(palo(V(L - .02, Rd + .26, s * .062), V(L - .09, Rd + .20, s * zf), .008, M.negro)); }
  const gx = dual ? 0 : dt2 ? .02 : -.02, gy = dt1 ? -.015 : 0; if (dual) D.add(cuerpo([[1.13, .745, .758, .050, 5], [1.22, .785, .806, .072, 5], [1.30, .800, .824, .078, 4.5], [1.39, .788, .814, .070, 4], [1.48, .748, .770, .046, 3.5], [1.56, .698, .708, .014, 3]], P), cuerpo([[1.16, .735, .775, .060, 4], [1.28, .765, .800, .066, 4], [1.38, .77, .790, .05, 4]], gris)); else if (!pu) D.add(cuerpo([[L - .42 + gx, .69 + gy, .703 + gy, .05, 5], [L - .30 + gx, .755 + gy, .772 + gy, .068, 5], [L - .12 + gx, .80 + gy, .822 + gy, .072, 4.5], [L + .08 + gx, .806 + gy, .826 + gy, .066, 4], [L + .24 + gx, .775 + gy, .79 + gy, .05, 3.5], [L + (dual ? .34 : .31) + gx, .738 + gy, .748 + gy, .022, 3]], P));
  // faro y máscara
  const hx = cab.x + .10; if (nak) {
    if (cb) { D.add(palo(V(hx - .06, .865), V(hx + .035, .845), .088, M.negro, .100, 36), palo(V(hx + .035, .845), V(hx + .050, .842), .100, M.acero, .092, 36), palo(V(hx + .046, .843), V(hx + .058, .840), .086, M.vidrio, .080, 36)); for (const s of [1, -1]) D.add(caja(hx + .058, .840 + s * .032, 0, .008, .012, .105, M.faro, -.2)); }
    else if (nk) { D.add(cuerpo([[hx - .10, .84, .98, .085, 3.4], [hx - .02, .78, .985, .118, 3.4], [hx + .06, .765, .92, .100, 3.2], [hx + .12, .785, .86, .055, 3]], P, 6, 32)); D.add(cuerpo([[hx + .045, .775, .875, .092, 3.4], [hx + .105, .785, .855, .062, 3], [hx + .130, .80, .84, .035, 3]], M.vidrio)); for (const s of [1, -1]) { const o = caja(hx + .098, .868, s * .050, .020, .010, .062, M.faro); o.rotation.x = s * -.45; o.rotation.y = s * .5; D.add(o); D.add(esfera(hx + .122, .818, s * .018, .012, .013, .014, M.faro)); } }
    else { for (const s of [1, -1]) { const o = cuerpo([[hx - .09, .84, .95, .02, 3], [hx, .76, .97, .042, 3.4], [hx + .07, .775, .92, .034, 3.2], [hx + .11, .80, .87, .015, 3]], P, 5, 20); o.position.z = s * .062; D.add(o); D.add(caja(hx + .098, .855, s * .040, .016, .085, .010, M.faro, .35)); D.add(esfera(hx + .085, .815, s * .015, .018, .022, .013, M.faro)); } D.add(cuerpo([[hx - .06, .79, .93, .055, 4], [hx + .075, .785, .90, .040, 4]], M.vidrio)); }
    D.add(cuerpo([[hx - .11, .985, 1.055, .075, 4], [hx - .085, .99, 1.065, .08, 4]], M.negro)); 
  } else if (cx) { const o = lamina([[-.11, .10], [.11, .10], [.095, -.02], [.05, -.12], [-.05, -.12], [-.095, -.02]], x => .02 - 1.5 * x * x, tinte(col.b === '#f3f3f1' || col.b === '#f2f3f4' || iB(col) ? '#f3f3f1' : '#1f58e0', .4), { lados: [1] }); o.rotation.y = Math.PI / 2; o.position.set(hx - .03, .98, 0); const g = new T.Group(); g.add(o); D.add(g); const t = dorsal(); t.position.set(hx - .004, .975, 0); t.rotation.y = Math.PI / 2; D.add(t);
  } else if (pu) { // careta de lobo con visera ahumada
    D.add(cuerpo([[hx - .10, .82, .98, .10, 3.4], [hx - .02, .745, 1.01, .128, 3.6], [hx + .06, .735, .965, .118, 3.6], [hx + .12, .755, .905, .085, 3.4], [hx + .155, .785, .86, .045, 3]], P, 6, 32)); D.add(cuerpo([[hx + .05, .775, .905, .098, 3.6], [hx + .122, .785, .885, .074, 3.4], [hx + .160, .80, .855, .046, 3]], M.vidrio, 5, 24)); D.add(cuerpo([[hx - .10, .97, 1.075, .085, 3], [hx - .04, .985, 1.07, .092, 3], [hx + .02, .985, 1.02, .085, 3]], M.vidrio)); D.add(esfera(hx + .135, .835, 0, .02, .030, .036, M.faro)); for (const s of [1, -1]) { const o = caja(hx + .118, .892, s * .052, .022, .012, .046, M.faro); o.rotation.x = s * -.5; D.add(o); }
  } else if (dual) {
    D.add(cuerpo([[1.085, .895, .965, .070, 5], [1.13, .865, .975, .098, 5], [1.19, .832, .968, .108, 5], [1.245, .812, .945, .096, 4.5], [1.275, .815, .915, .070, 4]], blan, 6, 36)); D.add(cuerpo([[1.225, .825, .945, .090, 4.5], [1.268, .825, .932, .078, 4.5], [1.292, .832, .905, .056, 4], [1.300, .845, .885, .035, 3.4]], M.vidrio, 5, 28));
    D.add(cuerpo([[1.085, .955, 1.010, .068, 3.4], [1.13, .965, 1.062, .084, 3.4], [1.17, .962, 1.040, .086, 3.4], [1.215, .950, .990, .080, 3.4], [1.25, .935, .952, .066, 3.4]], tinte('#0c0d0f', .12, .2)));
    for (const s of [1, -1]) { const o = caja(1.268, .938, s * .046, .020, .009, .070, M.faro); o.rotation.y = s * .42; o.rotation.x = s * -.22; D.add(o, esfera(1.296, .880, s * .020, .010, .014, .015, M.faro), esfera(1.297, .852, s * .016, .008, .009, .011, M.faro)); }
    const ta = new T.Group(); ta.add(caja(0, 0, 0, .085, .024, .165, gris), caja(0, .014, 0, .062, .006, .135, M.vidrio), caja(-.052, .006, .035, .018, .010, .05, M.plastico)); ta.position.set(1.055, 1.040, 0); ta.rotation.z = .55; D.add(ta); // tablero digital
    const pa = new T.Group(); pa.add(caja(0, 0, 0, .016, .092, .150, gris), caja(-.0085, 0, 0, .002, .078, .132, tinte('#07090b', .08, .3))); pa.position.set(1.065, 1.135, -.165); pa.rotation.z = -.45; D.add(pa, palo(V(1.075, 1.105, -.165), V(1.07, 1.065, -.165), .009, M.negro)); // pantalla
  } else {
    D.add(cuerpo([[hx - .045, .85, 1.10, .085, 4], [hx + .015, .815, 1.115, dt2 ? .108 : .112, 4], [hx + .06, .815, dt2 ? 1.07 : 1.05, dt2 ? .10 : .108, 4], [hx + .09, .84, .985, .088, 4]], P)); D.add(cuerpo([[hx + .06, .862, .978, .080, 5], [hx + .100, .864, .976, .078, 5], [hx + .112, .875, .965, .066, 4]], M.cromo)); D.add(caja(hx + .108, .92, 0, .012, .088, .13, M.faro));
    for (const s of [1, -1]) D.add(disco(hx - .035, 1.115, s * .045, .036, .05, M.negro)); D.children.slice(-2).forEach(o => { o.rotation.set(0, 0, Math.PI / 2 - .5); });
  }
  // manubrio
  const mb = V(cab.x - .035, (dt1 ? 1.045 : 1.04) + bj), gp = s => V(cab.x - .115, (dt1 ? 1.115 : 1.105) + bj * 1.35, s * (pu ? .325 : .365)), za = pu ? .04 : 0; D.add(tubo([gp(-1).setZ(-.42 + za), gp(-1).setZ(-.29 + za), V(mb.x - .01, mb.y + .035, -.16), V(mb.x + .01, mb.y, -.08), V(mb.x + .01, mb.y, .08), V(mb.x - .01, mb.y + .035, .16), gp(1).setZ(.29 - za), gp(1).setZ(.42 - za)], .0115, dt1 ? M.cromo : M.negro, 60)); if (!fin && !nak && !dual) D.add(palo(V(mb.x - .012, mb.y + .042, -.14), V(mb.x - .012, mb.y + .042, .14), .016, M.plastico));
  for (const s of [1, -1]) { const g = gp(s); D.add(palo(g.clone().setZ(s * (.30 - za)), g.clone().setZ(s * (.425 - za)), .0165, M.goma)); D.add(caja(g.x + .004, g.y, s * .27, .035, .034, .045, M.plastico)); D.add(tubo([V(g.x + .03, g.y + .005, s * .255), V(g.x + .062, g.y - .008, s * .31), V(g.x + .058, g.y - .016, s * .425)], .0055, M.acero)); if (cx) continue; if (dual) { D.add(caja(g.x - .012, g.y + .010, s * .262, .012, .010, .014, M.rojo), tubo([V(g.x + .02, g.y + .01, s * .245), V(g.x + .035, g.y + .07, s * .255), V(g.x + .030, g.y + .100, s * .30), V(g.x + .030, g.y + .120, s * .34)], .0065, M.negro, 16)); const H = k => new T.Shape([[-.078, -.006], [-.050, .040], [.040, .050], [.086, .016], [.050, -.040], [-.040, -.040]].map(p => new T.Vector2(p[0] * k * s, p[1] * k))), Z = new T.Group(), a = malla(new T.ExtrudeGeometry(H(1), { depth: .012, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 2 }), M.negro), b = malla(new T.ShapeGeometry(H(.90)), M.espejo); b.position.z = .0175; Z.add(a, b); Z.rotation.y = -Math.PI / 2; Z.position.set(g.x + .040, g.y + .145, s * .375); D.add(Z); D.add(palo(V(1.19, .87, s * .09), V(1.19, .87, s * .155), .006, M.goma), esfera(1.19, .87, s * .175, .020, .014, .030, M.ambar)); continue; } D.add(palo(V(g.x + .005, g.y + .01, s * .25), V(g.x + .02, g.y + .17, s * .33), .005, M.negro)); const e = esfera(g.x + .025, g.y + .185, s * .355, .014, dt1 ? .046 : .038, .062, M.negro); D.add(e); D.add(esfera(g.x + .014, g.y + .185, s * .355, .008, dt1 ? .040 : .032, .055, M.espejo)); D.add(palo(V(hx, .90 + bj, s * .10), V(hx, .90 + bj, s * .18), .007, M.goma)); D.add(esfera(hx, .90 + bj, s * .205, .022, .020, .035, M.ambar)); }
  const baja = new T.Group(); baja.add(fusiona(B)); const rd = rueda(Rd, nak ? .112 : .085, dt1 ? 0 : dual ? .1325 : nak ? .152 : pu ? .13 : .135, false, fin, nak ? 2 : pu, mAro, nk || cb); rd.position.copy(ax); baja.add(rd); des.add(fusiona(D), baja);

  // ---------- basculante ----------
  const bas = new T.Group(); bas.position.copy(piv); raiz.add(bas); const S = new T.Group(), a = V(-piv.x, Rt - piv.y); for (const s of [1, -1]) { const br = cuerpo([[a.x - .035, a.y - .024, a.y + .024, .013, 5], [a.x + .05, a.y - .026, a.y + .030, .013, 5], [-.16, -.045, .025, .016, 5], [0, -.032, .032, .016, 4]], fin || dual ? M.negro : M.alu); br.position.z = s * .098; S.add(br); S.add(disco(a.x, a.y, s * .115, .014, .02, M.acero, 6)); }
  S.add(caja(-.13, -.006, 0, .035, .055, .19, dt1 || dual ? M.negro : M.alu)); S.add(palo(V(a.x, a.y, -.13), V(a.x, a.y, .13), .008, M.acero)); if (!dt1) S.add(cuerpo([[a.x + .07, a.y - .03, a.y + .045, .02, 3], [a.x + .13, a.y - .035, a.y + .05, .024, 3]], M.oscuro)), S.children.at(-1).position.z = .066;
  { const c = V(mx - .13 - piv.x, .385 - piv.y), r1 = .034, r2 = .108, E = []; for (let i = 0; i <= 8; i++) E.push(V(a.x + Math.cos(Math.PI / 2 + i / 8 * Math.PI) * r2, a.y + Math.sin(Math.PI / 2 + i / 8 * Math.PI) * r2, -.075)); for (let i = 0; i <= 5; i++) E.push(V(c.x + Math.cos(-Math.PI / 2 + i / 5 * Math.PI) * r1, c.y + Math.sin(-Math.PI / 2 + i / 5 * Math.PI) * r1, -.075)); E.push(E[0].clone()); for (let i = 0; i < E.length - 1; i++) { const n = Math.max(1, Math.round(E[i].distanceTo(E[i + 1]) / .0159)); for (let k = 0; k < n; k++) { const q = E[i].clone().lerp(E[i + 1], (k + .5) / n), o = caja(q.x, q.y, -.075, .0135, .011, k % 2 ? .009 : .015, M.cadena); o.rotation.z = Math.atan2(E[i + 1].y - E[i].y, E[i + 1].x - E[i].x); S.add(o); } } S.add(disco(c.x, c.y, -.075, .03, .008, M.acero, 14)); }
  bas.add(fusiona(S)); const rt = rueda(Rt, nak ? .135 : .115, dt1 ? 0 : .115, true, fin, nak ? 2 : pu, mAro); rt.position.copy(a); bas.add(rt);

  M.casco.color.set(dual && !iCol ? '#1b1e21' : '#eceeec'); M.casco2.color.set(dual && !iCol ? '#2c7a58' : '#c8371e');
  raiz.userData = { m, gira, baja, eje, bas, rd, rt, puno: s => gp(s), cab, av, pies: s => V(pu ? .50 : .565, .385, s * .165), cadera: V(pu ? .37 : dual ? .44 : .36, sa + (dual ? .075 : .10)), adel: pu ? .16 : 0, des };
  return raiz;
}
// ---------- Kawasaki Ninja H2: proporciones medidas sobre una foto de perfil ----------
function construyeH2(m, iCol) {
  const M = materiales(), col = m.colores[iCol], P = pintura(m, col); P.userData.perfil = 1; P.metalness = .72; P.roughness = .26;
  const raiz = new T.Group(), { L, Rd, Rt } = m, av = .43, sn = Math.sin(av), cs = Math.cos(av), eje = V(-sn, cs), enEje = (y, f = .030) => V(L - f * cs - (y - Rd - f * sn) * Math.tan(av), y), cab = enEje(.84);
  const neg = tinte('#17191b', .5), gris = tinte('#2b2e31', .55), bri = tinte(col.b, .16, .4), ver = tinte(col.c, .35), plata = tinte('#c3c7ca', .26, .9), F = new T.Group(), add = (...o) => F.add(...o), ab = s => p => V(p[0], p[1], s * p[2]);
  // tanque, tapa y franja que baja hasta el asiento
  add(cuerpo([[.53, .755, .805, .070, 2.6], [.60, .755, .890, .112, 2.5], [.70, .765, .962, .145, 2.5], [.80, .785, .996, .158, 2.5], [.90, .800, .990, .152, 2.5], [1.00, .820, .950, .128, 2.4], [1.10, .840, .895, .080, 2.4]], P, 6, 32));
  add(palo(V(.855, .992), V(.853, 1.004), .046, neg, .044, 30), palo(V(.853, 1.004), V(.852, 1.010), .020, ver, .018, 20));
  add(lamina([[.525, .715], [.57, .747], [.70, .795], [.86, .860], [.985, .905], [.965, .865], [.84, .808], [.72, .742], [.575, .682]], (x, y) => .150 - .25 * Math.max(0, x - .80), P, { curva: false }));
  // asiento y cola
  add(cuerpo([[.20, .800, .860, .085, 3], [.30, .782, .838, .112, 3.2], [.42, .762, .815, .126, 3.2], [.52, .752, .808, .112, 3], [.58, .745, .795, .090, 2.8]], M.asiento), cuerpo([[.10, .870, .950, .060, 3], [.17, .840, .952, .080, 3], [.22, .815, .920, .090, 3], [.29, .795, .842, .085, 3]], M.asiento));
  add(cuerpo([[-.125, .986, .998, .035, 4], [-.05, .945, 1.000, .075, 4], [.04, .890, .998, .100, 4], [.12, .860, .990, .104, 4], [.165, .860, .950, .090, 4]], P));
  add(lamina([[-.11, .992], [.00, .972], [.14, .945], [.205, .850], [.29, .795], [.370, .690], [.24, .698], [.12, .795], [.02, .895], [-.02, .935]], (x, y) => .122 - .32 * Math.max(0, .10 - x) - .15 * Math.max(0, x - .25), P, { curva: false }));
  add(cuerpo([[.0, .850, .890, .050, 4], [.14, .740, .850, .080, 4], [.30, .690, .790, .095, 4], [.42, .660, .760, .095, 4]], neg));
  for (const s of [1, -1]) { add(lamina([[-.095, .978], [-.02, .945], [-.005, .900], [-.045, .925]], x => .100 + .28 * x, M.rojo, { lados: [s], curva: false })); add(palo(V(-.06, .87, s * .03), V(-.07, .87, s * .12), .006, M.goma), esfera(-.07, .87, s * .135, .018, .012, .028, M.ambar)); }
  add(cuerpo([[-.20, .70, .712, .045, 5], [-.12, .80, .815, .05, 5], [.0, .875, .89, .05, 5]], neg)); const pl = placa(); pl.position.set(-.215, .69, 0); pl.rotation.y = -Math.PI / 2; add(pl);
  // tapas bajo el asiento
  add(lamina([[.30, .785], [.56, .742], [.535, .700], [.565, .655], [.53, .545], [.42, .575], [.345, .690]], () => .118, neg, { curva: false }));
  // chasis de tubos verdes
  for (const s of [1, -1]) {
    const p = Object.fromEntries(Object.entries({ A: [.585, .655, .142], H: [.69, .698, .146], B: [.915, .795, .142], C: [.872, .655, .150], D: [1.05, .725, .125], K: [1.05, .610, .130], E: [.585, .525, .142], F: [.585, .400, .140], G: [.552, .325, .130], X: [1.12, .860, .045], Y: [1.16, .760, .045] }).map(([k, v]) => [k, ab(s)(v)]));
    for (const [a, b, r] of ['AH', 'HB', 'HC', 'BC', 'CD', 'CK', 'BX', 'DY', 'AE', 'EF', 'FG', 'KY'].map(k => [p[k[0]], p[k[1]], /A|E|F/.test(k) ? .016 : .0125])) add(palo(a, b, r, ver), esfera(a.x, a.y, a.z, r, r, r, ver), esfera(b.x, b.y, b.z, r, r, r, ver)); for (const k of 'ACEFG') add(disco(p[k].x, p[k].y, p[k].z + s * .008, .019, .022, ver, 20), disco(p[k].x, p[k].y, p[k].z + s * .019, .010, .006, neg, 12));
    // estriberas
    add(lamina([[.40, .435], [.50, .44], [.56, .36], [.52, .29], [.46, .33]], () => .150, M.alu, { lados: [s], curva: false }), palo(V(.43, .385, s * .15), V(.43, .385, s * .235), .010, M.acero), tubo([V(.50, .33, s * .165), V(.56, .31, s * .18), V(.62, .325, s * .18)], .006, M.alu), palo(V(.62, .325, s * .17), V(.62, .325, s * .21), .007, M.goma));
  }
  add(palo(V(cab.x - eje.x * .07, cab.y - eje.y * .07), V(cab.x + eje.x * .06, cab.y + eje.y * .06), .034, neg));
  // motor de cuatro cilindros con el supercargador detrás
  add(cuerpo([[.60, .33, .52, .145, 5], [.66, .25, .555, .165, 5], [.78, .235, .550, .170, 5], [.90, .26, .520, .165, 5], [.97, .32, .46, .140, 4]], gris, 4, 32), cuerpo([[.66, .215, .29, .085, 5], [.76, .200, .29, .095, 5], [.86, .215, .29, .085, 5]], M.alu, 3));
  add(disco(.725, .440, .176, .112, .035, neg, 48), disco(.725, .440, .196, .094, .010, gris, 48), disco(.855, .395, .172, .066, .030, neg, 36), disco(.855, .395, .189, .040, .008, gris, 30), disco(.80, .40, -.176, .100, .035, neg, 44), disco(.80, .40, -.196, .080, .010, gris, 40), disco(.655, .38, -.172, .060, .025, neg, 30));
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; add(disco(.725 + Math.cos(a) * .104, .440 + Math.sin(a) * .104, .195, .0055, .006, M.acero, 8), disco(.80 + Math.cos(a) * .092, .40 + Math.sin(a) * .092, -.195, .0055, .006, M.acero, 8)); }
  { const o = cuerpo([[-.085, 0, .20, .185, 7], [0, 0, .215, .190, 7], [.085, 0, .19, .185, 7]], M.motorN), t = cuerpo([[-.085, 0, .045, .165, 6], [0, 0, .055, .172, 6], [.085, 0, .045, .165, 6]], neg); o.position.set(.885, .46, 0); t.position.set(.96, .655, 0); o.rotation.z = t.rotation.z = -.38; add(o, t); for (let i = 0; i < 4; i++) { const b = caja(.905 + i * .014, .50 + i * .034, 0, .175, .006, .385, M.motor); b.rotation.z = -.38; add(b); } }
  add(cuerpo([[.615, .56, .655, .10, 4], [.67, .545, .668, .135, 4], [.74, .55, .655, .135, 4], [.79, .56, .62, .10, 4]], M.alu), disco(.672, .612, .140, .050, .030, M.alu, 36), disco(.672, .612, .157, .034, .006, tinte('#c22a1e', .4, .3), 30), disco(.672, .612, .161, .026, .006, neg, 24), disco(.672, .612, -.140, .050, .03, M.alu, 30)); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; add(caja(.672 + Math.cos(a) * .013, .612 + Math.sin(a) * .013, .165, .020, .005, .003, M.acero, a)); }
  add(cuerpo([[.66, .66, .745, .11, 5], [.78, .67, .785, .13, 5], [.88, .70, .785, .11, 5]], M.alu)); // cámara de aire
  for (const s of [1, -1]) add(tubo([V(1.16, .635, s * .135), V(1.02, .628, s * .178), V(.90, .612, s * .182), V(.80, .590, s * .165), V(.72, .600, s * .13)], .022, neg, 30));
  // escape: cuatro tubos, colector y mufla corta cónica
  for (let i = 0; i < 4; i++) { const z = (i - 1.5) * .085; add(tubo([V(.985, .575, z), V(1.045, .545, z), V(1.055, .40, z), V(1.045, .255, z * .95 + .005), V(.985, .172, z * .8 + .015), V(.86, .155, z * .55 + .03), V(.72, .165, z * .2 + .06)], .0195, M.acero, 44)); }
  add(tubo([V(.74, .165, .055), V(.64, .165, .085), V(.55, .185, .130), V(.485, .215, .165)], .036, M.acero, 30), palo(V(.49, .212, .163), V(.215, .385, .190), .038, plata, .068, 36), palo(V(.215, .385, .190), V(.200, .394, .191), .070, M.acero, .066, 36), palo(V(.202, .3930, .191), V(.194, .398, .1915), .060, tinte('#0b0c0d', .9), .060, 30)); for (const k of [.22, .80]) { const a = V(.49, .212, .163).lerp(V(.215, .385, .190), k), b = a.clone().add(V(-.010, .0063, .001)); add(palo(a, b, .0395 + .030 * k, M.acero, .0400 + .030 * k, 30)); }
  // radiador y carenado
  add(cuerpo([[1.085, .33, .63, .165, 8], [1.115, .33, .63, .165, 8]], M.radiador, 2)); for (let i = 0; i < 14; i++) add(caja(1.120, .345 + i * .020, 0, .006, .003, .31, M.oscuro));
  const an = x => .212 - .30 * Math.max(0, x - 1.14) ** 1.15 - .9 * Math.max(0, x - 1.42) ** 1.5, lad = (x, y) => an(x) - .9 * Math.max(0, y - .76) ** 1.35 - .10 * Math.max(0, .58 - y);
  add(lamina([[1.015, .700], [1.10, .775], [1.17, .785], [1.28, .832], [1.40, .850], [1.52, .795], [1.585, .745], [1.50, .718], [1.455, .672], [1.38, .585], [1.325, .520], [1.20, .530], [1.115, .600], [1.13, .645]], lad, P, { curva: false }));
  add(lamina([[1.10, .565], [1.20, .535], [1.325, .525], [1.275, .495], [1.235, .420], [1.135, .285], [1.10, .310], [1.11, .500]], (x, y) => lad(x, y) - .012, P, { curva: false })); add(lamina([[1.12, .60], [1.24, .585], [1.36, .575], [1.315, .515], [1.19, .520], [1.11, .545]], (x, y) => lad(x, y) - .022, neg, { curva: false }));
  add(lamina([[.84, .548], [.98, .585], [1.015, .575], [.985, .505], [.95, .445], [.90, .500]], () => .190, gris, { curva: false }), lamina([[.83, .550], [.99, .590], [1.02, .580], [1.01, .566], [.88, .532]], () => .196, P, { curva: false })); for (const s of [1, -1]) add(caja(1.07, .462, s * .195, .145, .010, .050, neg, -.06));
  add(cuerpo([[1.27, .785, .900, .135, 3.4], [1.34, .750, .985, .142, 3], [1.42, .730, .975, .132, 2.8], [1.50, .728, .915, .108, 2.6], [1.57, .742, .850, .072, 2.4], [1.62, .758, .802, .034, 2.2], [1.64, .768, .785, .012, 2]], bri, 6, 36));
  for (const s of [1, -1]) { add(lamina([[1.16, 1.072], [1.185, 1.030], [1.30, .985], [1.35, .900], [1.42, .860], [1.45, .930], [1.37, .985], [1.20, 1.085]], x => .128 - .25 * Math.max(0, x - 1.30), P, { lados: [s], curva: false })); add(lamina([[1.36, .895], [1.50, .880], [1.60, .800], [1.52, .815], [1.40, .855]], x => .150 - .48 * Math.max(0, x - 1.36), P, { lados: [s], curva: false }));
    add(lamina([[1.445, .690], [1.52, .700], [1.595, .655], [1.50, .662]], () => .185, P, { lados: [s], curva: false }), caja(1.50, .684, s * .155, .075, .008, .075, neg, -.25)); // alerón
    const o = caja(1.560, .742, s * .050, .060, .016, .012, M.faro, -.30); o.rotation.y = s * .45; add(o);
    add(palo(V(1.40, .965, s * .09), V(1.36, 1.035, s * .255), .008, neg)); const e = cuerpo([[-.055, -.022, .024, .010, 3], [0, -.032, .034, .016, 3], [.065, -.018, .022, .008, 3]], bri); e.rotation.y = Math.PI / 2 * s; e.position.set(1.355, 1.045, s * .305); add(e); const r = malla(new T.PlaneGeometry(.100, .050), M.espejo); r.rotation.y = -Math.PI / 2; r.position.set(1.336, 1.046, s * .303); add(r); }
  add(esfera(1.585, .748, 0, .026, .022, .038, M.faro)); add(cuerpo([[1.50, .700, .735, .060, 3], [1.57, .715, .742, .050, 3]], M.vidrio));
  { const f = [[1.185, 1.145, .105, .075], [1.24, 1.110, .125, .090], [1.30, 1.065, .134, .095], [1.36, 1.015, .130, .090], [1.42, .972, .112, .070]], n = 12, p = [], ix = []; f.forEach(([x, y, w, d]) => { for (let i = 0; i <= n; i++) { const v = i / n * 2 - 1; p.push(x + .02 * v * v, y - d * v * v, w * v); } }); for (let j = 0; j < f.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); add(malla(g, MAT.parab ??= new T.MeshStandardMaterial({ color: '#8b979f', roughness: .05, metalness: .1, transparent: true, opacity: .34, side: T.DoubleSide, depthWrite: false }))); }
  const ta = new T.Group(); ta.add(caja(0, 0, 0, .020, .085, .170, neg), caja(-.012, .002, .030, .004, .062, .090, M.vidrio)); const re = disco(0, 0, 0, .036, .006, M.vidrio, 30); re.rotation.set(0, 0, Math.PI / 2); re.position.set(-.012, 0, -.045); ta.add(re); ta.position.set(1.275, .975, 0); ta.rotation.z = -.55; add(ta);
  add(cuerpo([[.42, .47, .66, .085, 5], [.50, .30, .67, .10, 5], [.58, .32, .66, .10, 5]], neg)); add(palo(V(.455, .70), V(.475, .36), .018, M.acero), resorte(V(.457, .68), V(.473, .43), .034, 8, ver));
  raiz.add(fusiona(F));

  // dirección
  const dir = new T.Group(); dir.position.copy(cab); dir.rotation.z = av; const gira = new T.Group(); dir.add(gira); const des = new T.Group(); des.rotation.z = -av; des.position.set(...cab.clone().negate().applyAxisAngle(V(0, 0, 1), -av).toArray()); gira.add(des); raiz.add(dir);
  const D = new T.Group(), B = new T.Group(), ax = V(L, Rd), zf = .104, off = V(.032 * cs, .032 * sn), Q = (y, z = 0) => enEje(y).add(off).setZ(z), gp = s => V(1.095, .882, s * .300);
  for (const s of [1, -1]) {
    D.add(palo(Q(.50, s * zf), Q(.915, s * zf), .026, neg, .027), palo(Q(.50, s * zf), Q(.53, s * zf), .029, M.alu, .029)); B.add(palo(ax.clone().setZ(s * zf), Q(.62, s * zf), .0215, M.cromo), palo(ax.clone().setZ(s * zf).add(V(0, -.02)), Q(.40, s * zf), .027, neg, .025), disco(L, Rd, s * zf, .022, .05, M.alu, 18));
    D.add(palo(Q(.915, s * zf), Q(.930, s * zf), .024, ver, .022, 20)); const a = V(1.155, .893, s * .125), g = gp(s), b = g.clone().add(V(-.018, -.006, s * .065)); D.add(palo(a, g, .0115, neg), palo(a.clone().lerp(g, .55), b, .0165, M.goma), palo(b, b.clone().add(V(-.003, -.001, s * .012)), .017, ver), caja(1.122, .892, s * .205, .040, .036, .040, neg), caja(1.112, .912, s * .198, .012, .008, .012, M.rojo), tubo([V(1.145, .890, s * .20), V(1.168, .880, s * .255), V(1.145, .872, s * .36)], .0055, neg), disco(1.155, .893, s * .112, .034, .030, neg, 20)); D.children.at(-1).rotation.set(0, 0, av);
  }
  for (const y of [.74, .905]) { const o = cuerpo([[-.045, -.014, .014, .11, 5], [0, -.016, .016, .135, 5], [.05, -.014, .014, .125, 5]], neg); o.position.copy(Q(y).addScaledVector(off, -.3)); o.rotation.z = av; D.add(o); }
  D.add(palo(V(1.215, .905, .13), V(1.215, .960, .13), .020, neg, .022, 20), palo(V(1.215, .960, .13), V(1.215, .966, .13), .023, M.oscuro, .023, 20)); B.add(palo(V(L, Rd, -.125), V(L, Rd, .125), .010, M.acero));
  for (const s of [1, -1]) { const o = cuerpo([[-.040, -.050, .050, .022, 3], [.0, -.062, .062, .028, 3], [.030, -.045, .045, .020, 3]], M.alu); o.position.set(L - .125, Rd + .030, s * .078); o.rotation.z = .1; B.add(o); D.add(tubo([V(L - .11, Rd + .08, s * .095), Q(.58, s * .15), Q(.80, s * .10)], .004, M.goma)); }
  { const g = malla(new T.LatheGeometry([[Rd + .010, -.074], [Rd + .022, -.064], [Rd + .030, -.02], [Rd + .030, .02], [Rd + .022, .064], [Rd + .010, .074]].map(p => new T.Vector2(...p)), 30, 2.42, 1.02), P); g.rotation.set(Math.PI / 2, 0, 0); const w = new T.Group(); w.add(g); w.position.copy(ax); B.add(w); }
  B.add(lamina([[1.375, .585], [1.45, .560], [1.56, .575], [1.515, .500], [1.500, .330], [1.475, .345], [1.445, .480], [1.395, .520]], () => .088, P, { curva: false }));
  const baja = new T.Group(); baja.add(fusiona(B)); const rd = rueda(Rd, .122, .165, false, false, 2, neg, true, ver); rd.position.copy(ax); baja.add(rd); des.add(fusiona(D), baja);

  // basculante de un solo brazo, por la izquierda; la cadena va por fuera de la llanta
  const piv = V(.51, .375), bas = new T.Group(); bas.position.copy(piv); raiz.add(bas); const S = new T.Group(), a = V(-piv.x, Rt - piv.y); { const br = cuerpo([[a.x - .060, a.y - .050, a.y + .050, .020, 4], [a.x + .04, a.y - .055, a.y + .065, .024, 4], [-.24, -.055, .075, .024, 4], [-.08, -.050, .065, .030, 4], [0, -.045, .045, .030, 4]], gris); br.position.z = -.150; S.add(br); } S.add(caja(-.045, .005, -.02, .075, .090, .25, gris), palo(V(a.x, a.y, -.165), V(a.x, a.y, .050), .024, M.acero), disco(a.x, a.y, .050, .032, .030, M.alu, 6), disco(a.x, a.y, -.172, .040, .012, M.acero, 24));
  { const s = new T.Shape(), d = 44, r = .104; for (let i = 0; i < d * 2; i++) { const t = i / d / 2 * 6.283, q = r + (i % 2 ? .004 : -.003); i ? s.lineTo(Math.cos(t) * q, Math.sin(t) * q) : s.moveTo(q, 0); } const o = malla(new T.ExtrudeGeometry(s, { depth: .006, bevelEnabled: false }), M.acero); o.position.set(a.x, a.y, -.121); S.add(o); const c = V(.085, .0), r1 = .038, r2 = .104, E = []; for (let i = 0; i <= 8; i++) E.push(V(a.x + Math.cos(Math.PI / 2 + i / 8 * Math.PI) * r2, a.y + Math.sin(Math.PI / 2 + i / 8 * Math.PI) * r2)); for (let i = 0; i <= 5; i++) E.push(V(c.x + Math.cos(-Math.PI / 2 + i / 5 * Math.PI) * r1, c.y + Math.sin(-Math.PI / 2 + i / 5 * Math.PI) * r1)); E.push(E[0].clone()); for (let i = 0; i < E.length - 1; i++) { const n = Math.max(1, Math.round(E[i].distanceTo(E[i + 1]) / .0159)); for (let k = 0; k < n; k++) { const q = E[i].clone().lerp(E[i + 1], (k + .5) / n), o = caja(q.x, q.y, -.118, .0135, .011, k % 2 ? .009 : .015, M.cadena); o.rotation.z = Math.atan2(E[i + 1].y - E[i].y, E[i + 1].x - E[i].x); S.add(o); } } }
  { const g = malla(new T.LatheGeometry([[Rt + .012, -.095], [Rt + .024, -.07], [Rt + .028, 0], [Rt + .024, .07], [Rt + .012, .095]].map(p => new T.Vector2(...p)), 24, 1.95, 1.0), neg); g.rotation.set(Math.PI / 2, 0, 0); const w = new T.Group(); w.add(g); w.position.copy(a); S.add(w); } bas.add(fusiona(S));
  const rt = rueda(Rt, .190, .125, true, false, 2, neg, false, ver); rt.position.copy(a); bas.add(rt);
  M.casco.color.set('#1b1e21'); M.casco2.color.set(col.c);
  raiz.userData = { m, gira, baja, eje, bas, rd, rt, puno: gp, cab, av, pies: s => V(.425, .405, s * .195), cadera: V(.385, .905), adel: .42, des }; return raiz;
}
// tubo de grosor variable (cámara de expansión)
function manga(cu, ra, m) { const n = 70, c = 16, g = new T.TubeGeometry(cu, n, 1, c), p = g.attributes.position, q = new T.Vector3(); for (let i = 0; i <= n; i++) { const u = i / n, k = u * (ra.length - 1), j = Math.min(ra.length - 2, k | 0), t = k - j, s = t * t * (3 - 2 * t), r = ra[j] + (ra[j + 1] - ra[j]) * s, o = cu.getPointAt(u); for (let e = 0; e <= c; e++) { const x = i * (c + 1) + e; q.fromBufferAttribute(p, x).sub(o).multiplyScalar(r).add(o); p.setXYZ(x, q.x, q.y, q.z); } } g.computeVertexNormals(); return malla(g, m); }
function resorte(a, b, r, n, m) { const d = b.clone().sub(a), u = d.clone().normalize(), e = V(0, 0, 1), f = u.clone().cross(e), P = []; for (let i = 0; i <= n * 12; i++) { const t = i / 12 * 6.283; P.push(a.clone().addScaledVector(d, i / n / 12).addScaledVector(e, Math.cos(t) * r).addScaledVector(f, Math.sin(t) * r)); } return malla(new T.TubeGeometry(new T.CatmullRomCurve3(P), n * 14, .0055, 7), m); }
function dorsal() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#17181b'; x.textAlign = 'center'; x.font = '900 104px Arial'; x.fillText('19', 64, 100); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return malla(new T.PlaneGeometry(.13, .13), new T.MeshStandardMaterial({ map: t, alphaTest: .5, roughness: .5 })); }
function arenal() { // volcán, palmera, rótulo y moto, en blanco sobre negro
  const c = document.createElement('canvas'); c.width = 512; c.height = 313; const x = c.getContext('2d'), B = '#eef0f0', L = (w, ...P) => { x.lineWidth = w; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); }, F = (...P) => { x.beginPath(); P.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.fill(); };
  x.fillStyle = '#101214'; x.fillRect(0, 0, 512, 313); x.fillStyle = x.strokeStyle = B; x.textAlign = 'center'; x.lineCap = x.lineJoin = 'round'; x.font = 'bold 26px Arial'; x.fillText('VOLCÁN', 120, 42); x.font = '900 50px Arial'; x.fillText('ARENAL', 122, 86); x.font = 'bold 15px Arial'; x.fillText('– COSTA RICA –', 120, 108);
  L(4, [150, 182], [215, 150], [262, 92], [280, 86], [300, 94], [345, 148], [400, 176]); for (const [a, b] of [[264, 96], [276, 92], [290, 92], [300, 98]]) F([a, b], [a + 7, b], [a + (a - 281) * 1.1 + 4, b + 46]);
  for (let i = 0; i < 15; i++) { const a = 130 + i * 15, h = 14 + (i * 7 % 11); F([a - 7, 204], [a, 204 - h], [a + 7, 204]); } L(4, [110, 208], [356, 208]);
  L(6, [62, 222], [60, 180], [66, 140]); for (const [a, b] of [[20, 150], [26, 128], [60, 112], [100, 124], [112, 148]]) { x.lineWidth = 6; x.beginPath(); x.moveTo(66, 140); x.quadraticCurveTo((66 + a) / 2, b - 16, a, b + 8); x.stroke(); }
  x.lineWidth = 4; x.strokeRect(36, 224, 134, 34); x.font = 'bold 20px Arial'; x.fillText('LA FORTUNA', 103, 248); L(4, [60, 258], [60, 280]); L(4, [146, 258], [146, 280]); L(4, [14, 284], [498, 284]);
  for (const a of [318, 446]) { x.lineWidth = 7; x.beginPath(); x.arc(a, 246, 35, 0, 7); x.stroke(); x.lineWidth = 2; x.beginPath(); x.arc(a, 246, 24, 0, 7); x.stroke(); for (let i = 0; i < 6; i++) L(2, [a, 246], [a + Math.cos(i * 1.05) * 30, 246 + Math.sin(i * 1.05) * 30]); }
  L(7, [318, 246], [372, 240]); L(7, [446, 246], [412, 160]); F([300, 180], [350, 190], [392, 172], [420, 178], [404, 206], [350, 206]); F([408, 196], [470, 190], [486, 206], [462, 200], [410, 206]); x.fillRect(352, 212, 46, 36); L(5, [412, 160], [396, 152]); x.beginPath(); x.arc(424, 168, 11, 0, 7); x.fill(); L(4, [400, 152], [396, 128]); x.beginPath(); x.arc(394, 122, 8, 0, 7); x.fill();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return new T.MeshStandardMaterial({ map: t, roughness: .5 });
}
function letrero(s, px, py, pz, an, al) { const c = document.createElement('canvas'); c.width = 256; c.height = 48; const x = c.getContext('2d'); x.fillStyle = '#1a1c1e'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 54px Arial'; x.fillText(s, 128, 26, 250); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const o = malla(new T.PlaneGeometry(an, al), new T.MeshStandardMaterial({ map: t, alphaTest: .5, roughness: .5 })); o.position.set(px, py, pz); return o; }
function placa() { const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#f4f4ee'; x.fillRect(0, 0, 256, 160); x.strokeStyle = '#1c3f94'; x.lineWidth = 8; x.strokeRect(6, 6, 244, 148); x.fillStyle = '#1c3f94'; x.textAlign = 'center'; x.font = 'bold 30px Arial'; x.fillText('COSTA RICA', 128, 42); x.font = 'bold 72px Arial'; x.fillText('M 219', 128, 118); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return malla(new T.PlaneGeometry(.17, .11), new T.MeshStandardMaterial({ map: t, roughness: .5, side: T.DoubleSide })); }

// ---------- piloto: articulado, con cinemática inversa en brazos y piernas ----------
export function construyePiloto() {
  const M = materiales(), G = new T.Group(), tronco = new T.Group(), cabeza = new T.Group(); G.add(tronco); tronco.add(cabeza);
  const lat = (P, m) => { const o = malla(new T.LatheGeometry(P.map(p => new T.Vector2(p[0], p[1])), 18), m); o.castShadow = true; return o; };
  const hueso = (P, m) => { const g = new T.Group(); g.add(lat(P, m)); return g; };
  // tronco: se arma acostado en x y se para
  const t = new T.Group(); const c = cuerpo([[-.06, -.105, .10, .155, 2.6], [.04, -.115, .105, .165, 2.6], [.18, -.11, .10, .165, 2.5], [.32, -.12, .115, .195, 2.5], [.43, -.10, .10, .205, 2.4], [.50, -.07, .065, .14, 2.2], [.545, -.055, .05, .065, 2]], M.chaqueta, 6, 28); const f = cuerpo([[.30, -.124, .119, .197, 2.5], [.34, -.123, .119, .2, 2.5], [.37, -.119, .117, .204, 2.5]], M.chaq2, 3, 28), h = cuerpo([[-.09, -.12, .115, .16, 2.8], [0, -.125, .12, .172, 2.8], [.05, -.118, .11, .167, 2.8]], M.pantalon, 4, 24); t.add(c, f, h); t.rotation.z = Math.PI / 2; const tt = new T.Group(); tt.add(t); tronco.add(fusiona(tt));
  // casco de doble propósito: calota, mentonera, visera y pantalla
  const K = new T.Group(); K.add(cuerpo([[-.162, .0, .02, .012, 2], [-.150, -.035, .055, .048, 2.1], [-.132, -.062, .085, .076, 2.2], [-.10, -.095, .125, .108, 2.3], [-.02, -.115, .152, .128, 2.3], [.06, -.12, .142, .122, 2.3], [.115, -.11, .10, .095, 2.4], [.13, -.09, .07, .07, 2.4]], M.casco, 6, 28)); K.add(cuerpo([[.04, -.145, -.055, .112, 2.6], [.12, -.145, -.05, .092, 2.6], [.185, -.128, -.062, .045, 2.4], [.20, -.115, -.075, .02, 2]], M.casco, 5, 24)); K.add(cuerpo([[.03, -.045, .065, .126, 2.6], [.10, -.045, .068, .108, 2.5], [.142, -.035, .055, .066, 2.4], [.15, -.02, .04, .03, 2.2]], M.vidrio, 5, 24)); K.add(cuerpo([[-.02, .135, .150, .07, 4], [.08, .128, .142, .098, 4], [.18, .108, .118, .085, 4], [.245, .088, .094, .055, 3.5]], M.casco2, 4, 20)); K.position.set(.015, .115, 0); const cu = lat([[.055, -.06], [.056, .06]], M.negro); const kk = new T.Group(); kk.add(K); cabeza.add(cu, fusiona(kk)); cabeza.position.set(0, .56, 0);
  const L = { muslo: .43, pierna: .43, brazo: .30, ante: .285 }, part = {};
  for (const s of [1, -1]) {
    part['m' + s] = hueso([[.0, -.07], [.075, -.05], [.088, .03], [.084, .16], [.07, .32], [.064, .42], [.05, .47], [0, .49]], M.pantalon); part['p' + s] = hueso([[0, -.055], [.055, -.03], [.066, .03], [.064, .10], [.066, .16], [.062, .20], [0, .21]], M.pantalon); const b = lat([[.062, .15], [.070, .17], [.068, .26], [.056, .36], [.05, .43], [.045, .47], [0, .48]], M.bota); part['p' + s].add(b); const ro = cuerpo([[-.03, -.075, .075, .05, 2.6], [.02, -.09, .09, .062, 2.8], [.05, -.07, .07, .05, 2.6]], M.chaq2, 4, 16); ro.position.set(.045, .01, 0); part['p' + s].add(ro);
    part['b' + s] = hueso([[0, -.065], [.055, -.045], [.068, .0], [.062, .10], [.052, .24], [.05, .31], [0, .34]], M.chaqueta); part['a' + s] = hueso([[0, -.045], [.045, -.03], [.052, .02], [.046, .14], [.038, .235], [.041, .25], [0, .26]], M.chaqueta); part['a' + s].add(lat([[.036, .22], [.043, .232], [.036, .265], [0, .27]], M.guante));
    const mano = new T.Group(); mano.add(cuerpo([[-.045, -.012, .034, .046, 3], [0, .004, .040, .05, 3], [.032, -.016, .03, .046, 3]], M.guante, 4, 16)); for (let i = 0; i < 4; i++) mano.add(tubo([V(.025, .018, (i - 1.5) * .023), V(.036, -.006, (i - 1.5) * .023), V(.016, -.026, (i - 1.5) * .023), V(-.012, -.02, (i - 1.5) * .023)], .0105, M.guante, 10, 7)); part['h' + s] = fusiona(mano);
    const pie = new T.Group(); pie.add(cuerpo([[-.085, -.045, .02, .036, 3], [-.03, -.05, .05, .042, 2.8], [.06, -.05, .02, .046, 2.8], [.14, -.047, -.004, .044, 2.8], [.185, -.04, -.015, .025, 2.4]], M.bota, 4, 18)); part['f' + s] = fusiona(pie);
    for (const k of 'mpbahf') { const o = part[k + s]; o.traverse(q => q.castShadow = true); G.add(o); }
  }
  const Y = V(0, 1), tmp = V(0, 0), q = new T.Quaternion();
  const pon = (o, a, b) => { o.position.copy(a); tmp.copy(b).sub(a).normalize(); o.quaternion.setFromUnitVectors(Y, tmp); };
  const codo = (a, b, l1, l2, pol) => { const d = b.clone().sub(a), l = Math.min(d.length(), (l1 + l2) * .999); d.normalize(); const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = pol.clone().addScaledVector(d, -pol.dot(d)).normalize(); return a.clone().addScaledVector(d, x).addScaledVector(p, h); };
  // pose: moto, giro del manubrio, inclinación del tronco (adelante y de lado), giro de la cabeza, parado
  G.userData.pose = (moto, { giro = 0, adel = .42, lado = 0, mira = 0, incl = 0, rodilla = 0, parado = 0, pata = 0 }) => {
    const u = moto.userData, cad = u.cadera.clone(); cad.y += parado * .20; cad.x += parado * .10; cad.z += lado * .10; tronco.position.copy(cad); tronco.rotation.set(lado * .55, 0, -adel - u.adel - parado * .30, 'YXZ'); cabeza.rotation.set(-incl * .55 - lado * .35, -mira, (adel + u.adel) * .85 + parado * .3, 'YXZ'); tronco.updateMatrix();
    for (const s of [1, -1]) {
      const g = u.puno(s), v = g.clone().sub(u.cab).applyAxisAngle(u.eje, giro).add(u.cab); const ho = V(0, .455, s * .185).applyMatrix4(tronco.matrix), mu = v.clone().add(V(-.045, .03, 0)), co = codo(ho, mu, L.brazo, L.ante, V(-.25, -.35 + parado * .5, s * .9)); pon(part['b' + s], ho, co); pon(part['a' + s], co, mu); const h = part['h' + s]; h.position.copy(v).add(V(-.008, .012, 0)); h.rotation.set(0, giro, -.25);
      const ca = cad.clone().add(V(0, -.02, s * .085)), pi = u.pies(s); if (pata && s === -1) pi.set(.62, .06, -.40); const to = pi.clone().add(V(-.045, .075, 0)), ro = codo(ca, to, L.muslo, L.pierna, V(1, .25 - .25 * Math.max(0, rodilla * s), s * (.16 + 1.15 * Math.max(0, rodilla * s)))); pon(part['m' + s], ca, ro); pon(part['p' + s], ro, to); part['f' + s].position.copy(pi).add(V(-.02, .045, 0)); part['f' + s].rotation.set(0, -s * .12, pata && s === -1 ? .04 : -.05);
    }
  };
  G.userData.cabeza = cabeza; G.userData.tronco = tronco; return G;
}
