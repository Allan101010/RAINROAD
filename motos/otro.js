// Otras motos con cabeza propia: el rival del mano a mano y la policía de la persecución.
import * as T from 'three';
import { MOTOS, fuerza } from './motos.js';
import { copia } from './trafico.js';
const lim = (v, a, b) => v < a ? a : v > b ? b : v, G = 9.81, k_ = (r, dt) => 1 - Math.exp(-r * dt), mez = (a, b, t) => a + (b - a) * t, cv = m => parseFloat(m.dato.split(' · ')[2]);
export const NIVEL = ['Fácil', 'Normal', 'Difícil'];
// lo más que da cada moto de verdad, con la misma cuenta que la de quien juega
const TOPE = new Map(), topeV = m => { if (!TOPE.has(m)) { let b = 0; for (const c of m.caja) for (let v = 5; v < 110; v += .25) { const r = m.prim * m.fin * c / m.Rt, n = v * r * 9.5493; if (n > m.corte) break; if (fuerza(m, n) * .9 * r >= .565 * m.cda * v * v + (m.peso + 80) * G * .017) b = Math.max(b, v); } TOPE.set(m, b); } return TOPE.get(m); };
// cuerpo: el origen va en el eje de atrás, igual que la moto de quien juega
function cuerpo(m, iCol, ropa, luz) {
  const c = copia(m, iCol, ropa, luz), max = topeV(m), g = new T.Group(); c.g.position.x = m.L / 2; c.g.visible = true; c.detalle(0); g.add(c.g); g.rotation.order = 'YZX';
  const o = { m, g, c, max, x: 0, y: 0, z: 0, psi: 0, v: 0, phi: 0, pit: 0, mar: 1, rpm: m.ral, caido: 0, pot: cv(m) * 735.5 * .84, cda: m.cda, ma: m.peso + 80, tope: 6.2 };
  // acelera o frena hacia la velocidad que quiere, con la fuerza de su motor
  o.anda = (vt, pend, dt) => { const v = o.v; vt = Math.min(vt, o.max); let a = vt > v ? Math.min(o.pot / (o.ma * Math.max(v, 3)), o.tope) - .565 * o.cda * v * v / o.ma - G * pend - .17 : Math.max(-8, (vt - v) * 4); if (vt > v) a = Math.min(a, (vt - v) * 6); o.v = Math.max(0, v + a * dt); o.ax = a; const kr = m.prim * m.fin * m.caja[o.mar - 1] / m.Rt * 9.5493; if (o.v * kr > m.sube * .97 && o.mar < m.caja.length) o.mar++; else if (o.v * kr < m.baja * .9 && o.mar > 1) o.mar--; o.rpm += (Math.max(m.ral, o.v * m.prim * m.fin * m.caja[o.mar - 1] / m.Rt * 9.5493) - o.rpm) * k_(14, dt); for (const e of c.ejes) e.rotation.z -= o.v / c.R * dt; c.rojo.emissiveIntensity = a < -1.5 ? 1.6 : .12; };
  o.pinta = () => { g.position.set(o.x, o.y + .01, o.z); g.rotation.set(m.quad && !o.caido ? -o.phi * .09 : o.phi, o.psi, o.pit); };
  o.caja = (x, z, r) => { const dx = x - o.x, dz = z - o.z; if (dx * dx + dz * dz > 20) return null; const co = Math.cos(o.psi), s = Math.sin(o.psi), u = dx * co - dz * s - m.L / 2, w = dx * s + dz * co, a = m.L / 2 + .3 + r - Math.abs(u), b = .34 + r - Math.abs(w); if (a <= 0 || b <= 0) return null; const f = b < a, e = Math.sign(f ? w : u) || 1; return { q: 'moto', h: f ? b : a, nx: f ? s * e : co * e, nz: f ? co * e : -s * e, vx: co * o.v, vz: -s * o.v, o }; };
  o.luz = (punto, col) => { const q = Math.cos(o.psi), s = Math.sin(o.psi); punto({ x: o.x - .35 * q, y: o.y + .9, z: o.z + .35 * s }, .36, .9, .05, .03); punto({ x: o.x + (m.L + .3) * q, y: o.y + .95, z: o.z - (m.L + .3) * s }, 1.3, 1, .93, .78); col?.(q, s); };
  o.bota = () => { g.removeFromParent(); g.traverse(q => q.geometry?.dispose()); };
  return o;
}
// rival que corre por la vía. riel: { L, p(s, lat) -> {x,y,z,tx,tz}, k(s) }
export function creaRivalVia(m, hab, luz, Q = {}) { // hab: de 0 a 1, qué tan bueno es. Q: fj, fuerza por kilo de quien juega; vm, su moto; col, color; his: en la historia una moto mejor sí da ventaja
  const de = (a, b) => a + (b - a) * hab, ag = de(.42, .98), ga = de(.90, 1.06), fr = de(5, 9), o = cuerpo(m, (Q.col || 1) % m.colores.length, [['#1b1e21', '#d8402f', '#22262b'], ['#eceeec', '#1f3f8f', '#33373c'], ['#3a2f12', '#f2b90f', '#22262b']][Q.col ? Q.col % 3 : Math.random() * 2 | 0], luz);
  // su moto viene preparada o con menos gas para que la carrera se decida manejando; entre mejor sea el rival, más margen
  const fm = cv(m) / o.ma, f = Q.fj ? lim(fm, Q.fj * (Q.his ? de(.72, .92) : de(.84, 1.02)), Q.fj * de(1.0, 1.22)) / fm : 1, P0 = o.pot * f * ga, atr = de(.93, 1); o.pot = P0; if (Q.vm) o.max = Math.max(topeV(m) * Math.min(1, f ** .33), topeV(Q.vm) * (Q.his ? de(.80, .98) : de(.88, 1.03))); Object.assign(o, { s: 0, lat: -1.3, la: 1.4, rec: 0 });
  o.paso = (dt, R, J, TF, va) => { // J: { s, lat, v } de quien juega; va: ya dieron la salida
    const fuera = o.s < 3 || o.s > R.L - 4; if (!va) { o.v = 0; o.rpm = m.corte * (.42 + .12 * Math.sin(performance.now() / 110)); } else {
      let vt = 90; if (!fuera || R.cerr) for (let d = 0; d < o.v * o.v / 9 + 24; d += 4) { const k = Math.abs(R.k(o.s + d)); if (k > .0015) vt = Math.min(vt, Math.sqrt(ag * (R.mu || 1) * G / k + 2 * fr * d)); } else vt = 22;
      if (R.tope) vt = Math.min(vt, R.tope); const dif = o.s - J.s; if (dif > 90) vt *= atr; // solo los más flojos aflojan al ir muy adelante
      if (dif < -50) { vt *= 1 + .05 * hab; o.pot = P0 * 1.12; } else o.pot = P0;
      const a = !fuera && TF.delante(o.s + 2, o.lat, 1); let la = R.lat ?? o.la0 ?? 1.4; if (a && a.g < 12 + o.v * 1.6) { const li = !TF.act.some(q => q.d < 0 && q.s > o.s - 6 && q.s < o.s + 46 + o.v * 3.6); if (li && a.v < o.v + 4) o.reb = 1.6; else if (!(o.reb > 0)) vt = Math.min(vt, Math.sqrt(Math.max(0, a.v) ** 2 + 2 * 6 * Math.max(0, a.g - 2.5))); } if (o.reb > 0) { o.reb -= dt; la = -1.35; }
      // si viene alguien de frente se quita; si tiene un carro al lado, se queda en la raya entre los dos
      let ap = 2.2; for (const q of TF.act) { const u = q.s - o.s; if (q.d > 0 || u < -3 || u > (o.v + q.v) * 2.6 + 16 || Math.min(o.lat, la) > q.lat + q.W / 2 + .5) continue; const l = TF.act.find(w => w.d > 0 && Math.abs(w.s - o.s - 1) < w.L / 2 + 3.5 && w.lat - w.W / 2 < o.lat + 2.4 && o.lat < w.lat); o.reb = 0; la = l ? (q.lat + q.W / 2 + l.lat - l.W / 2) / 2 : Math.max(.7, R.lat ?? 1.4); ap = 4.5; }
      { const u = J.s - o.s, e = J.lat - o.lat; if (u > -2.4 && u < 7 + Math.max(0, o.v - J.v) * 1.4 && Math.abs(J.lat - la) < 1.15) { la = J.lat + (J.lat > (R.lat === undefined ? .2 : 0) ? -1.35 : 1.35); if (u > 1.5 && Math.abs(e) < .9) vt = Math.min(vt, J.v + 1.5); } } o.la += (lim(la, -R.an, R.an) - o.la) * k_(3, dt);
      const p = R.p(o.s), q = R.p(o.s + 3), pend = fuera && !R.cerr ? 0 : lim((q.y - p.y) / 3, -.2, .2); o.anda(vt, pend, dt); const ds = o.v * dt; o.s += ds; o.lat += lim(o.la - o.lat, -1, 1) * Math.min(1, o.v / 6) * ap * dt;
      // nunca se mete dentro de otro: o le queda atrás o le pasa rozando
      for (const q of TF.act) { const me = o.s + m.L / 2, u = q.s - me, l = o.lat - q.lat, a = q.L / 2 + m.L / 2 + .35, b = q.W / 2 + .42; if (Math.abs(u) >= a || Math.abs(l) >= b) continue; if (q.d < 0 || a - Math.abs(u) > (b - Math.abs(l)) * 1.5) o.lat = q.lat + b * (q.d < 0 ? 1 : Math.sign(l) || -1); else if (u > 0) { o.s = q.s - a - m.L / 2; o.v = Math.min(o.v, q.v); } else q.v = Math.min(q.v, o.v); } }
    const A = R.p(o.s, o.lat), B = R.p(o.s + m.L, o.lat), psi = Math.atan2(-(B.z - A.z), B.x - A.x); o.x = A.x; o.y = A.y; o.z = A.z; o.psi = psi; o.pit = Math.atan2(B.y - A.y, m.L); o.phi += (lim(Math.atan(o.v * o.v / G * R.k(o.s)) + (o.la - o.lat) * .12 * Math.min(1, o.v / 8), -.8, .8) - o.phi) * k_(6, dt); o.g.visible = !fuera || !!R.cerr; o.pinta(); };
  return o;
}
const PM = () => MOTOS.find(m => m.id === 't700'), SUELTA = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); };
// persecución: la policía sigue la huella de quien juega. mundo: { alto(x,z), suelo(x,z) tipo, topa(x,z,r), punto(s,lat), L, TF }
export function creaPersecucion(E, mia, nivel) {
  const m = PM(), iCol = m.colores.findIndex(c => c.pol), act = [], H = []; let fin = 0, pre = 0, es = 0, t = 0, prox = 0, sir = 0; const tx = SUELTA(), fm = cv(mia) / (mia.peso + 80), P = { act, H, get pre() { return pre; }, get es() { return es; }, get t() { return t; }, cerca: 999, vistos: 0, abajo: 0, metros: 0 };
  const nuevo = () => { const o = cuerpo(m, iCol, ['#f2f3f2', '#1c3f8c', '#1d2a44']), ag = [.38, .48, .60][nivel]; o.pot = Math.min(.34, Math.max(.13, fm * [.88, .98, 1.1][nivel])) * o.ma * 735.5 * .84; o.ag = ag; o.lat = (act.length % 2 ? 1 : -1) * (.5 + .3 * act.length); o.luces = ['#2f6bff', '#ff2a22'].map((c, i) => { const q = new T.Sprite(new T.SpriteMaterial({ map: tx, color: c, blending: T.AdditiveBlending, transparent: true, depthWrite: false })); q.position.set(.1, 1.32, i ? .22 : -.22); q.scale.setScalar(.8); o.g.add(q); return q; }); E.add(o.g); act.push(o); P.vistos++; return o; };
  const quita = o => { o.bota(); act.splice(act.indexOf(o), 1); };
  P.arranca = S => { H.push({ x: S.x - Math.cos(S.psi) * 40, z: S.z + Math.sin(S.psi) * 40, u: 0 }); for (let i = 1; i <= 20; i++) H.push({ x: S.x - Math.cos(S.psi) * (40 - i * 2), z: S.z + Math.sin(S.psi) * (40 - i * 2), u: i * 2 }); const o = nuevo(); o.u = 6; o.est = 'sigue'; o.x = H[0].x; o.z = H[0].z; o.psi = S.psi; o.v = 0; o.espera = 1.6; };
  const en = u => { let i = lim(Math.round((u - H[0].u) / 2), 0, H.length - 2); while (i > 0 && H[i].u > u) i--; while (i < H.length - 2 && H[i + 1].u <= u) i++; const a = H[i], b = H[i + 1], f = lim((u - a.u) / (b.u - a.u || 1), 0, 1); return { x: mez(a.x, b.x, f), z: mez(a.z, b.z, f), i }; };
  P.caja = (x, z, r) => { for (const o of act) { if (o.caido) continue; const c = o.caja(x, z, r); if (c) return c; } return null; };
  P.paso = (dt, S, Q) => { // devuelve 'atrapado', 'libre' o nada
    if (fin) return; t += dt; const u0 = H.at(-1), d0 = Math.hypot(S.x - u0.x, S.z - u0.z); if (d0 > 2) { H.push({ x: S.x, z: S.z, u: u0.u + d0 }); P.metros += d0; if (H.length > 900) H.splice(0, 200); } const U = H.at(-1).u; let min = 999;
    for (const o of act.slice()) {
      const dx = S.x - o.x, dz = S.z - o.z, d = Math.hypot(dx, dz);
      if (o.est === 'espera') { o.dm = Math.min(o.dm ?? 999, d); if (d < 85 && d > o.dm + 1.5) { o.est = 'sigue'; o.u = Math.max(H[0].u + 1, U - d - 2); o.giro = 1; } else if (d > 420) { quita(o); continue; } o.y = Q.alto(o.x, o.z); o.pinta(); }
      else if (o.caido) { o.caido += dt; o.v *= Math.exp(-2.4 * dt); o.x += Math.cos(o.psi) * o.v * dt; o.z -= Math.sin(o.psi) * o.v * dt; o.phi += (1.3 * o.lado - o.phi) * k_(6, dt); o.y = Q.alto(o.x, o.z); o.pinta(); if (o.caido > 6 && d > 60) { quita(o); continue; } }
      else { min = Math.min(min, d); if (o.espera > 0) o.espera -= dt;
        // si la huella da la vuelta y pasa otra vez cerca, corta camino
        if ((o.cor = (o.cor || 0) - dt) < 0) { o.cor = .4; for (let i = H.length - 1; i > 0 && H[i].u > o.u + 14; i--) if ((H[i].x - o.x) ** 2 + (H[i].z - o.z) ** 2 < 16) { o.u = H[i].u; break; } }
        const gap = U - o.u; o.ro = (o.ro || 0) + dt; const can = 1 - .16 * lim((o.ro - [35, 55, 90][nivel]) / 30, 0, 1); let vt = 75; const ti = Q.suelo(o.x, o.z), mj = Q.moj[ti] ?? 1; for (let q = 2; q < Math.min(gap, o.v * o.v / 12 + 16); q += 4) { const a = en(o.u + q - 3), b = en(o.u + q), c = en(o.u + q + 3), g = Math.abs(Math.atan2((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x), (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z))) / 3; if (g > .004) vt = Math.min(vt, Math.sqrt(o.ag * mj * G / g + 2 * 6 * mj * q)); }
        if (ti === 2) vt = Math.min(vt, 15); else if (ti) vt = Math.min(vt, 22); const de = .6 + act.indexOf(o) * 2.6; if (gap < 26) vt = Math.min(vt, Math.max(0, S.v + (gap - de) * .9)); if (o.espera > 0) vt = 0; if (S.caida && gap < 7) vt = 0;
        const p = en(o.u), q = en(o.u + 3.2), te = Math.atan2(-(q.z - p.z), q.x - p.x), h = Math.cos(te), s = -Math.sin(te); let lat = o.lat; for (const c of act) if (c !== o && !c.caido && c.est === 'sigue' && Math.abs(c.u - o.u) < 3 && Math.sign(c.lat) === Math.sign(lat)) lat = -lat; const tp = Q.topa(o.x + Math.cos(o.psi) * (2.2 + o.v * .25), o.z - Math.sin(o.psi) * (2.2 + o.v * .25), .55); if (tp) { o.des = lim((o.des || 0) + (tp.nx * -s + tp.nz * h) * 9 * dt, -2, 2); vt = Math.min(vt, 9 + (tp.o ? Math.max(0, tp.o.v * .6) : 0)); } else o.des = (o.des || 0) * Math.exp(-1.2 * dt);
        o.anda(vt * can, 0, dt); o.u = Math.min(o.u + o.v * dt, U - .3); const l = lat * (gap < 9 ? 1.5 : 1) + o.des, X = p.x - s * l, Z = p.z + h * l, k = k_(o.nue ? 9 : 99, dt); o.nue = 1; o.x += (X - o.x) * k; o.z += (Z - o.z) * k; const dp = Math.atan2(Math.sin(te - o.psi), Math.cos(te - o.psi)); o.psi += dp * k_(7, dt); o.phi += (lim(-dp * o.v * .11, -.75, .75) - o.phi) * k_(6, dt); const ya = Q.alto(o.x, o.z), yb = Q.alto(o.x + Math.cos(o.psi) * m.L, o.z - Math.sin(o.psi) * m.L); o.y = o.y ? o.y + (ya - o.y) * k_(18, dt) : ya; o.pit += (lim(Math.atan2(yb - ya, m.L), -.5, .5) - o.pit) * k_(12, dt); o.pinta();
        const c = o.v > 9 && Q.topa(o.x + Math.cos(o.psi) * m.L, o.z - Math.sin(o.psi) * m.L, .12); if (c && c.q !== 'mata' && c.q !== 'cerca') { const vn = -((Math.cos(o.psi) * o.v - (c.vx || 0)) * c.nx + (-Math.sin(o.psi) * o.v - (c.vz || 0)) * c.nz); if (vn > 7) { o.caido = .01; o.lado = Math.random() < .5 ? 1 : -1; o.v *= .5; P.abajo++; P.cayo = 1; } } }
      const on = Math.sin(t * 15 + act.indexOf(o)) > 0; o.luces[0].visible = on; o.luces[1].visible = !on; o.c.detalle(d);
    }
    P.cerca = min; const sig = act.filter(o => o.est === 'sigue' && !o.caido).length; if (S.caida && min < 60) pre += dt / 2; else if (min < 7 && S.v < 8) pre += dt / 2.4; else if (min < 5) pre += dt / [15, 11, 8][nivel]; else pre = Math.max(0, pre - dt / 3.5); pre = Math.min(1, pre);
    const lejos = min > 110, listo = t > 30; es = lim(es + (lejos && listo ? dt / 11 : min > 80 && listo ? dt / 30 : -dt / 4), 0, 1);
    // refuerzos: esperan más adelante, a la orilla de la vía
    prox -= dt; const tot = Math.min(1 + nivel + Math.floor(t / 35), 2 + nivel); if (t > 9 && prox <= 0 && act.length < tot) { prox = 14; const s = S.q.s + Q.dir * (170 + Math.random() * 90); if (S.q.d < 14 && s > 30 && s < Q.L - 30) { const p = Q.punto(s, -Q.dir * (Q.an - .35)), o = nuevo(); o.est = 'espera'; o.x = p.x; o.z = p.z; o.psi = Math.atan2(-p.tz * Q.dir, p.tx * Q.dir) - .5; } else if (act.length) { const o = nuevo(); o.est = 'sigue'; o.u = Math.max(H[0].u + 2, U - 120); { const p = en(o.u); o.x = p.x; o.z = p.z; } o.v = S.v; } }
    if (!sig && !act.some(o => o.est === 'espera') && t > 12 && prox > 4) prox = 4;
    if (pre >= 1) return fin = 'atrapado'; if (es >= 1) return fin = 'libre'; };
  P.mueve = (dx, dz) => { for (const o of act) { o.x += dx; o.z += dz; } for (const h of H) { h.x += dx; h.z += dz; } };
  P.luces = punto => { for (const o of act) { const on = o.luces[0].visible; o.luz(punto); punto({ x: o.x, y: o.y + 1.35, z: o.z }, 2.6, on ? .12 : 1, on ? .32 : .08, on ? 1 : .06); } };
  P.bota = () => { for (const o of act.slice()) quita(o); tx.dispose(); };
  return P;
}
