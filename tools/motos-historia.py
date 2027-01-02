#!/usr/bin/env python3
"""Arma los mapas inventados del modo Carrera: motos/historia/<mapa>/1.js.
Son lugares que no existen; salen en el mismo formato que las rutas reales para que mundo.js los dibuje igual.
Uso: python3 tools/motos-historia.py [mapa ...]"""
import base64, json, math, os, sys
import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree

SAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'motos', 'historia')
R = lambda m: ('r', m)            # recta de m metros
D = lambda r, g: ('c', r, g)      # curva a la derecha: radio y grados
I = lambda r, g: ('c', r, -g)     # curva a la izquierda

MAPAS = {
 # 1. Cafetales: calle angosta, curvas amables, un puente y tres paños de cuesta
 'palomas': dict(alt=1180, rumbo=-35, an=3.2, nom='LAS PALOMAS', alturas=[0, 6, 10, 2, 18, 34, 66, 104, 122, 120], relieve=26, lomas=230, sem=11,
  trazo=[R(210), D(95, 38), R(150), I(70, 55), R(120), I(120, 40), R(170), D(48, 82), R(95), I(55, 74), R(190), D(140, 44), R(260), I(60, 96), R(120), D(17, 168), R(150), I(17, 166), R(160), D(19, 158), R(130), I(90, 60), R(160), D(46, 88), R(110), I(75, 52), R(280)],
  monte=.30, siembra=.48, pueblos=[(30, 330, .8, 'Bajo Palomas'), (1330, 1560, .4, 'El Beneficio'), (3080, 9999, .85, 'Las Palomas')], iglesia=3330,
  puentes=[(1170, 34)], sitios=[['pulpe', 190, 1, 'Pulpería La Esquina'], ['gas', 560, -1, 'Gasolinera Las Palomas'], ['soda', 1440, -1, 'Soda El Yugo'], ['mira', 2700, 1, ''], ['reu', 3220, -1, 'La Parada']]),
 # 2. Montaña cerrada, lastre y barro
 'zaino': dict(alt=940, rumbo=20, an=2.8, lastre=1, nom='EL ZAÍNO', alturas=[0, 14, 30, 24, 44, 70, 62, 84, 110, 96, 88], relieve=40, lomas=170, sem=23,
  trazo=[R(150), I(60, 50), R(80), D(38, 88), R(70), I(34, 95), R(110), D(80, 52), R(140), I(20, 158), R(110), D(21, 164), R(120), I(52, 66), R(160), D(44, 74), R(60), I(40, 82), R(80), D(24, 150), R(85), I(26, 142), R(130), D(70, 58), R(190), I(46, 84), R(75), D(50, 92), R(120), I(85, 46), R(170), D(36, 84), R(90), I(60, 62), R(220)],
  monte=.86, siembra=.0, pueblos=[(30, 150, .3, 'El Zaíno')], puentes=[(1250, 20)], sitios=[['pulpe', 120, -1, 'El Zaíno']]),
 # 3. Costanera: palma, puentes y el mar a la derecha
 'cenizaro': dict(alt=7, rumbo=0, an=3.6, baja=1, mar=1, nom='PLAYA CENÍZARO', alturas=[0, 3, 2, 5, 18, 26, 9, 2, 3, 1, 0], relieve=34, lomas=300, sem=37,
  trazo=[R(420), D(220, 24), R(330), I(160, 48), R(210), D(130, 52), R(560), I(95, 46), R(120), D(70, 72), R(90), I(62, 78), R(140), D(85, 58), R(260), I(190, 34), R(720), D(150, 40), R(240), I(105, 50), R(420), D(240, 22), R(380)],
  monte=.30, siembra=0, palma=.5, costa=[150, 90, 46, 70, 120, 60, 40, 44, 60, 42, 50], pueblos=[(30, 260, .5, 'Estero Hondo'), (2280, 2520, .3, 'Punta Garza'), (4700, 9999, .8, 'Cenízaro')],
  puentes=[(1060, 44), (3340, 60)], sitios=[['gas', 240, -1, 'Gasolinera El Estero'], ['mira', 2420, 1, ''], ['soda', 3900, -1, 'Soda Doña Flor'], ['reu', 4850, -1, 'El Rancho']]),
 # 4. Puerto de noche: cuadras, esquinas cerradas y avenidas
 'amapola': dict(alt=6, rumbo=-90, an=5.4, ciudad=1, nom='PUERTO AMAPOLA', alturas=[0, 1, 2, 1, 3, 6, 5, 3, 2, 1, 0], relieve=8, lomas=500, sem=41,
  trazo=[R(330), D(16, 90), R(230), I(18, 90), R(190), D(70, 90), R(420), D(15, 90), R(150), I(15, 90), R(260), I(60, 62), R(160), D(60, 62), R(300), D(20, 90), R(330), D(24, 90), R(210), I(16, 90), R(360)],
  monte=.0, siembra=0, pueblos=[], puentes=[], sitios=[['gas', 800, -1, 'Gasolinera del Puerto']]),
 # 5. Cañón: túneles, puente largo y paredones
 'yurro': dict(alt=1420, rumbo=-60, an=3.5, nom='CAÑÓN DEL YURRO', alturas=[0, 22, 40, 52, 70, 92, 84, 60, 38, 30, 44], relieve=95, lomas=260, sem=59,
  trazo=[R(240), D(110, 46), R(180), I(75, 68), R(260), D(64, 84), R(130), I(58, 90), R(340), D(160, 30), R(300), I(60, 96), R(130), D(24, 156), R(170), I(26, 138), R(420), D(120, 50), R(160), I(56, 86), R(120), D(66, 76), R(220), I(130, 42), R(380)],
  monte=.72, siembra=0, pueblos=[(30, 170, .4, 'El Yurro')], puentes=[(790, 46), (2530, 150)], tuneles=[(1690, 170), (3800, 130)], sitios=[['peaje', 420, 1, 'Peaje El Yurro'], ['soda', 130, 1, 'Soda El Túnel'], ['mira', 2130, 1, '']]),
 # 6. El volcán: once curvas de herradura hasta la ceniza
 'dormido': dict(alt=2780, rumbo=-90, an=3.2, nom='VOLCÁN DORMIDO', alturas=[0, 30, 72, 120, 168, 214, 262, 312, 360, 398, 420], relieve=46, lomas=300, sem=71, ceniza=300, paramo=150,
  trazo=[R(210), I(44, 82), R(170), D(21, 166), R(230), I(20, 168), R(200), D(21, 170), R(150), I(52, 72), R(170), D(60, 64), R(120), I(20, 164), R(240), D(20, 170), R(220), I(21, 166), R(150), D(42, 84), R(200), I(70, 58), R(130), D(24, 146), R(190), I(22, 160), R(160), D(48, 78), R(110), I(90, 40), R(140), D(90, 44), R(290)],
  monte=.5, siembra=.22, pueblos=[(30, 210, .45, 'La Lechería')], puentes=[], sitios=[['soda', 150, -1, 'Lechería El Frío'], ['mira', 2100, 1, ''], ['reu', 2900, -1, 'El Refugio']]),
}

def ruido(X, Z, esc, sem, oct=4):
    rng = np.random.default_rng(sem); T = rng.random((256, 256)); s = np.zeros(np.shape(X)); a = .5; x, z = np.asarray(X) / esc + 100, np.asarray(Z) / esc + 100
    for _ in range(oct):
        i, j = np.floor(x).astype(int), np.floor(z).astype(int); u, v = x - i, z - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); g = lambda p, q: T[p % 256, q % 256]
        s = s + a * ((g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v); x, z, a = x * 2.03 + 17, z * 2.03 + 9, a * .5
    return s / (1 - .5 ** oct)

sua = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
b64 = lambda a, t: base64.b64encode(a.astype(t).tobytes()).decode()

def hace(k, K):
    # trazo: curvatura por metro, con entrada y salida suaves
    cu = np.concatenate([np.zeros(t[1]) if t[0] == 'r' else np.full(max(1, round(t[1] * math.radians(abs(t[2])))), math.copysign(1 / t[1], t[2])) for t in K['trazo']])
    cu = gaussian_filter1d(cu, 5 if K.get('ciudad') else 7, mode='nearest'); a = math.radians(K['rumbo']) + np.cumsum(cu)
    P = np.stack([np.r_[0, np.cumsum(np.cos(a))], np.r_[0, np.cumsum(np.sin(a))]], 1); TOT = len(P) - 1; RT = LineString(P); KT = cKDTree(P)
    cerca = min((np.hypot(*(P[i] - P[j])), i, j) for i in range(0, TOT, 10) for j in KT.query_ball_point(P[i], 60) if j - i > 110) if any(j - i > 110 for i in range(0, TOT, 10) for j in KT.query_ball_point(P[i], 60)) else None
    al = np.array(K['alturas'], float); per = np.interp(np.arange(TOT + 1), np.linspace(0, TOT, len(al)), al); per = gaussian_filter1d(per, 130, mode='nearest') + (ruido(np.arange(TOT + 1), np.zeros(TOT + 1), 140, K['sem'], 2) - .5) * (1.2 if K.get('ciudad') or K.get('baja') else 5)
    per -= per[0]
    for s, l in K.get('puentes', []): c, z = max(0, s - 6), min(TOT, s + l + 6); per[c:z + 1] = np.linspace(per[c], per[z], z - c + 1)
    if K.get('mar'): per = np.maximum(per, 3.2 - K['alt'])
    per = gaussian_filter1d(per, 6, mode='nearest'); TX, TZ = np.gradient(P[:, 0]), np.gradient(P[:, 1]); TUN, PUE = K.get('tuneles', []), K.get('puentes', [])
    M = P[::16]; PM = per[::16]
    costa = np.interp(np.arange(TOT + 1), np.linspace(0, TOT, len(K['costa'])), K['costa']) if K.get('mar') else None
    if costa is not None: costa = gaussian_filter1d(costa, 90, mode='nearest')
    def alturas(X, Z):
        q = np.stack([X.ravel(), Z.ravel()], 1); d, i = KT.query(q); num = np.zeros(len(q)); den = np.zeros(len(q))
        for m, y in zip(M, PM): w = 1 / ((q[:, 0] - m[0]) ** 2 + (q[:, 1] - m[1]) ** 2 + 900) ** 2; num += w * y; den += w
        h = num / den; lat = -(q[:, 0] - P[i, 0]) * TZ[i] + (q[:, 1] - P[i, 1]) * TX[i]; rl = K['relieve']
        # lomas que crecen al alejarse de la calle, y montañas al fondo
        n = ruido(q[:, 0], q[:, 1], K['lomas'], K['sem'] + 1); h = h + (n - .47) * rl * 2 * sua(10, 150, d) + sua(350, 3000, d) * 520 * np.maximum(0, ruido(q[:, 0], q[:, 1], 1100, K['sem'] + 2) - .36) * (.35 if K.get('ciudad') else 1)
        if K.get('tuneles') or k == 'yurro': # paredón a un lado y hondonada al otro
            l = np.sign(lat) * np.sign(ruido(i / 420, np.zeros(len(i)), 1, 5, 1) - .5); h = h + np.where(l > 0, 1, -.75) * 46 * sua(9, 70, d) * sua(500, 200, d)
        for s, l in TUN: u = i - (s + l / 2); h = h + 58 * np.exp(-(u / (l * .46)) ** 2) * np.exp(-(d / 110) ** 2)
        en = np.zeros(len(q), bool)
        for s, l in TUN: en |= (i > s) & (i < s + l)
        w = np.where(en, 0, np.exp(-(d / 26) ** 2)); h = h * (1 - w) + per[i] * w
        if costa is not None:
            dm = costa[i] - lat; fin_ = (i <= 0) | (i >= TOT); dm = np.where(fin_ & (np.abs(lat) < 5), 200, dm); ab = h + K['alt']; ab = np.where(dm < 0, np.maximum(-5, dm * .05), np.minimum(np.maximum(ab, 1), np.where(dm < 20, .5 + dm * .1, 2.5 + (dm - 20) * .35))); h = np.where(d < 7, h, ab - K['alt'])
            return h.reshape(X.shape), d.reshape(X.shape), dm.reshape(X.shape), i.reshape(X.shape)
        return h.reshape(X.shape), d.reshape(X.shape), None, i.reshape(X.shape)
    def cobertura(X, Z, h, d, dm, i):
        n = ruido(X, Z, 170, K['sem'] + 5, 3); o = np.zeros(X.shape, int); r = np.argsort(np.argsort(n.ravel())).reshape(n.shape) / n.size
        o[r < K['monte']] = 1; o[r > 1 - K['siembra']] = 2
        if K.get('palma'): o[r > 1 - K['palma']] = 7
        if K.get('paramo'): o[(h > K['paramo'] + (n - .5) * 60)] = 8
        if K.get('ceniza'): o[(h > K['ceniza'] + (n - .5) * 90)] = 9
        for a, z, _, _ in K['pueblos']: o[(d < 60) & (i >= a - 20) & (i <= z + 20)] = 5
        if K.get('ciudad'): o[d < 170] = 0; o[d >= 170] = np.where(r[d >= 170] < .4, 1, 0)
        if dm is not None: o[dm < 0] = 6; o[(dm >= 0) & (dm < 16)] = 0
        return o
    # calles, casas y negocios
    rng = np.random.default_rng(K['sem']); calles, casas, rec = [], [], []; cosas = []
    def lib(po, m): return RT.distance(po) >= m and not any(c[1].distance(po) < (4.4 if K.get('ciudad') else 3.4) for c in calles) and not any(x.distance(po) < .6 for x in rec) and not any(s - 4 < RT.project(po.centroid) < s + l + 4 for s, l in TUN + PUE)
    def casa(s, g, sep, w, f, ti, pi=0):
        s = min(TOT - 2, max(2, s)); i = int(s); n = (-TZ[i] * g, TX[i] * g); cx, cz = P[i, 0] + n[0] * (sep + f / 2), P[i, 1] + n[1] * (sep + f / 2); t = (TX[i], TZ[i]); po = Polygon([(cx + t[0] * a * w / 2 + n[0] * b * f / 2, cz + t[1] * a * w / 2 + n[1] * b * f / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        if not lib(po, sep - .4): return 0
        rec.append(po); casas.append([cx, cz, w, f, math.atan2(-n[0], -n[1]), ti] + ([pi] if pi else [])); return 1
    def calle(s, g, lar, t=0, ang=0):
        i = int(min(TOT - 2, max(2, s))); n = (-TZ[i] * g, TX[i] * g); ca, sa = math.cos(ang), math.sin(ang); n = (n[0] * ca - n[1] * sa, n[0] * sa + n[1] * ca); L = [(P[i, 0] + n[0] * q, P[i, 1] + n[1] * q) for q in np.linspace(K['an'] - .6, lar, 6)]; g_ = LineString(L)
        if LineString(L[1:]).distance(RT) < 14 or any(c[1].distance(g_) < 16 for c in calles): return
        calles.append((t, g_))
    ult = {1: -99, -1: -99}; FR = ['Abastecedor Los Primos', 'Ferretería El Clavo', 'Panadería La Espiga', 'Taller Don Tavo', 'Bazar Lupita', 'Farmacia Santa Ana', 'Verdulería El Chayote', 'Carnicería El Novillo', 'Salón Brisas', 'Soda La Negrita', 'Repuestos El Pistón', 'Zapatería El Paso', 'Librería Tinta', 'Barbería Cachos', 'Heladería Copito', 'Marisquería La Ola', 'Hotel Faro', 'Ropa Americana', 'Cerrajería Llavín', 'Pollos Pipo']; nn = 0
    if K.get('ciudad'):
        for s in range(60, TOT - 40, 78):
            for g in (1, -1): calle(s + (0 if g > 0 else 0), g, 120, 2)
        for g in (1, -1):
            for fila, sep0 in ((0, K['an'] + 2.9), (1, K['an'] + 25), (2, K['an'] + 50)):
                s = 8.
                while s < TOT - 8:
                    w, f = rng.uniform(9, 19), rng.uniform(12, 18); u = rng.random(); pi = int(rng.integers(7, 13)) if u < .06 else int(rng.integers(3, 6)) if u < .34 else int(rng.integers(1, 3))
                    if casa(s + w / 2, g, sep0, w, f, 5 if u < .8 else 0, pi if u < .8 else 0) and not fila and s - ult[g] > 34 and rng.random() < .75: cosas.append(['negocio', s + w / 2, g, FR[nn % len(FR)]]); nn += 1; ult[g] = s
                    s += w + (.9 if rng.random() < .85 else 7)
        for s in range(150, TOT - 60, 330): cosas.append(['bus', s, 1 if s % 2 else -1, ''])
    for a, z, den, nom in K['pueblos']:
        z = min(z, TOT - 12); cosas.append(['pueblo', max(40, a - 60), 1, nom]); cosas.append(['bus', a + 46, 1, '']); cosas.append(['bus', a + 80, -1, ''])
        for s in range(int(a) + 55, int(z) - 20, 92):
            for g in (1, -1):
                if rng.random() < .55: calle(s, g, rng.uniform(70, 130), 0, rng.uniform(-.2, .2))
        if K.get('iglesia') and a < K['iglesia'] < z: casa(K['iglesia'], 1, 11, 13, 26, 2)
        for g in (1, -1):
            for fila in (0, 1, 2):
                if costa is not None and g > 0 and fila: continue
                s = float(a)
                while s < z:
                    w, f = rng.uniform(7, 13), rng.uniform(7.5, 12)
                    if rng.random() < den * (1 if not fila else .6) and casa(s + w / 2, g, K['an'] + rng.uniform(3.2, 7) + fila * 21, w, f, 0) and not fila and s - ult[g] > 36 and rng.random() < .6: cosas.append(['negocio', s + w / 2, g, FR[nn % len(FR)]]); nn += 1; ult[g] = s
                    s += w + rng.uniform(1.5, 9)
    if not K.get('ciudad'): # casas sueltas y entradas de finca
        for s in range(260, TOT - 60, 130 if not K.get('lastre') else 420):
            g = 1 if rng.random() < .5 else -1
            if costa is not None and g > 0: g = -1
            if any(a - 30 < s < z + 30 for a, z, _, _ in K['pueblos']): continue
            if rng.random() < .55: calle(s + 18, g, rng.uniform(60, 120), 1, rng.uniform(-.5, .5))
            if rng.random() < .6: casa(s, g, rng.uniform(8, 20), rng.uniform(8, 12), rng.uniform(8, 11), 0)
            if rng.random() < .15: casa(s + 50, g, 16, 24, 14, 3)
    for s, l in PUE: cosas.append(['puente', s, l, ''])
    for s, l in TUN: cosas.append(['tunel', s, l, ''])
    Mg = 340; GX = math.floor((P[:, 0].min() - Mg) / 20) * 20; GZ = math.floor((P[:, 1].min() - Mg) / 20) * 20; nx = math.ceil((P[:, 0].max() + Mg - GX) / 20) + 1; nz = math.ceil((P[:, 1].max() + Mg - GZ) / 20) + 1
    def malla(x0, z0, c, a, b): X, Z = np.meshgrid(x0 + np.arange(a) * c, z0 + np.arange(b) * c); h, d, dm, i = alturas(X, Z); return h, cobertura(X, Z, h, d, dm, i)
    ax, az, anx, anz = GX - 80, GZ - 80, nx + 8, nz + 8; H1, C1 = malla(ax, az, 20, anx, anz); fx, fz = GX - 3600, GZ - 3600; f1, f2 = (nx * 20 + 7200) // 90 + 2, (nz * 20 + 7200) // 90 + 2; H2, C2 = malla(fx, fz, 90, f1, f2)
    r1 = lambda v: round(float(v), 1); r2 = lambda v: round(float(v), 2); ix = list(range(0, TOT, 6)) + ([TOT] if TOT % 6 else [TOT])
    ix = sorted(set(ix)); todo = [round(float(per[min(TOT, i * 250)]) + K['alt']) for i in range(TOT // 250 + 2)]
    tr = {'k': 0, 'n': 1, 'ini': 24, 'fin': TOT, 'off': 0, 'total': TOT, 'todo': todo, 'nom': K['nom'], **({'tun': 'TÚNEL DEL YURRO'} if K.get('tuneles') else {}), 'an': K['an'], **{q: 1 for q in ('lastre', 'baja', 'mar', 'ciudad') if K.get(q)}}
    o = {'alt': K['alt'], 'marco': [GX, GZ, nx * 5 - 4, nz * 5 - 4], 'ruta': [[r1(P[i, 0]), r1(P[i, 1])] for i in ix], 'per': [r2(per[i]) for i in ix], 'cerca': [ax, az, 20, anx, anz, b64(np.round(H1 * 10), '<i2')], 'lejos': [fx, fz, 90, f1, f2, b64(np.round(H2 * 10), '<i2')], 'cob': b64(C1, 'u1'), 'cobL': b64(C2, 'u1'),
         'calles': [[t] + [r1(v) for p in g.coords for v in p] for t, g in calles], 'casas': [[r1(c[0]), r1(c[1]), r1(c[2]), r1(c[3]), round(c[4], 3), *c[5:]] for c in casas], 'monte': [], 'rios': [], 'hileras': [], 'cosas': [[c[0], r1(c[1]), c[2], c[3]] for c in cosas if 14 < c[1] < TOT - 14], 'sitios': K['sitios'], 'tramo': tr}
    os.makedirs(f'{SAL}/{k}', exist_ok=True); t = '// Mapa inventado del modo Carrera. Lo genera tools/motos-historia.py.\nexport default ' + json.dumps(o, separators=(',', ':'), ensure_ascii=False) + ';\n'; open(f'{SAL}/{k}/1.js', 'w').write(t)
    re_ = np.abs(cu) < 1 / 300; b = np.flatnonzero(np.diff(np.r_[0, re_, 0])); print('   rectas', [(int(a), int(z - a)) for a, z in zip(b[::2], b[1::2]) if z - a > 70], 'puentes y túneles en curva:', [q for q in TUN + PUE if not re_[q[0]:q[0] + q[1]].all()])
    print(k, TOT, 'm', len(t) // 1024, 'KB marco', nx * 20, nz * 20, 'casas', len(casas), 'calles', len(calles), 'se acerca a', cerca and [round(float(cerca[0])), *cerca[1:]], 'pendiente máx %.1f %%' % (np.abs(np.diff(per)).max() * 100), 'altura', round(float(per.min())), round(float(per.max())))

for k in sys.argv[1:] or MAPAS: hace(k, MAPAS[k])
