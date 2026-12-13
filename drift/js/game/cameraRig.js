// Cámaras: persecución (lejos/cerca), capó, interior y cinematográfica de repetición.
// La de persecución gira hacia la dirección de la velocidad en los derrapes y abre el FOV
// con la velocidad; hay sacudidas en choques y a alta velocidad.
import * as THREE from 'three';

export const CAMERA_MODES = ['chase', 'close', 'hood', 'cockpit'];

export class CameraRig {
  constructor(camera) {
    this.cam = camera;
    this.mode = 0;
    this.pos = new THREE.Vector3(0, 5, -10);
    this.look = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.shake = 0;
    this.baseFov = 62;
    this.cine = null;
    this.tmp = new THREE.Vector3();
  }

  setMode(i) { this.mode = ((i % CAMERA_MODES.length) + CAMERA_MODES.length) % CAMERA_MODES.length; this.snap = true; }
  next() { this.setMode(this.mode + 1); return CAMERA_MODES[this.mode]; }
  bump(v) { this.shake = Math.min(1.2, this.shake + v); }

  // veh: estado físico; model: CarModel (para posiciones de capó/interior)
  update(dt, veh, model, track) {
    const cam = this.cam;
    const fx = Math.sin(veh.heading), fz = Math.cos(veh.heading);
    const speed = veh.speed;
    const mode = CAMERA_MODES[this.mode];
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const sh = this.shake * 0.25 + Math.min(0.05, Math.max(0, speed - 40) * 0.002);
    const jitter = () => (Math.random() - 0.5) * sh;
    if (mode === 'chase' || mode === 'close') {
      // dirección de la cámara: mezcla entre el rumbo y la velocidad (se ve el ángulo del drift)
      const velYaw = speed > 3 ? Math.atan2(veh.vx, veh.vz) : veh.heading;
      let d = velYaw - veh.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
      const targetYaw = veh.heading + d * 0.55;
      let dy = targetYaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.yaw += dy * Math.min(1, dt * (this.snap ? 100 : 4.5));
      const far = mode === 'chase';
      const dist = (far ? 6.4 : 4.6) + Math.min(2.2, speed * 0.035);
      const h = (far ? 2.3 : 1.6) + Math.min(0.6, speed * 0.01);
      const tx = veh.x - Math.sin(this.yaw) * dist, tz = veh.z - Math.cos(this.yaw) * dist;
      let ty = veh.y + h;
      // no meterse bajo el terreno de la pista
      if (track) ty = Math.max(ty, track.heightAt(tx, tz) + 0.8);
      const target = this.tmp.set(tx, ty, tz);
      if (this.snap) { this.pos.copy(target); this.snap = false; }
      else {
        const k = 1 - Math.exp(-dt * (far ? 7 : 9));
        this.pos.lerp(target, k);
        this.pos.y += (ty - this.pos.y) * (1 - Math.exp(-dt * 10));
      }
      cam.position.set(this.pos.x + jitter(), this.pos.y + jitter(), this.pos.z + jitter());
      this.look.set(veh.x + fx * 1.5, veh.y + (far ? 0.9 : 0.75), veh.z + fz * 1.5);
      cam.lookAt(this.look);
      cam.fov = this.baseFov + Math.min(16, speed * 0.22);
    } else {
      const root = model.root;
      root.updateMatrixWorld();
      const P = model.P;
      const local = mode === 'hood'
        ? new THREE.Vector3(0, P.hood + 0.22, model.cgShift + P.zFront - P.c0 * P.len * 0.75)
        : new THREE.Vector3(0.36, P.top(P.c0) + 0.32, model.cgShift + P.zFront - (P.c1 + (P.c2 - P.c1) * 0.4) * P.len - 0.1);
      const p = local.applyMatrix4(model.body.matrixWorld);
      cam.position.set(p.x + jitter() * 0.3, p.y + jitter() * 0.3, p.z);
      const ahead = new THREE.Vector3(local.x, local.y - (mode === 'hood' ? 0.3 : 0.15), local.z + 10).applyMatrix4(model.body.matrixWorld);
      cam.lookAt(ahead);
      cam.fov = (mode === 'cockpit' ? 70 : 66) + Math.min(10, speed * 0.15);
      this.yaw = veh.heading; this.snap = true;
    }
    model.interior.visible = mode !== 'hood';
    cam.updateProjectionMatrix();
  }

  // Cámara cinematográfica: tomas al costado de la pista, aéreas y en órbita.
  cinematic(dt, x, y, z, heading, speed, track, t) {
    const cam = this.cam;
    if (!this.cine || this.cine.timer <= 0 || cam.position.distanceTo(this.tmp.set(x, y, z)) > 70) {
      const kind = ['side', 'heli', 'orbit', 'low', 'side'][Math.floor(Math.random() * 5)];
      let p;
      if (track && track.samples.length && (kind === 'side' || kind === 'low')) {
        const pr = track.project(x, z);
        const N = track.samples.length;
        const s = track.samples[(pr.i + 18 + N) % N];
        const side = Math.random() < 0.5 ? 1 : -1;
        const d = s.w / 2 + 4;
        p = new THREE.Vector3(s.x + s.lx * d * side, s.y + (kind === 'low' ? 0.6 : 2.5), s.z + s.lz * d * side);
      } else {
        const a = heading + (Math.random() - 0.5) * 2;
        p = new THREE.Vector3(x + Math.sin(a) * 14, y + (kind === 'heli' ? 16 : 3), z + Math.cos(a) * 14);
      }
      this.cine = { kind, p, timer: 3.5 + Math.random() * 2.5, a: Math.random() * 6.28, fov: kind === 'side' ? 32 : 55 };
    }
    const c = this.cine;
    c.timer -= dt;
    if (c.kind === 'orbit') { c.a += dt * 0.5; cam.position.set(x + Math.sin(c.a) * 8, y + 2.2, z + Math.cos(c.a) * 8); }
    else if (c.kind === 'heli') { c.p.lerp(this.tmp.set(x - Math.sin(heading) * 20, y + 14, z - Math.cos(heading) * 20), dt * 0.8); cam.position.copy(c.p); }
    else cam.position.copy(c.p);
    cam.lookAt(x, y + 0.7, z);
    cam.fov += (c.fov - cam.fov) * Math.min(1, dt * 3);
    cam.updateProjectionMatrix();
  }
}
