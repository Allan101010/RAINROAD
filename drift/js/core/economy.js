// Economía y progresión: niveles, recompensas, recompensa diaria, misiones y logros.
// Pensada para avanzar jugando: un drift decente de 3 minutos paga ~1.500–3.000 monedas;
// el segundo auto cuesta 12.000–18.000 (≈ 6–8 sesiones).
import { CARS, CAR_BY_ID } from '../data/cars.js';
import { TRACKS } from '../data/tracks.js';

export const xpForLevel = lvl => Math.round(800 * Math.pow(lvl - 1, 1.45));
export function levelFromXp(xp) {
  let l = 1;
  while (l < 60 && xp >= xpForLevel(l + 1)) l++;
  return l;
}

export const DAILY_REWARDS = [500, 800, 1200, 1600, 2200, 3000, 5000];

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function weekKey() {
  const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${Math.ceil(((t - y) / 86400000 + 1) / 7)}`;
}
function dayDiff(a, b) { return Math.round((new Date(b) - new Date(a)) / 86400000); }

export function dailyStatus(p) {
  const t = today();
  if (p.daily.last === t) return { available: false, streak: p.daily.streak, day: p.daily.streak };
  const cont = p.daily.last && dayDiff(p.daily.last, t) === 1;
  const streak = cont ? p.daily.streak % 7 + 1 : 1;
  return { available: true, streak, reward: DAILY_REWARDS[streak - 1] };
}
export function claimDaily(p) {
  const s = dailyStatus(p);
  if (!s.available) return 0;
  p.daily = { last: today(), streak: s.streak };
  p.coins += s.reward;
  p.stats.coinsEarned += s.reward;
  return s.reward;
}

// ---------- Misiones ----------
// stat: clave de las estadísticas de sesión que suma progreso
const DAILY_TEMPLATES = [
  { id: 'd_points', stat: 'score', goals: [15000, 30000, 60000], reward: [600, 900, 1400] },
  { id: 'd_trans', stat: 'transitions', goals: [5, 10, 20], reward: [500, 800, 1200] },
  { id: 'd_sessions', stat: 'sessions', goals: [2, 3, 5], reward: [400, 600, 900] },
  { id: 'd_driftkm', stat: 'driftKm', goals: [1, 2, 4], reward: [500, 800, 1300] },
  { id: 'd_chain', stat: 'bestChain', goals: [3000, 6000, 12000], reward: [600, 900, 1500], max: true },
  { id: 'd_long', stat: 'longestDrift', goals: [5, 8, 12], reward: [500, 800, 1200], max: true },
  { id: 'd_angle', stat: 'maxAngle', goals: [45, 60, 70], reward: [400, 600, 900], max: true },
  { id: 'd_clean', stat: 'cleanSessions', goals: [1, 2, 3], reward: [600, 900, 1400] },
  { id: 'd_race', stat: 'racesFinished', goals: [1, 2, 3], reward: [500, 800, 1200] },
];
const WEEKLY_TEMPLATES = [
  { id: 'w_points', stat: 'score', goals: [250000], reward: [6000] },
  { id: 'w_wins', stat: 'wins', goals: [5], reward: [5000] },
  { id: 'w_driftkm', stat: 'driftKm', goals: [15], reward: [5000] },
  { id: 'w_tracks', stat: 'tracksPlayed', goals: [4], reward: [4000], set: true },
  { id: 'w_trans', stat: 'transitions', goals: [120], reward: [4500] },
];

function seeded(seedStr) {
  let s = 0; for (const c of seedStr) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}

export function ensureMissions(p) {
  const d = today(), w = weekKey();
  if (!p.missions || p.missions.day !== d) {
    const rnd = seeded(d);
    const pool = [...DAILY_TEMPLATES];
    const list = [];
    for (let i = 0; i < 3; i++) {
      const tpl = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      const tier = Math.min(2, Math.floor(rnd() * 3));
      list.push({ id: tpl.id, stat: tpl.stat, goal: tpl.goals[tier], reward: tpl.reward[tier], progress: 0, claimed: false, max: !!tpl.max });
    }
    p.missions = { day: d, list, week: p.missions?.week, weekly: p.missions?.weekly };
  }
  if (p.missions.week !== w || !p.missions.weekly) {
    const rnd = seeded(w);
    const pool = [...WEEKLY_TEMPLATES];
    const weekly = [];
    for (let i = 0; i < 3; i++) {
      const tpl = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      weekly.push({ id: tpl.id, stat: tpl.stat, goal: tpl.goals[0], reward: tpl.reward[0], progress: 0, claimed: false, set: !!tpl.set, seen: [] });
    }
    p.missions.week = w; p.missions.weekly = weekly;
  }
  return p.missions;
}

export function progressMissions(p, sess) {
  ensureMissions(p);
  const done = [];
  for (const m of [...p.missions.list, ...p.missions.weekly]) {
    if (m.claimed) continue;
    const before = m.progress;
    const val = sess[m.stat] || 0;
    if (m.set) { if (sess.track && !m.seen.includes(sess.track)) { m.seen.push(sess.track); m.progress = m.seen.length; } }
    else if (m.max) m.progress = Math.max(m.progress, val);
    else m.progress += val;
    if (before < m.goal && m.progress >= m.goal) done.push(m);
  }
  return done;
}

export function claimMission(p, m) {
  if (m.claimed || m.progress < m.goal) return 0;
  m.claimed = true; p.coins += m.reward; p.stats.coinsEarned += m.reward;
  addXp(p, Math.round(m.reward / 4));
  return m.reward;
}

// ---------- Logros ----------
export const ACHIEVEMENTS = [
  { id: 'first_drift', test: s => s.driftTotal > 0, reward: 300 },
  { id: 'chain_5k', test: s => s.bestChain >= 5000, reward: 800 },
  { id: 'chain_20k', test: s => s.bestChain >= 20000, reward: 2500 },
  { id: 'chain_50k', test: s => s.bestChain >= 50000, reward: 6000 },
  { id: 'long_10', test: s => s.longestDrift >= 10, reward: 1200 },
  { id: 'total_1m', test: s => s.driftTotal >= 1e6, reward: 5000 },
  { id: 'trans_100', test: s => s.transitions >= 100, reward: 1500 },
  { id: 'km_50', test: s => s.distanceKm >= 50, reward: 2000 },
  { id: 'drift_km_10', test: s => s.driftKm >= 10, reward: 2500 },
  { id: 'win_1', test: s => s.wins >= 1, reward: 800 },
  { id: 'win_10', test: s => s.wins >= 10, reward: 4000 },
  { id: 'champ_1', test: s => s.championships >= 1, reward: 6000 },
  { id: 'cars_3', test: (s, p) => Object.keys(p.garage).length >= 3, reward: 1500 },
  { id: 'cars_8', test: (s, p) => Object.keys(p.garage).length >= 8, reward: 8000 },
  { id: 'tracks_all', test: (s, p) => p.unlockedTracks.length >= TRACKS.length, reward: 6000 },
  { id: 'full_upgrade', test: (s, p) => Object.values(p.garage).some(g => ['engine', 'turbo', 'transmission', 'differential', 'suspension', 'brakes', 'tires', 'ecu', 'steering'].every(k => (g.up[k] || 0) >= 3)), reward: 5000 },
  { id: 'level_10', test: (s, p) => p.level >= 10, reward: 3000 },
  { id: 'level_25', test: (s, p) => p.level >= 25, reward: 10000 },
  { id: 'sessions_50', test: s => s.sessions >= 50, reward: 3000 },
];

export function checkAchievements(p) {
  const got = [];
  for (const a of ACHIEVEMENTS) {
    if (p.achievements[a.id]) continue;
    if (a.test(p.stats, p)) { p.achievements[a.id] = Date.now(); p.coins += a.reward; p.stats.coinsEarned += a.reward; got.push(a); }
  }
  return got;
}

export function addXp(p, xp) {
  const before = p.level;
  p.xp += Math.round(xp);
  p.level = levelFromXp(p.xp);
  const unlocked = [];
  if (p.level > before) {
    for (let l = before + 1; l <= p.level; l++) {
      const bonus = 500 + l * 150;
      p.coins += bonus; p.stats.coinsEarned += bonus;
      unlocked.push({ level: l, bonus, cars: CARS.filter(c => c.level === l).map(c => c.id), tracks: TRACKS.filter(t => t.level === l).map(t => t.id) });
    }
  }
  return unlocked;
}

// Recompensa al terminar una sesión. res: { mode, score, position, finished, clean, laps, track, bestLap }
export function sessionReward(res, eventMul = 1) {
  let coins = 0, xp = 60;
  if (res.score) { coins += res.score / 30; xp += res.score / 25; }
  if (res.finished) { coins += 150; xp += 80; }
  if (res.position) { coins += [0, 1500, 900, 500, 250][Math.min(4, res.position)] || 100; xp += [0, 400, 250, 150][Math.min(3, res.position)] || 60; }
  if (res.clean) coins += 200;
  if (res.stars) coins += res.stars * 300;
  if (res.mode === 'free') coins *= 0.5;
  coins = Math.round(Math.min(25000, coins * eventMul) / 10) * 10;
  return { coins, xp: Math.round(xp * eventMul) };
}

export function buyCar(p, carId) {
  const car = CAR_BY_ID[carId];
  if (!car || p.garage[carId]) return { ok: false, reason: 'owned' };
  if (p.level < car.level) return { ok: false, reason: 'level' };
  if (p.coins < car.price) return { ok: false, reason: 'coins' };
  p.coins -= car.price;
  return { ok: true };
}

export function spend(p, amount) {
  if (p.coins < amount) return false;
  p.coins -= amount;
  return true;
}

// Evento especial de la semana (rota según la fecha)
export const EVENT_POOL = [
  { id: 'ev_rain_port', track: 'port', mode: 'drift', time: 'night', weather: 'rain', restrict: { drivetrain: 'RWD' }, mul: 2 },
  { id: 'ev_touge_dawn', track: 'touge', mode: 'drift', time: 'dawn', weather: 'fog', restrict: {}, mul: 1.8 },
  { id: 'ev_neon_tt', track: 'neon', mode: 'timeattack', time: 'night', weather: 'clear', restrict: {}, mul: 1.7 },
  { id: 'ev_classic', track: 'koyo', mode: 'drift', time: 'sunset', weather: 'clear', restrict: { maxPower: 200 }, mul: 2.2 },
  { id: 'ev_mountain_race', track: 'mountain', mode: 'race', time: 'day', weather: 'rain', restrict: {}, mul: 1.8 },
  { id: 'ev_awd', track: 'industrial', mode: 'race', time: 'sunset', weather: 'fog', restrict: { drivetrain: 'AWD' }, mul: 2 },
];
export function currentEvents() {
  const w = weekKey();
  const rnd = seeded(w);
  const pool = [...EVENT_POOL];
  const out = [];
  for (let i = 0; i < 3; i++) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return out;
}
