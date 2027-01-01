// Lo que se ve desde el casco: los espejos que reflejan de verdad y las gotas o el barro en la visera.
import * as T from 'three';
// ---------- espejos ----------
// una cámara ve hacia atrás y cada espejo enseña su mitad. Solo trabaja en la vista de casco
export const retro = (() => {
  let rt = null, mat = null, par = 0, L = [], puesto = 0; const c = new T.PerspectiveCamera(24, 2.6, .3, 420), a = new T.Vector3();
  const pon = v => { if (v === puesto) return; puesto = v; for (const q of L) q.o.material = v ? mat : q.m; };
  return {
    toma(moto, esp) { puesto = 0; L = []; moto.traverse(o => { if (!o.isMesh || o.material !== esp) return; const p = o.geometry.attributes.position, u = new Float32Array(p.count * 2), B = [[1e9, -1e9, 1e9, -1e9], [1e9, -1e9, 1e9, -1e9]]; for (let i = 0; i < p.count; i++) { const b = B[p.getZ(i) > 0 ? 1 : 0], z = p.getZ(i), y = p.getY(i); b[0] = Math.min(b[0], z); b[1] = Math.max(b[1], z); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); }
      for (let i = 0; i < p.count; i++) { const d = p.getZ(i) > 0 ? 1 : 0, b = B[d], x = (p.getZ(i) - b[0]) / (b[1] - b[0] || 1); u[i * 2] = (1 - x) * .56 + (d ? 0 : .44); u[i * 2 + 1] = (p.getY(i) - b[2]) / (b[3] - b[2] || 1); } o.geometry.setAttribute('uv', new T.BufferAttribute(u, 2)); L.push({ o, m: o.material }); }); },
    get hay() { return L.length; },
    pinta(R, E, S, lado, cada, yo) {
      if (!L.length) return; if (!rt) { rt = new T.WebGLRenderTarget(lado, Math.round(lado / 2.6), { type: T.HalfFloatType }); mat = new T.MeshBasicMaterial({ map: rt.texture, color: '#cfd6da', fog: false }); } else if (rt.width !== lado) rt.setSize(lado, Math.round(lado / 2.6)); const ya = puesto; pon(1); if (ya && par++ % cada) return;
      const f = Math.cos(S.psi), g = -Math.sin(S.psi); c.position.set(S.x + f * .1, S.y + 1.35, S.z + g * .1); a.set(c.position.x - f * 10, c.position.y - .55 - Math.sin(S.pit) * 10, c.position.z - g * 10); c.up.set(0, 1, 0); c.lookAt(a); c.updateMatrixWorld();
      const s = R.shadowMap.autoUpdate, v = yo.visible; yo.visible = false; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.clear(); R.render(E, c); R.setRenderTarget(null); R.shadowMap.autoUpdate = s; yo.visible = v;
    },
    apaga() { pon(0); }
  };
})();
// ---------- visera ----------
// gotas que desvían lo que hay detrás y se corren con el viento, y pringues de barro
export const visera = (() => {
  const u = { t: { value: null }, h: { value: 0 }, as: { value: 2 }, ll: { value: 0 }, lo: { value: 0 }, vi: { value: 0 }, co: { value: new T.Color(.40, .29, .19) }, lu: { value: 1 } }, es = new T.Scene(), ca = new T.Camera(), tm = new T.Vector2(); let tx = null, k = 0;
  const q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `uniform sampler2D t; uniform float h, as, ll, lo, vi, lu; uniform vec3 co; varying vec2 v;
    float r1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    vec3 gota(vec2 p, float n, float se){ vec2 g = p * n, i = floor(g), f = fract(g) - .5; float a = r1(i + se), b = r1(i + se + 7.1), c = r1(i + se + 3.7); float e = h * (.10 + .10 * c) + a * 9.; float vi_ = fract(e), ron = floor(e); b = fract(b + ron * .37); a = fract(a + ron * .61); float si = step(1. - ll * .62, fract(c + ron * .53)); vec2 o = f - (vec2(a, b) - .5) * .5; o.y *= .86; float r = (.08 + .17 * b) * smoothstep(0., .08, vi_) * smoothstep(1., .55, vi_), d = length(o); return vec3(o / max(r, .01), si * smoothstep(r, r * .72, d)); }
    vec3 corre(vec2 p, float n){ vec2 g = p * vec2(n, n * .30); float i = floor(g.x), a = r1(vec2(i, 2.)); g.y += h * (.10 + .22 * a) * (1. + vi * 2.2) * (vi > .35 ? -1. : 1.) + a * 7.; vec2 j = vec2(i, floor(g.y)); float b = r1(j + 5.), si = step(1. - ll * .42, r1(j + 9.)); vec2 f = vec2(fract(g.x) - .5 - (b - .5) * .4 - sin(g.y * 9. + a * 6.) * .05, fract(g.y) - .5); float s = vi > .35 ? -1. : 1.; vec2 o = f * vec2(1., n / (n * .30)); float d = length(o), c = smoothstep(.17, .12, d), es_ = smoothstep(.05, .0, abs(f.x)) * smoothstep(.0, .05, f.y * s) * smoothstep(.42, .0, f.y * s) * .35; return vec3(o / .17, si * max(c, es_)); }
    void main(){ vec2 p = vec2(v.x * as, v.y); vec3 c = vec3(0.); float a = 0.; if (ll > 0.) { vec3 g = gota(p, 9., 1.), g2 = gota(p + .37, 17., 4.), g3 = corre(p, 7.); vec3 m = g.z > g2.z ? g : g2; m = g3.z > m.z ? g3 : m; if (m.z > .01) { vec2 o = m.xy; float d = min(1., length(o)); c = texture2D(t, clamp(v - o * vec2(1. / as, 1.) * .075 * (.3 + d), .002, .998)).rgb; c *= 1. - .42 * smoothstep(.45, 1., d) * smoothstep(-.6, .8, o.y); c += lu * .5 * smoothstep(.34, .0, length(o - vec2(-.35, .42))); a = m.z * .94; } }
    if (lo > 0.) for (int j = 0; j < 2; j++) { float n = j == 0 ? 6. : 15.; vec2 g = p * n + float(j) * 3.3, i = floor(g), f = fract(g) - .5; float x = r1(i + 11.), y = r1(i + 17.), z = r1(i + 23.); float an = atan(f.y, f.x), ra = (.05 + .16 * y * y) * (1. + .28 * sin(an * 5. + x * 6.) + .16 * sin(an * 9. + y * 6.)); float m = step(1. - lo * .55, z) * smoothstep(ra, ra * .6, length(f - (vec2(x, y) - .5) * .5)) * smoothstep(.12, .42, length((v - vec2(.5, .55)) * vec2(1., 1.1))); if (m > .01) { c = mix(c, co * (.7 + .6 * y) * (.35 + .65 * lu), m); a = max(a, m * .93); } }
    if (a < .01) discard; gl_FragColor = vec4(c, a); }` })); q.frustumCulled = false; es.add(q);
  return (R, dt, ll, lodo, v, as, luz) => { k += ((ll || 0) - k) * (1 - Math.exp(-.9 * dt)); if (k < .03 && lodo < .06) { k = ll ? k : 0; return; } u.ll.value = k < .03 ? 0 : k; u.lo.value = lodo < .06 ? 0 : Math.min(1, lodo) * (1 - .6 * k); u.h.value += dt; u.vi.value = Math.min(1, v / 30); u.as.value = as; u.lu.value = luz;
    if (k >= .03) { R.getDrawingBufferSize(tm); if (!tx || tx.image.width !== tm.x || tx.image.height !== tm.y) { tx?.dispose(); tx = new T.FramebufferTexture(tm.x, tm.y); tx.minFilter = tx.magFilter = T.LinearFilter; tx.generateMipmaps = false; u.t.value = tx; } R.copyFramebufferToTexture(tx); } const ac = R.autoClear; R.autoClear = false; R.render(es, ca); R.autoClear = ac; };
})();
