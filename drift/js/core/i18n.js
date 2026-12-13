// Textos traducibles. El idioma activo se elige en Configuración; si falta una clave en ese
// idioma se usa el español, y si tampoco está se muestra la clave.
import es from '../lang/es.js';

const LANGS = { es };
let current = es;

export function setLanguage(code) { current = LANGS[code] || es; document.documentElement.lang = LANGS[code] ? code : 'es'; }
export function availableLanguages() { return Object.keys(LANGS); }
export function registerLanguage(code, dict) { LANGS[code] = dict; }

export function t(key, vars) {
  let s = current[key] ?? es[key] ?? key;
  if (vars) for (const k in vars) s = s.replaceAll(`{${k}}`, vars[k]);
  return s;
}

const nf = new Intl.NumberFormat('es-CR');
export const fmt = n => nf.format(Math.round(n));
export function fmtTime(sec) {
  if (sec == null || !isFinite(sec)) return '--:--.---';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}
