// HUD de carrera: velocidad, marcha, rpm, puntuación de drift (cadena, multiplicador, ángulo),
// avisos, minimapa, vueltas, posición, tiempo y pasos del tutorial.
import { t, fmt, fmtTime } from '../core/i18n.js';
import { chime } from '../audio/audio.js';

export class Hud {
  constructor(root) {
    this.root = root;
    root.innerHTML = `
      <div class="hud-tl">
        <div class="hud-pos hidden"><b id="h-pos">1</b><span id="h-field">/6</span></div>
        <div class="hud-lap hidden"><span>${t('hud.lap')}</span> <b id="h-lap">1/3</b></div>
        <div class="hud-time hidden"><span id="h-time-label">${t('hud.time')}</span> <b id="h-time">0:00.000</b></div>
        <div class="hud-best hidden"><span>${t('hud.best')}</span> <b id="h-best">--</b></div>
        <div class="hud-tut hidden" id="h-tut"></div>
      </div>
      <div class="hud-drift">
        <div class="hud-total"><span id="h-total">0</span><small> ${t('hud.pts')}</small></div>
        <div class="hud-chain" id="h-chainbox"><b id="h-chain">0</b><i id="h-mult">x1.0</i></div>
        <div class="hud-angle" id="h-angle"></div>
        <div class="hud-pop" id="h-pop"></div>
      </div>
      <div class="hud-tr">
        <button class="hud-pause" data-action="pause" aria-label="${t('hud.pause')}">❚❚</button>
        <canvas id="h-map" width="160" height="160"></canvas>
      </div>
      <div class="hud-speedo">
        <div class="hud-rpm"><div id="h-rpm"></div><div class="hud-red"></div></div>
        <div class="hud-speed"><b id="h-speed">0</b><small>km/h</small></div>
        <div class="hud-gear" id="h-gear">N</div>
        <div class="hud-tires" id="h-tires" title="${t('hud.tires')}"></div>
      </div>
      <div class="hud-center" id="h-center"></div>
      <div class="hud-warn hidden" id="h-warn">${t('hud.wrongway')}</div>
      <div class="hud-fps hidden" id="h-fps"></div>
      <div class="hud-flash" id="h-flash"></div>`;
    this.$ = id => root.querySelector('#' + id);
    this.cache = {};
    this.mapCtx = this.$('h-map').getContext('2d');
    this.popTimer = 0;
  }

  set(id, val) { if (this.cache[id] !== val) { this.cache[id] = val; this.$(id).textContent = val; } }
  vis(sel, on) { const el = this.root.querySelector(sel); if (el) el.classList.toggle('hidden', !on); }

  start(session) {
    this.session = session;
    this.cache = {};
    const m = session.mode;
    const race = ['race'].includes(m);
    const battle = ['driftbattle', 'tandem'].includes(m);
    this.vis('.hud-pos', race || battle);
    this.vis('.hud-lap', session.laps > 0);
    this.vis('.hud-time', session.laps > 0 || session.timeLimit > 0);
    this.vis('.hud-best', m === 'timeattack' || m === 'race');
    this.vis('.hud-drift', m !== 'race' && m !== 'timeattack');
    this.set('h-time-label', session.timeLimit ? t('hud.remaining') : t('hud.time'));
    this.vis('#h-tut', m === 'practice');
    this.tutorialSteps = null;
    if (m === 'practice') {
      this.tutorialSteps = ['tut.accel', 'tut.brake', 'tut.handbrake', 'tut.hold', 'tut.transition', 'tut.chain'];
      this.$('h-tut').innerHTML = `<h4>${t('tut.title')}</h4>` + this.tutorialSteps.map((k, i) => `<div class="tut-step ${i === 0 ? 'cur' : ''}" data-i="${i}"><span>${i + 1}</span>${t(k)}</div>`).join('');
    }
    this.vis('#h-fps', session.app.profile.settings.showFps);
    this.root.style.opacity = session.app.profile.settings.hudOpacity;
    this.prepareMap(session);
    this.$('h-center').textContent = '';
    this.vis('#h-warn', false);
  }

  tutorialAdvance(step) {
    const els = this.$('h-tut').querySelectorAll('.tut-step');
    els.forEach((e, i) => { e.classList.toggle('done', i < step); e.classList.toggle('cur', i === step); });
    chime('good');
    if (step >= els.length) this.center(t('tut.done'), 3);
  }

  prepareMap(session) {
    const tr = session.track;
    const pts = tr.samples.length ? tr.samples.map(s => [s.x, s.z]) : [];
    const pads = tr.pads;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
    for (const p of pads) { minX = Math.min(minX, p.x - p.w / 2); maxX = Math.max(maxX, p.x + p.w / 2); minZ = Math.min(minZ, p.z - p.l / 2); maxZ = Math.max(maxZ, p.z + p.l / 2); }
    this.map = { pts, pads, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, scale: 140 / Math.max(maxX - minX, maxZ - minZ, 1), width: tr.width };
  }

  drawMap(session) {
    const g = this.mapCtx, M = this.map;
    g.clearRect(0, 0, 160, 160);
    g.save();
    g.translate(80, 80);
    g.scale(-M.scale, -M.scale); // x espejado: la izquierda del auto (+x) se ve a la izquierda
    g.translate(-M.cx, -M.cz);
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const p of M.pads) { g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(p.x - p.w / 2, p.z - p.l / 2, p.w, p.l); }
    if (M.pts.length) {
      g.beginPath(); M.pts.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.closePath();
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = Math.max(10, M.width) * 1.3 + 6 / M.scale; g.stroke();
      g.strokeStyle = 'rgba(230,236,245,0.85)'; g.lineWidth = Math.max(8, M.width); g.stroke();
    }
    for (const c of session.cars) {
      const v = c.veh;
      g.fillStyle = c.isPlayer ? '#19e3ff' : '#ff3c6a';
      g.beginPath(); g.arc(v.x, v.z, (c.isPlayer ? 6 : 4.5) / M.scale, 0, 7); g.fill();
    }
    g.restore();
  }

  update(s, dt) {
    const p = s.player, v = p.veh;
    const kmh = Math.round(v.speed * 3.6);
    this.set('h-speed', String(kmh));
    this.set('h-gear', v.gear < 0 ? 'R' : v.gear === 0 ? 'N' : String(v.gear));
    const r = Math.min(1, v.rpm / v.spec.engine.redline);
    const pct = Math.round(r * 100);
    if (this.cache.rpm !== pct) { this.cache.rpm = pct; const el = this.$('h-rpm'); el.style.width = pct + '%'; el.classList.toggle('hot', r > 0.9); }
    const sc = s.scorer;
    this.set('h-total', fmt(sc.total));
    const chain = Math.round(sc.chain);
    this.set('h-chain', chain > 0 ? fmt(chain) : '');
    this.set('h-mult', chain > 0 ? 'x' + (sc.mult + sc.proxBonus).toFixed(1) : '');
    const box = this.$('h-chainbox');
    const active = chain > 0;
    if (this.cache.active !== active) { this.cache.active = active; box.classList.toggle('on', active); }
    box.classList.toggle('idle', active && !sc.drifting);
    this.set('h-angle', sc.angle > 0 ? Math.round(sc.angle) + '°' : '');
    // vueltas y tiempos
    if (s.laps) this.set('h-lap', `${Math.min(s.laps, p.lap + 1)}/${s.laps}`);
    if (s.timeLimit) this.set('h-time', fmtTime(Math.max(0, s.timeLimit - s.raceTime)));
    else if (s.laps) this.set('h-time', fmtTime(s.raceTime - p.lapStart));
    if (p.bestLap) this.set('h-best', fmtTime(p.bestLap));
    if (['race', 'driftbattle', 'tandem'].includes(s.mode)) { this.set('h-pos', String(s.position())); this.set('h-field', '/' + s.cars.length); }
    // desgaste de llantas
    const wear = Math.round((1 - Math.max(...v.wear)) * 100);
    this.set('h-tires', wear + '%');
    this.vis('#h-warn', p.wrongWay > 1.5);
    this.mapT = (this.mapT || 0) + dt;
    if (this.mapT > 0.1) { this.mapT = 0; this.drawMap(s); }
    this.popTimer -= dt;
    if (this.popTimer <= 0 && this.cache.pop) { this.cache.pop = null; this.$('h-pop').className = 'hud-pop'; }
    this.centerTimer = (this.centerTimer || 0) - dt;
    if (this.centerTimer <= 0 && this.cache.centerOn) { this.cache.centerOn = false; this.$('h-center').classList.remove('show'); }
    if (s.app.profile.settings.showFps) this.set('h-fps', Math.round(s.app.fps) + ' FPS · ' + s.app.pixelRatio.toFixed(2) + 'x');
  }

  pop(text, cls = '', time = 1.4) {
    const el = this.$('h-pop');
    el.textContent = text;
    el.className = 'hud-pop show ' + cls;
    void el.offsetWidth;
    this.popTimer = time; this.cache.pop = true;
  }

  center(text, time = 1.5, cls = '') {
    const el = this.$('h-center');
    el.textContent = text; el.className = 'hud-center show ' + cls;
    this.centerTimer = time; this.cache.centerOn = true;
  }

  driftEvent(e) {
    if (e.type === 'bank') { this.pop(`${t(e.grade)} +${fmt(e.value)}`, 'good'); if (e.value > 2500) chime('good'); }
    else if (e.type === 'transition') this.pop(t('drift.transition') + ` x${e.value.toFixed(1)}`, 'trans', 0.9);
    else if (e.type === 'proximity') this.pop(t('drift.proximity'), 'prox', 0.9);
    else if (e.type === 'fail') { this.pop(t('drift.fail') + ` −${fmt(e.value)}`, 'bad'); chime('bad'); }
    else if (e.type === 'spin') { this.pop(t('drift.spin') + ` −${fmt(e.value)}`, 'bad'); chime('bad'); }
  }

  countdown(n) { this.center(n > 0 ? String(n) : t('hud.go'), n > 0 ? 0.9 : 1.1, 'count'); }
  lap(lap, total, time, best) { this.center(`${t('hud.lap')} ${lap}/${total} · ${fmtTime(time)}${best ? ' ★' : ''}`, 2.2); }
  flash() { const f = this.$('h-flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
}
