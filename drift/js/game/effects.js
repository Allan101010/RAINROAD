// Efectos: humo de llantas (billboards instanciados, 1 sola llamada de dibujo),
// marcas de neumáticos (búfer circular), chispas y llamaradas del escape.
import * as THREE from 'three';
import { smokeTexture, softDot } from './textures.js';

const SMOKE_VS = `
attribute vec3 iPos; attribute vec4 iData; attribute vec3 iColor;
varying vec2 vUv; varying float vAlpha; varying vec3 vColor;
#include <fog_pars_vertex>
void main(){
  vUv = uv; vAlpha = iData.y; vColor = iColor;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float c = cos(iData.z), s = sin(iData.z);
  vec2 p = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * iData.x;
  vec3 wp = iPos + right * p.x + up * p.y;
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const SMOKE_FS = `
uniform sampler2D map; uniform float light;
varying vec2 vUv; varying float vAlpha; varying vec3 vColor;
#include <fog_pars_fragment>
void main(){
  vec4 t = texture2D(map, vUv);
  gl_FragColor = vec4(vColor * light, t.a * vAlpha);
  #include <fog_fragment>
}`;

export class Effects {
  constructor(scene, quality) {
    this.scene = scene;
    this.q = quality;
    const N = quality.particles > 1 ? 520 : quality.particles > 0 ? 300 : 140;
    this.N = N;
    this.p = Array.from({ length: N }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, grow: 1, rot: 0, vr: 0, a0: 0.5, r: 1, g: 1, b: 1 }));
    this.next = 0;
    const quad = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    geo.setAttribute('uv', quad.attributes.uv);
    this.iPos = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.iData = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.iColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iPos', this.iPos); geo.setAttribute('iData', this.iData); geo.setAttribute('iColor', this.iColor);
    geo.instanceCount = 0;
    this.smokeMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: smokeTexture() }, light: { value: 1 } }]),
      vertexShader: SMOKE_VS, fragmentShader: SMOKE_FS, transparent: true, depthWrite: false, fog: true,
    });
    this.smoke = new THREE.Mesh(geo, this.smokeMat);
    this.smoke.frustumCulled = false;
    this.smoke.renderOrder = 5;
    scene.add(this.smoke);
    this.initSkids();
    this.initSparks();
    this.wheelState = new Map();
  }

  setLight(v) { this.smokeMat.uniforms.light.value = v; }

  emitSmoke(x, y, z, vx, vz, amount, kind = 'smoke') {
    const p = this.p[this.next];
    this.next = (this.next + 1) % this.N;
    p.life = 0;
    const dust = kind === 'dust', spray = kind === 'spray';
    p.max = dust ? 1.6 : spray ? 0.7 : 2.4 + Math.random() * 1.6;
    p.x = x + (Math.random() - 0.5) * 0.3; p.y = y + 0.25; p.z = z + (Math.random() - 0.5) * 0.3;
    p.vx = vx * 0.25 + (Math.random() - 0.5) * 1.2; p.vz = vz * 0.25 + (Math.random() - 0.5) * 1.2; p.vy = 0.4 + Math.random() * 0.6;
    p.size = 0.9 + amount * 0.6; p.grow = dust ? 2.2 : spray ? 2.6 : 2.8 + amount;
    p.rot = Math.random() * 6.28; p.vr = (Math.random() - 0.5) * 0.8;
    p.a0 = Math.min(0.75, 0.25 + amount * 0.35) * (spray ? 0.6 : 1);
    if (dust) { p.r = 0.62; p.g = 0.52; p.b = 0.4; } else if (spray) { p.r = 0.8; p.g = 0.84; p.b = 0.9; } else { const c = 0.86 + Math.random() * 0.1; p.r = c; p.g = c; p.b = c + 0.02; }
  }

  updateSmoke(dt) {
    let n = 0;
    const P = this.iPos.array, D = this.iData.array, C = this.iColor.array;
    for (const p of this.p) {
      if (p.life >= p.max) continue;
      p.life += dt;
      const k = p.life / p.max;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vx *= 1 - dt * 1.2; p.vz *= 1 - dt * 1.2; p.vy *= 1 - dt * 0.6;
      p.rot += p.vr * dt;
      const size = p.size + p.grow * Math.sqrt(k) * 3;
      const a = p.a0 * Math.min(1, p.life * 8) * (1 - k) * (1 - k);
      P[n * 3] = p.x; P[n * 3 + 1] = p.y + size * 0.3; P[n * 3 + 2] = p.z;
      D[n * 4] = size; D[n * 4 + 1] = a; D[n * 4 + 2] = p.rot;
      C[n * 3] = p.r; C[n * 3 + 1] = p.g; C[n * 3 + 2] = p.b;
      n++;
    }
    this.smoke.geometry.instanceCount = n;
    this.iPos.needsUpdate = true; this.iData.needsUpdate = true; this.iColor.needsUpdate = true;
  }

  // ---------- marcas ----------
  initSkids() {
    const Q = this.q.particles > 1 ? 5000 : this.q.particles > 0 ? 3000 : 1500;
    this.skQ = Q;
    const pos = new Float32Array(Q * 4 * 3);
    const col = new Float32Array(Q * 4 * 4);
    const idx = new Uint32Array(Q * 6);
    for (let i = 0; i < Q; i++) { const a = i * 4; idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.skidMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }));
    this.skidMesh.frustumCulled = false;
    this.skidMesh.renderOrder = 2;
    this.scene.add(this.skidMesh);
    this.skNext = 0;
  }

  // id: identificador de rueda; intensity 0..1; width ancho de la llanta
  skid(id, x, y, z, dirX, dirZ, intensity, width = 0.24) {
    const st = this.wheelState.get(id);
    const lx = -dirZ * width / 2, lz = dirX * width / 2;
    const L = [x + lx, y + 0.03, z + lz], R = [x - lx, y + 0.03, z - lz];
    if (!st || intensity <= 0.02) { this.wheelState.set(id, intensity > 0.02 ? { L, R, a: intensity } : null); return; }
    const d = Math.hypot(x - (st.L[0] + st.R[0]) / 2, z - (st.L[2] + st.R[2]) / 2);
    if (d < 0.35) return;
    if (d > 3) { this.wheelState.set(id, { L, R, a: intensity }); return; }
    const i = this.skNext; this.skNext = (this.skNext + 1) % this.skQ;
    const pos = this.skidMesh.geometry.attributes.position.array, col = this.skidMesh.geometry.attributes.color.array;
    pos.set([...st.L, ...st.R, ...L, ...R], i * 12);
    const a0 = Math.min(0.75, st.a), a1 = Math.min(0.75, intensity);
    col.set([0.03, 0.03, 0.03, a0, 0.03, 0.03, 0.03, a0, 0.03, 0.03, 0.03, a1, 0.03, 0.03, 0.03, a1], i * 16);
    this.skidMesh.geometry.attributes.position.needsUpdate = true;
    this.skidMesh.geometry.attributes.color.needsUpdate = true;
    this.wheelState.set(id, { L, R, a: intensity });
  }

  clearSkids() {
    this.skidMesh.geometry.attributes.color.array.fill(0);
    this.skidMesh.geometry.attributes.color.needsUpdate = true;
    this.wheelState.clear();
  }

  // ---------- chispas y llamas ----------
  initSparks() {
    const n = 160;
    this.sp = Array.from({ length: n }, () => ({ life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));
    this.spNext = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.sparks = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffb040, size: 0.12, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.sparks.frustumCulled = false;
    this.scene.add(this.sparks);
    this.flameMat = new THREE.SpriteMaterial({ map: softDot(), color: 0xff7a20, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    this.flames = [0, 1].map(() => { const s = new THREE.Sprite(this.flameMat.clone()); s.visible = false; this.scene.add(s); return s; });
  }

  spark(x, y, z, vx, vz, count = 8) {
    for (let k = 0; k < count; k++) {
      const s = this.sp[this.spNext]; this.spNext = (this.spNext + 1) % this.sp.length;
      s.life = 0; s.x = x; s.y = y + 0.3; s.z = z;
      s.vx = vx * 0.5 + (Math.random() - 0.5) * 6; s.vz = vz * 0.5 + (Math.random() - 0.5) * 6; s.vy = Math.random() * 4;
    }
  }

  flame(i, pos, size) {
    const f = this.flames[i % 2];
    f.position.copy(pos); f.scale.setScalar(size); f.visible = true; f.material.opacity = 1; f.userData.t = 0.08;
  }

  update(dt) {
    this.updateSmoke(dt);
    const a = this.sparks.geometry.attributes.position.array;
    this.sp.forEach((s, i) => {
      if (s.life < 0.6) { s.life += dt; s.vy -= 12 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.y < 0) { s.y = 0; s.vy *= -0.3; } }
      const vis = s.life < 0.6;
      a[i * 3] = vis ? s.x : 0; a[i * 3 + 1] = vis ? s.y : -100; a[i * 3 + 2] = vis ? s.z : 0;
    });
    this.sparks.geometry.attributes.position.needsUpdate = true;
    for (const f of this.flames) if (f.visible) { f.userData.t -= dt; f.material.opacity = Math.max(0, f.userData.t / 0.08); if (f.userData.t <= 0) f.visible = false; }
  }

  dispose() {
    for (const o of [this.smoke, this.skidMesh, this.sparks, ...this.flames]) { this.scene.remove(o); o.geometry?.dispose(); o.material?.dispose(); }
  }
}
