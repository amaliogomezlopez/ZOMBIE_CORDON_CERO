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

const CORREDOR_BUILDINGS = [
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
];

const CORREDOR_STREET_LAMPS = [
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
];

const CORREDOR_TRAFFIC_LIGHTS = [
  { x: -12.6, z: -16.2, rot: 0, phase: 0 },
  { x: 12.6, z: -16.2, rot: Math.PI * 0.5, phase: 1 },
  { x: -12.6, z: 6.2, rot: -Math.PI * 0.5, phase: 1 },
  { x: 12.6, z: 6.2, rot: Math.PI, phase: 0 },
];

const EXTRA_VEHICLE_POOL = [
  { type: 'firetruck', w: 2.7, d: 6.4, hp: 380 },
  { type: 'ambulance', w: 2.5, d: 5.4, hp: 320 },
  { type: 'van', w: 2.5, d: 5.4, hp: 300 },
  { type: 'police', w: 2.2, d: 4.5, hp: 260 },
  { type: 'suv', w: 2.3, d: 4.6, hp: 240 },
  { type: 'taxi', w: 2.1, d: 4.3, hp: 230 },
  { type: 'sedan', w: 2.0, d: 4.2, hp: 210 },
];

function round2(v) {
  return Math.round(v * 100) / 100;
}

function clampNum(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getObbExtents(w, d, rot) {
  const c = Math.abs(Math.cos(rot || 0));
  const s = Math.abs(Math.sin(rot || 0));
  return {
    hw: 0.5 * (w * c + d * s),
    hd: 0.5 * (w * s + d * c),
  };
}

function obbCorners(box, pad = 0) {
  const hw = box.w * 0.5 + pad;
  const hd = box.d * 0.5 + pad;
  const c = Math.cos(box.rot || 0);
  const s = Math.sin(box.rot || 0);
  return [
    { x: box.x + (-hw * c - hd * s), z: box.z + (-hw * s + hd * c) },
    { x: box.x + (hw * c - hd * s), z: box.z + (hw * s + hd * c) },
    { x: box.x + (hw * c + hd * s), z: box.z + (hw * s - hd * c) },
    { x: box.x + (-hw * c + hd * s), z: box.z + (-hw * s - hd * c) },
  ];
}

function obbOverlap(a, b, pad = 0) {
  const ca = obbCorners(a, pad * 0.5);
  const cb = obbCorners(b, pad * 0.5);
  const axes = [
    { x: Math.cos(a.rot || 0), z: Math.sin(a.rot || 0) },
    { x: -Math.sin(a.rot || 0), z: Math.cos(a.rot || 0) },
    { x: Math.cos(b.rot || 0), z: Math.sin(b.rot || 0) },
    { x: -Math.sin(b.rot || 0), z: Math.cos(b.rot || 0) },
  ];
  for (let i = 0; i < axes.length; i++) {
    const ax = axes[i];
    let minA = Infinity;
    let maxA = -Infinity;
    let minB = Infinity;
    let maxB = -Infinity;
    for (let j = 0; j < 4; j++) {
      const pa = ca[j].x * ax.x + ca[j].z * ax.z;
      if (pa < minA) minA = pa;
      if (pa > maxA) maxA = pa;
      const pb = cb[j].x * ax.x + cb[j].z * ax.z;
      if (pb < minB) minB = pb;
      if (pb > maxB) maxB = pb;
    }
    if (maxA < minB || maxB < minA) return false;
  }
  return true;
}

function pointNearObb(x, z, box, pad = 0.8) {
  const c = Math.cos(box.rot || 0);
  const s = Math.sin(box.rot || 0);
  const dx = x - box.x;
  const dz = z - box.z;
  const lx = dx * c + dz * s;
  const lz = -dx * s + dz * c;
  return Math.abs(lx) < box.w * 0.5 + pad && Math.abs(lz) < box.d * 0.5 + pad;
}

function dist2Pts(ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  return dx * dx + dz * dz;
}

function barToObb(b) {
  const cx = (b.x1 + b.x2) * 0.5;
  const cz = (b.z1 + b.z2) * 0.5;
  const len = Math.hypot(b.x2 - b.x1, b.z2 - b.z1);
  const rot = Math.atan2(b.z2 - b.z1, b.x2 - b.x1);
  return { x: cx, z: cz, w: len, d: b.kind === 'bunker' ? 1.25 : 1.05, rot };
}

export function generateCorridorLayout(seed = 40719) {
  const numSeed = Number(seed);
  const cleanSeed = Number.isFinite(numSeed)
    ? (numSeed >= 10000 && numSeed <= 99999
      ? Math.floor(numSeed)
      : (Math.floor(Math.abs(numSeed)) % 90000) + 10000)
    : 40719;
  const rng = mulberry32(cleanSeed);
  const rRange = (lo, hi) => lo + rng() * (hi - lo);
  const rInt = (lo, hi) => Math.floor(rRange(lo, hi + 0.9999));
  const rPick = (arr) => arr[Math.floor(rng() * arr.length)];

  const fobDepot = { x: 8.8, z: 26.5, r: 4.0 };
  const generator = { x: -11.2, z: 16.5, r: 2.2 };
  const roadMinX = -13.5;
  const roadMaxX = 13.5;
  const roadMinZ = -46.0;
  const roadMaxZ = 30.0;
  const wallHalfX = 14.5;
  const defenseZs = [-16.0, 6.0, 24.0];

  const isInsideAnyBuilding = (x, z, pad = 0.5) => {
    for (let i = 0; i < CORREDOR_BUILDINGS.length; i++) {
      const b = CORREDOR_BUILDINGS[i];
      if (Math.abs(x - b.cx) < b.w * 0.5 + pad && Math.abs(z - b.cz) < b.d * 0.5 + pad) {
        return true;
      }
    }
    return false;
  };

  // 1) Torres de francotirador (2 o 3, alternando bordes oeste/este)
  const firstSide = rng() < 0.5 ? -1 : 1;
  const sniperPosts = [
    {
      id: 'post-nw',
      x: round2(firstSide * 10.6),
      z: round2(rRange(-20.0, -11.0)),
      y: 4.5,
      w: 3.4,
      d: 3.4,
      label: 'TORRE VANGUARDIA',
      hp: 400,
      maxHp: 400,
      collapsed: false,
    },
    {
      id: 'post-se',
      x: round2(-firstSide * 10.6),
      z: round2(rRange(2.0, 11.0)),
      y: 4.5,
      w: 3.4,
      d: 3.4,
      label: 'TORRE CONTENCIÓN',
      hp: 400,
      maxHp: 400,
      collapsed: false,
    },
  ];
  if (rng() < 0.58) {
    let midSide = firstSide;
    let midZ = round2(rRange(16.0, 21.0));
    const genClear = Math.hypot(midSide * 10.6 - generator.x, midZ - generator.z) >= 4.4;
    if (!genClear) {
      if (midSide < 0 && Math.abs(midZ - generator.z) < 4.4) {
        // Despejar generador alternando lado este o bajando hacia z=21
        if (rng() < 0.65) {
          midSide = 1;
          midZ = round2(rRange(17.5, 20.8));
        } else {
          midZ = 21.0;
        }
      }
    }
    // Evitar solape con FOB o con otra torre del mismo lado
    const postSameSide = sniperPosts.find((p) => Math.sign(p.x) === Math.sign(midSide));
    if (postSameSide && Math.abs(midZ - postSameSide.z) < 6.5) {
      midZ = clampNum(postSameSide.z + 7.0, 16.0, 21.0);
    }
    if (
      Math.hypot(midSide * 10.6 - fobDepot.x, midZ - fobDepot.z) >= 5.2
      && Math.hypot(midSide * 10.6 - generator.x, midZ - generator.z) >= 4.2
      && !sniperPosts.some((p) => Math.hypot(midSide * 10.6 - p.x, midZ - p.z) < 5.2)
    ) {
      sniperPosts.push({
        id: 'post-mid',
        x: round2(midSide * 10.6),
        z: midZ,
        y: 4.5,
        w: 3.4,
        d: 3.4,
        label: 'TORRE FLANCO SUR',
        hp: 400,
        maxHp: 400,
        collapsed: false,
      });
    }
  }

  const towerBoxes = sniperPosts.map((p) => ({ x: p.x, z: p.z, w: p.w, d: p.d, rot: 0 }));

  // 2) Autobuses urbanos cruzados (2 o 3) escalonados entre zonas A/B/C
  const busCount = rng() < 0.5 ? 2 : 3;
  const busBands = busCount === 3
    ? [[-29.5, -21.5], [-8.8, 0.8], [11.6, 18.4]]
    : (rng() < 0.5 ? [[-29.5, -21.5], [-8.5, 0.8]] : [[-28.5, -21.0], [11.6, 18.4]]);
  const busStartSide = rng() < 0.5 ? -1 : 1;
  const busRotSign = rng() < 0.5 ? -1 : 1;
  const vehicles = [];

  for (let i = 0; i < busBands.length; i++) {
    const [zLo, zHi] = busBands[i];
    const side = i % 2 === 0 ? busStartSide : -busStartSide;
    let placed = false;
    for (let attempt = 0; attempt < 40; attempt++) {
      const rot = round2((i % 2 === 0 ? busRotSign : -busRotSign) * rRange(1.15, 1.48));
      const { hw, hd } = getObbExtents(2.8, 9.2, rot);
      const laneOffset = rRange(1.8, 5.4);
      const maxCenter = Math.max(1.5, Math.min(roadMaxX - hw, wallHalfX - hw - 2.8));
      const x = round2(clampNum(side * laneOffset, -maxCenter, maxCenter));
      const z = round2(rRange(zLo, zHi));
      if (z - hd < -40.5 || z + hd > 22.0) continue;
      if (x - hw < roadMinX || x + hw > roadMaxX) continue;
      // Garantizar al menos 2.8m de paso libre a izquierda o derecha (ambos >= 2.8m en los extremos)
      if ((x - hw) - (-wallHalfX) < 2.8 || (wallHalfX - (x + hw)) < 2.8) continue;
      const cand = { x, z, w: 2.8, d: 9.2, rot };
      if (towerBoxes.some((tb) => obbOverlap(cand, tb, 2.2))) continue;
      if (vehicles.some((v) => obbOverlap(cand, v, 3.0))) continue;
      if (pointNearObb(generator.x, generator.z, cand, generator.r + 1.8)) continue;
      if (pointNearObb(fobDepot.x, fobDepot.z, cand, fobDepot.r + 1.2)) continue;
      // Evitar cruzar líneas de barricada principales
      if (defenseZs.some((lz) => Math.abs(z - lz) < hd + 1.1)) continue;
      vehicles.push({
        id: `c-bus-${i + 1}`,
        type: 'bus',
        x,
        z,
        rot,
        w: 2.8,
        d: 9.2,
        burning: false,
        hp: 520,
        climbable: true,
      });
      placed = true;
      break;
    }
    if (!placed) {
      // Respaldo seguro centrado con flancos de ~9.6m a ambos lados
      const rot = round2((i % 2 === 0 ? busRotSign : -busRotSign) * 1.38);
      const z = round2((zLo + zHi) * 0.5);
      const x = round2(side * 2.2);
      const cand = { x, z, w: 2.8, d: 9.2, rot };
      if (
        !towerBoxes.some((tb) => obbOverlap(cand, tb, 1.4))
        && !vehicles.some((v) => obbOverlap(cand, v, 2.0))
        && !pointNearObb(generator.x, generator.z, cand, generator.r + 1.2)
      ) {
        vehicles.push({
          id: `c-bus-${i + 1}`,
          type: 'bus',
          x,
          z,
          rot,
          w: 2.8,
          d: 9.2,
          burning: false,
          hp: 520,
          climbable: true,
        });
      }
    }
  }

  // 3) 2 rejillas de Metro aleatorias (evitando buses, torres, generador y FOB)
  const grates = [];
  const grateSpecs = [
    { id: 'm-oeste', label: 'METRO VANGUARDIA', xLo: -11.4, xHi: -7.8, zLo: -12.5, zHi: -1.5, fx: -10.4, fz: -5.5 },
    { id: 'm-este', label: 'METRO CONTENCIÓN', xLo: 7.8, xHi: 11.4, zLo: 1.0, zHi: 15.0, fx: 10.4, fz: 11.5 },
  ];
  for (let i = 0; i < grateSpecs.length; i++) {
    const gs = grateSpecs[i];
    let gx = gs.fx;
    let gz = gs.fz;
    for (let attempt = 0; attempt < 45; attempt++) {
      const tx = round2(rRange(gs.xLo, gs.xHi));
      const tz = round2(rRange(gs.zLo, gs.zHi));
      if (defenseZs.some((lz) => Math.abs(tz - lz) < 2.2)) continue;
      if (towerBoxes.some((tb) => pointNearObb(tx, tz, tb, 2.4))) continue;
      if (vehicles.some((v) => pointNearObb(tx, tz, v, 2.6))) continue;
      if (Math.hypot(tx - generator.x, tz - generator.z) < 4.2) continue;
      if (Math.hypot(tx - fobDepot.x, tz - fobDepot.z) < 4.8) continue;
      if (grates.some((g) => Math.hypot(tx - g.x, tz - g.z) < 6.0)) continue;
      gx = tx;
      gz = tz;
      break;
    }
    grates.push({ id: gs.id, label: gs.label, x: gx, z: gz, seal: 100, open: false, spawnTimer: 0 });
  }

  // 4) Barricadas (10-14 segmentos) con mezcla de concrete, sandbag y bunker
  const initialBarricades = [];
  const barObbs = [];
  const pushBar = (x1, z1, x2, z2, built, kind) => {
    const seg = { x1: round2(x1), z1: round2(z1), x2: round2(x2), z2: round2(z2), built, kind };
    const obb = barToObb(seg);
    if (seg.x1 < roadMinX + 0.3 || seg.x2 > roadMaxX - 0.3 || Math.min(seg.z1, seg.z2) < -36 || Math.max(seg.z1, seg.z2) > 25.5) return false;
    if (towerBoxes.some((tb) => obbOverlap(obb, tb, 1.3))) return false;
    if (vehicles.some((v) => obbOverlap(obb, v, 1.5))) return false;
    if (grates.some((g) => pointNearObb(g.x, g.z, obb, 1.8))) return false;
    if (pointNearObb(generator.x, generator.z, obb, generator.r + 1.0)) return false;
    if (pointNearObb(fobDepot.x, fobDepot.z, obb, 2.3)) return false;
    if (barObbs.some((bo) => obbOverlap(obb, bo, 2.0))) return false;
    initialBarricades.push(seg);
    barObbs.push(obb);
    return true;
  };

  // Tres líneas tácticas principales con pasillos garantizados >= 2.8m entre tramos
  const kindOrderA = rng() < 0.5 ? ['bunker', 'sandbag', 'concrete'] : ['concrete', 'bunker', 'sandbag'];
  const kindOrderB = rng() < 0.5 ? ['sandbag', 'bunker', 'concrete'] : ['bunker', 'concrete', 'sandbag'];
  const kindOrderC = rng() < 0.5 ? ['sandbag', 'bunker', 'sandbag'] : ['sandbag', 'concrete', 'sandbag'];

  const lineConfigs = [
    { z: -16.0, kinds: kindOrderA, built: [1.0, 1.0, 1.0] },
    { z: 6.0, kinds: kindOrderB, built: [1.0, 1.0, 1.0] },
    { z: 24.0, kinds: kindOrderC, built: [1.0, 1.0, 0.9] },
  ];
  for (const lc of lineConfigs) {
    const jL = rRange(-0.7, 0.5);
    const jC = rRange(-0.6, 0.6);
    const jR = rRange(-0.5, 0.7);
    // Anchos ~3.4-4.0m separados por huecos >= 3.0m
    pushBar(-10.8 + jL, lc.z, -7.0 + jL, lc.z, lc.built[0], lc.kinds[0]);
    pushBar(-2.2 + jC, lc.z, 2.0 + jC, lc.z, lc.built[1], lc.kinds[1]);
    pushBar(6.2 + jR, lc.z, 10.0 + jR, lc.z, lc.built[2], lc.kinds[2]);
  }

  // Posiciones de flanqueo intermedias para llegar a 10–14 tramos totales
  const flankCandidates = [
    { x1: -10.8, z1: -21.8, x2: -7.2, z2: -21.8, kind: 'sandbag' },
    { x1: 7.0, z1: -21.2, x2: 10.6, z2: -21.2, kind: 'concrete' },
    { x1: -10.6, z1: -10.2, x2: -7.2, z2: -10.2, kind: 'bunker' },
    { x1: 7.0, z1: -9.8, x2: 10.4, z2: -9.8, kind: 'sandbag' },
    { x1: -2.4, z1: -4.2, x2: 1.6, z2: -4.2, kind: 'bunker' },
    { x1: -10.6, z1: 0.8, x2: -7.2, z2: 0.8, kind: 'sandbag' },
    { x1: 7.0, z1: 1.2, x2: 10.6, z2: 1.2, kind: 'concrete' },
    { x1: 6.4, z1: 14.8, x2: 10.2, z2: 14.8, kind: 'sandbag' },
    { x1: -2.8, z1: 15.6, x2: 1.2, z2: 15.6, kind: 'concrete' },
    { x1: -6.2, z1: 19.6, x2: -2.8, z2: 19.6, kind: 'sandbag' },
    { x1: 3.2, z1: 19.8, x2: 6.8, z2: 19.8, kind: 'sandbag' },
    { x1: -10.8, z1: -32.2, x2: -7.2, z2: -32.2, kind: 'sandbag' },
    { x1: 7.2, z1: -32.0, x2: 10.8, z2: -32.0, kind: 'concrete' },
    { x1: -2.2, z1: -26.5, x2: 2.0, z2: -26.5, kind: 'concrete' },
    { x1: -2.2, z1: -11.5, x2: 2.0, z2: -11.5, kind: 'sandbag' },
    { x1: -2.4, z1: 1.4, x2: 1.8, z2: 1.4, kind: 'sandbag' },
    { x1: -6.0, z1: 11.4, x2: -2.4, z2: 11.4, kind: 'bunker' },
    { x1: 2.8, z1: 11.6, x2: 6.4, z2: 11.6, kind: 'sandbag' },
  ];
  // Mezclar candidatos con PRNG
  for (let i = flankCandidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [flankCandidates[i], flankCandidates[j]] = [flankCandidates[j], flankCandidates[i]];
  }
  const targetBarCount = rInt(10, 14);
  for (const fc of flankCandidates) {
    if (initialBarricades.length >= targetBarCount) break;
    const jz = rRange(-0.8, 0.8);
    pushBar(fc.x1, fc.z1 + jz, fc.x2, fc.z2 + jz, 0.95, fc.kind);
  }
  // Respaldo garantizado si algún seed muy denso quedó bajo 10
  if (initialBarricades.length < 10) {
    const backupXs = [-10.8, -5.0, 1.0, 7.0];
    const backupZs = [-35.5, -24.5, -12.5, -2.5, 11.0, 19.5];
    outerBackup:
    for (const bz of backupZs) {
      for (const bx of backupXs) {
        if (initialBarricades.length >= 10) break outerBackup;
        pushBar(bx, bz, bx + 3.2, bz, 0.9, 'sandbag');
      }
    }
  }
  // Asegurar presencia mínima de 'bunker'
  if (!initialBarricades.some((b) => b.kind === 'bunker') && initialBarricades.length > 0) {
    initialBarricades[0].kind = 'bunker';
  }

  // 5) Vehículos adicionales (total 6–8 vehículos incluyendo buses)
  const targetTotalVehicles = rInt(6, 8);
  const extraNeeded = Math.max(0, targetTotalVehicles - vehicles.length);
  const vehPool = [...EXTRA_VEHICLE_POOL];
  for (let i = vehPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [vehPool[i], vehPool[j]] = [vehPool[j], vehPool[i]];
  }
  let burningPlaced = false;
  for (let i = 0; i < extraNeeded; i++) {
    const spec = vehPool[i % vehPool.length];
    const shouldBurn = !burningPlaced && (spec.type === 'suv' || spec.type === 'sedan' || spec.type === 'taxi' || i === extraNeeded - 1);
    for (let attempt = 0; attempt < 65; attempt++) {
      const rot = round2(rRange(-1.45, 1.45));
      const { hw, hd } = getObbExtents(spec.w, spec.d, rot);
      const minX = roadMinX + hw + 0.5;
      const maxX = roadMaxX - hw - 0.5;
      if (minX >= maxX) continue;
      const x = round2(rRange(minX, maxX));
      const z = round2(rRange(-38.0, 21.0));
      if (z - hd < -40.5 || z + hd > 22.4) continue;
      const gapPad = attempt < 42 ? 2.4 : 1.5;
      const cand = { x, z, w: spec.w, d: spec.d, rot };
      if (towerBoxes.some((tb) => obbOverlap(cand, tb, 1.9))) continue;
      if (vehicles.some((v) => obbOverlap(cand, v, gapPad))) continue;
      if (barObbs.some((bo) => obbOverlap(cand, bo, 1.6))) continue;
      if (grates.some((g) => pointNearObb(g.x, g.z, cand, 2.4))) continue;
      if (pointNearObb(generator.x, generator.z, cand, generator.r + 1.8)) continue;
      if (pointNearObb(fobDepot.x, fobDepot.z, cand, fobDepot.r + 1.2)) continue;
      // Asegurar que la línea lateral opuesta siempre mantiene >= 2.8m transitables
      if ((x - hw) - (-wallHalfX) < 2.8 && (wallHalfX - (x + hw)) < 2.8) continue;
      vehicles.push({
        id: `c-${spec.type}-${i + 1}`,
        type: spec.type,
        x,
        z,
        rot,
        w: spec.w,
        d: spec.d,
        burning: shouldBurn,
        hp: spec.hp,
        climbable: true,
      });
      if (shouldBurn) burningPlaced = true;
      break;
    }
  }

  // 6) Barriles explosivos (5–7) cerca de chicanes / autobuses
  const targetBarrels = rInt(5, 7);
  const barrels = [];
  for (let i = 0; i < targetBarrels; i++) {
    for (let attempt = 0; attempt < 50; attempt++) {
      let bx;
      let bz;
      if (attempt < 35 && vehicles.length > 0) {
        const anchor = vehicles[i % vehicles.length];
        const ang = rRange(0, Math.PI * 2);
        const rad = Math.max(anchor.w, anchor.d) * 0.5 + rRange(1.4, 2.8);
        bx = round2(clampNum(anchor.x + Math.cos(ang) * rad, -12.0, 12.0));
        bz = round2(clampNum(anchor.z + Math.sin(ang) * rad, -39.0, 20.5));
      } else {
        bx = round2(rRange(-11.5, 11.5));
        bz = round2(rRange(-38.0, 18.0));
      }
      if (towerBoxes.some((tb) => pointNearObb(bx, bz, tb, 1.5))) continue;
      if (vehicles.some((v) => pointNearObb(bx, bz, v, 1.1))) continue;
      if (barObbs.some((bo) => pointNearObb(bx, bz, bo, 1.2))) continue;
      if (grates.some((g) => Math.hypot(bx - g.x, bz - g.z) < 2.2)) continue;
      if (Math.hypot(bx - generator.x, bz - generator.z) < 3.0) continue;
      if (Math.hypot(bx - fobDepot.x, bz - fobDepot.z) < 4.2) continue;
      if (barrels.some((b) => Math.hypot(bx - b.x, bz - b.z) < 2.4)) continue;
      barrels.push({ id: `c-bar-${i + 1}`, x: bx, z: bz, hp: 28, alive: true });
      break;
    }
  }

  // 7) 1 incendio de vehículo ardiendo + 1 pequeño fuego de esquina
  const burningVeh = vehicles.find((v) => v.burning) || vehicles[0];
  const cornerSide = rng() < 0.5 ? -1 : 1;
  let cornerFireX = round2(cornerSide * rRange(10.6, 12.2));
  let cornerFireZ = round2(rRange(-41.5, -34.0));
  if (vehicles.some((v) => pointNearObb(cornerFireX, cornerFireZ, v, 1.2))) {
    cornerFireX = round2(-cornerSide * 11.8);
    cornerFireZ = -41.0;
  }
  const initialFires = [
    { x: burningVeh ? burningVeh.x : -6.8, z: burningVeh ? burningVeh.z : -24.5, intensity: 1.0, permanent: true, radius: 3.0 },
    { x: cornerFireX, z: cornerFireZ, intensity: 0.58, permanent: true, radius: 1.8 },
  ];

  // Helper de punto libre para esquinas, flancos, civiles y soldados
  const isSpotClear = (x, z, pad = 0.9) => {
    if (x < roadMinX + 0.6 || x > roadMaxX - 0.6 || z < roadMinZ + 1.0 || z > roadMaxZ - 1.0) return false;
    if (isInsideAnyBuilding(x, z, pad)) return false;
    if (towerBoxes.some((tb) => pointNearObb(x, z, tb, pad + 0.4))) return false;
    if (vehicles.some((v) => pointNearObb(x, z, v, pad + 0.35))) return false;
    if (barObbs.some((bo) => pointNearObb(x, z, bo, pad * 0.65))) return false;
    return true;
  };

  const nudgeClear = (x, z, pad = 0.85) => {
    if (isSpotClear(x, z, pad)) return { x: round2(x), z: round2(z) };
    const offsets = [[0, 1.6], [1.6, 0], [-1.6, 0], [0, 2.8], [2.4, 1.2], [-2.4, 1.2], [0, -1.8]];
    for (let i = 0; i < offsets.length; i++) {
      const tx = x + offsets[i][0];
      const tz = z + offsets[i][1];
      if (isSpotClear(tx, tz, pad)) return { x: round2(tx), z: round2(tz) };
    }
    return { x: round2(clampNum(x, -12.0, 12.0)), z: round2(clampNum(z, -40.0, 27.0)) };
  };

  // 8) Torretas iniciales seguras detrás de Zona A y Zona B
  const t1 = nudgeClear(rRange(-4.0, -1.2), -13.2, 0.9);
  const t2 = nudgeClear(rRange(1.2, 4.2), 8.2, 0.9);
  const initialTurrets = [
    { x: t1.x, z: t1.z, angle: -Math.PI / 2, ammo: 500, hp: 160 },
    { x: t2.x, z: t2.z, angle: -Math.PI / 2, ammo: 500, hp: 160 },
  ];

  // 9) staticCorners, staticFlanks y civSpots derivados dinámicamente de las líneas generadas
  const staticCorners = [];
  for (let i = 0; i < initialBarricades.length; i++) {
    const b = initialBarricades[i];
    const mx = (b.x1 + b.x2) * 0.5;
    const mz = (b.z1 + b.z2) * 0.5;
    const pt = nudgeClear(mx, mz + 1.85, 0.75);
    staticCorners.push({ id: `cc-b-${i}`, x: pt.x, z: pt.z, faceX: 0.0, faceZ: -1.0, kind: 'corner' });
  }
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (v.type !== 'bus') continue;
    const { hd } = getObbExtents(v.w, v.d, v.rot);
    const pt = nudgeClear(v.x, v.z + hd + 1.75, 0.8);
    staticCorners.push({ id: `cc-bus-${i}`, x: pt.x, z: pt.z, faceX: 0.0, faceZ: -1.0, kind: 'corner' });
  }

  const staticFlanks = [];
  const flankZs = [-18.5, -8.5, 1.5, 11.5, 21.5];
  for (let i = 0; i < flankZs.length; i++) {
    const fz = flankZs[i];
    const pw = nudgeClear(-11.2, fz, 0.75);
    const pe = nudgeClear(11.2, fz, 0.75);
    staticFlanks.push({ id: `cf-w-${i}`, x: pw.x, z: pw.z, faceX: 0.12, faceZ: -0.99, kind: 'flank' });
    staticFlanks.push({ id: `cf-e-${i}`, x: pe.x, z: pe.z, faceX: -0.12, faceZ: -0.99, kind: 'flank' });
  }
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (v.type !== 'bus') continue;
    const { hw } = getObbExtents(v.w, v.d, v.rot);
    const openSide = v.x <= 0 ? 1 : -1;
    const fx = clampNum(v.x + openSide * (hw + 1.9), -11.8, 11.8);
    const pf = nudgeClear(fx, v.z + 0.8, 0.8);
    staticFlanks.push({ id: `cf-bus-${i}`, x: pf.x, z: pf.z, faceX: openSide * -0.15, faceZ: -0.99, kind: 'flank' });
  }

  const rawCivSpots = [
    { x: -9.5, z: -38.0 },
    { x: 8.8, z: -33.5 },
    { x: -10.4, z: -27.5 },
    { x: 10.2, z: -21.5 },
    { x: -3.2, z: -18.5 },
    { x: 9.2, z: -9.0 },
    { x: -9.5, z: 0.5 },
    { x: 1.5, z: 10.2 },
  ];
  const civSpots = rawCivSpots.map((sp) => nudgeClear(sp.x, sp.z, 0.85));

  // 10) Escuadra posicionada limpiamente detrás de coberturas + francotiradores sobre sus torres
  const postNW = sniperPosts[0];
  const postSE = sniperPosts[1];
  const groundDefs = [
    { id: 's1', role: 'SGT', name: 'Navarro "Muro"', hp: 135, maxHp: 135, ammo: 160, maxAmmo: 160, fireRate: 3.2, damage: 25, range: 20.5, speed: 4.3, spread: 0.052, noise: 0.64, x: -0.8, y: 0, z: -13.6 },
    { id: 's2', role: 'FUS', name: 'Cabo Ruiz', hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: 4.4, spread: 0.062, noise: 0.56, x: -6.5, y: 0, z: -13.8 },
    { id: 's3', role: 'FUS', name: 'Sold. Vega', hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: 4.4, spread: 0.062, noise: 0.56, x: 2.8, y: 0, z: -13.8 },
    { id: 's4', role: 'HVY', name: 'Art. Bravo', hp: 138, maxHp: 138, ammo: 96, maxAmmo: 96, fireRate: 1.65, damage: 46, range: 15.5, speed: 3.9, spread: 0.13, noise: 0.88, splash: 2.2, x: -2.5, y: 0, z: -11.6 },
    { id: 's5', role: 'FUS', name: 'Sold. Morales', hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: 4.4, spread: 0.062, noise: 0.56, x: 5.8, y: 0, z: -11.2 },
    { id: 's6', role: 'MG', name: 'Korman "Trillo"', hp: 125, maxHp: 125, ammo: 280, maxAmmo: 280, fireRate: 7.6, damage: 18, range: 21.5, speed: 3.6, spread: 0.105, noise: 1.0, x: 1.2, y: 0, z: -13.2 },
    { id: 's7', role: 'MG', name: 'Reyes "Yunque"', hp: 125, maxHp: 125, ammo: 280, maxAmmo: 280, fireRate: 7.4, damage: 18, range: 21.5, speed: 3.6, spread: 0.108, noise: 1.0, x: -1.2, y: 0, z: 8.2 },
    { id: 's8', role: 'ING', name: 'Torres "Chispa"', hp: 112, maxHp: 112, ammo: 100, maxAmmo: 100, fireRate: 2.3, damage: 18, range: 16.5, speed: 4.5, spread: 0.078, noise: 0.5, x: -7.2, y: 0, z: -6.2 },
    { id: 's9', role: 'MED', name: 'Alba "Pulso"', hp: 105, maxHp: 105, ammo: 100, maxAmmo: 100, fireRate: 2.3, damage: 17, range: 16.5, speed: 4.8, spread: 0.074, noise: 0.44, x: 6.8, y: 0, z: 8.6 },
    { id: 's10', role: 'TAC', name: 'Salas "Faro"', hp: 108, maxHp: 108, ammo: 115, maxAmmo: 115, fireRate: 1.8, damage: 48, range: 27, speed: 4.5, spread: 0.024, noise: 0.78, x: 0.8, y: 0, z: 9.8 },
  ].map((s) => {
    const p = nudgeClear(s.x, s.z, 0.72);
    return { ...s, x: p.x, z: p.z };
  });

  const squadRoster = [
    ...groundDefs,
    { id: 's11', role: 'SNP', name: 'Valdés "Águila"', hp: 95, maxHp: 95, ammo: 60, maxAmmo: 60, fireRate: 0.95, damage: 125, range: 38, speed: 4.0, spread: 0.008, noise: 0.92, x: postNW.x, y: 4.5, z: postNW.z, isElevated: true, postId: postNW.id, stance: 'hold' },
    { id: 's12', role: 'SNP', name: 'Duarte "Sombra"', hp: 95, maxHp: 95, ammo: 60, maxAmmo: 60, fireRate: 0.95, damage: 125, range: 38, speed: 4.0, spread: 0.008, noise: 0.92, x: postSE.x, y: 4.5, z: postSE.z, isElevated: true, postId: postSE.id, stance: 'hold' },
  ];

  // Referencia de verificación de colisión con edificios (mantenida limpia para debug)
  void dist2Pts;
  void rPick;

  return {
    id: 'corredor',
    layoutSeed: cleanSeed,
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
    fobDepot,
    medZone: { x: 5.5, z: 25.5 },
    generator,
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
    sniperPosts,
    buildings: CORREDOR_BUILDINGS.map((b) => ({ ...b })),
    vehicles,
    barrels,
    grates,
    streetLamps: CORREDOR_STREET_LAMPS.map((l) => ({ ...l })),
    trafficLights: CORREDOR_TRAFFIC_LIGHTS.map((t) => ({ ...t })),
    civSpots,
    spawnZones: [
      { id: 'north', weight: 1.0, minX: -12.5, maxX: 12.5, minZ: -50.0, maxZ: -44.0 },
    ],
    initialBarricades,
    initialTurrets,
    initialFires,
    squadRoster,
    navNodes: CORREDOR_NAV_NODES,
    navEdges: CORREDOR_NAV_EDGES,
    staticCorners,
    staticFlanks,
    radioIntro: [
      `Sector 07 (Semilla #${cleanSeed}) en línea. Tres barreras: A, B y Bastión Sur.`,
      'Cuando ceda una línea, replegad al pelotón hacia el puente sur.',
    ],
  };
}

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

  corredor: generateCorridorLayout(40719),
};

export function getMapDef(mapId, seed = null) {
  if (mapId === 'corredor') {
    const finalSeed = (seed !== null && seed !== undefined && seed !== '' && Number.isFinite(Number(seed)))
      ? (Math.floor(Math.abs(Number(seed))) % 90000) + 10000
      : Math.floor(10000 + Math.random() * 90000);
    return generateCorridorLayout(finalSeed);
  }
  return (mapId && Object.prototype.hasOwnProperty.call(MAPS, mapId))
    ? MAPS[mapId]
    : MAPS.encrucijada;
}
