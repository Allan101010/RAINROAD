// Escena del menú/garaje: piso reflectante, tiras de luz, plataforma giratoria y cámara
// cinematográfica que orbita el auto. También sirve para la vista previa del concesionario.
import * as THREE from 'three';
import { CarModel } from './carModel.js';

export class Showroom {
  constructor(app) {
    this.app = app;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07090d);
    this.scene.fog = new THREE.Fog(0x07090d, 18, 42);
    const s = this.scene;
    // piso
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.28, metalness: 0.6 });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    s.add(floor);
    // plataforma
    this.turntable = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.7, 0.12, 64), new THREE.MeshStandardMaterial({ color: 0x1d2027, roughness: 0.35, metalness: 0.7 }));
    disc.position.y = 0.06; disc.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.66, 0.03, 8, 96), new THREE.MeshBasicMaterial({ color: 0x19e3ff }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.1;
    s.add(disc, ring, this.turntable);
    this.turntable.position.y = 0.12;
    // tiras de luz en el techo y paredes
    const strip = new THREE.MeshBasicMaterial({ color: 0xdff6ff });
    for (let i = -3; i <= 3; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 14), strip); m.position.set(i * 2.2, 7, 0); s.add(m); }
    const neon = new THREE.MeshBasicMaterial({ color: 0x19e3ff });
    const neon2 = new THREE.MeshBasicMaterial({ color: 0xff3c6a });
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.5, 0.08), k % 2 ? neon2 : neon);
      m.position.set(Math.cos(a) * 16, 1.75, Math.sin(a) * 16);
      s.add(m);
    }
    // paredes oscuras
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 9, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x0c0e13, roughness: 0.9, side: THREE.BackSide }));
    wall.position.y = 4.5; s.add(wall);
    // franjas de luz horizontales en la pared del fondo y paneles del piso
    const band = new THREE.MeshBasicMaterial({ color: 0x2a3a4a });
    for (const [y, h] of [[0.6, 0.05], [2.8, 0.03], [5.2, 0.08]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(16.9, 16.9, h, 64, 1, true, Math.PI * 0.15, Math.PI * 1.7), band);
      b.position.y = y; s.add(b);
    }
    const grid = new THREE.GridHelper(32, 16, 0x1b2a36, 0x141c24);
    grid.position.y = 0.005; s.add(grid);
    // luces
    s.add(new THREE.HemisphereLight(0xbfd8ff, 0x101015, 0.45));
    const key = new THREE.SpotLight(0xffffff, 95, 30, 0.6, 0.5, 1.6);
    key.position.set(4, 8, 5); key.castShadow = app.quality.shadows > 0;
    key.shadow.mapSize.set(1024, 1024);
    s.add(key, key.target);
    const rim = new THREE.SpotLight(0x19e3ff, 60, 30, 0.7, 0.6, 1.6); rim.position.set(-6, 4, -6); s.add(rim, rim.target);
    const rim2 = new THREE.SpotLight(0xff3c6a, 40, 30, 0.7, 0.6, 1.6); rim2.position.set(6, 3, -6); s.add(rim2, rim2.target);
    // mapa de reflejos del propio garaje
    const pm = new THREE.PMREMGenerator(app.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x111318);
    for (let i = -3; i <= 3; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.2, 14), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.position.set(i * 2.2, 7, 0); envScene.add(m); }
    const sideA = new THREE.Mesh(new THREE.PlaneGeometry(20, 3), new THREE.MeshBasicMaterial({ color: 0x19e3ff, side: THREE.DoubleSide })); sideA.position.set(-12, 2, 0); sideA.rotation.y = Math.PI / 2; envScene.add(sideA);
    const sideB = new THREE.Mesh(new THREE.PlaneGeometry(20, 3), new THREE.MeshBasicMaterial({ color: 0xff3c6a, side: THREE.DoubleSide })); sideB.position.set(12, 2, 0); sideB.rotation.y = -Math.PI / 2; envScene.add(sideB);
    this.envRT = pm.fromScene(envScene, 0.02);
    s.environment = this.envRT.texture;
    pm.dispose();
    this.angle = 0.6; this.t = 0; this.shot = 0;
    this.model = null;
    this.focus = 'orbit'; // orbit | front | side | rear | wheel
  }

  setCar(car, custom) {
    if (this.model) { this.turntable.remove(this.model.root); this.model.dispose(); }
    this.model = new CarModel(car, custom, { quality: Math.max(1, this.app.quality.level) });
    this.model.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.turntable.add(this.model.root);
    this.model.setLights(true, 0.2, false);
    this.carId = car.id;
  }

  refresh(custom) { if (this.model) { const car = this.model.car; this.setCar(car, custom); } }

  setFocus(f) { this.focus = f; }

  update(dt, cam) {
    this.t += dt;
    if (this.focus === 'orbit') this.turntable.rotation.y += dt * 0.12;
    else this.turntable.rotation.y += (0 - this.turntable.rotation.y) * Math.min(1, dt * 3);
    // cámara: tomas lentas que cambian cada pocos segundos (cinemática) o fija según foco
    let pos, look = new THREE.Vector3(0, 0.75, 0);
    if (this.focus === 'orbit') {
      this.shot += dt;
      const k = Math.floor(this.shot / 7) % 3;
      const u = (this.shot % 7) / 7;
      if (k === 0) pos = new THREE.Vector3(Math.sin(0.5 + u * 0.6) * 7.2, 1.6 + u * 0.4, Math.cos(0.5 + u * 0.6) * 7.2);
      else if (k === 1) pos = new THREE.Vector3(-5.5 + u * 2, 0.7, 4.5);
      else pos = new THREE.Vector3(Math.sin(2.6 - u * 0.5) * 6.5, 2.6 - u * 0.8, Math.cos(2.6 - u * 0.5) * 6.5);
      // el auto se ve a la derecha porque el menú está a la izquierda
      look.x = -1.3;
    } else {
      const shots = { front: [3.8, 1.3, 5.6], side: [7.2, 1.2, 0.2], rear: [-3.5, 1.6, -5.8], wheel: [3.4, 0.6, 2.8], top: [0.1, 8, 3], interior: [1.2, 1.9, 0.6] };
      pos = new THREE.Vector3(...(shots[this.focus] || shots.front));
      look.x = this.focus === 'wheel' ? 0.8 : 0;
      if (this.focus === 'wheel') look.set(0.9, 0.35, 1.3);
    }
    if (!this.camPos) this.camPos = pos.clone();
    this.camPos.lerp(pos, Math.min(1, dt * (this.focus === 'orbit' ? 1.2 : 3)));
    cam.position.copy(this.camPos);
    if (!this.lookAt) this.lookAt = look.clone();
    this.lookAt.lerp(look, Math.min(1, dt * 3));
    cam.lookAt(this.lookAt);
    cam.fov = 40; cam.updateProjectionMatrix();
  }
}
