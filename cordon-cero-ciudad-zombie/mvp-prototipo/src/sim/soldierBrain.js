import { KEY_LOCATIONS, BARKS } from '../config.js';
import {
  clamp,
  dist2,
  pick,
  randRange,
  hasLineOfSight,
  isInsideBuilding,
  resolveObstaclePush,
  pushBubble,
} from './world.js';

// Module-level blackboard & waypoint caches so world remains 100% clean for ensureFinite/cloning.
const blackboardCache = new WeakMap();
const navWpCache = new WeakMap();

// Precomputed 12 radial context-steering directions (XZ plane, zero GC).
const STEER_DIRS = 12;
const DIR_COS = new Float32Array(STEER_DIRS);
const DIR_SIN = new Float32Array(STEER_DIRS);
for (let i = 0; i < STEER_DIRS; i++) {
  const a = (i / STEER_DIRS) * Math.PI * 2;
  DIR_COS[i] = Math.cos(a);
  DIR_SIN[i] = Math.sin(a);
}
const INTEREST = new Float32Array(STEER_DIRS);
const DANGER = new Float32Array(STEER_DIRS);

const DEFAULT_BOUNDS = {
  minX: -36.5,
  maxX: 36.5,
  minZ: -35.5,
  maxZ: 37.5,
  halfX: 42,
  halfZ: 42,
  canalZ: 27.0,
  bridgeHalfW: 10.2,
};

export function getMapBounds(world) {
  return world?.mapDef?.bounds || DEFAULT_BOUNDS;
}

export function getFobDepot(world) {
  return world?.mapDef?.fobDepot || KEY_LOCATIONS.fobDepot;
}

export function getMedZone(world) {
  return world?.mapDef?.medZone || KEY_LOCATIONS.medZone || getFobDepot(world);
}

export function getGenerator(world) {
  return world?.mapDef?.generator || KEY_LOCATIONS.generator;
}

export function getCurrentDefenseZ(world) {
  const lines = world?.mapDef?.defenseLines;
  if (lines && lines.length > 0) {
    const idx = clamp(world.currentZone || 0, 0, lines.length - 1);
    return lines[idx].z;
  }
  return 12.5;
}

// Default Map 1 tactical navigation graph (fallback if world.mapDef omits it).
const DEFAULT_NAV_NODES = [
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

const DEFAULT_NAV_RAW_EDGES = [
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

// Dynamic nav graph cache keyed by world.mapId
let navMapId = null;
let activeNavNodes = DEFAULT_NAV_NODES;
let activeNavAdj = [];
let dijkDist = new Float32Array(0);
let dijkPrev = new Int16Array(0);
let dijkUsed = new Uint8Array(0);

function ensureNavGraph(world) {
  const mid = world?.mapId || world?.mapDef?.id || 'encrucijada';
  const nodes = world?.mapDef?.navNodes?.length ? world.mapDef.navNodes : DEFAULT_NAV_NODES;
  const rawEdges = world?.mapDef?.navEdges?.length ? world.mapDef.navEdges : DEFAULT_NAV_RAW_EDGES;
  if (navMapId === mid && activeNavNodes === nodes && activeNavAdj.length === nodes.length) return;
  navMapId = mid;
  activeNavNodes = nodes;
  activeNavAdj = Array.from({ length: nodes.length }, () => []);
  if (dijkDist.length < nodes.length) {
    dijkDist = new Float32Array(nodes.length);
    dijkPrev = new Int16Array(nodes.length);
    dijkUsed = new Uint8Array(nodes.length);
  }
  for (let i = 0; i < rawEdges.length; i++) {
    const pair = rawEdges[i];
    const a = pair[0];
    const b = pair[1];
    if (a < 0 || b < 0 || a >= nodes.length || b >= nodes.length) continue;
    const na = nodes[a];
    const nb = nodes[b];
    if (!hasLineOfSight(world, na.x, na.z, nb.x, nb.z)) continue;
    const cost = Math.hypot(nb.x - na.x, nb.z - na.z);
    activeNavAdj[a].push({ to: b, cost });
    activeNavAdj[b].push({ to: a, cost });
  }
}

// Reusable fixed buffers for top candidate sorting in pickTacticalTarget (zero GC).
const TOP_K = 8;
const topCands = new Array(TOP_K);
const topScores = new Float32Array(TOP_K);

// Reusable scratch array for top-5 cover slot LoS validation.
const TOP_SLOTS = 5;
const topSlotRefs = new Array(TOP_SLOTS);
const topSlotScores = new Float32Array(TOP_SLOTS);

const DEFAULT_STATIC_CORNERS = [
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
  // Puestos avanzados para rotaciones dinámicas y control de avenidas
  { id: 'cor-n-w', x: -7.8, z: -2.2, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cor-n-e', x: 7.8, z: -2.2, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cor-n-c', x: 0.0, z: 3.4, faceX: 0.0, faceZ: -1.0, kind: 'corner' },
  { id: 'cor-mid-w', x: -7.2, z: 6.2, faceX: -0.2, faceZ: -0.98, kind: 'corner' },
  { id: 'cor-mid-e', x: 7.2, z: 6.2, faceX: 0.2, faceZ: -0.98, kind: 'corner' },
  { id: 'cor-w-deep', x: -16.8, z: 1.5, faceX: -0.85, faceZ: -0.52, kind: 'corner' },
  { id: 'cor-e-deep', x: 16.8, z: 1.5, faceX: 0.85, faceZ: -0.52, kind: 'corner' },
];

const DEFAULT_STATIC_FLANKS = [
  { id: 'flk-w-1', x: -13.6, z: -1.4, faceX: -0.45, faceZ: -0.89, kind: 'flank' },
  { id: 'flk-e-1', x: 13.6, z: -1.4, faceX: 0.45, faceZ: -0.89, kind: 'flank' },
  { id: 'flk-w-2', x: -18.0, z: 4.5, faceX: -0.92, faceZ: -0.39, kind: 'flank' },
  { id: 'flk-e-2', x: 18.2, z: 4.5, faceX: 0.92, faceZ: -0.39, kind: 'flank' },
  { id: 'flk-w-3', x: -9.4, z: -2.4, faceX: 0.0, faceZ: -1.0, kind: 'flank' },
  { id: 'flk-e-3', x: 9.4, z: -2.4, faceX: 0.0, faceZ: -1.0, kind: 'flank' },
  // Flancos agresivos en bocas de cruce y norte
  { id: 'flk-n-w', x: -10.8, z: -8.6, faceX: 0.15, faceZ: -0.99, kind: 'flank' },
  { id: 'flk-n-e', x: 10.8, z: -8.6, faceX: -0.15, faceZ: -0.99, kind: 'flank' },
  { id: 'flk-w-mid', x: -20.8, z: 5.2, faceX: -0.9, faceZ: -0.44, kind: 'flank' },
  { id: 'flk-e-mid', x: 20.8, z: 5.2, faceX: 0.9, faceZ: -0.44, kind: 'flank' },
  { id: 'flk-c-w', x: -4.8, z: 5.4, faceX: 0.0, faceZ: -1.0, kind: 'flank' },
  { id: 'flk-c-e', x: 4.8, z: 5.4, faceX: 0.0, faceZ: -1.0, kind: 'flank' },
  { id: 'flk-sw-adv', x: -14.2, z: 9.8, faceX: -0.45, faceZ: -0.89, kind: 'flank' },
  { id: 'flk-se-adv', x: 14.2, z: 9.8, faceX: 0.45, faceZ: -0.89, kind: 'flank' },
];

function hashShort(str) {
  let h = 2166136261 | 0;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  return h;
}

function getSector(x, z, midZ = 14.5) {
  if (x < -8.0) return 'west';
  if (x > 8.0) return 'east';
  if (z >= midZ) return 'south';
  return 'north';
}

function isHeavyBarricade(b) {
  return b && (b.kind === 'concrete' || b.kind === 'bunker');
}

function getBarricadeSig(world) {
  const mid = world.mapId || world.mapDef?.id || 'encrucijada';
  let sig = (world.barricades.length * 131 + hashShort(mid) + (world.currentZone || 0) * 1993) | 0;
  for (let i = 0; i < world.barricades.length; i++) {
    const b = world.barricades[i];
    const ok = b.built >= 0.45 && b.hp > 25 ? 1 : 0;
    const isConc = isHeavyBarricade(b) ? 2 : 0;
    sig = ((sig * 31) + Math.round(b.x * 10) + Math.round(b.z * 10) * 7 + (ok + isConc) * 997) | 0;
  }
  const vehicles = world.vehicles || [];
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    const state = (v.burning ? 2 : 0) | (v.exploded ? 4 : 0);
    sig = ((sig * 17) + state * 313) | 0;
  }
  return sig;
}

function isNearHazard(world, x, z, pad = 1.6) {
  const fires = world.fires || [];
  for (let i = 0; i < fires.length; i++) {
    const f = fires[i];
    const r = (f.radius || 2.5) + pad;
    if (dist2(x, z, f.x, f.z) < r * r) return true;
  }
  const fusions = world.fusionEvents || [];
  for (let i = 0; i < fusions.length; i++) {
    const ev = fusions[i];
    const r = (ev.radius || 4.0) + pad + 0.8;
    if (dist2(x, z, ev.x, ev.z) < r * r) return true;
  }
  const rocks = world.thrownRocks || [];
  for (let i = 0; i < rocks.length; i++) {
    const rk = rocks[i];
    const r = (rk.radius || 3.3) + pad * 0.65;
    if (dist2(x, z, rk.targetX, rk.targetZ) < r * r) return true;
  }
  const acids = world.acidProjectiles || [];
  for (let i = 0; i < acids.length; i++) {
    const ac = acids[i];
    if (ac.maxAge > 0 && (ac.age / ac.maxAge) < 0.25) continue;
    const r = 2.4 + pad * 0.5;
    if (dist2(x, z, ac.targetX, ac.targetZ) < r * r) return true;
  }
  const vehicles = world.vehicles || [];
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (!v.burning) continue;
    const r = (v._colRad ?? 1.65) + pad + 1.0;
    if (dist2(x, z, v.x, v.z) < r * r) return true;
  }
  return false;
}

function isSlotSafePosition(world, x, z) {
  const b = getMapBounds(world);
  const southLimit = Number.isFinite(b.canalZ) ? b.canalZ - 0.8 : b.maxZ - 5.0;
  if (x < b.minX + 2.0 || x > b.maxX - 2.0 || z < b.minZ + 3.0 || z > southLimit) return false;
  if (isInsideBuilding(world, x, z, 0.72)) return false;
  const fires = world.fires || [];
  for (let i = 0; i < fires.length; i++) {
    const f = fires[i];
    if (!Number.isFinite(f.life) && dist2(x, z, f.x, f.z) < (f.radius + 1.8) * (f.radius + 1.8)) {
      return false;
    }
  }
  return true;
}

function rebuildCoverSlots(world, bb) {
  const slots = [];
  const staticCorners = world?.mapDef?.staticCorners?.length ? world.mapDef.staticCorners : DEFAULT_STATIC_CORNERS;
  const staticFlanks = world?.mapDef?.staticFlanks?.length ? world.mapDef.staticFlanks : DEFAULT_STATIC_FLANKS;
  const midZ = (world?.mapDef?.defenseLines?.length > 0) ? (getCurrentDefenseZ(world) + 2.0) : 14.5;

  // 1) Intact barricades (sandbag, concrete & bunker)
  for (let i = 0; i < world.barricades.length; i++) {
    const b = world.barricades[i];
    if (b.built < 0.45 || b.hp <= 25) continue;
    const nx = -Math.sin(b.angle);
    const nz = Math.cos(b.angle);
    const sideSign = nz >= 0 ? 1 : -1;
    const offset = isHeavyBarricade(b) ? 1.52 : 1.38;
    const sx = b.x + nx * sideSign * offset;
    const sz = b.z + nz * sideSign * offset;
    if (isSlotSafePosition(world, sx, sz)) {
      slots.push({
        id: `b-${b.id}`,
        x: sx,
        z: sz,
        anchorX: b.x,
        anchorZ: b.z,
        faceX: -nx * sideSign,
        faceZ: -nz * sideSign,
        kind: 'barricade',
        coverKind: b.kind || 'sandbag',
        sector: getSector(sx, sz, midZ),
      });
    }
    // For roughly vertical barricades, add opposite flank side too.
    if (Math.abs(nz) < 0.35) {
      const ox = b.x - nx * sideSign * offset;
      const oz = b.z - nz * sideSign * offset;
      if (isSlotSafePosition(world, ox, oz)) {
        slots.push({
          id: `b2-${b.id}`,
          x: ox,
          z: oz,
          anchorX: b.x,
          anchorZ: b.z,
          faceX: nx * sideSign,
          faceZ: nz * sideSign,
          kind: 'barricade',
          coverKind: b.kind || 'sandbag',
          sector: getSector(ox, oz, midZ),
        });
      }
    }
  }

  // 2) Non-burning, non-exploded vehicles
  for (let i = 0; i < world.vehicles.length; i++) {
    const v = world.vehicles[i];
    if (v.burning || v.exploded) continue;
    const rad = (v._colRad ?? (v._colRad = (v.w && v.d) ? Math.min(2.35, (v.w + v.d) * 0.25) : 1.65)) + 1.1;
    const offsets = [
      { ox: 0, oz: rad, fx: 0, fz: -1, tag: 's' },
      { ox: -rad, oz: 0.2, fx: 1, fz: -0.2, tag: 'w' },
      { ox: rad, oz: 0.2, fx: -1, fz: -0.2, tag: 'e' },
    ];
    for (let k = 0; k < offsets.length; k++) {
      const o = offsets[k];
      const sx = v.x + o.ox;
      const sz = v.z + o.oz;
      if (!isSlotSafePosition(world, sx, sz)) continue;
      // Skip if pushed inside another vehicle
      let overlapsOther = false;
      for (let j = 0; j < world.vehicles.length; j++) {
        if (j === i) continue;
        const ov = world.vehicles[j];
        const or = (ov._colRad ?? 1.65) + 0.55;
        if (dist2(sx, sz, ov.x, ov.z) < or * or) { overlapsOther = true; break; }
      }
      if (overlapsOther) continue;
      const fl = Math.hypot(o.fx, o.fz) || 1;
      slots.push({
        id: `v-${v.id}-${o.tag}`,
        x: sx,
        z: sz,
        anchorX: v.x,
        anchorZ: v.z,
        faceX: o.fx / fl,
        faceZ: o.fz / fl,
        kind: 'vehicle',
        sector: getSector(sx, sz, midZ),
      });
    }
  }

  // 3) Static corners near grates & central choke
  for (let i = 0; i < staticCorners.length; i++) {
    const c = staticCorners[i];
    if (!isSlotSafePosition(world, c.x, c.z)) continue;
    slots.push({
      id: c.id,
      x: c.x,
      z: c.z,
      anchorX: c.x + (c.faceX ?? 0) * 2.0,
      anchorZ: c.z + (c.faceZ ?? -1) * 2.0,
      faceX: c.faceX ?? 0,
      faceZ: c.faceZ ?? -1,
      kind: 'corner',
      sector: getSector(c.x, c.z, midZ),
    });
  }

  // 4) Flank vantage points
  for (let i = 0; i < staticFlanks.length; i++) {
    const f = staticFlanks[i];
    if (!isSlotSafePosition(world, f.x, f.z)) continue;
    slots.push({
      id: f.id,
      x: f.x,
      z: f.z,
      anchorX: f.x + (f.faceX ?? 0) * 2.0,
      anchorZ: f.z + (f.faceZ ?? -1) * 2.0,
      faceX: f.faceX ?? 0,
      faceZ: f.faceZ ?? -1,
      kind: 'flank',
      sector: getSector(f.x, f.z, midZ),
    });
  }

  bb.coverSlots = slots;
}

function createBlackboard() {
  return {
    lastRefresh: -999,
    lastTickTime: -999,
    lastMapId: null,
    barricadeSig: -1,
    lastGlobalBark: -999,
    focusTargetId: null,
    focusTargetObj: null,
    lastFocusId: null,
    lastFocusBarkAt: -99,
    slotAssignTime: new Map(),
    nextShiftTime: new Map(),
    claims: {
      rescueCivs: new Map(),
      escortCivs: new Map(),
      coverSlots: new Map(),
      downed: new Set(),
      grates: new Set(),
      turrets: new Set(),
      resupplyAllies: new Map(),
      crates: new Set(),
      barricades: new Set(),
      repairTowers: new Set(),
      repairTank: false,
      escortAllies: new Set(),
      vipGuards: new Set(),
    },
    incomingDmg: new Map(),
    zombieById: new Map(),
    sectorPressure: { north: 0, west: 0, east: 0, south: 0 },
    sectorCount: { north: 0, west: 0, east: 0, south: 0 },
    threatX: 0,
    threatZ: -16,
    totalThreats: 0,
    coverSlots: [],
    activeCivs: [],
    downedAllies: [],
    lowAmmoAllies: [],
    livingMedCount: 0,
    livingHealthyMedCount: 0,
    livingIngCount: 0,
    livingSgt: null,
    activeVip: null,
    specialistToEscort: null,
    sepBuckets: null,
    sepGrid: null,
    SEP_RES: 14,
    SEP_CELL: 6,
    SEP_OFFSET: 42,
    hazmatWarnedAt: -99,
  };
}

function updateFocusTarget(world, bb) {
  let bestZ = null;
  let bestPrio = -1;
  let bestDist2 = Infinity;
  const posts = world.sniperPosts || [];
  const zombies = world.zombies || [];
  const refZ = getCurrentDefenseZ(world) + 2.0;

  for (let i = 0; i < zombies.length; i++) {
    const z = zombies[i];
    if (!z.alive || z.fused) continue;
    let prio = 0;
    if (z.pinningSoldierId) {
      prio = 10.0;
    } else if (z.pouncing) {
      prio = 8.5;
    } else if (z.type === 'amalgam') {
      prio = 5.0;
    } else if (z.type === 'charger' && (z.chargeState === 'windup' || z.chargeState === 'charging')) {
      prio = 4.0;
    } else if (z.type === 'brute') {
      for (let p = 0; p < posts.length; p++) {
        const post = posts[p];
        if (post.collapsed) continue;
        if (dist2(z.x, z.z, post.x, post.z) < 5.5 * 5.5) {
          prio = 3.5;
          break;
        }
      }
    } else if (z.type === 'hurler') {
      prio = 3.0;
    } else if (z.type === 'screamer') {
      prio = 2.5;
    }
    if (prio <= 0) continue;
    const d2 = dist2(z.x, z.z, 0, refZ);
    if (prio > bestPrio || (prio === bestPrio && d2 < bestDist2)) {
      bestPrio = prio;
      bestDist2 = d2;
      bestZ = z;
    }
  }

  bb.focusTargetObj = bestZ;
  bb.focusTargetId = bestZ ? bestZ.id : null;
  world.focusTargetId = bb.focusTargetId;

  if (bestZ && bestZ.id !== bb.lastFocusId) {
    bb.lastFocusId = bestZ.id;
    if ((world.time - bb.lastFocusBarkAt) > 6.5) {
      const caller = (bb.livingSgt && bb.livingSgt.alive && !bb.livingSgt.downed && !bb.livingSgt.pinnedBy)
        ? bb.livingSgt
        : world.soldiers.find((s) => s.alive && !s.downed && !s.pinnedBy && !s.isElevated);
      if (caller) {
        const key = (bestZ.pinningSoldierId || bestZ.pouncing)
          ? (BARKS.pounced?.length ? 'pounced' : 'downed')
          : bestZ.type === 'amalgam'
            ? 'amalgam'
            : (bestZ.type === 'charger' ? 'charger' : 'focusFire');
        const tone = (bestZ.pinningSoldierId || bestZ.pouncing || bestZ.type === 'amalgam') ? 'red' : 'amber';
        if (tryContextualBark(world, caller, key, tone, 2.8, 3, bb, 1.5)) {
          bb.lastFocusBarkAt = world.time;
        }
      }
    }
  } else if (!bestZ) {
    bb.lastFocusId = null;
  }
}

function refreshClaimsAndSquad(world, bb) {
  const c = bb.claims;
  c.rescueCivs.clear();
  c.escortCivs.clear();
  c.coverSlots.clear();
  c.downed.clear();
  c.grates.clear();
  c.turrets.clear();
  c.resupplyAllies.clear();
  c.crates.clear();
  c.barricades.clear();
  c.repairTowers.clear();
  c.repairTank = false;
  c.escortAllies.clear();
  c.vipGuards.clear();

  bb.sectorCount.north = 0;
  bb.sectorCount.west = 0;
  bb.sectorCount.east = 0;
  bb.sectorCount.south = 0;
  bb.downedAllies.length = 0;
  bb.lowAmmoAllies.length = 0;
  bb.livingMedCount = 0;
  bb.livingHealthyMedCount = 0;
  bb.livingIngCount = 0;
  bb.livingSgt = null;
  bb.activeVip = null;
  bb.specialistToEscort = null;

  let hasVipFlag = false;
  let bestVip = null;
  let bestVipRank = -1;
  let fallbackVip = null;
  let fallbackVipRank = -1;

  const midZ = (world?.mapDef?.defenseLines?.length > 0) ? (getCurrentDefenseZ(world) + 2.0) : 14.5;
  for (let i = 0; i < world.soldiers.length; i++) {
    const s = world.soldiers[i];
    if (s.isVIP !== undefined) hasVipFlag = true;
    if (!s.alive) continue;
    if (s.downed || s.pinnedBy) {
      if (!s.isElevated) {
        bb.downedAllies.push(s);
        if (s.draggedBy) c.downed.add(s.id);
      }
      continue;
    }
    if (!s.isElevated && s.maxAmmo > 0 && s.ammo < s.maxAmmo * 0.25) {
      bb.lowAmmoAllies.push(s);
    }
    if (s.draggingId) c.downed.add(s.draggingId);
    const sRank = s.rank ?? (s.role === 'SGT' ? 5 : s.role === 'TAC' ? 4 : 1);
    if (!s.isElevated) {
      if (s.isVIP && sRank > bestVipRank) {
        bestVipRank = sRank;
        bestVip = s;
      } else if ((s.role === 'SGT' || s.role === 'TAC') && sRank > fallbackVipRank) {
        fallbackVipRank = sRank;
        fallbackVip = s;
      }
    }
    if (s.role === 'MED' && !s.isElevated) {
      bb.livingMedCount++;
      const hpR = s.maxHp > 0 ? s.hp / s.maxHp : 1;
      if (hpR > 0.35 && !s.panic) bb.livingHealthyMedCount++;
    }
    if (s.role === 'ING' && !s.isElevated) bb.livingIngCount++;
    if (s.role === 'SGT' && !bb.livingSgt) bb.livingSgt = s;

    if (!s.isElevated) {
      const sec = getSector(s.x, s.z, midZ);
      bb.sectorCount[sec]++;
    }
    if (s.coverSlotId) {
      c.coverSlots.set(s.coverSlotId, s.id);
    }
    const o = s.order;
    if (!o) continue;
    if (o.type === 'rescueCiv' && o.targetId) c.rescueCivs.set(o.targetId, s.id);
    else if (o.type === 'escortCiv' && o.targetId) c.escortCivs.set(o.targetId, s.id);
    else if (o.type === 'revive' && o.targetId) {
      c.downed.add(o.targetId);
      if (!bb.specialistToEscort && !s.isElevated) bb.specialistToEscort = s;
    } else if (o.type === 'weld' && o.targetId) {
      c.grates.add(o.targetId);
      if (s.role === 'ING') bb.specialistToEscort = s;
    } else if (o.type === 'power') {
      if (!bb.specialistToEscort || s.role === 'ING') bb.specialistToEscort = s;
    } else if (o.type === 'repairTower' && o.targetId) {
      c.repairTowers.add(o.targetId);
      if (s.role === 'ING') bb.specialistToEscort = s;
    } else if (o.type === 'repairTank') {
      c.repairTank = true;
      if (s.role === 'ING') bb.specialistToEscort = s;
    } else if (o.type === 'barricade' && o.targetId) {
      c.barricades.add(o.targetId);
    } else if (o.type === 'reloadTurret' && o.targetId) {
      c.turrets.add(o.targetId);
      if (o.crateId) c.crates.add(o.crateId);
    } else if (o.type === 'resupplyAlly' && o.targetId) {
      c.resupplyAllies.set(o.targetId, s.id);
      if (o.crateId) c.crates.add(o.crateId);
    } else if (o.type === 'resupplySelf' && o.crateId) {
      c.crates.add(o.crateId);
    } else if (o.type === 'escortAlly' && o.targetId) {
      c.escortAllies.add(o.targetId);
    } else if (o.type === 'protectVip') {
      c.vipGuards.add(s.id);
    }
  }
  bb.activeVip = hasVipFlag ? bestVip : fallbackVip;

  bb.activeCivs.length = 0;
  for (let i = 0; i < world.civilians.length; i++) {
    const cv = world.civilians[i];
    if (cv.alive && !cv.saved) bb.activeCivs.push(cv);
  }
}

export function buildSquadBlackboard(world, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET, sepGrid = null) {
  let bb = blackboardCache.get(world);
  if (!bb) {
    bb = createBlackboard();
    blackboardCache.set(world, bb);
  }

  const curMapId = world.mapId || world.mapDef?.id || 'encrucijada';
  if (bb.lastMapId !== curMapId) {
    bb.lastMapId = curMapId;
    bb.barricadeSig = -1;
    bb.lastRefresh = -999;
    bb.slotAssignTime.clear();
    bb.nextShiftTime.clear();
  }

  bb.sepBuckets = sepBuckets;
  bb.SEP_RES = SEP_RES;
  bb.SEP_CELL = SEP_CELL;
  bb.SEP_OFFSET = SEP_OFFSET;
  bb.sepGrid = sepGrid;

  // Handle level retry / clock reset cleanly
  if (world.time < bb.lastTickTime) {
    bb.lastRefresh = -999;
    bb.lastGlobalBark = -999;
    bb.hazmatWarnedAt = -99;
    bb.lastFocusBarkAt = -99;
    bb.lastFocusId = null;
    bb.slotAssignTime.clear();
    bb.nextShiftTime.clear();
  }

  // Per-tick cheap resets + zombieById index for O(1) target caching + focusTarget
  if (world.time !== bb.lastTickTime) {
    bb.lastTickTime = world.time;
    bb.incomingDmg.clear();
    bb.zombieById.clear();
    for (let i = 0; i < world.zombies.length; i++) {
      const z = world.zombies[i];
      if (z.alive) bb.zombieById.set(z.id, z);
    }
    refreshClaimsAndSquad(world, bb);
    updateFocusTarget(world, bb);
  }

  // Rebuild cover slots only when barricade signature / map / zone changes
  const sig = getBarricadeSig(world);
  if (sig !== bb.barricadeSig || bb.coverSlots.length === 0) {
    bb.barricadeSig = sig;
    rebuildCoverSlots(world, bb);
  }

  // Refresh threat pressure field ~4.5 Hz (every 0.22s)
  if (world.time - bb.lastRefresh >= 0.22) {
    bb.lastRefresh = world.time;
    const midZ = (world?.mapDef?.defenseLines?.length > 0) ? (getCurrentDefenseZ(world) + 2.0) : 14.5;
    const res = sepGrid ? sepGrid.res : SEP_RES;
    const minX = sepGrid ? sepGrid.minX : -SEP_OFFSET;
    const minZ = sepGrid ? sepGrid.minZ : -SEP_OFFSET;
    const cellX = sepGrid ? sepGrid.cellX : SEP_CELL;
    const cellZ = sepGrid ? sepGrid.cellZ : SEP_CELL;
    let north = 0, west = 0, east = 0, south = 0;
    let sumX = 0, sumZ = 0, total = 0;
    const totalCells = res * res;
    for (let i = 0; i < totalCells; i++) {
      const cell = sepBuckets[i];
      const cnt = cell.length;
      if (cnt === 0) continue;
      const gx = i % res;
      const gz = (i - gx) / res;
      const cx = minX + (gx + 0.5) * cellX;
      const cz = minZ + (gz + 0.5) * cellZ;
      sumX += cx * cnt;
      sumZ += cz * cnt;
      total += cnt;
      if (cx < -8.0) west += cnt;
      else if (cx > 8.0) east += cnt;
      else if (cz >= midZ) south += cnt;
      else north += cnt;
    }
    bb.sectorPressure.north = north;
    bb.sectorPressure.west = west;
    bb.sectorPressure.east = east;
    bb.sectorPressure.south = south;
    bb.totalThreats = total;
    if (total > 0) {
      bb.threatX = sumX / total;
      bb.threatZ = sumZ / total;
    } else {
      bb.threatX = 0;
      bb.threatZ = getMapBounds(world).minZ + 18;
    }
  }

  return bb;
}

export function commitIncomingDamage(bb, zm, dmg) {
  if (!bb || !zm || zm.numId === undefined) return;
  const prev = bb.incomingDmg.get(zm.numId) || 0;
  bb.incomingDmg.set(zm.numId, prev + dmg);
}

export function tryContextualBark(world, s, key, tone, ttl, priority, bb, minGlobalGap = 2.6) {
  if (!s || !s.alive || s.downed || s.pinnedBy || s.barkCooldown > 0) return false;
  const lines = BARKS[key];
  if (!lines || lines.length === 0) return false;
  const lastG = bb ? bb.lastGlobalBark : -99;
  if (priority < 4 && (world.time - lastG) < minGlobalGap) return false;
  pushBubble(world, s, pick(lines), tone, ttl, priority);
  s.barkCooldown = priority >= 3 ? 6.5 : 8.5;
  if (bb) bb.lastGlobalBark = world.time;
  return true;
}

function queryLocalZombieDanger(x, z, radius, bb) {
  const { sepBuckets, sepGrid, SEP_RES, SEP_CELL, SEP_OFFSET } = bb;
  if (!sepBuckets) return { count: 0, minDist2: 9999 };
  const r2 = radius * radius;
  const res = sepGrid ? sepGrid.res : SEP_RES;
  const minX = sepGrid ? sepGrid.minX : -SEP_OFFSET;
  const minZ = sepGrid ? sepGrid.minZ : -SEP_OFFSET;
  const cellX = sepGrid ? sepGrid.cellX : SEP_CELL;
  const cellZ = sepGrid ? sepGrid.cellZ : SEP_CELL;
  const gx0 = clamp(Math.floor((x - radius - minX) / cellX), 0, res - 1);
  const gx1 = clamp(Math.floor((x + radius - minX) / cellX), 0, res - 1);
  const gz0 = clamp(Math.floor((z - radius - minZ) / cellZ), 0, res - 1);
  const gz1 = clamp(Math.floor((z + radius - minZ) / cellZ), 0, res - 1);
  let count = 0;
  let minDist2 = 9999;
  for (let gz = gz0; gz <= gz1; gz++) {
    const row = gz * res;
    for (let gx = gx0; gx <= gx1; gx++) {
      const cell = sepBuckets[row + gx];
      for (let i = 0; i < cell.length; i++) {
        const zm = cell[i];
        if (!zm.alive) continue;
        const d2 = dist2(x, z, zm.x, zm.z);
        if (d2 < r2) {
          count++;
          if (d2 < minDist2) minDist2 = d2;
        }
      }
    }
  }
  return { count, minDist2 };
}

const nearestThreatOut = { found: false, x: 0, z: 0, dist2: 9999 };
export function queryNearestThreatToPoint(x, z, radius, bb) {
  nearestThreatOut.found = false;
  nearestThreatOut.x = bb ? bb.threatX : 0;
  nearestThreatOut.z = bb ? bb.threatZ : -16;
  nearestThreatOut.dist2 = 9999;
  const { sepBuckets, sepGrid, SEP_RES, SEP_CELL, SEP_OFFSET } = bb || {};
  if (!sepBuckets) return nearestThreatOut;
  const r2 = radius * radius;
  const res = sepGrid ? sepGrid.res : SEP_RES;
  const minX = sepGrid ? sepGrid.minX : -SEP_OFFSET;
  const minZ = sepGrid ? sepGrid.minZ : -SEP_OFFSET;
  const cellX = sepGrid ? sepGrid.cellX : SEP_CELL;
  const cellZ = sepGrid ? sepGrid.cellZ : SEP_CELL;
  const gx0 = clamp(Math.floor((x - radius - minX) / cellX), 0, res - 1);
  const gx1 = clamp(Math.floor((x + radius - minX) / cellX), 0, res - 1);
  const gz0 = clamp(Math.floor((z - radius - minZ) / cellZ), 0, res - 1);
  const gz1 = clamp(Math.floor((z + radius - minZ) / cellZ), 0, res - 1);
  for (let gz = gz0; gz <= gz1; gz++) {
    const row = gz * res;
    for (let gx = gx0; gx <= gx1; gx++) {
      const cell = sepBuckets[row + gx];
      for (let i = 0; i < cell.length; i++) {
        const zm = cell[i];
        if (!zm.alive || zm.fused) continue;
        const d2 = dist2(x, z, zm.x, zm.z);
        if (d2 < r2 && d2 < nearestThreatOut.dist2) {
          nearestThreatOut.found = true;
          nearestThreatOut.x = zm.x;
          nearestThreatOut.z = zm.z;
          nearestThreatOut.dist2 = d2;
        }
      }
    }
  }
  return nearestThreatOut;
}

function isNearFire(world, x, z, pad = 2.6) {
  return isNearHazard(world, x, z, pad);
}

function countAlliesNear(world, excludeId, x, z, rad = 2.8) {
  const r2 = rad * rad;
  let cnt = 0;
  for (let i = 0; i < world.soldiers.length; i++) {
    const o = world.soldiers[i];
    if (!o.alive || o.isElevated || o.id === excludeId) continue;
    if (dist2(x, z, o.x, o.z) < r2) cnt++;
  }
  return cnt;
}

function findUnderdefendedHighPressureSector(bb) {
  const secs = ['north', 'west', 'east', 'south'];
  let bestSec = null;
  let bestP = 5;
  for (let i = 0; i < secs.length; i++) {
    const k = secs[i];
    const p = bb.sectorPressure[k] || 0;
    const u = bb.sectorCount[k] || 0;
    if (p > 5 && u < 2 && p > bestP) {
      bestP = p;
      bestSec = k;
    }
  }
  return bestSec;
}

function pickBestCoverSlot(world, s, bb, preferRear = false, preferSector = null) {
  const slots = bb.coverSlots;
  if (!slots || slots.length === 0) return null;

  const persona = s.persona || { bravery: 0.5, coverPref: 0.5, rescueAffinity: 0.5, flankBias: 0.5 };
  const focus = bb.focusTargetObj && bb.focusTargetObj.alive ? bb.focusTargetObj : null;
  const tx = focus ? focus.x : bb.threatX;
  const tz = focus ? focus.z : bb.threatZ;
  const totalT = Math.max(1, bb.totalThreats);
  const urgentSector = preferSector || findUnderdefendedHighPressureSector(bb);
  const curSlotAge = s.coverSlotId ? (world.time - (bb.slotAssignTime.get(s.coverSlotId) ?? world.time)) : 0;
  const bounds = getMapBounds(world);
  const hasLines = Boolean(world?.mapDef?.defenseLines?.length > 0);
  const defZ = getCurrentDefenseZ(world);
  const distNorm = (bounds.maxZ - bounds.minZ) > 80 ? 50 : 36;

  let topCount = 0;
  for (let i = 0; i < TOP_SLOTS; i++) {
    topSlotRefs[i] = null;
    topSlotScores[i] = -999;
  }

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    const claimedBy = bb.claims.coverSlots.get(slot.id);
    if (claimedBy && claimedBy !== s.id) continue;

    // Danger check (fires, fusion vortexes, thrown rocks, acid, burning vehicles)
    if (isNearFire(world, slot.x, slot.z, 2.0)) continue;
    const zCheck = queryLocalZombieDanger(slot.x, slot.z, 5.2, bb);
    let dangerPen = 0;
    if (zCheck.count >= 4) dangerPen = 0.55;
    else if (zCheck.count >= 2) dangerPen = 0.25;
    else if (zCheck.minDist2 < 3.6 * 3.6) dangerPen = 0.35;

    // Crowding penalty so soldiers fan out dynamically
    const allyCnt = countAlliesNear(world, s.id, slot.x, slot.z, 2.8);
    const crowdPen = allyCnt >= 2 ? 0.16 : (allyCnt === 1 ? 0.04 : 0);

    // Directional protection against threat / focus target
    const dxT = tx - slot.x;
    const dzT = tz - slot.z;
    const dT = Math.hypot(dxT, dzT) || 1;
    const dotProt = (slot.faceX * (dxT / dT)) + (slot.faceZ * (dzT / dT));
    let score = 0.24 + clamp(dotProt, -0.4, 1.0) * 0.16 - dangerPen - crowdPen;

    // Extra preference for concrete / bunker walls on contested lines
    if (slot.coverKind === 'concrete' || slot.coverKind === 'bunker') score += 0.08;

    // Map 2 active defense line discipline (stay behind or on current zone line!)
    if (hasLines) {
      if ((world.currentZone || 0) > 0 && slot.z < defZ - 5.5) score -= 0.55;
      else if (slot.z >= defZ - 1.5 && slot.z <= defZ + 11.0) score += 0.18;
      else if (slot.z > defZ + 18.0 && !preferRear) score -= 0.14;
    }

    // Distance from soldier (responsive shifts without locking at spawn)
    const dSelf = Math.hypot(slot.x - s.x, slot.z - s.z);
    score += clamp(1 - dSelf / distNorm, 0, 1) * 0.11;

    // Sector pressure balance (pull squad toward underdefended active fronts)
    const secPressure = bb.sectorPressure[slot.sector] / totalT;
    const secUnits = bb.sectorCount[slot.sector];
    if (urgentSector && slot.sector === urgentSector) score += 0.19;
    else if (s.assignedSector === slot.sector) score += 0.05;
    score += clamp(secPressure * 0.22 - Math.max(0, secUnits - 2) * 0.065, -0.20, 0.20);

    // Encourage dynamic forward push into choke lanes when threats are present
    const fwdZ = hasLines ? (defZ - 1.5) : 11.2;
    if (!preferRear && bb.totalThreats > 0 && (!hasLines || (world.currentZone || 0) === 0) && slot.z < fwdZ && zCheck.minDist2 > 4.2 * 4.2) {
      if (s.role === 'PYRO') score += clamp(1 - Math.abs(dT - 7.5) / 14, 0, 1) * 0.22;
      else if (s.role === 'FUS' || s.role === 'TAC' || s.role === 'HVY') score += 0.08;
    }

    // Role & persona preferences
    if (s.role === 'MG') {
      if (Math.abs(slot.x) < 10.5) score += 0.09;
      if (slot.kind === 'barricade') score += 0.08;
      if (slot.kind === 'flank') score -= 0.06;
    } else if (s.role === 'TAC') {
      if (slot.kind === 'flank') score += 0.15;
      else if (slot.kind === 'vehicle') score += 0.06;
    } else if (s.role === 'HVY') {
      if (Math.abs(slot.x) < 11.5) score += 0.09;
      if (slot.kind === 'barricade' || slot.kind === 'corner') score += 0.07;
    } else if (s.role === 'PYRO') {
      if (slot.kind === 'flank' || slot.kind === 'corner') score += 0.12;
      if (slot.z < defZ - 2.0) score += 0.08;
    } else if (s.role === 'EXO') {
      if (Math.abs(slot.x) < 10.0) score += 0.10;
      if (slot.kind === 'barricade' || slot.kind === 'corner') score += 0.06;
    } else if (s.role === 'SGT') {
      if (Math.abs(slot.x) < 9.5 && slot.z >= defZ - 7.0 && slot.z <= defZ + 4.0) score += 0.11;
    } else if (s.role === 'MED' || s.role === 'ING') {
      if (slot.z >= defZ - 2.0 && slot.z <= defZ + 8.0) score += 0.09;
    } else if (s.role === 'FUS') {
      if (slot.kind === 'barricade' || slot.kind === 'corner' || slot.kind === 'flank') score += 0.06;
    }

    if (slot.kind === 'barricade' || slot.kind === 'vehicle') score += (persona.coverPref - 0.5) * 0.10;
    if (slot.kind === 'flank') score += (persona.flankBias - 0.5) * 0.14;

    // Rearward preference when retreating
    if (preferRear) {
      score += clamp((slot.z - s.z) * 0.06, -0.25, 0.35);
      if (bb.livingSgt && dist2(slot.x, slot.z, bb.livingSgt.x, bb.livingSgt.z) < 12 * 12) {
        score += 0.14;
      }
      if (zCheck.minDist2 > 6.5 * 6.5) score += 0.18;
    }

    // Small retention bonus (0.04) dropped and lightly penalized when stale so soldiers keep repositioning
    if (s.coverSlotId === slot.id) {
      const lowThreat = world.phase === 'prep' || bb.totalThreats <= 3;
      const stale = (!s.targetId && bb.totalThreats > 0 && curSlotAge > 3.5) || (lowThreat && curSlotAge > 4.2) || curSlotAge > 9.5;
      if (stale) score -= lowThreat ? 0.22 : 0.14;
      else if (curSlotAge < 8.0) score += 0.04;
    }

    // Insert into top-5 list
    if (topCount < TOP_SLOTS || score > topSlotScores[TOP_SLOTS - 1]) {
      let pos = Math.min(topCount, TOP_SLOTS - 1);
      while (pos > 0 && score > topSlotScores[pos - 1]) {
        topSlotRefs[pos] = topSlotRefs[pos - 1];
        topSlotScores[pos] = topSlotScores[pos - 1];
        pos--;
      }
      topSlotRefs[pos] = slot;
      topSlotScores[pos] = score;
      if (topCount < TOP_SLOTS) topCount++;
    }
  }

  // Only run hasLineOfSight on top-5 candidates
  let bestSlot = null;
  let bestFinal = -999;
  for (let i = 0; i < topCount; i++) {
    const slot = topSlotRefs[i];
    if (!slot) continue;
    let finalScore = topSlotScores[i];
    if (hasLineOfSight(world, slot.x, slot.z, tx, tz)) {
      finalScore += preferRear ? 0.06 : 0.19;
    } else if (!preferRear) {
      finalScore -= 0.08;
    }
    if (finalScore > bestFinal) {
      bestFinal = finalScore;
      bestSlot = slot;
    }
  }

  return bestSlot ? { slot: bestSlot, score: clamp(bestFinal, 0.2, 0.80) } : null;
}

function mirrorPlayerOrderIntent(world, s) {
  const o = s.order;
  if (!o) return;
  if (o.type === 'move') {
    s.intent = 'patrol';
    s.intentGoalX = o.x ?? null;
    s.intentGoalZ = o.z ?? null;
    s.intentTone = 'cover';
  } else if (o.type === 'revive' || o.type === 'healMedbay') {
    s.intent = o.type === 'healMedbay' ? 'healMedbay' : 'revive';
    s.intentGoalX = o.x ?? null;
    s.intentGoalZ = o.z ?? null;
    s.intentTone = 'rescue';
  } else if (o.type === 'retreatZone') {
    s.intent = 'retreat';
    s.intentGoalX = o.x ?? null;
    s.intentGoalZ = o.z ?? null;
    s.intentTone = 'retreat';
  } else if (o.type === 'weld' || o.type === 'power' || o.type === 'barricade' || o.type === 'repairTower' || o.type === 'repairTank') {
    s.intent = o.type;
    s.intentGoalX = o.x ?? null;
    s.intentGoalZ = o.z ?? null;
    s.intentTone = 'support';
  } else if (o.type === 'reloadTurret') {
    s.intent = 'reload';
    s.intentGoalX = o.x ?? null;
    s.intentGoalZ = o.z ?? null;
    s.intentTone = 'support';
  } else if (o.type === 'resupplyAlly') {
    s.intent = 'resupplyAlly';
    s.intentGoalX = o.x ?? null;
    s.intentGoalZ = o.z ?? null;
    s.intentTone = 'support';
  } else if (o.type === 'resupplySelf') {
    const fob = getFobDepot(world);
    s.intent = 'resupply';
    s.intentGoalX = fob.x;
    s.intentGoalZ = fob.z;
    s.intentTone = 'support';
  }
}

function findBestGroundCrate(world, x, z, bb, ownCrateId = null) {
  const crates = world.cratesOnGround;
  if (!crates || crates.length === 0) return null;
  let best = null;
  let bestD2 = Infinity;
  let fallback = null;
  let fallbackD2 = Infinity;
  for (let i = 0; i < crates.length; i++) {
    const cr = crates[i];
    if (!cr) continue;
    const d2 = dist2(x, z, cr.x, cr.z);
    if (d2 < fallbackD2) { fallbackD2 = d2; fallback = cr; }
    const claimed = bb?.claims?.crates?.has(cr.id) && cr.id !== ownCrateId;
    if (!claimed && d2 < bestD2) { bestD2 = d2; best = cr; }
  }
  return best || fallback;
}

function findNearestAmmoTargetForSelf(world, s, bb, fob) {
  let bestX = fob.x - 1.5;
  let bestZ = fob.z - 1.0;
  let bestD2 = dist2(s.x, s.z, bestX, bestZ);
  let bestCrateId = null;

  const cr = findBestGroundCrate(world, s.x, s.z, bb, s.order?.crateId || null);
  if (cr) {
    const cd2 = dist2(s.x, s.z, cr.x, cr.z);
    if (cd2 < bestD2) {
      bestD2 = cd2;
      bestX = cr.x;
      bestZ = cr.z;
      bestCrateId = cr.id;
    }
  }

  for (let i = 0; i < world.soldiers.length; i++) {
    const o = world.soldiers[i];
    if (!o.alive || o.downed || o.pinnedBy || o.isElevated || !o.carryingCrate || o.id === s.id) continue;
    if (o.ammoResupplyTargetId !== s.id && !(o.order?.type === 'resupplyAlly' && o.order.targetId === s.id)) continue;
    const od2 = dist2(s.x, s.z, o.x, o.z);
    if (od2 < bestD2) {
      bestD2 = od2;
      bestX = o.x;
      bestZ = o.z;
      bestCrateId = null;
    }
  }
  return { x: bestX, z: bestZ, crateId: bestCrateId };
}

function updateSoldierPosture(world, s, nearDangerDist, bb) {
  const prev = s.posture || 'stand';
  if ((s.stunTimer || 0) > 0 || s.downed || s.pinnedBy) {
    s.posture = 'prone';
    return;
  }
  const moving = Math.hypot(s.vx || 0, s.vz || 0) > 0.35;
  const sup = s.suppression || 0;
  let next = 'stand';
  if (s.isElevated) {
    next = (sup > 0.45 || s.reloadTimer > 0) ? 'crouch' : 'stand';
  } else if ((sup > 0.58 || (s.hp < s.maxHp * 0.42 && nearDangerDist < 12)) && nearDangerDist >= 4.2) {
    next = 'prone';
  } else if (nearDangerDist < 4.2) {
    next = 'stand';
  } else if ((s.inCover && !moving) || s.reloadTimer > 0 || sup > 0.25) {
    next = 'crouch';
  }
  s.posture = next;
  if (next !== prev && !s.isElevated && (next === 'prone' || next === 'crouch') && Math.random() < (next === 'prone' ? 0.35 : 0.08)) {
    tryContextualBark(world, s, next, next === 'prone' ? 'amber' : 'white', 1.8, 1, bb, 7.5);
  }
}

export function evaluateSoldierBrain(world, s, dt, bb) {
  s.decisionTimer = Math.max(0, (s.decisionTimer ?? 0) - dt);
  s.decisionLock = Math.max(0, (s.decisionLock ?? 0) - dt);
  s.emergencyCooldown = Math.max(0, (s.emergencyCooldown ?? 0) - dt);

  if ((s.stunTimer || 0) > 0 || s.downed || s.pinnedBy) {
    s.posture = 'prone';
    return;
  }

  // Active radio airstrike call keeps the officer kneeling cleanly
  if ((s.airstrikeCallTimer || 0) > 0) {
    s.posture = 'crouch';
    s.intent = 'support';
    s.intentGoalX = s.airstrikeTargetX ?? null;
    s.intentGoalZ = s.airstrikeTargetZ ?? null;
    s.intentTone = 'support';
    return;
  }

  // Active ally drag owns movement in ai.js until completed or interrupted
  if (s.draggingId) {
    s.posture = 'crouch';
    s.intent = 'revive';
    s.intentTone = 'rescue';
    return;
  }

  const hpRatio = s.maxHp > 0 ? (s.hp / s.maxHp) : 1;
  if (!s.isElevated) {
    if (hpRatio < 0.50) s.lowHpRetreat = true;
    else if (hpRatio >= 0.55) s.lowHpRetreat = false;
  }

  const nearDanger = s.isElevated ? { count: 0, minDist2: 9999 } : queryLocalZombieDanger(s.x, s.z, 12.5, bb);
  const nearDangerDist = Math.sqrt(nearDanger.minDist2);
  updateSoldierPosture(world, s, nearDangerDist, bb);

  // Elevated snipers hold rooftop posts; only keep targeting/aim metadata fresh
  if (s.isElevated) {
    s.intent = 'hold';
    s.intentGoalX = null;
    s.intentGoalZ = null;
    s.intentTone = 'cover';
    return;
  }

  // Respect explicit hold stance
  if (s.stance === 'hold') {
    s.intent = 'hold';
    s.intentGoalX = null;
    s.intentGoalZ = null;
    s.intentTone = 'cover';
    return;
  }

  // Respect player right-click orders until finished or cancelled
  if (s.order && s.order.source === 'player') {
    mirrorPlayerOrderIntent(world, s);
    return;
  }

  const midZ = (world?.mapDef?.defenseLines?.length > 0) ? (getCurrentDefenseZ(world) + 2.0) : 14.5;
  const inHazard = isNearHazard(world, s.x, s.z, 1.5);
  const crowded = countAlliesNear(world, s.id, s.x, s.z, 2.6) >= 2;
  const focusObj = bb.focusTargetObj && bb.focusTargetObj.alive ? bb.focusTargetObj : null;
  const noLoS = !focusObj
    ? (bb.totalThreats > 0 && !hasLineOfSight(world, s.x, s.z, bb.threatX, bb.threatZ))
    : !hasLineOfSight(world, s.x, s.z, focusObj.x, focusObj.z);
  const urgentSector = findUnderdefendedHighPressureSector(bb);
  const needSectorShift = Boolean(urgentSector && getSector(s.x, s.z, midZ) !== urgentSector && !s.order);

  let hasFreeDowned = false;
  for (let i = 0; i < bb.downedAllies.length; i++) {
    const da = bb.downedAllies[i];
    if (!da.pinnedBy && !da.draggedBy) { hasFreeDowned = true; break; }
  }

  // Critical emergencies bypass decisionTimer & decisionLock (throttled via emergencyCooldown)
  const isCriticalEmergency = s.emergencyCooldown <= 0 && (
    inHazard ||
    (nearDangerDist < 4.2 && s.intent !== 'retreat' && !(s.ammo <= 0 && s.order?.type === 'resupplySelf')) ||
    (s.panic && s.intent !== 'retreat' && !(s.ammo <= 0 && s.order?.type === 'resupplySelf')) ||
    (s.ammo < 12 && s.order?.type !== 'resupplySelf') ||
    (s.lowHpRetreat && s.intent !== 'healMedbay' && s.intent !== 'retreat' && !(s.ammo <= 0 && s.order?.type === 'resupplySelf')) ||
    (hpRatio < 0.30 && s.order?.type !== 'healMedbay' && !s.order?.lowHp) ||
    (hasFreeDowned && s.role === 'MED' && !s.lowHpRetreat && s.order?.type !== 'revive')
  );

  const shouldShiftCover = !s.order && s.emergencyCooldown <= 0 && (crowded || noLoS || needSectorShift);
  if (s.decisionTimer > 0 && !isCriticalEmergency && !shouldShiftCover) return;
  s.decisionTimer = randRange(0.22, 0.38);
  if (isCriticalEmergency) s.emergencyCooldown = 0.30;
  else if (shouldShiftCover) s.emergencyCooldown = 0.65;

  // Let high-commitment active orders finish unless a critical emergency strikes
  const curOrder = s.order;
  if (curOrder && !isCriticalEmergency) {
    if (
      curOrder.type === 'retreatZone' ||
      curOrder.type === 'healMedbay' ||
      curOrder.type === 'reloadTurret' ||
      curOrder.type === 'resupplyAlly' ||
      curOrder.type === 'revive' ||
      curOrder.type === 'power' ||
      curOrder.type === 'weld' ||
      curOrder.type === 'repairTower' ||
      curOrder.type === 'repairTank' ||
      curOrder.type === 'rescueCiv' ||
      curOrder.type === 'resupplySelf' ||
      (curOrder.type === 'retreat' && curOrder.lowHp)
    ) {
      // Refresh goal coordinates for tactical overlay
      if (curOrder.type === 'rescueCiv') {
        const cv = bb.activeCivs.find((c) => c.id === curOrder.targetId);
        if (cv) { s.intentGoalX = cv.x; s.intentGoalZ = cv.z; }
      } else if (curOrder.type === 'repairTank' && world.tank?.active) {
        s.intentGoalX = world.tank.x;
        s.intentGoalZ = world.tank.z;
      } else if (curOrder.type === 'revive') {
        const da = bb.downedAllies.find((d) => d.id === curOrder.targetId);
        if (da) { s.intentGoalX = da.x; s.intentGoalZ = da.z; }
      } else if (curOrder.type === 'resupplyAlly') {
        const al = world.soldiers.find((o) => o.id === curOrder.targetId);
        if (al) { s.intentGoalX = al.x; s.intentGoalZ = al.z; }
      }
      return;
    }
  }

  const persona = s.persona || { bravery: 0.5, coverPref: 0.5, rescueAffinity: 0.5, flankBias: 0.5 };
  let bestScore = -1;
  let bestIntent = 'hold';
  let bestOrder = null;
  let bestGoalX = null;
  let bestGoalZ = null;
  let bestTone = 'cover';
  let bestSlotId = s.coverSlotId;
  let bestBark = null;
  let currentScore = 0;

  const consider = (intent, score, order, gx, gz, tone, slotId = null, bark = null) => {
    if (s.intent === intent) currentScore = Math.max(currentScore, score);
    if (score > bestScore) {
      bestScore = score;
      bestIntent = intent;
      bestOrder = order;
      bestGoalX = gx;
      bestGoalZ = gz;
      bestTone = tone;
      bestSlotId = slotId;
      bestBark = bark;
    }
  };

  const bounds = getMapBounds(world);
  const fob = getFobDepot(world);
  const medZone = getMedZone(world);
  const gen = getGenerator(world);
  const defZ = getCurrentDefenseZ(world);
  const southSafe = Number.isFinite(bounds.canalZ) ? bounds.canalZ - 2.5 : bounds.maxZ - 8;

  // 1) Survival / Retreat (also escape fusion vortexes / incoming rocks / burning cars)
  let retreatScore = 0;
  if (s.panic) {
    retreatScore = 0.94;
  } else if (inHazard) {
    retreatScore = 0.89;
  } else if (nearDangerDist < 5.5) {
    retreatScore = 0.58 + (1 - nearDangerDist / 5.5) * 0.32 - persona.bravery * 0.14;
    if ((s.role === 'MG' || s.role === 'PYRO' || s.role === 'HVY') && hpRatio > 0.5 && nearDangerDist > 4.0) {
      retreatScore -= 0.14;
    }
  }
  if (hpRatio < 0.40) {
    retreatScore = Math.max(retreatScore, 0.56) + (nearDangerDist < 9.0 ? 0.24 : 0.12);
  }
  if (retreatScore > 0.42) {
    const rear = pickBestCoverSlot(world, s, bb, true);
    const rx = rear ? rear.slot.x : clamp(s.homeX, -9, 9);
    const rz = rear ? rear.slot.z : clamp(Math.max(s.z + 6.5, defZ + 2.5), bounds.minZ + 10, southSafe);
    const rSlot = rear ? rear.slot.id : null;
    consider(
      'retreat',
      clamp(retreatScore, 0, 0.95),
      { type: 'retreat', slotId: rSlot, x: rx, z: rz, source: 'ai' },
      rx,
      rz,
      'retreat',
      rSlot,
      hpRatio < 0.35 ? { key: 'lowHpRetreat', tone: 'red', prio: 3 } : { key: 'retreat', tone: 'amber', prio: 2 }
    );
  }

  // 1b) Low-HP Retreat (< 50% HP, urgent < 30%): seek medbay -> living MED -> FOB medZone/rear cover
  if (s.lowHpRetreat || (hpRatio < 0.55 && world.medbays && world.medbays.length > 0 && !s.panic)) {
    const urgent = hpRatio < 0.30;
    let bestMed = null;
    let bestMedD2 = Infinity;
    const medbays = world.medbays || [];
    for (let i = 0; i < medbays.length; i++) {
      const m = medbays[i];
      if (!m || (m.hp !== undefined && m.hp <= 0)) continue;
      if (isNearHazard(world, m.x, m.z, 1.0)) continue;
      const mdanger = queryLocalZombieDanger(m.x, m.z, 5.5, bb);
      if (mdanger.count >= 6) continue;
      const d2 = dist2(s.x, s.z, m.x, m.z);
      if (d2 < bestMedD2) { bestMedD2 = d2; bestMed = m; }
    }
    if (bestMed) {
      const medScore = s.lowHpRetreat
        ? (urgent ? 0.97 : 0.91)
        : clamp(0.84 + (1 - hpRatio) * 0.12, 0.85, 0.90);
      consider(
        'healMedbay',
        medScore,
        { type: 'healMedbay', targetId: bestMed.id, x: bestMed.x, z: bestMed.z, lowHp: Boolean(s.lowHpRetreat), source: 'ai' },
        bestMed.x,
        bestMed.z,
        'rescue',
        null,
        s.lowHpRetreat ? { key: 'lowHpRetreat', tone: 'red', prio: 3 } : null
      );
    } else if (s.lowHpRetreat) {
      let targetMedAlly = null;
      if (s.role !== 'MED') {
        let bestMD2 = Infinity;
        for (let i = 0; i < world.soldiers.length; i++) {
          const o = world.soldiers[i];
          if (!o.alive || o.downed || o.isElevated || o.role !== 'MED' || o.id === s.id) continue;
          const d2 = dist2(s.x, s.z, o.x, o.z);
          if (d2 < bestMD2) { bestMD2 = d2; targetMedAlly = o; }
        }
      }
      let rx = medZone.x;
      let rz = medZone.z;
      let rSlot = null;
      if (targetMedAlly) {
        rx = clamp(targetMedAlly.x, bounds.minX + 3, bounds.maxX - 3);
        rz = clamp(targetMedAlly.z + 1.8, defZ + 1.5, southSafe);
      } else {
        const rear = pickBestCoverSlot(world, s, bb, true);
        if (rear && rear.slot.z >= defZ + 2.5 && dist2(rear.slot.x, rear.slot.z, medZone.x, medZone.z) < 12 * 12) {
          rx = rear.slot.x;
          rz = rear.slot.z;
          rSlot = rear.slot.id;
        } else {
          rx = clamp(medZone.x + ((hashShort(s.id) % 5) - 2) * 0.7, bounds.minX + 3, bounds.maxX - 3);
          rz = clamp(medZone.z + ((hashShort(s.id + 'z') % 3) - 1) * 0.6, defZ + 1.5, southSafe);
        }
      }
      consider(
        'retreat',
        urgent ? 0.96 : 0.90,
        { type: 'retreat', slotId: rSlot, x: rx, z: rz, lowHp: true, urgent, source: 'ai' },
        rx,
        rz,
        'retreat',
        rSlot,
        { key: 'lowHpRetreat', tone: 'red', prio: 3 }
      );
    }
  }

  // 2) Revive / Drag safe downed ally (devourers === 0; prefer MED, else healthy non-VIP ground soldier)
  const canRescueDowned = bb.downedAllies.length > 0 && !s.draggingId && (
    (s.role === 'MED' && hpRatio > 0.35 && !s.panic) ||
    (!s.isVIP && hpRatio > 0.45 && !s.lowHpRetreat && !s.panic)
  );
  if (canRescueDowned) {
    let bestAlly = null;
    let bestD2 = Infinity;
    for (let i = 0; i < bb.downedAllies.length; i++) {
      const a = bb.downedAllies[i];
      if (a.id === s.id) continue;
      if (a.pinnedBy) continue;
      if (a.draggedBy && a.draggedBy !== s.id) continue;
      const alreadyByOther = bb.claims.downed.has(a.id) && !(curOrder?.type === 'revive' && curOrder.targetId === a.id);
      if (alreadyByOther) continue;
      // Only send a rescuer when no zombie is actively chewing within 2.4m
      const devCheck = queryLocalZombieDanger(a.x, a.z, 2.4, bb);
      if (devCheck.count > 0) continue;
      const d2 = dist2(s.x, s.z, a.x, a.z);
      if (s.role !== 'MED' && bb.livingHealthyMedCount > 0 && d2 > 14.5 * 14.5) continue;
      if (d2 < bestD2) { bestD2 = d2; bestAlly = a; }
    }
    if (bestAlly) {
      const revScore = (s.role === 'MED' ? 0.98 : (bb.livingHealthyMedCount === 0 ? 0.92 : 0.88)) - clamp(Math.sqrt(bestD2) / 140, 0, 0.08);
      consider(
        'revive',
        revScore,
        { type: 'revive', targetId: bestAlly.id, x: bestAlly.x, z: bestAlly.z, source: 'ai' },
        bestAlly.x,
        bestAlly.z,
        'rescue',
        null,
        { key: 'dragAlly', tone: 'cyan', prio: 3 }
      );
    }
  }

  // 2b) VIP Protection: pull up to 2 healthy nearby guards (5-14m) to screen between VIP and nearest threat
  const vip = bb.activeVip;
  if (
    vip &&
    vip.alive &&
    !vip.downed &&
    vip.id !== s.id &&
    !s.isVIP &&
    !s.lowHpRetreat &&
    !s.panic &&
    !s.carryingCrate &&
    hpRatio >= 0.55 &&
    (s.role === 'FUS' || s.role === 'MG' || s.role === 'HVY' || s.role === 'PYRO' || s.role === 'EXO')
  ) {
    const alreadyGuarding = bb.claims.vipGuards.has(s.id);
    const otherGuards = bb.claims.vipGuards.size - (alreadyGuarding ? 1 : 0);
    if (otherGuards < 2) {
      const dVip = Math.hypot(vip.x - s.x, vip.z - s.z);
      if (dVip <= 14.5) {
        const threat = queryNearestThreatToPoint(vip.x, vip.z, 24.0, bb);
        const tx = threat.found ? threat.x : bb.threatX;
        const tz = threat.found ? threat.z : bb.threatZ;
        const vx = tx - vip.x;
        const vz = tz - vip.z;
        const vl = Math.hypot(vx, vz) || 1;
        // Slight lateral spread per guard id so two guards form a shield instead of overlapping
        const sideSign = (hashShort(s.id) & 1) === 0 ? 1 : -1;
        const perpX = -vz / vl;
        const perpZ = vx / vl;
        const guardPt = {
          x: clamp(vip.x + (vx / vl) * 3.1 + perpX * sideSign * 1.1, bounds.minX + 2.5, bounds.maxX - 2.5),
          z: clamp(vip.z + (vz / vl) * 3.1 + perpZ * sideSign * 1.1, bounds.minZ + 3.0, southSafe),
        };
        resolveObstaclePush(world, guardPt, 0.5);
        const inRing = dVip >= 4.5 && dVip <= 14.2;
        const threatClose = threat.found && threat.dist2 < 13 * 13;
        const vScore = clamp(
          0.69 + (inRing ? 0.10 : 0.03) + (threatClose ? 0.09 : 0) + (alreadyGuarding ? 0.06 : 0) - Math.max(0, dVip - 8) * 0.01,
          0.55,
          0.89
        );
        consider(
          'protectVip',
          vScore,
          { type: 'protectVip', targetId: vip.id, x: guardPt.x, z: guardPt.z, source: 'ai' },
          guardPt.x,
          guardPt.z,
          'support',
          null,
          { key: 'protectVip', tone: 'cyan', prio: 2 }
        );
      }
    }
  }

  // 3) Active civilian rescue & escort
  if (bb.activeCivs.length > 0 && !s.carryingCrate) {
    for (let i = 0; i < bb.activeCivs.length; i++) {
      const cv = bb.activeCivs[i];
      const dCiv = Math.hypot(cv.x - s.x, cv.z - s.z);
      if (!cv.escorted) {
        const claimOwner = bb.claims.rescueCivs.get(cv.id);
        if (claimOwner && claimOwner !== s.id) continue;
        // Let ING focus on power/grates when possible
        if (s.role === 'ING' && (!world.power.online || world.grates.some((g) => g.open))) continue;
        const civDanger = queryLocalZombieDanger(cv.x, cv.z, 6.0, bb).count;
        const roleBonus = (s.role === 'FUS' || s.role === 'TAC' || s.role === 'MED') ? 0.10 : (s.role === 'SGT' ? 0.04 : (s.role === 'MG' ? -0.10 : 0));
        const distScore = clamp(1 - dCiv / 48, 0.12, 1.0);
        const dangerPen = clamp(civDanger * 0.035 - persona.bravery * 0.06, 0, 0.16);
        const score = clamp(0.68 + distScore * 0.22 + roleBonus + persona.rescueAffinity * 0.08 - dangerPen, 0, 0.93);
        consider(
          'rescue',
          score,
          { type: 'rescueCiv', targetId: cv.id, x: cv.x, z: cv.z, source: 'ai' },
          cv.x,
          cv.z,
          'rescue',
          null,
          { key: 'rescueCiv', tone: 'cyan', prio: 2 }
        );
      } else {
        const escortOwner = bb.claims.escortCivs.get(cv.id);
        if (escortOwner && escortOwner !== s.id) continue;
        if (s.role === 'ING' || s.role === 'MG') continue;
        if (dCiv > 34) continue;
        const score = clamp(0.56 + clamp(1 - dCiv / 34, 0, 0.20) + persona.rescueAffinity * 0.06, 0, 0.78);
        consider(
          'escort',
          score,
          { type: 'escortCiv', targetId: cv.id, source: 'ai' },
          cv.x,
          cv.z,
          'rescue',
          null,
          { key: 'escortCiv', tone: 'cyan', prio: 2 }
        );
      }
    }
  }

  // 4) Engineer duties (power / weld / barricade) + backup power if no living ING
  if (s.role === 'ING' || (bb.livingIngCount === 0 && !world.power.online && s.role === 'FUS')) {
    if (!world.power.online) {
      consider(
        'power',
        s.role === 'ING' ? 0.90 : 0.78,
        { type: 'power', source: 'ai' },
        gen.x,
        gen.z,
        'support',
        null,
        null
      );
    }
    if (s.role === 'ING') {
      for (let i = 0; i < world.grates.length; i++) {
        const g = world.grates[i];
        if (!g.open) continue;
        if (bb.claims.grates.has(g.id) && !(curOrder?.type === 'weld' && curOrder.targetId === g.id)) continue;
        consider(
          'weld',
          0.86,
          { type: 'weld', targetId: g.id, source: 'ai' },
          g.x,
          g.z,
          'support',
          null,
          { key: 'welding', tone: 'white', prio: 2 }
        );
        break;
      }
      // Engineer: repair damaged sniper towers
      const posts = world.sniperPosts || [];
      for (let i = 0; i < posts.length; i++) {
        const post = posts[i];
        if (!post || post.collapsed || !post.maxHp || post.hp >= post.maxHp * 0.85) continue;
        if (bb.claims.repairTowers.has(post.id) && !(curOrder?.type === 'repairTower' && curOrder.targetId === post.id)) continue;
        const dmgFrac = 1 - post.hp / post.maxHp;
        consider(
          'repairTower',
          0.77 + dmgFrac * 0.15,
          { type: 'repairTower', targetId: post.id, x: post.x, z: post.z, source: 'ai' },
          post.x,
          post.z,
          'support',
          null,
          null
        );
        break;
      }
      // Engineer: repair damaged active tank
      const tk = world.tank;
      if (tk && tk.active && !tk.arriving && tk.maxHp && tk.hp < tk.maxHp * 0.82) {
        if (!bb.claims.repairTank || curOrder?.type === 'repairTank') {
          const dmgFrac = 1 - tk.hp / tk.maxHp;
          consider(
            'repairTank',
            0.80 + dmgFrac * 0.14,
            { type: 'repairTank', x: tk.x, z: tk.z, source: 'ai' },
            tk.x,
            tk.z,
            'support',
            null,
            null
          );
        }
      }
      for (let i = 0; i < world.barricades.length; i++) {
        const b = world.barricades[i];
        if (b.built >= 1 && b.hp >= b.maxHp * 0.75) continue;
        if (bb.claims.barricades.has(b.id) && !(curOrder?.type === 'barricade' && curOrder.targetId === b.id)) continue;
        const barScore = isHeavyBarricade(b) ? 0.74 : 0.68;
        consider(
          'barricade',
          barScore,
          { type: 'barricade', targetId: b.id, source: 'ai' },
          b.x,
          b.z,
          'support',
          null,
          null
        );
        break;
      }
    }
  }

  // 5) Ammo logistics runners: reload low turrets (< 120) or resupply dry/low front-line allies (< 25%)
  const hasAmmoSource = (world.cratesOnGround.length > 0) || ((world.fobCrates || 0) > 0);
  const canRunResupply = (
    hasAmmoSource &&
    !s.lowHpRetreat &&
    !s.panic &&
    hpRatio >= 0.50 &&
    !s.draggingId &&
    (s.maxAmmo <= 0 || s.ammo >= s.maxAmmo * 0.25)
  );
  const isResupplyRole = (s.role === 'ING' || s.role === 'FUS' || (s.role === 'MED' && bb.downedAllies.length === 0));
  const runnerAmmoBonus = (s.maxAmmo > 0 && s.ammo > s.maxAmmo * 0.55) ? 0.05 : 0;
  const runnerRearBonus = s.z >= defZ + 1.0 ? 0.04 : -0.02;
  const runnerFreeBonus = (!curOrder || curOrder.type === 'cover' || curOrder.type === 'patrol') ? 0.03 : 0;

  if (hasAmmoSource && !s.lowHpRetreat && (isResupplyRole || s.role === 'SGT' || s.role === 'TAC')) {
    for (let i = 0; i < world.turrets.length; i++) {
      const tur = world.turrets[i];
      const threshold = isResupplyRole ? 120 : 1;
      if (tur.ammo >= threshold) continue;
      if (tur.reloadingBy && tur.reloadingBy !== s.id) continue;
      const crate = findBestGroundCrate(world, s.x, s.z, bb, curOrder?.type === 'reloadTurret' ? curOrder.crateId : null);
      const tScore = clamp((tur.ammo <= 0 ? 0.87 : 0.77) + runnerAmmoBonus + runnerRearBonus + runnerFreeBonus, 0.70, 0.94);
      consider(
        'reload',
        tScore,
        { type: 'reloadTurret', targetId: tur.id, crateId: crate ? crate.id : null, source: 'ai' },
        tur.x,
        tur.z,
        'support',
        null,
        null
      );
      break;
    }
  }

  if (canRunResupply && isResupplyRole && !s.isVIP && bb.lowAmmoAllies.length > 0) {
    let bestNeedAlly = null;
    let bestNeedScore = -1;
    for (let i = 0; i < bb.lowAmmoAllies.length; i++) {
      const ally = bb.lowAmmoAllies[i];
      if (!ally.alive || ally.downed || ally.pinnedBy || ally.isElevated || ally.id === s.id) continue;
      const claimedBy = bb.claims.resupplyAllies.get(ally.id);
      if (claimedBy && claimedBy !== s.id) continue;
      const dAlly = Math.hypot(ally.x - s.x, ally.z - s.z);
      const baseNeed = ally.ammo <= 0 ? 0.83 : 0.74;
      const aScore = clamp(baseNeed + runnerAmmoBonus + runnerRearBonus + runnerFreeBonus - clamp(dAlly / 110, 0, 0.08), 0.68, 0.91);
      if (aScore > bestNeedScore) {
        bestNeedScore = aScore;
        bestNeedAlly = ally;
      }
    }
    if (bestNeedAlly) {
      const crate = findBestGroundCrate(world, s.x, s.z, bb, curOrder?.type === 'resupplyAlly' ? curOrder.crateId : null);
      consider(
        'resupplyAlly',
        bestNeedScore,
        { type: 'resupplyAlly', targetId: bestNeedAlly.id, crateId: crate ? crate.id : null, source: 'ai' },
        bestNeedAlly.x,
        bestNeedAlly.z,
        'support',
        null,
        { key: BARKS.resupplyAlly?.length ? 'resupplyAlly' : 'supply', tone: 'cyan', prio: 2 }
      );
    }
  }

  // 6) Resupply self (dry soldiers sprint to nearest crate, carrier, or FOB depot)
  if (s.ammo <= 0 || s.ammo < 12) {
    const ammoSrc = findNearestAmmoTargetForSelf(world, s, bb, fob);
    const isDry = s.ammo <= 0;
    const panicKey = BARKS.noAmmoPanic?.length ? 'noAmmoPanic' : 'needAmmo';
    consider(
      'resupply',
      isDry ? 0.96 : 0.91,
      { type: 'resupplySelf', crateId: ammoSrc.crateId, x: ammoSrc.x, z: ammoSrc.z, source: 'ai' },
      ammoSrc.x,
      ammoSrc.z,
      'support',
      null,
      { key: isDry ? panicKey : 'needAmmo', tone: isDry ? 'red' : 'amber', prio: isDry ? 3 : 2 }
    );
  } else if (world.phase === 'prep' && s.ammo < 22) {
    const ammoSrc = findNearestAmmoTargetForSelf(world, s, bb, fob);
    consider(
      'resupply',
      0.70,
      { type: 'resupplySelf', crateId: ammoSrc.crateId, x: ammoSrc.x, z: ammoSrc.z, source: 'ai' },
      ammoSrc.x,
      ammoSrc.z,
      'support',
      null,
      null
    );
  }

  // 7) Escort working specialist (ING welding / MED reviving)
  const spec = bb.specialistToEscort;
  if (spec && spec.id !== s.id && (s.role === 'FUS' || s.role === 'SGT' || s.role === 'TAC')) {
    const alreadyEscorted = bb.claims.escortAllies.has(spec.id) && !(curOrder?.type === 'escortAlly' && curOrder.targetId === spec.id);
    if (!alreadyEscorted) {
      const dSpec = Math.hypot(spec.x - s.x, spec.z - s.z);
      if (dSpec < 22) {
        const vx = bb.threatX - spec.x;
        const vz = bb.threatZ - spec.z;
        const vl = Math.hypot(vx, vz) || 1;
        const guardPt = {
          x: spec.x + (vx / vl) * 3.8,
          z: spec.z + (vz / vl) * 3.8,
        };
        resolveObstaclePush(world, guardPt, 0.5);
        const esScore = 0.62 + clamp(1 - dSpec / 26, 0, 0.14) - (s.role === 'SGT' ? 0.04 : 0);
        consider(
          'escort',
          esScore,
          { type: 'escortAlly', targetId: spec.id, x: guardPt.x, z: guardPt.z, source: 'ai' },
          guardPt.x,
          guardPt.z,
          'support',
          null,
          { key: 'escortAlly', tone: 'white', prio: 1 }
        );
      }
    }
  }

  // 8) Tactical Cover / Flank slot
  const pickSlot = pickBestCoverSlot(world, s, bb, false, world.phase === 'prep' ? s.assignedSector : null);
  const lowThreat = world.phase === 'prep' || bb.totalThreats <= 3;
  const shiftDue = world.time >= (bb.nextShiftTime.get(s.id) ?? 0);
  if (pickSlot) {
    const sl = pickSlot.slot;
    const isFlank = sl.kind === 'flank';
    const dSlot = Math.hypot(sl.x - s.x, sl.z - s.z);
    const intentName = isFlank ? 'flank' : 'cover';
    const barkKey = isFlank
      ? (sl.sector === 'west' ? 'flankWest' : (sl.sector === 'east' ? 'flankEast' : 'flank'))
      : 'coverShift';
    const orderObj = dSlot <= 0.95
      ? null
      : { type: 'cover', slotId: sl.id, x: sl.x, z: sl.z, isFlank, source: 'ai' };
    consider(
      intentName,
      pickSlot.score,
      orderObj,
      sl.x,
      sl.z,
      isFlank ? 'flank' : 'cover',
      sl.id,
      dSlot > 4.2 ? { key: barkKey, tone: 'white', prio: 1 } : null
    );
  }

  // 9) Zero-idle active patrol / arc rotation (always shifting between cover, flanks, VIP/civ check in prep or calm)
  if (lowThreat || (!s.targetId && shiftDue) || !pickSlot) {
    const targetSec = s.assignedSector;
    const hasLines = Boolean(world?.mapDef?.defenseLines?.length > 0);
    const baseX = targetSec === 'west' ? -11.5 : (targetSec === 'east' ? 11.5 : clamp(s.homeX, -8.5, 8.5));
    const baseZ = hasLines
      ? (defZ + (targetSec === 'south' ? 3.8 : 1.5))
      : (targetSec === 'south' ? 15.6 : clamp(s.homeZ, 9.8, 16.5));
    const h = hashShort(s.id);
    const phase = Math.floor(world.time / 3.4) + (h & 7);
    const ang = phase * 2.094 + ((h >>> 4) & 31) * 0.2;
    let patrolX = clamp(baseX + Math.cos(ang) * 4.2, bounds.minX + 3.2, bounds.maxX - 3.2);
    let patrolZ = clamp(baseZ + Math.sin(ang) * 2.8, bounds.minZ + 6.0, southSafe);
    if (bb.activeCivs.length > 0 && (h & 3) === 0 && !s.isVIP) {
      const cv = bb.activeCivs[phase % bb.activeCivs.length];
      patrolX = clamp(cv.x + Math.cos(ang) * 2.6, bounds.minX + 3.2, bounds.maxX - 3.2);
      patrolZ = clamp(cv.z + Math.sin(ang) * 2.6, bounds.minZ + 6.0, southSafe);
    } else if (bb.activeVip && bb.activeVip.id !== s.id && (h & 3) === 1 && !s.isVIP) {
      patrolX = clamp(bb.activeVip.x + Math.cos(ang) * 4.8, bounds.minX + 3.2, bounds.maxX - 3.2);
      patrolZ = clamp(bb.activeVip.z + Math.sin(ang) * 3.5, bounds.minZ + 6.0, southSafe);
    }
    if (!isSlotSafePosition(world, patrolX, patrolZ) || isNearHazard(world, patrolX, patrolZ, 1.8)) {
      patrolX = baseX;
      patrolZ = baseZ;
    }
    const pPt = { x: patrolX, z: patrolZ };
    resolveObstaclePush(world, pPt, 0.5);
    const dPat = Math.hypot(pPt.x - s.x, pPt.z - s.z);
    // Boost patrol score when shift timer expired & no active combat order so soldiers never freeze static
    const patrolBoost = (lowThreat && shiftDue && (!s.order || !pickSlot || Math.hypot((pickSlot?.slot.x ?? s.x) - s.x, (pickSlot?.slot.z ?? s.z) - s.z) <= 1.2))
      ? 0.82
      : (world.phase === 'prep' ? 0.42 : 0.34);
    consider(
      'patrol',
      patrolBoost,
      dPat > 1.1 ? { type: 'move', x: pPt.x, z: pPt.z, source: 'ai' } : null,
      pPt.x,
      pPt.z,
      'cover',
      s.coverSlotId,
      (lowThreat && dPat > 4.0) ? { key: 'coverShift', tone: 'white', prio: 1 } : null
    );
  }

  // Hysteresis check so soldiers rotate dynamically without jittering
  const sameIntent = bestIntent === s.intent;
  const hasActiveOrder = Boolean(s.order);
  const switchMargin = s.decisionLock > 0 ? 0.14 : 0.06;
  const shouldApply =
    isCriticalEmergency ||
    !hasActiveOrder ||
    sameIntent ||
    bestScore > currentScore + switchMargin;

  if (!shouldApply) return;

  // Release old turret / ally-resupply claim if switching away
  if (curOrder?.type === 'reloadTurret' && bestOrder?.type !== 'reloadTurret') {
    for (let i = 0; i < world.turrets.length; i++) {
      const t = world.turrets[i];
      if (t.id === curOrder.targetId && t.reloadingBy === s.id) t.reloadingBy = null;
    }
    s.carryingCrate = false;
  }
  if (curOrder?.type === 'resupplyAlly' && bestOrder?.type !== 'resupplyAlly') {
    if (bb.claims.resupplyAllies.get(curOrder.targetId) === s.id) {
      bb.claims.resupplyAllies.delete(curOrder.targetId);
    }
    s.ammoResupplyTargetId = null;
    s.carryingCrate = false;
  }

  // Claim new turret or ally-resupply target
  if (bestOrder?.type === 'reloadTurret') {
    for (let i = 0; i < world.turrets.length; i++) {
      const t = world.turrets[i];
      if (t.id === bestOrder.targetId) { t.reloadingBy = s.id; break; }
    }
    if (bestOrder.crateId) bb.claims.crates.add(bestOrder.crateId);
  } else if (bestOrder?.type === 'resupplyAlly') {
    s.ammoResupplyTargetId = bestOrder.targetId;
    bb.claims.resupplyAllies.set(bestOrder.targetId, s.id);
    if (bestOrder.crateId) bb.claims.crates.add(bestOrder.crateId);
  } else {
    s.ammoResupplyTargetId = null;
  }

  // Update live claims immediately for subsequent soldiers in this tick
  if (s.coverSlotId && s.coverSlotId !== bestSlotId) {
    if (bb.claims.coverSlots.get(s.coverSlotId) === s.id) {
      bb.claims.coverSlots.delete(s.coverSlotId);
    }
    bb.slotAssignTime.delete(s.coverSlotId);
  }
  if (bestSlotId && bestSlotId !== s.coverSlotId) {
    bb.slotAssignTime.set(bestSlotId, world.time);
  }
  s.coverSlotId = bestSlotId;
  if (bestSlotId) bb.claims.coverSlots.set(bestSlotId, s.id);
  if (bestOrder?.type === 'rescueCiv') bb.claims.rescueCivs.set(bestOrder.targetId, s.id);
  else if (bestOrder?.type === 'escortCiv') bb.claims.escortCivs.set(bestOrder.targetId, s.id);
  else if (bestOrder?.type === 'revive') bb.claims.downed.add(bestOrder.targetId);
  else if (bestOrder?.type === 'weld') bb.claims.grates.add(bestOrder.targetId);
  else if (bestOrder?.type === 'repairTower') bb.claims.repairTowers.add(bestOrder.targetId);
  else if (bestOrder?.type === 'repairTank') bb.claims.repairTank = true;
  else if (bestOrder?.type === 'barricade') bb.claims.barricades.add(bestOrder.targetId);
  else if (bestOrder?.type === 'escortAlly') bb.claims.escortAllies.add(bestOrder.targetId);
  else if (bestOrder?.type === 'protectVip') bb.claims.vipGuards.add(s.id);

  if (bestIntent === 'patrol' || bestIntent === 'cover' || bestIntent === 'flank') {
    if (shiftDue || bestIntent !== s.intent) {
      bb.nextShiftTime.set(s.id, world.time + randRange(2.6, 4.6));
    }
  }

  const intentChanged = bestIntent !== s.intent || (bestOrder?.targetId !== curOrder?.targetId);
  s.order = bestOrder;
  s.intent = bestIntent;
  s.intentGoalX = bestGoalX;
  s.intentGoalZ = bestGoalZ;
  s.intentTone = bestTone;
  if (intentChanged) {
    s.decisionLock = (bestIntent === 'retreat' || bestIntent === 'revive')
      ? 0.55
      : ((bestIntent === 'cover' || bestIntent === 'patrol' || bestIntent === 'flank') ? 0.75 : 1.0);
    if (bestBark) {
      tryContextualBark(world, s, bestBark.key, bestBark.tone, 2.4, bestBark.prio, bb, 3.0);
    }
  }
}

function findNextWaypoint(world, sx, sz, tx, tz) {
  ensureNavGraph(world);
  const nodes = activeNavNodes;
  const n = nodes.length;

  let startIdx = -1;
  let startBest = Infinity;
  let goalIdx = -1;
  let goalBest = Infinity;

  for (let i = 0; i < n; i++) {
    const node = nodes[i];
    const ds = dist2(sx, sz, node.x, node.z);
    if (ds < startBest && hasLineOfSight(world, sx, sz, node.x, node.z)) {
      startBest = ds;
      startIdx = i;
    }
    const dg = dist2(tx, tz, node.x, node.z);
    if (dg < goalBest && hasLineOfSight(world, tx, tz, node.x, node.z)) {
      goalBest = dg;
      goalIdx = i;
    }
  }

  if (startIdx < 0 || goalIdx < 0) return { x: tx, z: tz };
  if (startIdx === goalIdx) return nodes[startIdx];

  for (let i = 0; i < n; i++) {
    dijkDist[i] = 1e9;
    dijkPrev[i] = -1;
    dijkUsed[i] = 0;
  }
  dijkDist[startIdx] = 0;

  for (let iter = 0; iter < n; iter++) {
    let u = -1;
    let bestD = 1e9;
    for (let i = 0; i < n; i++) {
      if (!dijkUsed[i] && dijkDist[i] < bestD) {
        bestD = dijkDist[i];
        u = i;
      }
    }
    if (u < 0 || u === goalIdx) break;
    dijkUsed[u] = 1;
    const edges = activeNavAdj[u];
    for (let e = 0; e < edges.length; e++) {
      const { to, cost } = edges[e];
      if (dijkUsed[to]) continue;
      const nd = bestD + cost;
      if (nd < dijkDist[to]) {
        dijkDist[to] = nd;
        dijkPrev[to] = u;
      }
    }
  }

  if (dijkPrev[goalIdx] < 0) return { x: tx, z: tz };
  let cur = goalIdx;
  while (dijkPrev[cur] !== -1 && dijkPrev[cur] !== startIdx) {
    cur = dijkPrev[cur];
  }
  // If already right on top of startIdx, advance to the next hop immediately
  if (startBest < 2.2 * 2.2) return nodes[cur];
  return nodes[startIdx];
}

export function steerSoldierTowards(world, s, tx, tz, speed, dt, stopRadius, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET, sepGrid = null) {
  if (s.isElevated) return false;
  const dxGoal = tx - s.x;
  const dzGoal = tz - s.z;
  const dGoal = Math.hypot(dxGoal, dzGoal);
  if (!Number.isFinite(dGoal) || dGoal <= stopRadius) return false;

  const bounds = getMapBounds(world);
  const canalZ = Number.isFinite(bounds.canalZ) ? bounds.canalZ : 9999;
  const bridgeHalfW = Number.isFinite(bounds.bridgeHalfW) ? bounds.bridgeHalfW : 10.2;

  // Macro urban waypoint when direct line is blocked by buildings or canal edge (cached 0.35s)
  let wx = tx;
  let wz = tz;
  const crossesCanal = (s.z > canalZ - 1.2 && Math.abs(s.x) > bridgeHalfW - 0.7) || (tz > canalZ - 0.8 && Math.abs(tx) > bridgeHalfW - 0.7);
  if (crossesCanal || !hasLineOfSight(world, s.x, s.z, tx, tz)) {
    let cached = navWpCache.get(s);
    const goalMoved = !cached || dist2(cached.gx, cached.gz, tx, tz) > 6.25;
    const reachedWp = cached && dist2(s.x, s.z, cached.wx, cached.wz) < 2.56;
    if (!cached || world.time >= cached.exp || goalMoved || reachedWp) {
      const wp = findNextWaypoint(world, s.x, s.z, tx, tz);
      if (!cached) {
        cached = { gx: tx, gz: tz, wx: wp.x, wz: wp.z, exp: world.time + 0.35 };
        navWpCache.set(s, cached);
      } else {
        cached.gx = tx;
        cached.gz = tz;
        cached.wx = wp.x;
        cached.wz = wp.z;
        cached.exp = world.time + 0.35;
      }
    }
    wx = cached.wx;
    wz = cached.wz;
  }

  const wdx = wx - s.x;
  const wdz = wz - s.z;
  const wd = Math.hypot(wdx, wdz) || 1;
  const dirX = wdx / wd;
  const dirZ = wdz / wd;
  const headX = Math.cos(s.angle);
  const headZ = Math.sin(s.angle);

  for (let i = 0; i < STEER_DIRS; i++) {
    const dot = DIR_COS[i] * dirX + DIR_SIN[i] * dirZ;
    const hDot = DIR_COS[i] * headX + DIR_SIN[i] * headZ;
    INTEREST[i] = Math.max(0, dot) + Math.max(0, hDot) * 0.1;
    DANGER[i] = 0;
  }

  // Danger from nearby fires
  for (let i = 0; i < world.fires.length; i++) {
    const f = world.fires[i];
    const fx = f.x - s.x;
    const fz = f.z - s.z;
    const safeR = (f.radius || 2.5) + 2.8;
    const fd2 = fx * fx + fz * fz;
    if (fd2 > safeR * safeR || fd2 < 0.001) continue;
    const fd = Math.sqrt(fd2);
    const weight = (1 - fd / safeR) * 1.4;
    const ux = fx / fd;
    const uz = fz / fd;
    for (let k = 0; k < STEER_DIRS; k++) {
      const dot = DIR_COS[k] * ux + DIR_SIN[k] * uz;
      if (dot > 0.1) DANGER[k] += dot * weight;
    }
  }

  // Danger from active fusion vortexes
  const fusions = world.fusionEvents || [];
  for (let i = 0; i < fusions.length; i++) {
    const ev = fusions[i];
    const fx = ev.x - s.x;
    const fz = ev.z - s.z;
    const safeR = (ev.radius || 4.0) + 3.2;
    const fd2 = fx * fx + fz * fz;
    if (fd2 > safeR * safeR || fd2 < 0.001) continue;
    const fd = Math.sqrt(fd2);
    const weight = (1 - fd / safeR) * 2.1;
    const ux = fx / fd;
    const uz = fz / fd;
    for (let k = 0; k < STEER_DIRS; k++) {
      const dot = DIR_COS[k] * ux + DIR_SIN[k] * uz;
      if (dot > 0.0) DANGER[k] += dot * weight;
    }
  }

  // Danger from incoming hurler rocks & acid projectiles
  const rocks = world.thrownRocks || [];
  for (let i = 0; i < rocks.length; i++) {
    const rk = rocks[i];
    const rx = rk.targetX - s.x;
    const rz = rk.targetZ - s.z;
    const safeR = (rk.radius || 3.3) + 1.4;
    const rd2 = rx * rx + rz * rz;
    if (rd2 > safeR * safeR || rd2 < 0.001) continue;
    const rd = Math.sqrt(rd2);
    const ux = rx / rd;
    const uz = rz / rd;
    const weight = (1 - rd / safeR) * 1.9;
    for (let k = 0; k < STEER_DIRS; k++) {
      const dot = DIR_COS[k] * ux + DIR_SIN[k] * uz;
      if (dot > 0.0) DANGER[k] += dot * weight;
    }
  }
  const acids = world.acidProjectiles || [];
  for (let i = 0; i < acids.length; i++) {
    const ac = acids[i];
    const ax = ac.targetX - s.x;
    const az = ac.targetZ - s.z;
    const safeR = 3.2;
    const ad2 = ax * ax + az * az;
    if (ad2 > safeR * safeR || ad2 < 0.001) continue;
    const ad = Math.sqrt(ad2);
    const ux = ax / ad;
    const uz = az / ad;
    const weight = (1 - ad / safeR) * 1.3;
    for (let k = 0; k < STEER_DIRS; k++) {
      const dot = DIR_COS[k] * ux + DIR_SIN[k] * uz;
      if (dot > 0.05) DANGER[k] += dot * weight;
    }
  }

  // Danger from nearby zombies via sepBuckets (dynamic grid), extra push vs chargers/rats
  if (sepBuckets) {
    const res = sepGrid ? sepGrid.res : SEP_RES;
    const minX = sepGrid ? sepGrid.minX : -SEP_OFFSET;
    const minZ = sepGrid ? sepGrid.minZ : -SEP_OFFSET;
    const cellX = sepGrid ? sepGrid.cellX : SEP_CELL;
    const cellZ = sepGrid ? sepGrid.cellZ : SEP_CELL;
    const gx0 = clamp(Math.floor((s.x - 5.8 - minX) / cellX), 0, res - 1);
    const gx1 = clamp(Math.floor((s.x + 5.8 - minX) / cellX), 0, res - 1);
    const gz0 = clamp(Math.floor((s.z - 5.8 - minZ) / cellZ), 0, res - 1);
    const gz1 = clamp(Math.floor((s.z + 5.8 - minZ) / cellZ), 0, res - 1);
    const dangerMult = (s.intent === 'retreat' || (s.intent === 'resupply' && s.ammo <= 0)) ? 0.95 : 0.42;
    for (let gz = gz0; gz <= gz1; gz++) {
      const row = gz * res;
      for (let gx = gx0; gx <= gx1; gx++) {
        const cell = sepBuckets[row + gx];
        for (let i = 0; i < cell.length; i++) {
          const zm = cell[i];
          if (!zm.alive) continue;
          const zx = zm.x - s.x;
          const zz = zm.z - s.z;
          const zd2 = zx * zx + zz * zz;
          const isCharging = zm.type === 'charger' && (zm.chargeState === 'windup' || zm.chargeState === 'charging');
          const maxR = isCharging ? 6.4 : 5.2;
          if (zd2 > maxR * maxR || zd2 < 0.001) continue;
          const zd = Math.sqrt(zd2);
          const w = (1 - zd / maxR) * (isCharging ? 1.8 : dangerMult);
          const ux = zx / zd;
          const uz = zz / zd;
          for (let k = 0; k < STEER_DIRS; k++) {
            const dot = DIR_COS[k] * ux + DIR_SIN[k] * uz;
            if (dot > 0.25) DANGER[k] += dot * w;
          }
        }
      }
    }
  }

  // Danger from buildings, concrete walls, vehicles (burning cars get wide berth), tank, canal, and map boundary
  const tk = world.tank;
  const checkConcrete = dGoal > 2.2 && world.barricades && world.barricades.length > 0;
  for (let k = 0; k < STEER_DIRS; k++) {
    const px = s.x + DIR_COS[k] * 2.05;
    const pz = s.z + DIR_SIN[k] * 2.05;
    if (px < bounds.minX + 1.1 || px > bounds.maxX - 1.1 || pz < bounds.minZ + 1.1 || pz > bounds.maxZ - 1.1 || (pz > canalZ - 0.6 && Math.abs(px) > bridgeHalfW - 0.4)) {
      DANGER[k] += 1.6;
      continue;
    }
    if (isInsideBuilding(world, px, pz, 0.58)) {
      DANGER[k] += 1.5;
      continue;
    }
    if (checkConcrete) {
      const bxProbe = s.x + DIR_COS[k] * 1.45;
      const bzProbe = s.z + DIR_SIN[k] * 1.45;
      for (let bi = 0; bi < world.barricades.length; bi++) {
        const b = world.barricades[bi];
        if (!isHeavyBarricade(b) || b.hp <= 0 || b.built < 0.4) continue;
        if (s.order?.type === 'barricade' && s.order.targetId === b.id) continue;
        const hl = (b.length || 2.2) * 0.5;
        const bc = Math.cos(b.angle || 0);
        const bs = Math.sin(b.angle || 0);
        const lx = bxProbe - b.x;
        const lz = bzProbe - b.z;
        const proj = clamp(lx * bc + lz * bs, -hl, hl);
        const ddx = bxProbe - (b.x + bc * proj);
        const ddz = bzProbe - (b.z + bs * proj);
        if (ddx * ddx + ddz * ddz < 0.92 * 0.92) {
          DANGER[k] += 1.35;
          break;
        }
      }
    }
    if (tk && tk.active && s.order?.type !== 'repairTank') {
      if (dist2(px, pz, tk.x, tk.z) < 3.1 * 3.1) {
        DANGER[k] += 1.1;
        continue;
      }
    }
    const vxProbe = s.x + DIR_COS[k] * 1.65;
    const vzProbe = s.z + DIR_SIN[k] * 1.65;
    for (let vIdx = 0; vIdx < world.vehicles.length; vIdx++) {
      const v = world.vehicles[vIdx];
      const vr = (v._colRad ?? (v._colRad = (v.w && v.d) ? Math.min(2.35, (v.w + v.d) * 0.25) : 1.65)) + (v.burning ? 2.4 : 0.45);
      if (dist2(vxProbe, vzProbe, v.x, v.z) < vr * vr) {
        DANGER[k] += v.burning ? 1.85 : 1.05;
        break;
      }
    }
  }

  // Blend best context-steered vector
  let steerX = 0;
  let steerZ = 0;
  let bestVal = -999;
  let bestIdx = 0;
  for (let k = 0; k < STEER_DIRS; k++) {
    const val = INTEREST[k] - DANGER[k];
    if (val > bestVal) {
      bestVal = val;
      bestIdx = k;
    }
    if (val > 0.05) {
      steerX += DIR_COS[k] * val;
      steerZ += DIR_SIN[k] * val;
    }
  }

  const sLen = Math.hypot(steerX, steerZ);
  let mx, mz;
  if (sLen > 0.08) {
    mx = steerX / sLen;
    mz = steerZ / sLen;
  } else {
    mx = DIR_COS[bestIdx];
    mz = DIR_SIN[bestIdx];
  }

  const step = Math.min(dGoal, speed * dt);
  s.x += mx * step;
  s.z += mz * step;
  resolveObstaclePush(world, s, 0.45);
  s.angle = Math.atan2(mz, mx);
  return true;
}

function isHazmatNearAlly(world, zm, bb) {
  const safeR2 = 5.8 * 5.8;
  for (let i = 0; i < world.soldiers.length; i++) {
    const o = world.soldiers[i];
    if (!o.alive || o.isElevated) continue;
    if (dist2(zm.x, zm.z, o.x, o.z) < safeR2) return true;
  }
  const civs = bb ? bb.activeCivs : world.civilians;
  for (let i = 0; i < civs.length; i++) {
    const cv = civs[i];
    if (!cv.alive || cv.saved) continue;
    if (dist2(zm.x, zm.z, cv.x, cv.z) < safeR2) return true;
  }
  return false;
}

function scoreZombieCandidate(world, zm, x, z, d2, range, coneCenter, halfArc, role, soldier, bb, cellLen, isSniper, isTac, isMg) {
  if (!zm.alive || d2 > range * range) return -1;
  if (coneCenter !== null && halfArc !== null) {
    let diff = Math.atan2(zm.z - z, zm.x - x) - coneCenter;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > halfArc) return -1;
  }

  const d = Math.sqrt(d2);
  let weight = d;

  if (isSniper) {
    if (zm.type === 'amalgam') weight *= 0.32;
    else if (zm.type === 'screamer') weight *= 0.38;
    else if (zm.type === 'hurler') weight *= 0.42;
    else if (zm.type === 'charger') weight *= 0.46;
    else if (zm.type === 'spitter') weight *= 0.48;
    else if (zm.type === 'hazmat') weight *= 0.54;
    else if (zm.type === 'brute') weight *= 0.60;
    else if (zm.type === 'runner') weight *= 0.82;
    else if (zm.type === 'crawler') weight *= 0.88;
  } else if (isTac || role === 'EXO') {
    if (zm.type === 'amalgam') weight *= 0.42;
    else if (zm.type === 'charger') weight *= 0.48;
    else if (zm.type === 'hurler') weight *= 0.52;
    else if (zm.type === 'screamer') weight *= 0.56;
    else if (zm.type === 'brute') weight *= 0.58;
    else if (zm.type === 'spitter') weight *= 0.64;
    else if (zm.type === 'hazmat') weight *= 0.78;
    else if (zm.type === 'runner') weight *= 0.86;
  } else {
    if (zm.type === 'amalgam') weight *= 0.52;
    else if (zm.type === 'charger') weight *= 0.58;
    else if (zm.type === 'hurler') weight *= 0.68;
    else if (zm.type === 'brute') weight *= 0.76;
    else if (zm.type === 'screamer') weight *= 0.76;
    else if (zm.type === 'runner') weight *= 0.82;
    else if (zm.type === 'spitter') weight *= 0.85;
    else if (zm.type === 'hazmat') weight *= 0.88;
    else if (zm.type === 'rat') weight *= 0.86;
    else if (zm.type === 'crawler') weight *= 0.93;
    if ((isMg || role === 'HVY' || role === 'PYRO') && cellLen > 1) {
      weight *= clamp(1 - (cellLen - 1) * 0.055, 0.66, 1.0);
    }
  }

  // Urgent priority against swarming rat zombies within 5.2m of a soldier or civilian
  if (zm.type === 'rat') {
    if (d < 5.2) {
      weight *= 0.34;
    } else if (bb) {
      let ratNearCiv = false;
      for (let i = 0; i < bb.activeCivs.length; i++) {
        const cv = bb.activeCivs[i];
        if (dist2(zm.x, zm.z, cv.x, cv.z) < 5.2 * 5.2) { ratNearCiv = true; break; }
      }
      if (ratNearCiv) weight *= 0.36;
      else if (d < 10.5) weight *= 0.74;
    }
  }

  // Movie rescue priority: zombies pinning or pouncing onto a squadmate jump straight to the top
  if (zm.pinningSoldierId) {
    weight *= 0.08;
  } else if (zm.pouncing) {
    weight *= 0.14;
  }

  // Squad-wide focus-fire priority multiplier (squad + turrets + tank focus down key monsters)
  if (bb && bb.focusTargetId && zm.id === bb.focusTargetId) {
    weight *= 0.36;
  }

  // Hazmat safety: strongly avoid blowing up allies or civilians
  const hazmatUnsafe = zm.type === 'hazmat' && isHazmatNearAlly(world, zm, bb);
  if (hazmatUnsafe) {
    weight = d + 28.0;
    if (soldier && bb && (world.time - bb.hazmatWarnedAt) > 10.0) {
      bb.hazmatWarnedAt = world.time;
      tryContextualBark(world, soldier, 'hazmatDanger', 'amber', 2.4, 3, bb, 2.0);
    }
  } else {
    // Threat-defense priorities (skipped for ally-adjacent hazmats)
    if (soldier && d < 7.0) weight *= 0.58;
    if (bb) {
      for (let i = 0; i < bb.activeCivs.length; i++) {
        const cv = bb.activeCivs[i];
        if (dist2(zm.x, zm.z, cv.x, cv.z) < 8.0 * 8.0) { weight *= 0.62; break; }
      }
      for (let i = 0; i < bb.downedAllies.length; i++) {
        const da = bb.downedAllies[i];
        if (dist2(zm.x, zm.z, da.x, da.z) < 8.0 * 8.0) { weight *= 0.66; break; }
      }
      const spec = bb.specialistToEscort;
      if (spec && dist2(zm.x, zm.z, spec.x, spec.z) < 8.0 * 8.0) {
        weight *= 0.68;
      }
    }
  }

  // Overkill avoidance using incoming damage committed this tick
  if (bb && zm.numId !== undefined) {
    const inc = bb.incomingDmg.get(zm.numId) || 0;
    if (inc > 0 && (zm.hp - inc) <= 0) {
      weight *= 2.4;
    }
  }

  // Stickiness bonus reduces frantic target snapping
  if (soldier && soldier.targetId === zm.id) {
    weight *= 0.84;
  }

  return weight;
}

export function pickTacticalTarget(world, x, z, range, coneCenter = null, halfArc = null, role = 'FUS', soldier = null, bb = null) {
  const isSniper = role === 'SNP';
  const isTac = role === 'TAC';
  const isMg = role === 'MG';
  const r2 = range * range;

  let topCount = 0;
  for (let i = 0; i < TOP_K; i++) {
    topCands[i] = null;
    topScores[i] = Infinity;
  }

  const pushCandidate = (zm, score) => {
    if (score < 0) return;
    if (topCount < TOP_K || score < topScores[TOP_K - 1]) {
      let pos = Math.min(topCount, TOP_K - 1);
      while (pos > 0 && score < topScores[pos - 1]) {
        topCands[pos] = topCands[pos - 1];
        topScores[pos] = topScores[pos - 1];
        pos--;
      }
      topCands[pos] = zm;
      topScores[pos] = score;
      if (topCount < TOP_K) topCount++;
    }
  };

  if (bb && bb.sepBuckets && range < 28) {
    const { sepBuckets, sepGrid, SEP_RES, SEP_CELL, SEP_OFFSET } = bb;
    const res = sepGrid ? sepGrid.res : SEP_RES;
    const minX = sepGrid ? sepGrid.minX : -SEP_OFFSET;
    const minZ = sepGrid ? sepGrid.minZ : -SEP_OFFSET;
    const cellX = sepGrid ? sepGrid.cellX : SEP_CELL;
    const cellZ = sepGrid ? sepGrid.cellZ : SEP_CELL;
    const gx0 = clamp(Math.floor((x - range - minX) / cellX), 0, res - 1);
    const gx1 = clamp(Math.floor((x + range - minX) / cellX), 0, res - 1);
    const gz0 = clamp(Math.floor((z - range - minZ) / cellZ), 0, res - 1);
    const gz1 = clamp(Math.floor((z + range - minZ) / cellZ), 0, res - 1);
    for (let gz = gz0; gz <= gz1; gz++) {
      const row = gz * res;
      for (let gx = gx0; gx <= gx1; gx++) {
        const cell = sepBuckets[row + gx];
        const len = cell.length;
        for (let i = 0; i < len; i++) {
          const zm = cell[i];
          const d2 = dist2(x, z, zm.x, zm.z);
          if (d2 > r2) continue;
          const sc = scoreZombieCandidate(world, zm, x, z, d2, range, coneCenter, halfArc, role, soldier, bb, len, isSniper, isTac, isMg);
          pushCandidate(zm, sc);
        }
      }
    }
  } else {
    for (let i = 0; i < world.zombies.length; i++) {
      const zm = world.zombies[i];
      if (!zm.alive) continue;
      const d2 = dist2(x, z, zm.x, zm.z);
      if (d2 > r2) continue;
      const sc = scoreZombieCandidate(world, zm, x, z, d2, range, coneCenter, halfArc, role, soldier, bb, 1, isSniper, isTac, isMg);
      pushCandidate(zm, sc);
    }
  }

  // Only run hasLineOfSight on the top-K candidates
  for (let i = 0; i < topCount; i++) {
    const zm = topCands[i];
    if (zm && hasLineOfSight(world, x, z, zm.x, zm.z)) {
      return zm;
    }
  }
  return null;
}
