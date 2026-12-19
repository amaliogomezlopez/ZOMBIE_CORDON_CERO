// Definiciones de mapas jugables para Cordón Cero.
// Todos los datos aquí son JSON-seguros (sin Infinity, NaN ni funciones).

const ENCRUCIJADA_NAV_NODES = [
  { x: -7.5, z: -26.0 },  // 0 north-west ave
  { x: 0.0, z: -26.0 },   // 1 north center ave
  { x: 7.5, z: -26.0 },   // 2 north-east ave
  { x: -12.5, z: -12.0 }, // 3 b-nw SE corner
  { x: 0.0, z: -12.0 },   // 4 upper cross center
  { x: 12.5, z: -12.0 },  // 5 b-ne SW corner
  { x: -27.5, z: -7.5 },  // 6 west street north
  { x: -15.5, z: -4.5 },  // 7 west mouth
  { x: -27.5, z: 6.5 },   // 8 west street south
  { x: -12.0, z: 5.5 },   // 9 west-central cross
  { x: 0.0, z: 2.5 },     // 10 central intersection
  { x: 12.0, z: 5.5 },    // 11 east-central cross
  { x: 24.5, z: -7.5 },   // 12 east street north
  { x: 26.5, z: 6.0 },    // 13 east street south (near east civ spawn)
  { x: -14.5, z: 13.5 },  // 14 SW flank north
  { x: -14.0, z: 21.5 },  // 15 SW pocket / generator approach
  { x: 0.0, z: 12.5 },    // 16 mid defense line center
  { x: 15.5, z: 12.5 },   // 17 SE flank north
  { x: 13.0, z: 22.0 },   // 18 SE pocket / FOB approach
  { x: 0.0, z: 24.5 },    // 19 bridge funnel
];

const ENCRUCIJADA_NAV_EDGES = [
  [0, 1], [1, 2],
  [0, 3], [0, 4], [1, 4], [2, 4], [2, 5],
  [3, 4], [4, 5],
  [3, 7], [3, 9], [4, 10], [5, 11],
  [6, 7], [6, 8], [7, 8], [7, 9], [8, 9],
  [9, 10], [10, 11],
  [5, 12], [12, 13], [11, 12], [11, 13],
  [9, 14], [9, 16], [10, 16], [11, 16], [11, 17],
  [14, 15], [14, 16], [15, 19],
  [16, 17], [16, 18], [16, 19],
  [17, 18], [18, 19],
  [13, 17],
];

const ENCRUCIJADA_CORNERS = [
  { id: 'cor-mw-s', x: -12.8, z: -6.8, faceX: -0.35, faceZ: -0.94, kind: 'corner' },
  { id: 'cor-me-s', x: 14.5, z: 7.4, faceX: 0.45, faceZ: -0.89, kind: 'corner' },
  { id: 'cor-nw-in', x: -8.6, z: 11.4, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cor-ne-in', x: 8.6, z: 11.4, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cor-c-l', x: -3.4, z: 12.6, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cor-c-r', x: 3.4, z: 12.6, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cor-c-mid', x: 0.0, z: 14.6, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cor-sw-def', x: -12.4, z: 17.8, faceX: -0.25, faceZ: -0.97, kind: 'corner' },
  { id: 'cor-se-def', x: 11.6, z: 17.6, faceX: 0.25, faceZ: -0.97, kind: 'corner' },
  { id: 'cor-s-l', x: -5.8, z: 17.6, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cor-s-r', x: 5.8, z: 17.6, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cor-w-lip', x: -11.6, z: 2.8, faceX: -0.25, faceZ: -0.97, kind: 'corner' },
  { id: 'cor-e-lip', x: 11.6, z: 2.8, faceX: 0.25, faceZ: -0.97, kind: 'corner' },
  { id: 'cor-n-w', x: -7.8, z: -2.2, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cor-n-e', x: 7.8, z: -2.2, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cor-n-c', x: 0.0, z: 3.4, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cor-mid-w', x: -7.2, z: 6.2, faceX: -0.2, faceZ: -0.98, kind: 'corner' },
  { id: 'cor-mid-e', x: 7.2, z: 6.2, faceX: 0.2, faceZ: -0.98, kind: 'corner' },
  { id: 'cor-w-deep', x: -16.8, z: 1.5, faceX: -0.85, faceZ: -0.52, kind: 'corner' },
  { id: 'cor-e-deep', x: 16.8, z: 1.5, faceX: 0.85, faceZ: -0.52, kind: 'corner' },
];

const ENCRUCIJADA_FLANKS = [
  { id: 'flk-w-1', x: -13.6, z: -1.4, faceX: -0.45, faceZ: -0.89, kind: 'flank' },
  { id: 'flk-e-1', x: 13.6, z: -1.4, faceX: 0.45, faceZ: -0.89, kind: 'flank' },
  { id: 'flk-w-2', x: -18.0, z: 4.5, faceX: -0.92, faceZ: -0.39, kind: 'flank' },
  { id: 'flk-e-2', x: 18.2, z: 4.5, faceX: 0.92, faceZ: -0.39, kind: 'flank' },
  { id: 'flk-w-3', x: -9.4, z: -2.4, faceX: 0.0, faceZ: -1.0, kind: 'flank' },
  { id: 'flk-e-3', x: 9.4, z: -2.4, faceX: 0.0, faceZ: -1.0, kind: 'flank' },
  { id: 'flk-n-w', x: -10.8, z: -8.6, faceX: 0.15, faceZ: -0.99, kind: 'flank' },
  { id: 'flk-n-e', x: 10.8, z: -8.6, faceX: -0.15, faceZ: -0.99, kind: 'flank' },
  { id: 'flk-w-mid', x: -20.8, z: 5.2, faceX: -0.9, faceZ: -0.44, kind: 'flank' },
  { id: 'flk-e-mid', x: 20.8, z: 5.2, faceX: 0.9, faceZ: -0.44, kind: 'flank' },
  { id: 'flk-c-w', x: -4.8, z: 5.4, faceX: 0.0, faceZ: -1.0, kind: 'flank' },
  { id: 'flk-c-e', x: 4.8, z: 5.4, faceX: 0.0, faceZ: -1.0, kind: 'flank' },
  { id: 'flk-sw-adv', x: -14.2, z: 9.8, faceX: -0.45, faceZ: -0.89, kind: 'flank' },
  { id: 'flk-se-adv', x: 14.2, z: 9.8, faceX: 0.45, faceZ: -0.89, kind: 'flank' },
];

const CORREDOR_NAV_NODES = [
  { x: -10.5, z: -32.0 }, // 0
  { x: 0.0, z: -32.0 },   // 1
  { x: 10.5, z: -32.0 },  // 2
  { x: -10.5, z: -21.0 }, // 3
  { x: 0.0, z: -21.0 },   // 4
  { x: 10.5, z: -21.0 },  // 5
  { x: -9.5, z: -12.0 },  // 6
  { x: 0.0, z: -12.0 },   // 7
  { x: 9.5, z: -12.0 },   // 8
  { x: -10.0, z: -2.0 },  // 9
  { x: 0.0, z: -2.0 },    // 10
  { x: 10.0, z: -2.0 },   // 11
  { x: -10.0, z: 8.5 },   // 12
  { x: 0.0, z: 8.5 },     // 13
  { x: 10.0, z: 8.5 },    // 14
  { x: -9.5, z: 18.0 },   // 15
  { x: 0.0, z: 18.0 },    // 16
  { x: 9.5, z: 18.0 },    // 17
  { x: -6.5, z: 28.0 },   // 18
  { x: 0.0, z: 28.0 },    // 19
  { x: 6.5, z: 28.0 },    // 20
];

const CORREDOR_NAV_EDGES = [
  [0, 1], [1, 2],
  [3, 4], [4, 5],
  [6, 7], [7, 8],
  [9, 10], [10, 11],
  [12, 13], [13, 14],
  [15, 16], [16, 17],
  [18, 19], [19, 20],
  [0, 3], [1, 4], [2, 5], [0, 4], [2, 4],
  [3, 6], [4, 7], [5, 8], [3, 7], [5, 7],
  [6, 9], [7, 10], [8, 11], [6, 10], [8, 10],
  [9, 12], [10, 13], [11, 14], [9, 13], [11, 13],
  [12, 15], [13, 16], [14, 17], [12, 16], [14, 16],
  [15, 18], [16, 19], [17, 20], [15, 19], [17, 19],
];

const CORREDOR_CORNERS = [
  { id: 'cc-a-l', x: -7.2, z: -14.2, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cc-a-c1', x: -2.0, z: -14.2, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cc-a-c2', x: 2.2, z: -14.2, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cc-a-r', x: 6.2, z: -13.2, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cc-m1-l', x: -9.0, z: -4.2, faceX: -0.2, faceZ: -0.98, kind: 'corner' },
  { id: 'cc-m1-c', x: -0.5, z: -3.2, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cc-m1-r', x: 7.4, z: -4.4, faceX: 0.2, faceZ: -0.98, kind: 'corner' },
  { id: 'cc-b-l', x: -6.8, z: 8.2, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cc-b-c1', x: -1.6, z: 7.8, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cc-b-c2', x: 2.4, z: 8.2, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cc-b-r', x: 7.6, z: 7.8, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cc-m2-l', x: -8.6, z: 16.4, faceX: -0.15, faceZ: -0.99, kind: 'corner' },
  { id: 'cc-m2-c', x: 0.0, z: 16.8, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cc-m2-r', x: 8.4, z: 14.0, faceX: 0.15, faceZ: -0.99, kind: 'corner' },
  { id: 'cc-c-l', x: -9.2, z: 25.6, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cc-c-c', x: 0.0, z: 25.8, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cc-c-r', x: 7.4, z: 25.8, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
];

const CORREDOR_FLANKS = [
  { id: 'cf-a-w', x: -11.6, z: -18.5, faceX: 0.1, faceZ: -0.99, kind: 'flank' },
  { id: 'cf-a-e', x: 11.4, z: -19.2, faceX: -0.1, faceZ: -0.99, kind: 'flank' },
  { id: 'cf-mid-w1', x: -11.2, z: -8.2, faceX: 0.15, faceZ: -0.99, kind: 'flank' },
  { id: 'cf-mid-e1', x: 11.2, z: -8.2, faceX: -0.15, faceZ: -0.99, kind: 'flank' },
  { id: 'cf-mid-w2', x: -10.8, z: 1.5, faceX: 0.1, faceZ: -0.99, kind: 'flank' },
  { id: 'cf-mid-e2', x: 11.4, z: 2.2, faceX: -0.1, faceZ: -0.99, kind: 'flank' },
  { id: 'cf-b-w', x: -11.2, z: 11.5, faceX: 0.1, faceZ: -0.99, kind: 'flank' },
  { id: 'cf-b-e', x: 11.2, z: 13.8, faceX: -0.1, faceZ: -0.99, kind: 'flank' },
  { id: 'cf-c-w', x: -11.2, z: 21.8, faceX: 0.15, faceZ: -0.99, kind: 'flank' },
  { id: 'cf-c-e', x: 11.2, z: 21.8, faceX: -0.15, faceZ: -0.99, kind: 'flank' },
];

export const MAPS = {
  encrucijada: {
    id: 'encrucijada',
    name: 'Sector 04 · Encrucijada',
    shortName: 'Sector 04',
    subtitle: 'Cruce urbano de cuatro frentes',
    worldWidth: 84,
    worldDepth: 84,
    halfX: 42,
    halfZ: 42,
    canalZ: 27.0,
    bridgeHalfW: 10.2,
    bounds: {
      minX: -36.5,
      maxX: 36.5,
      minZ: -35.5,
      maxZ: 37.5,
      canalZ: 27.0,
      bridgeHalfW: 10.2,
    },
    zombieSpawnMult: 1.0,
    camDefault: { x: 0, y: 0, z: 4.5, dist: 64, yaw: Math.PI * 0.14 },
    fobDepot: { x: 14.5, z: 18.5, r: 4.5 },
    medZone: { x: 12.2, z: 17.5 },
    generator: { x: -16.5, z: 16.5, r: 2.2 },
    helipad: { x: 0, z: 29.5, r: 6.5 },
    truckSpawn: { x: 7.4, z: 45 },
    truckStop: { x: 7.4, z: 19.5 },
    truckExit: { x: 7.4, z: 45 },
    tankSpawn: { x: 7.4, z: 42 },
    tankGoal: { x: -1, z: 6 },
    bridgeZone: { minX: -9.5, maxX: 9.5, minZ: 31, maxZ: 42 },
    defenseLines: [],
    sniperPosts: [
      { id: 'post-nw', x: -13.8, z: -14.8, y: 4.5, w: 3.4, d: 3.4, label: 'AZOTEA NOROESTE', hp: 340, maxHp: 340, collapsed: false },
      { id: 'post-se', x: 13.8, z: 12.8, y: 4.5, w: 3.4, d: 3.4, label: 'BALCÓN SURESTE', hp: 340, maxHp: 340, collapsed: false },
    ],
    buildings: [
      { id: 'b-nw', cx: -26.5, cz: -23.5, w: 21, d: 19, h: 15.5, style: 'brick', sign: 'FARMACIA 24H', signColor: '#3de0a0' },
      { id: 'b-ne', cx: 26.5, cz: -23.5, w: 21, d: 19, h: 20.0, style: 'office', sign: 'HOTEL PLAZA', signColor: '#ffae42' },
      { id: 'b-sw', cx: -29.0, cz: 19.0, w: 16, d: 15, h: 12.5, style: 'concrete', sign: 'TALLER SUR', signColor: '#ff6454' },
      { id: 'b-se', cx: 29.5, cz: 19.5, w: 15, d: 14, h: 14.0, style: 'brick', sign: 'BANCO CENTRAL', signColor: '#69c9ff' },
      { id: 'b-bg-nw', cx: -29.0, cz: -43.0, w: 22, d: 12, h: 26.0, style: 'office', sign: '', signColor: '#fff' },
      { id: 'b-bg-ne', cx: 28.0, cz: -43.0, w: 24, d: 12, h: 22.0, style: 'concrete', sign: '', signColor: '#fff' },
      { id: 'b-bg-w', cx: -45.5, cz: -1.0, w: 11, d: 24, h: 17.0, style: 'brick', sign: '', signColor: '#fff' },
      { id: 'b-bg-e', cx: 45.5, cz: -2.0, w: 11, d: 22, h: 18.5, style: 'office', sign: '', signColor: '#fff' },
    ],
    vehicles: [
      { id: 'cop-1', type: 'police', x: -4.2, z: -10.8, rot: 0.42, w: 2.2, d: 4.5, burning: false, hp: 260 },
      { id: 'cop-2', type: 'police', x: 14.2, z: 2.6, rot: 1.38, w: 2.2, d: 4.5, burning: false, hp: 260 },
      { id: 'taxi-1', type: 'taxi', x: 5.2, z: -17.5, rot: -0.35, w: 2.1, d: 4.3, burning: false, hp: 230 },
      { id: 'suv-burn', type: 'suv', x: -20.5, z: -2.2, rot: 0.25, w: 2.3, d: 4.6, burning: true, hp: 240 },
      { id: 'van-1', type: 'van', x: 23.0, z: -2.6, rot: 1.62, w: 2.5, d: 5.4, burning: false, hp: 300 },
      { id: 'sedan-1', type: 'sedan', x: -2.2, z: 16.5, rot: -0.18, w: 2.0, d: 4.2, burning: false, hp: 210 },
      { id: 'cop-3', type: 'police', x: -13.5, z: 26.2, rot: 1.52, w: 2.2, d: 4.5, burning: false, hp: 260 },
      { id: 'amb-1', type: 'ambulance', x: 17.6, z: 22.8, rot: -0.45, w: 2.5, d: 5.4, burning: false, hp: 320 },
      { id: 'fire-1', type: 'firetruck', x: -8.6, z: -27.8, rot: 0.36, w: 2.7, d: 6.4, burning: false, hp: 380 },
    ],
    barrels: [
      { id: 'bar-1', x: -2.2, z: -22.5, hp: 28, alive: true },
      { id: 'bar-2', x: 18.5, z: -4.0, hp: 28, alive: true },
      { id: 'bar-3', x: -16.8, z: 2.6, hp: 28, alive: true },
      { id: 'bar-4', x: 4.0, z: -27.5, hp: 28, alive: true },
      { id: 'bar-5', x: -19.5, z: -9.5, hp: 28, alive: true },
    ],
    grates: [
      { id: 'm-oeste', label: 'METRO OESTE', x: -15.5, z: -10.5, seal: 100, open: false, spawnTimer: 0 },
      { id: 'm-este', label: 'METRO ESTE', x: 17.5, z: 10.5, seal: 100, open: false, spawnTimer: 0 },
    ],
    streetLamps: [
      { x: -11.2, z: -9.5 },
      { x: 11.2, z: -9.5 },
      { x: -11.2, z: 9.5 },
      { x: 11.2, z: 9.5 },
      { x: -11.2, z: 23.0 },
      { x: 11.2, z: 23.0 },
      { x: -11.2, z: -25.0 },
      { x: 11.2, z: -25.0 },
    ],
    trafficLights: [
      { x: -10.4, z: -8.6, rot: 0, phase: 0 },
      { x: 10.4, z: -8.6, rot: Math.PI * 0.5, phase: 1 },
      { x: -10.4, z: 8.6, rot: -Math.PI * 0.5, phase: 1 },
      { x: 10.4, z: 8.6, rot: Math.PI, phase: 0 },
    ],
    civSpots: [
      { x: -7.8, z: -13.8 },
      { x: 24.5, z: 5.4 },
      { x: -24.5, z: 4.2 },
      { x: 5.2, z: -19.5 },
      { x: -11.8, z: 20.2 },
      { x: 18.5, z: -9.5 },
      { x: -10.5, z: -20.5 },
      { x: 13.5, z: -1.5 },
    ],
    spawnZones: [
      { id: 'north', weight: 0.6, minX: -9.2, maxX: 9.2, minZ: -36.5, maxZ: -26.0 },
      { id: 'west', weight: 0.2, minX: -36.5, maxX: -28.0, minZ: -6.0, maxZ: 6.0 },
      { id: 'east', weight: 0.2, minX: 28.0, maxX: 36.5, minZ: -6.0, maxZ: 6.0 },
    ],
    initialBarricades: [
      { x1: -7.8, z1: 9.8, x2: -3.8, z2: 9.8, built: 1.0, kind: 'sandbag' },
      { x1: 2.2, z1: 9.8, x2: 7.6, z2: 9.8, built: 1.0, kind: 'sandbag' },
      { x1: -16.2, z1: 7.4, x2: -12.0, z2: 7.4, built: 0.85, kind: 'sandbag' },
    ],
    initialTurrets: [
      { x: -1.6, z: 8.6, angle: -Math.PI / 2, ammo: 500, hp: 160 },
    ],
    initialFires: [
      { x: -20.5, z: -2.2, intensity: 1.0, permanent: true, radius: 3.0 },
    ],
    squadRoster: [
      { id: 's1', role: 'SGT', name: 'Navarro "Muro"', hp: 135, maxHp: 135, ammo: 160, maxAmmo: 160, fireRate: 3.2, damage: 25, range: 20.5, speed: 4.3, spread: 0.052, noise: 0.64, x: -0.5, y: 0, z: 11.8 },
      { id: 's2', role: 'FUS', name: 'Cabo Ruiz', hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: 4.4, spread: 0.062, noise: 0.56, x: -6.2, y: 0, z: 11.6 },
      { id: 's3', role: 'FUS', name: 'Sold. Vega', hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: 4.4, spread: 0.062, noise: 0.56, x: 5.0, y: 0, z: 11.6 },
      { id: 's4', role: 'FUS', name: 'Sold. Prieto', hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: 4.4, spread: 0.062, noise: 0.56, x: -8.2, y: 0, z: 14.2 },
      { id: 's5', role: 'FUS', name: 'Sold. Morales', hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: 4.4, spread: 0.062, noise: 0.56, x: 8.6, y: 0, z: 12.2 },
      { id: 's6', role: 'MG', name: 'Korman "Trillo"', hp: 125, maxHp: 125, ammo: 280, maxAmmo: 280, fireRate: 7.6, damage: 18, range: 21.5, speed: 3.6, spread: 0.105, noise: 1.0, x: 2.6, y: 0, z: 11.2 },
      { id: 's7', role: 'MG', name: 'Reyes "Yunque"', hp: 125, maxHp: 125, ammo: 280, maxAmmo: 280, fireRate: 7.4, damage: 18, range: 21.5, speed: 3.6, spread: 0.108, noise: 1.0, x: -4.4, y: 0, z: 13.0 },
      { id: 's8', role: 'ING', name: 'Torres "Chispa"', hp: 112, maxHp: 112, ammo: 100, maxAmmo: 100, fireRate: 2.3, damage: 18, range: 16.5, speed: 4.5, spread: 0.078, noise: 0.5, x: -11.4, y: 0, z: 14.0 },
      { id: 's9', role: 'MED', name: 'Alba "Pulso"', hp: 105, maxHp: 105, ammo: 100, maxAmmo: 100, fireRate: 2.3, damage: 17, range: 16.5, speed: 4.8, spread: 0.074, noise: 0.44, x: 8.8, y: 0, z: 14.8 },
      { id: 's10', role: 'TAC', name: 'Salas "Faro"', hp: 108, maxHp: 108, ammo: 115, maxAmmo: 115, fireRate: 1.8, damage: 48, range: 27, speed: 4.5, spread: 0.024, noise: 0.78, x: 6.4, y: 0, z: 15.0 },
      { id: 's11', role: 'SNP', name: 'Valdés "Águila"', hp: 95, maxHp: 95, ammo: 60, maxAmmo: 60, fireRate: 0.95, damage: 125, range: 38, speed: 4.0, spread: 0.008, noise: 0.92, x: -13.8, y: 4.5, z: -14.8, isElevated: true, postId: 'post-nw', stance: 'hold' },
      { id: 's12', role: 'SNP', name: 'Duarte "Sombra"', hp: 95, maxHp: 95, ammo: 60, maxAmmo: 60, fireRate: 0.95, damage: 125, range: 38, speed: 4.0, spread: 0.008, noise: 0.92, x: 13.8, y: 4.5, z: 12.8, isElevated: true, postId: 'post-se', stance: 'hold' },
    ],
    navNodes: ENCRUCIJADA_NAV_NODES,
    navEdges: ENCRUCIJADA_NAV_EDGES,
    staticCorners: ENCRUCIJADA_CORNERS,
    staticFlanks: ENCRUCIJADA_FLANKS,
    radioIntro: [
      'Sector 04 en posición. Diez en la calle y dos francotiradores en altura.',
      'ESPACIO pausa · TAB táctica · V primera persona · N muro · M minas · O dron · P hospital.',
    ],
  },

  corredor: {
    id: 'corredor',
    name: 'Sector 07 · Avenida Larga',
    shortName: 'Sector 07',
    subtitle: 'Retirada escalonada en tres líneas',
    worldWidth: 68,
    worldDepth: 112,
    halfX: 34,
    halfZ: 56,
    canalZ: 32.0,
    bridgeHalfW: 10.5,
    bounds: {
      minX: -14.5,
      maxX: 14.5,
      minZ: -51.0,
      maxZ: 42.0,
      canalZ: 32.0,
      bridgeHalfW: 10.5,
    },
    zombieSpawnMult: 1.35,
    camDefault: { x: 0, y: 0, z: -4, dist: 72, yaw: 0.08 },
    fobDepot: { x: 8.8, z: 26.5, r: 4.0 },
    medZone: { x: 5.5, z: 25.5 },
    generator: { x: -11.2, z: 16.5, r: 2.2 },
    helipad: { x: 0, z: 34.5, r: 5.8 },
    truckSpawn: { x: 6.5, z: 50 },
    truckStop: { x: 6.5, z: 27.5 },
    truckExit: { x: 6.5, z: 50 },
    tankSpawn: { x: -5.5, z: 46 },
    tankGoal: { x: 0, z: -6 },
    bridgeZone: { minX: -10.5, maxX: 10.5, minZ: 34, maxZ: 44 },
    defenseLines: [
      { id: 'zone-a', index: 0, z: -16, retreatZ: 4, label: 'ZONA A · VANGUARDIA', shortLabel: 'LÍNEA A' },
      { id: 'zone-b', index: 1, z: 6, retreatZ: 22, label: 'ZONA B · CONTENCIÓN', shortLabel: 'LÍNEA B' },
      { id: 'zone-c', index: 2, z: 24, retreatZ: null, label: 'ZONA C · BASTIÓN SUR', shortLabel: 'LÍNEA C' },
    ],
    sniperPosts: [
      { id: 'post-nw', x: -10.8, z: -14.5, y: 4.5, w: 3.4, d: 3.4, label: 'TORRE VANGUARDIA', hp: 380, maxHp: 380, collapsed: false },
      { id: 'post-se', x: 10.8, z: 8.2, y: 4.5, w: 3.4, d: 3.4, label: 'TORRE CONTENCIÓN', hp: 380, maxHp: 380, collapsed: false },
    ],
    buildings: [
      // Cañón oeste (borde interior en x = -14.5)
      { id: 'c-w-1', cx: -22.5, cz: -40.0, w: 16, d: 28, h: 22.0, style: 'office', sign: 'TORRE NORTE', signColor: '#ffae42' },
      { id: 'c-w-2', cx: -22.5, cz: -12.0, w: 16, d: 26, h: 17.5, style: 'brick', sign: 'FARMACIA AV.7', signColor: '#3de0a0' },
      { id: 'c-w-3', cx: -22.5, cz: 16.0, w: 16, d: 28, h: 15.0, style: 'concrete', sign: 'DEPÓSITO SUR', signColor: '#ff6454' },
      // Cañón este (borde interior en x = +14.5)
      { id: 'c-e-1', cx: 22.5, cz: -40.0, w: 16, d: 28, h: 24.5, style: 'concrete', sign: 'RESIDENCIAL A', signColor: '#69c9ff' },
      { id: 'c-e-2', cx: 22.5, cz: -12.0, w: 16, d: 26, h: 19.0, style: 'office', sign: 'CLÍNICA CENTRAL', signColor: '#3de0a0' },
      { id: 'c-e-3', cx: 22.5, cz: 16.0, w: 16, d: 28, h: 16.5, style: 'brick', sign: 'BANCO AVENIDA', signColor: '#ffae42' },
      // Torres de fondo tras z = -62
      { id: 'c-bg-nw', cx: -24.0, cz: -65.0, w: 20, d: 12, h: 32.0, style: 'office', sign: '', signColor: '#fff' },
      { id: 'c-bg-c', cx: 0.0, cz: -68.0, w: 26, d: 10, h: 38.0, style: 'concrete', sign: '', signColor: '#fff' },
      { id: 'c-bg-ne', cx: 24.0, cz: -65.0, w: 20, d: 12, h: 30.0, style: 'brick', sign: '', signColor: '#fff' },
    ],
    vehicles: [
      { id: 'c-fire-1', type: 'firetruck', x: 4.5, z: -31.0, rot: 0.48, w: 2.7, d: 6.4, burning: false, hp: 380 },
      { id: 'c-suv-burn', type: 'suv', x: -6.8, z: -24.5, rot: -0.32, w: 2.3, d: 4.6, burning: true, hp: 240 },
      { id: 'c-cop-1', type: 'police', x: 7.4, z: -16.8, rot: 1.42, w: 2.2, d: 4.5, burning: false, hp: 260 },
      { id: 'c-taxi-1', type: 'taxi', x: -8.2, z: -10.8, rot: 0.25, w: 2.1, d: 4.3, burning: false, hp: 230 },
      { id: 'c-van-1', type: 'van', x: 7.8, z: -1.8, rot: -1.38, w: 2.5, d: 5.4, burning: false, hp: 300 },
      { id: 'c-amb-1', type: 'ambulance', x: -6.8, z: 5.2, rot: 0.35, w: 2.5, d: 5.4, burning: false, hp: 320 },
      { id: 'c-cop-2', type: 'police', x: 7.2, z: 16.5, rot: 1.48, w: 2.2, d: 4.5, burning: false, hp: 260 },
      { id: 'c-sedan-1', type: 'sedan', x: -5.2, z: 23.2, rot: -0.22, w: 2.0, d: 4.2, burning: false, hp: 210 },
    ],
    barrels: [
      { id: 'c-bar-1', x: -1.5, z: -34.0, hp: 28, alive: true },
      { id: 'c-bar-2', x: 7.5, z: -26.5, hp: 28, alive: true },
      { id: 'c-bar-3', x: -3.2, z: -20.5, hp: 28, alive: true },
      { id: 'c-bar-4', x: 1.8, z: -12.0, hp: 28, alive: true },
      { id: 'c-bar-5', x: -1.8, z: 1.2, hp: 28, alive: true },
      { id: 'c-bar-6', x: 4.5, z: 11.8, hp: 28, alive: true },
    ],
    grates: [
      { id: 'm-oeste', label: 'METRO VANGUARDIA', x: -10.2, z: -5.5, seal: 100, open: false, spawnTimer: 0 },
      { id: 'm-este', label: 'METRO CONTENCIÓN', x: 10.2, z: 11.5, seal: 100, open: false, spawnTimer: 0 },
    ],
    streetLamps: [
      { x: -12.8, z: -40.0 },
      { x: 12.8, z: -40.0 },
      { x: -12.8, z: -29.0 },
      { x: 12.8, z: -29.0 },
      { x: -12.8, z: -18.0 },
      { x: 12.8, z: -18.0 },
      { x: -12.8, z: -7.0 },
      { x: 12.8, z: -7.0 },
      { x: -12.8, z: 4.0 },
      { x: 12.8, z: 4.0 },
      { x: -12.8, z: 15.0 },
      { x: 12.8, z: 15.0 },
      { x: -12.8, z: 26.0 },
      { x: 12.8, z: 26.0 },
    ],
    trafficLights: [
      { x: -12.6, z: -16.2, rot: 0, phase: 0 },
      { x: 12.6, z: -16.2, rot: Math.PI * 0.5, phase: 1 },
      { x: -12.6, z: 6.2, rot: -Math.PI * 0.5, phase: 1 },
      { x: 12.6, z: 6.2, rot: Math.PI, phase: 0 },
    ],
    civSpots: [
      { x: -9.5, z: -38.0 },
      { x: 8.8, z: -33.5 },
      { x: -10.8, z: -27.5 },
      { x: 10.5, z: -21.5 },
      { x: -3.5, z: -18.5 },
      { x: 9.2, z: -9.0 },
      { x: -9.5, z: 0.5 },
      { x: 1.5, z: 10.2 },
    ],
    spawnZones: [
      { id: 'north', weight: 1.0, minX: -12.5, maxX: 12.5, minZ: -50.0, maxZ: -44.0 },
    ],
    initialBarricades: [
      // Línea A · Vanguardia (z = -16)
      { x1: -8.8, z1: -16.0, x2: -4.2, z2: -16.0, built: 1.0, kind: 'concrete' },
      { x1: 0.8, z1: -16.0, x2: 5.0, z2: -16.0, built: 1.0, kind: 'sandbag' },
      // Línea B · Contención (z = 6)
      { x1: -3.4, z1: 6.0, x2: 1.0, z2: 6.0, built: 1.0, kind: 'concrete' },
      { x1: 5.2, z1: 6.0, x2: 9.4, z2: 6.0, built: 1.0, kind: 'sandbag' },
      // Línea C · Bastión Sur (z = 24)
      { x1: -11.4, z1: 24.0, x2: -7.2, z2: 24.0, built: 1.0, kind: 'sandbag' },
      { x1: -2.4, z1: 24.0, x2: 2.2, z2: 24.0, built: 1.0, kind: 'concrete' },
      { x1: 5.4, z1: 24.0, x2: 9.8, z2: 24.0, built: 0.9, kind: 'sandbag' },
    ],
    initialTurrets: [
      { x: -3.5, z: -13.5, angle: -Math.PI / 2, ammo: 500, hp: 160 },
      { x: 3.5, z: 7.5, angle: -Math.PI / 2, ammo: 500, hp: 160 },
    ],
    initialFires: [
      { x: -6.8, z: -24.5, intensity: 1.0, permanent: true, radius: 3.0 },
    ],
    squadRoster: [
      { id: 's1', role: 'SGT', name: 'Navarro "Muro"', hp: 135, maxHp: 135, ammo: 160, maxAmmo: 160, fireRate: 3.2, damage: 25, range: 20.5, speed: 4.3, spread: 0.052, noise: 0.64, x: -0.8, y: 0, z: -14.0 },
      { id: 's2', role: 'FUS', name: 'Cabo Ruiz', hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: 4.4, spread: 0.062, noise: 0.56, x: -6.5, y: 0, z: -14.2 },
      { id: 's3', role: 'FUS', name: 'Sold. Vega', hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: 4.4, spread: 0.062, noise: 0.56, x: 2.8, y: 0, z: -14.2 },
      { id: 's4', role: 'HVY', name: 'Art. Bravo', hp: 138, maxHp: 138, ammo: 96, maxAmmo: 96, fireRate: 1.65, damage: 46, range: 15.5, speed: 3.9, spread: 0.13, noise: 0.88, splash: 2.2, x: -2.5, y: 0, z: -12.0 },
      { id: 's5', role: 'FUS', name: 'Sold. Morales', hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: 4.4, spread: 0.062, noise: 0.56, x: 5.8, y: 0, z: -11.5 },
      { id: 's6', role: 'MG', name: 'Korman "Trillo"', hp: 125, maxHp: 125, ammo: 280, maxAmmo: 280, fireRate: 7.6, damage: 18, range: 21.5, speed: 3.6, spread: 0.105, noise: 1.0, x: 1.2, y: 0, z: -13.6 },
      { id: 's7', role: 'MG', name: 'Reyes "Yunque"', hp: 125, maxHp: 125, ammo: 280, maxAmmo: 280, fireRate: 7.4, damage: 18, range: 21.5, speed: 3.6, spread: 0.108, noise: 1.0, x: -1.2, y: 0, z: 7.8 },
      { id: 's8', role: 'ING', name: 'Torres "Chispa"', hp: 112, maxHp: 112, ammo: 100, maxAmmo: 100, fireRate: 2.3, damage: 18, range: 16.5, speed: 4.5, spread: 0.078, noise: 0.5, x: -7.2, y: 0, z: -6.5 },
      { id: 's9', role: 'MED', name: 'Alba "Pulso"', hp: 105, maxHp: 105, ammo: 100, maxAmmo: 100, fireRate: 2.3, damage: 17, range: 16.5, speed: 4.8, spread: 0.074, noise: 0.44, x: 6.8, y: 0, z: 8.2 },
      { id: 's10', role: 'TAC', name: 'Salas "Faro"', hp: 108, maxHp: 108, ammo: 115, maxAmmo: 115, fireRate: 1.8, damage: 48, range: 27, speed: 4.5, spread: 0.024, noise: 0.78, x: 0.8, y: 0, z: 9.4 },
      { id: 's11', role: 'SNP', name: 'Valdés "Águila"', hp: 95, maxHp: 95, ammo: 60, maxAmmo: 60, fireRate: 0.95, damage: 125, range: 38, speed: 4.0, spread: 0.008, noise: 0.92, x: -10.8, y: 4.5, z: -14.5, isElevated: true, postId: 'post-nw', stance: 'hold' },
      { id: 's12', role: 'SNP', name: 'Duarte "Sombra"', hp: 95, maxHp: 95, ammo: 60, maxAmmo: 60, fireRate: 0.95, damage: 125, range: 38, speed: 4.0, spread: 0.008, noise: 0.92, x: 10.8, y: 4.5, z: 8.2, isElevated: true, postId: 'post-se', stance: 'hold' },
    ],
    navNodes: CORREDOR_NAV_NODES,
    navEdges: CORREDOR_NAV_EDGES,
    staticCorners: CORREDOR_CORNERS,
    staticFlanks: CORREDOR_FLANKS,
    radioIntro: [
      'Sector 07 en línea. Tres barreras de contención: A, B y Bastión Sur.',
      'Cuando ceda una línea, replegad al pelotón hacia el puente sur.',
    ],
  },
};

export function getMapDef(mapId) {
  return (mapId && Object.prototype.hasOwnProperty.call(MAPS, mapId))
    ? MAPS[mapId]
    : MAPS.encrucijada;
}
