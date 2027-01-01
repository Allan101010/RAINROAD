// Repetición de lo que se acaba de rodar y cámaras de cine. Guarda por dónde pasó todo y lo vuelve a poner; no simula de nuevo.
import * as T from 'three';
const C = ['x', 'y', 'z', 'psi', 'phi', 'pit', 'th', 'no', 'be', 'cf', 'cr', 'gi', 'v', 'rpm', 'mar', 'gas', 'ax', 'om', 'tipo', 'caida', 'rod', 'rodT', 'aire', 'lado'], N = C.length, PASO = 1 / 15, MAX = 5400, lim = (v, a, b) => Math.min(b, Math.max(a, v)), ENT = new Set(['mar', 'tipo', 'caida', 'aire', 'lado']);
export function creaCintaR() {
  let F = [], t = 0, ult = -1; const q0 = new T.Quaternion(), q1 = new T.Quaternion(), p = new T.Vector3();
  const R = {
    get dura() { return F.length ? F[F.length - 1].t - F[0].t : 0; }, get n() { return F.length; }, limpia() { F = []; t = 0; ult = -1; },
    // objs: los grupos de los demás vehículos; pil: el piloto cuando sale volando
    graba(dt, S, objs, pil) { t += dt; if (t - ult < PASO) return; ult = t; const a = new Float32Array(N); C.forEach((k, i) => { a[i] = +S[k] || 0; }); const O = []; for (const g of objs) if (g.visible && Math.abs(g.position.x - S.x) < 130 && Math.abs(g.position.z - S.z) < 130) O.push([g, Float32Array.of(g.position.x, g.position.y, g.position.z, g.quaternion.x, g.quaternion.y, g.quaternion.z, g.quaternion.w)]); F.push({ t, a, O, p: S.caida ? [...pil.position.toArray(), ...pil.quaternion.toArray()] : null }); if (F.length > MAX) F.splice(0, 300); },
    // pone la moto y los demás como estaban en el segundo u; devuelve dónde iba el piloto si se había caído
    pon(u, S, todos) { const T0 = F[0].t + lim(u, 0, R.dura); let a = 0, b = F.length - 1; while (b - a > 1) { const m = a + b >> 1; F[m].t <= T0 ? a = m : b = m; } const A = F[a], B = F[b], salto = Math.hypot(A.a[0] - B.a[0], A.a[2] - B.a[2]) > 9, k = salto ? 0 : lim((T0 - A.t) / (B.t - A.t || 1), 0, 1); C.forEach((c, i) => { let d = B.a[i] - A.a[i]; if (c === 'psi' || c === 'phi') d = Math.atan2(Math.sin(d), Math.cos(d)); S[c] = ENT.has(c) ? A.a[i] : A.a[i] + d * k; });
      for (const g of todos) g.visible = false; const M = new Map(B.O); for (const [g, v] of A.O) { const w = M.get(g); g.visible = true; g.position.set(v[0], v[1], v[2]); g.quaternion.set(v[3], v[4], v[5], v[6]); if (w && Math.hypot(w[0] - v[0], w[2] - v[2]) < 9) { g.position.lerp(p.set(w[0], w[1], w[2]), k); g.quaternion.slerp(q1.set(w[3], w[4], w[5], w[6]), k); } }
      if (!A.p) return null; const P = B.p && !salto ? B.p : A.p; return { p: new T.Vector3(...A.p).lerp(p.fromArray(P), k), q: q0.fromArray(A.p, 3).slerp(q1.fromArray(P, 3), k).clone() }; },
    objetos() { const s = new Set(); for (const f of F) for (const o of f.O) s.add(o[0]); return s; },
    donde(u) { const T0 = F[0].t + lim(u, 0, R.dura); let i = lim(Math.round(u / PASO), 0, F.length - 1); while (i && F[i].t > T0) i--; while (i < F.length - 1 && F[i + 1].t <= T0) i++; const a = F[i].a; return { x: a[0], y: a[1], z: a[2], psi: a[3] }; },
    // los mejores momentos: el caballito más largo, el salto más largo, la última caída y lo más rápido
    momentos() { const o = [], t0 = F[0]?.t || 0, tr = (f, mi) => { let m = null, i0 = -1; F.forEach((q, i) => { const s = f(q.a); if (s && i0 < 0) i0 = i; if ((!s || i === F.length - 1) && i0 >= 0) { const d = q.t - F[i0].t; if (d >= mi && (!m || d > m[1])) m = [F[i0].t - t0, d]; i0 = -1; } }); return m; }, ix = k => C.indexOf(k), th = ix('th'), ai = ix('aire'), ca = ix('caida'), v = ix('v');
      let m = tr(a => a[th] > .12 && !a[ca], .7); if (m) o.push(['Caballito', m[0]]); m = tr(a => a[ai] > .05, .35); if (m) o.push(['Salto', m[0]]); let c = -1, r = 0, tv = 0; F.forEach((q, i) => { if (q.a[ca] && !(F[i - 1]?.a[ca])) c = q.t - t0; if (q.a[v] > r) { r = q.a[v]; tv = q.t - t0; } }); if (c >= 0) o.push(['Caída', c]); if (r > 8) o.push(['Lo más rápido', tv]); return o; }
  }; return R;
}
// cámaras de cine: a la orilla, de frente, de lado y desde arriba, cambiando sola
const PLANOS = [[0, 6], [1, 4.5], [0, 6], [3, 4.5], [0, 6], [2, 6]];
export function creaCine() {
  let n = 0, t = 99, u0 = -9, fija = new T.Vector3(), la = 1; const c = new T.Vector3(), o = new T.Vector3(), m = new T.Vector3(); let ini = 1;
  return { corta() { t = 99; ini = 1; }, cada(dt, cam, S, cinta, u, W, piso) {
    t += dt; const atras = Math.abs(u - u0) > 1; u0 = u; m.set(S.x + Math.cos(S.psi) * .6, S.y + .8, S.z - Math.sin(S.psi) * .6); const lejos = PLANOS[n][0] === 0 && Math.hypot(fija.x - S.x, fija.z - S.z) > 42;
    if (t > PLANOS[n][1] || atras || lejos) { n = (n + 1) % PLANOS.length; t = 0; ini = 1; if (PLANOS[n][0] === 0) { const q = cinta.donde(u + 2.2); let va = 0; for (const [l, h] of [[4.6, 1.1], [-4.6, 1.1], [3.4, 1.6], [-3.4, 1.6], [2.2, 2.4], [0, 4.2]]) { fija.set(q.x + Math.sin(q.psi) * l * la, 0, q.z + Math.cos(q.psi) * l * la); fija.y = piso(fija.x, fija.z, q.y + 1) + h; if (!W.topa(fija.x, fija.z, .5)) { va = 1; break; } } la = -la; if (!va) { n = (n + 1) % PLANOS.length; } } }
    const k = PLANOS[n][0], fx = Math.cos(S.psi), fz = -Math.sin(S.psi), sx = Math.sin(S.psi), sz = Math.cos(S.psi); if (k === 0) c.copy(fija); else if (k === 1) c.set(S.x + fx * 6 + sx * 1.5, S.y + .75, S.z + fz * 6 + sz * 1.5); else if (k === 3) c.set(S.x + fx * .9 - sx * 3.5, S.y + .7, S.z + fz * .9 - sz * 3.5); else { const a = S.psi + 2.6 + t * .28; c.set(S.x + Math.cos(a) * 8, S.y + 4.2, S.z - Math.sin(a) * 8); }
    if (k) { const s = piso(c.x, c.z, c.y) + .35; if (c.y < s) c.y = s; } if (ini) { cam.position.copy(c); o.copy(m); } else { const q = k ? 1 - Math.exp(-9 * dt) : 1; cam.position.x = c.x; cam.position.z = c.z; cam.position.y += (c.y - cam.position.y) * q; o.x = m.x; o.z = m.z; o.y += (m.y - o.y) * (1 - Math.exp(-10 * dt)); } ini = 0;
    cam.up.set(0, 1, 0); cam.lookAt(o); const d = cam.position.distanceTo(o); cam.fov = k ? 50 : lim(2 * Math.atan(2.6 / d) * 57.3, 11, 62); cam.updateProjectionMatrix();
  } };
}
