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
  SOLDIER_TEMPLATES,
  RECRUIT_NAMES,
  WEAPON_TIERS,
  LEVEL_REINFORCEMENTS,
  SQUAD_ROSTER,
  ZOMBIE_TYPES,
  WAVES,
  BARKS,
} from '../config.js';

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
  MED: { hp: 105, maxHp: 105, ammo: 100, maxAmmo: 100, fireRate: 2.3, damage: 17, range: 16.5, speed: 4.8, spread: 0.074, noise: 0.44 },
  ING: { hp: 112, maxHp: 112, ammo: 100, maxAmmo: 100, fireRate: 2.3, damage: 18, range: 16.5, speed: 4.5, spread: 0.078, noise: 0.5 },
  SGT: { hp: 135, maxHp: 135, ammo: 160, maxAmmo: 160, fireRate: 3.2, damage: 25, range: 20.5, speed: 4.3, spread: 0.052, noise: 0.64 },
  MG:  { hp: 125, maxHp: 125, ammo: 280, maxAmmo: 280, fireRate: 7.6, damage: 18, range: 21.5, speed: 3.6, spread: 0.105, noise: 1.0 },
  TAC: { hp: 108, maxHp: 108, ammo: 115, maxAmmo: 115, fireRate: 1.8, damage: 48, range: 27, speed: 4.5, spread: 0.024, noise: 0.78 },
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
  };
}

function cloneForCheckpoint(world) {
  return {
    supplies: world.supplies,
    bridgeHp: world.bridgeHp,
    kills: world.kills,
    civsSaved: world.civsSaved,
    civsTotal: world.civsTotal,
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
    soldiers: world.soldiers.map((s) => ({
      ...s,
      persona: s.persona ? { ...s.persona } : computeSoldierPersona(s.id, s.role),
      order: s.order ? { ...s.order, ...(s.order.source ? { source: s.order.source } : {}) } : null,
      selected: false,
    })),
    barricades: world.barricades.map((b) => ({ ...b })),
    turrets: world.turrets.map((t) => ({ ...t, reloadingBy: null, targetId: null, muzzleTimer: 0 })),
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

export function createInitialWorld() {
  const world = {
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
      z: 58,
      targetY: 7.5,
      targetZ: KEY_LOCATIONS.helipad.z,
      rotorAngle: 0,
      searchAngle: 0,
      downwash: 0,
      boarding: 0,
    },
    truck: {
      active: false,
      phase: 'idle', // 'idle' | 'in' | 'unload' | 'out'
      x: KEY_LOCATIONS.truckSpawn.x,
      z: KEY_LOCATIONS.truckSpawn.z,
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
      x: 7.4,
      z: 42,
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
      goalX: -1,
      goalZ: 6,
      state: 'En reserva',
      muzzleTimer: 0,
      mgMuzzleTimer: 0,
      damageFlash: 0,
      repairBy: null,
      speed: 3.3,
    },
    civSpots: [
      { x: -7.8, z: -13.8 },
      { x: 24.5, z: 5.4 },
      { x: -24.5, z: 4.2 },
      { x: 5.2, z: -19.5 },
      { x: -11.8, z: 20.2 },
      { x: 18.5, z: -9.5 },
    ],
    soldiers: [],
    zombies: [],
    barricades: [],
    turrets: [],
    flares: [],
    fires: [],
    barrels: INITIAL_BARRELS.map((b) => ({ ...b })),
    grates: METRO_GRATES.map((g) => ({ ...g })),
    civilians: [],
    vehicles: PROPS_VEHICLES.map((v) => ({
      ...v,
      hp: v.hp ?? 250,
      maxHp: v.hp ?? 250,
      damageState: v.burning ? 'burning' : 'intact',
      flipAngle: 0,
      targetFlip: 0,
      exploded: false,
      climbable: true,
    })),
    buildings: BUILDINGS,
    sniperPosts: KEY_LOCATIONS.sniperPosts.map((p) => ({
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

  // Inicializar pelotón ampliado (12 especialistas, dos de ellos francotiradores)
  for (const s of SQUAD_ROSTER) {
    world.soldiers.push(buildSoldierObject(s, s.id));
  }

  // Barricadas iniciales tácticas en el cruce
  addBarricadeSegment(world, -7.8, 9.8, -3.8, 9.8, 1.0, false);
  addBarricadeSegment(world, 2.2, 9.8, 7.6, 9.8, 1.0, false);
  addBarricadeSegment(world, -16.2, 7.4, -12.0, 7.4, 0.85, false);

  // 1 torreta centinela desplegada de inicio (el jugador puede añadir 2 más)
  world.turrets.push({
    id: makeSeedId('tur', world.nextId++),
    x: -1.6,
    z: 8.6,
    angle: -Math.PI / 2,
    baseAngle: -Math.PI / 2,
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
  });

  // Fuego permanente del SUV ardiendo
  world.fires.push({ x: -20.5, z: -2.2, intensity: 1.0, life: Infinity, radius: 3.0 });

  // Cajas de munición de reserva en el FOB
  spawnCrate(world, KEY_LOCATIONS.fobDepot.x - 1.2, KEY_LOCATIONS.fobDepot.z - 0.6);
  spawnCrate(world, KEY_LOCATIONS.fobDepot.x + 0.8, KEY_LOCATIONS.fobDepot.z - 0.4);

  // Primer mensaje de radio
  pushRadio(world, 'Sector 04 en posición. Diez en la calle y dos francotiradores en altura.', 'cyan');
  pushRadio(world, 'ESPACIO pausa · TAB táctica · V primera persona · X granada · K franco.', 'white');

  // Guardar checkpoint limpio del NIVEL 1
  saveLevelCheckpoint(world);

  // Snapshot inicial para el AAR
  recordAARFrame(world);
  return world;
}

export function restartCurrentLevel(world) {
  const cp = world.levelCheckpoint;
  if (!cp) {
    const fresh = createInitialWorld();
    fresh.started = true;
    Object.assign(world, fresh);
    return true;
  }

  world.started = true;
  world.ended = false;
  world.victory = false;
  world.speed = 1;
  world.prevSpeed = 1;
  world.supplies = Math.max(140, cp.supplies);
  world.bridgeHp = Math.max(world.maxBridgeHp || 100, cp.bridgeHp);
  world.kills = cp.kills;
  world.civsSaved = cp.civsSaved;
  world.civsTotal = cp.civsTotal;
  world.barricadesBuilt = cp.barricadesBuilt;
  world.cratesDelivered = cp.cratesDelivered;
  world.gratesWelded = cp.gratesWelded;
  world.powerRestores = cp.powerRestores;
  world.waveIndex = cp.waveIndex;
  world.level = cp.waveIndex + 1;
  world.weaponTier = cp.weaponTier || 1;
  world.focusTargetId = null;
  const wave = WAVES[world.waveIndex];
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
    z: 58,
    targetY: 7.5,
    targetZ: KEY_LOCATIONS.helipad.z,
    rotorAngle: 0,
    searchAngle: 0,
    downwash: 0,
    boarding: 0,
  };
  world.truck = {
    active: false,
    phase: 'idle',
    x: KEY_LOCATIONS.truckSpawn.x,
    z: KEY_LOCATIONS.truckSpawn.z,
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
      x: 7.4,
      z: 42,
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
      goalX: -1,
      goalZ: 6,
      state: 'En reserva',
      muzzleTimer: 0,
      mgMuzzleTimer: 0,
      damageFlash: 0,
      repairBy: null,
      speed: 3.3,
    };
  world.sniperPosts = (cp.sniperPosts || KEY_LOCATIONS.sniperPosts).map((p) => ({
    ...p,
    hp: p.hp ?? p.maxHp ?? 340,
    maxHp: p.maxHp ?? 340,
    collapsed: Boolean(p.collapsed),
    shake: 0,
  }));
  world.vehicles = (cp.vehicles || PROPS_VEHICLES).map((v) => ({
    ...v,
    hp: v.hp ?? v.maxHp ?? 250,
    maxHp: v.maxHp ?? v.hp ?? 250,
    damageState: v.damageState || (v.burning ? 'burning' : 'intact'),
    flipAngle: v.flipAngle || 0,
    targetFlip: v.targetFlip || 0,
    exploded: Boolean(v.exploded),
    climbable: v.climbable !== false,
  }));

  // Restaurar pelotón limpio (vivos, munición llena, salud limpia, en sus puestos)
  world.soldiers = cp.soldiers.map((s, idx) => ({
    ...s,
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
    hp: s.maxHp,
    ammo: s.maxAmmo,
    alive: true,
    downed: false,
    bleedTimer: 0,
    stress: 0.08,
    panic: false,
    panicTimer: 0,
    carryingCrate: false,
    order: null,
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
    state: s.isElevated ? 'Nido elevado' : 'Cobertura',
  }));

  world.zombies = [];
  world.civilians = [];
  world.barricades = cp.barricades.map((b) => ({ ...b, hp: b.maxHp, built: Math.max(0.85, b.built) }));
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
  world.weldSparks = [];
  world.muzzleFlashes = [];
  world.bubbles = [];
  world.pendingEvents = [];
  world.aarFrames = [];
  world.aarTimer = 0;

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

export function pushBubble(world, entity, text, tone = 'white', ttl = 2.9, priority = 1) {
  const existing = world.bubbles.find((b) => b.entityId === entity.id);
  if (existing) {
    existing.text = text;
    existing.tone = tone;
    existing.ttl = ttl;
    existing.priority = priority;
    existing.x = entity.x;
    existing.z = entity.z;
    existing.y = (entity.y || 0) + (entity.isVehicle ? 2.8 : 2.35);
    return;
  }
  if (world.bubbles.length >= 3) {
    let worstIdx = -1;
    let worstScore = 999;
    for (let i = 0; i < world.bubbles.length; i++) {
      const score = world.bubbles[i].priority * 10 + world.bubbles[i].ttl;
      if (score < worstScore) {
        worstScore = score;
        worstIdx = i;
      }
    }
    if (worstIdx >= 0 && priority >= world.bubbles[worstIdx].priority) {
      world.bubbles.splice(worstIdx, 1);
    } else {
      return;
    }
  }
  world.bubbles.push({
    id: world.nextId++,
    entityId: entity.id,
    x: entity.x,
    z: entity.z,
    y: (entity.y || 0) + (entity.isVehicle ? 2.8 : 2.35),
    text,
    tone,
    ttl,
    priority,
  });
}

export function addNoise(world, x, z, amount) {
  const gx = Math.floor(((x + WORLD_HALF) / (WORLD_HALF * 2)) * NOISE_RES);
  const gz = Math.floor(((z + WORLD_HALF) / (WORLD_HALF * 2)) * NOISE_RES);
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
  const gx = clamp(Math.floor(((x + WORLD_HALF) / (WORLD_HALF * 2)) * NOISE_RES), 0, NOISE_RES - 1);
  const gz = clamp(Math.floor(((z + WORLD_HALF) / (WORLD_HALF * 2)) * NOISE_RES), 0, NOISE_RES - 1);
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

export function killZombie(world, z, killerSoldier = null) {
  if (!z || !z.alive) return;
  z.alive = false;
  world.kills++;
  if (killerSoldier) killerSoldier.kills++;
  if (world.focusTargetId === z.id) world.focusTargetId = null;
  addBloodDecal(world, z.x, z.z, z.type);
  pushEvent(world, 'blood', {
    x: z.x,
    y: z.lowProfile ? 0.35 : 1.0,
    z: z.z,
    dx: 0,
    dz: 0,
    count: z.type === 'amalgam' ? 22 : (z.type === 'brute' ? 14 : 7),
    scale: z.type === 'amalgam' ? 1.1 : 0.72,
  });
  if (z.type === 'hazmat') {
    world.pendingExplosions = world.pendingExplosions || [];
    world.pendingExplosions.push({ x: z.x, z: z.z, r: 5.5, d: 105 });
    pushRadio(world, '¡Hazmat volátil detonado!', 'amber');
  }
}

export function addBarricadeSegment(world, x1, z1, x2, z2, built = 0.0, countCost = true) {
  const len = dist(x1, z1, x2, z2);
  if (len < 1.2) return 0;
  const steps = Math.max(1, Math.round(len / 2.2));
  let added = 0;
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const mx = x1 + (x2 - x1) * ((t0 + t1) * 0.5);
    const mz = z1 + (z2 - z1) * ((t0 + t1) * 0.5);
    if (isInsideBuilding(world, mx, mz, 0.8)) continue;
    if (mz > 33 || mz < -34 || Math.abs(mx) > 36) continue;
    if (countCost && world.supplies < COSTS.barricadeSegment) break;
    if (world.barricades.some((b) => dist2(b.x, b.z, mx, mz) < 1.5)) continue;
    const angle = Math.atan2(z2 - z1, x2 - x1);
    if (countCost) world.supplies -= COSTS.barricadeSegment;
    world.barricades.push({
      id: makeSeedId('bar', world.nextId++),
      x: mx,
      z: mz,
      angle,
      length: Math.min(2.6, len / steps),
      hp: built >= 1 ? 140 : 45,
      maxHp: 140,
      built,
    });
    added++;
    if (countCost) world.barricadesBuilt++;
  }
  return added;
}

export function deployTurret(world, x, z, targetX, targetZ) {
  if (world.turrets.length >= COSTS.maxTurrets) {
    pushRadio(world, `Límite operativo de ${COSTS.maxTurrets} torretas alcanzado.`, 'amber');
    return false;
  }
  if (world.supplies < COSTS.turret) {
    pushRadio(world, `Suministros insuficientes para torreta (${COSTS.turret}).`, 'amber');
    return false;
  }
  if (isInsideBuilding(world, x, z, 1.0) || Math.abs(x) > 35 || z > 32 || z < -32) return false;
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

  // Si el array ya alcanzó el tope (incluyendo bajas), sustituir una baja para mantener tope exacto
  if (world.soldiers.length >= COSTS.maxSoldiers) {
    const deadIdx = world.soldiers.findIndex((s) => !s.alive);
    if (deadIdx >= 0) world.soldiers.splice(deadIdx, 1);
  }

  const tierSpec = getWeaponTierSpec(world.weaponTier);
  const surname = pick(RECRUIT_NAMES);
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
  const soldier = buildSoldierObject(
    {
      ...tpl,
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
  world.soldiers.push(soldier);
  pushEvent(world, 'recruit', { x: soldier.x, y: soldier.y, z: soldier.z, role: cleanRole, id: soldier.id, free });
  pushBubble(world, soldier, pick(BARKS.recruit), 'cyan', 2.4, 2);
  pushRadio(
    world,
    `${roleNameMap[cleanRole] || cleanRole} desplegado: ${soldier.name}${tierSpec.tier > 1 ? ` (NV.${tierSpec.tier})` : ''}.`,
    'cyan'
  );
  return soldier;
}

export function throwFlare(world, x, z) {
  if (world.supplies < COSTS.flare) {
    pushRadio(world, `Necesitas ${COSTS.flare} de suministro para bengala.`, 'amber');
    return false;
  }
  if (Math.abs(x) > 37 || Math.abs(z) > 37) return false;
  world.supplies -= COSTS.flare;
  world.flares.push({
    id: makeSeedId('flr', world.nextId++),
    x,
    z,
    life: 26,
    maxLife: 26,
    radius: 17,
  });
  addNoise(world, x, z, 0.35);
  pushEvent(world, 'flare', { x, z });
  const tac = world.soldiers.find((s) => s.alive && !s.downed && s.role === 'TAC') || world.soldiers.find((s) => s.alive && !s.downed);
  if (tac) pushBubble(world, tac, pick(BARKS.flare), 'amber', 2.4, 2);
  return true;
}

export function throwGrenade(world, x, z) {
  if (world.supplies < COSTS.grenade) {
    pushRadio(world, `Necesitas ${COSTS.grenade} de suministro para granada/C4.`, 'amber');
    return false;
  }
  if (Math.abs(x) > 38 || Math.abs(z) > 38) return false;
  world.supplies -= COSTS.grenade;
  triggerExplosion(world, x, z, 6.8, 220, false, 'grenade');
  const near = world.soldiers
    .filter((s) => s.alive && !s.downed && !s.isElevated)
    .sort((a, b) => dist2(a.x, a.z, x, z) - dist2(b.x, b.z, x, z))[0]
    || world.soldiers.find((s) => s.alive && !s.downed);
  if (near) pushBubble(world, near, pick(BARKS.grenade), 'amber', 2.4, 3);
  pushRadio(world, '¡Detonación de fragmentación/C4 confirmada!', 'amber');
  return true;
}

export function fireFpvShot(world, soldier, dirX, dirZ) {
  if (!soldier || !soldier.alive || soldier.downed) {
    return { fired: false, reason: 'unavailable' };
  }
  if (soldier.fireCooldown > 0 || soldier.reloadTimer > 0) {
    return { fired: false, reason: 'cooldown' };
  }
  if (soldier.ammo <= 0) {
    pushEvent(world, 'dryclick', { x: soldier.x, z: soldier.z });
    if (soldier.barkCooldown <= 0) {
      pushBubble(world, soldier, pick(BARKS.needAmmo), 'amber', 2.2, 2);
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
  const isHvy = soldier.role === 'HVY';
  soldier.angle = Math.atan2(dz, dx);
  soldier.ammo = Math.max(0, soldier.ammo - 1);
  soldier.fireCooldown = Math.max(0.08, (1 / soldier.fireRate) * (isSniper ? 0.85 : 0.72));
  soldier.recoil = 1.25;
  soldier.muzzleTimer = 0.085;

  const sy = (soldier.y || 0) + 1.5;
  const maxRange = soldier.range * (isSniper ? 1.32 : 1.24);
  const damage = Math.round(soldier.damage * (isSniper ? 1.55 : isTac ? 1.42 : 1.38));

  // Comprobar bloqueo contra edificios altos en el plano XZ
  let wallDist = maxRange;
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
    if (!zm.alive) continue;
    const rx = zm.x - soldier.x;
    const rz = zm.z - soldier.z;
    const proj = rx * dx + rz * dz;
    if (proj <= 0.35 || proj > wallDist) continue;
    const perp = Math.abs(rx * dz - rz * dx);
    const hitR = (isSniper ? 0.72 : 0.92) * zm.scale + (proj < 10 ? 0.16 : 0.08);
    if (perp <= hitR) {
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
    if (perp <= 0.9) {
      hitBarrel = br;
      barrelDist = proj;
    }
  }

  const maxHits = soldier.pierceCount || (soldier.role === 'SNP' ? 2 : 1);
  let endX = soldier.x + dx * wallDist;
  let endZ = soldier.z + dz * wallDist;
  let endY = isSniper ? 1.1 : 1.25;
  let hitCount = 0;
  let killCount = 0;

  if (hitBarrel && (hits.length === 0 || barrelDist < hits[0].proj)) {
    endX = hitBarrel.x;
    endZ = hitBarrel.z;
    endY = 0.7;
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
    endY = 0.9;
    const coneCos = Math.cos(soldier.cone);
    for (const zm of world.zombies) {
      if (!zm.alive) continue;
      const rx = zm.x - soldier.x;
      const rz = zm.z - soldier.z;
      const d = Math.hypot(rx, rz);
      if (d > soldier.range || d < 0.1) continue;
      const dot = (rx * dx + rz * dz) / d;
      if (dot >= coneCos) {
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
      zm.hp -= damage * mult;
      zm.hitFlash = 0.2;
      zm.x += dx * (isSniper ? 0.45 : 0.18);
      zm.z += dz * (isSniper ? 0.45 : 0.18);
      endX = zm.x;
      endZ = zm.z;
      endY = zm.type === 'crawler' ? 0.35 : 1.15;
      hitCount++;
      if (zm.hp <= 0) {
        killZombie(world, zm, soldier);
        killCount++;
      }
    }
    if (isHvy && soldier.splash > 0) {
      for (const zm of world.zombies) {
        if (!zm.alive) continue;
        const d = dist(endX, endZ, zm.x, zm.z);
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
  addNoise(world, soldier.x, soldier.z, soldier.noise * 0.32);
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
  world.truck.active = true;
  world.truck.phase = 'in';
  world.truck.x = KEY_LOCATIONS.truckSpawn.x;
  world.truck.z = KEY_LOCATIONS.truckSpawn.z;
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
  if (!world.tank) return false;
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

  if (!free) world.supplies -= COSTS.tank;
  tank.active = true;
  tank.arriving = true;
  tank.x = 7.4;
  tank.z = 42;
  tank.angle = -Math.PI / 2;
  tank.turretAngle = -Math.PI / 2;
  tank.hp = tank.maxHp;
  tank.ammo = tank.maxAmmo;
  tank.mgAmmo = tank.maxMgAmmo;
  tank.fireCooldown = 0;
  tank.mgCooldown = 0;
  tank.recoil = 0;
  tank.targetId = null;
  tank.goalX = -1;
  tank.goalZ = 6;
  tank.state = 'Desplegando';
  tank.muzzleTimer = 0;
  tank.mgMuzzleTimer = 0;
  tank.damageFlash = 0;
  tank.repairBy = null;

  pushEvent(world, 'tankArrived', { x: tank.x, z: tank.z });
  pushRadio(world, pick(BARKS.tankArrived), 'cyan');
  const near = world.soldiers.find((s) => s.alive && !s.downed);
  if (near) pushBubble(world, near, pick(BARKS.tankArrived), 'cyan', 3.0, 3);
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
      if (near) pushBubble(world, near, pick(BARKS.carBurn), 'red', 3.0, 3);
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
    if (near) pushBubble(world, near, pick(BARKS.carFlip), 'amber', 2.8, 2);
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
  if (speaker) pushBubble(world, speaker, pick(BARKS.towerCollapse), 'red', 3.4, 3);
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
  if (near) pushBubble(world, near, pick(BARKS.reinforce), 'cyan', 3.4, 3);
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
  if (sgt) pushBubble(world, sgt, pick(BARKS.airstrike), 'amber', 2.8, 3);
  return true;
}

export function triggerExplosion(world, x, z, radius, damage, fire = false, eventType = 'explosion') {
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
    if (!zmb.alive) continue;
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
        killZombie(world, zmb, null);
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

export function spawnCrate(world, x, z) {
  world.cratesOnGround.push({
    id: makeSeedId('crt', world.nextId++),
    x: x + randRange(-0.9, 0.9),
    z: z + randRange(-0.9, 0.9),
    claimedBy: null,
  });
}

export function spawnZombie(world, type, x, z) {
  if (world.zombies.length >= MAX_ZOMBIES) return;
  const spec = ZOMBIE_TYPES[type] || ZOMBIE_TYPES.walker;
  const numId = world.nextId++;
  world.zombies.push({
    id: makeSeedId('z', numId),
    numId,
    type,
    x,
    y: 0,
    z,
    vx: 0,
    vz: 0,
    angle: Math.PI / 2,
    hp: spec.hp * (0.9 + Math.random() * 0.25),
    maxHp: spec.hp,
    speed: spec.speed * randRange(0.88, 1.14),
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
    walkPhase: Math.random() * Math.PI * 2,
    hitFlash: 0,
  });
}

export function spawnCivilian(world, x, z) {
  world.civilians.push({
    id: makeSeedId('civ', world.nextId++),
    x,
    z,
    escorted: false,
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

export function resolveObstaclePush(world, entity, radius = 0.5) {
  // Límites del mapa (puente abierto al sur hasta z=38)
  entity.x = clamp(entity.x, -36.5, 36.5);
  entity.z = clamp(entity.z, -35.5, 37.5);
  // Canal sur (|x| > 10.5 y z > 27.5) bloqueado salvo por el puente
  if (entity.z > 27.0 && Math.abs(entity.x) > 10.2) {
    entity.z = 27.0;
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

  // Vehículos abandonados como cobertura sólida (radio ajustado a ambulancia / bomberos)
  for (const v of world.vehicles) {
    const vRad = v._colRad ?? (v._colRad = (v.w && v.d) ? Math.min(2.35, (v.w + v.d) * 0.25) : 1.65);
    const r = vRad + radius * 0.5;
    const dx = entity.x - v.x;
    const dz = entity.z - v.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r && d2 > 0.0001) {
      const d = Math.sqrt(d2);
      const push = r - d;
      entity.x += (dx / d) * push;
      entity.z += (dz / d) * push;
    }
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
  const wave = WAVES[world.waveIndex];
  world.level = wave.num;
  world.phase = wave.extraction ? 'extraction' : 'active';
  world.phaseTimer = wave.duration;
  world.waveBanner = `NIVEL ${wave.num}: ${wave.name}`;
  world.spawnQueue = [];
  for (const [type, count] of Object.entries(wave.counts)) {
    for (let i = 0; i < count; i++) world.spawnQueue.push(type);
  }
  world.waveTotal = world.spawnQueue.length;
  // Barajar orden para mezcla orgánica
  for (let i = world.spawnQueue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [world.spawnQueue[i], world.spawnQueue[j]] = [world.spawnQueue[j], world.spawnQueue[i]];
  }
  world.spawnTimer = 0.2;

  // Vanguardia inicial inmediata para que el combate arranque con masa zombi real
  const vanguard = Math.min(world.spawnQueue.length, [22, 34, 46, 62, 78][world.waveIndex] || 22);
  for (let i = 0; i < vanguard; i++) {
    const type = world.spawnQueue.shift();
    const r = Math.random();
    let sx, sz;
    if (r < 0.6) {
      sx = randRange(-9.2, 9.2);
      sz = randRange(-36.5, -26.0);
    } else if (r < 0.8) {
      sx = randRange(-36.5, -28.0);
      sz = randRange(-6.0, 6.0);
    } else {
      sx = randRange(28.0, 36.5);
      sz = randRange(-6.0, 6.0);
    }
    spawnZombie(world, type, sx, sz);
  }

  if (wave.openGrates) {
    const targetGrates = world.waveIndex === 0
      ? world.grates.filter((g) => g.id === 'm-oeste')
      : world.grates;
    for (const g of targetGrates) {
      if (g.seal > 25) {
        g.open = true;
        g.seal = Math.max(0, g.seal - 65);
      }
    }
    const near = world.soldiers.find((s) => s.alive && !s.downed && s.role === 'ING') || world.soldiers.find((s) => s.alive && !s.downed);
    if (near) pushBubble(world, near, pick(BARKS.grateOpen), 'red', 3.4, 3);
  }

  if (wave.blackout && !world.power.blackoutTriggered) {
    world.power.blackoutTriggered = true;
    world.power.online = false;
    world.power.hp = 22;
    const sgt = world.soldiers.find((s) => s.alive && !s.downed);
    if (sgt) pushBubble(world, sgt, pick(BARKS.blackout), 'red', 3.6, 3);
    pushEvent(world, 'blackout', {});
  }

  if (wave.civs > 0) {
    const spots = world.civSpots || [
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
    pushRadio(world, '¡Supervivientes civiles avistados cerca del cruce!', 'cyan');
  }

  if (world.waveIndex === 0 && world.tank && !world.tank.active) {
    callTank(world, true);
  }

  if (wave.extraction) {
    world.heli.active = true;
    pushEvent(world, 'heli', {});
    const sgt = world.soldiers.find((s) => s.alive && !s.downed);
    if (sgt) pushBubble(world, sgt, pick(BARKS.heli), 'cyan', 3.8, 3);
  }

  pushRadio(world, wave.radio, wave.blackout || wave.extraction ? 'red' : 'amber');
}

export function formatClock(hourVal) {
  const h = ((Math.floor(hourVal) % 24) + 24) % 24;
  const m = Math.floor((hourVal - Math.floor(hourVal)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function recordAARFrame(world) {
  if (world.aarFrames.length > 180) return;
  world.aarFrames.push({
    t: world.time,
    wave: world.waveIndex + 1,
    power: world.power.online,
    soldiers: world.soldiers.filter((s) => s.alive).map((s) => [Math.round(s.x), Math.round(s.z), s.downed ? 1 : 0]),
    zombies: world.zombies.filter((z) => z.alive).slice(0, 140).map((z) => [Math.round(z.x), Math.round(z.z), z.type[0]]),
    barricades: world.barricades.map((b) => [Math.round(b.x), Math.round(b.z)]),
    flares: world.flares.map((f) => [Math.round(f.x), Math.round(f.z)]),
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
    medals.push({ badge: 'FARO NOCTURNO', who: 'Escuadra Sector 04', detail: `Sostuvieron ${world.waveIndex + 1} nivel(es) y salvaron a ${world.civsSaved} civil(es).` });
  }
  return medals;
}
