// Guardado local con copia de respaldo y verificación (si el guardado principal se corrompe,
// se recupera la copia). Guardado automático tras cada sesión, compra o cambio de ajustes.
import { CARS } from '../data/cars.js';

const KEY = 'dl.save';
const BAK = 'dl.save.bak';
const VERSION = 1;

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

export function defaultSettings() {
  return {
    language: 'es', music: 0.55, sfx: 0.9, engine: 0.9, quality: 'auto', fpsCap: 60, showFps: false,
    controls: 'arrows', // arrows | wheel | gyro
    steerSensitivity: 1, gyroSensitivity: 1, assist: 0.6, autoGear: true, camera: 0, haptics: true,
    hudOpacity: 1, buttonScale: 1, buttonOpacity: 0.75, layout: {}, units: 'kmh', invertGyro: false,
    playerId: null,
  };
}

const DEFAULT_COLORS = {
  hoshi_ryusei: '#d8102e', hoshi_mizu: '#f2f2f2', kaze_sora: '#2a5bd7', aozora_24: '#ffd21a', raijin_rx: '#ff7a1a',
  kaze_hikari: '#a6e22e', raijin_kaminari: '#1b1c20', vorstahl_m6: '#3a3d44', liberty_thunder: '#1a8f5a', kaze_arashi: '#19e3ff',
  tora_zenith: '#7b3cff', noblesse_lc: '#d8c27a', liberty_vortex: '#d8102e', adler_9: '#c9ccd1', kaze_sora_pro: '#ff3cc1',
};

export function defaultCarState(carId) {
  return {
    up: {}, tune: {}, ownedVisual: {},
    custom: { paint: { color: DEFAULT_COLORS[carId] || '#d8102e', finish: 'gloss', vinyl: 'none', color2: '#111111', number: 0 }, rims: 0, rimColor: '#c9ccd1', spoiler: 0, frontBumper: 0, rearBumper: 0, hood: 0, skirts: 0, diffuser: 0, rideHeight: 0, tint: 0.3, underglow: null, headlightColor: '#eaf4ff', camber: 0.03 },
    odometer: 0,
  };
}

export function defaultProfile() {
  return {
    v: VERSION,
    name: 'Piloto', avatar: 0, coins: 6000, xp: 0, level: 1,
    garage: { hoshi_ryusei: defaultCarState('hoshi_ryusei') },
    selectedCar: 'hoshi_ryusei',
    unlockedTracks: ['practice', 'koyo'],
    stats: { sessions: 0, races: 0, wins: 0, podiums: 0, driftTotal: 0, bestChain: 0, longestDrift: 0, distanceKm: 0, driftKm: 0, transitions: 0, timePlayed: 0, bestScores: {}, bestLaps: {}, coinsEarned: 0, crashes: 0, championships: 0 },
    achievements: {},
    daily: { last: null, streak: 0 },
    missions: null,
    settings: defaultSettings(),
    purchases: {}, seasonPass: { tier: 0, xp: 0, premium: false },
    createdAt: Date.now(), lastSave: 0,
  };
}

// Completa campos que falten (perfiles viejos) sin perder datos.
function migrate(p) {
  const d = defaultProfile();
  for (const k of Object.keys(d)) if (p[k] === undefined) p[k] = d[k];
  p.settings = { ...defaultSettings(), ...p.settings };
  p.stats = { ...d.stats, ...p.stats };
  for (const id of Object.keys(p.garage)) {
    if (!CARS.some(c => c.id === id)) { delete p.garage[id]; continue; }
    const def = defaultCarState(id);
    p.garage[id] = { ...def, ...p.garage[id], custom: { ...def.custom, ...p.garage[id].custom } };
  }
  if (!p.garage[p.selectedCar]) p.selectedCar = Object.keys(p.garage)[0] || 'hoshi_ryusei';
  if (!p.garage[p.selectedCar]) p.garage[p.selectedCar] = defaultCarState(p.selectedCar);
  p.v = VERSION;
  return p;
}

function read(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const { data, h } = JSON.parse(raw);
    if (hash(data) !== h) return null;
    return JSON.parse(data);
  } catch { return null; }
}

export function loadProfile() {
  const main = read(KEY);
  if (main) return { profile: migrate(main), recovered: false };
  const bak = read(BAK);
  if (bak) return { profile: migrate(bak), recovered: !!localStorage.getItem(KEY) };
  return { profile: defaultProfile(), recovered: false, fresh: true };
}

let pending = null;
export function saveProfile(p, immediate = false) {
  const doSave = () => {
    pending = null;
    p.lastSave = Date.now();
    const data = JSON.stringify(p);
    const packed = JSON.stringify({ data, h: hash(data) });
    try {
      const prev = localStorage.getItem(KEY);
      if (prev) localStorage.setItem(BAK, prev);
      localStorage.setItem(KEY, packed);
    } catch (e) { console.warn('No se pudo guardar', e); }
  };
  if (immediate) { if (pending) clearTimeout(pending); doSave(); return; }
  if (!pending) pending = setTimeout(doSave, 400);
}

// Exportar/importar progreso (para pasar a otro teléfono sin servidor)
export function exportProfile(p) {
  const data = JSON.stringify(p);
  return btoa(unescape(encodeURIComponent(JSON.stringify({ data, h: hash(data) }))));
}
export function importProfile(code) {
  const { data, h } = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
  if (hash(data) !== h) throw new Error('bad');
  return migrate(JSON.parse(data));
}

export function resetProfile() { localStorage.removeItem(KEY); localStorage.removeItem(BAK); }
