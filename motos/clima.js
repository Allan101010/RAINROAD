// Noche y lluvia: faro de la moto, resplandor de las luces, gotas, salpique y relámpagos. Van con la cámara, así sirven en cualquier ruta.
import * as T from 'three';
import { mojado } from './mundo.js';
const V = (x, y, z = 0) => new T.Vector3(x, y, z), lim = (v, a, b) => v < a ? a : v > b ? b : v;
export const LLUVIAS = ['Seco', 'Lluvia', 'Aguacero'];
// agarre y freno según el suelo: asfalto, lastre, zacate, barro, tierra de pista
export const MOJA = [[1, 1, 1, 1, 1], [.74, .90, .76, .80, .80], [.62, .84, .68, .72, .70]], PESA = [[1, 1, 1, 1, 1], [1, 1.1, 1.2, 1.15, 1.35], [1.25, 1.25, 1.4, 1.3, 1.7]];

export function creaClima() {
  const raiz = new T.Group(), NG = 1700; let antL = null, noche = 0, ll = 0, ray = 0, prox = 9, trueno = 0;
  // gotas: rayitas en una caja que se repite alrededor de la cámara
  const g = new T.InstancedBufferGeometry(), az = new Float32Array(NG * 4); for (let i = 0; i < az.length; i++) az[i] = Math.random(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('q', new T.InstancedBufferAttribute(az, 4));
  const U = { c: { value: V(0, 0) }, v: { value: V(0, -9) }, ca: { value: V(0, 0) }, co: { value: new T.Color('#cfd8de') }, a: { value: .3 } }, mg = new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `attribute vec4 q; uniform vec3 c, v, ca; varying float o; varying vec2 w; void main(){ vec3 B = vec3(26., 15., 26.), p = mod(q.xyz * B - c, B) - B * .5; p.y += 1.5; vec3 e = v * (.9 + .25 * q.w); vec3 l = e * .040; float d = length(p); vec3 s = normalize(cross(l, p) + 1e-4) * (.0045 + d * .0022); vec3 k = ca + p + l * (position.y - .5) + s * (position.x - .5); o = smoothstep(.4, 1.3, d) * (1. - smoothstep(9., 13., d)); w = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(k, 1.); }`,
    fragmentShader: 'uniform vec3 co; uniform float a; varying float o; varying vec2 w; void main(){ gl_FragColor = vec4(co, a * o * (1. - abs(w.x * 2. - 1.)) * smoothstep(0., .5, w.y) * smoothstep(1., .8, w.y)); }' });
  const gotas = new T.Mesh(g, mg); gotas.frustumCulled = false; gotas.renderOrder = 6; gotas.visible = false; raiz.add(gotas);
  // faro de la moto: uno solo que alumbra de verdad, más el resplandor que se ve de frente
  const faro = new T.SpotLight('#fff1d8', 0, 160, .56, 1, .62); raiz.add(faro, faro.target); faro.visible = false;
  // luces de los otros: resplandor y mancha en el piso
  const NB = 96, bp = new Float32Array(NB * 3), bc = new Float32Array(NB * 3), bs = new Float32Array(NB), gb = new T.BufferGeometry(); gb.setAttribute('position', new T.BufferAttribute(bp, 3)); gb.setAttribute('c', new T.BufferAttribute(bc, 3)); gb.setAttribute('s', new T.BufferAttribute(bs, 1)); const alto = { value: 700 };
  const brillo = new T.Points(gb, new T.ShaderMaterial({ uniforms: { h: alto }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec3 c; attribute float s; uniform float h; varying vec3 k; void main(){ k = c; vec4 p = modelViewMatrix * vec4(position, 1.); p.xyz *= 1. - 1.3 / max(2.6, length(p.xyz)); gl_Position = projectionMatrix * p; gl_PointSize = s <= 0. ? 0. : clamp(s * h / max(.5, -p.z), 5., 260.); }', fragmentShader: 'varying vec3 k; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - r), 2.6) * .8 + smoothstep(.20, .06, r); gl_FragColor = vec4(k * a, 1.); }' })); brillo.frustumCulled = false; brillo.renderOrder = 5; brillo.visible = false; raiz.add(brillo);
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; { const x = c.getContext('2d'), I = x.createImageData(64, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) { const u = 1 - j / 127, w = .18 + .82 * u, a = Math.max(0, 1 - ((i - 31.5) / 32 / w) ** 2) ** 1.5 * Math.min(1, u * 9) * (1 - u) ** 1.3; I.data.set([255 * a, 246 * a, 224 * a, 255], (j * 64 + i) * 4); } x.putImageData(I, 0, 0); } const tm = new T.CanvasTexture(c); tm.colorSpace = T.SRGBColorSpace;
  const gm = new T.PlaneGeometry(1, 1); gm.rotateX(-Math.PI / 2); gm.rotateY(-Math.PI / 2); gm.translate(.5, 0, 0); const mancha = new T.InstancedMesh(gm, new T.MeshBasicMaterial({ map: tm, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .55, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false, toneMapped: false }), 24); mancha.frustumCulled = false; mancha.count = 0; raiz.add(mancha);
  const MI = new T.Matrix4(), ME = new T.Matrix4(), P = V(0, 0), D = V(0, 0), antes = V(0, 0), dx = V(0, 0); let nb = 0;
  const punto = (p, s, r, gr, b) => { if (nb >= NB) return; bp.set([p.x, p.y, p.z], nb * 3); bc.set([r, gr, b], nb * 3); bs[nb++] = s; };
  return {
    raiz, punto, get noche() { return noche; }, get ll() { return ll; }, get luzP() { return noche ? .16 : 1; },
    pon(n, l) { noche = n ? 1 : 0; ll = l; mojado.value = l ? l === 2 ? 1 : .8 : 0; gotas.visible = !!l; g.instanceCount = l === 2 ? NG : 750; U.a.value = (l === 2 ? .85 : .7) * (n ? .8 : 1); U.co.value.set(n ? '#8795a3' : '#dbe3e8'); faro.visible = brillo.visible = !!n; faro.intensity = n ? 150 : 0; antL = 0; mancha.visible = !!n; prox = 8; },
    // luces de la moto propia y del tráfico
    luces(moto, S, act, otros = []) { for (const k of moto.userData.kit || []) k.visible = !!noche;
      if (!noche) return; nb = 0; { const l = moto.userData.luz; if (l !== antL) { antL = l; faro.color.set(l ? l[0] : '#fff1d8'); faro.intensity = 150 * (l ? l[1] : 1); } } const m = moto.userData.m, M = moto.matrixWorld; moto.updateWorldMatrix(true, false); faro.position.set(m.L * .78 + .12, 2.3, 0).applyMatrix4(M); faro.target.position.set(m.L + 20, .1, 0).applyMatrix4(M); let k = 0; P.set(-.33, .86, 0).applyMatrix4(M); punto(P, .34 + (S.ax < -2 ? .22 : 0), .9, .05, .03);
      for (const o of act) { o.g.updateWorldMatrix(true, false); const W = o.g.matrixWorld, h = o.L / 2 + .3, y = o.moto ? .92 : o.pesado ? .95 : .72, z = o.moto ? [0] : [-.62, .62]; if (!o.g.visible) continue; D.set(1, 0, 0).transformDirection(W); P.setFromMatrixPosition(W).sub(raiz.userData.cam || V(0, 0)).normalize(); const f = -P.dot(D); for (const s of z) { P.set(h, y, s).applyMatrix4(W); if (f > -.1) punto(P, 1.6 + 3.6 * Math.max(0, f) ** 6, 1, .93, .78); P.set(-h, y + .1, s).applyMatrix4(W); if (f < .1) punto(P, .46 + (o.v < o.v0 * .6 ? .18 : 0), .85, .04, .02); } if (k < 24) { ME.makeScale(o.moto ? 13 : 17, 1, o.moto ? 4.5 : 7); MI.makeTranslation(h + .3, .05, 0).multiply(ME).premultiply(W); mancha.setMatrixAt(k++, MI); } }
      for (const f of otros) f(punto); mancha.count = k; mancha.instanceMatrix.needsUpdate = true; for (let i = nb; i < NB; i++) bs[i] = 0; for (const q of ['position', 'c', 's']) gb.attributes[q].needsUpdate = true;
    },
    cada(dt, cam, al, techo = 0) {
      gotas.visible = ll > 0 && !techo;
      raiz.userData.cam = cam.position; alto.value = al; if (!ll) return 0; dx.copy(cam.position).sub(antes).divideScalar(Math.max(dt, .008)); if (dx.length() > 90) dx.set(0, 0, 0); antes.copy(cam.position); const B = [26, 15, 26]; U.ca.value.copy(cam.position);
      D.set(1.1, ll === 2 ? -11.5 : -9, .5); P.copy(D).sub(dx); U.v.value.lerp(P, .25); const q = U.c.value; q.x = (q.x - P.x * dt) % B[0]; q.y = (q.y - P.y * dt) % B[1]; q.z = (q.z - P.z * dt) % B[2];
      // relámpagos en el aguacero: destello y después el trueno
      ray = Math.max(0, ray - dt * 3.2); let suena = 0; if (trueno > 0 && (trueno -= dt) <= 0) suena = 1; if (ll === 2 && (prox -= dt) < 0) { prox = 11 + Math.random() * 22; ray = 1; trueno = .6 + Math.random() * 2.4; } return suena;
    },
    get rayo() { return ray > 0 ? ray * (Math.sin(ray * 31) > -.2 ? 1 : .25) : 0; }
  };
}
