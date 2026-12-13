// Iluminación dinámica: cielo con sol/luna/estrellas, hora del día continua (amanecer, día,
// atardecer, noche), niebla, lluvia con asfalto mojado y mapa de reflejos regenerado.
import * as THREE from 'three';

export const TIME_PRESETS = { dawn: 6.1, day: 13, sunset: 18.1, night: 23 };

const SKY_VS = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*p; gl_Position.z = gl_Position.w; }`;
const SKY_FS = `
uniform vec3 zenith; uniform vec3 horizon; uniform vec3 ground; uniform vec3 sunDir; uniform vec3 sunColor; uniform float stars; uniform float haze; uniform vec3 moonDir;
varying vec3 vDir;
float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 c = mix(horizon, zenith, pow(smoothstep(-0.02, 0.6, h), 0.7));
  c = mix(c, ground, smoothstep(0.0, -0.25, h));
  float sd = max(dot(d, sunDir), 0.0);
  c += sunColor * (pow(sd, 900.0) * 18.0 + pow(sd, 12.0) * 0.35 * haze);
  float md = max(dot(d, moonDir), 0.0);
  c += vec3(0.8,0.85,1.0) * smoothstep(0.9993, 0.9996, md) * stars * 1.4;
  if (stars > 0.0 && h > 0.0) { vec3 q = floor(d*420.0); float s = hash(q); c += vec3(step(0.9975, s) * stars * (0.5 + 0.5*hash(q+1.0))) * smoothstep(0.0,0.25,h); }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function col(hex) { return new THREE.Color(hex); }
// Tabla por elevación del sol (grados): colores de cielo, luz y niebla
const KEYS = [
  { el: -18, zen: col(0x01030a), hor: col(0x070d1c), sun: col(0x445577), sunI: 0.0, amb: 0.16, ambSky: col(0x30406a), ambGnd: col(0x0b0c12), fog: col(0x070b16) },
  { el: -6, zen: col(0x0a1430), hor: col(0x2a2848), sun: col(0x6a6aa0), sunI: 0.0, amb: 0.22, ambSky: col(0x404c80), ambGnd: col(0x121320), fog: col(0x151a2c) },
  { el: 0, zen: col(0x23345e), hor: col(0xff8a50), sun: col(0xff7a3a), sunI: 0.9, amb: 0.35, ambSky: col(0x8f86b0), ambGnd: col(0x3a2a24), fog: col(0x8a6a68) },
  { el: 8, zen: col(0x3a5a9a), hor: col(0xffb27a), sun: col(0xffb070), sunI: 1.8, amb: 0.5, ambSky: col(0xb0b8d8), ambGnd: col(0x4a4038), fog: col(0xc0a090) },
  { el: 25, zen: col(0x3f78c8), hor: col(0xb8d4ee), sun: col(0xfff0d8), sunI: 2.6, amb: 0.65, ambSky: col(0xcfe0ff), ambGnd: col(0x5a5448), fog: col(0xb9cde0) },
  { el: 70, zen: col(0x2f6cc4), hor: col(0xaccdf0), sun: col(0xfff8ee), sunI: 3.0, amb: 0.75, ambSky: col(0xd8e8ff), ambGnd: col(0x60584c), fog: col(0xb4c8de) },
];

function sample(el) {
  let a = KEYS[0], b = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) if (el >= KEYS[i].el && el <= KEYS[i + 1].el) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  if (el < KEYS[0].el) b = a;
  const t = b === a ? 0 : (el - a.el) / (b.el - a.el);
  const L = (x, y) => x.clone().lerp(y, t);
  return { zen: L(a.zen, b.zen), hor: L(a.hor, b.hor), sun: L(a.sun, b.sun), sunI: a.sunI + (b.sunI - a.sunI) * t, amb: a.amb + (b.amb - a.amb) * t, ambSky: L(a.ambSky, b.ambSky), ambGnd: L(a.ambGnd, b.ambGnd), fog: L(a.fog, b.fog) };
}

export class Environment {
  constructor(renderer, scene, quality) {
    this.renderer = renderer; this.scene = scene; this.quality = quality;
    this.time = 13; this.dynamic = false; this.timeSpeed = 1 / 25; // horas por segundo en modo dinámico
    this.weather = 'clear'; this.wetness = 0; this.fogBase = 0.0016;
    this.skyUniforms = {
      zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, ground: { value: new THREE.Color(0x202020) },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color() }, stars: { value: 0 }, haze: { value: 1 }, moonDir: { value: new THREE.Vector3(-0.4, 0.5, -0.7).normalize() },
    };
    const skyMat = new THREE.ShaderMaterial({ uniforms: this.skyUniforms, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    scene.add(this.sky);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 0.6);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.5);
    this.sun.castShadow = quality.shadows > 0;
    if (this.sun.castShadow) {
      const s = quality.shadows > 1 ? 2048 : 1024;
      this.sun.shadow.mapSize.set(s, s);
      const r = quality.shadows > 1 ? 45 : 32;
      Object.assign(this.sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 260 });
      this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    }
    scene.add(this.sun, this.sun.target);
    scene.fog = new THREE.FogExp2(0x9ab0c8, this.fogBase);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    this.envSky = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), skyMat);
    this.envScene.add(this.envSky);
    this.envTime = -99;
    this.nightListeners = [];
    this.night = 0;
    this.rain = null;
  }

  setTime(h) { this.time = ((h % 24) + 24) % 24; this.apply(true); }
  setWeather(w) {
    this.weather = w;
    this.wetness = w === 'rain' ? 1 : 0;
    if (w === 'rain' && !this.rain) this.makeRain();
    if (this.rain) this.rain.visible = w === 'rain';
    this.apply(true);
  }
  get grip() { return 1 - 0.3 * this.wetness - (this.weather === 'fog' ? 0.04 : 0); }

  sunElevation() { return Math.sin(((this.time - 6) / 12) * Math.PI) * 62; }

  apply(force = false) {
    const el = this.sunElevation();
    const s = sample(el);
    const az = ((this.time - 6) / 12) * Math.PI;
    const elr = el * Math.PI / 180;
    const dir = new THREE.Vector3(Math.cos(az) * Math.cos(elr), Math.sin(elr), 0.45 * Math.cos(elr)).normalize();
    const u = this.skyUniforms;
    const wet = this.weather === 'rain', fog = this.weather === 'fog';
    const grey = (c, k) => { const g = (c.r + c.g + c.b) / 3; return c.clone().lerp(new THREE.Color(g, g, g), k); };
    const overcast = wet ? 0.75 : fog ? 0.5 : 0;
    u.zenith.value.copy(grey(s.zen, overcast).multiplyScalar(wet ? 0.6 : 1));
    u.horizon.value.copy(grey(s.hor, overcast));
    u.sunDir.value.copy(dir);
    u.sunColor.value.copy(s.sun).multiplyScalar(wet ? 0.15 : fog ? 0.5 : 1);
    this.night = THREE.MathUtils.clamp((-el + 2) / 10, 0, 1);
    u.stars.value = wet ? 0 : this.night * (fog ? 0.3 : 1);
    u.haze.value = fog ? 2 : 1;
    u.ground.value.copy(s.ambGnd).multiplyScalar(0.6);
    // luces
    const light = el > 0 ? dir : u.moonDir.value;
    this.sunDir = light.clone();
    this.sun.color.copy(el > -3 ? s.sun : new THREE.Color(0x8090c0));
    this.sun.intensity = (el > -3 ? s.sunI : 0.22) * (wet ? 0.35 : fog ? 0.6 : 1);
    this.hemi.color.copy(s.ambSky); this.hemi.groundColor.copy(s.ambGnd);
    this.hemi.intensity = s.amb * (wet ? 0.85 : 1) * 1.1;
    this.scene.fog.color.copy(grey(s.fog, overcast));
    this.scene.fog.density = this.fogBase * (fog ? 9 : wet ? 3.5 : 1);
    this.renderer.toneMappingExposure = 1.0 + this.night * 0.25;
    for (const f of this.nightListeners) f(this.night, this);
    if (force || Math.abs(this.time - this.envTime) > 0.3) this.updateEnvMap();
  }

  updateEnvMap() {
    this.envTime = this.time;
    const old = this.envRT;
    this.envRT = this.pmrem.fromScene(this.envScene, 0, 0.1, 100);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.55 + (1 - this.night) * 0.45;
    if (old) old.dispose();
  }

  makeRain() {
    const n = this.quality.particles > 1 ? 2600 : this.quality.particles > 0 ? 1500 : 700;
    const pos = new Float32Array(n * 6);
    this.rainData = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { this.rainData[i * 3] = (Math.random() - 0.5) * 60; this.rainData[i * 3 + 1] = Math.random() * 30; this.rainData[i * 3 + 2] = (Math.random() - 0.5) * 60; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xaab8cc, transparent: true, opacity: 0.45, fog: true }));
    this.rain.frustumCulled = false;
    this.scene.add(this.rain);
  }

  // cam: cámara activa; target: punto a seguir (auto) para la sombra
  update(dt, cam, target, carVel) {
    if (this.dynamic) { this.time = (this.time + dt * this.timeSpeed) % 24; this.apply(false); }
    this.sky.position.copy(cam.position);
    if (target) {
      this.sun.target.position.copy(target);
      this.sun.position.copy(target).addScaledVector(this.sunDir || new THREE.Vector3(0, 1, 0), 120);
    }
    if (this.rain && this.rain.visible) {
      const a = this.rain.geometry.attributes.position.array, d = this.rainData;
      const n = d.length / 3;
      const vx = carVel ? -carVel.x * 0.04 : 0, vz = carVel ? -carVel.z * 0.04 : 0;
      for (let i = 0; i < n; i++) {
        d[i * 3 + 1] -= dt * 24;
        if (d[i * 3 + 1] < 0) { d[i * 3 + 1] += 30; d[i * 3] = (Math.random() - 0.5) * 60; d[i * 3 + 2] = (Math.random() - 0.5) * 60; }
        const x = cam.position.x + d[i * 3], y = cam.position.y - 8 + d[i * 3 + 1], z = cam.position.z + d[i * 3 + 2];
        a[i * 6] = x; a[i * 6 + 1] = y; a[i * 6 + 2] = z;
        a[i * 6 + 3] = x + vx; a[i * 6 + 4] = y + 0.55; a[i * 6 + 5] = z + vz;
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
    }
  }

  dispose() {
    this.envRT?.dispose(); this.pmrem.dispose();
    if (this.rain) { this.rain.geometry.dispose(); this.scene.remove(this.rain); }
  }
}
