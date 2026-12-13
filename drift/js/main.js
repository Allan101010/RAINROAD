// Drift Legends – arranque, bucle principal, calidad gráfica adaptable, sesiones y resultados.
import * as THREE from 'three';
import { loadProfile, saveProfile } from './core/save.js';
import { setLanguage, t } from './core/i18n.js';
import * as E from './core/economy.js';
import { UI } from './ui/ui.js';
import { Input } from './ui/input.js';
import { Showroom } from './game/showroom.js';
import { Session } from './game/session.js';
import { unlockAudio, setVolumes, Music, suspendAudio } from './audio/audio.js';

const VERSION = '0.1.0';

export const QUALITY = {
  low: { name: 'low', level: 0, shadows: 0, particles: 0, maxPR: 1.0, minPR: 0.5, aa: false },
  medium: { name: 'medium', level: 1, shadows: 1, particles: 1, maxPR: 1.5, minPR: 0.6, aa: false },
  high: { name: 'high', level: 2, shadows: 2, particles: 2, maxPR: 2.0, minPR: 0.75, aa: true },
};

// Detección automática: núcleos, memoria y GPU
function detectQuality() {
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  let gpu = '';
  try {
    const c = document.createElement('canvas').getContext('webgl');
    const ext = c && c.getExtension('WEBGL_debug_renderer_info');
    gpu = ext ? c.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
  } catch { /* nada */ }
  const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
  const weakGpu = /Mali-[GT][0-7]\d|Adreno \(TM\) [1-5]\d\d|PowerVR|SwiftShader|llvmpipe/i.test(gpu);
  if (weakGpu || mem <= 2 || cores <= 4) return 'low';
  if (mobile && (mem <= 4 || cores <= 6)) return 'medium';
  return mobile ? 'medium' : 'high';
}

class App {
  constructor() {
    this.version = VERSION;
    const { profile, recovered } = loadProfile();
    this.profile = profile;
    setLanguage(profile.settings.language);
    const qName = profile.settings.quality === 'auto' ? detectQuality() : profile.settings.quality;
    this.quality = QUALITY[qName] || QUALITY.medium;
    this.canvas = document.getElementById('gl');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: this.quality.aa, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = this.quality.shadows > 0;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.quality.maxPR);
    this.camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1500);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.showroom = new Showroom(this);
    this.input = new Input(document.getElementById('touch'), profile.settings);
    this.input.show(false);
    this.ui = new UI(this);
    this.music = new Music();
    this.session = null;
    this.fps = 60; this.frames = 0; this.fpsT = 0; this.slow = 0; this.fast = 0;
    this.lastT = performance.now();
    document.addEventListener('visibilitychange', () => this.onVisibility());
    window.addEventListener('pagehide', () => this.save(true));
    this.ui.show('menu', {}, false);
    if (recovered) this.ui.toast(t('save.recovered'), 'good');
    document.getElementById('loading').classList.add('done');
    setTimeout(() => document.getElementById('loading').remove(), 800);
    requestAnimationFrame(now => this.loop(now));
    // guardado automático periódico
    setInterval(() => this.save(), 30000);
  }

  save(now = false) { saveProfile(this.profile, now); }

  unlockAudio() {
    if (this.audioOn) return;
    if (unlockAudio(this.profile.settings)) { this.audioOn = true; this.music.play(this.session ? 'race' : 'menu'); }
    // pantalla completa y horizontal en el navegador (en el APK ya viene así)
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen && /Android/i.test(navigator.userAgent) && !window.Capacitor) {
      el.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
    }
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  applySettings(k) {
    const s = this.profile.settings;
    if (['controls', 'autoGear', 'buttonScale', 'buttonOpacity'].includes(k)) this.input.build();
    if (k === 'music' || k === 'sfx' || k === 'engine') setVolumes(s);
    if (k === 'language') setLanguage(s.language);
  }

  onVisibility() {
    if (document.hidden) {
      this.save(true);
      if (this.session && !this.session.paused && this.session.state !== 'finished') this.ui.pauseSession();
      suspendAudio(true);
    } else { suspendAudio(false); this.lastT = performance.now(); }
  }

  // ---------- sesiones ----------
  startSession(cfg) {
    this.unlockAudio();
    if (this.session) this.endSession();
    this.lastCfg = cfg;
    this.scene = new THREE.Scene();
    this.ui.enterGame();
    const s = new Session(this, cfg);
    this.session = s;
    this.ui.hud.start(s);
    document.getElementById('hud').classList.remove('hidden');
    this.input.build();
    this.input.show(true);
    this.music.play(s.env.night > 0.5 ? 'night' : 'race');
    this.lastT = performance.now();
  }

  restartSession() { const cfg = this.lastCfg; this.endSession(); this.startSession(cfg); }

  endSession() {
    if (!this.session) return;
    this.replaying = null;
    document.getElementById('replay-ui').classList.add('hidden');
    this.session.dispose();
    this.session = null;
    this.scene = null;
    document.getElementById('hud').classList.add('hidden');
    this.input.show(false);
    this.music.play('menu');
    this.save();
  }

  startReplay() { if (this.session?.replay.length) { this.replaying = { f: 0 }; this.session.effects.clearSkids(); } }
  stopReplay() { this.replaying = null; }

  // Aplica resultados al perfil: monedas, XP, estadísticas, misiones, logros, récords
  applyResults(res) {
    const p = this.profile, st = p.stats;
    const cfg = this.lastCfg || {};
    const out = { coins: 0, xp: 0, levels: [], missions: [], achievements: [], record: false, daily: false, champ: null };
    if (res.applied) return res.applied;
    const r = E.sessionReward(res, cfg.eventMul || 1);
    out.coins = r.coins; out.xp = r.xp;
    // desafío diario
    if (cfg.daily && p.dailyChallenge !== E.today() && res.score >= res.target * 1.2) { p.dailyChallenge = E.today(); out.coins += 2500; out.daily = true; }
    // campeonato
    if (cfg.champ && this.champ) {
      const pts = [10, 8, 6, 5, 4, 3, 2, 1];
      res.standings.forEach((c, i) => { this.champ.points[c.name] = (this.champ.points[c.name] || 0) + (pts[i] || 0); });
      this.champ.round++;
      if (this.champ.round >= this.champ.rounds.length) {
        const table = Object.entries(this.champ.points).sort((a, b) => b[1] - a[1]);
        const myPos = table.findIndex(([n]) => n === p.name) + 1;
        const bonus = [0, 12000, 7000, 4000][myPos] || 1500;
        out.coins += bonus;
        if (myPos === 1) st.championships++;
        out.champ = t('champ.final', { n: myPos, c: bonus });
      }
    }
    p.coins += out.coins; st.coinsEarned += out.coins;
    out.levels = E.addXp(p, out.xp);
    st.sessions++;
    if (res.mode === 'race') { st.races++; if (res.position === 1) st.wins++; if (res.position && res.position <= 3) st.podiums++; }
    if (['driftbattle', 'tandem'].includes(res.mode) && res.position === 1) st.wins++;
    st.driftTotal += res.score; st.bestChain = Math.max(st.bestChain, res.best); st.longestDrift = Math.max(st.longestDrift, res.longest);
    st.distanceKm += res.distanceKm; st.driftKm += res.driftKm; st.transitions += res.transitions; st.crashes += res.crashes;
    st.timePlayed += res.totalTime || 0;
    const key = res.track + '_' + res.mode;
    if (res.score > (st.bestScores[key] || 0)) { st.bestScores[key] = res.score; out.record = res.score > 0; }
    if (res.bestLap && (!st.bestLaps[res.track] || res.bestLap < st.bestLaps[res.track])) { st.bestLaps[res.track] = res.bestLap; out.record = true; }
    // misiones
    out.missions = E.progressMissions(p, {
      score: res.score, transitions: res.transitions, sessions: 1, driftKm: res.driftKm, bestChain: res.best, longestDrift: res.longest, maxAngle: res.maxAngle,
      cleanSessions: res.clean && res.finished ? 1 : 0, racesFinished: res.mode === 'race' && res.finished ? 1 : 0, wins: res.position === 1 ? 1 : 0, track: res.track,
    });
    out.achievements = E.checkAchievements(p);
    const g = p.garage[res.car]; if (g) g.odometer = (g.odometer || 0) + res.distanceKm;
    res.applied = out;
    this.save(true);
    return out;
  }

  // ---------- bucle ----------
  loop(now) {
    requestAnimationFrame(n => this.loop(n));
    const cap = this.profile.settings.fpsCap || 60;
    const minDt = 1000 / cap - 2;
    if (now - this.lastT < minDt) return;
    const dt = Math.min(0.1, (now - this.lastT) / 1000);
    this.lastT = now;
    // medidor de FPS y resolución dinámica
    this.frames++; this.fpsT += dt;
    if (this.fpsT >= 1) {
      this.fps = this.frames / this.fpsT; this.frames = 0; this.fpsT = 0;
      const target = cap * 0.88;
      if (this.session && !this.session.paused) {
        if (this.fps < target) { this.slow++; this.fast = 0; } else if (this.fps > cap * 0.97) { this.fast++; this.slow = 0; }
        const maxPR = Math.min(window.devicePixelRatio || 1, this.quality.maxPR);
        if (this.slow >= 2 && this.pixelRatio > this.quality.minPR) { this.pixelRatio = Math.max(this.quality.minPR, this.pixelRatio * 0.88); this.resize(); this.slow = 0; }
        else if (this.fast >= 6 && this.pixelRatio < maxPR) { this.pixelRatio = Math.min(maxPR, this.pixelRatio * 1.06); this.resize(); this.fast = 0; }
      }
    }
    const s = this.session;
    if (s) {
      if (this.replaying) {
        this.replaying.f += dt * 30;
        if (this.replaying.f >= s.replay.length) this.replaying.f = 0;
        s.time += dt;
        s.replayFrame(Math.floor(this.replaying.f), dt);
      } else s.update(dt, this.input);
      this.renderer.render(this.scene, this.camera);
    } else {
      this.showroom.update(dt, this.camera);
      this.renderer.render(this.showroom.scene, this.camera);
    }
  }
}

function boot() {
  try {
    window.app = new App();
  } catch (e) {
    console.error(e);
    const l = document.getElementById('loading');
    if (l) l.innerHTML = `<div class="err">No se pudo iniciar el juego: ${e.message}<br>Tu dispositivo necesita WebGL.</div>`;
  }
}
boot();
