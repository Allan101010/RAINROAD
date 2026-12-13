// Texturas procedurales (canvas) con caché: asfalto, concreto, pasto, tierra, ventanas, etc.
import * as THREE from 'three';

const cache = new Map();
let seed = 12345;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

function noiseFill(g, w, h, base, spread, count, size = 2) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < count; i++) {
    const v = (rnd() - 0.5) * spread;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    g.fillRect(rnd() * w, rnd() * h, size * (0.5 + rnd()), size * (0.5 + rnd()));
  }
}

function make(key, w, h, draw, repeat = true, srgb = true) {
  if (cache.has(key)) return cache.get(key);
  seed = 12345 + key.length * 77;
  const [c, g] = canvas(w, h);
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  cache.set(key, t);
  return t;
}

// Asfalto con líneas: u = través de la pista (0..1), v = a lo largo (se repite cada 8 m)
export function roadTexture(style = 'circuit') {
  return make('road_' + style, 256, 512, (g, w, h) => {
    noiseFill(g, w, h, '#3b3d41', 0.22, 9000, 2);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + rnd() * 0.08})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 30, 20 + rnd() * 50, 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(240,240,240,0.9)';
    const edge = style === 'touge' ? 0.06 : 0.035;
    g.fillRect(w * edge, 0, w * 0.018, h); g.fillRect(w * (1 - edge - 0.018), 0, w * 0.018, h);
    if (style === 'touge' || style === 'mountain' || style === 'city') {
      g.fillStyle = style === 'city' ? 'rgba(240,240,240,0.85)' : 'rgba(255,200,40,0.9)';
      if (style === 'city') g.fillRect(w * 0.495, 0, w * 0.012, h * 0.5);
      else { g.fillRect(w * 0.488, 0, w * 0.01, h); g.fillRect(w * 0.503, 0, w * 0.01, h); }
    }
  });
}

export function concreteTexture() {
  return make('concrete', 256, 256, (g, w, h) => {
    noiseFill(g, w, h, '#8a8b88', 0.18, 6000, 2);
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
  });
}

export function groundTexture(color) {
  return make('ground_' + color, 256, 256, (g, w, h) => {
    noiseFill(g, w, h, color, 0.25, 12000, 3);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.08})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 6 + rnd() * 22, 0, 7); g.fill(); }
  });
}

export function curbTexture() {
  return make('curb', 64, 64, (g, w, h) => {
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d61c2a'; g.fillRect(0, 0, w, h / 2);
  });
}

export function windowsTexture(lit) {
  return make('windows_' + lit, 128, 256, (g, w, h) => {
    g.fillStyle = lit ? '#000' : '#5b6270'; g.fillRect(0, 0, w, h);
    for (let y = 6; y < h; y += 16) for (let x = 6; x < w; x += 16) {
      const on = rnd() < 0.45;
      if (lit) g.fillStyle = on ? ['#ffd890', '#fff1c8', '#9fd8ff', '#ffb070'][(rnd() * 4) | 0] : '#000';
      else g.fillStyle = `rgba(20,30,45,${0.6 + rnd() * 0.3})`;
      g.fillRect(x, y, 9, 11);
    }
  }, true, true);
}

export function containerTexture() {
  return make('container', 128, 64, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 6) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, 0, 2, h); }
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3);
  });
}

export function corrugatedTexture() {
  return make('corr', 128, 128, (g, w, h) => {
    g.fillStyle = '#8b7a66'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x, 0, 3, h); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(120,50,20,${rnd() * 0.35})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 4 + rnd() * 16, 8 + rnd() * 30, 0, 0, 7); g.fill(); }
  });
}

export function billboardTexture(text, bg, fg) {
  return make(`bb_${text}_${bg}`, 512, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, bg); gr.addColorStop(1, '#0b0d12');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.font = 'bold italic 64px sans-serif'; g.textBaseline = 'middle';
    g.fillText(text, 24, h / 2 + 4);
  }, false);
}

export function softDot() {
  return make('dot', 64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, false, false);
}

export function smokeTexture() {
  return make('smoke', 128, 128, (g, w, h) => {
    for (let i = 0; i < 26; i++) {
      const x = 64 + (rnd() - 0.5) * 50, y = 64 + (rnd() - 0.5) * 50, r = 18 + rnd() * 30;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
  }, false, false);
}
