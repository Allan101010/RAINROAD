// Mapas y circuitos. Coordenadas en metros: [x, z, altura].
// theme: decide la escenografía, superficies de escape y la luz por defecto.

export const TRACKS = [
  {
    id: 'practice', theme: 'practice', level: 1, price: 0,
    width: 0, flat: true, walls: false, points: null, offroad: 'grass', surface: 'asphalt',
    pads: [{ x: 0, z: 0, w: 260, l: 260, surface: 'asphalt', walls: true }],
    start: { x: 0, z: -90, heading: 0 },
    cones: 'practice',
    time: 'day', weather: 'clear', ground: '#3d5a2a',
    zones: [{ x: 0, z: 40, r: 10 }, { x: -60, z: -20, r: 10 }, { x: 60, z: -20, r: 10 }],
  },
  {
    id: 'koyo', theme: 'circuit', level: 1, price: 0,
    width: 16, flat: true, wallOffset: 6, offroad: 'grass',
    points: [[0, 0], [0, 110], [14, 160], [60, 186], [118, 176], [150, 136], [138, 96], [104, 76], [102, 40], [140, 18], [196, -12], [214, -70], [190, -122], [130, -146], [62, -136], [18, -96], [2, -46]],
    startIndex: 6, time: 'day', weather: 'clear', ground: '#4a6b33',
  },
  {
    id: 'port', theme: 'port', level: 2, price: 8000,
    width: 15, flat: true, wallOffset: 3, offroad: 'concrete', surface: 'concrete',
    points: [[0, 0], [0, 120], [10, 150], [40, 160], [120, 160], [150, 150], [160, 120], [160, 60], [150, 40], [120, 30], [90, 30], [70, 10], [70, -40], [80, -70], [110, -80], [160, -80], [180, -100], [180, -150], [160, -170], [40, -170], [10, -160], [0, -130]],
    pads: [{ x: 100, z: -160, w: 90, l: 46, surface: 'concrete', walls: false }],
    obstacles: [
      { x: 80, z: -146, w: 12, l: 2.6, kind: 'container' }, { x: 112, z: -146, w: 12, l: 2.6, kind: 'container' },
      { x: 96, z: -183, w: 12, l: 2.6, kind: 'container' },
    ],
    startIndex: 10, time: 'sunset', weather: 'clear', ground: '#55585c',
  },
  {
    id: 'neon', theme: 'city', level: 3, price: 12000,
    width: 14, flat: true, wallOffset: 2, offroad: 'concrete', surface: 'asphalt',
    points: [[0, 0], [0, 100], [6, 114], [20, 120], [100, 120], [114, 126], [120, 140], [120, 200], [126, 214], [140, 220], [200, 220], [214, 214], [220, 200], [220, 40], [214, 26], [200, 20], [150, 20], [136, 14], [130, 0], [130, -60], [124, -74], [110, -80], [20, -80], [6, -74], [0, -60]],
    startIndex: 8, time: 'night', weather: 'clear', ground: '#2a2c31',
  },
  {
    id: 'mountain', theme: 'mountain', level: 4, price: 16000,
    width: 10, wallOffset: 1.2, offroad: 'gravel',
    points: [[0, 0, 0], [0, 80, 4], [20, 130, 9], [70, 150, 14], [110, 130, 18], [112, 96, 21], [86, 80, 23], [70, 50, 25], [90, 16, 27], [140, 10, 30], [180, 40, 33], [220, 40, 34], [250, 0, 33], [240, -60, 30], [200, -90, 26], [150, -80, 22], [110, -100, 17], [60, -120, 12], [20, -100, 7], [0, -50, 3]],
    startIndex: 4, time: 'day', weather: 'clear', ground: '#3f5a2c',
  },
  {
    id: 'parking', theme: 'parking', level: 5, price: 18000,
    width: 0, flat: true, walls: false, points: null, offroad: 'concrete', surface: 'concrete',
    pads: [{ x: 0, z: 0, w: 150, l: 110, surface: 'concrete', walls: true }],
    obstacles: [
      { x: -40, z: -20, w: 1.2, l: 1.2 }, { x: -40, z: 20, w: 1.2, l: 1.2 }, { x: 0, z: -20, w: 1.2, l: 1.2 }, { x: 0, z: 20, w: 1.2, l: 1.2 },
      { x: 40, z: -20, w: 1.2, l: 1.2 }, { x: 40, z: 20, w: 1.2, l: 1.2 }, { x: -20, z: 0, w: 22, l: 1.2 }, { x: 20, z: 0, w: 22, l: 1.2 },
    ],
    start: { x: -60, z: -40, heading: Math.PI / 2 },
    zones: [{ x: -40, z: 0, r: 9 }, { x: 40, z: 0, r: 9 }, { x: 0, z: 40, r: 9 }, { x: 0, z: -40, r: 9 }],
    time: 'night', weather: 'clear', ground: '#3a3b3e',
  },
  {
    id: 'touge', theme: 'touge', level: 6, price: 22000,
    width: 8.5, wallOffset: 0.9, offroad: 'gravel',
    points: [[0, 0, 0], [0, 60, 5], [16, 96, 9], [50, 104, 12], [66, 84, 15], [48, 58, 18], [52, 30, 21], [84, 24, 24], [100, 50, 27], [96, 96, 30], [120, 130, 33], [160, 126, 35], [170, 90, 36], [150, 50, 36], [160, 10, 34], [190, -10, 31], [196, -60, 27], [160, -84, 23], [120, -70, 19], [96, -96, 15], [60, -110, 10], [20, -96, 6], [4, -50, 2]],
    startIndex: 4, time: 'sunset', weather: 'clear', ground: '#2f4a25',
  },
  {
    id: 'industrial', theme: 'industrial', level: 7, price: 26000,
    width: 14, flat: true, wallOffset: 2.5, offroad: 'dirt', surface: 'concrete',
    points: [[0, 0], [0, 70], [16, 100], [50, 104], [70, 80], [96, 70], [130, 90], [170, 96], [196, 70], [196, 20], [170, 0], [150, -30], [160, -70], [130, -100], [80, -96], [56, -70], [30, -70], [4, -40]],
    pads: [{ x: 8, z: 32, w: 44, l: 50, surface: 'concrete', walls: false }],
    startIndex: 6, time: 'day', weather: 'fog', ground: '#5a5040',
  },
  {
    id: 'autodromo', theme: 'speedway', level: 8, price: 30000,
    width: 14, flat: true, wallOffset: 8, offroad: 'grass',
    points: [[0, 0], [0, 240], [10, 280], [50, 300], [90, 280], [100, 240], [130, 210], [170, 220], [200, 260], [250, 270], [290, 240], [300, 180], [280, 120], [230, 100], [220, 60], [250, 20], [260, -40], [240, -90], [190, -110], [120, -100], [80, -60], [40, -80], [10, -60]],
    startIndex: 30, time: 'day', weather: 'clear', ground: '#4d7034',
  },
];

export const TRACK_BY_ID = Object.fromEntries(TRACKS.map(t => [t.id, t]));
