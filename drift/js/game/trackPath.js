// Geometría de pista (pura): spline cerrada, consultas de superficie/altura, muros y zonas.
// La usa la física (superficie, altura, colisiones) y la parte visual (mallas).

const CELL = 12;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export class TrackPath {
  constructor(def) {
    this.def = def;
    this.width = def.width;
    this.samples = [];
    this.pads = (def.pads || []).map(p => ({ ...p, c: Math.cos(p.rot || 0), s: Math.sin(p.rot || 0) }));
    if (def.points && def.points.length >= 4) this.buildSpline(def.points, def.closed !== false);
    this.buildGrid();
    this.buildWalls();
    this.buildZones();
  }

  buildSpline(pts, closed) {
    const n = pts.length;
    const get = i => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    const raw = [];
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const a = get(i - 1), b = get(i), c = get(i + 1), d = get(i + 2);
      const len = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const steps = Math.max(2, Math.ceil(len / 1.5));
      for (let k = 0; k < steps; k++) {
        const t = k / steps;
        raw.push([catmull(a[0], b[0], c[0], d[0], t), catmull(a[1], b[1], c[1], d[1], t), catmull(a[2] || 0, b[2] || 0, c[2] || 0, d[2] || 0, t)]);
      }
    }
    if (!closed) raw.push([...pts[n - 1]]);
    // re-muestreo a espaciado uniforme (~2 m)
    const out = [];
    let acc = 0;
    out.push(raw[0]);
    const step = 2;
    for (let i = 1; i < raw.length + (closed ? 1 : 0); i++) {
      const p = raw[(i - 1) % raw.length], q = raw[i % raw.length];
      let segLen = Math.hypot(q[0] - p[0], q[1] - p[1]);
      let start = 0;
      while (acc + segLen - start >= step) {
        const t = (start + step - acc) / segLen;
        const np = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
        out.push(np);
        start = start + step - acc;
        acc = 0;
      }
      acc += segLen - start;
    }
    if (closed && Math.hypot(out[out.length - 1][0] - out[0][0], out[out.length - 1][1] - out[0][1]) < 1) out.pop();
    this.closed = closed;
    const N = out.length;
    let s = 0;
    for (let i = 0; i < N; i++) {
      const p = out[i];
      const prev = out[closed ? (i - 1 + N) % N : Math.max(0, i - 1)];
      const next = out[closed ? (i + 1) % N : Math.min(N - 1, i + 1)];
      let tx = next[0] - prev[0], tz = next[1] - prev[1];
      const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      if (i > 0) s += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]);
      this.samples.push({ x: p[0], z: p[1], y: p[2], tx, tz, lx: tz, lz: -tx, s, w: this.width, curv: 0 });
    }
    this.length = s + (closed ? Math.hypot(out[0][0] - out[N - 1][0], out[0][1] - out[N - 1][1]) : 0);
    // curvatura (para bordillos y zonas)
    for (let i = 0; i < N; i++) {
      const a = this.samples[closed ? (i - 3 + N) % N : Math.max(0, i - 3)], b = this.samples[closed ? (i + 3) % N : Math.min(N - 1, i + 3)];
      const ang = Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz);
      this.samples[i].curv = ang / 12; // rad por metro aprox (+ = gira a la derecha)
    }
  }

  buildGrid() {
    this.grid = new Map();
    this.samples.forEach((p, i) => {
      const key = this.key(p.x, p.z);
      if (!this.grid.has(key)) this.grid.set(key, []);
      this.grid.get(key).push(i);
    });
  }

  key(x, z) { return Math.floor(x / CELL) * 100003 + Math.floor(z / CELL); }

  // Muestra más cercana (búsqueda en celdas vecinas; si no hay, búsqueda completa).
  nearest(x, z, hint) {
    let best = -1, bd = Infinity;
    if (hint != null && this.samples.length) {
      // búsqueda local alrededor de la pista anterior (rápida y estable en cruces)
      const N = this.samples.length;
      for (let k = -12; k <= 12; k++) {
        const i = this.closed ? (hint + k + N) % N : Math.max(0, Math.min(N - 1, hint + k));
        const p = this.samples[i];
        const d = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      if (bd < (this.width * 1.5) ** 2) return best;
    }
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let r = 0; r <= 3 && best < 0; r++) {
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
        if (r && Math.abs(i) !== r && Math.abs(j) !== r) continue;
        const list = this.grid.get((cx + i) * 100003 + (cz + j));
        if (!list) continue;
        for (const idx of list) {
          const p = this.samples[idx];
          const d = (p.x - x) ** 2 + (p.z - z) ** 2;
          if (d < bd) { bd = d; best = idx; }
        }
      }
    }
    if (best < 0) {
      this.samples.forEach((p, idx) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = idx; } });
    }
    return best;
  }

  // Desplazamiento lateral respecto al centro (positivo = izquierda) y altura interpolada.
  project(x, z, hint) {
    if (!this.samples.length) return null;
    const i = this.nearest(x, z, hint);
    const p = this.samples[i];
    const dx = x - p.x, dz = z - p.z;
    const lat = dx * p.lx + dz * p.lz;
    const lon = dx * p.tx + dz * p.tz;
    const N = this.samples.length;
    const j = lon >= 0 ? (this.closed ? (i + 1) % N : Math.min(N - 1, i + 1)) : (this.closed ? (i - 1 + N) % N : Math.max(0, i - 1));
    const q = this.samples[j];
    const t = Math.min(1, Math.abs(lon) / 2);
    const y = p.y + (q.y - p.y) * t;
    return { i, lat, lon, y, s: p.s + lon, sample: p };
  }

  padAt(x, z) {
    for (const p of this.pads) {
      const dx = x - p.x, dz = z - p.z;
      const lx = dx * p.c - dz * p.s, lz = dx * p.s + dz * p.c;
      if (Math.abs(lx) <= p.w / 2 && Math.abs(lz) <= p.l / 2) return p;
    }
    return null;
  }

  surfaceAt(x, z, hint) {
    const pad = this.padAt(x, z);
    if (pad) return pad.surface || 'asphalt';
    const pr = this.project(x, z, hint);
    if (!pr) return this.def.offroad || 'grass';
    const a = Math.abs(pr.lat), hw = pr.sample.w / 2;
    if (a <= hw) return this.def.surface || 'asphalt';
    if (a <= hw + 1.2 && pr.sample.curb) return 'curb';
    return this.def.offroad || 'grass';
  }

  heightAt(x, z, hint) {
    if (this.def.flat) return 0;
    const pad = this.padAt(x, z);
    if (pad) return pad.y || 0;
    const pr = this.project(x, z, hint);
    return pr ? pr.y : 0;
  }

  // Muros: segmentos de una cara con normal hacia la zona transitable.
  buildWalls() {
    const segs = [];
    const def = this.def;
    const N = this.samples.length;
    const off = def.wallOffset ?? 3.5;
    if (N && def.walls !== false) {
      // marca de bordillos en curvas
      for (let i = 0; i < N; i++) this.samples[i].curb = Math.abs(this.samples[i].curv) > 0.012;
      for (const side of [1, -1]) {
        const pts = this.samples.map(p => {
          const d = p.w / 2 + off;
          return { x: p.x + p.lx * d * side, z: p.z + p.lz * d * side, y: p.y };
        });
        const count = this.closed ? N : N - 1;
        for (let i = 0; i < count; i++) {
          const a = pts[i], b = pts[(i + 1) % N];
          const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
          if (this.padAt(mx, mz)) continue;
          // si el muro cae dentro del asfalto de otra parte de la pista (cruces cercanos), se omite
          const pr = this.project(mx, mz);
          if (pr && Math.abs(pr.lat) < pr.sample.w / 2 + 0.5 && Math.abs(pr.i - i) > 10) continue;
          // interior de curvas muy cerradas: el muro se doblaría sobre sí mismo
          const p = this.samples[i];
          const pa = this.project(a.x, a.z, i);
          if (pa && Math.abs(pa.lat) < p.w / 2 + off - 0.6) continue;
          segs.push(this.seg(a.x, a.z, b.x, b.z, -p.lx * side, -p.lz * side, a.y, side > 0 ? 'L' : 'R'));
        }
      }
    }
    for (const pad of this.pads) {
      if (!pad.walls) continue;
      const hw = pad.w / 2, hl = pad.l / 2;
      const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([a, b]) => [pad.x + a * pad.c + b * pad.s, pad.z - a * pad.s + b * pad.c]);
      for (let k = 0; k < 4; k++) {
        const a = corners[k], b = corners[(k + 1) % 4];
        const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        let nx = pad.x - mx, nz = pad.z - mz; const nl = Math.hypot(nx, nz); nx /= nl; nz /= nl;
        // tramos de muro, dejando huecos donde entra la pista
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const pieces = Math.ceil(len / 4);
        for (let q = 0; q < pieces; q++) {
          const t0 = q / pieces, t1 = (q + 1) / pieces;
          const x0 = a[0] + (b[0] - a[0]) * t0, z0 = a[1] + (b[1] - a[1]) * t0;
          const x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1;
          const pr = N ? this.project((x0 + x1) / 2, (z0 + z1) / 2) : null;
          if (pr && Math.abs(pr.lat) < pr.sample.w / 2 + 2) continue;
          segs.push(this.seg(x0, z0, x1, z1, nx, nz, pad.y || 0, 'pad'));
        }
      }
    }
    for (const o of def.obstacles || []) {
      // obstáculos rectangulares (contenedores, columnas): normales hacia afuera
      const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0);
      const hw = o.w / 2, hl = o.l / 2;
      const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([a, b]) => [o.x + a * c + b * s, o.z - a * s + b * c]);
      for (let k = 0; k < 4; k++) {
        const a = corners[k], b = corners[(k + 1) % 4];
        let nx = (a[0] + b[0]) / 2 - o.x, nz = (a[1] + b[1]) / 2 - o.z; const nl = Math.hypot(nx, nz); nx /= nl; nz /= nl;
        segs.push(this.seg(a[0], a[1], b[0], b[1], nx, nz, 0, 'obstacle'));
      }
    }
    this.walls = segs;
    this.wallGrid = new Map();
    segs.forEach((w, idx) => {
      const minx = Math.floor(Math.min(w.ax, w.bx) / CELL), maxx = Math.floor(Math.max(w.ax, w.bx) / CELL);
      const minz = Math.floor(Math.min(w.az, w.bz) / CELL), maxz = Math.floor(Math.max(w.az, w.bz) / CELL);
      for (let i = minx; i <= maxx; i++) for (let j = minz; j <= maxz; j++) {
        const k = i * 100003 + j;
        if (!this.wallGrid.has(k)) this.wallGrid.set(k, []);
        this.wallGrid.get(k).push(idx);
      }
    });
  }

  seg(ax, az, bx, bz, nx, nz, y, kind) {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
    return { ax, az, bx, bz, nx, nz, dx: dx / len, dz: dz / len, len, y, kind };
  }

  wallsNear(x, z) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    const out = new Set();
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const l = this.wallGrid.get((cx + i) * 100003 + (cz + j));
      if (l) for (const k of l) out.add(k);
    }
    return [...out].map(k => this.walls[k]);
  }

  // Distancia al muro más cercano (para el bono de proximidad).
  wallDistance(x, z) {
    let best = Infinity;
    for (const w of this.wallsNear(x, z)) {
      const t = Math.max(0, Math.min(w.len, (x - w.ax) * w.dx + (z - w.az) * w.dz));
      const px = w.ax + w.dx * t, pz = w.az + w.dz * t;
      best = Math.min(best, Math.hypot(x - px, z - pz));
    }
    return best;
  }

  // Zonas de puntuación (clipping): exterior de las curvas marcadas.
  buildZones() {
    this.zones = [];
    const N = this.samples.length;
    if (!N) { this.zones = (this.def.zones || []).map(z => ({ ...z })); return; }
    if (this.def.autoZones === false) return;
    // agrupa tramos de curvatura alta
    let i = 0;
    const visited = new Array(N).fill(false);
    while (i < N) {
      if (!visited[i] && Math.abs(this.samples[i].curv) > 0.018) {
        let j = i; let sum = 0;
        while (j < N && Math.abs(this.samples[j].curv) > 0.012 && Math.sign(this.samples[j].curv) === Math.sign(this.samples[i].curv)) { visited[j] = true; sum += this.samples[j].curv; j++; }
        if (j - i >= 6) {
          const mid = Math.floor((i + j) / 2);
          const p = this.samples[mid];
          const outer = p.curv > 0 ? 1 : -1; // curva a la derecha → exterior a la izquierda
          const d = p.w / 2 - 1.5;
          this.zones.push({ i0: i, i1: j, x: p.x + p.lx * d * outer, z: p.z + p.lz * d * outer, r: Math.min(14, 5 + (j - i) * 0.4), side: outer, kind: 'outer' });
        }
        i = j;
      } else i++;
    }
  }

  zoneFactor(x, z) {
    let f = 0;
    for (const zn of this.zones) {
      const d = Math.hypot(x - zn.x, z - zn.z);
      if (d < zn.r) f = Math.max(f, 1 - d / zn.r);
    }
    return f;
  }

  // Punto y rumbo de salida (en la muestra startIndex, mirando hacia adelante).
  startPose(slot = 0) {
    if (this.def.start) {
      const s = this.def.start;
      return { x: s.x + (slot % 2) * 6 - 3 * (slot ? 1 : 0), z: s.z - Math.floor(slot / 2) * 9, heading: s.heading || 0 };
    }
    const N = this.samples.length;
    const back = Math.floor(slot / 2) * 5 + 2;
    const i = ((this.def.startIndex || 0) - back + N) % N;
    const p = this.samples[i];
    const side = slot % 2 === 0 ? 1 : -1;
    const lat = this.width > 10 ? side * 3 : side * 1.8;
    return { x: p.x + p.lx * lat, z: p.z + p.lz * lat, heading: Math.atan2(p.tx, p.tz), i };
  }
}

// Colisión auto–muros. Devuelve la velocidad de impacto mayor (m/s) y el punto.
export function collideCar(veh, track, halfL, halfW) {
  const fx = Math.sin(veh.heading), fz = Math.cos(veh.heading);
  const lx = fz, lz = -fx;
  const pts = [];
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1], [0.5, 1], [0.5, -1], [-0.5, 1], [-0.5, -1]]) {
    pts.push([veh.x + fx * halfL * a + lx * halfW * b, veh.z + fz * halfL * a + lz * halfW * b]);
  }
  const walls = track.wallsNear(veh.x, veh.z);
  let impact = 0, hit = null;
  for (const w of walls) {
    for (const [px, pz] of pts) {
      const rx = px - w.ax, rz = pz - w.az;
      const t = rx * w.dx + rz * w.dz;
      if (t < -0.05 || t > w.len + 0.05) continue;
      const d = rx * w.nx + rz * w.nz; // distancia con signo (positivo = lado bueno)
      if (d >= 0 || d < -1.8) continue;
      // corrección de posición
      veh.x -= w.nx * d; veh.z -= w.nz * d;
      // velocidad del punto
      const ox = px - veh.x, oz = pz - veh.z;
      // v_punto = v + r × p (r en y): (r*oz, -r*ox)
      const vpx = veh.vx + veh.r * oz, vpz = veh.vz - veh.r * ox;
      const vn = vpx * w.nx + vpz * w.nz;
      if (vn >= 0) continue;
      const m = veh.spec.mass, I = veh.Iz;
      const rn = oz * w.nx - ox * w.nz;
      const e = 0.25;
      const J = -(1 + e) * vn / (1 / m + rn * rn / I);
      // fricción tangencial
      const tx = -w.nz, tz = w.nx;
      const vt = vpx * tx + vpz * tz;
      const rt = oz * tx - ox * tz;
      let Jt = -vt / (1 / m + rt * rt / I);
      const mu = 0.35;
      Jt = Math.max(-mu * J, Math.min(mu * J, Jt));
      const ix = w.nx * J + tx * Jt, iz = w.nz * J + tz * Jt;
      veh.vx += ix / m; veh.vz += iz / m;
      veh.r += (oz * ix - ox * iz) / I;
      if (-vn > impact) { impact = -vn; hit = { x: px, z: pz, nx: w.nx, nz: w.nz, kind: w.kind, scrape: Math.abs(vt) }; }
    }
  }
  return { impact, hit };
}
