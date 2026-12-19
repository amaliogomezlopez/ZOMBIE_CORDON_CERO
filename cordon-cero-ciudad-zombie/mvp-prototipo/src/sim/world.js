import {
  WORLD_HALF,
  NOISE_RES,
  MAX_ZOMBIES,
  MAX_CRATERS,
  MAX_BLOOD_DECALS,
  MAX_DEBRIS,
  COSTS,
  KEY_LOCATIONS,
  BUILDINGS,
  PROPS_VEHICLES,
  INITIAL_BARRELS,
  METRO_GRATES,
  STREET_LAMPS,
  MARCH,
  SOLDIER_TEMPLATES,
  RECRUIT_NAMES,
  WEAPON_TIERS,
  LEVEL_REINFORCEMENTS,
  SQUAD_ROSTER,
  ZOMBIE_TYPES,
  WAVES,
  BARKS,
} from '../config.js';
import { getMapDef } from '../maps.js';
import { defaultTeam } from '../career.js';
import { tankFull } from './tools.js';
import { difficultyId, pressure, waveCounts, planRaids } from './difficulty.js';
import { beginOperation, operationWave, frontZone } from './operation.js';
import { speak } from './dialogue.js';
import { handsOccupied, eyeHeight, fpvHitHeight } from './fpv.js';
import { barricadeThickness, navigatorFor, placeOnStreet, pushOutside, vehicleFootprint, segmentInFootprint } from './navigation.js';

const lastRatRadioTime = new WeakMap();

function getMapBounds(world) {
  return world?.mapDef?.bounds || {
    minX: -36.5,
    maxX: 36.5,
    minZ: -35.5,
    maxZ: 37.5,
    canalZ: 27.0,
    bridgeHalfW: 10.2,
  };
}

function getMapHalfs(world) {
  return {
    halfX: world?.mapDef?.halfX ?? WORLD_HALF,
    halfZ: world?.mapDef?.halfZ ?? WORLD_HALF,
  };
}

function pickSpawnZone(zones) {
  if (!zones || zones.length === 0) {
    return { id: 'north', weight: 1, minX: -9.2, maxX: 9.2, minZ: -36.5, maxZ: -26.0 };
  }
  let totalW = 0;
  for (let i = 0; i < zones.length; i++) totalW += zones[i].weight || 1;
  let r = Math.random() * totalW;
  for (let i = 0; i < zones.length; i++) {
    r -= zones[i].weight || 1;
    if (r <= 0) return zones[i];
  }
  return zones[0];
}

export function randRange(a, b) {
  return a + Math.random() * (b - a);
}

export function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist2(ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  return dx * dx + dz * dz;
}

export function dist(ax, az, bx, bz) {
  return Math.hypot(bx - ax, bz - az);
}

const SPILL_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const MAX_FIRES = 16;

function hashString(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function computeSoldierPersona(id, role) {
  const h = hashString(id);
  const u0 = ((h & 0xff) / 255);
  const u1 = (((h >>> 8) & 0xff) / 255);
  const u2 = (((h >>> 16) & 0xff) / 255);
  const u3 = (((h >>> 24) & 0xff) / 255);

  const bravery = clamp(
    0.35 + u0 * 0.45 + (role === 'SGT' ? 0.18 : role === 'MG' ? 0.1 : role === 'MED' ? -0.05 : 0),
    0.15,
    0.98
  );
  const coverPref = clamp(
    0.35 + u1 * 0.45 + (role === 'MG' || role === 'SNP' ? 0.15 : role === 'TAC' ? -0.08 : 0),
    0.15,
    0.98
  );
  const rescueAffinity = clamp(
    0.3 + u2 * 0.45 + (role === 'MED' ? 0.25 : role === 'FUS' || role === 'TAC' ? 0.12 : role === 'MG' ? -0.15 : 0),
    0.1,
    0.98
  );
  const flankBias = clamp(
    0.25 + u3 * 0.5 + (role === 'TAC' ? 0.25 : role === 'FUS' ? 0.08 : role === 'MG' || role === 'SGT' ? -0.18 : 0),
    0.05,
    0.98
  );
  return { bravery, coverPref, rescueAffinity, flankBias };
}

const RANK_TITLES = {
  5: 'Oficial',
  4: 'Comms',
  3: 'Veterano',
  2: 'Cabo',
  1: 'Soldado',
};

const ROLE_RANK = {
  SGT: 5,
  TAC: 4,
  HVY: 3,
  SNP: 3,
  EXO: 3,
  MG: 2,
  MED: 2,
  ING: 2,
  PYRO: 2,
  FUS: 1,
};

const ACCURACY_BANDS = {
  SNP: [0.86, 0.95],
  EXO: [0.82, 0.92],
  TAC: [0.78, 0.88],
  SGT: [0.72, 0.84],
  HVY: [0.62, 0.74],
  MG: [0.54, 0.68],
  MED: [0.60, 0.72],
  ING: [0.60, 0.72],
  PYRO: [0.60, 0.72],
  FUS: [0.52, 0.74],
};

function computeSoldierRank(role) {
  const rank = ROLE_RANK[role] ?? 1;
  const isOfficer = role === 'SGT' || role === 'TAC';
  return {
    rank,
    rankTitle: RANK_TITLES[rank] || 'Soldado',
    isVIP: isOfficer,
    radioOfficer: isOfficer,
  };
}

function computeSoldierAccuracy(id, role) {
  const [lo, hi] = ACCURACY_BANDS[role] || ACCURACY_BANDS.FUS;
  const u = (hashString(`${id}:${role}:acc`) & 0xffff) / 65535;
  return Number(clamp(lo + u * (hi - lo), 0.52, 0.95).toFixed(3));
}

function initLampStates(mapDef) {
  const lamps = mapDef?.streetLamps || STREET_LAMPS;
  return lamps.map((lp, idx) => ({
    id: `lamp-${idx}`,
    x: lp.x,
    z: lp.z,
    hp: 90,
    maxHp: 90,
    fallen: false,
    fallAngle: 0,
    fallDir: Math.atan2(0, -Math.sign(lp.x || 1)),
    shake: 0,
  }));
}

const EXTRA_AMBIENT_FIRES = {
  encrucijada: [
    { x: 28.5, z: -8.5, intensity: 0.62, radius: 1.9 },
    { x: -9.8, z: -31.8, intensity: 0.58, radius: 1.8 },
  ],
  corredor: [],
};

function computeAssignedSector(spec) {
  if (spec.x < -7.5) return 'west';
  if (spec.x > 7.5) return 'east';
  if (spec.z >= 14.5) return 'south';
  return 'north';
}

function pushCappedFire(world, fire) {
  if (world.fires.length >= MAX_FIRES && Number.isFinite(fire.life)) {
    let evictIdx = -1;
    for (let i = 0; i < world.fires.length; i++) {
      if (Number.isFinite(world.fires[i].life)) {
        evictIdx = i;
        break;
      }
    }
    if (evictIdx >= 0) {
      world.fires.splice(evictIdx, 1);
    }
  }
  world.fires.push(fire);
}

function makeSeedId(prefix, counter) {
  return `${prefix}-${counter}`;
}

const FALLBACK_ROLE_TEMPLATES = {
  MED: { hp: 105, maxHp: 105, ammo: 100, maxAmmo: 100, fireRate: 2.3, damage: 17, range: 16.5, speed: MARCH.MED, spread: 0.074, noise: 0.44, rank: 2, rankTitle: 'Cabo', isVIP: false, radioOfficer: false, accuracy: 0.66 },
  ING: { hp: 112, maxHp: 112, ammo: 100, maxAmmo: 100, fireRate: 2.3, damage: 18, range: 16.5, speed: MARCH.ING, spread: 0.078, noise: 0.5, rank: 2, rankTitle: 'Cabo', isVIP: false, radioOfficer: false, accuracy: 0.66 },
  SGT: { hp: 135, maxHp: 135, ammo: 160, maxAmmo: 160, fireRate: 3.2, damage: 25, range: 20.5, speed: MARCH.SGT, spread: 0.052, noise: 0.64, rank: 5, rankTitle: 'Oficial', isVIP: true, radioOfficer: true, accuracy: 0.78 },
  MG:  { hp: 125, maxHp: 125, ammo: 280, maxAmmo: 280, fireRate: 7.6, damage: 18, range: 21.5, speed: MARCH.MG, spread: 0.105, noise: 1.0, rank: 2, rankTitle: 'Cabo', isVIP: false, radioOfficer: false, accuracy: 0.61 },
  TAC: { hp: 108, maxHp: 108, ammo: 115, maxAmmo: 115, fireRate: 1.8, damage: 48, range: 27, speed: MARCH.TAC, spread: 0.024, noise: 0.78, rank: 4, rankTitle: 'Comms', isVIP: true, radioOfficer: true, accuracy: 0.83 },
};

const RECRUIT_COSTS = {
  FUS: COSTS.recruitFus,
  SNP: COSTS.recruitSnp,
  HVY: 75,
  PYRO: 70,
  EXO: 95,
  MED: 60,
  ING: 60,
};

function getWeaponTierSpec(tier) {
  const clamped = clamp(Math.round(tier || 1), 1, WEAPON_TIERS.length);
  return WEAPON_TIERS.find((t) => t.tier === clamped) || WEAPON_TIERS[0];
}

function buildSoldierObject(spec, id, weaponTier = 1) {
  const y = spec.y || 0;
  const rankMeta = computeSoldierRank(spec.role);
  const rank = Number.isFinite(spec.rank) ? spec.rank : rankMeta.rank;
  const rankTitle = spec.rankTitle || rankMeta.rankTitle;
  const isVIP = Boolean(spec.isVIP ?? rankMeta.isVIP);
  const radioOfficer = Boolean(spec.radioOfficer ?? rankMeta.radioOfficer);
  const accuracy = Number.isFinite(spec.accuracy)
    ? clamp(spec.accuracy, 0.52, 0.95)
    : computeSoldierAccuracy(id, spec.role);
  return {
    ...spec,
    id,
    y,
    homeX: spec.x,
    homeY: y,
    homeZ: spec.z,
    isElevated: Boolean(spec.isElevated),
    postId: spec.postId || null,
    posture: spec.posture || 'stand',
    stunTimer: spec.stunTimer || 0,
    suppression: spec.suppression || 0,
    weaponTier: spec.weaponTier || weaponTier || 1,
    splash: spec.splash || 0,
    cone: spec.cone || 0,
    pierceCount: spec.pierceCount || (spec.role === 'SNP' ? 2 : 1),
    rank,
    rankTitle,
    isVIP,
    radioOfficer,
    accuracy,
    commsCooldown: spec.commsCooldown !== undefined ? spec.commsCooldown : (radioOfficer ? 10 : 0),
    airstrikeCallTimer: spec.airstrikeCallTimer || 0,
    airstrikeTargetX: Number.isFinite(spec.airstrikeTargetX) ? spec.airstrikeTargetX : null,
    airstrikeTargetZ: Number.isFinite(spec.airstrikeTargetZ) ? spec.airstrikeTargetZ : null,
    draggingId: spec.draggingId ?? null,
    draggedBy: spec.draggedBy ?? null,
    pinnedBy: null,
    ammoResupplyTargetId: null,
    devourProgress: spec.devourProgress || 0,
    headshots: spec.headshots || 0,
    lowHpRetreat: Boolean(spec.lowHpRetreat),
    persona: computeSoldierPersona(id, spec.role),
    assignedSector: computeAssignedSector(spec),
    decisionTimer: randRange(0, 0.25),
    decisionLock: 0,
    coverSlotId: null,
    targetId: null,
    aimTargetX: undefined,
    aimTargetY: undefined,
    aimTargetZ: undefined,
    intent: spec.isElevated ? 'hold' : 'patrol',
    intentGoalX: null,
    intentGoalZ: null,
    intentTone: 'cover',
    vx: 0,
    vz: 0,
    angle: -Math.PI / 2, // mirando al norte (-Z)
    stance: spec.stance || 'auto', // 'auto' | 'hold'
    selected: false,
    order: null, // { type: 'move'|'weld'|'power'|'barricade'|'revive'|'reloadTurret'|'resupplySelf'|'rescueCiv'|'escortCiv'|'escortAlly'|'cover'|'retreat', x, z, targetId, source }
    state: spec.isElevated ? 'Nido elevado' : 'Cobertura',
    fireCooldown: 0,
    reloadTimer: 0,
    carryingCrate: false,
    inCover: Boolean(spec.isElevated),
    downed: false,
    bleedTimer: 0,
    alive: true,
    stress: 0.08,
    bpm: 74 + Math.floor(Math.random() * 12),
    panic: false,
    panicTimer: 0,
    kills: 0,
    revives: 0,
    welds: 0,
    reloadsDone: 0,
    barkCooldown: randRange(1, 5),
    walkPhase: Math.random() * Math.PI * 2,
    recoil: 0,
    hitFlash: 0,
    flashlight: true,
    muzzleTimer: 0,
    grenades: spec.grenades !== undefined ? spec.grenades : (spec.isElevated ? 0 : 1),
    maxGrenades: spec.maxGrenades !== undefined ? spec.maxGrenades : (spec.isElevated ? 0 : 1),
    grenadeCooldown: spec.grenadeCooldown || 0,
    vaultY: spec.vaultY || 0,
  };
}

function cloneForCheckpoint(world) {
  return {
    op: world.op ? structuredClone(world.op) : null,
    difficulty: world.difficulty,
    priority: world.priority,
    mapId: world.mapId || 'encrucijada',
    layoutSeed: world.layoutSeed ?? null,
    mapDef: world.mapDef || getMapDef(world.mapId, world.layoutSeed),
    currentZone: world.currentZone || 0,
    time: world.time,
    supplies: world.supplies,
    bridgeHp: world.bridgeHp,
    kills: world.kills,
    civsSaved: world.civsSaved,
    replacements: world.replacements,
    civsTotal: world.civsTotal,
    civilians: world.civilians.filter(c=>c.alive && !c.saved).map(c=>({...c,escorted:false,escortId:null})),
    barricadesBuilt: world.barricadesBuilt,
    cratesDelivered: world.cratesDelivered,
    gratesWelded: world.gratesWelded,
    powerRestores: world.powerRestores,
    waveIndex: world.waveIndex,
    clockHour: WAVES[world.waveIndex].clockHour,
    fobCrates: world.fobCrates,
    supplyCooldown: 0,
    nextId: world.nextId,
    weaponTier: world.weaponTier || 1,
    power: { ...world.power },
    sniperPosts: (world.sniperPosts || KEY_LOCATIONS.sniperPosts).map((p) => ({ ...p, shake: 0 })),
    vehicles: (world.vehicles || PROPS_VEHICLES).map((v) => ({ ...v })),
    tank: world.tank ? { ...world.tank, targetId: null, repairBy: null } : null,
    soldiers: world.soldiers.map((s) => {
      const rankMeta = computeSoldierRank(s.role);
      const radioOfficer = Boolean(s.radioOfficer ?? rankMeta.radioOfficer);
      return {
        ...s,
        rank: Number.isFinite(s.rank) ? s.rank : rankMeta.rank,
        rankTitle: s.rankTitle || rankMeta.rankTitle,
        isVIP: Boolean(s.isVIP ?? rankMeta.isVIP),
        radioOfficer,
        accuracy: Number.isFinite(s.accuracy) ? clamp(s.accuracy, 0.52, 0.95) : computeSoldierAccuracy(s.id, s.role),
        commsCooldown: radioOfficer ? 10 : 0,
        airstrikeCallTimer: 0,
        airstrikeTargetX: null,
        airstrikeTargetZ: null,
        draggingId: null,
        draggedBy: null,
        pinnedBy: null,
        ammoResupplyTargetId: null,
        devourProgress: 0,
        headshots: s.headshots || 0,
        lowHpRetreat: false,
        persona: s.persona ? { ...s.persona } : computeSoldierPersona(s.id, s.role),
        directive:s.directive ? {...s.directive}:null,
        order: s.order ? { ...s.order, ...(s.order.source ? { source: s.order.source } : {}) } : null,
        selected: false,
      };
    }),
    barricades: world.barricades.map((b) => ({ ...b })),
    turrets: world.turrets.map((t) => ({ ...t, reloadingBy: null, targetId: null, muzzleTimer: 0 })),
    turretWrecks: world.turretWrecks.map((w) => ({ ...w })),
    mines: (world.mines || []).map((m) => ({ ...m })),
    drones: (world.drones || []).map((d) => ({ ...d, targetId: null, muzzleTimer: 0 })),
    medbays: (world.medbays || []).map((m) => ({ ...m })),
    grenades: (world.grenades || []).map((g) => ({ ...g })),
    pendingAirstrikes: [],
    lampStates: (world.lampStates || initLampStates(world.mapDef)).map((l) => ({ ...l, shake: 0 })),
    barrels: world.barrels.map((br) => ({ ...br })),
    grates: world.grates.map((g) => ({ ...g })),
    cratesOnGround: world.cratesOnGround.map((c) => ({ ...c, claimedBy: null })),
    fires: world.fires.filter((f) => !Number.isFinite(f.life)).map((f) => ({ ...f })),
    craters: world.craters.map((c) => ({ ...c })),
    bloodDecals: world.bloodDecals.map((d) => ({ ...d })),
  };
}

export function saveLevelCheckpoint(world) {
  world.levelCheckpoint = cloneForCheckpoint(world);
}

export function createInitialWorld(mapId = 'encrucijada', seed = null, difficulty, options = null) {
  const mapDef = getMapDef(mapId, seed);
  const helipad = mapDef.helipad || KEY_LOCATIONS.helipad;
  const truckSpawn = mapDef.truckSpawn || KEY_LOCATIONS.truckSpawn;
  const tankSpawn = mapDef.tankSpawn || { x: 1.8, z: 42 };
  const tankGoal = mapDef.tankGoal || { x: -1, z: 6 };
  const fobDepot = mapDef.fobDepot || KEY_LOCATIONS.fobDepot;
  const mapBarrels = mapDef.barrels || INITIAL_BARRELS;
  const mapGrates = mapDef.grates || METRO_GRATES;
  const mapVehicles = mapDef.vehicles || PROPS_VEHICLES;
  const mapBuildings = mapDef.buildings || BUILDINGS;
  const mapPosts = mapDef.sniperPosts || KEY_LOCATIONS.sniperPosts;
  const mapRoster = mapDef.squadRoster || SQUAD_ROSTER;
  const mapCivSpots = mapDef.civSpots || [
    { x: -7.8, z: -13.8 },
    { x: 24.5, z: 5.4 },
    { x: -24.5, z: 4.2 },
    { x: 5.2, z: -19.5 },
    { x: -11.8, z: 20.2 },
    { x: 18.5, z: -9.5 },
  ];

  const world = {
    op:null,
    difficulty: difficultyId(difficulty),
    priority: 'auto',
    mapId: mapDef.id,
    layoutSeed: mapDef.layoutSeed ?? null,
    mapDef,
    currentZone: 0,
    zoneRetreatBanner: '',
    started: false,
    ended: false,
    victory: false,
    time: 0,
    speed: 1,
    prevSpeed: 1,
    tacView: false,
    supplies: 185,
    bridgeHp: 100,
    maxBridgeHp: 100,
    kills: 0,
    civsSaved: 0,
    replacements: 0,
    civsTotal: 0,
    barricadesBuilt: 0,
    cratesDelivered: 0,
    gratesWelded: 0,
    powerRestores: 0,
    waveIndex: 0, // 0..4
    level: 1, // 1..5
    weaponTier: 1,
    focusTargetId: null,
    phase: 'prep', // 'prep' | 'active' | 'extraction'
    phaseTimer: WAVES[0].prep,
    spawnQueue: [],
    spawnTimer: 0,
    waveTotal: 0,
    waveBanner: '',
    clockHour: WAVES[0].clockHour,
    wind: { x: 0.72, z: 0.34, speed: 3.4, targetX: 0.72, targetZ: 0.34, shiftTimer: 22 },
    power: { online: true, hp: 100, maxHp: 100, blackoutTriggered: false },
    supplyCooldown: 0,
    screamWarnCooldown: 0,
    fobCrates: 4,
    nextId: 1,
    noiseGrid: new Float32Array(NOISE_RES * NOISE_RES),
    noisePeak: 0,
    radarEchoes: 0,
    radarPingTimer: 0,
    cameraShake: 0,
    heli: {
      active: false,
      x: 0,
      y: 28,
      z: helipad.z + 28.5,
      targetY: 7.5,
      targetZ: helipad.z,
      rotorAngle: 0,
      searchAngle: 0,
      downwash: 0,
      boarding: 0,
    },
    truck: {
      active: false,
      phase: 'idle', // 'idle' | 'in' | 'unload' | 'out'
      x: truckSpawn.x,
      z: truckSpawn.z,
      hp: 160,
      timer: 0,
      speed: 8.8,
      crates: 3,
      hasGun: true,
      gunAngle: -Math.PI / 2,
      fireCooldown: 0,
      muzzleTimer: 0,
      ammo: 320,
    },
    tank: {
      active: false,
      arriving: false,
      x: tankSpawn.x,
      z: tankSpawn.z,
      angle: -Math.PI / 2,
      turretAngle: -Math.PI / 2,
      hp: 650,
      maxHp: 650,
      ammo: 42,
      maxAmmo: 42,
      mgAmmo: 800,
      maxMgAmmo: 800,
      fireCooldown: 0,
      mgCooldown: 0,
      recoil: 0,
      targetId: null,
      goalX: tankGoal.x,
      goalZ: tankGoal.z,
      state: 'En reserva',
      muzzleTimer: 0,
      mgMuzzleTimer: 0,
      damageFlash: 0,
      repairBy: null,
      speed: 5.8,
    },
    civSpots: mapCivSpots.map((sp) => ({ ...sp })),
    soldiers: [],
    zombies: [],
    barricades: [],
    turrets: [],
    turretWrecks: [],
    grenades: [],
    mines: [],
    drones: [],
    medbays: [],
    flares: [],
    fires: [],
    barrels: mapBarrels.map((b) => ({ ...b })),
    grates: mapGrates.map((g) => ({ ...g })),
    civilians: [],
    vehicles: mapVehicles.map((v) => ({
      ...v,
      hp: v.hp ?? 250,
      maxHp: v.hp ?? 250,
      damageState: v.burning ? 'burning' : 'intact',
      flipAngle: 0,
      targetFlip: 0,
      exploded: false,
      climbable: true,
    })),
    buildings: mapBuildings.map((b) => ({ ...b })),
    sniperPosts: mapPosts.map((p) => ({
      ...p,
      hp: p.hp ?? 340,
      maxHp: p.maxHp ?? 340,
      collapsed: false,
      shake: 0,
    })),
    cratesOnGround: [],
    tracers: [],
    explosions: [],
    pendingExplosions: [],
    pendingAirstrikes: [],
    lampStates: initLampStates(mapDef),
    weldSparks: [],
    muzzleFlashes: [],
    // Efectos físicos persistentes / dinámicos
    craters: [],
    bloodDecals: [],
    debris: [],
    acidProjectiles: [],
    thrownRocks: [],
    fusionEvents: [],
    tankShells: [],
    flames: [],
    screams: [],
    bubbles: [],
    radioLog: [],
    aarFrames: [],
    aarTimer: 0,
    pendingEvents: [], // para audio/VFX one-shot
    levelCheckpoint: null,
  };

  // Inicializar pelotón (12 especialistas, dos de ellos francotiradores)
  for (const s of mapRoster) {
    // La avenida de partida rápida trae a Bravo. En la campaña conserva a
    // Prieto, con su arma y su progreso, en el mismo punto del despliegue.
    const regular=options && s.id==='s4' && s.role==='HVY' ? SQUAD_ROSTER.find(u=>u.id===s.id) : null;
    world.soldiers.push(buildSoldierObject(regular?{...regular,x:s.x,z:s.z}:s, s.id));
  }

  // Barricadas iniciales tácticas definidas por el mapa
  const initBars = mapDef.initialBarricades || [
    { x1: -7.8, z1: 9.8, x2: -3.8, z2: 9.8, built: 1.0, kind: 'sandbag' },
    { x1: 2.2, z1: 9.8, x2: 7.6, z2: 9.8, built: 1.0, kind: 'sandbag' },
    { x1: -16.2, z1: 7.4, x2: -12.0, z2: 7.4, built: 0.85, kind: 'sandbag' },
  ];
  for (const b of initBars) {
    addBarricadeSegment(world, b.x1, b.z1, b.x2, b.z2, b.built ?? 1.0, false, b.kind || 'sandbag');
  }

  // Torretas centinela desplegadas de inicio
  const initTurrets = mapDef.initialTurrets || [
    { x: -1.6, z: 8.6, angle: -Math.PI / 2, ammo: 500, hp: 160 },
  ];
  for (const tDef of initTurrets) {
    world.turrets.push({
      id: makeSeedId('tur', world.nextId++),
      x: tDef.x,
      z: tDef.z,
      angle: tDef.angle ?? -Math.PI / 2,
      baseAngle: tDef.angle ?? -Math.PI / 2,
      ammo: tDef.ammo ?? 500,
      maxAmmo: tDef.ammo ?? 500,
      heat: 0,
      overheated: false,
      hp: tDef.hp ?? 160,
      maxHp: tDef.hp ?? 160,
      fireCooldown: 0,
      range: 20.5,
      arc: 1.05,
      reloadingBy: null,
      muzzleTimer: 0,
      targetId: null,
    });
  }

  // Fuegos permanentes de ambientación (vehículos ardiendo + 2 focos sutiles de escombros, máx. 3)
  const initFires = mapDef.initialFires || [
    { x: -20.5, z: -2.2, intensity: 1.0, permanent: true, radius: 3.0 },
  ];
  for (const f of initFires) {
    if (world.fires.length >= 3) break;
    pushCappedFire(world, {
      x: f.x,
      z: f.z,
      intensity: f.intensity ?? 1.0,
      life: (f.permanent || f.life === null || f.life === undefined) ? Infinity : f.life,
      radius: f.radius ?? 3.0,
    });
  }
  const extraFires = EXTRA_AMBIENT_FIRES[mapDef.id] || [];
  for (const ef of extraFires) {
    if (world.fires.length >= 3) break;
    if (isInsideBuilding(world, ef.x, ef.z, 0.4)) continue;
    pushCappedFire(world, {
      x: ef.x,
      z: ef.z,
      intensity: ef.intensity,
      life: Infinity,
      radius: ef.radius,
    });
  }

  // Cajas de munición de reserva en el FOB
  spawnCrate(world, fobDepot.x - 1.2, fobDepot.z - 0.6);
  spawnCrate(world, fobDepot.x + 0.8, fobDepot.z - 0.4);

  // Primer mensaje de radio
  const intro = mapDef.radioIntro || [
    'Sector 04 en posición. Diez en la calle y dos francotiradores en altura.',
    'ESPACIO pausa · TAB táctica · V primera persona · Y munición · K franco.',
  ];
  pushRadio(world, intro[0], 'cyan');
  if (intro[1]) pushRadio(world, intro[1], 'white');

  // Guardar checkpoint limpio del NIVEL 1
  beginOperation(world,options,seed);
  planRaids(world);
  saveLevelCheckpoint(world);

  // Snapshot inicial para el AAR
  recordAARFrame(world);
  return world;
}

export function switchMap(world, mapId, seed = null) {
  const fresh = createInitialWorld(mapId, seed, world?.difficulty);
  if (world && typeof world === 'object') {
    Object.assign(world, fresh);
    return world;
  }
  return fresh;
}

export function restartCurrentLevel(world) {
  const cp = world.levelCheckpoint;
  if (!cp) {
    const fresh = createInitialWorld(world.mapId || 'encrucijada', world.layoutSeed ?? null, world.difficulty);
    fresh.started = true;
    Object.assign(world, fresh);
    return true;
  }

  const mapId = cp.mapId || world.mapId || 'encrucijada';
  const layoutSeed = cp.layoutSeed ?? world.layoutSeed ?? null;
  const mapDef = cp.mapDef || getMapDef(mapId, layoutSeed);
  const helipad = mapDef.helipad || KEY_LOCATIONS.helipad;
  const truckSpawn = mapDef.truckSpawn || KEY_LOCATIONS.truckSpawn;
  const tankSpawn = mapDef.tankSpawn || { x: 1.8, z: 42 };
  const tankGoal = mapDef.tankGoal || { x: -1, z: 6 };

  world.difficulty = cp.difficulty;
  world.op = cp.op ? structuredClone(cp.op) : null;
  if(world.op)world.op.intro=null;
  // Los atacantes no se restauran al reintentar. Tampoco sus efectos
  // vinculados, que podrían bloquear la apertura de un túnel nuevo.
  if(world.op)world.op.hazards=world.op.hazards.filter(h=>!['tunnel','shock','hook'].includes(h.type));
  world.priority = cp.priority;
  world.mapId = mapId;
  world.layoutSeed = mapDef.layoutSeed ?? layoutSeed;
  world.mapDef = mapDef;
  world.currentZone = cp.currentZone || 0;
  world.time = cp.time ?? 0;
  world.radioLog = [];
  lastRatRadioTime.delete(world);
  world.zoneRetreatBanner = '';
  world.started = true;
  world.ended = false;
  world.victory = false;
  world.speed = 1;
  world.prevSpeed = 1;
  world.supplies = Math.max(140, cp.supplies);
  world.bridgeHp = Math.max(world.maxBridgeHp || 100, cp.bridgeHp);
  world.kills = cp.kills;
  world.civsSaved = cp.civsSaved;
  world.replacements = cp.replacements;
  world.civsTotal = cp.civsTotal;
  world.barricadesBuilt = cp.barricadesBuilt;
  world.cratesDelivered = cp.cratesDelivered;
  world.gratesWelded = cp.gratesWelded;
  world.powerRestores = cp.powerRestores;
  world.waveIndex = cp.waveIndex;
  world.level = world.op?.round||cp.waveIndex+1;
  world.weaponTier = cp.weaponTier || 1;
  world.focusTargetId = null;
  const wave = operationWave(world);
  world.phase = 'prep';
  world.phaseTimer = wave.prep;
  world.spawnQueue = [];
  world.spawnTimer = 0;
  world.waveTotal = 0;
  world.waveBanner = `NIVEL ${wave.num}: ${wave.name}`;
  world.clockHour = wave.clockHour;
  world.power = { ...cp.power, online: true, hp: Math.max(cp.power.hp || 100, 100) };
  world.supplyCooldown = 0;
  world.screamWarnCooldown = 0;
  world.fobCrates = Math.max(4, cp.fobCrates);
  world.nextId = Math.max(world.nextId || 1, cp.nextId);
  world.noiseGrid.fill(0);
  world.noisePeak = 0;
  world.radarEchoes = 0;
  world.radarPingTimer = 0;
  world.cameraShake = 0;

  world.heli = {
    active: false,
    x: 0,
    y: 28,
    z: helipad.z + 28.5,
    targetY: 7.5,
    targetZ: helipad.z,
    rotorAngle: 0,
    searchAngle: 0,
    downwash: 0,
    boarding: 0,
  };
  world.truck = {
    active: false,
    phase: 'idle',
    x: truckSpawn.x,
    z: truckSpawn.z,
    hp: 160,
    timer: 0,
    speed: 8.8,
    crates: 3,
    hasGun: true,
    gunAngle: -Math.PI / 2,
    fireCooldown: 0,
    muzzleTimer: 0,
    ammo: 320,
  };
  world.tank = cp.tank
    ? {
      ...cp.tank,
      hp: cp.tank.maxHp ?? 650,
      ammo: cp.tank.maxAmmo ?? 42,
      mgAmmo: cp.tank.maxMgAmmo ?? 800,
      fireCooldown: 0,
      mgCooldown: 0,
      recoil: 0,
      targetId: null,
      muzzleTimer: 0,
      mgMuzzleTimer: 0,
      damageFlash: 0,
      repairBy: null,
    }
    : {
      active: false,
      arriving: false,
      x: tankSpawn.x,
      z: tankSpawn.z,
      angle: -Math.PI / 2,
      turretAngle: -Math.PI / 2,
      hp: 650,
      maxHp: 650,
      ammo: 42,
      maxAmmo: 42,
      mgAmmo: 800,
      maxMgAmmo: 800,
      fireCooldown: 0,
      mgCooldown: 0,
      recoil: 0,
      targetId: null,
      goalX: tankGoal.x,
      goalZ: tankGoal.z,
      state: 'En reserva',
      muzzleTimer: 0,
      mgMuzzleTimer: 0,
      damageFlash: 0,
      repairBy: null,
      speed: 5.8,
    };
  world.buildings = (mapDef.buildings || BUILDINGS).map((b) => ({ ...b }));
  world.civSpots = (mapDef.civSpots || world.civSpots || []).map((sp) => ({ ...sp }));
  world.sniperPosts = (cp.sniperPosts || mapDef.sniperPosts || KEY_LOCATIONS.sniperPosts).map((p) => ({
    ...p,
    hp: p.hp ?? p.maxHp ?? 340,
    maxHp: p.maxHp ?? 340,
    collapsed: Boolean(p.collapsed),
    shake: 0,
  }));
  world.vehicles = (cp.vehicles || mapDef.vehicles || PROPS_VEHICLES).map((v) => ({
    ...v,
    hp: v.hp ?? v.maxHp ?? 250,
    maxHp: v.maxHp ?? v.hp ?? 250,
    damageState: v.damageState || (v.burning ? 'burning' : 'intact'),
    flipAngle: v.flipAngle || 0,
    targetFlip: v.targetFlip || 0,
    exploded: Boolean(v.exploded),
    climbable: v.climbable !== false,
  }));

  // Solo vuelven quienes llegaron vivos al inicio de esta oleada.
  world.soldiers = cp.soldiers.map((s, idx) => {
    const rankMeta = computeSoldierRank(s.role);
    const radioOfficer = Boolean(s.radioOfficer ?? rankMeta.radioOfficer);
    return {
      ...s,
      rank: Number.isFinite(s.rank) ? s.rank : rankMeta.rank,
      rankTitle: s.rankTitle || rankMeta.rankTitle,
      isVIP: Boolean(s.isVIP ?? rankMeta.isVIP),
      radioOfficer,
      accuracy: Number.isFinite(s.accuracy) ? clamp(s.accuracy, 0.52, 0.95) : computeSoldierAccuracy(s.id, s.role),
      commsCooldown: radioOfficer ? 10 : 0,
      airstrikeCallTimer: 0,
      airstrikeTargetX: null,
      airstrikeTargetZ: null,
      draggingId: null,
      draggedBy: null,
      pinnedBy: null,
      ammoResupplyTargetId: null,
      devourProgress: 0,
      headshots: s.headshots || 0,
      lowHpRetreat: false,
      persona: s.persona ? { ...s.persona } : computeSoldierPersona(s.id, s.role),
      assignedSector: s.assignedSector || computeAssignedSector({ x: s.homeX, z: s.homeZ }),
      decisionTimer: (idx * 0.025) % 0.25,
      decisionLock: 0,
      coverSlotId: null,
      targetId: null,
      aimTargetX: undefined,
      aimTargetY: undefined,
      aimTargetZ: undefined,
      intent: s.isElevated ? 'hold' : 'patrol',
      intentGoalX: null,
      intentGoalZ: null,
      intentTone: 'cover',
      x: s.homeX,
      y: s.isElevated ? (s.homeY ?? 4.5) : 0,
      z: s.homeZ,
      vx: 0,
      vz: 0,
      angle: -Math.PI / 2,
      hp: s.alive ? s.maxHp : 0,
      ammo: s.alive ? s.maxAmmo : 0,
      alive: s.alive,
      lastSpeech: null,
      lastCallOrder: null,
      lastSpokeAt: -20,
      barkCooldown: 0,
      lastStandWarned: false,
      handsBusy: false,
      downed: false,
      bleedTimer: 0,
      stress: 0.08,
      panic: false,
      panicTimer: 0,
      carryingCrate: false,
      order: null,
      directive:s.directive?{...s.directive,next:0}:null,
      selected: false,
      fireCooldown: 0,
      reloadTimer: 0,
      recoil: 0,
      hitFlash: 0,
      muzzleTimer: 0,
      posture: 'stand',
      stunTimer: 0,
      suppression: 0,
      weaponTier: s.weaponTier || world.weaponTier || 1,
      splash: s.splash || 0,
      cone: s.cone || 0,
      pierceCount: s.pierceCount || (s.role === 'SNP' ? 2 : 1),
      grenades: s.isElevated ? 0 : (s.maxGrenades ?? 1),
      maxGrenades: s.isElevated ? 0 : (s.maxGrenades ?? 1),
      grenadeCooldown: 0,
      vaultY: 0,
      state: s.alive ? (s.isElevated ? 'Nido elevado' : 'Cobertura') : s.state,
    };
  });

  world.zombies = [];
  world.civilians = (cp.civilians || []).map(c=>({...c}));
  world.barricades = cp.barricades.map((b) => ({
    ...b,
    kind: b.kind || 'sandbag',
    hp: b.maxHp,
    built: Math.max(0.85, b.built),
  }));
  world.turretWrecks = (cp.turretWrecks || []).map((w) => ({ ...w }));
  world.turrets = cp.turrets.map((t) => ({
    ...t,
    ammo: t.maxAmmo,
    hp: t.maxHp,
    heat: 0,
    overheated: false,
    reloadingBy: null,
    targetId: null,
    muzzleTimer: 0,
  }));
  world.mines = (cp.mines || []).map((m) => ({ ...m }));
  world.drones = (cp.drones || []).map((d) => ({ ...d, targetId: null, muzzleTimer: 0 }));
  world.medbays = (cp.medbays || []).map((m) => ({ ...m }));
  world.grenades = (cp.grenades || []).map((g) => ({ ...g }));
  world.barrels = cp.barrels.map((br) => ({ ...br, alive: true, hp: 28 }));
  world.grates = cp.grates.map((g) => ({ ...g, open: false, seal: Math.max(g.seal, 100), spawnTimer: 0 }));
  world.cratesOnGround = cp.cratesOnGround.map((c) => ({ ...c, claimedBy: null }));
  world.flares = [];
  world.fires = cp.fires.map((f) => ({ ...f }));
  world.craters = cp.craters.map((c) => ({ ...c }));
  world.bloodDecals = cp.bloodDecals.map((d) => ({ ...d }));
  world.debris = [];
  world.acidProjectiles = [];
  world.thrownRocks = [];
  world.fusionEvents = [];
  world.tankShells = [];
  world.flames = [];
  world.screams = [];
  world.tracers = [];
  world.explosions = [];
  world.pendingExplosions = [];
  world.pendingAirstrikes = [];
  world.lampStates = (cp.lampStates || initLampStates(mapDef)).map((l) => ({
    ...l,
    hp: l.hp ?? l.maxHp ?? 90,
    maxHp: l.maxHp ?? 90,
    fallen: Boolean(l.fallen),
    fallAngle: l.fallAngle || 0,
    fallDir: Number.isFinite(l.fallDir) ? l.fallDir : Math.atan2(0, -Math.sign(l.x || 1)),
    shake: 0,
  }));
  world.weldSparks = [];
  world.muzzleFlashes = [];
  world.bubbles = [];
  world.pendingEvents = [];
  // Mantener las oleadas superadas en la repetición y descartar el intento fallido.
  world.aarFrames = world.aarFrames.filter(f=>f.wave<wave.num&&f.t<=cp.time);
  world.aarTimer = 0;

  planRaids(world);
  saveLevelCheckpoint(world);
  pushRadio(world, `Reintento del NIVEL ${wave.num} (${wave.name}). Pelotón y puente restablecidos.`, 'cyan');
  recordAARFrame(world);
  return true;
}

export function pushEvent(world, type, payload = {}) {
  world.pendingEvents.push({ type, ...payload });
}

export function pushRadio(world, text, tone = 'white') {
  const clockStr = formatClock(world.clockHour);
  world.radioLog.unshift({ time: clockStr, text, tone, id: world.nextId++ });
  if (world.radioLog.length > 6) world.radioLog.pop();
  if (tone === 'red' || tone === 'cyan') {
    pushEvent(world, 'radio', { tone });
  }
}

export const pushBubble = speak;

export function addNoise(world, x, z, amount) {
  const { halfX, halfZ } = getMapHalfs(world);
  const gx = Math.floor(((x + halfX) / (halfX * 2)) * NOISE_RES);
  const gz = Math.floor(((z + halfZ) / (halfZ * 2)) * NOISE_RES);
  if (gx < 0 || gx >= NOISE_RES || gz < 0 || gz >= NOISE_RES) return;
  const idx = gz * NOISE_RES + gx;
  world.noiseGrid[idx] = Math.min(1.0, world.noiseGrid[idx] + amount);
  const spill = amount * 0.35;
  for (let i = 0; i < SPILL_DIRS.length; i++) {
    const nx = gx + SPILL_DIRS[i][0];
    const nz = gz + SPILL_DIRS[i][1];
    if (nx >= 0 && nx < NOISE_RES && nz >= 0 && nz < NOISE_RES) {
      const ni = nz * NOISE_RES + nx;
      world.noiseGrid[ni] = Math.min(1.0, world.noiseGrid[ni] + spill);
    }
  }
}

export function sampleNoise(world, x, z) {
  const { halfX, halfZ } = getMapHalfs(world);
  const gx = clamp(Math.floor(((x + halfX) / (halfX * 2)) * NOISE_RES), 0, NOISE_RES - 1);
  const gz = clamp(Math.floor(((z + halfZ) / (halfZ * 2)) * NOISE_RES), 0, NOISE_RES - 1);
  return world.noiseGrid[gz * NOISE_RES + gx];
}

export function addCrater(world, x, z, radius = 2.6) {
  if (!world.craters) world.craters = [];
  if (world.craters.length >= MAX_CRATERS) {
    world.craters.shift();
  }
  world.craters.push({
    id: makeSeedId('crt', world.nextId++),
    x,
    z,
    radius: clamp(radius, 1.4, 5.2),
    rot: randRange(0, Math.PI * 2),
    age: 0,
  });
}

export function addBloodDecal(world, x, z, type = 'walker') {
  if (!world.bloodDecals) world.bloodDecals = [];
  if (world.bloodDecals.length >= MAX_BLOOD_DECALS) {
    world.bloodDecals.shift();
  }
  let color = 0x5c0f16;
  let radius = randRange(0.55, 1.05);
  if (type === 'spitter' || type === 'acid') {
    color = 0x5ee02f;
    radius = randRange(0.85, 1.55);
  } else if (type === 'hazmat') {
    color = 0xd4a428;
    radius = randRange(0.8, 1.35);
  } else if (type === 'brute') {
    color = 0x450810;
    radius = randRange(1.1, 1.75);
  } else if (type === 'amalgam') {
    color = 0x3b0518;
    radius = randRange(1.85, 2.6);
  } else if (type === 'charger') {
    color = 0x5c1118;
    radius = randRange(0.95, 1.45);
  } else if (type === 'hurler') {
    color = 0x4c5c26;
    radius = randRange(0.9, 1.4);
  } else if (type === 'rat') {
    color = 0x4b0b12;
    radius = randRange(0.28, 0.48);
  }
  world.bloodDecals.push({
    id: makeSeedId('bld', world.nextId++),
    x: x + randRange(-0.22, 0.22),
    z: z + randRange(-0.22, 0.22),
    radius,
    rot: randRange(0, Math.PI * 2),
    color,
    type,
  });
}

export function spawnDebrisBurst(world, x, z, count = 14, power = 1.0, colors = [0x333333, 0x554c43, 0xff7722, 0x222222]) {
  if (!world.debris) world.debris = [];
  for (let i = 0; i < count; i++) {
    if (world.debris.length >= MAX_DEBRIS) {
      world.debris.shift();
    }
    const ang = randRange(0, Math.PI * 2);
    const spd = randRange(2.2, 8.8) * power;
    const maxLife = randRange(0.65, 1.65);
    world.debris.push({
      x: x + randRange(-0.35, 0.35),
      y: randRange(0.2, 0.9),
      z: z + randRange(-0.35, 0.35),
      vx: Math.cos(ang) * spd,
      vy: randRange(4.0, 10.5) * power,
      vz: Math.sin(ang) * spd,
      rot: randRange(0, Math.PI * 2),
      vrot: randRange(-9, 9),
      size: randRange(0.12, 0.32),
      color: pick(colors),
      life: maxLife,
      maxLife,
    });
  }
}

export function spawnRatSwarm(world, x, z, count = 5) {
  const total = Math.max(0, Math.floor(count));
  if (total <= 0) return 0;
  let spawned = 0;
  for (let i = 0; i < total; i++) {
    if (world.zombies.length >= MAX_ZOMBIES) break;
    const ang = (i / total) * Math.PI * 2 + randRange(-0.35, 0.35);
    const rad = randRange(0.35, 1.85);
    const pos = {
      x: x + Math.cos(ang) * rad,
      z: z + Math.sin(ang) * rad,
    };
    resolveObstaclePush(world, pos, 0.25);
    spawnZombie(world, 'rat', pos.x, pos.z);
    spawned++;
  }
  if (spawned > 0) {
    pushEvent(world, 'ratsBurst', { x, z, count: spawned });
    const last = lastRatRadioTime.get(world) ?? -99;
    if (spawned >= 5 && (world.time - last) >= 5.0) {
      lastRatRadioTime.set(world, world.time);
      pushRadio(world, `¡Enjambre de ${spawned} ratitas zombi brotando del cadáver!`, 'red');
      const near = world.soldiers
        .filter((s) => s.alive && !s.downed)
        .sort((a, b) => dist2(a.x, a.z, x, z) - dist2(b.x, b.z, x, z))[0];
      if (near && BARKS.ratsBurst) pushBubble(world, near, BARKS.ratsBurst, 'red', 2.8, 3);
    }
  }
  return spawned;
}

export function killZombie(world, z, killerSoldier = null) {
  if (!z || !z.alive) return;
  z.alive = false;
  world.kills++;
  if (killerSoldier) killerSoldier.kills++;
  if (world.focusTargetId === z.id) world.focusTargetId = null;
  if(world.op&&z.boss){
    world.op.bossDefeated=true;
    world.supplies+=70;
    pushRadio(world,z.boss+' abatido · +70','cyan');
    pushEvent(world,'deploy',{x:z.x,z:z.z});
  }
  if(world.op&&z.type==='bloated'){
    world.op.hazards.push({x:z.x,z:z.z,type:'gas',r:4.7,left:7,tick:0});
    pushEvent(world,'scream',{x:z.x,z:z.z});
  }
  if(z.type==='carrier'&&!z.fused){
    for(let i=0;i<3;i++)spawnZombie(world,i?'rat':'crawler',z.x+Math.sin(i*2),z.z+Math.cos(i*2));
  }
  addBloodDecal(world, z.x, z.z, z.type);
  pushEvent(world, 'blood', {
    x: z.x,
    y: z.lowProfile ? 0.35 : 1.0,
    z: z.z,
    dx: 0,
    dz: 0,
    count: z.type === 'amalgam' ? 22 : (z.type === 'brute' ? 14 : (z.type === 'rat' ? 3 : 7)),
    scale: z.type === 'amalgam' ? 1.1 : (z.type === 'rat' ? 0.35 : 0.72),
  });
  if (z.type === 'hazmat') {
    // A volatile killed by the last round at point blank still strikes the sentry.
    for (let i=world.turrets.length-1; i>=0; i--) {
      const t=world.turrets[i];
      if (dist2(z.x, z.z, t.x, t.z) <= 1.55 ** 2) shatterTurret(world, t, z);
    }
    world.pendingExplosions = world.pendingExplosions || [];
    world.pendingExplosions.push({ x: z.x, z: z.z, r: 5.5, d: 105 });
    pushRadio(world, '¡Hazmat volátil detonado!', 'amber');
  }
  if (!z.fused) {
    if (z.type === 'brute') {
      spawnRatSwarm(world, z.x, z.z, 5 + Math.floor(Math.random() * 3));
    } else if (z.type === 'charger') {
      spawnRatSwarm(world, z.x, z.z, 4 + Math.floor(Math.random() * 2));
    } else if (z.type === 'amalgam') {
      spawnRatSwarm(world, z.x, z.z, 10 + Math.floor(Math.random() * 5));
    }
  }
}

export function addBarricadeSegment(world, x1, z1, x2, z2, built = 0.0, countCost = true, kind = 'sandbag') {
  const len = dist(x1, z1, x2, z2);
  if (len < 1.2) return 0;
  const bounds = getMapBounds(world);
  const maxBarZ = Math.min(bounds.maxZ - 1.0, bounds.canalZ + 6.0);
  const isBunker = kind === 'bunker';
  const isConcrete = kind === 'concrete';
  const normKind = isBunker ? 'bunker' : (isConcrete ? 'concrete' : 'sandbag');
  const cost = (isBunker || isConcrete) ? COSTS.concreteWall : COSTS.barricadeSegment;
  const maxHp = (isBunker ? 460 : (isConcrete ? 400 : 140)) *
    (world.soldiers.some(s=>s.alive&&s.role==='ING'&&s.branch===1)?1.25:1);
  const startHp = built >= 1 ? maxHp : (isBunker ? 180 : (isConcrete ? 140 : 45));
  const steps = Math.max(1, Math.round(len / 2.2));
  let added = 0;
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const mx = x1 + (x2 - x1) * ((t0 + t1) * 0.5);
    const mz = z1 + (z2 - z1) * ((t0 + t1) * 0.5);
    if (isInsideBuilding(world, mx, mz, 0.8)) continue;
    if (mz > maxBarZ || mz < bounds.minZ + 1.0 || mx < bounds.minX + 0.5 || mx > bounds.maxX - 0.5) continue;
    if (countCost && world.supplies < cost) break;
    if (world.barricades.some((b) => dist2(b.x, b.z, mx, mz) < 1.5)) continue;
    const angle = Math.atan2(z2 - z1, x2 - x1);
    if (countCost) world.supplies -= cost;
    world.barricades.push({
      id: makeSeedId('bar', world.nextId++),
      x: mx,
      z: mz,
      angle,
      length: Math.min(2.6, len / steps),
      hp: startHp,
      maxHp,
      built,
      kind: normKind,
    });
    added++;
    if (countCost) world.barricadesBuilt++;
  }
  return added;
}

export function addConcreteWallSegment(world, x1, z1, x2, z2, built = 0.35, countCost = true) {
  const added = addBarricadeSegment(world, x1, z1, x2, z2, built, countCost, 'concrete');
  if (added > 0 && countCost) {
    const near = world.soldiers.find((s) => s.alive && !s.downed && !s.isElevated);
    if (near && BARKS.concreteBuilt) pushBubble(world, near, BARKS.concreteBuilt, 'cyan', 2.4, 2);
    pushRadio(world, `Muro de hormigón desplegado (+${added} tramo${added > 1 ? 's' : ''}).`, 'cyan');
  }
  return added;
}

// A new command, retreat or destruction can interrupt a delivery mid-route.
// Release the old reservation and leave the physical crate at the runner's feet.
export function cancelDelivery(world,s) {
  if (s.order?.type==='reloadTurret') {
    const t=world.turrets.find(t=>t.id===s.order.targetId);
    if (t?.reloadingBy===s.id) t.reloadingBy=null;
  }
  if (s.carryingCrate) spawnCrate(world,s.x,s.z);
  s.carryingCrate=false;
  s.ammoResupplyTargetId=null;
}

// A destroyed sentry leaves the active roster permanently. Keep the wreck
// separate from short-lived debris, so refills and repair orders cannot see it.
export function shatterTurret(world, t, attacker) {
  const index = world.turrets.indexOf(t);
  if (index < 0) return false;
  const { id, x, z } = t;
  for (const obstacle of navigatorFor(world).obstacles) {
    if (segmentInFootprint(obstacle, attacker.x, attacker.z, x, z, .015)) return false;
  }
  t.alive = false;
  t.hp = t.ammo = t.muzzleTimer = 0;
  t.reloadingBy = t.targetId = null;
  world.turrets.splice(index, 1);
  world.turretWrecks.push({ id, x, z, angle: Math.atan2(z-attacker.z, x-attacker.x), cause: attacker.type });
  for (const s of world.soldiers) {
    if (s.order?.type !== 'reloadTurret' || s.order.targetId !== id) continue;
    cancelDelivery(world,s);
    s.order = s.intentGoalX = s.intentGoalZ = null;
  }
  spawnDebrisBurst(world, x, z, 17, 1.17, [0x28313c, 0x929260, 0xf9ac36, 0x192331]);
  world.cameraShake = Math.min(1, world.cameraShake + .32);
  pushEvent(world, 'break', {id, x, z, metal:true});
  return true;
}

export function deployTurret(world, x, z, targetX, targetZ) {
  const bounds = getMapBounds(world);
  if (world.turrets.length >= COSTS.maxTurrets) {
    pushRadio(world, `Límite operativo de ${COSTS.maxTurrets} torretas alcanzado.`, 'amber');
    return false;
  }
  if (world.supplies < COSTS.turret) {
    pushRadio(world, `Suministros insuficientes para torreta (${COSTS.turret}).`, 'amber');
    return false;
  }
  if (
    isInsideBuilding(world, x, z, 1.0)
    || x < bounds.minX + 1.0 || x > bounds.maxX - 1.0
    || z < bounds.minZ + 1.0 || z > Math.min(bounds.maxZ - 1.0, bounds.canalZ + 5.0)
  ) return false;
  if (world.turretWrecks.some((w) => dist2(x,z,w.x,w.z) < 1.5 ** 2)) return false;
  world.supplies -= COSTS.turret;
  const angle = Math.atan2(targetZ - z, targetX - x);
  const t = {
    id: makeSeedId('tur', world.nextId++),
    x,
    z,
    angle,
    baseAngle: angle,
    ammo: 500,
    maxAmmo: 500,
    heat: 0,
    overheated: false,
    hp: 160,
    maxHp: 160,
    fireCooldown: 0,
    range: 20.5,
    arc: 1.05,
    reloadingBy: null,
    muzzleTimer: 0,
    targetId: null,
  };
  world.turrets.push(t);
  pushEvent(world, 'deploy', { x, z });
  pushRadio(world, 'Torreta centinela desplegada (500 balas).', 'cyan');
  return true;
}

export function placeMinefield(world, x, z) {
  const bounds = getMapBounds(world);
  if (world.supplies < COSTS.mine) {
    pushRadio(world, `Suministros insuficientes para minas (${COSTS.mine}).`, 'amber');
    return false;
  }
  if (
    isInsideBuilding(world, x, z, 0.8)
    || x < bounds.minX + 0.5 || x > bounds.maxX - 0.5
    || z < bounds.minZ + 0.5 || z > Math.min(bounds.maxZ - 1.0, bounds.canalZ + 5.0)
  ) return false;
  world.supplies -= COSTS.mine;
  if (!world.mines) world.mines = [];
  const baseAng = randRange(0, Math.PI * 2);
  for (let i = 0; i < 3; i++) {
    const ang = baseAng + (i * Math.PI * 2) / 3;
    const mx = clamp(x + Math.cos(ang) * 0.95, bounds.minX + 0.8, bounds.maxX - 0.8);
    const mz = clamp(z + Math.sin(ang) * 0.95, bounds.minZ + 0.8, bounds.maxZ - 0.8);
    world.mines.push({
      id: makeSeedId('min', world.nextId++),
      x: mx,
      z: mz,
      radius: 1.55,
      blastRadius: world.soldiers.some(s=>s.alive&&s.role==='ING'&&s.branch===0)?6:4.8,
      damage: 190,
      armed: true,
      armTimer: 0.45,
      alive: true,
    });
  }
  pushEvent(world, 'deploy', { x, z, kind: 'mine' });
  pushRadio(world, 'Campo de 3 minas de proximidad desplegado.', 'amber');
  return true;
}

export function deployDrone(world, x, z) {
  const bounds = getMapBounds(world);
  if (!world.drones) world.drones = [];
  if (world.drones.length >= COSTS.maxDrones) {
    pushRadio(world, `Límite operativo de ${COSTS.maxDrones} drones alcanzado.`, 'amber');
    return false;
  }
  if (world.supplies < COSTS.drone) {
    pushRadio(world, `Suministros insuficientes para dron (${COSTS.drone}).`, 'amber');
    return false;
  }
  if (
    isInsideBuilding(world, x, z, 0.3)
    || x < bounds.minX + 0.5 || x > bounds.maxX - 0.5
    || z < bounds.minZ + 0.5 || z > bounds.maxZ - 0.5
  ) return false;
  world.supplies -= COSTS.drone;
  const drone = {
    id: makeSeedId('drn', world.nextId++),
    x,
    y: 6.2,
    z,
    homeX: x,
    homeZ: z,
    angle: -Math.PI / 2,
    orbitAngle: randRange(0, Math.PI * 2),
    hp: 120,
    maxHp: 120,
    ammo: 400,
    maxAmmo: 400,
    fireCooldown: 0,
    range: 19.5,
    damage: 19,
    targetId: null,
    muzzleTimer: 0,
    alive: true,
  };
  world.drones.push(drone);
  pushEvent(world, 'deploy', { x, z, kind: 'drone' });
  const near = world.soldiers.find((s) => s.alive && !s.downed);
  if (near && BARKS.droneDeploy) pushBubble(world, near, BARKS.droneDeploy, 'cyan', 2.4, 2);
  pushRadio(world, 'Dron centinela desplegado (400 balas).', 'cyan');
  return true;
}

export function deployMedbay(world, x, z) {
  const bounds = getMapBounds(world);
  if (!world.medbays) world.medbays = [];
  if (world.medbays.length >= COSTS.maxMedbays) {
    pushRadio(world, `Límite operativo de ${COSTS.maxMedbays} puestos médicos alcanzado.`, 'amber');
    return false;
  }
  if (world.supplies < COSTS.medbay) {
    pushRadio(world, `Suministros insuficientes para puesto médico (${COSTS.medbay}).`, 'amber');
    return false;
  }
  if (
    isInsideBuilding(world, x, z, 0.9)
    || x < bounds.minX + 0.8 || x > bounds.maxX - 0.8
    || z < bounds.minZ + 0.8 || z > Math.min(bounds.maxZ - 1.0, bounds.canalZ + 5.0)
  ) return false;
  world.supplies -= COSTS.medbay;
  const mb = {
    id: makeSeedId('med', world.nextId++),
    x,
    z,
    hp: 200,
    maxHp: 200,
    radius: 5.2,
    healPulse: 0,
    charges: 18,
    maxCharges: 18,
    alive: true,
  };
  world.medbays.push(mb);
  pushEvent(world, 'deploy', { x, z, kind: 'medbay' });
  const med = world.soldiers.find((s) => s.alive && !s.downed && s.role === 'MED') || world.soldiers.find((s) => s.alive && !s.downed);
  if (med && BARKS.medbayHeal) pushBubble(world, med, BARKS.medbayHeal, 'cyan', 2.6, 2);
  pushRadio(world, 'Puesto médico de campaña desplegado (18 cargas).', 'cyan');
  return true;
}

export function recruitSoldier(world, role = 'FUS', x = null, z = null, free = false) {
  const upper = String(role || 'FUS').toUpperCase();
  const rawTpl = SOLDIER_TEMPLATES[upper] || FALLBACK_ROLE_TEMPLATES[upper];
  const cleanRole = rawTpl ? upper : 'FUS';
  const tpl = rawTpl || SOLDIER_TEMPLATES.FUS;
  const cost = RECRUIT_COSTS[cleanRole] ?? COSTS.recruitFus;
  const aliveCount = world.soldiers.filter((s) => s.alive).length;
  if (aliveCount >= COSTS.maxSoldiers) {
    if (!free) {
      pushRadio(world, `Tope táctico de ${COSTS.maxSoldiers} soldados alcanzado.`, 'amber');
    }
    return null;
  }
  if (!free && world.supplies < cost) {
    pushRadio(world, `Necesitas ${cost} de suministro para reclutar ${cleanRole}.`, 'amber');
    return null;
  }

  let sx = x;
  let sz = z;
  let sy = 0;
  let isElevated = false;
  let postId = null;

  if (cleanRole === 'SNP') {
    const posts = (world.sniperPosts || KEY_LOCATIONS.sniperPosts).filter((p) => !p.collapsed);
    // Si hay un nido elevado intacto y vacío, priorizarlo automáticamente o si el clic está cerca
    const freePost = posts.find((p) =>
      !world.soldiers.some((s) => s.alive && s.isElevated && s.postId === p.id)
    );
    const nearPost = (sx !== null && sz !== null)
      ? posts.find((p) => dist(sx, sz, p.x, p.z) < 3.6 && !world.soldiers.some((s) => s.alive && s.isElevated && s.postId === p.id))
      : null;

    if (nearPost) {
      sx = nearPost.x;
      sz = nearPost.z;
      sy = nearPost.y;
      isElevated = true;
      postId = nearPost.id;
    } else if (freePost && (sx === null || sz === null)) {
      sx = freePost.x;
      sz = freePost.z;
      sy = freePost.y;
      isElevated = true;
      postId = freePost.id;
    } else if (sx === null || sz === null) {
      sx = randRange(-11, 11);
      sz = randRange(12, 16);
    }
  } else if (sx === null || sz === null) {
    sx = randRange(-4.5, 4.5);
    sz = randRange(15.5, 19.0);
  }

  const pos = { x: sx, z: sz };
  if (!isElevated) {
    resolveObstaclePush(world, pos, 0.65);
  }

  // La tarjeta se reutiliza, pero el parte y el expediente conservan la baja.
  if (world.soldiers.length >= COSTS.maxSoldiers) {
    const deadIdx = world.soldiers.findIndex((s) => !s.alive);
    if (deadIdx >= 0) {
      const [lost] = world.soldiers.splice(deadIdx, 1);
      world.replacements++;
      if (world.op?.mode==='story'&&SQUAD_ROSTER.some(s=>s.id===lost.id)) {
        const {id,name,role,reserve,kills,headshots,healXP,revives,welds,reloadsDone}=lost;
        world.op.fallen[id]={id,name,role,reserve,kills,headshots,healXP,revives,welds,reloadsDone,alive:false};
      }
    }
  }

  const tierSpec = getWeaponTierSpec(world.weaponTier);
  const taken = new Set(world.soldiers.map(s=>s.name.split(' "')[0].split(' ').at(-1)));
  const surname = pick(RECRUIT_NAMES.filter(name=>!taken.has(name)));
  const prefixMap = {
    SNP: 'Franco',
    HVY: 'Art.',
    PYRO: 'Piro',
    EXO: 'Exo',
    MED: 'Méd.',
    ING: 'Ing.',
    SGT: 'Sgt.',
    MG: 'Ametr.',
    TAC: 'Tác.',
    FUS: 'Sold.',
  };
  const roleNameMap = {
    SNP: 'Francotirador',
    HVY: 'Artillero pesado',
    PYRO: 'Lanzallamas',
    EXO: 'Railgun antimaterial',
    MED: 'Médico de combate',
    ING: 'Ingeniero',
    SGT: 'Sargento',
    MG: 'Ametrallador',
    TAC: 'Especialista táctico',
    FUS: 'Refuerzo fusilero',
  };
  const label = `${prefixMap[cleanRole] || 'Sold.'} ${surname}`;
  const scaledMaxAmmo = Math.round(tpl.maxAmmo * tierSpec.ammoMult);
  const { accuracy: _tplAcc, ...tplBase } = tpl;
  const soldier = buildSoldierObject(
    {
      ...tplBase,
      damage: Math.round(tpl.damage * tierSpec.dmgMult),
      fireRate: Number((tpl.fireRate * tierSpec.fireRateMult).toFixed(2)),
      maxAmmo: scaledMaxAmmo,
      ammo: scaledMaxAmmo,
      weaponTier: tierSpec.tier,
      role: cleanRole,
      name: label,
      x: pos.x,
      y: sy,
      z: pos.z,
      isElevated,
      postId,
      stance: cleanRole === 'SNP' ? 'hold' : 'auto',
    },
    makeSeedId('sol', world.nextId++),
    tierSpec.tier
  );

  if (!free) world.supplies -= cost;
  // Repartir los refuerzos sin cambiar las asignaciones del jugador.
  const sizes=[0,0,0];
  for(const s of world.soldiers)if(s.alive)sizes[s.team??defaultTeam(s)]++;
  soldier.team=sizes.indexOf(Math.min(...sizes));
  world.soldiers.push(soldier);
  pushEvent(world, 'recruit', { x: soldier.x, y: soldier.y, z: soldier.z, role: cleanRole, id: soldier.id, free });
  pushBubble(world, soldier, BARKS.recruit, 'cyan', 2.4, 2);
  pushRadio(
    world,
    `${roleNameMap[cleanRole] || cleanRole} desplegado: ${soldier.name}${tierSpec.tier > 1 ? ` (NV.${tierSpec.tier})` : ''}.`,
    'cyan'
  );
  return soldier;
}

export function throwFlare(world, x, z) {
  if (world.ended || world.phase === 'prep' || world.flares.length || !Number.isFinite(x+z) || isInsideBuilding(world,x,z,.2)) return false;
  const bounds = getMapBounds(world);
  if (world.supplies < COSTS.flare) {
    pushRadio(world, `Necesitas ${COSTS.flare} de suministro para bengala.`, 'amber');
    return false;
  }
  if (x < bounds.minX - 1.5 || x > bounds.maxX + 1.5 || z < bounds.minZ - 1.5 || z > bounds.maxZ + 1.5) return false;
  world.supplies -= COSTS.flare;
  world.flares.push({
    id: makeSeedId('flr', world.nextId++),
    x,
    z,
    life: 10,
    maxLife: 10,
    radius: 16,
  });
  addNoise(world, x, z, 0.35);
  pushEvent(world, 'flare', { x, z });
  const tac = world.soldiers.find((s) => s.alive && !s.downed && s.role === 'TAC') || world.soldiers.find((s) => s.alive && !s.downed);
  if (tac) pushBubble(world, tac, BARKS.flare, 'amber', 2.4, 2);
  return true;
}

export function throwGrenade(world, x, z) {
  const bounds = getMapBounds(world);
  if (world.supplies < COSTS.grenade) {
    pushRadio(world, `Necesitas ${COSTS.grenade} de suministro para granada/C4.`, 'amber');
    return false;
  }
  if (x < bounds.minX - 2.0 || x > bounds.maxX + 2.0 || z < bounds.minZ - 2.0 || z > bounds.maxZ + 2.0) return false;
  world.supplies -= COSTS.grenade;
  triggerExplosion(world, x, z, 6.8, 220, false, 'grenade');
  const near = world.soldiers
    .filter((s) => s.alive && !s.downed && !s.isElevated)
    .sort((a, b) => dist2(a.x, a.z, x, z) - dist2(b.x, b.z, x, z))[0]
    || world.soldiers.find((s) => s.alive && !s.downed);
  if (near) pushBubble(world, near, BARKS.grenade, 'amber', 2.4, 3);
  pushRadio(world, '¡Detonación de fragmentación/C4 confirmada!', 'amber');
  return true;
}

// La IA y el tirador manual comparten efectos de equipo y ángulo del blindaje.
export function shotModifier(s,z) {
  if(s.kit==='fire')z.burnTimer=Math.max(z.burnTimer,2.4);
  if(s.firePolicy==='suppress'||(s.role==='MG'&&s.branch===1)){
    z.slowTimer=Math.max(z.slowTimer,1.4);
    z.slowMult=Math.min(z.slowMult,.58);
  }
  const front=(s.x-z.x)*Math.cos(z.angle)+(s.z-z.z)*Math.sin(z.angle);
  let mult=1;
  if(z.type==='armored'&&front>0&&s.kit!=='armor'&&s.role!=='EXO')mult*=.23;
  if(z.boss&&z.shield&&s.kit!=='armor'&&front>0)mult*=.18;
  if(s.role==='SNP'&&s.branch===1&&z.type!=='walker'&&z.type!=='runner')mult*=1.35;
  return mult;
}

export function fireFpvShot(world, soldier, dirX, dirZ, pitch = 0) {
  if (!world.started || world.ended || world.speed <= 0 || handsOccupied(soldier)) {
    return { fired: false, reason: 'unavailable' };
  }
  if (soldier.fireCooldown > 0 || soldier.reloadTimer > 0) {
    return { fired: false, reason: 'cooldown' };
  }
  if (soldier.ammo <= 0) {
    pushEvent(world, 'dryclick', { x: soldier.x, z: soldier.z });
    if (soldier.barkCooldown <= 0) {
      pushBubble(world, soldier, BARKS.needAmmo, 'amber', 2.2, 2);
      soldier.barkCooldown = 4.0;
    }
    if (soldier.isElevated) {
      soldier.reloadTimer = 2.6;
    }
    return { fired: false, reason: 'empty' };
  }

  let dx = dirX;
  let dz = dirZ;
  const len = Math.hypot(dx, dz);
  if (!Number.isFinite(len) || len < 0.001) {
    dx = Math.cos(soldier.angle);
    dz = Math.sin(soldier.angle);
  } else {
    dx /= len;
    dz /= len;
  }

  const isSniper = soldier.role === 'SNP' || soldier.role === 'EXO';
  const isTac = soldier.role === 'TAC';
  const isPyro = soldier.role === 'PYRO';
  const isHvy = soldier.role === 'HVY'||soldier.kit==='launcher';
  soldier.angle = Math.atan2(dz, dx);
  soldier.ammo = Math.max(0, soldier.ammo - 1);
  soldier.fireCooldown = Math.max(0.08, (1 / soldier.fireRate) * (isSniper ? 0.85 : 0.72));
  soldier.recoil = 1.25;
  soldier.muzzleTimer = 0.085;

  const eyeY = (soldier.y || 0) + eyeHeight(soldier);
  const slope = Math.tan(clamp(Number.isFinite(pitch) ? pitch : 0, -1.55, 1.55));
  const sy = Math.max(0.1, eyeY - 0.18 + slope * 0.72);
  const maxRange = soldier.range * (isSniper ? 1.32 : 1.24);
  const damage = Math.round(soldier.damage * (isSniper ? 1.55 : isTac ? 1.42 : 1.38));

  // Comprobar bloqueo contra edificios altos en el plano XZ
  let wallDist = slope < 0 ? Math.min(maxRange, eyeY / -slope) : maxRange;
  for (const b of world.buildings) {
    const minX = b.cx - b.w * 0.5;
    const maxX = b.cx + b.w * 0.5;
    const minZ = b.cz - b.d * 0.5;
    const maxZ = b.cz + b.d * 0.5;
    const invX = Math.abs(dx) > 1e-6 ? 1 / dx : 1e9;
    const invZ = Math.abs(dz) > 1e-6 ? 1 / dz : 1e9;
    const t1 = (minX - soldier.x) * invX;
    const t2 = (maxX - soldier.x) * invX;
    const t3 = (minZ - soldier.z) * invZ;
    const t4 = (maxZ - soldier.z) * invZ;
    const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
    const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));
    if (tmax >= 0 && tmin <= tmax && tmin > 0.4 && tmin < wallDist) {
      wallDist = tmin;
    }
  }

  // Buscar impactos de zombis a lo largo del rayo (francotirador perfora hasta 2)
  const hits = [];
  for (const zm of world.zombies) {
    if (!zm.alive||zm.under) continue;
    const rx = zm.x - soldier.x;
    const rz = zm.z - soldier.z;
    const proj = rx * dx + rz * dz;
    if (proj <= 0.35 || proj > wallDist) continue;
    const perp = Math.abs(rx * dz - rz * dx);
    const hitR = (isSniper ? 0.72 : 0.92) * zm.scale + (proj < 10 ? 0.16 : 0.08);
    if (perp <= hitR && fpvHitHeight(zm, eyeY, slope, proj)) {
      hits.push({ zm, proj });
    }
  }
  hits.sort((a, b) => a.proj - b.proj);

  // Comprobar barriles explosivos a lo largo del rayo
  let hitBarrel = null;
  let barrelDist = wallDist;
  for (const br of world.barrels) {
    if (!br.alive) continue;
    const rx = br.x - soldier.x;
    const rz = br.z - soldier.z;
    const proj = rx * dx + rz * dz;
    if (proj <= 0.5 || proj > barrelDist) continue;
    const perp = Math.abs(rx * dz - rz * dx);
    if (perp <= 0.9 && eyeY + slope * proj <= 1.35) {
      hitBarrel = br;
      barrelDist = proj;
    }
  }

  const maxHits = soldier.pierceCount || (soldier.role === 'SNP' ? 2 : 1);
  let endX = soldier.x + dx * wallDist;
  let endZ = soldier.z + dz * wallDist;
  let endY = Math.max(0, eyeY + slope * wallDist);
  let hitCount = 0;
  let killCount = 0;

  if (hitBarrel && (hits.length === 0 || barrelDist < hits[0].proj)) {
    endX = hitBarrel.x;
    endZ = hitBarrel.z;
    endY = eyeY + slope * barrelDist;
    hitBarrel.hp -= damage;
    hitCount++;
    if (hitBarrel.hp <= 0) {
      hitBarrel.alive = false;
      world.pendingExplosions = world.pendingExplosions || [];
      world.pendingExplosions.push({ x: hitBarrel.x, z: hitBarrel.z, r: 7.4, d: 185 });
      killCount++;
    }
  } else if (isPyro && soldier.cone > 0) {
    endX = soldier.x + dx * Math.min(wallDist, soldier.range);
    endZ = soldier.z + dz * Math.min(wallDist, soldier.range);
    endY = Math.max(0, eyeY + slope * Math.min(wallDist, soldier.range));
    const coneCos = Math.cos(soldier.cone);
    for (const zm of world.zombies) {
      if (!zm.alive) continue;
      const rx = zm.x - soldier.x;
      const rz = zm.z - soldier.z;
      const d = Math.hypot(rx, rz);
      if (d > Math.min(soldier.range, wallDist) || d < 0.1) continue;
      const dot = (rx * dx + rz * dz) / d;
      if (dot >= coneCos && fpvHitHeight(zm, eyeY, slope, d)) {
        zm.hp -= damage;
        zm.burnTimer = Math.max(zm.burnTimer || 0, 2.8);
        zm.hitFlash = 0.18;
        hitCount++;
        if (zm.hp <= 0) {
          killZombie(world, zm, soldier);
          killCount++;
        }
      }
    }
  } else {
    for (let i = 0; i < Math.min(maxHits, hits.length); i++) {
      const h = hits[i];
      const zm = h.zm;
      const mult = i === 0 ? 1.0 : 0.72;
      zm.hp -= damage * mult * shotModifier(soldier,zm);
      zm.hitFlash = 0.2;
      zm.x += dx * (isSniper ? 0.45 : 0.18);
      zm.z += dz * (isSniper ? 0.45 : 0.18);
      endX = soldier.x + dx * h.proj;
      endZ = soldier.z + dz * h.proj;
      endY = eyeY + slope * h.proj;
      hitCount++;
      if (zm.hp <= 0) {
        killZombie(world, zm, soldier);
        killCount++;
      }
    }
    if (isHvy && soldier.splash > 0) {
      for (const zm of world.zombies) {
        if (!zm.alive || zm.under) continue;
        const d = Math.hypot(endX - zm.x, endY - (zm.y || 0) - 0.85, endZ - zm.z);
        if (d > 0.1 && d <= soldier.splash) {
          zm.hp -= damage * 0.55 * (1 - d / (soldier.splash * 1.15));
          zm.hitFlash = 0.18;
          hitCount++;
          if (zm.hp <= 0) {
            killZombie(world, zm, soldier);
            killCount++;
          }
        }
      }
    }
  }

  world.tracers.push({
    id: ++world.nextId,
    x1: soldier.x + dx * 0.72,
    y1: sy,
    z1: soldier.z + dz * 0.72,
    x2: endX,
    y2: endY,
    z2: endZ,
    ammo: soldier.role,
    color: soldier.role === 'EXO'
      ? 0x70f8ff
      : (soldier.role === 'SNP'
        ? 0xaaf8ff
        : (isPyro
          ? 0xff5a18
          : (soldier.role === 'MG' ? 0xff7e26 : (isTac ? 0xfff0aa : 0xffd98a)))),
    life: isSniper ? 0.34 : 0.24,
    pierce: isSniper,
    fpv: true,
  });
  world.muzzleFlashes.push({
    x: soldier.x + dx * 0.74,
    y: sy - 0.04,
    z: soldier.z + dz * 0.74,
    life: 0.08,
    power: isSniper ? 2.6 : 1.9,
  });
  addNoise(world, soldier.x, soldier.z, (soldier.noise||.5) * 0.32*(soldier.kit==='silent'?.2:1));
  if (hitBarrel && (hits.length === 0 || barrelDist < hits[0].proj)) {
    pushEvent(world, 'hit', { x: endX, z: endZ, metal: true });
  } else if (hitCount > 0) {
    pushEvent(world, 'hit', { x: endX, z: endZ, metal: false });
  }
  pushEvent(world, isSniper ? 'sniper' : 'shot', {
    x: soldier.x,
    y: soldier.y || 0,
    z: soldier.z,
    role: soldier.role,
    shooterId: soldier.id,
    hit: hitCount > 0,
    kills: killCount,
    fpv: true,
  });

  if (soldier.ammo <= 0 && soldier.isElevated) {
    soldier.reloadTimer = 2.6;
  }

  return { fired: true, hit: hitCount > 0, kills: killCount, hitX: endX, hitZ: endZ };
}

export function callSupplyTruck(world) {
  if (world.truck.active || world.supplyCooldown > 0) {
    pushRadio(world, `Convoy en camino o en espera (${Math.ceil(world.supplyCooldown)}s).`, 'amber');
    return false;
  }
  const truckSpawn = world.mapDef?.truckSpawn || KEY_LOCATIONS.truckSpawn;
  world.truck.active = true;
  world.truck.phase = 'in';
  world.truck.steer = 0;
  world.truck.blockedTime = 0;
  world.truck.x = truckSpawn.x;
  world.truck.z = truckSpawn.z;
  world.truck.hp = 160;
  world.truck.timer = 0;
  world.truck.crates = 3;
  world.truck.hasGun = true;
  world.truck.gunAngle = -Math.PI / 2;
  world.truck.fireCooldown = 0;
  world.truck.muzzleTimer = 0;
  world.truck.ammo = 320;
  world.supplyCooldown = COSTS.supplyCooldown;
  pushRadio(world, pick(BARKS.supply), 'cyan');
  pushEvent(world, 'truck', {});
  return true;
}

export function callTank(world, free = false) {
  if (!world.tank || (!free&&tankFull(world.tank))) return false;
  if (!free && world.supplies < COSTS.tank) {
    pushRadio(world, `Necesitas ${COSTS.tank} de suministro para el tanque CENTAURO-1.`, 'amber');
    return false;
  }
  const tank = world.tank;
  if (tank.active && tank.hp > 0) {
    tank.hp = tank.maxHp;
    tank.ammo = tank.maxAmmo;
    tank.mgAmmo = tank.maxMgAmmo;
    tank.damageFlash = 0;
    tank.repairBy = null;
    if (!free) world.supplies -= COSTS.tank;
    pushEvent(world, 'tankArrived', { x: tank.x, z: tank.z, repair: true });
    pushRadio(world, 'CENTAURO-1 reparado y reabastecido en el sector.', 'cyan');
    return true;
  }

  const tankSpawn = world.mapDef?.tankSpawn || { x: 1.8, z: 42 };
  const tankGoal = world.mapDef?.tankGoal || { x: -1, z: 6 };
  if (!free) world.supplies -= COSTS.tank;
  tank.active = true;
  tank.arriving = true;
  tank.x = tankSpawn.x;
  tank.z = tankSpawn.z;
  tank.angle = -Math.PI / 2;
  tank.turretAngle = -Math.PI / 2;
  tank.mgAngle = -Math.PI / 2;
  tank.driveSpeed = 0;
  tank.mgTargetId = null;
  tank.lockTimer = 0;
  tank.hp = tank.maxHp;
  tank.ammo = tank.maxAmmo;
  tank.mgAmmo = tank.maxMgAmmo;
  tank.fireCooldown = 0;
  tank.mgCooldown = 0;
  tank.recoil = 0;
  tank.targetId = null;
  tank.goalX = tankGoal.x;
  tank.goalZ = tankGoal.z;
  tank.state = 'Desplegando';
  tank.muzzleTimer = 0;
  tank.mgMuzzleTimer = 0;
  tank.damageFlash = 0;
  tank.repairBy = null;

  pushEvent(world, 'tankArrived', { x: tank.x, z: tank.z });
  pushRadio(world, pick(BARKS.tankArrived), 'cyan');
  const near = world.soldiers.find((s) => s.alive && !s.downed);
  if (near) pushBubble(world, near, BARKS.tankArrived, 'cyan', 3.0, 3);
  return true;
}

export function damageVehicle(world, v, dmg) {
  if (!v || !Number.isFinite(dmg) || dmg <= 0) return false;
  if (v.damageState === 'burning' && v.exploded) return false;
  v.maxHp = v.maxHp || v.hp || 250;
  v.hp = Math.max(0, (v.hp ?? v.maxHp) - dmg);
  const prevState = v.damageState || (v.burning ? 'burning' : 'intact');
  const ratio = v.hp / v.maxHp;

  if (v.hp <= 0) {
    v.damageState = 'burning';
    if (!v.exploded) {
      v.exploded = true;
      v.burning = true;
      if (Math.abs(v.targetFlip || 0) < 0.2) {
        v.targetFlip = (hashString(v.id) & 1) === 0 ? 1.48 : -1.48;
      }
      pushCappedFire(world, { x: v.x, z: v.z, intensity: 1.15, life: 32, radius: 3.1 });
      world.pendingExplosions = world.pendingExplosions || [];
      world.pendingExplosions.push({ x: v.x, z: v.z, r: 6.2, d: 165, fire: true });
      pushEvent(world, 'carBurn', { id: v.id, x: v.x, z: v.z });
      pushRadio(world, pick(BARKS.carBurn), 'red');
      const near = world.soldiers
        .filter((s) => s.alive && !s.downed)
        .sort((a, b) => dist2(a.x, a.z, v.x, v.z) - dist2(b.x, b.z, v.x, v.z))[0];
      if (near) pushBubble(world, near, BARKS.carBurn, 'red', 3.0, 3);
    }
  } else if (ratio < 0.35 && prevState !== 'flipped' && prevState !== 'burning') {
    v.damageState = 'flipped';
    v.targetFlip = (hashString(v.id) & 1) === 0 ? 1.48 : -1.48;
    spawnDebrisBurst(world, v.x, v.z, 10, 0.9, [0x2a2d32, 0x565a62, 0xb8b8c0]);
    world.cameraShake = Math.min(1.0, world.cameraShake + 0.35);
    pushEvent(world, 'carFlip', { id: v.id, x: v.x, z: v.z });
    pushRadio(world, pick(BARKS.carFlip), 'amber');
    const near = world.soldiers
      .filter((s) => s.alive && !s.downed)
      .sort((a, b) => dist2(a.x, a.z, v.x, v.z) - dist2(b.x, b.z, v.x, v.z))[0];
    if (near) pushBubble(world, near, BARKS.carFlip, 'amber', 2.8, 2);
  } else if (ratio < 0.65 && prevState === 'intact') {
    v.damageState = 'damaged';
    spawnDebrisBurst(world, v.x, v.z, 6, 0.7, [0x3a3d42, 0x70747a]);
  }
  return true;
}

export function collapseSniperTower(world, post) {
  if (!post || post.collapsed) return false;
  post.collapsed = true;
  post.hp = 0;
  post.shake = 1.0;

  let fallen = null;
  for (const s of world.soldiers) {
    if (s.alive && s.isElevated && s.postId === post.id) {
      s.y = 0;
      s.isElevated = false;
      s.postId = null;
      s.inCover = false;
      s.stunTimer = 2.6;
      s.posture = 'prone';
      s.hitFlash = 0.35;
      s.order = null;
      s.state = 'Aturdido (caída)';
      s.hp -= 28;
      if (s.hp <= 0) {
        s.hp = 1;
        s.downed = true;
        s.bleedTimer = 28;
      }
      s.x += randRange(-1.4, 1.4);
      s.z += randRange(-1.4, 1.4);
      resolveObstaclePush(world, s, 0.6);
      fallen = s;
    }
  }

  for (const zm of world.zombies) {
    if (zm.alive && zm.climbPostId === post.id) {
      zm.y = 0;
      zm.climbing = false;
      zm.climbProgress = 0;
      zm.climbPostId = null;
    }
  }

  spawnDebrisBurst(world, post.x, post.z, 24, 1.25, [0x3f4146, 0x6c655c, 0x242628, 0xc86432]);
  addCrater(world, post.x, post.z, 3.2);
  pushEvent(world, 'blood', { x: post.x, y: 0.6, z: post.z, dx: 0, dz: 0, count: 10, scale: 0.85 });
  world.cameraShake = Math.min(1.0, world.cameraShake + 0.82);
  pushEvent(world, 'towerCollapse', { id: post.id, x: post.x, z: post.z });
  pushRadio(world, `${post.label}: ${pick(BARKS.towerCollapse)}`, 'red');
  const speaker = fallen || world.soldiers.find((s) => s.alive && !s.downed);
  if (speaker) pushBubble(world, speaker, BARKS.towerCollapse, 'red', 3.4, 3);
  return true;
}

export function upgradeSquadWeapons(world, tier) {
  const newTier = getWeaponTierSpec(tier);
  world.weaponTier = newTier.tier;
  for (const s of world.soldiers) {
    if (!s.alive) continue;
    const oldTier = getWeaponTierSpec(s.weaponTier || 1);
    s.damage = Math.round((s.damage / oldTier.dmgMult) * newTier.dmgMult);
    s.fireRate = Number(((s.fireRate / oldTier.fireRateMult) * newTier.fireRateMult).toFixed(2));
    s.maxAmmo = Math.round((s.maxAmmo / oldTier.ammoMult) * newTier.ammoMult);
    s.ammo = Math.min(s.maxAmmo, s.ammo + Math.round(s.maxAmmo * 0.35));
    s.weaponTier = newTier.tier;
  }
  pushEvent(world, 'weaponUpgrade', { tier: newTier.tier, label: newTier.label });
  pushRadio(world, `${pick(BARKS.weaponUpgrade)} NV.${newTier.tier}: ${newTier.label}`, 'cyan');
  return newTier;
}

export function applyLevelReinforcements(world, clearedWaveIndex) {
  const def = LEVEL_REINFORCEMENTS[clearedWaveIndex];
  if (!def) return false;

  for (const s of world.soldiers) {
    if (s.alive && !s.isElevated) {
      const maxG = s.maxGrenades ?? 1;
      s.maxGrenades = maxG;
      s.grenades = Math.min(maxG, (s.grenades ?? 0) + 1);
    }
  }

  if (def.repairTowers > 0 && world.sniperPosts) {
    for (const p of world.sniperPosts) {
      p.maxHp = p.maxHp || 340;
      p.hp = Math.min(p.maxHp, Math.round((p.hp || 0) + p.maxHp * def.repairTowers));
      if (p.collapsed && p.hp >= p.maxHp * 0.4) {
        p.collapsed = false;
      }
      p.shake = 0;
    }
  }

  if (def.tier && def.tier > (world.weaponTier || 1)) {
    upgradeSquadWeapons(world, def.tier);
  }

  if (Array.isArray(def.roles)) {
    for (const role of def.roles) {
      if (String(role).toUpperCase() === 'SNP') {
        recruitSoldier(world, 'SNP', null, null, true);
      } else {
        recruitSoldier(world, role, randRange(-5.5, 5.5), randRange(23.5, 28.5), true);
      }
    }
  }

  if (def.spawnTank) {
    callTank(world, true);
  }

  pushEvent(world, 'reinforce', { waveIndex: clearedWaveIndex, roles: def.roles, tier: def.tier });
  pushRadio(world, def.msg || pick(BARKS.reinforce), 'cyan');
  const near = world.soldiers.find((s) => s.alive && !s.downed);
  if (near) pushBubble(world, near, BARKS.reinforce, 'cyan', 3.4, 3);
  return true;
}

export function callAirstrike(world, x, z) {
  if (world.supplies < COSTS.airstrike) {
    pushRadio(world, `Necesitas ${COSTS.airstrike} de suministro para napalm.`, 'amber');
    return false;
  }
  world.supplies -= COSTS.airstrike;
  triggerExplosion(world, x, z, 9.2, 260, true, 'airstrike');
  triggerExplosion(world, x + 3.2, z - 2.0, 6.8, 175, true);
  triggerExplosion(world, x - 3.0, z + 1.8, 6.8, 175, true);
  pushCappedFire(world, { x, z, intensity: 1.35, life: 16, radius: 5.5 });
  pushRadio(world, '¡Impacto de napalm confirmado en la intersección!', 'amber');
  const sgt = world.soldiers.find((s) => s.alive && !s.downed);
  if (sgt) pushBubble(world, sgt, BARKS.airstrike, 'amber', 2.8, 3);
  return true;
}

export function callRadioAirstrike(world, callerSoldier, tx, tz) {
  if (!world || world.ended || !callerSoldier || !callerSoldier.alive || callerSoldier.downed || callerSoldier.pinnedBy) return false;
  if (!(callerSoldier.radioOfficer || callerSoldier.role === 'SGT' || callerSoldier.role === 'TAC')) return false;
  if ((callerSoldier.commsCooldown || 0) > 0) return false;
  if (!Number.isFinite(tx) || !Number.isFinite(tz)) return false;
  const bounds = getMapBounds(world);
  if (tx < bounds.minX - 2.0 || tx > bounds.maxX + 2.0 || tz < bounds.minZ - 2.0 || tz > bounds.maxZ + 2.0) {
    return false;
  }
  if (!Array.isArray(world.pendingAirstrikes)) world.pendingAirstrikes = [];
  world.pendingAirstrikes.push({
    id: makeSeedId('air', world.nextId++),
    callerId: callerSoldier.id,
    x: tx,
    z: tz,
    delay: 2.3,
    maxDelay: 2.3,
    radius: 8.6,
    damage: 240,
  });
  callerSoldier.commsCooldown = 28;
  // La transmisión ya ha terminado. Volver a armar el temporizador duplicaba el ataque.
  callerSoldier.airstrikeCallTimer = 0;
  callerSoldier.airstrikeTargetX = null;
  callerSoldier.airstrikeTargetZ = null;
  pushEvent(world, 'radioCall', { x: callerSoldier.x, z: callerSoldier.z, tx, tz });
  pushRadio(world, `${callerSoldier.name} · Apoyo confirmado. Impacto en 2,3 s.`, 'amber');
  pushBubble(world, callerSoldier, BARKS.airstrikeIncoming, 'amber', 2.8, 3);
  return true;
}

export function damageLamp(world, lamp, dmg, dirX = 0, dirZ = 0) {
  if (!lamp || lamp.fallen || !Number.isFinite(dmg) || dmg <= 0) return false;
  lamp.maxHp = lamp.maxHp || 90;
  lamp.hp = Math.max(0, (lamp.hp ?? lamp.maxHp) - dmg);
  lamp.shake = 0.6;
  if (lamp.hp <= 0) {
    lamp.fallen = true;
    lamp.fallDir = Math.hypot(dirX, dirZ) > 0.001
      ? Math.atan2(dirZ, dirX)
      : Math.atan2(0, -Math.sign(lamp.x || 1));
    spawnDebrisBurst(world, lamp.x, lamp.z, 10, 0.85, [0x2a2d32, 0x565a62, 0xffe49e, 0x808890]);
    world.cameraShake = Math.min(1.0, world.cameraShake + 0.25);
    pushEvent(world, 'lampFall', { id: lamp.id, x: lamp.x, z: lamp.z });
    pushRadio(world, pick(BARKS.lampFall), 'amber');
    const near = world.soldiers
      .filter((s) => s.alive && !s.downed)
      .sort((a, b) => dist2(a.x, a.z, lamp.x, lamp.z) - dist2(b.x, b.z, lamp.x, lamp.z))[0];
    if (near) pushBubble(world, near, BARKS.lampFall, 'amber', 2.8, 2);
  }
  return true;
}

export function triggerExplosion(world, x, z, radius, damage, fire = false, eventType = 'explosion', owner = null) {
  world.explosions.push({ id: ++world.nextId, x, z, radius, age: 0, maxAge: 0.85 });
  world.cameraShake = Math.min(1.0, world.cameraShake + (radius >= 6.5 ? 0.7 : 0.48));
  addNoise(world, x, z, 1.0);
  pushEvent(world, eventType, { x, z, radius });

  // Cráter negro persistente (hasta 28)
  if (radius >= 3.2) {
    addCrater(world, x, z, radius * 0.46);
  }
  // Escombros físicos voladores
  spawnDebrisBurst(
    world,
    x,
    z,
    Math.min(22, Math.round(radius * 2.8)),
    clamp(radius / 5.5, 0.7, 1.45),
    fire ? [0x262626, 0x4f3422, 0xff7b24, 0xffbe55] : [0x3b3d40, 0x5c5750, 0xffaa44, 0x1d1d1f]
  );

  if (fire) {
    pushCappedFire(world, { x, z, intensity: 1.0, life: 11, radius: radius * 0.45 });
  }

  for (const zmb of world.zombies) {
    if (!zmb.alive||zmb.under) continue;
    const d = dist(x, z, zmb.x, zmb.z);
    if (d <= radius) {
      const falloff = 1 - (d / radius) * 0.65;
      zmb.hp -= damage * falloff;
      const push = (1 - d / radius) * 5.6;
      const nx = d > 0.01 ? (zmb.x - x) / d : 0;
      const nz = d > 0.01 ? (zmb.z - z) / d : 1;
      zmb.x += nx * push * 0.38;
      zmb.z += nz * push * 0.38;
      zmb.hitFlash = 0.22;
      if (zmb.hp <= 0) {
        killZombie(world, zmb, owner);
      }
    }
  }

  // Reacción en cadena con barriles explosivos
  for (const br of world.barrels) {
    if (!br.alive) continue;
    if (dist(x, z, br.x, br.z) < radius * 0.85) {
      br.hp = 0;
      br.alive = false;
      world.pendingExplosions = world.pendingExplosions || [];
      world.pendingExplosions.push({ x: br.x, z: br.z, r: 7.4, d: 185 });
    }
  }

  // Daño leve a barricadas muy cercanas
  for (const b of world.barricades) {
    const d = dist(x, z, b.x, b.z);
    if (d < radius * 0.62) {
      b.hp -= damage * 0.12;
    }
  }
  world.barricades = world.barricades.filter((b) => b.hp > 0);

  // Daño progresivo a vehículos cercanos (vuelco / incendio)
  for (const v of world.vehicles) {
    const d = dist(x, z, v.x, v.z);
    if (d < radius + 1.8) {
      const vDmg = damage * 0.45 * clamp(1 - d / (radius + 2.5), 0.15, 1.0);
      damageVehicle(world, v, vDmg);
    }
  }
}

export function dropAmmoSupply(world, x, z) {
  const bounds = getMapBounds(world);
  if (world.supplies < COSTS.ammoDrop) {
    pushRadio(world, `Suministros insuficientes para munición aérea (${COSTS.ammoDrop}).`, 'amber');
    return false;
  }
  if (
    isInsideBuilding(world, x, z, 0.5)
    || x < bounds.minX + 0.5 || x > bounds.maxX - 0.5
    || z < bounds.minZ + 0.5 || z > bounds.maxZ - 0.5
  ) {
    return false;
  }
  world.supplies -= COSTS.ammoDrop;
  spawnCrate(world, x, z);

  for (const s of world.soldiers) {
    if (s.alive && !s.downed && !s.pinnedBy && !s.isElevated && dist(x, z, s.x, s.z) <= 7.8) {
      s.ammo = s.maxAmmo;
      s.grenades = Math.min(s.maxGrenades || 1, (s.grenades || 0) + 1);
    }
  }
  for (const t of world.turrets) {
    if (dist(x, z, t.x, t.z) <= 7.8) {
      t.ammo = Math.min(t.maxAmmo, t.ammo + 260);
    }
  }

  pushEvent(world, 'ammoDrop', { x, z });
  pushRadio(world, '¡Lanzamiento de munición aéreo recibido! Pelotón y torretas reabastecidos en 7.8m.', 'cyan');
  const near = world.soldiers
    .filter((s) => s.alive && !s.downed)
    .sort((a, b) => dist2(a.x, a.z, x, z) - dist2(b.x, b.z, x, z))[0];
  if (near && BARKS.ammoDrop) pushBubble(world, near, BARKS.ammoDrop, 'cyan', 2.8, 2);
  return true;
}

export function spawnCrate(world, x, z) {
  world.cratesOnGround.push({
    id: makeSeedId('crt', world.nextId++),
    x: x + randRange(-0.9, 0.9),
    z: z + randRange(-0.9, 0.9),
    claimedBy: null,
  });
}

export function spawnZombie(world, type, x, z, raider = false) {
  if (world.zombies.length >= MAX_ZOMBIES) return;
  const spec = ZOMBIE_TYPES[type] || ZOMBIE_TYPES.walker;
  const p = pressure(world);
  const maxHp = Math.round(spec.hp * p.hp * (raider ? 1.75 : 1));
  const numId = world.nextId++;
  world.zombies.push({
    id: makeSeedId('z', numId),
    raider,
    numId,
    type,
    x,
    y: 0,
    z,
    vx: 0,
    vz: 0,
    angle: Math.PI / 2,
    hp: spec.boss ? maxHp : maxHp * (0.9 + Math.random() * 0.25),
    boss:spec.boss?spec.label:null,
    stage:spec.boss?1:0,
    hidden:!!world.op&&type==='stalker',
    maxHp,
    speed: spec.speed * p.speed * randRange(0.88, 1.14),
    dmg: spec.dmg,
    bDmg: spec.bDmg,
    scale: spec.scale,
    lowProfile: Boolean(spec.lowProfile),
    alive: true,
    attackTimer: 0,
    spitTimer: type === 'spitter' ? randRange(0.7, 1.5) : 0,
    screamTimer: type === 'screamer' ? randRange(1.2, 2.4) : 0,
    climbing: false,
    climbProgress: 0,
    climbPostId: null,
    chargeState: 'none',
    chargeTimer: 0,
    chargeDirX: 0,
    chargeDirZ: 0,
    hurlTimer: type === 'hurler' ? randRange(1.2, 2.4) : 0,
    fused: false,
    burnTimer: 0,
    slowTimer: 0,
    slowMult: 1.0,
    headshotFlash: 0,
    lastHitZone: 'torso',
    pouncing: false,
    pounceTimer: 0,
    pounceTargetId: null,
    pinningSoldierId: null,
    biteAnimPhase: 0,
    pounceCooldown: 0,
    walkPhase: Math.random() * Math.PI * 2,
    hitFlash: 0,
  });
  return world.zombies.at(-1);
}

export function spawnCivilian(world, x, z) {
  const start = { x, z };
  placeOnStreet(navigatorFor(world, 'civilian'), start);
  world.civilians.push({
    id: makeSeedId('civ', world.nextId++),
    x: start.x,
    y: 0,
    z: start.z,
    vx: 0,
    vz: 0,
    angle: Math.PI / 2,
    escorted: false,
    fleeing: false,
    turnFlash: 0,
    vaulting: false,
    saved: false,
    alive: true,
    walkPhase: Math.random() * 6,
  });
  world.civsTotal++;
}

export function isInsideBuilding(world, x, z, pad = 0.5) {
  for (const b of world.buildings) {
    if (
      Math.abs(x - b.cx) < b.w * 0.5 + pad &&
      Math.abs(z - b.cz) < b.d * 0.5 + pad
    ) {
      return true;
    }
  }
  return false;
}

export function hasLineOfSight(world, x1, z1, x2, z2) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const invX = Math.abs(dx) > 1e-6 ? 1 / dx : 1e9;
  const invZ = Math.abs(dz) > 1e-6 ? 1 / dz : 1e9;
  for (const b of world.buildings) {
    const minX = b.cx - b.w * 0.5;
    const maxX = b.cx + b.w * 0.5;
    const minZ = b.cz - b.d * 0.5;
    const maxZ = b.cz + b.d * 0.5;
    const t1 = (minX - x1) * invX;
    const t2 = (maxX - x1) * invX;
    const t3 = (minZ - z1) * invZ;
    const t4 = (maxZ - z1) * invZ;
    const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
    const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));
    if (tmax >= 0.02 && tmin <= tmax && tmin <= 0.98 && tmax >= tmin) {
      return false;
    }
  }
  return true;
}

export function resolveBarricadePush(world, entity, radius = 0.48, skipVaulting = true) {
  if (!world.barricades || world.barricades.length === 0) return false;
  if (skipVaulting && (entity.vaulting || (entity.y || 0) > 0.95)) return false;
  let pushed = false;
  for (let i = 0; i < world.barricades.length; i++) {
    const b = world.barricades[i];
    if (!b || b.hp <= 0) continue;
    const halfLen = (b.length || 2.2) * 0.5;
    const halfThick = barricadeThickness(b);
    const cos = Math.cos(b.angle || 0);
    const sin = Math.sin(b.angle || 0);
    const dx = entity.x - b.x;
    const dz = entity.z - b.z;
    // Transformar offset al marco local de la barricada
    const lx = dx * cos + dz * sin;
    const lz = -dx * sin + dz * cos;
    const extX = halfLen + radius;
    const extZ = halfThick + radius;
    if (Math.abs(lx) < extX && Math.abs(lz) < extZ) {
      const ox = extX - Math.abs(lx);
      const oz = extZ - Math.abs(lz);
      let nlx = lx;
      let nlz = lz;
      if (ox < oz) {
        nlx += lx >= 0 ? ox : -ox;
      } else {
        nlz += lz >= 0 ? oz : -oz;
      }
      entity.x = b.x + nlx * cos - nlz * sin;
      entity.z = b.z + nlx * sin + nlz * cos;
      pushed = true;
    }
  }
  return pushed;
}

export function resolveObstaclePush(world, entity, radius = 0.5) {
  const bounds = getMapBounds(world);
  // Límites del mapa (puente abierto al sur)
  entity.x = clamp(entity.x, bounds.minX, bounds.maxX);
  entity.z = clamp(entity.z, bounds.minZ, bounds.maxZ);
  // Canal sur bloqueado salvo por el puente
  if (entity.z > bounds.canalZ && Math.abs(entity.x) > bounds.bridgeHalfW) {
    entity.z = bounds.canalZ;
  }

  for (const b of world.buildings) {
    const hw = b.w * 0.5 + radius;
    const hd = b.d * 0.5 + radius;
    const dx = entity.x - b.cx;
    const dz = entity.z - b.cz;
    if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
      const ox = hw - Math.abs(dx);
      const oz = hd - Math.abs(dz);
      if (ox < oz) {
        entity.x += dx >= 0 ? ox : -ox;
      } else {
        entity.z += dz >= 0 ? oz : -oz;
      }
    }
  }

  // The collision hull and the navigation graph must cover the same bus ends.
  for (const v of world.vehicles) {
    pushOutside(vehicleFootprint(v), entity, radius);
  }

  // Barricadas físicas sólidas (saltables cuando entity.vaulting o y > 0.95)
  if (entity._ignoreBarricades !== true) {
    resolveBarricadePush(world, entity, radius);
  }

  // Re-clampar límites finales tras empujes de obstáculos/barricadas
  entity.x = clamp(entity.x, bounds.minX, bounds.maxX);
  entity.z = clamp(entity.z, bounds.minZ, bounds.maxZ);
  if (entity.z > bounds.canalZ && Math.abs(entity.x) > bounds.bridgeHalfW) {
    entity.z = bounds.canalZ;
  }
}

export function sendNextWaveNow(world) {
  if (world.ended) return;
  if (world.phase === 'prep') {
    const bonus = Math.max(10, Math.floor(world.phaseTimer * 1.4));
    world.supplies += bonus;
    pushRadio(world, `Oleada adelantada (+${bonus} suministro táctico).`, 'amber');
    startWaveActive(world);
  }
}

export function startWaveActive(world) {
  const wave = operationWave(world);
  const spawnMult = world.mapDef?.zombieSpawnMult || 1.0;
  world.level = wave.num;
  world.phase = wave.extraction ? 'extraction' : 'active';
  world.phaseTimer = wave.duration;
  world.waveBanner = `NIVEL ${wave.num}: ${wave.name}`;
  world.spawnQueue = [];
  for (const [type, scaled] of Object.entries(waveCounts(world))) {
    for (let i = 0; i < scaled; i++) world.spawnQueue.push(type);
  }
  world.waveTotal = world.spawnQueue.length;
  // Barajar orden para mezcla orgánica
  for (let i = world.spawnQueue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [world.spawnQueue[i], world.spawnQueue[j]] = [world.spawnQueue[j], world.spawnQueue[i]];
  }
  world.spawnTimer = 0.2;

  // Vanguardia inicial inmediata para que el combate arranque con masa zombi real
  const baseVanguard = [42, 60, 80, 105, 135][world.waveIndex] || 42;
  const vanguard = Math.min(world.spawnQueue.length, MAX_ZOMBIES-world.zombies.length,
    Math.round(baseVanguard * spawnMult * (world.op?.pattern==='Estampida'?1.5:1)));
  const zones = world.mapDef?.spawnZones;
  for (let i = 0; i < vanguard; i++) {
    const type = world.spawnQueue.shift();
    const zone = frontZone(world) || pickSpawnZone(zones);
    const sx = randRange(zone.minX, zone.maxX);
    const sz = randRange(zone.minZ, zone.maxZ);
    spawnZombie(world, type, sx, sz);
  }

  if (wave.openGrates && world.grates && world.grates.length > 0) {
    const targetGrates = world.waveIndex === 0
      ? (world.grates.some((g) => g.id === 'm-oeste')
        ? world.grates.filter((g) => g.id === 'm-oeste')
        : world.grates.slice(0, 1))
      : world.grates;
    for (const g of targetGrates) {
      if (g.seal > 25) {
        g.open = true;
        g.seal = Math.max(0, g.seal - 65);
      }
    }
    const near = world.soldiers.find((s) => s.alive && !s.downed && s.role === 'ING') || world.soldiers.find((s) => s.alive && !s.downed);
    if (near) pushBubble(world, near, BARKS.grateOpen, 'red', 3.4, 3);
  }

  if (wave.blackout && !world.power.blackoutTriggered) {
    world.power.blackoutTriggered = true;
    world.power.online = false;
    world.power.hp = 22;
    const sgt = world.soldiers.find((s) => s.alive && !s.downed);
    if (sgt) pushBubble(world, sgt, BARKS.blackout, 'red', 3.6, 3);
    pushEvent(world, 'blackout', {});
  }

  if (wave.civs > 0) {
    const spots = world.mapDef?.civSpots || world.civSpots || [
      { x: -7.8, z: -13.8 },
      { x: 24.5, z: 5.4 },
      { x: -24.5, z: 4.2 },
      { x: 5.2, z: -19.5 },
      { x: -11.8, z: 20.2 },
      { x: 18.5, z: -9.5 },
    ];
    for (let i = 0; i < wave.civs; i++) {
      const spot = spots[(i + world.waveIndex) % spots.length];
      spawnCivilian(world, spot.x + randRange(-1.2, 1.2), spot.z + randRange(-1.2, 1.2));
    }
    pushRadio(world, '¡Supervivientes civiles avistados en la avenida!', 'cyan');
  }

  if (world.waveIndex === 0 && world.tank && !world.tank.active) {
    callTank(world, true);
  }

  if (wave.extraction) {
    world.heli.active = true;
    pushEvent(world, 'heli', {});
    const sgt = world.soldiers.find((s) => s.alive && !s.downed);
    if (sgt) pushBubble(world, sgt, BARKS.heli, 'cyan', 3.8, 3);
  }

  pushRadio(world, wave.radio, wave.blackout || wave.extraction ? 'red' : 'amber');
}

export function formatClock(hourVal) {
  const h = ((Math.floor(hourVal) % 24) + 24) % 24;
  const m = Math.floor((hourVal - Math.floor(hourVal)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function recordAARFrame(world) {
  // Mantener también el desenlace en Supervivencia. Tres enteros por
  // infectado permiten registrar la horda entera a un cuarto de metro.
  if (world.aarFrames.length >= 180) world.aarFrames.shift();
  const o=world.op;
  const infected=new Int16Array(world.zombies.length*3);
  let write=0;
  for(const z of world.zombies){
    if(!z.alive||z.hidden||z.under)continue;
    infected[write++]=Math.round(z.x*4);
    infected[write++]=Math.round(z.z*4);
    infected[write++]=z.boss?2:z.raider?1:0;
  }
  const coords=a=>[a.x,a.z];
  world.aarFrames.push({
    t: world.time,
    wave: o?.round || world.waveIndex + 1,
    bridge: Math.ceil(world.bridgeHp), saved: world.civsSaved, kills: world.kills,
    power: world.power.online,
    soldiers: world.soldiers.filter(s=>s.alive).map(s=>[s.x,s.z,s.downed?-1:s.team??defaultTeam(s)]),
    civilians: world.civilians.filter(c=>c.alive&&!c.saved).map(coords),
    zombies: infected.subarray(0,write),
    barricades: world.barricades.filter(b=>b.hp>0).map(b=>[b.x,b.z,b.angle,b.length]),
    vehicles: world.vehicles.map(v=>{
      const {x,z,hw,hd,angle}=vehicleFootprint(v);
      return [x,z,angle,2*hw,2*hd];
    }),
    flares: world.flares.map(coords),
    armor: [...(o?.assets||[]),world.tank,world.truck].filter(v=>v&&v.active!==false&&v.hp!==0).map(coords),
    turrets: world.turrets.filter(t=>t.alive!==false).map(coords),
    grates: world.grates.filter(g=>g.open).map(coords),
    goals: o?.nodes.map(n=>[n.x,n.z,n.done])||[],
    aid: o?.aid?coords(o.aid):null,
    lanes: o?.fronts.map(f=>[f.x,f.z,f.name,world.phase!=='prep'&&f.at<=o.elapsed])||[],
  });
}

export function computeMedals(world) {
  const alive = world.soldiers.filter((s) => s.alive);
  const pool = alive.length > 0 ? alive : world.soldiers;
  const topKiller = [...pool].sort((a, b) => b.kills - a.kills)[0];
  const topSniper = [...pool].filter((s) => s.role === 'SNP').sort((a, b) => b.kills - a.kills)[0];
  const topMedic = [...pool].sort((a, b) => b.revives - a.revives)[0];
  const topEng = [...pool].sort((a, b) => b.welds - a.welds)[0];
  const topLog = [...pool].sort((a, b) => b.reloadsDone - a.reloadsDone)[0];
  const medals = [];
  if (topKiller) medals.push({ badge: 'MURALLA DE HIERRO', who: topKiller.name, detail: `${topKiller.kills} infectados abatidos en el cordón.` });
  if (topSniper && topSniper.kills >= 4) medals.push({ badge: 'OJO DE HALCÓN', who: topSniper.name, detail: `${topSniper.kills} bajas de precisión desde azotea.` });
  if (topMedic && topMedic.revives > 0) medals.push({ badge: 'MEDALLA AL VALOR', who: topMedic.name, detail: `${topMedic.revives} rescate(s) bajo fuego.` });
  if (topEng && topEng.welds > 0) medals.push({ badge: 'OBRERO DEL SILENCIO', who: topEng.name, detail: `${topEng.welds} sellado(s) o reparaciones críticas.` });
  if (topLog && topLog.reloadsDone > 0) medals.push({ badge: 'ARTERIA DE HIERRO', who: topLog.name, detail: `${topLog.reloadsDone} caja(s) entregadas a torretas.` });
  if (medals.length < 3) {
    medals.push({ badge: 'FARO NOCTURNO', who: `Escuadra ${world.mapDef?.shortName || 'Sector 04'}`, detail: `Sostuvieron ${world.waveIndex + 1} nivel(es) y salvaron a ${world.civsSaved} civil(es).` });
  }
  return medals;
}
