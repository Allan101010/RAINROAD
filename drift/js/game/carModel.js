// Modelo 3D procedural de los autos (sin archivos externos): carrocería por secciones (loft),
// cabina con vidrios y pilares, interior, luces, rines, frenos y piezas aerodinámicas.
// El auto mira hacia +z; +x es su izquierda; y arriba. Origen = centro de gravedad a nivel del piso.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import { PAINT_FINISHES } from '../data/parts.js';

const TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const sgnPow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);

// ---------- Materiales compartidos ----------
let shared = null;
function sharedMats() {
  if (shared) return shared;
  shared = {
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0a0e14, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.62, clearcoat: 1, envMapIntensity: 1.6 }),
    black: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.75, metalness: 0.1 }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.55, metalness: 0.15 }),
    carbon: new THREE.MeshPhysicalMaterial({ color: 0x1a1b1e, roughness: 0.35, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.12, metalness: 1 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x151516, roughness: 0.92, metalness: 0 }),
    disc: new THREE.MeshStandardMaterial({ color: 0x8a8d92, roughness: 0.35, metalness: 0.9 }),
    interior: new THREE.MeshStandardMaterial({ color: 0x1c1d21, roughness: 0.85 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.9 }),
    plate: new THREE.MeshStandardMaterial({ color: 0xe8e8e0, roughness: 0.6 }),
    grille: new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.6, metalness: 0.4 }),
    exhaust: new THREE.MeshStandardMaterial({ color: 0x9a9ea5, roughness: 0.25, metalness: 1 }),
    lens: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.35, clearcoat: 1 }),
  };
  return shared;
}

// ---------- Texturas de pintura / vinilos ----------
export function paintTexture(paint, size = 512) {
  const c = document.createElement('canvas');
  c.width = size * 2; c.height = size;
  const g = c.getContext('2d');
  const W = c.width, H = c.height;
  g.fillStyle = paint.color || '#d8102e';
  g.fillRect(0, 0, W, H);
  const c2 = paint.color2 || '#111111';
  // v = 0 abajo, 0.25 lado izquierdo, 0.5 techo, 0.75 lado derecho (en el canvas y va invertida)
  const Y = v => H * (1 - v);
  g.fillStyle = c2;
  switch (paint.vinyl) {
    case 'stripes':
      g.fillRect(0, Y(0.535), W, H * 0.022); g.fillRect(0, Y(0.487), W, H * 0.022);
      break;
    case 'side':
      for (const v of [0.31, 0.69]) { g.fillRect(W * 0.05, Y(v + 0.012), W * 0.9, H * 0.024); g.globalAlpha = 0.6; g.fillRect(W * 0.05, Y(v - 0.018), W * 0.9, H * 0.008); g.globalAlpha = 1; }
      break;
    case 'flames':
      for (const side of [0.25, 0.75]) {
        for (let i = 0; i < 9; i++) {
          const y0 = Y(side) + (i - 4) * H * 0.012;
          g.beginPath(); g.moveTo(0, y0);
          for (let x = 0; x < W * 0.55; x += 18) g.lineTo(x, y0 + Math.sin(x * 0.03 + i) * H * 0.02 * (1 - x / (W * 0.55)));
          g.lineTo(W * (0.35 + 0.2 * Math.random()), y0); g.closePath();
          g.fillStyle = i % 2 ? c2 : shade(c2, 40); g.fill();
        }
      }
      break;
    case 'camo': {
      const cols = [c2, shade(c2, 30), shade(paint.color, -40)];
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 160; i++) { g.fillStyle = cols[i % 3]; g.beginPath(); g.ellipse(rnd() * W, rnd() * H, 20 + rnd() * 50, 10 + rnd() * 26, rnd() * 3, 0, TAU); g.fill(); }
      break;
    }
    case 'checker': {
      const s = H * 0.03;
      for (const v of [0.27, 0.73]) for (let x = W * 0.08; x < W * 0.92; x += s) for (let k = 0; k < 3; k++) if (((x / s) | 0) % 2 === k % 2) g.fillRect(x, Y(v) + (k - 1.5) * s, s, s);
      break;
    }
    case 'gradient': {
      const gr = g.createLinearGradient(0, 0, W, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.55, 'rgba(0,0,0,0)'); gr.addColorStop(1, c2);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      break;
    }
    case 'sakura': {
      let seed = 3;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 90; i++) {
        const x = W * (0.3 + rnd() * 0.7), y = rnd() * H, r = 6 + rnd() * 12;
        g.fillStyle = i % 3 ? c2 : '#ffffff';
        for (let p = 0; p < 5; p++) { g.beginPath(); g.ellipse(x + Math.cos(p * 1.256) * r, y + Math.sin(p * 1.256) * r, r * 0.7, r * 0.4, p * 1.256, 0, TAU); g.fill(); }
      }
      break;
    }
    case 'lightning':
      for (const v of [0.3, 0.7]) {
        g.beginPath(); let x = W * 0.05, y = Y(v);
        g.moveTo(x, y);
        while (x < W * 0.95) { x += 40 + Math.random() * 30; y = Y(v) + (Math.random() - 0.5) * H * 0.08; g.lineTo(x, y); }
        g.lineWidth = H * 0.014; g.strokeStyle = c2; g.stroke();
      }
      break;
  }
  if (paint.number || paint.vinyl === 'number') {
    const n = String(paint.number ?? 7);
    for (const [v, rot] of [[0.27, 0], [0.73, Math.PI]]) {
      g.save(); g.translate(W * 0.47, Y(v)); g.rotate(rot); g.scale(1, 0.42);
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, H * 0.11, 0, TAU); g.fill();
      g.fillStyle = '#000'; g.font = `bold ${H * 0.15}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(n, 0, H * 0.004); g.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  const f = 1 + amt / 100;
  c.r = Math.min(1, c.r * f); c.g = Math.min(1, c.g * f); c.b = Math.min(1, c.b * f);
  return '#' + c.getHexString();
}

export function makePaintMaterial(paint) {
  const fin = PAINT_FINISHES.find(f => f.id === (paint.finish || 'gloss')) || PAINT_FINISHES[0];
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: paintTexture(paint), metalness: fin.metalness, roughness: fin.roughness,
    clearcoat: fin.clearcoat, clearcoatRoughness: 0.06, envMapIntensity: 1.25,
  });
  if (fin.iridescence) { m.iridescence = fin.iridescence; m.iridescenceIOR = 1.6; }
  return m;
}

// ---------- Geometría de la carrocería ----------
function bodyProfile(look, L, ride) {
  const len = look.length, W = look.width;
  const fo = (len - look.wheelbase) * 0.5 + 0.02; // voladizo delantero
  const zFront = look.wheelbase / 2 + fo;
  const zRear = zFront - len;
  const wr = look.wheelR;
  const sill = 0.2 + ride;
  const [c0, c1, c2, c3] = look.cabin;
  const hood = look.hood + ride, deck = look.deck + ride;
  const noseDrop = { wedge: 0.3, round: 0.2, sharp: 0.24, muscle: 0.1 }[look.nose] ?? 0.2;
  const nose = hood - noseDrop;
  // altura superior del cuerpo según f (0 = frente, 1 = atrás)
  const top = f => {
    if (f < 0.04) return lerp(nose - 0.12, nose, smooth(0, 0.04, f) );
    if (f < c0) return lerp(nose, hood, Math.pow(smooth(0.04, c0, f), 0.6));
    if (f < c3) return lerp(hood, deck, smooth(c0, c3, f));
    if (f < 0.97) return deck + (look.type === 'hatch' ? -0.02 : 0.01) * smooth(c3, 0.97, f);
    return lerp(deck, deck - 0.14, smooth(0.97, 1, f));
  };
  const axF = look.wheelbase / 2, axR = -look.wheelbase / 2;
  const archR = wr + 0.06;
  const bottom = (f, z) => {
    let b = sill;
    if (f < 0.05) b = lerp(sill + 0.1, sill, smooth(0, 0.05, f));
    if (f > 0.95) b = lerp(sill, sill + 0.12, smooth(0.95, 1, f));
    for (const az of [axF, axR]) {
      const dz = z - az;
      if (Math.abs(dz) < archR) b = Math.max(b, wr + ride * 0.5 + Math.sqrt(archR * archR - dz * dz) * 0.98);
    }
    return b;
  };
  const width = (f, z) => {
    const p = 7;
    let w = W * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * f - 1), p)), 1 / p);
    for (const az of [axF, axR]) w += (look.flare || 0) * 2 * Math.exp(-((z - az) ** 2) / 0.35);
    return w;
  };
  return { len, W, zFront, zRear, top, bottom, width, c0, c1, c2, c3, hood, deck, nose, sill, axF, axR, wr, ride };
}

// Loft: secciones superelípticas a lo largo de z. Devuelve BufferGeometry con UV (u = f, v = vuelta).
function loftBody(P, look, segZ, segT) {
  const pos = [], uv = [], idx = [];
  const n = look.n || 3.6;
  for (let i = 0; i <= segZ; i++) {
    // muestreo más denso en los extremos
    const t = i / segZ;
    const f = t;
    const z = P.zFront - f * P.len;
    const topY = P.top(f);
    let botY = P.bottom(f, z);
    if (botY > topY - 0.06) botY = topY - 0.06;
    const hw = P.width(f, z) / 2;
    const cy = (topY + botY) / 2, hh = (topY - botY) / 2;
    for (let j = 0; j <= segT; j++) {
      const th = -Math.PI / 2 + (j / segT) * TAU;
      const c = Math.cos(th), s = Math.sin(th);
      // la parte de arriba más plana (capó), los costados más verticales
      const px = sgnPow(c, 2 / n) * hw;
      const py = cy + sgnPow(s, 2 / (s > 0 ? n * 0.9 : n * 1.4)) * hh;
      pos.push(px, py, z);
      uv.push(f, j / segT);
    }
  }
  for (let i = 0; i < segZ; i++) for (let j = 0; j < segT; j++) {
    const a = i * (segT + 1) + j, b = a + segT + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Cabina: secciones de media superelipse; grupos de material: 0 = pintura (techo/pilares), 1 = vidrio.
function loftCabin(P, look, segZ, segT) {
  const { c0, c1, c2, c3 } = P;
  const H = look.height + P.ride;
  const pos = [], uv = [];
  const W = look.width;
  const nc = 3.2;
  const roadster = look.type === 'roadster';
  const rows = [];
  for (let i = 0; i <= segZ; i++) {
    const f = lerp(c0, c3, i / segZ);
    const z = P.zFront - f * P.len;
    const base = P.top(f) - 0.02;
    let roof;
    if (f < c1) roof = lerp(base + 0.02, H, Math.pow(smooth(c0, c1, f), 0.75));
    else if (f <= c2) roof = H - 0.02 * Math.pow((f - (c1 + c2) / 2) / ((c2 - c1) / 2 + 1e-6), 2);
    else roof = lerp(H - 0.02, P.top(c3), Math.pow(smooth(c2, c3, f), look.type === 'hatch' ? 1.6 : 1.0));
    if (roadster) roof = Math.min(roof, lerp(base + 0.02, base + 0.32, smooth(c0, c1, f)) - (f > c1 + 0.04 ? 0.3 : 0));
    const hgt = Math.max(0.01, roof - base);
    const wBase = P.width(f, z) * 0.9, wTop = W * 0.66;
    rows.push({ f, z, base, hgt, wBase, wTop });
    for (let j = 0; j <= segT; j++) {
      const th = (j / segT) * Math.PI;
      const c = Math.cos(th), s = Math.sin(th);
      const k = Math.pow(Math.abs(s), 2 / nc);
      const hwid = lerp(wBase / 2, wTop / 2, k);
      pos.push(sgnPow(c, 2 / nc) * hwid, base + k * hgt, z);
      uv.push(f, 0.25 + (j / segT) * 0.5);
    }
  }
  const glassIdx = [], paintIdx = [];
  for (let i = 0; i < segZ; i++) for (let j = 0; j < segT; j++) {
    const a = i * (segT + 1) + j, b = a + segT + 1;
    const fm = (rows[i].f + rows[i + 1].f) / 2;
    const tm = (j + 0.5) / segT; // 0 = lado izq, 0.5 = techo, 1 = lado der
    const onRoof = tm > 0.3 && tm < 0.7 && fm > c1 + 0.015 && fm < c2 - 0.01;
    const sideEdge = tm < 0.08 || tm > 0.92;
    const aPillar = fm < c1 + 0.02 && (Math.abs(tm - 0.21) < 0.05 || Math.abs(tm - 0.79) < 0.05);
    const cPillar = fm > c2 - 0.02 && fm < c3 && (tm < 0.28 || tm > 0.72) && look.type !== 'hatch' && fm > lerp(c2, c3, 0.15);
    const bPillar = Math.abs(fm - lerp(c1, c2, 0.45)) < 0.012 && (tm < 0.3 || tm > 0.7);
    const frame = sideEdge || aPillar || bPillar || (onRoof && !roadster) || cPillar;
    (frame && !(roadster && onRoof) ? paintIdx : glassIdx).push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex([...paintIdx, ...glassIdx]);
  g.addGroup(0, paintIdx.length, 0);
  g.addGroup(paintIdx.length, glassIdx.length, 1);
  g.computeVertexNormals();
  return { geo: g, rows };
}

// ---------- Ruedas ----------
const wheelCache = new Map();
function wheelGeometries(r, width, style, quality) {
  const key = `${r.toFixed(2)}_${width.toFixed(2)}_${style}_${quality}`;
  if (wheelCache.has(key)) return wheelCache.get(key);
  const seg = quality > 1 ? 28 : quality > 0 ? 20 : 14;
  // neumático (perfil girado alrededor del eje)
  const rimR = r * 0.66;
  const prof = [];
  const hw = width / 2;
  prof.push(new THREE.Vector2(rimR, -hw * 0.92));
  prof.push(new THREE.Vector2(r * 0.9, -hw));
  prof.push(new THREE.Vector2(r * 0.985, -hw * 0.86));
  prof.push(new THREE.Vector2(r, -hw * 0.5));
  prof.push(new THREE.Vector2(r, hw * 0.5));
  prof.push(new THREE.Vector2(r * 0.985, hw * 0.86));
  prof.push(new THREE.Vector2(r * 0.9, hw));
  prof.push(new THREE.Vector2(rimR, hw * 0.92));
  const tire = new THREE.LatheGeometry(prof, seg);
  tire.rotateZ(Math.PI / 2);
  // rin: cara con huecos según el estilo
  const shape = new THREE.Shape();
  shape.absarc(0, 0, rimR * 0.98, 0, TAU, false);
  const spokes = [5, 10, 6, 0, 14, 3, 5][style % 7];
  const inner = rimR * 0.3, outer = rimR * 0.86;
  if (spokes > 0) {
    for (let i = 0; i < spokes; i++) {
      const a0 = (i / spokes) * TAU, span = TAU / spokes;
      const gapFrac = style === 1 ? 0.32 : style === 4 ? 0.45 : style === 5 ? 0.62 : 0.55;
      const h = new THREE.Path();
      const a1 = a0 + span * (1 - gapFrac) / 2, a2 = a0 + span * (1 + gapFrac) / 2;
      h.moveTo(Math.cos(a1) * inner * 1.25, Math.sin(a1) * inner * 1.25);
      h.absarc(0, 0, outer, a1 + 0.02, a2 - 0.02, false);
      h.lineTo(Math.cos(a2) * inner * 1.25, Math.sin(a2) * inner * 1.25);
      h.closePath();
      shape.holes.push(h);
    }
  } else {
    for (let i = 0; i < 8; i++) { const h = new THREE.Path(); const a = (i / 8) * TAU; h.absarc(Math.cos(a) * rimR * 0.6, Math.sin(a) * rimR * 0.6, rimR * 0.08, 0, TAU, true); shape.holes.push(h); }
  }
  const face = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 1, curveSegments: Math.max(6, seg / 2) });
  face.rotateY(Math.PI / 2);
  face.translate(hw * (style === 6 ? 0.25 : 0.55), 0, 0);
  const barrel = new THREE.CylinderGeometry(rimR, rimR, width * 0.9, seg, 1, true);
  barrel.rotateZ(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(inner * 0.55, inner * 0.6, 0.06, 12);
  hub.rotateZ(Math.PI / 2);
  hub.translate(hw * 0.62, 0, 0);
  const rim = mergeGeometries([face, barrel, hub].map(x => { const n = x.index ? x.toNonIndexed() : x; n.deleteAttribute('uv'); return n; }));
  const disc = new THREE.CylinderGeometry(rimR * 0.82, rimR * 0.82, 0.03, seg);
  disc.rotateZ(Math.PI / 2);
  disc.translate(hw * 0.05, 0, 0);
  const caliper = new THREE.BoxGeometry(0.06, rimR * 0.5, rimR * 0.36);
  caliper.translate(hw * 0.2, rimR * 0.55, 0);
  const out = { tire, rim, disc, caliper };
  wheelCache.set(key, out);
  return out;
}

// ---------- Auto completo ----------
export class CarModel {
  constructor(car, custom = {}, opts = {}) {
    this.car = car;
    this.quality = opts.quality ?? 1;
    this.root = new THREE.Group();     // posición/rumbo (lo mueve la física)
    this.body = new THREE.Group();     // cabeceo/balanceo de la suspensión
    this.root.add(this.body);
    this.wheels = [];
    this.build(custom);
  }

  build(custom) {
    const car = this.car, look = car.look;
    this.custom = custom;
    const ride = (custom.rideHeight || 0);
    const M = sharedMats();
    const q = this.quality;
    // desplazamiento del centro de gravedad: el eje delantero queda a "a" del CG
    const fw = car.physics.frontWeight;
    const a = car.physics.wheelbase * (1 - fw);
    this.cgShift = a - look.wheelbase / 2;
    this.body.clear();
    this.body.position.z = this.cgShift;
    const P = bodyProfile(look, car.physics.wheelbase, ride);
    this.P = P;
    const paint = custom.paint || { color: '#d8102e', finish: 'gloss' };
    this.paintMat?.map?.dispose(); this.paintMat?.dispose();
    this.paintMat = makePaintMaterial(paint);
    // carrocería
    const bodyGeo = loftBody(P, look, q > 1 ? 120 : q > 0 ? 80 : 48, q > 1 ? 40 : q > 0 ? 28 : 18);
    this.bodyMesh = new THREE.Mesh(bodyGeo, this.paintMat);
    this.bodyMesh.castShadow = true;
    this.body.add(this.bodyMesh);
    this.bodyBase = bodyGeo.attributes.position.array.slice();
    // cabina
    const glass = M.glass.clone();
    glass.opacity = 0.5 + (custom.tint || 0) * 0.45;
    this.glassMat = glass;
    const cab = loftCabin(P, look, q > 0 ? 40 : 24, q > 0 ? 24 : 16);
    this.cabinPaint?.dispose();
    this.cabinPaint = this.paintMat.clone();
    this.cabinPaint.map = null;
    this.cabinPaint.color = new THREE.Color(paint.color || '#d8102e');
    this.cabin = new THREE.Mesh(cab.geo, [this.cabinPaint, glass]);
    this.cabin.castShadow = true;
    this.body.add(this.cabin);
    this.addInterior(P, look, cab.rows);
    this.addLights(P, look, custom);
    this.addDetails(P, look, custom);
    this.addAero(P, look, custom);
    this.addWheels(P, look, custom);
    this.setUnderglow(custom.underglow);
    this.setLights(false, 0, false);
  }

  addInterior(P, look, rows) {
    const M = sharedMats();
    const g = new THREE.Group();
    const mid = rows[Math.floor(rows.length * 0.45)];
    const baseY = P.top(P.c0) - 0.42;
    const seatZ = P.zFront - lerp(P.c1, P.c2, 0.4) * P.len;
    for (const sx of [0.36, -0.36]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.5), M.seat);
      seat.position.set(sx, baseY + 0.12, seatZ);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.55, 0.1), M.seat);
      back.position.set(sx, baseY + 0.4, seatZ - 0.28);
      back.rotation.x = -0.18;
      g.add(seat, back);
    }
    const dashZ = P.zFront - lerp(P.c0, P.c1, 0.6) * P.len;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(look.width * 0.82, 0.18, 0.4), M.interior);
    dash.position.set(0, P.top(P.c0) - 0.06, dashZ);
    g.add(dash);
    // volante (lado izquierdo; se gira con la dirección)
    this.steeringWheel = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 24), M.black);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10), M.plastic);
    hub.rotation.x = Math.PI / 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.02), M.plastic);
    this.steeringWheel.add(rim, hub, spoke);
    this.steeringWheel.position.set(0.36, P.top(P.c0) - 0.02, dashZ - 0.28);
    this.steeringWheel.rotation.x = -0.35;
    g.add(this.steeringWheel);
    // cuentarrevoluciones luminoso
    const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), new THREE.MeshBasicMaterial({ color: 0x19e3ff }));
    gauge.position.set(0.36, P.top(P.c0) + 0.04, dashZ - 0.16);
    gauge.rotation.x = -0.5; gauge.rotation.y = Math.PI;
    this.gauge = gauge;
    g.add(gauge);
    const console_ = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.7), M.interior);
    console_.position.set(0, baseY + 0.12, seatZ + 0.25);
    g.add(console_);
    if (this.car.cls === 'X') {
      // jaula antivuelco
      const tube = (x1, y1, z1, x2, y2, z2) => {
        const v1 = new THREE.Vector3(x1, y1, z1), v2 = new THREE.Vector3(x2, y2, z2);
        const len = v1.distanceTo(v2);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 6), M.chrome);
        m.position.copy(v1).add(v2).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
        g.add(m);
      };
      const H = look.height + P.ride - 0.08, zb = seatZ - 0.45;
      tube(0.6, baseY, zb, 0.55, H, zb); tube(-0.6, baseY, zb, -0.55, H, zb); tube(0.55, H, zb, -0.55, H, zb);
      tube(0.55, H, zb, 0.5, P.top(P.c0), dashZ); tube(-0.55, H, zb, -0.5, P.top(P.c0), dashZ);
    }
    this.interior = g;
    this.body.add(g);
  }

  addLights(P, look, custom) {
    const M = sharedMats();
    this.headMat = new THREE.MeshStandardMaterial({ color: 0x8d949c, metalness: 0.6, emissive: new THREE.Color(custom.headlightColor || '#eaf4ff'), emissiveIntensity: 0.15, roughness: 0.2 });
    this.tailMat = new THREE.MeshStandardMaterial({ color: 0x3a0505, emissive: 0xff1020, emissiveIntensity: 0.3, roughness: 0.3 });
    this.revMat = new THREE.MeshStandardMaterial({ color: 0x777777, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 });
    const W = look.width;
    const fz = P.zFront;
    const hy = P.top(0.035) - 0.05;
    this.headParts = [];
    const style = look.lights;
    const addHead = (geo, x, y, z, rx = 0, ry = 0) => {
      const m = new THREE.Mesh(geo, this.headMat);
      m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
      this.body.add(m);
      this.headParts.push(m);
      return m;
    };
    const zH = fz - 0.09;
    const fl = 0.05;
    const zl = fz - fl * P.len;
    const slope = Math.atan2(P.top(fl + 0.03) - P.top(fl), 0.03 * P.len);
    for (const s of [1, -1]) {
      const x = s * Math.min(W * 0.31, P.width(fl, zl) / 2 - 0.2);
      if (style === 'round' || style === 'square') {
        // faros en la cara frontal, con marco oscuro
        const yF = P.top(0.02) - 0.1;
        const zF = fz - 0.018 * P.len;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(style === 'round' ? 0.44 : 0.42, 0.14, 0.05), M.grille);
        frame.position.set(x, yF, zF); this.body.add(frame);
        if (style === 'round') {
          for (const k of [0, 1]) { const m = addHead(new THREE.CircleGeometry(0.06, 18), x - s * (k * 0.2 - 0.1), yF, zF + 0.028); }
        } else addHead(new THREE.BoxGeometry(0.38, 0.09, 0.02), x, yF, zF + 0.022);
      } else if (style === 'popup') {
        // faros escamoteables: tapa en el capó; al encender se levantan
        const pod = new THREE.Group();
        const lid = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.22), this.cabinPaint);
        lid.position.z = -0.11;
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.03), this.headMat);
        lamp.position.set(0, -0.06, 0.0);
        pod.add(lid, lamp);
        const fp = 0.07;
        pod.position.set(x, P.top(fp) + 0.012, fz - fp * P.len);
        pod.rotation.order = 'YXZ';
        pod.userData.baseRot = slope;
        pod.rotation.x = slope;
        this.body.add(pod);
        (this.popups ||= []).push(pod);
        // luces de posición en el parachoques
        addHead(new THREE.BoxGeometry(0.24, 0.04, 0.02), x, P.top(0.015) - 0.14, fz - 0.01 * P.len + 0.01);
      } else { // slim: tira inclinada sobre la esquina del capó
        const m = addHead(new THREE.BoxGeometry(0.4, 0.03, 0.2), x, P.top(fl) + 0.005, zl);
        m.rotation.order = 'YXZ';
        m.rotation.x = slope; m.rotation.y = -s * 0.12;
      }
    }
    // luces traseras
    const tz = P.zRear + 0.06;
    const ty = P.top(0.965) - 0.1;
    const tail = look.tail;
    const addTail = (geo, x, y, mat = this.tailMat) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, tz); m.rotation.y = Math.PI; this.body.add(m); return m; };
    if (tail === 'bar') addTail(new THREE.BoxGeometry(W * 0.86, 0.07, 0.05), 0, ty);
    for (const s of [1, -1]) {
      if (tail === 'round') { addTail(new THREE.CircleGeometry(0.075, 16), s * W * 0.36, ty); addTail(new THREE.CircleGeometry(0.075, 16), s * W * 0.24, ty); }
      else if (tail === 'square') addTail(new THREE.BoxGeometry(0.4, 0.13, 0.05), s * W * 0.32, ty);
      else if (tail === 'slim') addTail(new THREE.BoxGeometry(0.46, 0.05, 0.05), s * W * 0.3, ty + 0.02);
      else addTail(new THREE.BoxGeometry(0.18, 0.1, 0.05), s * W * 0.36, ty - 0.01);
      addTail(new THREE.BoxGeometry(0.08, 0.05, 0.04), s * W * 0.17, ty - 0.08, this.revMat);
    }
  }

  addDetails(P, look, custom) {
    const M = sharedMats();
    const W = look.width;
    // parrilla
    const grille = new THREE.Mesh(new THREE.BoxGeometry(W * 0.42, 0.12, 0.05), M.grille);
    grille.position.set(0, P.nose - 0.2, P.zFront - 0.04);
    this.body.add(grille);
    // placa
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.02), M.plate);
    plate.position.set(0, P.deck - 0.33, P.zRear + 0.02);
    this.body.add(plate);
    // escapes
    for (const s of this.car.sound.cyl >= 6 ? [1, -1] : [-1]) {
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 12, 1, true), M.exhaust);
      ex.rotation.x = Math.PI / 2;
      ex.position.set(s * W * 0.3, P.sill + 0.06, P.zRear + 0.04);
      this.body.add(ex);
    }
    this.exhaustPos = new THREE.Vector3(-W * 0.3, P.sill + 0.06, P.zRear - 0.05 + this.cgShift);
    // retrovisores
    for (const s of [1, -1]) {
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.14), this.paintMat);
      const mf = P.c0 + 0.035;
      mir.position.set(s * (P.width(mf, P.zFront - mf * P.len) * 0.45 + 0.05), P.top(mf) + 0.07, P.zFront - mf * P.len);
      this.body.add(mir);
    }
    // capó
    const hood = custom.hood || 0;
    if (hood) {
      const hz = P.zFront - lerp(0.08, P.c0, 0.55) * P.len;
      const hy = P.top(lerp(0.08, P.c0, 0.55));
      if (hood === 1) for (const s of [1, -1]) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.36), M.black); v.position.set(s * 0.33, hy + 0.005, hz); this.body.add(v); }
      if (hood === 2) { const sc = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.55), this.paintMat); sc.position.set(0, hy + 0.04, hz); this.body.add(sc); const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.02), M.black); mouth.position.set(0, hy + 0.05, hz + 0.28); this.body.add(mouth); }
      if (hood === 3) { const cf = new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, 0.012, (P.c0 - 0.06) * P.len * 0.95), M.carbon); cf.position.set(0, hy + 0.012, P.zFront - (0.06 + P.c0) / 2 * P.len); cf.rotation.x = -Math.atan2(P.hood - P.nose, P.c0 * P.len) * 0.9; this.body.add(cf); }
    }
  }

  addAero(P, look, custom) {
    const M = sharedMats();
    const W = look.width;
    const fb = custom.frontBumper || 0;
    if (fb) {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(W * (0.86 + fb * 0.04), 0.03, 0.18 + fb * 0.08), fb === 3 ? M.carbon : M.black);
      lip.position.set(0, P.sill + 0.08, P.zFront - 0.02 + fb * 0.03);
      this.body.add(lip);
      if (fb >= 2) for (const s of [1, -1]) { const cn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.14), M.carbon); cn.position.set(s * W * 0.44, P.nose - 0.18, P.zFront - 0.08); cn.rotation.z = s * 0.3; this.body.add(cn); }
    }
    const rb = custom.rearBumper || 0, df = custom.diffuser || 0;
    if (rb || df) {
      const n = 3 + (df || 1) * 2;
      for (let i = 0; i < n; i++) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.3 + df * 0.1), M.carbon); fin.position.set((i - (n - 1) / 2) * W * 0.6 / n, P.sill + 0.06, P.zRear + 0.1); fin.rotation.x = -0.25; this.body.add(fin); }
      const plate = new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, 0.02, 0.35 + df * 0.1), M.carbon);
      plate.position.set(0, P.sill + 0.0, P.zRear + 0.2); plate.rotation.x = -0.2; this.body.add(plate);
    }
    if (custom.skirts) for (const s of [1, -1]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, look.wheelbase - P.wr * 2.3), M.black); sk.position.set(s * (P.width(0.5, 0) / 2 + 0.01), P.sill + 0.02, (P.axF + P.axR) / 2); this.body.add(sk); }
    let sp = custom.spoiler ?? (look.wing && custom.spoiler == null ? 0 : 0);
    if (sp) {
      const deckZ = P.zRear + 0.12;
      const deckY = P.deck + 0.02;
      if (sp === 1 || sp === 2) {
        const lip = new THREE.Mesh(new THREE.BoxGeometry(W * 0.84, 0.03 + (sp === 2 ? 0.05 : 0), 0.14 + (sp === 2 ? 0.06 : 0)), sp === 2 ? this.paintMat : M.black);
        lip.position.set(0, deckY + (sp === 2 ? 0.03 : 0), deckZ + 0.08);
        lip.rotation.x = 0.25;
        this.body.add(lip);
      } else {
        const big = sp === 4;
        const h = big ? 0.38 : 0.24;
        const wing = new THREE.Mesh(new THREE.BoxGeometry(W * (big ? 1.0 : 0.88), 0.025, big ? 0.32 : 0.24), big ? M.carbon : this.paintMat);
        wing.position.set(0, deckY + h, deckZ + 0.1);
        wing.rotation.x = 0.1;
        this.body.add(wing);
        for (const s of [1, -1]) {
          const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, h, 0.12), M.black); st.position.set(s * W * 0.3, deckY + h / 2, deckZ + 0.12); this.body.add(st);
          const ep = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.14, big ? 0.36 : 0.28), M.carbon); ep.position.set(s * W * (big ? 0.5 : 0.44), deckY + h + 0.03, deckZ + 0.1); this.body.add(ep);
        }
      }
    }
  }

  addWheels(P, look, custom) {
    const M = sharedMats();
    const r = look.wheelR, width = 0.2 + r * 0.25 + (this.car.cls === 'S' || this.car.cls === 'X' ? 0.04 : 0);
    const style = custom.rims ?? 0;
    const g = wheelGeometries(r, width, style, this.quality);
    this.rimMat?.dispose();
    this.rimMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(custom.rimColor || '#c9ccd1'), metalness: 0.85, roughness: 0.28 });
    const caliperMat = new THREE.MeshStandardMaterial({ color: custom.caliper || '#d81a1a', roughness: 0.4, metalness: 0.3 });
    const track = this.car.physics.trackWidth;
    const camber = custom.camber ?? 0.03;
    this.wheels.forEach(w => w.pivot.parent?.remove(w.pivot));
    this.wheels = [];
    const a = this.car.physics.wheelbase * (1 - this.car.physics.frontWeight);
    const b = this.car.physics.wheelbase - a;
    const pos = [[track / 2, a], [-track / 2, a], [track / 2, -b], [-track / 2, -b]];
    pos.forEach(([x, z], i) => {
      const side = x > 0 ? 1 : -1;
      const pivot = new THREE.Group(); // dirección
      pivot.position.set(x + side * (look.flare || 0) * 0.6, r, z);
      const camberG = new THREE.Group();
      camberG.rotation.z = side * camber * (i >= 2 ? 0.4 : 1);
      const spin = new THREE.Group();
      const tire = new THREE.Mesh(g.tire, M.tire);
      const rim = new THREE.Mesh(g.rim, this.rimMat);
      const disc = new THREE.Mesh(g.disc, M.disc);
      tire.castShadow = true;
      if (side < 0) { rim.scale.x = -1; disc.scale.x = -1; }
      spin.add(tire, rim);
      const cal = new THREE.Mesh(g.caliper, caliperMat);
      if (side < 0) cal.scale.x = -1;
      camberG.add(spin, disc, cal);
      pivot.add(camberG);
      this.root.add(pivot);
      this.wheels.push({ pivot, spin, front: i < 2, side, baseY: r, angle: 0 });
    });
  }

  setUnderglow(color) {
    if (this.glow) { this.body.remove(this.glow); this.glow.material.dispose(); this.glow = null; }
    if (!color) return;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.MeshBasicMaterial({ color, map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(this.car.look.width * 1.7, this.car.look.length * 1.25), mat);
    this.glow.rotation.x = -Math.PI / 2;
    this.glow.position.y = 0.03;
    this.glow.position.z = (this.P.axF + this.P.axR) / 2;
    this.body.add(this.glow);
  }

  // faros, freno (0..1), reversa
  setLights(on, brake, reverse) {
    this.lightsOn = on;
    this.headMat.emissiveIntensity = on ? 3.2 : 0.15;
    this.tailMat.emissiveIntensity = (on ? 1.2 : 0.25) + brake * 3.5;
    this.revMat.emissiveIntensity = reverse ? 2.5 : 0;
    if (this.popups) for (const p of this.popups) p.rotation.x = p.userData.baseRot + (on ? -0.95 : 0);
  }

  // Deformación por choque: punto y dirección en coordenadas locales del auto
  damage(localPoint, dir, strength) {
    const pos = this.bodyMesh.geometry.attributes.position;
    const arr = pos.array, base = this.bodyBase;
    const r = 0.75, r2 = r * r;
    const p = localPoint.clone(); p.z -= this.cgShift;
    let changed = false;
    for (let i = 0; i < arr.length; i += 3) {
      const dx = arr[i] - p.x, dy = arr[i + 1] - p.y, dz = arr[i + 2] - p.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > r2) continue;
      const k = (1 - Math.sqrt(d2) / r) ** 2 * strength;
      arr[i] += dir.x * k; arr[i + 1] += dir.y * k * 0.3; arr[i + 2] += dir.z * k;
      // límite de hundimiento
      const ox = arr[i] - base[i], oz = arr[i + 2] - base[i + 2];
      const ol = Math.hypot(ox, oz);
      if (ol > 0.16) { arr[i] = base[i] + ox / ol * 0.16; arr[i + 2] = base[i + 2] + oz / ol * 0.16; }
      changed = true;
    }
    if (changed) { pos.needsUpdate = true; this.bodyMesh.geometry.computeVertexNormals(); }
  }

  repair() {
    const pos = this.bodyMesh.geometry.attributes.position;
    pos.array.set(this.bodyBase); pos.needsUpdate = true;
    this.bodyMesh.geometry.computeVertexNormals();
  }

  // Sincroniza con la física (posición, rumbo, suspensión, ruedas)
  sync(veh, dt) {
    this.root.position.set(veh.x, veh.y, veh.z);
    this.root.rotation.set(0, 0, 0);
    this.root.rotateY(veh.heading);
    this.root.rotateX(-veh.groundPitch);
    this.root.rotateZ(veh.groundRoll);
    this.body.rotation.x = veh.pitch;
    this.body.rotation.z = veh.roll;
    const R = this.car.look.wheelR;
    this.wheels.forEach((w, i) => {
      if (w.front) w.pivot.rotation.y = veh.steer;
      const om = w.front ? veh.omegaF : veh.omegaR;
      w.angle += om * (veh.spec.wheelRadius / R) * dt;
      w.spin.rotation.x = w.angle;
    });
    if (this.steeringWheel) this.steeringWheel.rotation.z = -veh.steer * 8;
  }

  dispose() {
    this.root.traverse(o => { if (o.isMesh && o.geometry && !wheelCacheHas(o.geometry)) o.geometry.dispose(); });
    this.paintMat?.map?.dispose(); this.paintMat?.dispose();
  }
}

function wheelCacheHas(geo) {
  for (const v of wheelCache.values()) if (v.tire === geo || v.rim === geo || v.disc === geo || v.caliper === geo) return true;
  return false;
}
