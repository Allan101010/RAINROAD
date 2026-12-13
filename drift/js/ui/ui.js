// Pantallas y navegación. Todas conectadas a los sistemas reales (perfil, economía, garaje,
// física, sesiones). Plantillas con texto traducible y delegación de eventos con data-*.
import { t, fmt, fmtTime } from '../core/i18n.js';
import { icon } from './icons.js';
import { CARS, CAR_BY_ID, BRANDS } from '../data/cars.js';
import { TRACKS, TRACK_BY_ID } from '../data/tracks.js';
import { UPGRADES, UPGRADE_LEVELS, upgradeCost, VISUAL_PARTS, PAINT_FINISHES, PAINT_COLORS, VINYLS, RIM_STYLES } from '../data/parts.js';
import { COIN_PACKS, COSMETIC_PACKS, SEASON, paymentsAvailable, adsAvailable } from '../data/store.js';
import { carRatings } from '../physics/spec.js';
import * as E from '../core/economy.js';
import { defaultCarState, exportProfile, importProfile, resetProfile, defaultSettings } from '../core/save.js';
import { Hud } from './hud.js';
import { BUTTONS } from './input.js';
import { click, chime, setVolumes } from '../audio/audio.js';
import { MODE_INFO } from '../game/session.js';

const MENU = [
  ['play', 'play'], ['multiplayer', 'online'], ['garage', 'garage'], ['dealer', 'dealer'], ['custom', 'paint'], ['upgrades', 'upgrade'],
  ['events', 'event'], ['missions', 'missions'], ['ranking', 'ranking'], ['profile', 'profile'], ['settings', 'settings'], ['shop', 'shop'],
];
const MODES = [
  ['free', 'car'], ['drift', 'tandem'], ['driftbattle', 'trophy'], ['tandem', 'tandem'], ['race', 'flag'], ['timeattack', 'timer'],
  ['championship', 'ranking'], ['daily', 'calendar'], ['events', 'event'], ['practice', 'school'], ['online', 'online'],
];
const PATH_MODES = ['race', 'timeattack', 'driftbattle', 'tandem', 'championship'];
const AVATARS = ['#19e3ff', '#ff3c6a', '#ffb020', '#a6e22e', '#7b3cff', '#f2f2f2', '#ff7a1a', '#2a7fff'];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export class UI {
  constructor(app) {
    this.app = app;
    this.root = document.getElementById('screens');
    this.top = document.getElementById('topbar');
    this.hud = new Hud(document.getElementById('hud'));
    this.modalEl = document.getElementById('modal');
    this.toastEl = document.getElementById('toast');
    this.stack = [];
    document.body.addEventListener('click', e => this.onClick(e));
    document.body.addEventListener('input', e => this.onInput(e));
    document.body.addEventListener('change', e => this.onChange(e));
  }

  get p() { return this.app.profile; }
  save() { this.app.save(); this.renderTop(); }

  // ---------- navegación ----------
  show(name, params = {}, push = true) {
    if (push && this.current && this.current !== name) this.stack.push([this.current, this.params]);
    if (this.current === 'custom' && name !== 'custom') this.revertPreview();
    this.current = name; this.params = params;
    const fn = this['scr_' + name];
    this.root.innerHTML = `<section class="screen scr-${name}">${fn.call(this, params)}</section>`;
    this.root.classList.remove('hidden');
    this.renderTop();
    this.after?.(); this.after = null;
    const focus = { custom: 'front', upgrades: 'side', dealer: 'front', garage: 'orbit' }[name] || 'orbit';
    this.app.showroom?.setFocus(name === 'custom' ? this.customFocus || 'front' : focus);
    document.body.dataset.screen = name;
  }
  back() {
    const prev = this.stack.pop();
    if (prev) this.show(prev[0], prev[1], false); else this.show('menu', {}, false);
    click(0.12, 520);
  }
  home() { this.stack = []; this.show('menu', {}, false); }

  renderTop() {
    const p = this.p;
    const lvl = p.level, x0 = E.xpForLevel(lvl), x1 = E.xpForLevel(lvl + 1);
    const pct = Math.round(((p.xp - x0) / Math.max(1, x1 - x0)) * 100);
    const inGame = !!this.app.session && !['results'].includes(this.current);
    this.top.classList.toggle('hidden', inGame || this.current === 'replay');
    this.top.innerHTML = `
      <button class="tb-profile" data-go="profile">
        <span class="avatar" style="--c:${AVATARS[p.avatar % AVATARS.length]}">${esc(p.name.slice(0, 1).toUpperCase())}</span>
        <span class="tb-name">${esc(p.name)}<small>${t('ui.level')} ${lvl}</small><i class="xpbar"><i style="width:${pct}%"></i></i></span>
      </button>
      <div class="tb-right">
        <span class="coins">${icon('coin')} ${fmt(p.coins)}</span>
        ${this.current !== 'menu' ? `<button class="tb-btn" data-action="home" aria-label="${t('ui.home')}">${icon('garage')}</button>` : ''}
        <button class="tb-btn" data-go="settings" aria-label="${t('menu.settings')}">${icon('settings')}</button>
      </div>`;
  }

  header(title, sub = '') {
    return `<header class="scr-head"><button class="back" data-action="back" aria-label="${t('ui.back')}">${icon('back')}</button><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div></header>`;
  }

  toast(msg, cls = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + cls; el.innerHTML = msg;
    this.toastEl.appendChild(el);
    setTimeout(() => el.classList.add('out'), 2600);
    setTimeout(() => el.remove(), 3200);
  }

  modal(html, buttons = [{ label: t('ui.ok'), action: 'close' }]) {
    return new Promise(res => {
      this.modalEl.innerHTML = `<div class="modal-card">${html}<div class="modal-btns">${buttons.map((b, i) => `<button class="btn ${b.primary ? 'primary' : ''}" data-modal="${i}">${b.label}</button>`).join('')}</div></div>`;
      this.modalEl.classList.remove('hidden');
      this.modalResolve = i => { this.modalValue = this.modalEl.querySelector('textarea, input')?.value; this.modalEl.classList.add('hidden'); this.modalEl.innerHTML = ''; res(buttons[i]?.action); };
    });
  }

  confirm(text, okLabel) { return this.modal(`<p>${text}</p>`, [{ label: t('ui.cancel'), action: false }, { label: okLabel || t('ui.confirm'), action: true, primary: true }]); }

  // ---------- eventos ----------
  onClick(e) {
    const m = e.target.closest('[data-modal]');
    if (m) { this.modalResolve?.(+m.dataset.modal); return; }
    const el = e.target.closest('[data-go],[data-action]');
    if (!el || el.disabled) return;
    this.app.unlockAudio();
    if (el.dataset.go) { click(); this.show(el.dataset.go, JSON.parse(el.dataset.params || '{}')); return; }
    const a = el.dataset.action, d = el.dataset;
    click(0.14, 700);
    const fn = this['act_' + a];
    if (fn) fn.call(this, d, el);
  }
  onInput(e) { const el = e.target; if (el.dataset.input) this['in_' + el.dataset.input]?.(el); }
  onChange(e) { const el = e.target; if (el.dataset.change) this['ch_' + el.dataset.change]?.(el); }

  act_back() { this.back(); }
  act_home() { this.home(); }

  // ================= MENÚ PRINCIPAL =================
  scr_menu() {
    const car = CAR_BY_ID[this.p.selectedCar];
    const daily = E.dailyStatus(this.p);
    const ms = E.ensureMissions(this.p);
    const claimable = [...ms.list, ...ms.weekly].filter(m => !m.claimed && m.progress >= m.goal).length;
    this.after = () => this.app.showroom.setCar(car, this.p.garage[car.id].custom);
    return `
      <div class="menu-left">
        <div class="logo"><b>DRIFT</b><span>LEGENDS</span><small>${t('ui.mobile')}</small></div>
        <nav class="menu-nav">
          ${MENU.map(([id, ic], i) => `<button class="mi ${i === 0 ? 'mi-main' : ''}" data-go="${id}" style="--d:${i * 30}ms">${icon(ic)}<span>${t('menu.' + id)}</span>${id === 'missions' && (claimable || daily.available) ? '<i class="dot"></i>' : ''}</button>`).join('')}
        </nav>
      </div>
      <div class="menu-car">
        <small>${BRANDS[car.brand].name.toUpperCase()}</small>
        <h3>${car.model}</h3>
        <div class="menu-car-btns"><button class="btn" data-go="garage">${icon('garage')} ${t('ui.change_car')}</button><button class="btn primary" data-go="play">${icon('play')} ${t('menu.play')}</button></div>
      </div>
      ${daily.available ? `<button class="daily-badge" data-action="claimDaily">${icon('gift')} <span>${t('daily.available')}<b>+${fmt(daily.reward)}</b></span></button>` : ''}`;
  }

  async act_claimDaily() {
    const s = E.dailyStatus(this.p);
    if (!s.available) return;
    const got = E.claimDaily(this.p);
    chime('coin'); this.save();
    await this.modal(`<h3>${t('daily.title')}</h3><div class="daily-row">${E.DAILY_REWARDS.map((r, i) => `<div class="dday ${i < s.streak ? 'got' : ''}"><small>${t('daily.day')} ${i + 1}</small>${icon('coin')}<b>${fmt(r)}</b></div>`).join('')}</div><p>${t('daily.got', { n: fmt(got) })}</p>`);
    if (this.current === 'menu') this.show('menu', {}, false);
  }

  // ================= JUGAR =================
  scr_play() {
    return this.header(t('menu.play'), t('play.sub')) + `<div class="grid cards modes">
      ${MODES.map(([id, ic]) => `<button class="card mode" data-action="mode" data-mode="${id}">${icon(ic)}<h4>${t('mode.' + id)}</h4><p>${t('mode.' + id + '.d')}</p></button>`).join('')}
    </div>`;
  }

  act_mode(d) {
    const m = d.mode;
    if (m === 'online') return this.show('multiplayer');
    if (m === 'events') return this.show('events');
    if (m === 'daily') return this.startDaily();
    if (m === 'practice') return this.show('setup', { mode: 'practice', track: 'practice' });
    if (m === 'championship') return this.show('champ');
    this.show('track', { mode: m });
  }

  trackLocked(tr) { return !this.p.unlockedTracks.includes(tr.id); }

  scr_track({ mode }) {
    const list = TRACKS.filter(tr => !PATH_MODES.includes(mode) && mode !== 'timeattack' ? true : !!tr.points);
    return this.header(t('mode.' + mode), t('track.choose')) + `<div class="grid cards tracks">
      ${list.map(tr => {
        const locked = this.trackLocked(tr);
        const rec = this.p.stats.bestScores[tr.id + '_' + mode];
        const lap = this.p.stats.bestLaps[tr.id];
        const lvlOk = this.p.level >= tr.level;
        return `<button class="card track theme-${tr.theme} ${locked ? 'locked' : ''}" data-action="pickTrack" data-track="${tr.id}" data-mode="${mode}">
          <div class="track-art" style="--g:${tr.ground}">${this.trackSvg(tr)}</div>
          <h4>${t('track.' + tr.id)}</h4><p>${t('track.' + tr.id + '.d')}</p>
          <div class="chips"><span>${icon(tr.time === 'night' ? 'moon' : 'sun')} ${t('time.' + tr.time)}</span>${tr.weather !== 'clear' ? `<span>${icon(tr.weather)} ${t('weather.' + tr.weather)}</span>` : ''}${rec ? `<span>★ ${fmt(rec)}</span>` : ''}${lap ? `<span>${icon('timer')} ${fmtTime(lap)}</span>` : ''}</div>
          ${locked ? `<div class="lock">${icon('lock')} ${lvlOk ? `${icon('coin')} ${fmt(tr.price)}` : `${t('ui.level')} ${tr.level}`}</div>` : ''}
        </button>`;
      }).join('')}
    </div>`;
  }

  trackSvg(tr) {
    if (!tr.points) return `<svg viewBox="0 0 100 60"><rect x="20" y="6" width="60" height="48" rx="3" fill="none" stroke="currentColor" stroke-width="3"/></svg>`;
    const xs = tr.points.map(p => p[0]), zs = tr.points.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const s = Math.min(90 / (maxX - minX), 50 / (maxZ - minZ));
    const pts = tr.points.map(p => `${(5 + (maxX - p[0]) * s + (90 - (maxX - minX) * s) / 2).toFixed(1)},${(5 + (maxZ - p[1]) * s + (50 - (maxZ - minZ) * s) / 2).toFixed(1)}`).join(' ');
    return `<svg viewBox="0 0 100 60"><polygon points="${pts}" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>`;
  }

  async act_pickTrack(d) {
    const tr = TRACK_BY_ID[d.track];
    if (this.trackLocked(tr)) {
      if (this.p.level < tr.level) return this.toast(t('track.need_level', { n: tr.level }), 'bad');
      if (!(await this.confirm(t('track.buy_q', { name: t('track.' + tr.id), n: fmt(tr.price) }), t('ui.buy')))) return;
      if (!E.spend(this.p, tr.price)) return this.toast(t('ui.no_coins'), 'bad');
      this.p.unlockedTracks.push(tr.id); chime('coin'); this.save();
      this.toast(t('track.unlocked', { name: t('track.' + tr.id) }), 'good');
      return this.show('track', { mode: d.mode }, false);
    }
    this.show('setup', { mode: d.mode, track: tr.id });
  }

  scr_setup(prm) {
    const tr = TRACK_BY_ID[prm.track];
    this.setupCfg = { time: prm.time || tr.time, weather: prm.weather || tr.weather, laps: prm.laps ?? (MODE_INFO[prm.mode]?.laps || 0), opponents: prm.opponents ?? (MODE_INFO[prm.mode]?.ai || 0), aiSkill: prm.aiSkill ?? 0.86, ...prm };
    const c = this.setupCfg;
    const car = CAR_BY_ID[this.p.selectedCar];
    const lapsOk = !!tr.points && ['race', 'timeattack', 'drift', 'driftbattle', 'tandem'].includes(prm.mode);
    const seg = (key, opts, val) => `<div class="seg" data-key="${key}">${opts.map(([v, label, ic]) => `<button class="${String(v) === String(val) ? 'on' : ''}" data-action="setOpt" data-key="${key}" data-val="${v}">${ic ? icon(ic) : ''}${label}</button>`).join('')}</div>`;
    return this.header(`${t('mode.' + prm.mode)} · ${t('track.' + tr.id)}`, prm.title || t('setup.sub')) + `<div class="setup">
      <div class="panel">
        <label>${t('setup.time')}</label>${seg('time', [['dawn', t('time.dawn'), 'sun'], ['day', t('time.day'), 'sun'], ['sunset', t('time.sunset'), 'sun'], ['night', t('time.night'), 'moon'], ['dynamic', t('time.dynamic'), 'replay']], c.time)}
        <label>${t('setup.weather')}</label>${seg('weather', [['clear', t('weather.clear'), 'sun'], ['fog', t('weather.fog'), 'fog'], ['rain', t('weather.rain'), 'rain']], c.weather)}
        ${lapsOk ? `<label>${t('setup.laps')}</label>${seg('laps', [[1, '1'], [2, '2'], [3, '3'], [5, '5']], c.laps)}` : ''}
        ${prm.mode === 'race' ? `<label>${t('setup.opponents')}</label>${seg('opponents', [[1, '1'], [3, '3'], [5, '5'], [7, '7']], c.opponents)}` : ''}
        ${['race', 'driftbattle', 'tandem', 'championship'].includes(prm.mode) ? `<label>${t('setup.ai')}</label>${seg('aiSkill', [[0.78, t('ai.easy')], [0.86, t('ai.normal')], [0.95, t('ai.hard')]], c.aiSkill)}` : ''}
        ${c.weather === 'rain' ? `<p class="note">${icon('rain')} ${t('setup.rain_note')}</p>` : ''}
      </div>
      <div class="panel car-panel">
        <small>${t('setup.your_car')}</small><h3>${BRANDS[car.brand].name} ${car.model}</h3>
        ${this.ratingBars(carRatings(car, this.p.garage[car.id].up))}
        ${prm.restrict ? this.restrictNote(prm.restrict, car) : ''}
        <button class="btn" data-go="garage" data-params='{"pick":true}'>${icon('garage')} ${t('ui.change_car')}</button>
        <button class="btn primary big" data-action="start">${icon('flag')} ${t('setup.start')}</button>
      </div>
    </div>`;
  }

  restrictNote(r, car) {
    const ok = this.carAllowed(r, car);
    const txt = [r.drivetrain ? t('restrict.drive', { d: r.drivetrain }) : '', r.maxPower ? t('restrict.power', { n: r.maxPower }) : ''].filter(Boolean).join(' · ');
    return `<p class="note ${ok ? 'ok' : 'bad'}">${ok ? icon('check') : icon('lock')} ${txt}</p>`;
  }
  carAllowed(r, car) {
    if (!r) return true;
    if (r.drivetrain && car.physics.drivetrain !== r.drivetrain) return false;
    if (r.maxPower && carRatings(car, this.p.garage[car.id]?.up).power > r.maxPower) return false;
    return true;
  }

  act_setOpt(d) {
    const v = isNaN(+d.val) ? d.val : +d.val;
    this.setupCfg[d.key] = v;
    this.show('setup', { ...this.setupCfg }, false);
  }

  act_start() {
    const c = this.setupCfg;
    const car = CAR_BY_ID[this.p.selectedCar];
    if (!this.carAllowed(c.restrict, car)) return this.toast(t('restrict.bad'), 'bad');
    this.app.startSession({ mode: c.mode === 'championship' ? 'race' : c.mode, track: c.track, car: car.id, carState: this.p.garage[car.id], time: c.time, weather: c.weather, laps: c.laps, opponents: c.opponents, aiSkill: c.aiSkill, eventMul: c.eventMul || 1, eventId: c.eventId, daily: c.daily, champ: c.champ, targetMul: c.targetMul });
  }

  startDaily() {
    const d = E.today();
    let s = 0; for (const ch of d) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
    const pathTracks = TRACKS.filter(x => x.points);
    const tr = pathTracks[s % pathTracks.length];
    const times = ['dawn', 'day', 'sunset', 'night'];
    const weathers = ['clear', 'clear', 'fog', 'rain'];
    const done = this.p.dailyChallenge === d;
    this.show('setup', { mode: 'drift', track: tr.id, time: times[(s >> 3) % 4], weather: weathers[(s >> 5) % 4], laps: 2, daily: true, targetMul: 1.2, title: done ? t('daily.ch_done') : t('daily.ch_sub', { n: fmt(2500) }) });
  }

  // ---------- Campeonato ----------
  scr_champ() {
    const ch = this.app.champ;
    const rounds = ch?.rounds || this.champRounds();
    return this.header(t('mode.championship'), t('champ.sub')) + `<div class="setup"><div class="panel">
      <h3>${t('champ.rounds')}</h3>
      <ol class="champ-list">${rounds.map((r, i) => `<li class="${ch && i < ch.round ? 'done' : ch && i === ch.round ? 'cur' : ''}">${t('track.' + r.track)} · ${t('time.' + r.time)} ${r.weather !== 'clear' ? '· ' + t('weather.' + r.weather) : ''}</li>`).join('')}</ol>
      </div><div class="panel">
      ${ch ? `<h3>${t('champ.table')}</h3><table class="tbl">${Object.entries(ch.points).sort((a, b) => b[1] - a[1]).map(([n, pts], i) => `<tr class="${n === this.p.name ? 'me' : ''}"><td>${i + 1}</td><td>${esc(n)}</td><td>${pts}</td></tr>`).join('')}</table>` : `<p>${t('champ.info')}</p>`}
      <button class="btn primary big" data-action="champNext">${icon('flag')} ${ch ? t('champ.next', { n: ch.round + 1 }) : t('champ.begin')}</button>
      ${ch ? `<button class="btn" data-action="champQuit">${t('champ.quit')}</button>` : ''}
    </div></div>`;
  }
  champRounds() {
    const avail = TRACKS.filter(x => x.points && this.p.unlockedTracks.includes(x.id));
    const pool = avail.length >= 2 ? avail : TRACKS.filter(x => x.points).slice(0, 4);
    const r = [];
    for (let i = 0; i < 4; i++) r.push({ track: pool[i % pool.length].id, time: ['day', 'sunset', 'night', 'dawn'][i], weather: i === 2 ? 'rain' : 'clear' });
    return r;
  }
  act_champNext() {
    if (!this.app.champ) this.app.champ = { rounds: this.champRounds(), round: 0, points: {} };
    const ch = this.app.champ;
    const r = ch.rounds[ch.round];
    this.show('setup', { mode: 'championship', track: r.track, time: r.time, weather: r.weather, laps: 2, opponents: 5, champ: true, title: t('champ.round', { n: ch.round + 1, m: ch.rounds.length }) });
  }
  act_champQuit() { this.app.champ = null; this.show('play', {}, false); }

  // ================= MULTIJUGADOR =================
  scr_multiplayer() {
    return this.header(t('menu.multiplayer'), t('mp.sub')) + `<div class="info-page panel">
      ${icon('online', 'big')}
      <h3>${t('mp.title')}</h3>
      <p>${t('mp.body')}</p>
      <ul class="feat">${['rooms', 'code', 'friends', 'race', 'tandem', 'teams', 'match', 'chat', 'sync'].map(k => `<li>${icon('check')} ${t('mp.f.' + k)}</li>`).join('')}</ul>
      <p class="note">${t('mp.honest')}</p>
    </div>`;
  }

  // ================= GARAJE =================
  scr_garage(prm = {}) {
    const owned = Object.keys(this.p.garage);
    const sel = this.p.selectedCar;
    const car = CAR_BY_ID[sel];
    this.after = () => this.app.showroom.setCar(car, this.p.garage[sel].custom);
    const r = carRatings(car, this.p.garage[sel].up);
    return this.header(t('menu.garage'), t('garage.sub', { n: owned.length, m: CARS.length })) + `
      <div class="side-panel">
        <small>${BRANDS[car.brand].name.toUpperCase()} · ${car.year} · ${t('class')} ${car.cls}</small>
        <h3>${car.model}</h3>
        <p class="desc">${car.desc}</p>
        ${this.specs(car, r)}
        ${this.ratingBars(r)}
        <div class="row-btns">
          <button class="btn" data-go="custom">${icon('paint')} ${t('menu.custom')}</button>
          <button class="btn" data-go="upgrades">${icon('upgrade')} ${t('menu.upgrades')}</button>
          ${prm.pick ? `<button class="btn primary" data-action="back">${icon('check')} ${t('garage.use')}</button>` : `<button class="btn primary" data-go="play">${icon('play')} ${t('menu.play')}</button>`}
        </div>
      </div>
      <div class="car-strip">${owned.map(id => { const c = CAR_BY_ID[id]; return `<button class="car-chip ${id === sel ? 'on' : ''}" data-action="selectCar" data-car="${id}"><small>${BRANDS[c.brand].name}</small><b>${c.model}</b><i>${carRatings(c, this.p.garage[id].up).pi} PI</i></button>`; }).join('')}
        <button class="car-chip add" data-go="dealer">${icon('dealer')}<b>${t('menu.dealer')}</b></button></div>`;
  }

  act_selectCar(d) {
    this.p.selectedCar = d.car; this.save();
    this.show('garage', this.params, false);
  }

  specs(car, r) {
    const ph = car.physics;
    return `<div class="specs">
      <div><small>${t('spec.power')}</small><b>${r.power} hp</b></div>
      <div><small>${t('spec.torque')}</small><b>${r.torque} Nm</b></div>
      <div><small>${t('spec.weight')}</small><b>${r.mass} kg</b></div>
      <div><small>${t('spec.drive')}</small><b>${t('drive.' + ph.drivetrain)}</b></div>
      <div><small>${t('spec.top')}</small><b>${r.topSpeed} km/h</b></div>
      <div><small>0–100</small><b>${r.accel0100} s</b></div>
      <div><small>${t('spec.steer')}</small><b>${r.steer}°</b></div>
      <div><small>${t('spec.engine')}</small><b>${t('engine.' + car.sound.layout, { n: car.sound.cyl })}${ph.turbo ? ' turbo' : ''}</b></div>
    </div>`;
  }

  ratingBars(r, next) {
    const row = (k, v, nv) => `<div class="rbar"><span>${t('rate.' + k)}</span><i><b style="width:${v}%"></b>${nv != null && nv > v ? `<em style="left:${v}%;width:${nv - v}%"></em>` : ''}</i><small>${v}</small></div>`;
    return `<div class="ratings">${row('speed', r.speedR, next?.speedR)}${row('accel', r.accelR, next?.accelR)}${row('handling', r.handlingR, next?.handlingR)}${row('drift', r.driftR, next?.driftR)}<div class="pi">${r.pi} PI</div></div>`;
  }

  // ================= CONCESIONARIO =================
  scr_dealer(prm = {}) {
    const sel = prm.car || this.dealerSel || CARS.find(c => !this.p.garage[c.id])?.id || CARS[0].id;
    this.dealerSel = sel;
    const car = CAR_BY_ID[sel];
    const owned = !!this.p.garage[sel];
    const preview = defaultCarState(sel).custom;
    preview.paint.color = BRANDS[car.brand].color;
    preview.paint.finish = 'metallic';
    if (car.look.wing) preview.spoiler = 3;
    this.after = () => this.app.showroom.setCar(car, owned ? this.p.garage[sel].custom : preview);
    const r = carRatings(car);
    const lvlOk = this.p.level >= car.level;
    return this.header(t('menu.dealer'), t('dealer.sub')) + `
      <div class="side-panel">
        <small>${BRANDS[car.brand].name.toUpperCase()} · ${car.year} · ${t('class')} ${car.cls}</small>
        <h3>${car.model}</h3>
        <p class="desc">${car.desc}</p>
        ${this.specs(car, r)}
        ${this.ratingBars(r)}
        <div class="row-btns">
          ${owned ? `<span class="owned">${icon('check')} ${t('dealer.owned')}</span>` : lvlOk ? `<button class="btn primary big" data-action="buyCar" data-car="${sel}">${icon('coin')} ${fmt(car.price)} · ${t('ui.buy')}</button>` : `<span class="owned locked">${icon('lock')} ${t('ui.level')} ${car.level}</span>`}
        </div>
        <p class="legal">${t('dealer.legal')}</p>
      </div>
      <div class="car-strip">${CARS.map(c => `<button class="car-chip ${c.id === sel ? 'on' : ''} ${this.p.garage[c.id] ? 'mine' : ''} ${this.p.level < c.level ? 'lockd' : ''}" data-action="dealerSel" data-car="${c.id}"><small>${BRANDS[c.brand].name} · ${c.cls}</small><b>${c.model}</b><i>${this.p.garage[c.id] ? t('dealer.owned') : c.price ? fmt(c.price) : t('ui.free')}</i></button>`).join('')}</div>`;
  }
  act_dealerSel(d) { this.dealerSel = d.car; this.show('dealer', { car: d.car }, false); }
  async act_buyCar(d) {
    const car = CAR_BY_ID[d.car];
    if (!(await this.confirm(t('dealer.buy_q', { name: `${BRANDS[car.brand].name} ${car.model}`, n: fmt(car.price) }), t('ui.buy')))) return;
    const r = E.buyCar(this.p, car.id);
    if (!r.ok) return this.toast(t('dealer.err.' + r.reason), 'bad');
    this.p.garage[car.id] = defaultCarState(car.id);
    this.p.garage[car.id].custom.paint.color = BRANDS[car.brand].color;
    this.p.garage[car.id].custom.paint.finish = 'metallic';
    this.p.garage[car.id].ownedVisual['finish:metallic'] = true;
    if (car.look.wing) { this.p.garage[car.id].custom.spoiler = 3; this.p.garage[car.id].ownedVisual['spoiler:3'] = true; }
    this.p.selectedCar = car.id;
    E.checkAchievements(this.p);
    chime('level'); this.save();
    this.toast(t('dealer.bought', { name: car.model }), 'good');
    this.show('dealer', { car: car.id }, false);
  }

  // ================= PERSONALIZACIÓN =================
  get cs() { return this.p.garage[this.p.selectedCar]; }

  scr_custom(prm = {}) {
    const tab = prm.tab || this.customTab || 'paint';
    this.customTab = tab;
    if (!this.preview) this.preview = JSON.parse(JSON.stringify(this.cs.custom));
    const pv = this.preview;
    const car = CAR_BY_ID[this.p.selectedCar];
    this.customFocus = { paint: 'orbit', vinyl: 'side', rims: 'wheel', aero: 'rear', body: 'side', lights: 'front' }[tab];
    this.after = () => { this.app.showroom.setCar(car, pv); this.app.showroom.setFocus(this.customFocus); };
    const tabs = ['paint', 'vinyl', 'rims', 'aero', 'body', 'lights'];
    let body = '';
    const owned = k => !!this.cs.ownedVisual[k];
    const price = (k, n) => owned(k) || !n ? '' : `<i class="price">${icon('coin')}${fmt(n)}</i>`;
    if (tab === 'paint') {
      body = `<label>${t('cus.finish')}</label><div class="opts">${PAINT_FINISHES.map(f => `<button class="opt ${pv.paint.finish === f.id ? 'on' : ''}" data-action="cus" data-k="finish" data-v="${f.id}">${t('finish.' + f.id)}${price('finish:' + f.id, f.price)}</button>`).join('')}</div>
        <label>${t('cus.color')}</label><div class="swatches">${PAINT_COLORS.map(c => `<button class="sw ${pv.paint.color === c ? 'on' : ''}" style="--c:${c}" data-action="cus" data-k="color" data-v="${c}" aria-label="${c}"></button>`).join('')}<label class="sw custom-c" style="--c:${pv.paint.color}"><input type="color" value="${pv.paint.color}" data-input="color"></label></div>`;
    } else if (tab === 'vinyl') {
      body = `<label>${t('cus.vinyl')}</label><div class="opts">${VINYLS.map(v => `<button class="opt ${pv.paint.vinyl === v.id ? 'on' : ''}" data-action="cus" data-k="vinyl" data-v="${v.id}">${t('vinyl.' + v.id)}${price('vinyl:' + v.id, v.price)}</button>`).join('')}</div>
        <label>${t('cus.color2')}</label><div class="swatches">${PAINT_COLORS.map(c => `<button class="sw ${pv.paint.color2 === c ? 'on' : ''}" style="--c:${c}" data-action="cus" data-k="color2" data-v="${c}"></button>`).join('')}</div>
        <label>${t('cus.number')}</label><input class="num" type="number" min="0" max="999" value="${pv.paint.number || 0}" data-change="number">`;
    } else if (tab === 'rims') {
      body = `<label>${t('cus.rims')}</label><div class="opts">${RIM_STYLES.map((n, i) => `<button class="opt ${pv.rims === i ? 'on' : ''}" data-action="cus" data-k="rims" data-v="${i}">${n}${price('rims:' + i, VISUAL_PARTS.rims.prices[i])}</button>`).join('')}</div>
        <label>${t('cus.rimcolor')}</label><div class="swatches">${['#c9ccd1', '#1b1c20', '#d8c27a', '#e6e6e6', '#d8102e', '#19e3ff', '#ff9f1a', '#3a3d44', '#a6e22e', '#7b3cff'].map(c => `<button class="sw ${pv.rimColor === c ? 'on' : ''}" style="--c:${c}" data-action="cus" data-k="rimColor" data-v="${c}"></button>`).join('')}</div>
        <label>${t('cus.caliper')}</label><div class="swatches">${['#d81a1a', '#ffd21a', '#19e3ff', '#1b1c20', '#a6e22e'].map(c => `<button class="sw ${(pv.caliper || '#d81a1a') === c ? 'on' : ''}" style="--c:${c}" data-action="cus" data-k="caliper" data-v="${c}"></button>`).join('')}</div>`;
    } else if (tab === 'aero') {
      const part = (k, n) => `<label>${t('cus.' + k)}</label><div class="opts">${VISUAL_PARTS[k].prices.map((pr, i) => `<button class="opt ${(pv[k] || 0) === i ? 'on' : ''}" data-action="cus" data-k="${k}" data-v="${i}">${t('part.' + k + '.' + i)}${price(k + ':' + i, pr)}</button>`).join('')}</div>`;
      body = part('spoiler') + part('frontBumper') + part('rearBumper') + part('hood') + part('skirts') + part('diffuser');
    } else if (tab === 'body') {
      body = `<label>${t('cus.height')} ${price('rideHeight', VISUAL_PARTS.rideHeight.price)}</label><input type="range" min="-0.08" max="0.03" step="0.005" value="${pv.rideHeight || 0}" data-input="rideHeight">
        <label>${t('cus.camber')}</label><input type="range" min="0" max="0.16" step="0.01" value="${pv.camber ?? 0.03}" data-input="camber">
        <label>${t('cus.tint')} ${price('tint', VISUAL_PARTS.tint.price)}</label><input type="range" min="0" max="0.95" step="0.05" value="${pv.tint ?? 0.3}" data-input="tint">`;
    } else if (tab === 'lights') {
      body = `<label>${t('cus.headlights')} ${price('headlights', VISUAL_PARTS.headlights.price)}</label><div class="swatches">${['#eaf4ff', '#fff2c8', '#bfe6ff', '#ffe066', '#c8b4ff'].map(c => `<button class="sw ${pv.headlightColor === c ? 'on' : ''}" style="--c:${c}" data-action="cus" data-k="headlightColor" data-v="${c}"></button>`).join('')}</div>
        <label>${t('cus.underglow')} ${price('underglow', VISUAL_PARTS.underglow.price)}</label><div class="swatches"><button class="sw none ${!pv.underglow ? 'on' : ''}" data-action="cus" data-k="underglow" data-v="">✕</button>${['#19e3ff', '#ff3cc1', '#7b3cff', '#a6e22e', '#ff7a1a', '#ffffff'].map(c => `<button class="sw ${pv.underglow === c ? 'on' : ''}" style="--c:${c}" data-action="cus" data-k="underglow" data-v="${c}"></button>`).join('')}</div>`;
    }
    const cost = this.previewCost();
    return this.header(t('menu.custom'), `${BRANDS[car.brand].name} ${car.model}`) + `
      <div class="side-panel custom-panel">
        <div class="tabs">${tabs.map(x => `<button class="${x === tab ? 'on' : ''}" data-action="cusTab" data-tab="${x}">${t('cus.tab.' + x)}</button>`).join('')}</div>
        <div class="tab-body">${body}</div>
        <div class="buybar ${cost.total ? '' : 'hidden'}"><span>${t('cus.pending')}: ${icon('coin')} ${fmt(cost.total)}</span><button class="btn" data-action="cusRevert">${t('ui.cancel')}</button><button class="btn primary" data-action="cusBuy">${t('ui.buy')}</button></div>
      </div>`;
  }

  // costo de lo que difiere entre la vista previa y lo comprado
  previewCost() {
    const pv = this.preview, cs = this.cs;
    const items = [];
    const need = (key, n) => { if (!cs.ownedVisual[key] && n) items.push([key, n]); };
    const f = PAINT_FINISHES.find(x => x.id === pv.paint.finish); if (pv.paint.finish !== cs.custom.paint.finish || !cs.ownedVisual['finish:' + f.id]) if (f.id !== 'gloss') need('finish:' + f.id, f.price);
    const v = VINYLS.find(x => x.id === pv.paint.vinyl); need('vinyl:' + v.id, v.price);
    need('rims:' + pv.rims, VISUAL_PARTS.rims.prices[pv.rims]);
    for (const k of ['spoiler', 'frontBumper', 'rearBumper', 'hood', 'skirts', 'diffuser']) need(k + ':' + (pv[k] || 0), VISUAL_PARTS[k].prices[pv[k] || 0]);
    if ((pv.rideHeight || 0) !== (cs.custom.rideHeight || 0)) need('rideHeight', VISUAL_PARTS.rideHeight.price);
    if ((pv.tint ?? 0.3) !== (cs.custom.tint ?? 0.3)) need('tint', VISUAL_PARTS.tint.price);
    if (pv.underglow) need('underglow', VISUAL_PARTS.underglow.price);
    if (pv.headlightColor !== '#eaf4ff') need('headlights', VISUAL_PARTS.headlights.price);
    return { items, total: items.reduce((s, i) => s + i[1], 0) };
  }

  applyPreview(rebuild = true) {
    if (rebuild) this.app.showroom.refresh(this.preview);
    const cost = this.previewCost();
    if (!cost.total) { this.cs.custom = JSON.parse(JSON.stringify(this.preview)); this.save(); }
    const bar = this.root.querySelector('.buybar');
    if (bar) { bar.classList.toggle('hidden', !cost.total); bar.querySelector('span').innerHTML = `${t('cus.pending')}: ${icon('coin')} ${fmt(cost.total)}`; }
  }
  revertPreview() { if (this.preview) { this.preview = null; } }
  act_cusTab(d) { this.customTab = d.tab; this.show('custom', { tab: d.tab }, false); }
  act_cus(d) {
    const pv = this.preview;
    const k = d.k, v = d.v;
    if (['color', 'color2', 'finish', 'vinyl'].includes(k)) pv.paint[k] = v;
    else if (k === 'underglow') pv.underglow = v || null;
    else if (['rims', 'spoiler', 'frontBumper', 'rearBumper', 'hood', 'skirts', 'diffuser'].includes(k)) pv[k] = +v;
    else pv[k] = v;
    this.root.querySelectorAll(`[data-k="${k}"]`).forEach(b => b.classList.toggle('on', b.dataset.v === v));
    this.applyPreview();
  }
  in_color(el) { this.preview.paint.color = el.value; el.parentElement.style.setProperty('--c', el.value); this.debounce(() => this.applyPreview(), 150); }
  ch_number(el) { this.preview.paint.number = Math.max(0, Math.min(999, +el.value || 0)); this.applyPreview(); }
  in_rideHeight(el) { this.preview.rideHeight = +el.value; this.debounce(() => this.applyPreview(), 120); }
  in_camber(el) { this.preview.camber = +el.value; this.debounce(() => this.applyPreview(), 120); }
  in_tint(el) { this.preview.tint = +el.value; this.debounce(() => this.applyPreview(), 120); }
  debounce(fn, ms) { clearTimeout(this._db); this._db = setTimeout(fn, ms); }
  act_cusRevert() { this.preview = JSON.parse(JSON.stringify(this.cs.custom)); this.show('custom', { tab: this.customTab }, false); }
  act_cusBuy() {
    const cost = this.previewCost();
    if (!E.spend(this.p, cost.total)) return this.toast(t('ui.no_coins'), 'bad');
    for (const [k] of cost.items) this.cs.ownedVisual[k] = true;
    this.cs.custom = JSON.parse(JSON.stringify(this.preview));
    chime('coin'); this.save();
    this.toast(t('cus.bought'), 'good');
    this.show('custom', { tab: this.customTab }, false);
  }

  // ================= MEJORAS =================
  scr_upgrades() {
    const car = CAR_BY_ID[this.p.selectedCar];
    const cs = this.cs;
    const r = carRatings(car, cs.up);
    this.after = () => this.app.showroom.setCar(car, cs.custom);
    const tune = cs.tune || {};
    const slider = k => `<div class="tune"><label>${t('tune.' + k)}<small>${t('tune.' + k + '.d')}</small></label><input type="range" min="-1" max="1" step="0.1" value="${tune[k] ?? 0}" data-input="tune" data-k="${k}"></div>`;
    return this.header(t('menu.upgrades'), `${BRANDS[car.brand].name} ${car.model}`) + `
      <div class="side-panel wide">
        <div class="tabs"><button class="${this.upTab !== 'tune' ? 'on' : ''}" data-action="upTab" data-tab="parts">${t('up.parts')}</button><button class="${this.upTab === 'tune' ? 'on' : ''}" data-action="upTab" data-tab="tune">${t('up.tune')}</button></div>
        ${this.ratingBars(r, this.hoverNext)}
        ${this.upTab === 'tune' ? `<div class="tunes">${['steerLock', 'brakeBias', 'frontGrip', 'rearGrip', 'stiffness', 'finalDrive'].map(slider).join('')}<button class="btn" data-action="tuneReset">${t('tune.reset')}</button></div>` :
        `<div class="ups">${UPGRADES.map(u => {
          const lv = cs.up[u.id] || 0;
          const next = lv < UPGRADE_LEVELS ? upgradeCost(car, u.id, lv + 1) : 0;
          return `<div class="up-row"><div class="up-ic">${u.icon}</div><div class="up-txt"><b>${t('up.' + u.id)}</b><small>${t('up.' + u.id + '.d')}</small></div>
            <div class="pips">${[1, 2, 3].map(i => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('')}<small>${t('up.lvl.' + lv)}</small></div>
            ${lv < UPGRADE_LEVELS ? `<button class="btn ${this.p.coins >= next ? 'primary' : ''}" data-action="buyUp" data-up="${u.id}" data-hover="${u.id}">${icon('coin')} ${fmt(next)}</button>` : `<span class="max">${t('up.max')}</span>`}</div>`;
        }).join('')}</div>`}
      </div>`;
  }
  act_upTab(d) { this.upTab = d.tab; this.show('upgrades', {}, false); }
  async act_buyUp(d) {
    const car = CAR_BY_ID[this.p.selectedCar];
    const lv = this.cs.up[d.up] || 0;
    if (lv >= UPGRADE_LEVELS) return;
    const cost = upgradeCost(car, d.up, lv + 1);
    const before = carRatings(car, this.cs.up);
    const after = carRatings(car, { ...this.cs.up, [d.up]: lv + 1 });
    if (!(await this.confirm(`${t('up.' + d.up)} → ${t('up.lvl.' + (lv + 1))}<br>${this.ratingBars(before, after)}`, `${icon('coin')} ${fmt(cost)}`))) return;
    if (!E.spend(this.p, cost)) return this.toast(t('ui.no_coins'), 'bad');
    this.cs.up[d.up] = lv + 1;
    E.checkAchievements(this.p);
    chime('coin'); this.save();
    this.show('upgrades', {}, false);
  }
  in_tune(el) { this.cs.tune = { ...(this.cs.tune || {}), [el.dataset.k]: +el.value }; this.save(); }
  act_tuneReset() { this.cs.tune = {}; this.save(); this.show('upgrades', {}, false); }

  // ================= EVENTOS =================
  scr_events() {
    const evs = E.currentEvents();
    const doneDaily = this.p.dailyChallenge === E.today();
    return this.header(t('menu.events'), t('events.sub')) + `<div class="grid cards">
      <button class="card event daily" data-action="mode" data-mode="daily">${icon('calendar')}<h4>${t('mode.daily')}</h4><p>${t('mode.daily.d')}</p><div class="chips"><span>${doneDaily ? icon('check') + ' ' + t('daily.ch_done') : '+' + fmt(2500) + ' ' + icon('coin')}</span></div></button>
      ${evs.map(ev => `<button class="card event" data-action="startEvent" data-ev="${ev.id}">${icon('event')}<h4>${t('ev.' + ev.id)}</h4><p>${t('track.' + ev.track)} · ${t('mode.' + ev.mode)} · ${t('time.' + ev.time)}${ev.weather !== 'clear' ? ' · ' + t('weather.' + ev.weather) : ''}</p>
        <div class="chips"><span>x${ev.mul} ${t('events.rewards')}</span>${ev.restrict.drivetrain ? `<span>${ev.restrict.drivetrain}</span>` : ''}${ev.restrict.maxPower ? `<span>≤ ${ev.restrict.maxPower} hp</span>` : ''}</div></button>`).join('')}
    </div>`;
  }
  act_startEvent(d) {
    const ev = E.EVENT_POOL.find(e => e.id === d.ev);
    this.show('setup', { mode: ev.mode, track: ev.track, time: ev.time, weather: ev.weather, eventMul: ev.mul, eventId: ev.id, restrict: ev.restrict, laps: ev.mode === 'race' ? 3 : 2, title: t('ev.' + ev.id) });
  }

  // ================= MISIONES =================
  scr_missions(prm = {}) {
    const tab = prm.tab || 'daily';
    const ms = E.ensureMissions(this.p);
    const row = m => `<div class="mission ${m.claimed ? 'claimed' : m.progress >= m.goal ? 'ready' : ''}"><div><b>${t('mis.' + m.id.slice(2), { n: fmt(m.goal) })}</b><i class="prog"><i style="width:${Math.min(100, m.progress / m.goal * 100)}%"></i></i><small>${fmt(Math.min(m.progress, m.goal))} / ${fmt(m.goal)}</small></div>
      ${m.claimed ? `<span class="max">${icon('check')}</span>` : `<button class="btn ${m.progress >= m.goal ? 'primary' : ''}" ${m.progress >= m.goal ? '' : 'disabled'} data-action="claimMission" data-id="${m.id}">${icon('coin')} ${fmt(m.reward)}</button>`}</div>`;
    const daily = E.dailyStatus(this.p);
    let body = '';
    if (tab === 'daily') body = ms.list.map(row).join('') + `<div class="daily-row">${E.DAILY_REWARDS.map((r, i) => `<div class="dday ${i < (daily.available ? daily.streak - 1 : this.p.daily.streak) ? 'got' : ''}"><small>${t('daily.day')} ${i + 1}</small>${icon('coin')}<b>${fmt(r)}</b></div>`).join('')}</div>${daily.available ? `<button class="btn primary" data-action="claimDaily">${icon('gift')} ${t('daily.claim')} +${fmt(daily.reward)}</button>` : `<p class="note">${t('daily.come_back')}</p>`}`;
    else if (tab === 'weekly') body = ms.weekly.map(row).join('');
    else body = `<div class="ach-grid">${E.ACHIEVEMENTS.map(a => `<div class="ach ${this.p.achievements[a.id] ? 'got' : ''}">${icon(this.p.achievements[a.id] ? 'trophy' : 'lock')}<b>${t('ach.' + a.id)}</b><small>${t('ach.' + a.id + '.d')}</small><i>${icon('coin')} ${fmt(a.reward)}</i></div>`).join('')}</div>`;
    return this.header(t('menu.missions'), t('mis.sub')) + `<div class="panel wide-panel">
      <div class="tabs">${['daily', 'weekly', 'achievements'].map(x => `<button class="${x === tab ? 'on' : ''}" data-go="missions" data-params='{"tab":"${x}"}'>${t('mis.tab.' + x)}</button>`).join('')}</div>
      <div class="missions">${body}</div></div>`;
  }
  act_claimMission(d) {
    const ms = E.ensureMissions(this.p);
    const m = [...ms.list, ...ms.weekly].find(x => x.id === d.id);
    const got = E.claimMission(this.p, m);
    if (got) { chime('coin'); this.toast(`+${fmt(got)} ${icon('coin')}`, 'good'); E.checkAchievements(this.p); this.save(); }
    this.show('missions', this.params, false);
  }

  // ================= CLASIFICACIÓN =================
  scr_ranking() {
    const st = this.p.stats;
    const rows = TRACKS.map(tr => {
      const modes = ['drift', 'driftbattle', 'tandem', 'free'].map(m => st.bestScores[tr.id + '_' + m] || 0);
      return `<tr><td>${t('track.' + tr.id)}</td><td>${modes[0] ? fmt(modes[0]) : '—'}</td><td>${Math.max(modes[1], modes[2]) ? fmt(Math.max(modes[1], modes[2])) : '—'}</td><td>${st.bestLaps[tr.id] ? fmtTime(st.bestLaps[tr.id]) : '—'}</td></tr>`;
    }).join('');
    return this.header(t('menu.ranking'), t('rank.sub')) + `<div class="panel wide-panel">
      <p class="note">${icon('online')} ${t('rank.world_note')}</p>
      <h3>${t('rank.personal')}</h3>
      <table class="tbl"><tr><th>${t('rank.track')}</th><th>${t('rank.drift')}</th><th>${t('rank.battle')}</th><th>${t('rank.lap')}</th></tr>${rows}</table>
      <div class="statline"><span>${t('stat.bestChain')}: <b>${fmt(st.bestChain)}</b></span><span>${t('stat.longest')}: <b>${st.longestDrift.toFixed(1)} s</b></span><span>${t('stat.total')}: <b>${fmt(st.driftTotal)}</b></span></div>
    </div>`;
  }

  // ================= PERFIL =================
  scr_profile() {
    const p = this.p, st = p.stats;
    const lvl = p.level, x0 = E.xpForLevel(lvl), x1 = E.xpForLevel(lvl + 1);
    const achN = Object.keys(p.achievements).length;
    const tier = Math.floor(p.xp / SEASON.xpPerTier);
    const claimed = p.seasonPass.tier;
    return this.header(t('menu.profile'), '') + `<div class="profile">
      <div class="panel">
        <div class="avatars">${AVATARS.map((c, i) => `<button class="avatar big ${i === p.avatar ? 'on' : ''}" style="--c:${c}" data-action="avatar" data-i="${i}">${esc(p.name.slice(0, 1).toUpperCase())}</button>`).join('')}</div>
        <label>${t('prof.name')}</label><input class="name-in" maxlength="16" value="${esc(p.name)}" data-change="name">
        <div class="lvl"><b>${t('ui.level')} ${lvl}</b><i class="prog"><i style="width:${Math.round((p.xp - x0) / Math.max(1, x1 - x0) * 100)}%"></i></i><small>${fmt(p.xp - x0)} / ${fmt(x1 - x0)} XP</small></div>
        <div class="statgrid">
          ${[['sessions', st.sessions], ['wins', st.wins], ['podiums', st.podiums], ['races', st.races], ['bestChain', fmt(st.bestChain)], ['total', fmt(st.driftTotal)], ['longest', st.longestDrift.toFixed(1) + ' s'], ['distance', st.distanceKm.toFixed(1) + ' km'], ['driftKm', st.driftKm.toFixed(1) + ' km'], ['cars', `${Object.keys(p.garage).length}/${CARS.length}`], ['ach', `${achN}/${E.ACHIEVEMENTS.length}`], ['coinsEarned', fmt(st.coinsEarned)]].map(([k, v]) => `<div><small>${t('stat.' + k)}</small><b>${v}</b></div>`).join('')}
        </div>
      </div>
      <div class="panel">
        <h3>${SEASON.name}</h3><p class="note">${t('season.note')}</p>
        <div class="season">${SEASON.free.map((r, i) => `<div class="tier ${i < claimed ? 'got' : i < tier ? 'ready' : ''}"><small>${i + 1}</small>${typeof r === 'number' ? `${icon('coin')}<b>${fmt(r)}</b>` : `${icon('gift')}<b>${t('season.item')}</b>`}</div>`).join('')}</div>
        ${tier > claimed && claimed < SEASON.free.length ? `<button class="btn primary" data-action="claimSeason">${icon('gift')} ${t('season.claim')}</button>` : ''}
        <h3>${t('prof.data')}</h3>
        <div class="row-btns"><button class="btn" data-action="exportSave">${icon('share')} ${t('prof.export')}</button><button class="btn" data-action="importSave">${t('prof.import')}</button></div>
        <p class="note">${t('prof.cloud_note')}</p>
      </div></div>`;
  }
  act_avatar(d) { this.p.avatar = +d.i; this.save(); this.show('profile', {}, false); }
  ch_name(el) { const v = el.value.trim().slice(0, 16); if (v) { this.p.name = v; this.save(); } }
  act_claimSeason() {
    const p = this.p;
    const tier = Math.floor(p.xp / SEASON.xpPerTier);
    while (p.seasonPass.tier < Math.min(tier, SEASON.free.length)) {
      const r = SEASON.free[p.seasonPass.tier];
      if (typeof r === 'number') { p.coins += r; p.stats.coinsEarned += r; }
      else { const [k, v] = r.split(':'); for (const g of Object.values(p.garage)) g.ownedVisual[k === 'underglow' ? 'underglow' : `${k}:${v}`] = true; }
      p.seasonPass.tier++;
    }
    chime('level'); this.save(); this.show('profile', {}, false);
  }
  async act_exportSave() {
    const code = exportProfile(this.p);
    try { await navigator.clipboard.writeText(code); this.toast(t('prof.copied'), 'good'); } catch { /* sin portapapeles */ }
    await this.modal(`<h3>${t('prof.export')}</h3><textarea class="code" readonly>${code}</textarea>`);
  }
  async act_importSave() {
    const r = await this.modal(`<h3>${t('prof.import')}</h3><p>${t('prof.import_d')}</p><textarea class="code" id="imp"></textarea>`, [{ label: t('ui.cancel'), action: false }, { label: t('prof.import'), action: 'go', primary: true }]);
    if (r !== 'go') return;
    try {
      const prof = importProfile(this.modalValue || '');
      this.app.profile = prof; this.app.save(true);
      this.toast(t('prof.imported'), 'good'); this.home();
    } catch { this.toast(t('prof.import_bad'), 'bad'); }
  }

  // ================= CONFIGURACIÓN =================
  scr_settings(prm = {}) {
    const s = this.p.settings;
    const tab = prm.tab || 'audio';
    const sl = (k, min, max, step) => `<div class="tune"><label>${t('set.' + k)}</label><input type="range" min="${min}" max="${max}" step="${step}" value="${s[k]}" data-input="setting" data-k="${k}"><small class="val" id="v-${k}">${Math.round(s[k] * (max <= 1 ? 100 : 1))}${max <= 1 ? '%' : ''}</small></div>`;
    const seg = (k, opts) => `<label>${t('set.' + k)}</label><div class="seg">${opts.map(([v, l]) => `<button class="${String(s[k]) === String(v) ? 'on' : ''}" data-action="setSetting" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
    let body = '';
    if (tab === 'audio') body = sl('music', 0, 1, 0.05) + sl('sfx', 0, 1, 0.05) + sl('engine', 0, 1, 0.05);
    if (tab === 'graphics') body = seg('quality', [['auto', t('q.auto')], ['low', t('q.low')], ['medium', t('q.medium')], ['high', t('q.high')]]) + seg('fpsCap', [[30, '30 FPS'], [60, '60 FPS']]) + seg('showFps', [[false, t('ui.no')], [true, t('ui.yes')]]) + `<p class="note">${t('set.quality_note', { q: t('q.' + this.app.quality.name) })}</p>`;
    if (tab === 'controls') body = seg('controls', [['arrows', t('ctl.arrows')], ['wheel', t('ctl.wheel')], ['gyro', t('ctl.gyro')]]) + seg('autoGear', [[true, t('ctl.auto')], [false, t('ctl.manual')]]) + sl('assist', 0, 1, 0.1) + sl('steerSensitivity', 0.5, 2, 0.1) + sl('gyroSensitivity', 0.5, 2, 0.1) + sl('buttonScale', 0.7, 1.4, 0.05) + sl('buttonOpacity', 0.2, 1, 0.05) + sl('hudOpacity', 0.4, 1, 0.05) + seg('haptics', [[true, t('ui.yes')], [false, t('ui.no')]]) + `<div class="row-btns"><button class="btn" data-action="editLayout">${t('ctl.edit')}</button><button class="btn" data-action="resetLayout">${t('ctl.reset')}</button></div><p class="note">${t('ctl.keys')}</p>`;
    if (tab === 'game') body = seg('language', [['es', 'Español']]) + `<p class="note">${t('set.lang_note')}</p><div class="row-btns"><button class="btn danger" data-action="resetAll">${t('set.reset')}</button></div><p class="note">v${this.app.version}</p>`;
    return this.header(t('menu.settings'), '') + `<div class="panel wide-panel settings">
      <div class="tabs">${['audio', 'graphics', 'controls', 'game'].map(x => `<button class="${x === tab ? 'on' : ''}" data-go="settings" data-params='{"tab":"${x}"}'>${t('set.tab.' + x)}</button>`).join('')}</div>
      <div class="tab-body">${body}</div></div>`;
  }
  in_setting(el) {
    const k = el.dataset.k; const v = +el.value;
    this.p.settings[k] = v;
    const out = document.getElementById('v-' + k);
    if (out) out.textContent = Math.round(v * (+el.max <= 1 ? 100 : 1)) + (+el.max <= 1 ? '%' : '');
    setVolumes(this.p.settings);
    this.app.applySettings(k);
    this.app.save();
  }
  act_setSetting(d) {
    const raw = d.v;
    const v = raw === 'true' ? true : raw === 'false' ? false : isNaN(+raw) ? raw : +raw;
    this.p.settings[d.k] = v;
    this.app.applySettings(d.k);
    this.save();
    this.show('settings', this.params, false);
    if (d.k === 'quality') this.toast(t('set.quality_applied'), 'good');
  }
  async act_resetAll() {
    if (!(await this.confirm(t('set.reset_q'), t('set.reset')))) return;
    resetProfile(); location.reload();
  }
  act_resetLayout() { this.p.settings.layout = {}; this.p.settings.buttonScale = 1; this.p.settings.buttonOpacity = 0.75; this.save(); this.app.input.build(); this.toast(t('ctl.reset_done'), 'good'); }

  // Editor de posición/tamaño/transparencia de los botones táctiles
  act_editLayout() {
    const s = this.p.settings;
    const ed = document.getElementById('layout-editor');
    ed.classList.remove('hidden');
    ed.innerHTML = `<div class="ed-bar"><span>${t('ctl.edit_help')}</span><label>${t('set.buttonScale')}<input type="range" min="0.5" max="1.8" step="0.05" id="ed-size"></label><label>${t('set.buttonOpacity')}<input type="range" min="0.15" max="1" step="0.05" id="ed-op"></label><button class="btn primary" id="ed-done">${t('ui.done')}</button></div><div class="ed-area" id="ed-area"></div>`;
    const area = ed.querySelector('#ed-area');
    let sel = null;
    const vis = BUTTONS.filter(b => b.mode.includes('*') || b.mode.includes(s.controls) || (b.mode.includes('manual') && !s.autoGear));
    for (const b of vis) {
      const lay = s.layout[b.id] || {};
      const el = document.createElement('div');
      el.className = 'tbtn tbtn-' + b.id + ' ed';
      el.textContent = b.labelKey ? t(b.labelKey) : b.label || '⊙';
      el.style.left = (lay.x ?? b.x) + '%'; el.style.top = (lay.y ?? b.y) + '%';
      el.style.setProperty('--sz', (lay.size ?? b.size) * s.buttonScale);
      el.style.opacity = lay.opacity ?? s.buttonOpacity;
      el.dataset.id = b.id;
      area.appendChild(el);
      el.onpointerdown = e => {
        sel = b.id; area.querySelectorAll('.tbtn').forEach(x => x.classList.toggle('on', x === el));
        ed.querySelector('#ed-size').value = lay.size ?? b.size; ed.querySelector('#ed-op').value = (s.layout[b.id]?.opacity ?? s.buttonOpacity);
        el.setPointerCapture(e.pointerId);
        const move = ev => { const r = area.getBoundingClientRect(); const x = Math.max(2, Math.min(98, (ev.clientX - r.left) / r.width * 100)); const y = Math.max(4, Math.min(96, (ev.clientY - r.top) / r.height * 100)); el.style.left = x + '%'; el.style.top = y + '%'; s.layout[b.id] = { ...(s.layout[b.id] || {}), x, y }; };
        el.onpointermove = move;
        el.onpointerup = () => { el.onpointermove = null; };
      };
    }
    ed.querySelector('#ed-size').oninput = e => { if (!sel) return; s.layout[sel] = { ...(s.layout[sel] || {}), size: +e.target.value }; area.querySelector(`[data-id="${sel}"]`).style.setProperty('--sz', +e.target.value * s.buttonScale); };
    ed.querySelector('#ed-op').oninput = e => { if (!sel) return; s.layout[sel] = { ...(s.layout[sel] || {}), opacity: +e.target.value }; area.querySelector(`[data-id="${sel}"]`).style.opacity = e.target.value; };
    ed.querySelector('#ed-done').onclick = () => { ed.classList.add('hidden'); ed.innerHTML = ''; this.save(); this.app.input.build(); };
  }

  // ================= TIENDA =================
  scr_shop() {
    const pay = paymentsAvailable(), ads = adsAvailable();
    return this.header(t('menu.shop'), t('shop.sub')) + `<div class="shop">
      <div class="panel"><h3>${t('shop.packs')}</h3>
        ${COSMETIC_PACKS.map(pk => `<div class="up-row"><div class="up-txt"><b>${t('shop.' + pk.id)}</b><small>${t('shop.' + pk.id + '.d')}</small></div>${this.p.purchases[pk.id] ? `<span class="max">${icon('check')}</span>` : `<button class="btn primary" data-action="buyPack" data-id="${pk.id}">${icon('coin')} ${fmt(pk.cost)}</button>`}</div>`).join('')}
      </div>
      <div class="panel"><h3>${t('shop.coins')}</h3>
        ${COIN_PACKS.map(pk => `<div class="up-row"><div class="up-txt"><b>${icon('coin')} ${fmt(pk.coins)}</b><small>${pk.price}</small></div><button class="btn" ${pay ? '' : 'disabled'}>${pay ? pk.price : t('shop.unavailable')}</button></div>`).join('')}
        <div class="up-row"><div class="up-txt"><b>${t('shop.ad')}</b><small>${t('shop.ad.d')}</small></div><button class="btn" ${ads ? '' : 'disabled'}>${ads ? '+500' : t('shop.unavailable')}</button></div>
        <p class="note">${t('shop.fair')}</p>
      </div></div>`;
  }
  act_buyPack(d) {
    const pk = COSMETIC_PACKS.find(x => x.id === d.id);
    if (this.p.purchases[pk.id]) return;
    if (!E.spend(this.p, pk.cost)) return this.toast(t('ui.no_coins'), 'bad');
    this.p.purchases[pk.id] = Date.now();
    for (const g of Object.values(this.p.garage)) {
      for (const c of pk.grants.underglow || []) g.ownedVisual.underglow = true;
      for (const v of pk.grants.vinyl || []) g.ownedVisual['vinyl:' + v] = true;
      for (const r of pk.grants.rims || []) g.ownedVisual['rims:' + r] = true;
      for (const f of pk.grants.finish || []) g.ownedVisual['finish:' + f] = true;
    }
    chime('coin'); this.save(); this.show('shop', {}, false);
  }

  // ================= EN CARRERA =================
  enterGame() {
    this.root.classList.add('hidden');
    this.root.innerHTML = '';
    this.top.classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    this.current = 'game';
    document.body.dataset.screen = 'game';
  }

  pauseSession() {
    const s = this.app.session;
    if (!s || s.paused || s.state === 'finished') return;
    s.paused = true;
    this.app.input.show(false);
    const box = document.getElementById('pause');
    box.classList.remove('hidden');
    box.innerHTML = `<div class="pause-card"><h2>${t('pause.title')}</h2>
      <button class="btn primary big" data-action="resume">${icon('play')} ${t('pause.resume')}</button>
      <button class="btn" data-action="restart">${icon('replay')} ${t('pause.restart')}</button>
      <button class="btn" data-action="camNext">${t('pause.camera')}</button>
      <div class="tune"><label>${t('set.assist')}</label><input type="range" min="0" max="1" step="0.1" value="${this.p.settings.assist}" data-input="setting" data-k="assist"></div>
      <div class="tune"><label>${t('set.music')}</label><input type="range" min="0" max="1" step="0.05" value="${this.p.settings.music}" data-input="setting" data-k="music"></div>
      <button class="btn" data-action="quit">${t('pause.quit')}</button></div>`;
  }
  act_pause() { this.pauseSession(); }
  act_resume() { document.getElementById('pause').classList.add('hidden'); const s = this.app.session; if (s) { s.paused = false; this.app.input.show(true); this.app.lastT = performance.now(); } }
  act_camNext() { this.app.session?.rig.next(); }
  act_restart() { document.getElementById('pause').classList.add('hidden'); this.app.restartSession(); }
  async act_quit() {
    document.getElementById('pause').classList.add('hidden');
    const s = this.app.session;
    if (s && (s.mode === 'free' || s.mode === 'practice') && s.scorer.total + s.scorer.chain > 0) { s.finish(); return; }
    this.app.endSession(); this.home();
  }

  // Resultados al terminar
  onSessionFinished(res) {
    setTimeout(() => {
      const out = this.app.applyResults(res);
      this.showResults(res, out);
    }, 1800);
  }

  showResults(res, out) {
    this.app.input.show(false);
    document.getElementById('hud').classList.add('hidden');
    this.current = 'results';
    const isRace = ['race', 'timeattack'].includes(res.mode);
    const stars = res.stars ? `<div class="stars">${[1, 2, 3].map(i => `<i class="${i <= res.stars ? 'on' : ''}">★</i>`).join('')}</div>` : '';
    const st = res.standings.length > 1 ? `<table class="tbl">${res.standings.map((c, i) => `<tr class="${c.player ? 'me' : ''}"><td>${i + 1}</td><td>${esc(c.name)}</td><td>${CAR_BY_ID[c.car].model}</td><td>${['race'].includes(res.mode) ? (c.time ? fmtTime(c.time) : t('res.dnf')) : fmt(c.score)}</td></tr>`).join('')}</table>` : '';
    this.root.innerHTML = `<section class="screen scr-results"><div class="results">
      <h2>${res.position ? (res.position === 1 ? t('res.win') : t('res.pos', { n: res.position })) : t('res.done')}</h2>
      <p class="sub">${t('mode.' + res.mode)} · ${t('track.' + res.track)}</p>
      ${stars}
      <div class="res-grid">
        ${!isRace ? `<div><small>${t('res.score')}</small><b>${fmt(res.score)}</b></div><div><small>${t('stat.bestChain')}</small><b>${fmt(res.best)}</b></div><div><small>${t('stat.longest')}</small><b>${res.longest.toFixed(1)} s</b></div><div><small>${t('res.transitions')}</small><b>${res.transitions}</b></div>` : ''}
        ${res.bestLap ? `<div><small>${t('hud.best')}</small><b>${fmtTime(res.bestLap)}</b></div>` : ''}
        ${isRace && res.totalTime ? `<div><small>${t('res.total')}</small><b>${fmtTime(res.totalTime)}</b></div>` : ''}
        <div><small>${t('res.distance')}</small><b>${res.distanceKm.toFixed(2)} km</b></div>
        <div><small>${t('res.tires')}</small><b>${Math.round((1 - Math.max(...res.wear)) * 100)}%</b></div>
      </div>
      ${st}
      <div class="rewards">${icon('coin')} <b>+${fmt(out.coins)}</b> <span>+${fmt(out.xp)} XP</span>${out.record ? `<span class="rec">${t('res.record')}</span>` : ''}${out.daily ? `<span class="rec">${t('daily.ch_ok')}</span>` : ''}</div>
      ${out.levels.map(l => `<p class="lvlup">${t('res.levelup', { n: l.level })} +${fmt(l.bonus)} ${icon('coin')} ${l.cars.length ? '· ' + t('res.newcars', { n: l.cars.map(c => CAR_BY_ID[c].model).join(', ') }) : ''}${l.tracks.length ? ' · ' + t('res.newtracks') : ''}</p>`).join('')}
      ${out.missions.map(m => `<p class="lvlup">${icon('missions')} ${t('res.mission')}: ${t('mis.' + m.id.slice(2), { n: fmt(m.goal) })}</p>`).join('')}
      ${out.achievements.map(a => `<p class="lvlup">${icon('trophy')} ${t('ach.' + a.id)} +${fmt(a.reward)}</p>`).join('')}
      ${out.champ ? `<p class="lvlup">${out.champ}</p>` : ''}
      <div class="row-btns">
        <button class="btn" data-action="watchReplay">${icon('replay')} ${t('res.replay')}</button>
        ${this.app.champ ? `<button class="btn primary" data-action="champContinue">${t('champ.continue')}</button>` : `<button class="btn" data-action="restart">${t('res.again')}</button><button class="btn primary" data-action="toMenu">${t('res.continue')}</button>`}
      </div></div></section>`;
    this.root.classList.remove('hidden');
    this.renderTop();
    if (out.levels.length) chime('level');
  }
  act_toMenu() { this.app.endSession(); this.home(); }
  act_champContinue() { this.app.endSession(); if (this.app.champ && this.app.champ.round >= this.app.champ.rounds.length) { this.app.champ = null; this.home(); } else this.show('champ', {}, false); }
  act_watchReplay() {
    this.root.classList.add('hidden');
    this.app.startReplay();
    const r = document.getElementById('replay-ui');
    r.classList.remove('hidden');
    r.innerHTML = `<span class="rec-dot"></span> ${t('res.replay')} <button class="btn" data-action="stopReplay">${icon('close')} ${t('ui.close')}</button>`;
  }
  act_stopReplay() { document.getElementById('replay-ui').classList.add('hidden'); this.app.stopReplay(); this.root.classList.remove('hidden'); }
}
