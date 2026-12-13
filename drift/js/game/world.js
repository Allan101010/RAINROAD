// Construcción visual de cada mapa: terreno, pista, bordillos, muros, zonas de puntuación,
// línea de salida, escenografía por tema (con instancias para que rinda en el teléfono),
// luces nocturnas falsas (bombillos + charcos de luz) y conos que se pueden tumbar.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import { TrackPath } from './trackPath.js';
import * as TX from './textures.js';

let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const range = (a, b) => a + (b - a) * rnd();

function noise2(x, z) {
  return Math.sin(x * 0.013 + 1.7) * Math.cos(z * 0.011 - 0.6) * 0.6 + Math.sin(x * 0.031 + z * 0.027) * 0.3 + Math.sin(x * 0.07 - z * 0.05) * 0.1;
}

const THEMES = {
  practice: { road: 'circuit', wall: 'tirewall', off: '#4a6b33', lamps: 0, scenery: ['trees', 'billboards'] },
  circuit: { road: 'circuit', wall: 'concrete', off: '#4a6b33', lamps: 0, scenery: ['trees', 'grandstand', 'billboards', 'towers', 'tires'] },
  port: { road: 'circuit', wall: 'blocks', off: '#55585c', lamps: 40, scenery: ['containers', 'cranes', 'water', 'towers'] },
  city: { road: 'city', wall: 'jersey', off: '#4a4c52', lamps: 32, scenery: ['buildings', 'neon', 'sidewalk'] },
  mountain: { road: 'mountain', wall: 'guardrail', off: '#5b6b3a', lamps: 0, scenery: ['pines', 'rocks', 'mountains'] },
  parking: { road: 'circuit', wall: 'parapet', off: '#3a3b3e', lamps: 0, scenery: ['skyline', 'parkingLines', 'pillars', 'roofLamps'] },
  touge: { road: 'touge', wall: 'guardrail', off: '#46552e', lamps: 45, lampStyle: 'lantern', scenery: ['cedars', 'mountains', 'rocks'] },
  industrial: { road: 'circuit', wall: 'concrete', off: '#6a5c48', lamps: 55, scenery: ['warehouses', 'chimneys', 'barrels', 'fences'] },
  speedway: { road: 'circuit', wall: 'armco', off: '#4d7034', lamps: 0, scenery: ['trees', 'grandstand', 'billboards', 'towers', 'pits'] },
};

export class World {
  constructor(def, scene, env, quality) {
    this.def = def; this.scene = scene; this.env = env; this.quality = quality;
    this.theme = THEMES[def.theme] || THEMES.circuit;
    this.track = new TrackPath(def);
    this.group = new THREE.Group();
    scene.add(this.group);
    this.nightMats = []; this.lampPools = null;
    this.disposables = [];
    seed = 1 + def.id.length * 131;
    this.buildGround();
    if (this.track.samples.length) { this.buildRoad(); this.buildCurbs(); this.buildStart(); }
    this.buildPads();
    this.buildWalls();
    this.buildObstacles();
    this.buildZones();
    this.buildScenery();
    this.buildLamps();
    this.buildCones();
    env.nightListeners.push(n => this.setNight(n));
    this.setWet(env.wetness);
  }

  // ---------- consultas para la física ----------
  physicsEnv(vehicleHint) {
    const tr = this.track;
    const h = vehicleHint || { i: null };
    return {
      surfaceAt: (x, z) => tr.surfaceAt(x, z, h.i),
      heightAt: (x, z) => tr.heightAt(x, z, h.i),
      get grip() { return 1; },
    };
  }

  bounds() {
    const xs = [], zs = [];
    for (const s of this.track.samples) { xs.push(s.x); zs.push(s.z); }
    for (const p of this.track.pads) { xs.push(p.x - p.w / 2, p.x + p.w / 2); zs.push(p.z - p.l / 2, p.z + p.l / 2); }
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  }

  add(mesh, { cast = false, receive = false } = {}) {
    mesh.castShadow = cast && this.quality.shadows > 0;
    mesh.receiveShadow = receive && this.quality.shadows > 0;
    this.group.add(mesh);
    return mesh;
  }

  // ---------- terreno ----------
  buildGround() {
    const b = this.bounds();
    const margin = 260;
    const W = b.maxX - b.minX + margin * 2, L = b.maxZ - b.minZ + margin * 2;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const res = this.quality.level > 1 ? 150 : this.quality.level > 0 ? 110 : 70;
    const g = new THREE.PlaneGeometry(W, L, res, res);
    g.rotateX(-Math.PI / 2);
    g.translate(cx, 0, cz);
    const pos = g.attributes.position;
    const tr = this.track;
    const hasPath = tr.samples.length > 0;
    const mountain = ['mountain', 'touge'].includes(this.def.theme);
    const rooftop = this.def.theme === 'parking';
    const baseY = rooftop ? -32 : 0;
    const flatR = (this.def.width || 0) / 2 + (this.def.wallOffset ?? 3) + 4;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      let y = baseY;
      if (hasPath) {
        const pr = tr.project(x, z);
        const d = Math.abs(pr.lat);
        y = pr.y - 0.25;
        const k = THREE.MathUtils.smoothstep(d, flatR, flatR + 40);
        if (mountain) {
          const side = pr.lat > 0 ? 1 : -1;
          y += k * (side * Math.min(60, (d - flatR) * 0.55)) + THREE.MathUtils.smoothstep(d, flatR, flatR + 120) * noise2(x, z) * 18;
        } else {
          y += THREE.MathUtils.smoothstep(d, 70, 240) * (noise2(x, z) * 30 + 12);
        }
      } else if (!rooftop) {
        const dx = Math.max(0, Math.abs(x - cx) - (b.maxX - b.minX) / 2 - 20), dz = Math.max(0, Math.abs(z - cz) - (b.maxZ - b.minZ) / 2 - 20);
        const d = Math.hypot(dx, dz);
        y = -0.05 + THREE.MathUtils.smoothstep(d, 20, 200) * (noise2(x, z) * 25 + 10);
      }
      // nunca cubrir una plataforma
      if (tr.padAt(x, z)) y = Math.min(y, (tr.padAt(x, z).y || 0) - 0.3);
      pos.setY(i, y);
    }
    g.computeVertexNormals();
    const tex = TX.groundTexture(this.theme.off).clone();
    tex.needsUpdate = true; tex.repeat.set(W / 14, L / 14);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.95 });
    this.ground = this.add(new THREE.Mesh(g, mat), { receive: true });
    this.groundMat = mat;
  }

  // ---------- pista ----------
  buildRoad() {
    const S = this.track.samples, N = S.length;
    const closed = this.track.closed;
    const pos = [], uv = [], idx = [];
    const shoulder = (this.def.wallOffset ?? 3) + 0.6;
    const sPos = [], sUv = [], sIdx = [];
    for (let i = 0; i <= N; i++) {
      if (i === N && !closed) break;
      const p = S[i % N];
      const s = i === N ? this.track.length : p.s;
      const hw = p.w / 2;
      pos.push(p.x + p.lx * hw, p.y + 0.02, p.z + p.lz * hw, p.x - p.lx * hw, p.y + 0.02, p.z - p.lz * hw);
      uv.push(0, s / 8, 1, s / 8);
      // banquinas (superficie de escape) hasta el muro
      const ho = hw + shoulder;
      sPos.push(p.x + p.lx * ho, p.y - 0.02, p.z + p.lz * ho, p.x + p.lx * hw, p.y, p.z + p.lz * hw, p.x - p.lx * hw, p.y, p.z - p.lz * hw, p.x - p.lx * ho, p.y - 0.02, p.z - p.lz * ho);
      sUv.push(0, s / 6, shoulder / 6, s / 6, 0, s / 6, shoulder / 6, s / 6);
    }
    const rows = pos.length / 6;
    for (let i = 0; i < rows - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (let i = 0; i < rows - 1; i++) { const a = i * 4, b = a + 4; sIdx.push(a, a + 1, b, a + 1, b + 1, b, a + 2, a + 3, b + 2, a + 3, b + 3, b + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    this.roadMat = new THREE.MeshStandardMaterial({ map: TX.roadTexture(this.theme.road), roughness: 0.82, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    if (this.def.surface === 'concrete') this.roadMat.color.set(0xb8b8b0);
    this.add(new THREE.Mesh(g, this.roadMat), { receive: true });
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
    sg.setIndex(sIdx); sg.computeVertexNormals();
    const offTex = (this.def.offroad === 'concrete' ? TX.concreteTexture() : TX.groundTexture(this.def.offroad === 'gravel' ? '#7d7466' : this.def.offroad === 'dirt' ? '#7a6248' : this.theme.off));
    this.shoulderMat = new THREE.MeshStandardMaterial({ map: offTex, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    this.add(new THREE.Mesh(sg, this.shoulderMat), { receive: true });
  }

  buildCurbs() {
    const S = this.track.samples, N = S.length;
    const geos = [];
    for (const side of [1, -1]) {
      let run = [];
      const flush = () => {
        if (run.length < 3) { run = []; return; }
        const pos = [], uv = [], idx = [];
        run.forEach((p, k) => {
          const a = p.w / 2, b = p.w / 2 + 1.2;
          pos.push(p.x + p.lx * a * side, p.y + 0.05, p.z + p.lz * a * side, p.x + p.lx * b * side, p.y + 0.02, p.z + p.lz * b * side);
          uv.push(0, k * 0.5, 1, k * 0.5);
        });
        for (let k = 0; k < run.length - 1; k++) { const a = k * 2; if (side > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx); g.computeVertexNormals();
        geos.push(g); run = [];
      };
      for (let i = 0; i < N; i++) { if (S[i].curb) run.push(S[i]); else flush(); }
      flush();
    }
    if (!geos.length) return;
    const m = new THREE.MeshStandardMaterial({ map: TX.curbTexture(), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.add(new THREE.Mesh(mergeGeometries(geos), m), { receive: true });
  }

  buildStart() {
    const tr = this.track;
    const i = this.def.startIndex || 0;
    const p = tr.samples[i];
    this.startSample = i;
    const c = document.createElement('canvas'); c.width = 128; c.height = 32;
    const g = c.getContext('2d');
    for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#eee'; g.fillRect(x * 8, y * 8, 8, 8); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const line = new THREE.Mesh(new THREE.PlaneGeometry(p.w, 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    line.rotation.x = -Math.PI / 2;
    line.rotation.z = Math.atan2(p.tx, p.tz);
    line.position.set(p.x, p.y + 0.04, p.z);
    this.add(line, { receive: true });
    // pórtico
    const mat = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.5, metalness: 0.6 });
    const H = 6.5, hw = p.w / 2 + 1.5;
    const parts = [];
    for (const s of [1, -1]) { const post = new THREE.BoxGeometry(0.5, H, 0.5); post.translate(s * hw, H / 2, 0); parts.push(post); }
    const beam = new THREE.BoxGeometry(hw * 2 + 0.5, 1.2, 0.6); beam.translate(0, H, 0); parts.push(beam);
    const gantry = new THREE.Mesh(mergeGeometries(parts), mat);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(hw * 1.6, 1.0), new THREE.MeshBasicMaterial({ map: TX.billboardTexture('DRIFT LEGENDS', '#0d4b66', '#19e3ff') }));
    sign.position.set(0, H, 0.31);
    const sign2 = sign.clone(); sign2.rotation.y = Math.PI; sign2.position.z = -0.31;
    const grp = new THREE.Group(); grp.add(gantry, sign, sign2);
    grp.position.set(p.x, p.y, p.z);
    grp.rotation.y = Math.atan2(p.tx, p.tz);
    this.add(grp, { cast: true });
    this.nightMats.push({ mat: sign.material, day: 1, night: 1 });
  }

  buildPads() {
    for (const p of this.track.pads) {
      const tex = (p.surface === 'concrete' ? TX.concreteTexture() : TX.roadTexture('plain')).clone();
      tex.needsUpdate = true; tex.repeat.set(p.w / 10, p.l / 10);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.l), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
      m.rotation.x = -Math.PI / 2; m.rotation.z = p.rot || 0;
      m.position.set(p.x, (p.y || 0) + 0.01, p.z);
      this.add(m, { receive: true });
      (this.padMats ||= []).push(m.material);
      if (this.def.theme === 'parking') {
        // losa del edificio
        const slab = new THREE.Mesh(new THREE.BoxGeometry(p.w + 2, 32, p.l + 2), new THREE.MeshStandardMaterial({ color: 0x6b6d70, roughness: 0.9 }));
        slab.position.set(p.x, -16.05, p.z);
        this.add(slab);
        const levels = new THREE.Mesh(new THREE.BoxGeometry(p.w + 2.2, 0.6, p.l + 2.2), new THREE.MeshStandardMaterial({ color: 0x9a9c9f }));
        for (let k = 1; k < 8; k++) { const l = levels.clone(); l.position.set(p.x, -k * 4, p.z); this.add(l); }
      }
    }
  }

  // ---------- muros ----------
  buildWalls() {
    const style = this.theme.wall;
    const walls = this.track.walls.filter(w => w.kind !== 'obstacle');
    if (!walls.length) return;
    const H = { concrete: 1.0, jersey: 0.95, blocks: 1.2, guardrail: 0.75, parapet: 1.1, tirewall: 0.9, armco: 0.85 }[style] || 1;
    const T = style === 'guardrail' || style === 'armco' ? 0.12 : 0.45;
    const pos = [], col = [], idx = [];
    let k = 0;
    const stripe = style === 'concrete' || style === 'tirewall';
    walls.forEach((w, i) => {
      const y0 = (w.y ?? 0) - 0.3, y1 = (w.y ?? 0) + H;
      const yb = style === 'guardrail' || style === 'armco' ? (w.y ?? 0) + H - 0.32 : y0;
      // cara frontal (hacia la pista) desplazada por la normal, y cara trasera
      const ox = -w.nx * T, oz = -w.nz * T;
      const quad = (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, c) => {
        pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
        for (let q = 0; q < 4; q++) col.push(c[0], c[1], c[2]);
        idx.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4;
      };
      const seg = Math.floor(w.ax / 2 + w.az / 2);
      const c = stripe ? ((i >> 1) % 2 ? [0.85, 0.1, 0.12] : [0.92, 0.92, 0.92]) : style === 'blocks' ? [0.78, 0.76, 0.7] : style === 'jersey' ? [0.72, 0.72, 0.7] : style === 'parapet' ? [0.62, 0.63, 0.65] : [0.75, 0.78, 0.8];
      quad(w.ax, yb, w.az, w.bx, yb, w.bz, w.bx, y1, w.bz, w.ax, y1, w.az, c);
      quad(w.bx + ox, yb, w.bz + oz, w.ax + ox, yb, w.az + oz, w.ax + ox, y1, w.az + oz, w.bx + ox, y1, w.bz + oz, c.map(v => v * 0.8));
      quad(w.ax, y1, w.az, w.bx, y1, w.bz, w.bx + ox, y1, w.bz + oz, w.ax + ox, y1, w.az + oz, c.map(v => v * 0.9));
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const metal = style === 'guardrail' || style === 'armco';
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: metal ? 0.35 : 0.85, metalness: metal ? 0.7 : 0, side: THREE.DoubleSide });
    this.add(new THREE.Mesh(g, m), { cast: true, receive: true });
    if (metal) {
      // postes del guardarraíl
      const pts = walls.filter((_, i) => i % 2 === 0);
      const geo = new THREE.BoxGeometry(0.12, H + 0.3, 0.12); geo.translate(0, (H + 0.3) / 2 - 0.3, 0);
      const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.6, roughness: 0.4 }), pts.length);
      const mtx = new THREE.Matrix4();
      pts.forEach((w, i) => { mtx.makeTranslation(w.ax - w.nx * 0.15, w.y ?? 0, w.az - w.nz * 0.15); inst.setMatrixAt(i, mtx); });
      this.add(inst, { cast: true });
    }
    if (style === 'armco') {
      // valla de contención alta
      const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = c.getContext('2d'); g2.strokeStyle = 'rgba(200,210,220,0.8)'; g2.lineWidth = 2; for (let i = -64; i < 128; i += 12) { g2.beginPath(); g2.moveTo(i, 0); g2.lineTo(i + 64, 64); g2.stroke(); g2.beginPath(); g2.moveTo(i + 64, 0); g2.lineTo(i, 64); g2.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
      const fp = [], fu = [], fi = []; let q = 0;
      walls.forEach(w => { const y = (w.y ?? 0) + H, ox = -w.nx * 1.2, oz = -w.nz * 1.2; fp.push(w.ax + ox, y, w.az + oz, w.bx + ox, y, w.bz + oz, w.bx + ox, y + 3, w.bz + oz, w.ax + ox, y + 3, w.az + oz); fu.push(0, 0, w.len / 3, 0, w.len / 3, 1, 0, 1); fi.push(q, q + 1, q + 2, q, q + 2, q + 3); q += 4; });
      const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2)); fg.setIndex(fi); fg.computeVertexNormals();
      this.add(new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false })));
    }
  }

  buildObstacles() {
    const obs = this.def.obstacles || [];
    if (!obs.length) return;
    const geos = [], cgeos = [];
    for (const o of obs) {
      const container = o.kind === 'container';
      const h = container ? 2.6 : this.def.theme === 'parking' ? 3.2 : 1.2;
      const g = new THREE.BoxGeometry(o.w, h, o.l);
      g.rotateY(o.rot || 0); g.translate(o.x, h / 2, o.z);
      if (container) {
        const c = new THREE.Color([0xb8382a, 0x2a6cb8, 0x2f8a4a, 0xd89a2a, 0x7a7d82][geos.length % 5]);
        const cols = []; for (let i = 0; i < g.attributes.position.count; i++) cols.push(c.r, c.g, c.b);
        g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
        cgeos.push(g);
      } else geos.push(g);
    }
    if (geos.length) this.add(new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ map: TX.concreteTexture(), color: 0xc8c8c0, roughness: 0.9 })), { cast: true, receive: true });
    if (cgeos.length) this.add(new THREE.Mesh(mergeGeometries(cgeos), new THREE.MeshStandardMaterial({ map: TX.containerTexture(), vertexColors: true, roughness: 0.7, metalness: 0.3 })), { cast: true, receive: true });
  }

  buildZones() {
    const tr = this.track;
    const zones = tr.zones.length ? tr.zones : (this.def.zones || []);
    tr.zones = zones;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 30, 64, 64, 64);
    gr.addColorStop(0, 'rgba(25,227,255,0.0)'); gr.addColorStop(0.8, 'rgba(25,227,255,0.35)'); gr.addColorStop(0.95, 'rgba(25,227,255,0.9)'); gr.addColorStop(1, 'rgba(25,227,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, fog: false });
    const postGeo = new THREE.CylinderGeometry(0.12, 0.12, 1.4, 8); postGeo.translate(0, 0.7, 0);
    const postMat = new THREE.MeshBasicMaterial({ color: 0x19e3ff });
    this.zoneMeshes = [];
    const posts = new THREE.InstancedMesh(postGeo, postMat, zones.length * 3);
    const mtx = new THREE.Matrix4();
    zones.forEach((z, i) => {
      const y = tr.heightAt(z.x, z.z) + 0.06;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(z.r * 2, z.r * 2), mat);
      m.rotation.x = -Math.PI / 2; m.position.set(z.x, y, z.z);
      this.add(m); this.zoneMeshes.push(m);
      for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + i; mtx.makeTranslation(z.x + Math.cos(a) * z.r * 0.95, y, z.z + Math.sin(a) * z.r * 0.95); posts.setMatrixAt(i * 3 + k, mtx); }
    });
    if (zones.length) this.add(posts);
    this.zoneMat = mat;
  }

  // ---------- escenografía ----------
  // Lugares válidos a los lados de la pista, lejos de cualquier tramo
  spots(count, dMin, dMax, minClear = 2) {
    const tr = this.track, S = tr.samples;
    const out = [];
    const clear = (this.def.width || 0) / 2 + (this.def.wallOffset ?? 3) + minClear;
    if (!S.length) {
      const b = this.bounds();
      for (let n = 0; n < count * 4 && out.length < count; n++) {
        const a = rnd() * Math.PI * 2, r = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2 + range(dMin, dMax);
        const x = (b.minX + b.maxX) / 2 + Math.cos(a) * r, z = (b.minZ + b.maxZ) / 2 + Math.sin(a) * r;
        out.push({ x, z, y: this.groundY(x, z), heading: a });
      }
      return out;
    }
    for (let n = 0; n < count * 3 && out.length < count; n++) {
      const p = S[Math.floor(rnd() * S.length)];
      const side = rnd() < 0.5 ? 1 : -1;
      const d = p.w / 2 + (this.def.wallOffset ?? 3) + range(dMin, dMax);
      const x = p.x + p.lx * d * side, z = p.z + p.lz * d * side;
      const pr = tr.project(x, z);
      if (Math.abs(pr.lat) < clear || tr.padAt(x, z)) continue;
      out.push({ x, z, y: this.groundY(x, z), heading: Math.atan2(p.tx, p.tz), side, lat: pr.lat });
    }
    return out;
  }

  groundY(x, z) {
    if (!this.ground) return 0;
    if (!this._ray) { this._ray = new THREE.Raycaster(); this._down = new THREE.Vector3(0, -1, 0); }
    this._ray.set(new THREE.Vector3(x, 500, z), this._down);
    const hit = this._ray.intersectObject(this.ground, false)[0];
    return hit ? hit.point.y : 0;
  }

  instances(geo, mat, list, scaleFn, { cast = true } = {}) {
    if (!list.length) return null;
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    list.forEach((it, i) => {
      const sc = scaleFn ? scaleFn(it, i) : 1;
      s.set(...(Array.isArray(sc) ? sc : [sc, sc, sc]));
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.rot ?? rnd() * 6.28);
      p.set(it.x, it.y ?? 0, it.z);
      m.compose(p, q, s); inst.setMatrixAt(i, m);
      if (it.color && inst.setColorAt) inst.setColorAt(i, new THREE.Color(it.color));
    });
    return this.add(inst, { cast: cast && this.quality.level > 0 });
  }

  buildScenery() {
    const q = this.quality.level;
    const dens = [0.45, 0.75, 1][q];
    const has = k => this.theme.scenery.includes(k);
    const L = Math.max(400, this.track.length || 600);
    if (has('trees') || has('pines') || has('cedars')) {
      const n = Math.round((L / 3.2) * dens);
      const list = this.spots(n, 4, 90);
      const pine = has('pines') || has('cedars');
      const trunk = new THREE.CylinderGeometry(0.18, 0.28, 2.4, 6); trunk.translate(0, 1.2, 0);
      const crown = pine ? new THREE.ConeGeometry(1.9, 6.5, 7) : new THREE.IcosahedronGeometry(2.4, 0);
      crown.translate(0, pine ? 5.2 : 4, 0);
      const tcol = []; for (let i = 0; i < trunk.attributes.position.count; i++) tcol.push(0.35, 0.24, 0.15);
      trunk.setAttribute('color', new THREE.Float32BufferAttribute(tcol, 3));
      const ccol = []; for (let i = 0; i < crown.attributes.position.count; i++) ccol.push(1, 1, 1);
      crown.setAttribute('color', new THREE.Float32BufferAttribute(ccol, 3));
      const tree = mergeGeometries([trunk.toNonIndexed(), crown.toNonIndexed()]);
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
      const greens = pine ? ['#2d4a2a', '#24402a', '#335233', '#1f3a26'] : ['#4f7a35', '#5d8a3a', '#3f6a30', '#6b8f3c'];
      if (this.def.theme === 'touge') greens.push('#a84a2a', '#c86a2a'); // arces de otoño
      list.forEach(t => { t.color = greens[Math.floor(rnd() * greens.length)]; });
      this.instances(tree, mat, list, () => range(0.8, 1.5));
    }
    if (has('rocks')) {
      const list = this.spots(Math.round(L / 25 * dens), 2, 40);
      this.instances(new THREE.DodecahedronGeometry(1.4, 0), new THREE.MeshStandardMaterial({ color: 0x7a776f, roughness: 1, flatShading: true }), list, () => [range(0.6, 2), range(0.5, 1.4), range(0.6, 2)]);
    }
    if (has('mountains')) {
      const b = this.bounds();
      const list = [];
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; const r = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.5 + range(380, 520); list.push({ x: (b.minX + b.maxX) / 2 + Math.cos(a) * r, z: (b.minZ + b.maxZ) / 2 + Math.sin(a) * r, y: -20 }); }
      this.instances(new THREE.ConeGeometry(160, 220, 6), new THREE.MeshStandardMaterial({ color: 0x3c4a3a, roughness: 1, flatShading: true }), list, () => [range(0.8, 1.5), range(0.5, 1.2), range(0.8, 1.5)], { cast: false });
    }
    if (has('containers')) {
      const list = this.spots(Math.round(L / 9 * dens), 3, 45);
      const cols = ['#b8382a', '#2a6cb8', '#2f8a4a', '#d89a2a', '#7a7d82', '#e0e0e0', '#6a3a8a'];
      const stack = [];
      list.forEach(s => { const h = 1 + Math.floor(rnd() * 3); for (let k = 0; k < h; k++) stack.push({ x: s.x, z: s.z, y: s.y + k * 2.6, rot: s.heading + (rnd() < 0.5 ? 0 : Math.PI / 2), color: cols[Math.floor(rnd() * cols.length)] }); });
      const g = new THREE.BoxGeometry(2.5, 2.6, 12); g.translate(0, 1.3, 0);
      this.instances(g, new THREE.MeshStandardMaterial({ map: TX.containerTexture(), roughness: 0.7, metalness: 0.3 }), stack);
    }
    if (has('cranes')) {
      const list = this.spots(5, 30, 60);
      const parts = [];
      const leg = (x, z) => { const g = new THREE.BoxGeometry(1, 36, 1); g.translate(x, 18, z); parts.push(g); };
      leg(-8, -6); leg(8, -6); leg(-8, 6); leg(8, 6);
      const top = new THREE.BoxGeometry(18, 2, 14); top.translate(0, 36, 0); parts.push(top);
      const boom = new THREE.BoxGeometry(2, 2, 60); boom.translate(0, 38, 18); parts.push(boom);
      const crane = mergeGeometries(parts);
      list.forEach(l => { l.rot = l.heading; });
      this.instances(crane, new THREE.MeshStandardMaterial({ color: 0xd8a62a, roughness: 0.6, metalness: 0.4 }), list);
    }
    if (has('water')) {
      const b = this.bounds();
      const w = new THREE.Mesh(new THREE.PlaneGeometry(3000, 1200), new THREE.MeshStandardMaterial({ color: 0x0c2a3a, roughness: 0.15, metalness: 0.6 }));
      w.rotation.x = -Math.PI / 2; w.position.set((b.minX + b.maxX) / 2, -1.2, b.minZ - 90 - 600);
      this.add(w);
      // muelle
      const pier = new THREE.Mesh(new THREE.BoxGeometry(b.maxX - b.minX + 200, 2, 10), new THREE.MeshStandardMaterial({ color: 0x6b6b66 }));
      pier.position.set((b.minX + b.maxX) / 2, -0.8, b.minZ - 95);
      this.add(pier);
    }
    if (has('buildings') || has('skyline') || has('warehouses')) {
      const sky = has('skyline');
      const ware = has('warehouses');
      const n = sky ? 90 : Math.round(L / (ware ? 22 : 14) * dens);
      const list = sky ? this.spots(n, 25, 260) : this.spots(n, ware ? 10 : 6, ware ? 60 : 28, 4);
      const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0);
      const day = ware ? TX.corrugatedTexture() : TX.windowsTexture(false);
      this.bldMat = new THREE.MeshStandardMaterial({ map: day, roughness: 0.8, metalness: ware ? 0.3 : 0.1, emissive: 0xffffff, emissiveMap: ware ? null : TX.windowsTexture(true), emissiveIntensity: 0 });
      if (ware) this.bldMat.emissive.set(0x000000);
      const tints = ware ? ['#9a8a74', '#8a8f96', '#7a6a5a'] : ['#8c96a8', '#a89c8c', '#6c7488', '#b0b4bc', '#7c6c6c'];
      list.forEach(b => { b.color = tints[Math.floor(rnd() * tints.length)]; if (sky) b.y = -32; b.rot = b.heading ?? 0; });
      const inst = this.instances(g, this.bldMat, list, () => ware ? [range(18, 32), range(8, 14), range(24, 40)] : sky ? [range(14, 30), range(25, 90), range(14, 30)] : [range(12, 26), range(14, 70), range(12, 26)]);
      if (!ware) this.nightMats.push({ mat: this.bldMat, prop: 'emissiveIntensity', day: 0, night: 1.1 });
    }
    if (has('chimneys')) {
      const list = this.spots(6, 30, 70);
      const g = new THREE.CylinderGeometry(1.5, 2.2, 40, 10); g.translate(0, 20, 0);
      this.instances(g, new THREE.MeshStandardMaterial({ color: 0x7a5a4a, roughness: 0.9 }), list);
    }
    if (has('barrels')) {
      const list = this.spots(Math.round(L / 12 * dens), 0.5, 8, 0.8);
      const g = new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10); g.translate(0, 0.45, 0);
      list.forEach(b => { b.color = ['#2a4a8a', '#8a2a2a', '#6a6a2a', '#5a5a5a'][Math.floor(rnd() * 4)]; });
      this.instances(g, new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.4 }), list);
    }
    if (has('grandstand')) {
      const tr = this.track, i = this.def.startIndex || 0;
      for (const off of [0, 40, -40]) {
        const p = tr.samples[(i + off + tr.samples.length) % tr.samples.length];
        if (!p) continue;
        const d = p.w / 2 + (this.def.wallOffset ?? 3) + 8;
        const parts = [];
        for (let r = 0; r < 6; r++) { const step = new THREE.BoxGeometry(30, 0.6, 1.4); step.translate(0, 0.6 + r * 0.7, r * 1.4); parts.push(step); }
        const roof = new THREE.BoxGeometry(32, 0.3, 10); roof.translate(0, 8, 4); parts.push(roof);
        const g = mergeGeometries(parts);
        const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.8 }));
        m.position.set(p.x - p.lx * d, p.y, p.z - p.lz * d);
        m.rotation.y = Math.atan2(p.tx, p.tz) + Math.PI / 2;
        this.add(m, { cast: true });
        // público de colores
        const crowd = [];
        for (let r = 0; r < 6; r++) for (let c = 0; c < 28; c++) if (rnd() < 0.7) crowd.push({ x: c - 13.5 + range(-0.2, 0.2), y: 1.2 + r * 0.7, z: r * 1.4, color: ['#d8102e', '#19e3ff', '#f2f2f2', '#ffd21a', '#2a7fff', '#222'][Math.floor(rnd() * 6)], rot: 0 });
        const cm = this.instances(new THREE.BoxGeometry(0.45, 0.7, 0.35), new THREE.MeshStandardMaterial({ roughness: 1 }), crowd, null, { cast: false });
        if (cm) { this.group.remove(cm); m.add(cm); }
      }
    }
    if (has('billboards')) {
      const list = this.spots(10, 2, 14);
      const texts = [['DRIFT LEGENDS', '#0d4b66', '#19e3ff'], ['KAZE MOTORS', '#661010', '#ffffff'], ['NITRO OIL', '#1a1a1a', '#ffb020'], ['TORA TIRES', '#14215c', '#ffffff'], ['RAIJIN', '#3a1a5a', '#ff7aa8']];
      list.forEach((l, i) => {
        const tdef = texts[i % texts.length];
        const board = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshBasicMaterial({ map: TX.billboardTexture(...tdef), side: THREE.DoubleSide }));
        board.position.set(l.x, l.y + 3.5, l.z);
        board.rotation.y = l.heading + Math.PI / 2;
        this.add(board);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.5, 0.3), new THREE.MeshStandardMaterial({ color: 0x333333 }));
        post.position.set(l.x, l.y + 1.75, l.z); this.add(post);
      });
    }
    if (has('neon')) {
      const list = this.spots(Math.round(L / 30), 3.5, 6, 2.5);
      const colors = ['#ff2a8a', '#19e3ff', '#ffb020', '#7b3cff', '#36ff8a'];
      const words = ['RAMEN', 'BAR 24H', 'KARAOKE', 'HOTEL', 'TUNING', 'GARAGE', 'NEON', 'CAFÉ'];
      this.neonMats = [];
      list.forEach((l, i) => {
        const c = document.createElement('canvas'); c.width = 256; c.height = 64;
        const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 64);
        g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.shadowColor = colors[i % colors.length]; g.shadowBlur = 16; g.fillStyle = colors[i % colors.length];
        g.fillText(words[i % words.length], 128, 34);
        const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), mat);
        sign.position.set(l.x, l.y + range(5, 12), l.z);
        sign.rotation.y = l.heading + Math.PI / 2;
        this.add(sign);
        this.nightMats.push({ mat, prop: 'opacity', day: 0.35, night: 1 });
      });
    }
    if (has('sidewalk') && this.track.samples.length) {
      // acera elevada detrás del muro
      const S = this.track.samples, N = S.length;
      for (const side of [1, -1]) {
        const pos = [], idx = [];
        for (let i = 0; i <= N; i++) {
          const p = S[i % N];
          const a = p.w / 2 + (this.def.wallOffset ?? 3) + 0.4, b = a + 4;
          pos.push(p.x + p.lx * a * side, p.y + 0.18, p.z + p.lz * a * side, p.x + p.lx * b * side, p.y + 0.18, p.z + p.lz * b * side);
        }
        for (let i = 0; i < N; i++) { const a = i * 2; if (side > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        this.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x77787c, roughness: 0.9 })), { receive: true });
      }
    }
    if (has('towers')) {
      const list = this.spots(8, 6, 20);
      const g = mergeGeometries([new THREE.CylinderGeometry(0.3, 0.4, 22, 6).translate(0, 11, 0), new THREE.BoxGeometry(4, 2, 0.6).translate(0, 22, 0)]);
      this.instances(g, new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.6, roughness: 0.4 }), list);
      (this.lampSpots ||= []).push(...list.map(l => ({ x: l.x, z: l.z, y: l.y, h: 22, r: 22, color: 0xfff2d8 })));
    }
    if (has('tires')) {
      const S = this.track.samples;
      const list = [];
      S.forEach((p, i) => { if (p.curb && i % 3 === 0) for (const side of [1, -1]) { if (Math.sign(p.curv) === side) continue; const d = p.w / 2 + (this.def.wallOffset ?? 3) - 0.6; list.push({ x: p.x + p.lx * d * side, z: p.z + p.lz * d * side, y: p.y }); } });
      const g = new THREE.TorusGeometry(0.38, 0.16, 6, 10); g.rotateX(Math.PI / 2); g.translate(0, 0.16, 0);
      const stack = []; list.forEach(l => { for (let k = 0; k < 3; k++) stack.push({ x: l.x, z: l.z, y: l.y + k * 0.32 }); });
      this.instances(g, new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 }), stack, null, { cast: false });
    }
    if (has('pits')) {
      const tr = this.track, p = tr.samples[(this.def.startIndex || 0) % tr.samples.length];
      const d = p.w / 2 + (this.def.wallOffset ?? 3) + 14;
      const m = new THREE.Mesh(new THREE.BoxGeometry(80, 8, 14), new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.6 }));
      m.position.set(p.x + p.lx * d, p.y + 4, p.z + p.lz * d);
      m.rotation.y = Math.atan2(p.tx, p.tz) + Math.PI / 2;
      this.add(m, { cast: true });
    }
    if (has('fences')) {
      // ya están los muros; agrega escombros
      const list = this.spots(Math.round(L / 18), 1, 20);
      this.instances(new THREE.BoxGeometry(2, 0.8, 1.2), new THREE.MeshStandardMaterial({ color: 0x7a7468, roughness: 1, flatShading: true }), list, () => [range(0.5, 1.5), range(0.4, 1), range(0.5, 1.5)]);
    }
    if (has('parkingLines')) {
      for (const pad of this.track.pads) {
        const c = document.createElement('canvas'); c.width = 512; c.height = 512;
        const g = c.getContext('2d'); g.strokeStyle = 'rgba(240,240,240,0.8)'; g.lineWidth = 3;
        for (let x = 20; x < 512; x += 26) { g.beginPath(); g.moveTo(x, 10); g.lineTo(x, 70); g.stroke(); g.beginPath(); g.moveTo(x, 442); g.lineTo(x, 502); g.stroke(); }
        g.strokeStyle = 'rgba(255,210,30,0.85)'; g.setLineDash([20, 16]); g.beginPath(); g.moveTo(10, 256); g.lineTo(502, 256); g.stroke();
        const tex = new THREE.CanvasTexture(c);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(pad.w, pad.l), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
        m.rotation.x = -Math.PI / 2; m.position.set(pad.x, 0.03, pad.z);
        this.add(m);
      }
    }
    if (has('roofLamps')) {
      const pad = this.track.pads[0];
      const list = [];
      for (let x = -pad.w / 2 + 6; x < pad.w / 2; x += 24) for (const z of [-pad.l / 2 + 2, pad.l / 2 - 2]) list.push({ x: pad.x + x, z: pad.z + z, y: 0 });
      (this.lampSpots ||= []).push(...list.map(l => ({ ...l, h: 7, r: 14, color: 0xfff0d0 })));
      const g = new THREE.CylinderGeometry(0.12, 0.15, 7, 6); g.translate(0, 3.5, 0);
      this.instances(g, new THREE.MeshStandardMaterial({ color: 0x555a60, metalness: 0.5 }), list);
    }
  }

  // Faroles: bombillos emisivos + charco de luz aditivo sobre el piso (barato y lindo de noche)
  buildLamps() {
    const tr = this.track, S = tr.samples;
    const spacing = this.theme.lamps;
    const spots = [...(this.lampSpots || [])];
    if (spacing && S.length) {
      const step = Math.round(spacing / 2);
      for (let i = 0; i < S.length; i += step) {
        const p = S[i];
        const side = (Math.floor(i / step) % 2) ? 1 : -1;
        const d = p.w / 2 + (this.def.wallOffset ?? 3) + 0.6;
        const lantern = this.theme.lampStyle === 'lantern';
        spots.push({ x: p.x + p.lx * d * side, z: p.z + p.lz * d * side, y: p.y, h: lantern ? 1.4 : 7.5, r: lantern ? 6 : 13, color: lantern ? 0xffb050 : 0xffd9a0, armX: -p.lx * side * 1.8, armZ: -p.lz * side * 1.8, pole: true, lantern });
      }
    }
    if (!spots.length) return;
    const poles = spots.filter(s => s.pole);
    if (poles.length) {
      const lantern = poles[0].lantern;
      const g = lantern ? new THREE.BoxGeometry(0.5, 1.4, 0.5).translate(0, 0.7, 0) : mergeGeometries([new THREE.CylinderGeometry(0.1, 0.14, 7.5, 6).translate(0, 3.75, 0)]);
      this.instances(g, new THREE.MeshStandardMaterial({ color: lantern ? 0x8a8a80 : 0x3a3d42, roughness: 0.6, metalness: lantern ? 0 : 0.6 }), poles.map(p => ({ ...p, rot: 0 })));
    }
    const bulbGeo = new THREE.SphereGeometry(0.28, 8, 6);
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe0b0 });
    const bulbs = new THREE.InstancedMesh(bulbGeo, this.bulbMat, spots.length);
    const poolGeo = new THREE.PlaneGeometry(1, 1); poolGeo.rotateX(-Math.PI / 2);
    this.poolMat = new THREE.MeshBasicMaterial({ map: TX.softDot(), color: 0xffd9a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, fog: true });
    const pools = new THREE.InstancedMesh(poolGeo, this.poolMat, spots.length);
    const m = new THREE.Matrix4();
    spots.forEach((s, i) => {
      const bx = s.x + (s.armX || 0), bz = s.z + (s.armZ || 0);
      m.makeTranslation(bx, s.y + s.h, bz); bulbs.setMatrixAt(i, m);
      m.makeScale(s.r * 2, 1, s.r * 2); m.setPosition(bx, tr.heightAt(bx, bz) + 0.08, bz); pools.setMatrixAt(i, m);
    });
    this.add(bulbs); this.add(pools);
    this.lamps = spots;
  }

  buildCones() {
    this.cones = [];
    const list = [];
    if (this.def.cones === 'practice') {
      // circuito de conos: ocho, slalom y círculo
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; list.push([-60 + Math.cos(a) * 14, -20 + Math.sin(a) * 14]); list.push([60 + Math.cos(a) * 14, -20 + Math.sin(a) * 14]); }
      for (let i = 0; i < 9; i++) list.push([0, -60 + i * 14]);
      for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; list.push([Math.cos(a) * 22, 70 + Math.sin(a) * 22]); }
    } else if (this.track.zones.length && this.def.theme !== 'speedway') {
      for (const z of this.track.zones.slice(0, 16)) list.push([z.x, z.z]);
    }
    if (!list.length) return;
    const g = new THREE.ConeGeometry(0.22, 0.7, 10); g.translate(0, 0.35, 0);
    const base = new THREE.BoxGeometry(0.42, 0.04, 0.42); base.translate(0, 0.02, 0);
    const cols = []; const gg = mergeGeometries([g.toNonIndexed(), base.toNonIndexed()]);
    const p = gg.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); const white = y > 0.32 && y < 0.46; cols.push(white ? 1 : 1, white ? 1 : 0.38, white ? 1 : 0.05); }
    gg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    this.coneMesh = new THREE.InstancedMesh(gg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), list.length);
    this.coneMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    list.forEach(([x, z]) => this.cones.push({ x, z, y: this.track.heightAt(x, z), x0: x, z0: z, vx: 0, vz: 0, vy: 0, tilt: 0, tiltDir: 0, spin: 0, yaw: rnd() * 6, hit: false }));
    this.add(this.coneMesh, { cast: true });
    this.updateCones(0, null, true);
  }

  // Conos: se tumban al chocarlos. Devuelve cuántos se golpearon en este paso.
  updateCones(dt, veh, force = false) {
    if (!this.cones?.length) return 0;
    let hits = 0, any = force;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    for (const c of this.cones) {
      if (veh) {
        const fx = Math.sin(veh.heading), fz = Math.cos(veh.heading);
        for (const k of [-1.3, 0, 1.3]) {
          const cx = veh.x + fx * k, cz = veh.z + fz * k;
          const d = Math.hypot(c.x - cx, c.z - cz);
          if (d < 1.15 && veh.speed > 0.5) {
            const nx = (c.x - cx) / (d || 1), nz = (c.z - cz) / (d || 1);
            c.vx = veh.vx * 1.1 + nx * 2; c.vz = veh.vz * 1.1 + nz * 2; c.vy = 2 + veh.speed * 0.12; c.spin = (rnd() - 0.5) * 12;
            c.tiltDir = Math.atan2(c.vx, c.vz);
            if (!c.hit) { hits++; c.hit = true; }
          }
        }
      }
      if (c.vx || c.vz || c.vy || c.y > 0.01) {
        any = true;
        c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; c.vy -= 9.8 * dt;
        const gy = this.track.heightAt(c.x, c.z);
        if (c.y < gy) { c.y = gy; c.vy = 0; c.vx *= 0.8; c.vz *= 0.8; if (Math.hypot(c.vx, c.vz) < 0.1) { c.vx = c.vz = 0; } }
        c.tilt = Math.min(Math.PI / 2, c.tilt + Math.abs(c.spin) * dt);
        c.yaw += c.spin * dt;
      }
    }
    if (any) {
      this.cones.forEach((c, i) => { e.set(c.tilt * Math.cos(c.tiltDir), c.yaw, c.tilt * Math.sin(c.tiltDir)); q.setFromEuler(e); p.set(c.x, c.y, c.z); m.compose(p, q, s); this.coneMesh.setMatrixAt(i, m); });
      this.coneMesh.instanceMatrix.needsUpdate = true;
    }
    return hits;
  }

  resetCones() {
    if (!this.cones) return;
    for (const c of this.cones) Object.assign(c, { x: c.x0, z: c.z0, y: this.track.heightAt(c.x0, c.z0), vx: 0, vz: 0, vy: 0, tilt: 0, spin: 0, hit: false });
    this.updateCones(0, null, true);
  }

  setNight(n) {
    if (this.poolMat) this.poolMat.opacity = n * 0.55;
    if (this.bulbMat) this.bulbMat.color.setRGB(0.45 + n * 0.55, 0.42 + n * 0.46, 0.35 + n * 0.3);
    for (const nm of this.nightMats) {
      const v = nm.day + (nm.night - nm.day) * n;
      if (nm.prop) nm.mat[nm.prop] = v;
    }
    if (this.zoneMat) this.zoneMat.opacity = 0.7 + n * 0.3;
  }

  setWet(w) {
    if (this.roadMat) { this.roadMat.roughness = 0.82 - w * 0.6; this.roadMat.color.setScalar(this.def.surface === 'concrete' ? 0.72 - w * 0.25 : 1 - w * 0.35); this.roadMat.envMapIntensity = 1 + w * 1.5; }
    for (const pm of this.padMats || []) { pm.roughness = 0.85 - w * 0.55; pm.color.setScalar(1 - w * 0.3); }
  }

  dispose() {
    this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); });
    this.scene.remove(this.group);
  }
}
