// Comprueba que cada texto que usa el juego exista en el idioma base.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import es from '../js/lang/es.js';
import { CARS } from '../js/data/cars.js';
import { TRACKS } from '../js/data/tracks.js';
import { UPGRADES, VISUAL_PARTS, PAINT_FINISHES, VINYLS } from '../js/data/parts.js';
import { COIN_PACKS, COSMETIC_PACKS } from '../js/data/store.js';
import { ACHIEVEMENTS, EVENT_POOL } from '../js/core/economy.js';
import { DRIFT_GRADES } from '../js/game/scoring.js';
import { BUTTONS } from '../js/ui/input.js';

const root = fileURLToPath(new URL('../js/', import.meta.url));
function sources() {
  return readdirSync(root, { recursive: true })
    .filter(f => f.endsWith('.js') && !f.startsWith('lib') && !f.startsWith('lang'))
    .map(f => readFileSync(join(root, f), 'utf8')).join('\n');
}

test('las claves literales existen', () => {
  const src = sources();
  const keys = new Set([...src.matchAll(/\bt\('([a-z_.A-Z0-9]+)'\s*[,)]/g)].map(m => m[1]));
  const missing = [...keys].filter(k => !(k in es));
  assert.deepEqual(missing, []);
});

test('las claves generadas desde datos existen', () => {
  const need = [];
  const add = (...k) => need.push(...k);
  for (const tr of TRACKS) add(`track.${tr.id}`, `track.${tr.id}.d`, `time.${tr.time}`, `weather.${tr.weather}`);
  for (const c of CARS) add(`engine.${c.sound.layout}`, `drive.${c.physics.drivetrain}`);
  for (const u of UPGRADES) add(`up.${u.id}`, `up.${u.id}.d`);
  for (const k of ['spoiler', 'frontBumper', 'rearBumper', 'hood', 'skirts', 'diffuser']) VISUAL_PARTS[k].prices.forEach((_, i) => add(`part.${k}.${i}`, `cus.${k}`));
  for (const f of PAINT_FINISHES) add(`finish.${f.id}`);
  for (const v of VINYLS) add(`vinyl.${v.id}`);
  for (const p of [...COIN_PACKS, ...COSMETIC_PACKS]) add(`shop.${p.id}`, `shop.${p.id}.d`);
  for (const a of ACHIEVEMENTS) add(`ach.${a.id}`, `ach.${a.id}.d`);
  for (const e of EVENT_POOL) add(`ev.${e.id}`, `mode.${e.mode}`, `time.${e.time}`, `weather.${e.weather}`);
  for (const g of DRIFT_GRADES) add(g.key);
  for (const b of BUTTONS) if (b.labelKey) add(b.labelKey);
  for (const m of ['free', 'drift', 'driftbattle', 'tandem', 'race', 'timeattack', 'championship', 'daily', 'events', 'practice', 'online']) add(`mode.${m}`, `mode.${m}.d`);
  for (const m of ['play', 'multiplayer', 'garage', 'dealer', 'custom', 'upgrades', 'events', 'missions', 'ranking', 'profile', 'settings', 'shop']) add(`menu.${m}`);
  for (const lv of [0, 1, 2, 3]) add(`up.lvl.${lv}`);
  const missing = [...new Set(need)].filter(k => !(k in es));
  assert.deepEqual(missing, []);
});
