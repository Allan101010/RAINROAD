// Los pilotos: 'pista' (mono de cuero con joroba y casco cerrado), 'off' (motocross: casco de visera, gafas, cuello y botas altas) y 'calle' (chaqueta y casco de doble propósito).
// Diseños propios, sin marcas. Articulado, con cinemática inversa en brazos y piernas.
import * as T from 'three';
import { tela as alViento } from './realismo.js';
import { cuerpo, fusiona, materiales } from './motos.js';

const V = (x, y, z = 0) => new T.Vector3(x, y, z), malla = (g, m) => new T.Mesh(g, m);
const tubo = (P, r, m, n = 28, c = 10, ce = false) => malla(new T.TubeGeometry(new T.CatmullRomCurve3(P, ce, 'centripetal'), n, r, c, ce), m);
const mat = (c, r, me = 0, o) => { const q = new T.MeshStandardMaterial({ color: c, roughness: r, metalness: me, ...o }); q.userData.mio = 1; return q; };
const esf = (x, y, z, a, b, c, m, n = 18) => { const o = malla(new T.SphereGeometry(1, n, n * .7 | 0), m); o.position.set(x, y, z); o.scale.set(a, b, c); return o; };
// el color del traje sale del color vivo de la moto
export function colorDe(col) { const q = new T.Color(), h = {}; for (const k of ['a', 'c', 'd', 'al', 't1', 'b', 't']) { if (!col?.[k]) continue; q.set(col[k]).getHSL(h, T.SRGBColorSpace); if (h.s > .42 && h.l > .14 && h.l < .8) return col[k]; } return '#c41a1f'; }
// qué se pone según dónde y en qué anda
export const ropaPara = (m, col, tierra, circuito) => col?.pol ? 'calle' : tierra || m.cross || m.quad ? 'off' : circuito || m.calle ? 'pista' : 'off';

// ---------- dibujo del traje: un solo lienzo con una zona por parte del cuerpo ----------
const Z = { torso: [0, .5, 1, 1], brazo: [0, 0, .25, .5], ante: [.25, 0, .5, .5], muslo: [.5, 0, .75, .5], pierna: [.75, 0, 1, .5] };
const tela = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
// envuelve la pieza: ang(x, z) en vueltas, y de y0 a y1. Cada triángulo queda de un solo lado de la costura
function envuelve(o, zona, y0, y1, ang) {
  o.updateMatrix(); let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; g.applyMatrix4(o.matrix); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1);
  const p = g.attributes.position, u = new Float32Array(p.count * 2), [a0, b0, a1, b1] = Z[zona];
  for (let i = 0; i < p.count; i += 3) { const A = [0, 1, 2].map(k => ((ang(p.getX(i + k), p.getZ(i + k)) % 1) + 1) % 1), me = (A[0] + A[1] + A[2]) / 3; for (let k = 0; k < 3; k++) { let a = A[k]; if (Math.max(...A) - Math.min(...A) > .5) a = me > .5 ? (a < .5 ? 1 : a) : (a > .5 ? 0 : a); const v = Math.min(1, Math.max(0, (p.getY(i + k) - y0) / (y1 - y0))); u[(i + k) * 2] = a0 + (a1 - a0) * (.004 + a * .992); u[(i + k) * 2 + 1] = b0 + (b1 - b0) * (.004 + v * .992); } }
  g.setAttribute('uv', new T.BufferAttribute(u, 2)); o.geometry = g; return o;
}
function trajeTela(tipo, a, num) {
  return tela(2048, 2048, (x, W, H) => {
    const neg = tipo === 'pista' ? '#131417' : '#17181b', bl = '#eceeee', osc = '#' + new T.Color(a).multiplyScalar(.42).getHexString();
    const zona = (z, base, f) => { const [a0, b0, a1, b1] = Z[z], w = (a1 - a0) * W, h = (b1 - b0) * H; x.save(); x.translate(a0 * W, (1 - b1) * H); x.beginPath(); x.rect(0, 0, w, h); x.clip(); x.fillStyle = base; x.fillRect(0, 0, w, h); const P = (c, ...p) => { x.fillStyle = c; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(q[0] * w, (1 - q[1]) * h) : x.moveTo(q[0] * w, (1 - q[1]) * h)); x.closePath(); x.fill(); }; f(P, w, h); x.restore(); };
    const esp = (P, c, ...p) => { P(c, ...p); P(c, ...p.map(q => [(q[2] ?? .5) * 2 - q[0], q[1]])); };
    // cuero acanalado que estira, o malla de la tela
    const cana = (w, h, x0, x1, y0, y1, c, n) => { x.fillStyle = c; x.fillRect(x0 * w, (1 - y1) * h, (x1 - x0) * w, (y1 - y0) * h); for (let i = 0; i < n; i++) { const y = (1 - y1 + (y1 - y0) * (i + .5) / n) * h; x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(x0 * w, y, (x1 - x0) * w, 3); x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(x0 * w, y + 4, (x1 - x0) * w, 3); } };
    const puntos = (w, h, x0, x1, y0, y1) => { x.fillStyle = 'rgba(0,0,0,.38)'; for (let u = x0 * w; u < x1 * w; u += 13) for (let v = (1 - y1) * h, k = 0; v < (1 - y0) * h; v += 11, k++) x.fillRect(u + (k & 1) * 6, v, 4, 4); };
    const cost = (c, g, ...p) => p => 0, linea = (w, h, c, g, ...p) => { x.strokeStyle = c; x.lineWidth = g; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(q[0] * w, (1 - q[1]) * h) : x.moveTo(q[0] * w, (1 - q[1]) * h)); x.stroke(); };
    const nro = (w, h, u, v, alto, c, bor) => { x.save(); x.translate(u * w, (1 - v) * h); x.transform(1, 0, -.16, 1, 0, 0); x.font = `900 ${alto * h}px "Arial Black", Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = alto * h * .13; x.strokeStyle = bor; x.strokeText(num, 0, 0); x.fillStyle = c; x.fillText(num, 0, 0); x.restore(); };
    if (tipo === 'pista') {
      zona('torso', neg, (P, w, h) => { // espalda en .25, pecho en .75
        for (const c of [0, .5, 1]) { P(osc, [c - .07, 0], [c + .07, 0], [c + .05, .55], [c + .085, 1], [c - .085, 1], [c - .05, .55]); cana(w, h, c - .028, c + .028, .12, .62, '#1c1e22', 16); linea(w, h, bl, 6, [c + .07, 0], [c + .05, .55], [c + .085, 1]); linea(w, h, bl, 6, [c - .07, 0], [c - .05, .55], [c - .085, 1]); }
        cana(w, h, .15, .35, .03, .20, '#1c1e22', 9); puntos(w, h, .68, .82, .3, .6); P(a, [.15, .70], [.25, .60], [.35, .70], [.35, .76], [.25, .66], [.15, .76]); nro(w, h, .25, .40, .25, a, bl);
        P(a, [.60, .52], [.745, .70], [.745, .80], [.60, .64]); P(a, [.90, .52], [.755, .70], [.755, .80], [.90, .64]); P(bl, [.60, .47], [.745, .65], [.745, .67], [.60, .50]); P(bl, [.90, .47], [.755, .65], [.755, .67], [.90, .50]); linea(w, h, '#3a3d42', 9, [.75, .05], [.75, 1]); linea(w, h, '#85898e', 3, [.75, .05], [.75, 1]); nro(w, h, .69, .40, .10, bl, neg);
      });
      zona('brazo', neg, (P, w, h) => { P(osc, [.5, .12], [1, .12], [1, .55], [.5, .8]); P(a, [.5, .80], [1, .55], [1, .63], [.5, .92]); P(bl, [.5, .76], [1, .51], [1, .54], [.5, .795]); cana(w, h, .0, .22, .1, .9, '#1c1e22', 18); puntos(w, h, .25, .48, .2, .8); });
      zona('ante', neg, (P, w, h) => { P(osc, [.38, 0], [.9, 0], [.8, .8], [.45, .8]); P(a, [.38, 0], [.47, 0], [.55, .8], [.45, .8]); P(bl, [.48, 0], [.505, 0], [.58, .8], [.56, .8]); cana(w, h, 0, .2, .2, .9, '#1c1e22', 14); });
      zona('muslo', neg, (P, w, h) => { P(osc, [.52, 0], [1, 0], [1, .5], [.58, 1], [.5, 1]); P(a, [.58, 1], [1, .5], [1, .6], [.68, 1]); P(bl, [.55, .97], [1, .44], [1, .47], [.57, 1]); puntos(w, h, .3, .5, .15, .8); cana(w, h, .36, .64, .84, 1, '#1c1e22', 7); cana(w, h, .05, .25, .1, .9, '#1c1e22', 20); });
      zona('pierna', neg, (P, w, h) => { cana(w, h, 0, .3, 0, .35, '#1c1e22', 7); P(osc, [.55, 0], [1, 0], [1, .5], [.55, .5]); });
    } else {
      zona('torso', a, (P, w, h) => { puntos(w, h, 0, 1, .05, .45); for (const c of [0, .5, 1]) P(neg, [c - .06, 0], [c + .06, 0], [c + .035, .5], [c + .10, 1], [c - .10, 1], [c - .035, .5]);
        for (const c of [.25, .75]) { esp(P, neg, [c - .2, .98, c], [c - .01, .72, c], [c - .01, .80, c], [c - .12, 1, c]); esp(P, neg, [c - .2, .78, c], [c - .05, .60, c], [c - .2, .66, c]); esp(P, bl, [c - .2, .84, c], [c - .01, .645, c], [c - .01, .675, c], [c - .2, .88, c]); esp(P, osc, [c - .2, .02, c], [c - .06, .02, c], [c - .15, .30, c], [c - .2, .32, c]); } nro(w, h, .25, .36, .30, bl, neg); nro(w, h, .75, .40, .17, bl, neg); P(neg, [0, 0], [1, 0], [1, .05], [0, .05]); });
      zona('brazo', a, (P, w, h) => { P(neg, [.3, 1], [1, 1], [1, .72], [.3, .5]); P(bl, [.3, .44], [1, .66], [1, .70], [.3, .48]); P(neg, [.55, 0], [1, 0], [1, .34], [.7, .24]); puntos(w, h, 0, .3, 0, 1); });
      zona('ante', neg, (P, w, h) => { P(a, [.1, 0], [.5, 0], [.9, .62], [.9, .86], [.1, .5]); P(bl, [.5, 0], [.56, 0], [.95, .62], [.9, .62]); P(a, [0, .78], [1, .9], [1, .95], [0, .84]); });
      zona('muslo', a, (P, w, h) => { P(neg, [.30, 1], [.70, 1], [.74, .62], [.5, .5], [.26, .62]); P(neg, [.62, 0], [1, 0], [1, .46], [.8, .36]); P(bl, [.56, 0], [.61, 0], [.99, .50], [.99, .56]); P(neg, [0, 0], [.2, 0], [.14, 1], [0, 1]); });
      zona('pierna', a, (P, w, h) => { P(neg, [.22, 0], [.78, 0], [.70, .45], [.30, .45]); P(osc, [0, 0], [.16, 0], [.16, 1], [0, 1]); });
    }
  });
}
// el casco se pinta de lado: x de -.2 a .28, y de -.16 a .18
const perfilC = o => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = (p.getX(i) + .2) / .48; u[i * 2 + 1] = (p.getY(i) + .16) / .34; } g.setAttribute('uv', new T.BufferAttribute(u, 2)); o.geometry = g; return o; };
const cascoTela = (tipo, a) => tela(1024, 724, (x, W, H) => {
  const P = (c, ...p) => { x.fillStyle = c; x.beginPath(); p.forEach((q, i) => i ? x.lineTo((q[0] + .2) / .48 * W, (1 - (q[1] + .16) / .34) * H) : x.moveTo((q[0] + .2) / .48 * W, (1 - (q[1] + .16) / .34) * H)); x.closePath(); x.fill(); }, bl = '#eef0f0', ne = '#121316', gr = '#9ba1a6';
  if (tipo === 'pista') { P(ne, [-.2, -.16], [.28, -.16], [.28, .18], [-.2, .18]); P(gr, [-.2, .07], [-.02, .18], [.10, .18], [-.03, .07], [-.16, .02]); P(bl, [-.2, .04], [-.04, .10], [.06, .18], [.14, .18], [.0, .065], [-.15, -.01]); P(a, [-.2, -.02], [-.04, .03], [.02, .07], [-.01, .0], [-.13, -.07]); P(a, [-.16, -.09], [.02, -.055], [.20, -.05], [.20, -.075], [.03, -.085], [-.10, -.13]); P(bl, [-.12, -.115], [.03, -.095], [.20, -.085], [.20, -.092], [.03, -.105], [-.10, -.135]); }
  else { P(ne, [-.2, -.16], [.28, -.16], [.28, .18], [-.2, .18]); P(a, [-.2, .02], [-.05, .09], [.0, .18], [.09, .18], [.02, .08], [-.12, -.02]); P(bl, [-.2, .0], [-.06, .05], [-.01, .07], [-.11, -.035], [-.2, -.05]); P(a, [-.06, -.16], [.02, -.02], [.10, -.02], [.16, -.16]); P(bl, [.115, -.02], [.135, -.02], [.195, -.16], [.175, -.16]); }
});

export function construyePiloto(tipo = 'calle', acento = '#c41a1f', liso = 0, num = '7', cas = '') {
  const B = { ...materiales() }, G = new T.Group(), tronco = new T.Group(), cabeza = new T.Group(); G.add(tronco); tronco.add(cabeza);
  const pis = tipo === 'pista', off = tipo === 'off', N = liso ? 14 : 24, neg = pis ? '#131417' : '#17181b';
  // liso: sin dibujos, para las motos del tráfico
  const TR = tipo === 'calle' ? null : liso ? mat(off ? acento : neg, .7) : mat('#ffffff', pis ? .46 : .86, 0, { map: trajeTela(tipo, acento, num) }), CA = tipo === 'calle' ? B.casco : liso ? mat(off ? '#1b1e21' : '#eceeec', .25) : mat('#ffffff', .17, 0, { map: cascoTela(tipo, cas || acento) });
  const AC = tipo === 'calle' ? B.chaq2 : mat(acento, pis ? .32 : .5), NE = mat('#15161a', .55), BL = mat('#eceeee', .35), HU = mat('#2c2f33', .5);
  const M = { cha: TR || B.chaqueta, pan: TR || B.pantalon, bota: pis ? NE : off ? mat('#1a1b1e', .5) : B.bota, gua: pis ? NE : off ? NE : B.guante };
  if (!liso) { const A = tipo === 'calle' ? .015 : off ? .012 : .0035, hecha = new Map(), cl = m => { if (!hecha.has(m)) { const q = m.userData.mio ? m : m.clone(); q.userData = { ...q.userData, mio: 1 }; hecha.set(m, alViento(q, A)); } return hecha.get(m); }; M.cha = cl(M.cha); M.pan = cl(M.pan); B.chaq2 = cl(B.chaq2); B.pantalon = cl(B.pantalon); }
  const lat = (P, m, n = N) => malla(new T.LatheGeometry(P.map(p => new T.Vector2(p[0], p[1])), n), m), hueso = (...o) => { const g = new T.Group(); g.add(...o); return g; };
  const en = (o, z, a, b, s = 1, eje = .5) => tipo === 'calle' ? o : envuelve(o, z, a, b, (x, w) => eje + Math.atan2(-s * w, x) / (2 * Math.PI)), angT = (x, w) => .25 + Math.atan2(w * .62, -x) / (2 * Math.PI);
  // ---------- tronco: se arma acostado en x y se para ----------
  const para = (...o) => { const t = new T.Group(), u = new T.Group(); t.add(...o); t.rotation.z = Math.PI / 2; u.add(t); return u; };
  const torso = pis ? [[-.06, -.10, .105, .150, 2.5], [.04, -.105, .10, .148, 2.5], [.16, -.108, .10, .155, 2.5], [.30, -.122, .112, .186, 2.5], [.42, -.108, .108, .205, 2.4], [.50, -.075, .075, .145, 2.2], [.55, -.06, .055, .068, 2]]
    : off ? [[-.08, -.118, .115, .168, 2.7], [.02, -.122, .115, .176, 2.6], [.16, -.120, .108, .172, 2.5], [.30, -.130, .118, .197, 2.5], [.43, -.108, .106, .212, 2.4], [.50, -.075, .068, .15, 2.2], [.545, -.055, .05, .065, 2]]
      : [[-.06, -.105, .10, .155, 2.6], [.04, -.115, .105, .165, 2.6], [.18, -.11, .10, .165, 2.5], [.32, -.12, .115, .195, 2.5], [.43, -.10, .10, .205, 2.4], [.50, -.07, .065, .14, 2.2], [.545, -.055, .05, .065, 2]];
  const gira = o => { o.rotation.z = Math.PI / 2; return tipo === 'calle' ? o : envuelve(o, 'torso', -.10, .56, angT); }, tt = new T.Group();
  tt.add(gira(cuerpo(torso, M.cha, liso ? 3 : 6, liso ? 18 : 28)));
  if (pis) { // joroba que corta el viento, cuello alto y protector de pecho
    tt.add(gira(cuerpo([[.10, .03, .095, .03, 2.2], [.20, .03, .128, .070, 2.3], [.31, .03, .165, .092, 2.3], [.42, .03, .186, .092, 2.3], [.50, .02, .176, .076, 2.2], [.555, .03, .140, .050, 2.1], [.575, .05, .110, .025, 2]], M.cha, liso ? 2 : 5, liso ? 12 : 24)));
    tt.add(para(cuerpo([[.525, -.072, .066, .080, 2.1], [.565, -.068, .062, .074, 2.1], [.572, -.060, .054, .066, 2.1]], NE, 3, 20))); const c = para(cuerpo([[-.085, -.108, .112, .156, 2.7], [0, -.115, .115, .166, 2.7], [.04, -.108, .104, .156, 2.7]], M.pan, 3, 24)); tt.add(c.children[0].children[0].material === TR ? gira(cuerpo([[-.085, -.108, .112, .156, 2.7], [0, -.115, .115, .166, 2.7], [.04, -.108, .104, .156, 2.7]], TR, 3, 24)) : c);
  } else if (off) { // cintura del pantalón, collarín que protege el cuello
    tt.add(para(cuerpo([[-.10, -.118, .118, .162, 2.8], [-.02, -.126, .122, .176, 2.8], [.012, -.122, .116, .172, 2.8]], NE, 4, 24)));
    const an = []; for (let i = 0; i < 12; i++) { const t = i / 12 * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); an.push(V(c * (c > 0 ? .135 : .128), .512 + (c < 0 ? .022 : -.012) * Math.abs(c) + .018 * Math.abs(s), s * .158)); } tt.add(tubo(an, .024, HU, liso ? 20 : 44, liso ? 6 : 10, true));
    tt.add(para(cuerpo([[.33, -.146, -.10, .030, 3], [.42, -.150, -.085, .045, 3], [.50, -.142, -.06, .060, 3]], HU, 3, 14), cuerpo([[.30, .10, .140, .022, 3], [.42, .09, .136, .032, 3], [.52, .07, .140, .050, 3]], HU, 3, 14))); for (const s of [1, -1]) tt.add(esf(.118, .506, s * .07, .03, .012, .03, AC, 12));
  } else tt.add(para(cuerpo([[.30, -.124, .119, .197, 2.5], [.34, -.123, .119, .2, 2.5], [.37, -.119, .117, .204, 2.5]], B.chaq2, 3, 28), cuerpo([[-.09, -.12, .115, .16, 2.8], [0, -.125, .12, .172, 2.8], [.05, -.118, .11, .167, 2.8]], B.pantalon, 4, 24)));
  tronco.add(fusiona(tt));
  // ---------- casco ----------
  const K = new T.Group(), sub = liso ? 2 : 6, nk = liso ? 16 : 32;
  if (pis) { const VI = mat('#5d46a8', .06, .9, { emissive: '#5a1c08', emissiveIntensity: .55 }); // visor tornasol
    K.add(perfilC(cuerpo([[-.176, .012, .045, .022, 2], [-.164, -.03, .085, .066, 2.1], [-.138, -.066, .116, .098, 2.2], [-.09, -.100, .140, .121, 2.25], [-.01, -.122, .150, .131, 2.3], [.065, -.128, .136, .126, 2.35], [.115, -.130, .104, .108, 2.4], [.145, -.126, .052, .084, 2.5], [.158, -.118, -.02, .060, 2.5]], CA, sub, nk)));
    K.add(cuerpo([[.0, -.030, .066, .1315, 2.7], [.06, -.040, .084, .1285, 2.6], [.110, -.045, .080, .112, 2.5], [.142, -.046, .060, .088, 2.4], [.158, -.040, .034, .052, 2.3], [.163, -.022, .012, .02, 2]], VI, sub, nk));
    K.add(perfilC(cuerpo([[.05, -.135, -.050, .121, 2.6], [.11, -.137, -.052, .106, 2.6], [.152, -.132, -.056, .072, 2.5], [.174, -.120, -.066, .034, 2.3], [.18, -.105, -.080, .012, 2]], CA, sub, nk)));
    K.add(cuerpo([[-.215, .060, .078, .030, 2.4], [-.17, .060, .104, .062, 2.4], [-.10, .09, .140, .072, 2.4], [-.05, .12, .1555, .050, 2.3]], liso ? CA : NE, 3, 16)); // alerón de atrás
    for (const s of [1, -1]) { K.add(esf(.012, .012, s * .131, .020, .020, .007, NE, 12), esf(.085, .124, s * .052, .030, .007, .014, NE, 10)); } K.add(esf(.170, -.088, 0, .012, .013, .034, NE, 12), cuerpo([[-.05, -.140, -.10, .088, 2.4], [.08, -.145, -.11, .09, 2.4]], NE, 2, 16));
  } else if (off) { const LE = mat('#ff7a1c', .08, .75, { emissive: '#a32c04', emissiveIntensity: .45 });
    K.add(perfilC(cuerpo([[-.166, .0, .03, .016, 2], [-.152, -.04, .070, .060, 2.1], [-.128, -.070, .104, .092, 2.2], [-.08, -.102, .132, .116, 2.3], [-.01, -.118, .148, .128, 2.3], [.05, -.120, .142, .121, 2.3], [.085, -.116, .128, .110, 2.4], [.10, -.10, .110, .09, 2.4]], CA, sub, nk)));
    K.add(perfilC(cuerpo([[-.03, -.140, -.020, .124, 2.4], [.05, -.152, -.030, .118, 2.4], [.12, -.154, -.040, .098, 2.4], [.175, -.146, -.046, .070, 2.3], [.212, -.130, -.054, .042, 2.2], [.230, -.112, -.066, .018, 2]], CA, sub, nk))); // mentonera larga
    K.add(cuerpo([[.03, -.062, .088, .118, 2.9], [.105, -.060, .086, .102, 2.8], [.116, -.055, .080, .094, 2.8]], NE, 3, nk), cuerpo([[.08, -.040, .070, .101, 2.7], [.126, -.042, .070, .092, 2.7], [.146, -.032, .060, .070, 2.6]], liso ? NE : AC, 3, nk), cuerpo([[.125, -.030, .058, .084, 2.6], [.149, -.026, .054, .064, 2.5], [.158, -.014, .042, .036, 2.3]], LE, 4, nk), esf(.140, -.040, 0, .018, .016, .018, NE, 10));
    K.add(cuerpo([[-.090, -.008, .034, .1225, 2.3], [-.01, -.008, .038, .1325, 2.3], [.06, -.008, .042, .1265, 2.3]], HU, 3, nk)); // faja de las gafas
    const vi = perfilC(cuerpo([[-.07, .09, .140, .060, 2.6], [.0, .10, .160, .098, 2.8], [.07, .098, .158, .112, 3], [.14, .112, .150, .108, 3.2], [.21, .116, .137, .096, 3.4], [.258, .112, .124, .076, 3.2], [.272, .110, .117, .056, 3]], CA, liso ? 2 : 4, 22)); vi.rotation.z = .06; K.add(cuerpo([[.196, -.116, -.070, .034, 3], [.226, -.112, -.074, .026, 3], [.236, -.104, -.082, .014, 3]], HU, 2, 12), vi, cuerpo([[.05, .155, .168, .034, 3], [.14, .150, .163, .030, 3], [.22, .138, .152, .022, 3], [.25, .130, .142, .010, 3]], AC, 2, 10)); for (const s of [1, -1]) K.add(esf(.02, .118, s * .108, .016, .016, .010, HU, 10), esf(.192, -.092, s * .050, .022, .016, .012, NE, 10));
  } else { K.add(cuerpo([[-.162, .0, .02, .012, 2], [-.150, -.035, .055, .048, 2.1], [-.132, -.062, .085, .076, 2.2], [-.10, -.095, .125, .108, 2.3], [-.02, -.115, .152, .128, 2.3], [.06, -.12, .142, .122, 2.3], [.115, -.11, .10, .095, 2.4], [.13, -.09, .07, .07, 2.4]], B.casco, 6, 28), cuerpo([[.04, -.145, -.055, .112, 2.6], [.12, -.145, -.05, .092, 2.6], [.185, -.128, -.062, .045, 2.4], [.20, -.115, -.075, .02, 2]], B.casco, 5, 24), cuerpo([[.03, -.045, .065, .126, 2.6], [.10, -.045, .068, .108, 2.5], [.142, -.035, .055, .066, 2.4], [.15, -.02, .04, .03, 2.2]], B.vidrio, 5, 24), cuerpo([[-.02, .135, .150, .07, 4], [.08, .128, .142, .098, 4], [.18, .108, .118, .085, 4], [.245, .088, .094, .055, 3.5]], B.casco2, 4, 20)); }
  K.position.set(.015, .115, 0); const kk = new T.Group(); kk.add(K); cabeza.add(lat([[.055, -.06], [.056, .06]], B.negro), fusiona(kk)); cabeza.position.set(0, .56, 0);
  // ---------- brazos y piernas: +x local mira hacia donde apunta el codo o la rodilla; afuera es -z·s ----------
  const L = { muslo: .43, pierna: .43, brazo: .30, ante: .285 }, part = {};
  for (const s of [1, -1]) {
    const fz = -s, an = off ? 1.09 : pis ? .97 : 1, k = (P, q = an) => P.map(([r, y]) => [r * q, y]);
    const mu = [en(lat(k([[.0, -.07], [.075, -.05], [.090, .03], [.087, .12], [.078, .24], [.068, .36], [.062, .42], [.05, .47], [0, .49]]), M.pan), 'muslo', -.07, .49, s)], pi = [en(lat(k([[0, -.055], [.055, -.03], [.066, .03], [.064, .10], [.066, .16], [.062, .20], [0, .21]]), M.pan), 'pierna', -.06, .21, s)];
    if (pis) { mu.push(esf(.018, .30, fz * .062, .030, .10, .012, AC, 12)); // deslizadera de rodilla, bota alta con canillera y refuerzos
      pi.push(cuerpo([[-.045, -.060, .060, .055, 2.5], [.0, -.064, .078, .064, 2.5], [.06, -.055, .074, .058, 2.5], [.10, -.04, .058, .045, 2.5]], AC, 4, 18), esf(.030, .015, fz * .062, .040, .052, .024, BL, 14), esf(.034, .015, fz * .074, .026, .036, .020, HU, 12));
      pi.at(-3).geometry.rotateZ(Math.PI / 2).translate(.005, 0, 0).scale(1, 1, 1); pi.push(lat([[.060, .14], [.071, .15], [.072, .20], [.067, .27], [.054, .36], [.047, .42], [.046, .46], [0, .48]], M.bota), esf(.046, .27, 0, .030, .105, .034, AC, 14), esf(.012, .28, fz * .058, .024, .070, .017, BL, 12), esf(-.006, .425, fz * .046, .026, .030, .016, AC, 12), lat([[.073, .150], [.0745, .158], [.073, .166]], AC));
    } else if (off) { pi.push(esf(.040, -.005, 0, .046, .070, .060, M.pan === TR ? NE : M.pan, 14)); // bota de motocross: caña alta, placas y hebillas
      pi.push(lat([[.072, .10], [.083, .108], [.084, .16], [.078, .26], [.066, .36], [.060, .43], [.056, .47], [0, .48]], M.bota), cuerpo([[.11, -.03, .088, .052, 3], [.20, -.02, .090, .050, 3], [.32, -.01, .080, .044, 3], [.42, 0, .074, .040, 3]], BL, 3, 16)); { const o = pi.at(-1); o.geometry.rotateZ(Math.PI / 2).rotateY(Math.PI); }
      for (const y of [.15, .235, .32, .40]) { const r = y < .2 ? .087 : y < .28 ? .081 : y < .36 ? .071 : .064; pi.push(lat([[r, y - .010], [r + .003, y], [r, y + .010]], HU)); const b = malla(new T.BoxGeometry(.040, .026, .014), AC); b.position.set(.012, y, fz * (r + .004)); pi.push(b); } pi.push(esf(-.022, .30, fz * .050, .046, .11, .020, AC, 12));
    } else { pi.push(lat([[.062, .15], [.070, .17], [.068, .26], [.056, .36], [.05, .43], [.045, .47], [0, .48]], M.bota), esf(.045, .0, 0, .030, .070, .056, B.chaq2, 14)); }
    const br = [en(lat(k([[0, -.068], [.040, -.060], [.062, -.035], [.070, .0], [.064, .10], [.054, .24], [.05, .31], [0, .34]]), M.cha), 'brazo', -.07, .34, s)], at = [en(lat(k([[0, -.045], [.045, -.03], [.052, .02], [.048, .12], [.040, .225], [.041, .25], [0, .26]], off ? 1.14 : an), M.cha), 'ante', -.05, .26, s)];
    if (pis) { br.push(esf(.030, -.012, fz * .014, .054, .068, .062, AC, 16), esf(.066, -.004, fz * .022, .026, .034, .034, BL, 14)); at.push(esf(.028, .005, 0, .036, .066, .042, AC, 14), esf(.052, .012, 0, .018, .034, .022, BL, 12), lat([[.046, .165], [.052, .172], [.049, .21], [.040, .252], [0, .262]], M.gua), lat([[.0525, .172], [.0535, .180], [.051, .190]], AC)); }
    else if (off) at.push(esf(.030, .010, 0, .036, .075, .044, NE, 14), lat([[.040, .222], [.046, .228], [.042, .262], [0, .268]], M.gua)); else at.push(lat([[.036, .22], [.043, .232], [.036, .265], [0, .27]], M.gua));
    part['m' + s] = fusiona(hueso(...mu)); part['p' + s] = fusiona(hueso(...pi)); part['b' + s] = fusiona(hueso(...br)); part['a' + s] = fusiona(hueso(...at));
    const mano = new T.Group(); mano.add(cuerpo([[-.045, -.012, .034, .046, 3], [0, .004, .040, .05, 3], [.032, -.016, .03, .046, 3]], M.gua, 4, 16)); for (let i = 0; i < 4; i++) { const z = (i - 1.5) * .023; mano.add(tubo([V(.025, .018, z), V(.036, -.006, z), V(.016, -.026, z), V(-.012, -.02, z)], .0112, off ? AC : M.gua, 10, 7)); if (pis) mano.add(esf(.018, .034, z, .015, .010, .0095, AC, 8)); } if (off) mano.add(esf(-.012, .038, 0, .026, .007, .034, AC, 12)); if (pis) mano.add(esf(-.020, .037, 0, .018, .006, .030, BL, 12)); part['h' + s] = fusiona(mano);
    const pie = new T.Group(), g = off ? 1.14 : 1; pie.add(cuerpo([[-.085, -.045, .02, .036 * g, 3], [-.03, -.05, .05, .042 * g, 2.8], [.06, -.05, .02 * g, .046 * g, 2.8], [.14, -.047, -.004, .044 * g, 2.8], [.185, -.04, -.015, .025, 2.4]], M.bota, 4, 18));
    if (off) pie.add(cuerpo([[-.095, -.064, -.040, .042, 4], [.0, -.064, -.042, .048, 4], [.13, -.062, -.042, .052, 4], [.198, -.052, -.036, .030, 3]], HU, 3, 16), cuerpo([[.135, -.044, .004, .050, 2.8], [.18, -.042, -.008, .038, 2.6], [.20, -.036, -.018, .020, 2.4]], BL, 3, 14), esf(.02, .012, s * .044, .040, .018, .010, AC, 10)); if (pis) pie.add(esf(.135, -.026, s * .040, .034, .013, .012, HU, 10), esf(-.07, -.010, 0, .024, .032, .034, AC, 12), esf(.06, .012, 0, .046, .014, .034, AC, 12)); part['f' + s] = fusiona(pie);
    for (const k of 'mpbahf') { const o = part[k + s]; o.traverse(q => q.castShadow = true); G.add(o); }
  }
  const tmp = V(0, 0), ex = V(0, 0), ez = V(0, 0), mt = new T.Matrix4();
  // de a hacia b, con el lado +x hacia donde dobla
  const pon = (o, a, b, p) => { o.position.copy(a); tmp.copy(b).sub(a).normalize(); ex.copy(p).addScaledVector(tmp, -p.dot(tmp)).normalize(); ez.crossVectors(ex, tmp); o.quaternion.setFromRotationMatrix(mt.makeBasis(ex, tmp, ez)); };
  const codo = (a, b, l1, l2, pol) => { const d = b.clone().sub(a), l = Math.min(d.length(), (l1 + l2) * .999); d.normalize(); const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = pol.clone().addScaledVector(d, -pol.dot(d)).normalize(); const c = a.clone().addScaledVector(d, x).addScaledVector(p, h); c.p = p; return c; };
  // pose: moto, giro del manubrio, inclinación del tronco (adelante y de lado), giro de la cabeza, parado
  G.userData.pose = (moto, { giro = 0, adel = .42, lado = 0, mira = 0, incl = 0, rodilla = 0, parado = 0, pata = 0 }) => {
    const u = moto.userData, cad = u.cadera.clone(); { const x = cad.x + parado * .10, y = cad.y + parado * .20; for (const s of [1, -1]) { const g = V(0, 0).copy(u.puno(s)).sub(u.cab).applyAxisAngle(u.manubrio || u.eje, giro).add(u.cab); for (let i = 0; i < 12; i++) { const a = adel + u.adel + parado * .3; if (Math.hypot(g.x - .045 - x - .455 * Math.sin(a), g.y + .03 - y - .455 * Math.cos(a), g.z - s * .185 - lado * .3) < .572) break; adel += .035; } } } // se agacha lo que haga falta para llegar al manubrio
    cad.y += parado * .20; cad.x += parado * .10; cad.z += lado * .10; tronco.position.copy(cad); tronco.rotation.set(lado * .55, 0, -adel - u.adel - parado * .30, 'YXZ'); cabeza.rotation.set(-incl * .55 - lado * .35, -mira, (adel + u.adel) * .85 + parado * .3, 'YXZ'); tronco.updateMatrix();
    for (const s of [1, -1]) {
      const g = u.puno(s), v = g.clone().sub(u.cab).applyAxisAngle(u.manubrio || u.eje, giro).add(u.cab); const ho = V(0, .455, s * .185).applyMatrix4(tronco.matrix), mu = v.clone().add(V(-.045, .03, 0)), co = codo(ho, mu, L.brazo, L.ante, V(-.25, (off ? -.08 : -.35) + parado * .5, s * .9)); pon(part['b' + s], ho, co, co.p); pon(part['a' + s], co, mu, co.p); const h = part['h' + s]; h.position.copy(v).add(V(-.008, .012, 0)); h.rotation.set(0, giro, -.25);
      const ca = cad.clone().add(V(0, -.02, s * .085)), pi = u.pies(s); if (pata && s === -1 && !u.m.quad) pi.set(.62, .06, -.40); const to = pi.clone().add(V(-.045, .075, 0)), ro = codo(ca, to, L.muslo, L.pierna, V(1, .25 - .25 * Math.max(0, rodilla * s), s * (.16 + 1.15 * Math.max(0, rodilla * s)))); pon(part['m' + s], ca, ro, ro.p); pon(part['p' + s], ro, to, ro.p); part['f' + s].position.copy(pi).add(V(-.02, .045, 0)); part['f' + s].rotation.set(0, -s * .12, pata && s === -1 && !u.m.quad ? .04 : -.05);
    }
  };
  // dónde quedan las coyunturas (para soltarlo al caer) y cómo acomodarlo por ellas: el orden de los puntos está en realismo.js
  const Hu = Array.from({ length: 13 }, () => V(0, 0)), B1 = V(0, 0), B2 = V(0, 0), B3 = V(0, 0), B4 = V(0, 0), gq = new T.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2), pq = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI);
  G.userData.huesos = () => { G.updateMatrixWorld(true); const q = (o, x, y, z, i) => o.localToWorld(Hu[i].set(x, y, z)); [1, -1].forEach((s, i) => { q(tronco, 0, -.02, s * .085, i); q(tronco, 0, .455, s * .185, 2 + i); q(part['a' + s], 0, 0, 0, 5 + i); q(part['a' + s], 0, L.ante, 0, 7 + i); q(part['p' + s], 0, 0, 0, 9 + i); q(part['p' + s], 0, L.pierna, 0, 11 + i); }); q(tronco, 0, .67, 0, 4); return Hu; };
  G.userData.tira = P => { B1.addVectors(P[0], P[1]).multiplyScalar(.5); B2.addVectors(P[2], P[3]).multiplyScalar(.5).sub(B1).normalize(); B3.subVectors(P[2], P[3]); B3.addScaledVector(B2, -B3.dot(B2)).normalize(); B4.crossVectors(B2, B3); tronco.quaternion.setFromRotationMatrix(mt.makeBasis(B4, B2, B3)); tronco.position.copy(B1).addScaledVector(B2, .02); const at = B4.clone(); cabeza.rotation.set(0, 0, .12); cabeza.visible = true;
    const polo = (a, c, b, sg) => { const p = c.clone().multiplyScalar(2).sub(a).sub(b); if (p.lengthSq() < .0016) p.copy(at).multiplyScalar(sg); return p; };
    [1, -1].forEach((s, i) => { const S = P[2 + i], C = P[5 + i], M = P[7 + i], Q = P[i], R = P[9 + i], T_ = P[11 + i], p1 = polo(S, C, M, -1), p2 = polo(Q, R, T_, 1); pon(part['b' + s], S, C, p1); pon(part['a' + s], C, M, p1); pon(part['m' + s], Q, R, p2); pon(part['p' + s], R, T_, p2); const h = part['h' + s], f = part['f' + s]; h.position.copy(M); h.quaternion.copy(part['a' + s].quaternion).multiply(gq); h.position.add(tmp.set(.035, 0, 0).applyQuaternion(h.quaternion)); f.quaternion.copy(part['p' + s].quaternion).multiply(pq); f.position.copy(T_).add(tmp.set(.02, -.03, 0).applyQuaternion(f.quaternion)); }); };
  G.userData.cabeza = cabeza; G.userData.tronco = tronco; G.userData.bota = () => { G.removeFromParent(); const S = new Set(); G.traverse(o => { o.geometry?.dispose(); if (o.material?.userData.mio) S.add(o.material); }); for (const m of S) { m.map?.dispose(); m.dispose(); } }; return G;
}
