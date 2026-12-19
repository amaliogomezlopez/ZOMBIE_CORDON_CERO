import {
  SIM_DT,
  MUZZLE,
  NOISE_RES,
  MAX_ZOMBIES,
  KEY_LOCATIONS,
  ZOMBIE_TYPES,
  WAVES,
  BARKS,
} from '../config.js';
import * as worldApi from './world.js';
import {
  randRange,
  pick,
  clamp,
  dist,
  dist2,
  addNoise,
  sampleNoise,
  addCrater,
  addBloodDecal,
  spawnDebrisBurst,
  spawnZombie,
  spawnCivilian,
  spawnCrate,
  killZombie,
  hasLineOfSight,
  isInsideBuilding,
  resolveObstaclePush,
  pushBubble,
  pushRadio,
  pushEvent,
  triggerExplosion,
  damageVehicle,
  collapseSniperTower,
  applyLevelReinforcements,
  startWaveActive,
  recordAARFrame,
  saveLevelCheckpoint,
} from './world.js';
import {
  buildSquadBlackboard,
  evaluateSoldierBrain,
  steerSoldierTowards,
  pickTacticalTarget,
  commitIncomingDamage,
  tryContextualBark,
  queryNearestThreatToPoint,
  getMapBounds,
  getFobDepot,
  getMedZone,
  getGenerator,
  getCurrentDefenseZ,
} from './soldierBrain.js';

// Rejilla espacial dinámica reutilizable para mapas largos (ej. Corredor z:-56..+44) y hasta 440 zombis (O(N), sin GC)
const SEP_RES = 16;
const sepBuckets = Array.from({ length: SEP_RES * SEP_RES }, () => []);
const sepGrid = {
  buckets: sepBuckets,
  res: SEP_RES,
  minX: -42.0,
  maxX: 42.0,
  minZ: -42.0,
  maxZ: 42.0,
  cellX: 84.0 / SEP_RES,
  cellZ: 84.0 / SEP_RES,
  cell: 84.0 / SEP_RES,
  offset: 42.0,
};

// Scratch object para distancia a segmento de barricada (cero GC)
const barPt = { x: 0, z: 0, d2: 0 };

function getBridgeZone(world) {
  return world?.mapDef?.bridgeZone || KEY_LOCATIONS.bridgeZone;
}

function getTruckStop(world) {
  return world?.mapDef?.truckStop || KEY_LOCATIONS.truckStop;
}

function getTruckExit(world) {
  return world?.mapDef?.truckExit || KEY_LOCATIONS.truckExit;
}

function getHelipad(world) {
  return world?.mapDef?.helipad || KEY_LOCATIONS.helipad;
}

function closestBarricadePoint2(b, x, z) {
  const hl = (b.length || 2.2) * 0.5;
  const ang = b.angle || 0;
  const c = Math.cos(ang);
  const sn = Math.sin(ang);
  const lx = x - b.x;
  const lz = z - b.z;
  const proj = clamp(lx * c + lz * sn, -hl, hl);
  const cx = b.x + c * proj;
  const cz = b.z + sn * proj;
  barPt.x = cx;
  barPt.z = cz;
  barPt.d2 = dist2(x, z, cx, cz);
  return barPt;
}

// Direcciones de muestreo acústico reutilizables (sin alocaciones en updateZombies)
const NOISE_DIRS = [[0, 6], [6, 0], [-6, 0], [5, 5], [-5, 5]];

// Metadatos efímeros por mundo (WeakMap para no ensuciar world/clonado/ensureFinite)
const aiMetaCache = new WeakMap();
function getAiMeta(world) {
  let m = aiMetaCache.get(world);
  if (!m) {
    m = {
      lastTime: -999,
      fusionScanTimer: 1.2,
      radioScanTimer: 1.0,
      refugeeTimer: 9.0,
      windowBreakCooldown: 2.5,
      lastVipAlertAt: -99,
      napalmStrikes: [],
      barks: Object.create(null),
      medRevive: new Map(),
      dragTimers: new Map(),
      lampHitCooldowns: new Map(),
      soldierVaults: new Map(),
      civVaults: new Map(),
      truckBlockedWarned: false,
    };
    aiMetaCache.set(world, m);
  }
  if (world.time < m.lastTime) {
    m.fusionScanTimer = 1.2;
    m.radioScanTimer = 1.0;
    m.refugeeTimer = 9.0;
    m.windowBreakCooldown = 2.5;
    m.lastVipAlertAt = -99;
    m.napalmStrikes.length = 0;
    m.barks = Object.create(null);
    m.medRevive.clear();
    m.dragTimers.clear();
    m.lampHitCooldowns.clear();
    m.soldierVaults.clear();
    m.civVaults.clear();
    m.truckBlockedWarned = false;
  }
  m.lastTime = world.time;
  return m;
}

function isHeavyBarricade(b) {
  return b && (b.kind === 'concrete' || b.kind === 'bunker');
}

function isBlockedByTallWall(world, x1, z1, x2, z2) {
  const bars = world.barricades;
  if (!bars || bars.length === 0) return false;
  const dx = x2 - x1;
  const dz = z2 - z1;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    if (!isHeavyBarricade(b) || b.hp <= 0 || b.built < 0.45) continue;
    const hl = (b.length || 2.2) * 0.5 + 0.25;
    const c = Math.cos(b.angle || 0);
    const sn = Math.sin(b.angle || 0);
    const ax = b.x - c * hl;
    const az = b.z - sn * hl;
    const bx = b.x + c * hl;
    const bz = b.z + sn * hl;
    const ex = bx - ax;
    const ez = bz - az;
    const denom = dx * ez - dz * ex;
    if (Math.abs(denom) < 1e-6) continue;
    const qx = ax - x1;
    const qz = az - z1;
    const t = (qx * ez - qz * ex) / denom;
    const u = (qx * dz - qz * dx) / denom;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
  }
  return false;
}

function findNearestGroundCrate(world, x, z) {
  const crates = world.cratesOnGround;
  if (!crates || crates.length === 0) return null;
  let best = null;
  let bestD2 = Infinity;
  for (let i = 0; i < crates.length; i++) {
    const cr = crates[i];
    if (!cr) continue;
    const d2 = dist2(x, z, cr.x, cr.z);
    if (d2 < bestD2) { bestD2 = d2; best = cr; }
  }
  return best;
}

function releaseTurretClaimBy(world, soldierId) {
  const turrets = world.turrets;
  if (!turrets || !soldierId) return;
  for (let i = 0; i < turrets.length; i++) {
    if (turrets[i].reloadingBy === soldierId) turrets[i].reloadingBy = null;
  }
}

function clearZombiePin(world, z) {
  if (!z) return;
  if (z.pinningSoldierId) {
    const vic = findById(world.soldiers, z.pinningSoldierId);
    if (vic && vic.pinnedBy === z.id) vic.pinnedBy = null;
    z.pinningSoldierId = null;
  }
  if (z.pouncing) {
    z.pouncing = false;
    z.pounceTargetId = null;
  }
}

function killZombieAndRelease(world, z, killer = null) {
  if (!z) return;
  clearZombiePin(world, z);
  killZombie(world, z, killer);
}

function killSoldierPermanently(world, s, meta, bb, eaten = true) {
  if (!s || !s.alive) return;
  s.alive = false;
  s.downed = false;
  if (eaten) s.devourProgress = 1.0;
  s.hp = 0;
  s.reloadTimer = 0;
  s.fireCooldown = 0;
  s.airstrikeCallTimer = 0;
  s.airstrikeTargetX = null;
  s.airstrikeTargetZ = null;
  if (s.carryingCrate) {
    spawnCrate(world, s.x, s.z);
    s.carryingCrate = false;
  }
  s.ammoResupplyTargetId = null;
  s.order = null;
  s.state = eaten ? 'DEVORADO' : 'CAÍDO';
  clearAimTarget(s);
  clearDragLinksFor(world, s, meta);
  if (world.tank && world.tank.repairBy === s.id) world.tank.repairBy = null;
  releaseTurretClaimBy(world, s.id);
  if (s.pinnedBy) {
    const pinner = findById(world.zombies, s.pinnedBy);
    if (pinner && pinner.pinningSoldierId === s.id) {
      pinner.pinningSoldierId = null;
      pinner.y = 0;
    }
    s.pinnedBy = null;
  }
  const zs = world.zombies;
  for (let i = 0; i < zs.length; i++) {
    if (zs[i].pinningSoldierId === s.id) {
      zs[i].pinningSoldierId = null;
      zs[i].y = 0;
    }
    if (zs[i].pounceTargetId === s.id) {
      zs[i].pouncing = false;
      zs[i].pounceTargetId = null;
      zs[i].y = 0;
    }
  }
  addBloodDecal(world, s.x, s.z, 'amalgam');
  pushEvent(world, 'blood', { x: s.x, y: 0.45, z: s.z, dx: 0, dz: 0, count: 24, scale: 1.2 });
  pushEvent(world, 'allyEaten', { x: s.x, z: s.z, id: s.id });
  pushRadio(
    world,
    eaten
      ? `¡HORROR! ¡${s.name} ha sido devorado por la horda!`
      : `¡BAJA CONFIRMADA! ${s.name} se ha desangrado en combate.`,
    'red'
  );
  tryRoleBark(world, 'allyEaten', 'red', 4, 2.5, null, bb, 'panic');
}

function tryRoleBark(world, key, tone = 'amber', prio = 2, cooldown = 6.5, role = null, bb = null, fallbackKey = null) {
  const actualKey = (BARKS[key] && BARKS[key].length > 0) ? key : (fallbackKey && BARKS[fallbackKey]?.length ? fallbackKey : null);
  if (!actualKey) return false;
  const meta = getAiMeta(world);
  const last = meta.barks[actualKey] ?? -99;
  if ((world.time - last) < cooldown) return false;
  let speaker = null;
  if (role) speaker = world.soldiers.find((s) => s.alive && !s.downed && !s.pinnedBy && s.role === role);
  if (!speaker) speaker = world.soldiers.find((s) => s.alive && !s.downed && !s.pinnedBy && !s.isElevated) || world.soldiers.find((s) => s.alive && !s.downed && !s.pinnedBy);
  if (!speaker) return false;
  const ok = tryContextualBark(world, speaker, actualKey, tone, 2.5, prio, bb, 1.8);
  if (ok) meta.barks[actualKey] = world.time;
  return ok;
}

function clearAimTarget(s) {
  s.targetId = null;
  s.aimTargetX = undefined;
  s.aimTargetY = undefined;
  s.aimTargetZ = undefined;
}

function setAimTarget(s, target) {
  s.targetId = target.id;
  s.aimTargetX = target.x;
  s.aimTargetY = (target.y || 0) + (target.lowProfile ? 0.35 : 1.05);
  s.aimTargetZ = target.z;
}

function releaseDrag(world, rescuer, downed, meta = null) {
  if (rescuer) {
    if (meta && rescuer.id) meta.dragTimers.delete(rescuer.id);
    rescuer.draggingId = null;
  }
  if (downed) {
    downed.draggedBy = null;
  }
}

function clearDragLinksFor(world, soldier, meta = null) {
  if (!soldier) return;
  const m = meta || getAiMeta(world);
  if (soldier.draggingId) {
    const downed = findById(world.soldiers, soldier.draggingId);
    if (downed && downed.draggedBy === soldier.id) downed.draggedBy = null;
    m.dragTimers.delete(soldier.id);
    soldier.draggingId = null;
  }
  if (soldier.draggedBy) {
    const rescuer = findById(world.soldiers, soldier.draggedBy);
    if (rescuer && rescuer.draggingId === soldier.id) {
      m.dragTimers.delete(rescuer.id);
      rescuer.draggingId = null;
      if (rescuer.order?.type === 'revive' && rescuer.order.targetId === soldier.id) {
        rescuer.order = null;
      }
    }
    soldier.draggedBy = null;
  }
}

function findSafeDragDestination(world, s) {
  const medbays = world.medbays || [];
  let bestMed = null;
  let bestD2 = Infinity;
  for (let i = 0; i < medbays.length; i++) {
    const m = medbays[i];
    if (!m || (m.hp !== undefined && m.hp <= 0)) continue;
    const d2 = dist2(s.x, s.z, m.x, m.z);
    if (d2 < bestD2) { bestD2 = d2; bestMed = m; }
  }
  if (bestMed) return { x: bestMed.x, z: bestMed.z, kind: 'medbay', rad: bestMed.radius || 5.2 };
  const medZone = getMedZone(world);
  return { x: medZone.x, z: medZone.z, kind: 'medZone', rad: 4.2 };
}

function applyDamageToSoldier(world, s, rawDmg, opts = {}) {
  if (!s || !s.alive || s.downed || s.pinnedBy || !Number.isFinite(rawDmg) || rawDmg <= 0) return;
  const { ranged = false, stun = 0, suppression = 0, radioMsg = null, blood = true, dx = 0, dz = 0 } = opts;
  const meta = getAiMeta(world);
  const posture = s.posture || 'stand';
  const postureMult = ranged
    ? (posture === 'prone' ? 0.48 : (posture === 'crouch' ? 0.72 : 1.0))
    : 1.0;
  const coverMult = s.inCover ? (ranged ? 0.78 : 0.65) : 1.0;
  const finalDmg = rawDmg * postureMult * coverMult;
  const prevHp = s.hp;
  const isVip = Boolean(s.isVIP) || (s.isVIP === undefined && s.role === 'SGT');
  s.hp = Math.max(0, s.hp - finalDmg);
  s.hitFlash = 0.22;
  s.stress = clamp((s.stress || 0) + (ranged ? 0.08 : 0.14), 0, 1);
  if (suppression > 0) {
    s.suppression = clamp((s.suppression || 0) + suppression, 0, 1);
  }
  if (stun > 0) {
    s.stunTimer = Math.max(s.stunTimer || 0, stun);
    s.posture = 'prone';
    if (s.draggingId) clearDragLinksFor(world, s, meta);
    if ((s.airstrikeCallTimer || 0) > 0) {
      s.airstrikeCallTimer = 0;
      s.airstrikeTargetX = null;
      s.airstrikeTargetZ = null;
    }
  }
  if (blood) {
    pushEvent(world, 'blood', {
      x: s.x,
      y: (s.y || 0) + (posture === 'prone' ? 0.3 : 0.9),
      z: s.z,
      dx,
      dz,
      count: 6,
      scale: 0.75,
    });
  }
  if (s.hp <= 0 && !s.downed) {
    s.hp = 0;
    s.downed = true;
    s.posture = 'prone';
    s.bleedTimer = s.bleedTimer > 0 ? Math.min(13, s.bleedTimer) : 13;
    s.devourProgress = 0;
    s.lowHpRetreat = false;
    s.reloadTimer = 0;
    s.fireCooldown = 0;
    s.airstrikeCallTimer = 0;
    s.airstrikeTargetX = null;
    s.airstrikeTargetZ = null;
    if (s.carryingCrate) {
      spawnCrate(world, s.x, s.z);
      s.carryingCrate = false;
    }
    s.ammoResupplyTargetId = null;
    s.order = null;
    clearDragLinksFor(world, s, meta);
    releaseTurretClaimBy(world, s.id);
    if (world.tank && world.tank.repairBy === s.id) world.tank.repairBy = null;
    clearAimTarget(s);
    if (isVip) {
      tryRoleBark(world, 'vipAlert', 'red', 4, 2.0, null, null, 'panic');
      pushRadio(world, `¡VIP CAÍDO! ¡Proteged y rescatad a ${s.name}!`, 'red');
    } else {
      pushBubble(world, s, pick(BARKS.downed), 'red', 3.4, 4);
      pushRadio(world, radioMsg || `¡${s.name} ha caído! Necesita médico.`, 'red');
    }
  } else if (isVip && s.maxHp > 0 && (finalDmg >= s.maxHp * 0.14 || (prevHp / s.maxHp >= 0.55 && s.hp / s.maxHp < 0.55))) {
    if ((world.time - meta.lastVipAlertAt) > 6.5) {
      meta.lastVipAlertAt = world.time;
      tryRoleBark(world, 'vipAlert', 'red', 4, 5.0, null, null, 'panic');
      pushRadio(world, `¡VIP bajo fuego intenso! Escolta inmediata a ${s.name}.`, 'amber');
    }
  }
}

function triggerTowerCollapseWithFall(world, post) {
  if (!post || post.collapsed) return false;
  // Aplicar daño de caída (50% HP) a cualquier zombi que estuviera escalando esta torre
  const zs = world.zombies;
  for (let i = 0; i < zs.length; i++) {
    const zm = zs[i];
    if (!zm.alive || zm.climbPostId !== post.id) continue;
    zm.climbing = false;
    zm.climbProgress = 0;
    zm.climbPostId = null;
    zm.y = 0;
    zm.hp *= 0.5;
    zm.hitFlash = 0.25;
    if (zm.hp <= 0) killZombieAndRelease(world, zm, null);
  }
  return collapseSniperTower(world, post);
}

function damageTank(world, dmg) {
  const tk = world.tank;
  if (!tk || !tk.active || !Number.isFinite(dmg) || dmg <= 0) return;
  tk.hp = Math.max(0, tk.hp - dmg);
  tk.damageFlash = 0.2;
  if (tk.hp <= 0) {
    tk.active = false;
    tk.arriving = false;
    tk.state = 'Destruido';
    tk.repairBy = null;
    triggerExplosion(world, tk.x, tk.z, 6.2, 160, true, 'explosion');
    pushRadio(world, '¡CENTAURO-1 DESTRUIDO! Disponible para redespliegue.', 'red');
  }
}

function populateSepBuckets(world) {
  const b = getMapBounds(world);
  const minX = Math.min(-42.0, b.minX - 6.0);
  const maxX = Math.max(42.0, b.maxX + 6.0);
  const minZ = Math.min(-42.0, b.minZ - 6.0);
  const maxZ = Math.max(42.0, b.maxZ + 6.0);
  sepGrid.minX = minX;
  sepGrid.maxX = maxX;
  sepGrid.minZ = minZ;
  sepGrid.maxZ = maxZ;
  sepGrid.cellX = (maxX - minX) / SEP_RES;
  sepGrid.cellZ = (maxZ - minZ) / SEP_RES;
  sepGrid.cell = Math.max(sepGrid.cellX, sepGrid.cellZ);
  sepGrid.offset = -minX;

  for (let i = 0; i < sepBuckets.length; i++) sepBuckets[i].length = 0;
  const zombies = world.zombies;
  const invX = 1 / sepGrid.cellX;
  const invZ = 1 / sepGrid.cellZ;
  for (let i = 0; i < zombies.length; i++) {
    const z = zombies[i];
    if (!z.alive) continue;
    const gx = clamp(Math.floor((z.x - minX) * invX), 0, SEP_RES - 1);
    const gz = clamp(Math.floor((z.z - minZ) * invZ), 0, SEP_RES - 1);
    sepBuckets[gz * SEP_RES + gx].push(z);
  }
}

function countNearZombiesGrid(x, z, r2) {
  const rad = Math.sqrt(r2);
  const gx0 = clamp(Math.floor((x - rad - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
  const gx1 = clamp(Math.floor((x + rad - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
  const gz0 = clamp(Math.floor((z - rad - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
  const gz1 = clamp(Math.floor((z + rad - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
  let count = 0;
  for (let gz = gz0; gz <= gz1; gz++) {
    const row = gz * SEP_RES;
    for (let gx = gx0; gx <= gx1; gx++) {
      const cell = sepBuckets[row + gx];
      for (let i = 0; i < cell.length; i++) {
        const zm = cell[i];
        if (zm.alive && dist2(zm.x, zm.z, x, z) < r2) count++;
      }
    }
  }
  return count;
}

function clampToElevatedPost(s) {
  s.y = s.homeY ?? 4.5;
  const maxOffset = 1.6;
  s.x = clamp(s.x, (s.homeX ?? s.x) - maxOffset, (s.homeX ?? s.x) + maxOffset);
  s.z = clamp(s.z, (s.homeZ ?? s.z) - maxOffset, (s.homeZ ?? s.z) + maxOffset);
}

function compactByLife(arr, dt) {
  let write = 0;
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    item.life -= dt;
    if (item.life > 0) arr[write++] = item;
  }
  arr.length = write;
}

function isTargetInCone(x, z, tx, tz, coneCenter, halfArc) {
  let diff = Math.atan2(tz - z, tx - x) - coneCenter;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) <= halfArc;
}

export function stepSimulation(world, dt = SIM_DT) {
  if (!world.started || world.ended) return;
  world.time += dt;

  // Viento global dinámico
  world.wind.shiftTimer -= dt;
  if (world.wind.shiftTimer <= 0) {
    world.wind.shiftTimer = randRange(18, 32);
    const a = randRange(-0.5, 1.4);
    world.wind.targetX = Math.cos(a);
    world.wind.targetZ = Math.sin(a);
  }
  world.wind.x += (world.wind.targetX - world.wind.x) * dt * 0.15;
  world.wind.z += (world.wind.targetZ - world.wind.z) * dt * 0.15;

  // Reloj dinámico (atardecer -> noche profunda -> amanecer extracción)
  const wDef = WAVES[world.waveIndex];
  const targetClock = wDef.clockHour;
  let diffClock = targetClock - world.clockHour;
  if (diffClock < -12) diffClock += 24;
  if (diffClock > 12) diffClock -= 24;
  world.clockHour = (world.clockHour + diffClock * dt * 0.12 + 24) % 24;

  // Enfriamientos y decaimiento del mapa acústico (NoiseGrid)
  world.supplyCooldown = Math.max(0, world.supplyCooldown - dt);
  world.screamWarnCooldown = Math.max(0, (world.screamWarnCooldown || 0) - dt);
  world.cameraShake = Math.max(0, world.cameraShake - dt * 1.65);

  let peak = 0;
  const g = world.noiseGrid;
  for (let i = 0; i < g.length; i++) {
    const val = g[i] - dt * 0.19;
    g[i] = val > 0 ? val : 0;
    if (g[i] > peak) peak = g[i];
  }
  world.noisePeak = peak;

  // Limpiar efectos efímeros in-place (sin GC)
  compactByLife(world.tracers, dt);
  compactByLife(world.weldSparks, dt);
  compactByLife(world.muzzleFlashes, dt);

  {
    let write = 0;
    const arr = world.explosions;
    for (let i = 0; i < arr.length; i++) {
      const e = arr[i];
      e.age += dt;
      if (e.age < e.maxAge) arr[write++] = e;
    }
    arr.length = write;
  }
  {
    let write = 0;
    const arr = world.bubbles;
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i];
      b.ttl -= dt;
      if (b.ttl > 0) arr[write++] = b;
    }
    arr.length = write;
  }
  {
    let write = 0;
    const arr = world.fires;
    for (let i = 0; i < arr.length; i++) {
      const f = arr[i];
      if (!Number.isFinite(f.life)) {
        arr[write++] = f;
        continue;
      }
      f.life -= dt;
      if (f.life > 0) arr[write++] = f;
    }
    arr.length = write;
  }

  // Física de escombros voladores
  if (world.debris && world.debris.length > 0) {
    let write = 0;
    for (let i = 0; i < world.debris.length; i++) {
      const p = world.debris[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= 16.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.vrot * dt;
      if (p.y < 0.08) {
        p.y = 0.08;
        p.vy = -p.vy * 0.34;
        p.vx *= 0.62;
        p.vz *= 0.62;
        p.vrot *= 0.6;
      }
      world.debris[write++] = p;
    }
    world.debris.length = write;
  }

  // Ondas sonoras expansivas del Aullador
  if (world.screams && world.screams.length > 0) {
    let write = 0;
    for (let i = 0; i < world.screams.length; i++) {
      const sc = world.screams[i];
      sc.age += dt;
      if (sc.age >= sc.maxAge) continue;
      const t = sc.age / sc.maxAge;
      sc.radius = 1.0 + (sc.maxRadius - 1.0) * t;
      world.screams[write++] = sc;
    }
    world.screams.length = write;
  }

  // Decaimiento de sacudida en torres de francotirador
  if (world.sniperPosts) {
    for (let i = 0; i < world.sniperPosts.length; i++) {
      const p = world.sniperPosts[i];
      p.shake = Math.max(0, (p.shake || 0) - dt * 1.4);
    }
  }

  // Proyectiles ácidos del Escupidor, rocas del Lanzador y granadas parabólicas
  updateAcidProjectiles(world, dt);
  updateThrownRocks(world, dt);
  updateTankShells(world, dt);
  updateGrenades(world, dt);

  // Partículas de llamas del lanzallamas / incendios (compactación in-place)
  if (world.flames && world.flames.length > 0) {
    let write = 0;
    const arr = world.flames;
    for (let i = 0; i < arr.length; i++) {
      const fl = arr[i];
      fl.life -= dt;
      if (fl.life <= 0) continue;
      if (fl.vx) fl.x += fl.vx * dt;
      if (fl.vy) fl.y = Math.max(0.05, (fl.y || 0.8) + fl.vy * dt);
      if (fl.vz) fl.z += fl.vz * dt;
      arr[write++] = fl;
    }
    arr.length = write;
  }

  // Procesar explosiones en cadena (Hazmat / barriles / vehículos)
  if (world.pendingExplosions && world.pendingExplosions.length > 0) {
    const queue = world.pendingExplosions;
    world.pendingExplosions = [];
    for (let i = 0; i < queue.length; i++) {
      const ex = queue[i];
      triggerExplosion(world, ex.x, ex.z, ex.r, ex.d, ex.fire !== undefined ? ex.fire : true);
    }
  }

  // Bengalas (ruido + compactación in-place)
  {
    let write = 0;
    const arr = world.flares;
    for (let i = 0; i < arr.length; i++) {
      const f = arr[i];
      f.life -= dt;
      if (f.life > 0) {
        addNoise(world, f.x, f.z, dt * 0.25);
        arr[write++] = f;
      }
    }
    arr.length = write;
  }

  // Gestión de niveles / oleadas masivas y spawns
  updateWaveDirector(world, dt);

  // Poblar rejilla espacial dinámica y pizarra táctica ANTES de convoy, tanque y soldados
  populateSepBuckets(world);
  const bb = buildSquadBlackboard(world, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
  const meta = getAiMeta(world);
  meta.windowBreakCooldown = Math.max(0, (meta.windowBreakCooldown || 0) - dt);

  // Bombardeos de radio pendientes + escáner de oficial de comunicaciones + farolas físicas
  updatePendingAirstrikes(world, dt, bb);
  updateRadioAirstrikeScanner(world, dt, bb);
  updateLampStates(world, dt, bb);

  // Repliegue escalonado por zonas en Mapa 2 (A -> B -> C)
  updateZoneRetreat(world, dt, bb);

  // Interpolación de vuelcos y daño por fuego de vehículos
  updateVehicles(world, dt);

  // Camión de suministros artillado
  updateSupplyTruck(world, dt, bb);

  // Tanque autónomo CENTAURO-1
  updateTank(world, dt, bb);

  // Helicóptero de extracción
  updateHelicopter(world, dt);

  // IA Autónoma de soldados (incluyendo HVY, PYRO, EXO, granadas y francotiradores elevados)
  for (let i = 0; i < world.soldiers.length; i++) {
    const s = world.soldiers[i];
    if (!s.alive) {
      clearAimTarget(s);
      continue;
    }
    updateSoldier(world, s, dt, bb);
  }

  // Torretas centinela (500 -> 0)
  for (let i = 0; i < world.turrets.length; i++) {
    updateTurret(world, world.turrets[i], dt, bb);
  }

  // Nuevos sistemas tácticos: drones, minas y puestos médicos
  updateDrones(world, dt, bb);
  updateMines(world, dt, bb);
  updateMedbays(world, dt, bb);

  // Civiles evacuables (huida inteligente + orientación frontal)
  updateCivilians(world, dt, bb);

  // Horda zombi (10 arquetipos + asedio de torres + escalada + vehículos + NoiseGrid)
  updateZombies(world, dt, bb);

  // Fusión dinámica de hordas en colosos Amalgama
  updateZombieFusion(world, dt, bb);

  // Compactar muertos in-place (sin GC) y liberar cualquier agarre huérfano
  {
    let write = 0;
    const zs = world.zombies;
    for (let i = 0; i < zs.length; i++) {
      const z = zs[i];
      if (z.alive) zs[write++] = z;
      else if (z.pinningSoldierId || z.pouncing) clearZombiePin(world, z);
    }
    zs.length = write;
  }

  // Tracker acústico
  let nearZombies = 0;
  for (let i = 0; i < world.zombies.length; i++) {
    const z = world.zombies[i];
    if (dist2(z.x, z.z, 0, 8) < 30 * 30) nearZombies++;
  }
  world.radarEchoes = nearZombies;
  world.radarPingTimer -= dt;
  if (nearZombies > 0 && world.radarPingTimer <= 0) {
    world.radarPingTimer = clamp(2.8 - nearZombies * 0.03, 0.65, 2.5);
    pushEvent(world, 'ping', { count: nearZombies });
  }

  // Actualizar posición (incluyendo Y para francotiradores elevados) de bocadillos
  for (let i = 0; i < world.bubbles.length; i++) {
    const b = world.bubbles[i];
    for (let j = 0; j < world.soldiers.length; j++) {
      const owner = world.soldiers[j];
      if (owner.id === b.entityId) {
        b.x = owner.x;
        b.z = owner.z;
        b.y = (owner.y || 0) + 2.35;
        break;
      }
    }
  }

  // Comprobar derrota
  let livingSoldiers = 0;
  for (let i = 0; i < world.soldiers.length; i++) {
    if (world.soldiers[i].alive) livingSoldiers++;
  }
  if (world.bridgeHp <= 0 || livingSoldiers === 0) {
    world.ended = true;
    world.victory = false;
    world.bridgeHp = Math.max(0, world.bridgeHp);
    pushRadio(world, 'CORDÓN ROTO. Evacuación abortada en Sector 04.', 'red');
    recordAARFrame(world);
    pushEvent(world, 'defeat', { level: world.waveIndex + 1 });
    pushEvent(world, 'end', { victory: false });
    return;
  }

  // Grabación de frames AAR cada 3.0s de simulación
  world.aarTimer += dt;
  if (world.aarTimer >= 3.0) {
    world.aarTimer = 0;
    recordAARFrame(world);
  }
}

function updateAcidProjectiles(world, dt) {
  if (!world.acidProjectiles || world.acidProjectiles.length === 0) return;
  let write = 0;
  for (let i = 0; i < world.acidProjectiles.length; i++) {
    const p = world.acidProjectiles[i];
    p.age += dt;
    const t = clamp(p.age / p.maxAge, 0, 1);
    p.x = p.startX + (p.targetX - p.startX) * t;
    p.z = p.startZ + (p.targetZ - p.startZ) * t;
    p.y = 1.25 * (1 - t) + 0.35 * t + Math.sin(t * Math.PI) * (p.arcHeight || 2.8);

    if (p.age >= p.maxAge) {
      // Impacto corrosivo
      addBloodDecal(world, p.targetX, p.targetZ, 'acid');
      spawnDebrisBurst(world, p.targetX, p.targetZ, 8, 0.5, [0x7dff3a, 0x3da828, 0xb8ff66]);

      // Daño ácido a barricadas cercanas + compactación in-place
      let bWrite = 0;
      const bars = world.barricades;
      for (let j = 0; j < bars.length; j++) {
        const b = bars[j];
        if (dist2(b.x, b.z, p.targetX, p.targetZ) < 2.2 * 2.2) {
          b.hp -= p.bDmg;
        }
        if (b.hp > 0) bars[bWrite++] = b;
      }
      bars.length = bWrite;

      // Daño ácido a soldados en suelo (con reducción por postura y supresión)
      for (let j = 0; j < world.soldiers.length; j++) {
        const s = world.soldiers[j];
        if (!s.alive || s.isElevated) continue;
        const sd2 = dist2(s.x, s.z, p.targetX, p.targetZ);
        if (sd2 < 1.95 * 1.95) {
          applyDamageToSoldier(world, s, p.damage, {
            ranged: true,
            suppression: 0.28,
            blood: false,
            radioMsg: `¡${s.name} alcanzado por ácido! Necesita médico.`,
          });
        } else if (sd2 < 3.4 * 3.4) {
          s.suppression = clamp((s.suppression || 0) + 0.14, 0, 1);
        }
      }

      // Daño corrosivo leve a vehículos y tanque
      for (let j = 0; j < world.vehicles.length; j++) {
        const v = world.vehicles[j];
        if (v.exploded) continue;
        const vr = (v._colRad ?? 1.65) + 1.4;
        if (dist2(v.x, v.z, p.targetX, p.targetZ) < vr * vr) {
          damageVehicle(world, v, p.bDmg * 0.55);
        }
      }
      if (world.tank?.active && dist2(world.tank.x, world.tank.z, p.targetX, p.targetZ) < 3.2 * 3.2) {
        damageTank(world, p.damage * 0.35);
      }
      continue;
    }
    world.acidProjectiles[write++] = p;
  }
  world.acidProjectiles.length = write;
}

function updateThrownRocks(world, dt) {
  if (!world.thrownRocks || world.thrownRocks.length === 0) return;
  let write = 0;
  const arr = world.thrownRocks;
  for (let i = 0; i < arr.length; i++) {
    const p = arr[i];
    p.age += dt;
    const t = clamp(p.age / Math.max(0.1, p.maxAge || 1.0), 0, 1);
    p.x = p.startX + (p.targetX - p.startX) * t;
    p.z = p.startZ + (p.targetZ - p.startZ) * t;
    p.y = (p.startY ?? 1.6) * (1 - t) + 0.3 * t + Math.sin(t * Math.PI) * (p.arcHeight || 5.0);
    p.rot = (p.rot || 0) + dt * 5.2;

    if (p.age >= p.maxAge) {
      const r = p.radius || 3.3;
      const r2 = r * r;
      addCrater(world, p.targetX, p.targetZ, 1.45);
      spawnDebrisBurst(world, p.targetX, p.targetZ, 12, 0.92, [0x6e6a63, 0x4b4742, 0x938d84, 0x2c2a27]);
      addNoise(world, p.targetX, p.targetZ, 0.42);
      world.cameraShake = Math.min(1.0, world.cameraShake + 0.14);
      pushEvent(world, 'hit', { x: p.targetX, z: p.targetZ, metal: false });

      // Daño a barricadas
      let bWrite = 0;
      const bars = world.barricades;
      for (let j = 0; j < bars.length; j++) {
        const b = bars[j];
        if (dist2(b.x, b.z, p.targetX, p.targetZ) < r2) {
          b.hp -= (p.bDmg || 32);
        }
        if (b.hp > 0) bars[bWrite++] = b;
      }
      bars.length = bWrite;

      // Daño y supresión (+0.45) a soldados alcanzados
      for (let j = 0; j < world.soldiers.length; j++) {
        const s = world.soldiers[j];
        if (!s.alive) continue;
        const d2 = dist2(s.x, s.z, p.targetX, p.targetZ);
        if (s.isElevated) {
          if (p.targetType === 'tower' && d2 < (r + 1.2) * (r + 1.2)) {
            applyDamageToSoldier(world, s, (p.damage || 24) * 0.55, { ranged: true, suppression: 0.35 });
          }
          continue;
        }
        if (d2 < r2) {
          applyDamageToSoldier(world, s, p.damage || 24, {
            ranged: true,
            suppression: 0.45,
            radioMsg: `¡${s.name} alcanzado por escombro! Necesita médico.`,
          });
        } else if (d2 < (r + 2.4) * (r + 2.4)) {
          s.suppression = clamp((s.suppression || 0) + 0.25, 0, 1);
        }
      }

      // Daño a torres de francotirador
      if (world.sniperPosts) {
        for (let j = 0; j < world.sniperPosts.length; j++) {
          const post = world.sniperPosts[j];
          if (post.collapsed) continue;
          if (dist2(post.x, post.z, p.targetX, p.targetZ) < (r + 1.6) * (r + 1.6)) {
            post.hp = Math.max(0, (post.hp ?? post.maxHp ?? 340) - (p.bDmg || 32));
            post.shake = 0.28;
            pushEvent(world, 'towerHit', { id: post.id, x: post.x, z: post.z });
            if (post.hp <= 0) triggerTowerCollapseWithFall(world, post);
          }
        }
      }

      // Daño a vehículos y tanque
      for (let j = 0; j < world.vehicles.length; j++) {
        const v = world.vehicles[j];
        if (v.exploded) continue;
        const vr = (v._colRad ?? 1.65) + r * 0.65;
        if (dist2(v.x, v.z, p.targetX, p.targetZ) < vr * vr) {
          damageVehicle(world, v, p.bDmg || 28);
        }
      }
      if (world.tank?.active && dist2(world.tank.x, world.tank.z, p.targetX, p.targetZ) < (r + 1.8) * (r + 1.8)) {
        damageTank(world, (p.damage || 24) * 0.65);
      }
      continue;
    }
    arr[write++] = p;
  }
  arr.length = write;
}

function updateTankShells(world, dt) {
  if (!world.tankShells || world.tankShells.length === 0) return;
  let write = 0;
  const arr = world.tankShells;
  for (let i = 0; i < arr.length; i++) {
    const sh = arr[i];
    sh.life -= dt;
    if (sh.life <= 0) continue;
    sh.age = (sh.age || 0) + dt;
    const t = clamp(sh.age / Math.max(0.05, sh.maxAge || sh.maxLife || 0.24), 0, 1);
    sh.x = sh.x1 + (sh.x2 - sh.x1) * t;
    sh.y = sh.y1 + (sh.y2 - sh.y1) * t;
    sh.z = sh.z1 + (sh.z2 - sh.z1) * t;
    arr[write++] = sh;
  }
  arr.length = write;
}

function updateGrenades(world, dt) {
  const arr = world.grenades;
  if (!arr || arr.length === 0) return;
  let write = 0;
  for (let i = 0; i < arr.length; i++) {
    const g = arr[i];
    g.age = (g.age || 0) + dt;
    const maxAge = Math.max(0.1, g.maxAge || 0.85);
    const t = clamp(g.age / maxAge, 0, 1);
    const sx = g.startX ?? g.x1 ?? g.x;
    const sy = g.startY ?? g.y1 ?? 1.25;
    const sz = g.startZ ?? g.z1 ?? g.z;
    g.x = sx + (g.targetX - sx) * t;
    g.z = sz + (g.targetZ - sz) * t;
    let arcY = sy * (1 - t) + 0.14 * t + Math.sin(t * Math.PI) * (g.arcHeight || 4.0);
    if (t > 0.78) {
      if (!g.bounced) {
        g.bounced = true;
        world.weldSparks.push({ x: g.x, z: g.z, life: 0.16 });
      }
      const bt = (t - 0.78) / 0.22;
      arcY = Math.max(0.14, Math.sin(bt * Math.PI) * 0.72 + 0.14);
    }
    g.y = arcY;
    g.rot = (g.rot || 0) + dt * 11;

    if (g.age >= maxAge) {
      const r = g.radius || 6.0;
      const d = g.damage || 210;
      triggerExplosion(world, g.targetX, g.targetZ, r, d, false, 'grenade');
      pushEvent(world, 'blood', {
        x: g.targetX,
        y: 0.75,
        z: g.targetZ,
        dx: 0,
        dz: 0,
        count: 14,
        scale: 1.05,
      });
      continue;
    }
    arr[write++] = g;
  }
  arr.length = write;
}

function getActiveRadioOfficer(world) {
  const soldiers = world.soldiers;
  let bestTac = null;
  let bestTacRank = -1;
  let bestSgt = null;
  let bestSgtRank = -1;
  let bestRadio = null;
  let bestRadioRank = -1;
  let bestRank3 = null;
  let bestRank3Val = 2;

  for (let i = 0; i < soldiers.length; i++) {
    const s = soldiers[i];
    if (!s.alive || s.downed || s.pinnedBy || s.isElevated) continue;
    const rank = s.rank ?? (s.role === 'SGT' ? 5 : s.role === 'TAC' ? 4 : 1);
    if (s.radioOfficer) {
      if (s.role === 'TAC' && rank > bestTacRank) { bestTacRank = rank; bestTac = s; }
      else if (s.role === 'SGT' && rank > bestSgtRank) { bestSgtRank = rank; bestSgt = s; }
      else if (rank > bestRadioRank) { bestRadioRank = rank; bestRadio = s; }
    } else if (rank >= 3 && rank > bestRank3Val) {
      bestRank3Val = rank;
      bestRank3 = s;
    }
  }
  return bestTac || bestSgt || bestRadio || bestRank3;
}

function findRadioAirstrikeTarget(world, caller) {
  const minD2 = 11.0 * 11.0;
  const maxD2 = 35.0 * 35.0;
  const clumpR = 4.8;
  const clumpR2 = clumpR * clumpR;
  const ffR2 = 8.5 * 8.5;
  const pending = world.pendingAirstrikes || [];

  const gx0 = clamp(Math.floor((caller.x - 35.0 - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
  const gx1 = clamp(Math.floor((caller.x + 35.0 - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
  const gz0 = clamp(Math.floor((caller.z - 35.0 - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
  const gz1 = clamp(Math.floor((caller.z + 35.0 - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);

  let bestScore = -1;
  let bestX = 0;
  let bestZ = 0;

  for (let gz = gz0; gz <= gz1; gz++) {
    const row = gz * SEP_RES;
    for (let gx = gx0; gx <= gx1; gx++) {
      const cell = sepBuckets[row + gx];
      if (cell.length === 0) continue;
      let cand = cell[0];
      if (cell.length < 2) {
        let boss = null;
        for (let k = 0; k < cell.length; k++) {
          if (cell[k].alive && (cell[k].type === 'amalgam' || cell[k].type === 'charger')) {
            boss = cell[k];
            break;
          }
        }
        if (!boss) continue;
        cand = boss;
      }
      if (!cand || !cand.alive) continue;
      const cd2 = dist2(caller.x, caller.z, cand.x, cand.z);
      if (cd2 < minD2 || cd2 > maxD2) continue;
      if (isInsideBuilding(world, cand.x, cand.z, 0.4)) continue;

      const cx0 = clamp(Math.floor((cand.x - clumpR - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
      const cx1 = clamp(Math.floor((cand.x + clumpR - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
      const cz0 = clamp(Math.floor((cand.z - clumpR - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
      const cz1 = clamp(Math.floor((cand.z + clumpR - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
      let cnt = 0;
      let hasBoss = false;
      let sumX = 0;
      let sumZ = 0;
      for (let qz = cz0; qz <= cz1; qz++) {
        const qrow = qz * SEP_RES;
        for (let qx = cx0; qx <= cx1; qx++) {
          const qcell = sepBuckets[qrow + qx];
          for (let k = 0; k < qcell.length; k++) {
            const zm = qcell[k];
            if (!zm.alive) continue;
            if (dist2(cand.x, cand.z, zm.x, zm.z) <= clumpR2) {
              cnt++;
              sumX += zm.x;
              sumZ += zm.z;
              if (zm.type === 'amalgam' || zm.type === 'charger') hasBoss = true;
            }
          }
        }
      }
      if (!(cnt >= 7 || (hasBoss && cnt >= 3))) continue;
      const tx = sumX / cnt;
      const tz = sumZ / cnt;
      const td2 = dist2(caller.x, caller.z, tx, tz);
      if (td2 < minD2 || td2 > maxD2) continue;
      if (isInsideBuilding(world, tx, tz, 0.4)) continue;

      // Skip if overlapping an already pending airstrike
      let dup = false;
      for (let p = 0; p < pending.length; p++) {
        if (dist2(tx, tz, pending[p].x, pending[p].z) < 10.0 * 10.0) { dup = true; break; }
      }
      if (dup) continue;

      // Strict friendly-fire check: zero living ground soldiers or active civilians within 8.5m
      let unsafe = false;
      for (let i = 0; i < world.soldiers.length; i++) {
        const ally = world.soldiers[i];
        if (!ally.alive || ally.isElevated) continue;
        if (dist2(tx, tz, ally.x, ally.z) < ffR2) { unsafe = true; break; }
      }
      if (unsafe) continue;
      for (let i = 0; i < world.civilians.length; i++) {
        const cv = world.civilians[i];
        if (!cv.alive || cv.saved) continue;
        if (dist2(tx, tz, cv.x, cv.z) < ffR2) { unsafe = true; break; }
      }
      if (unsafe) continue;

      const score = cnt + (hasBoss ? 5 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestX = tx;
        bestZ = tz;
      }
    }
  }
  return bestScore > 0 ? { x: bestX, z: bestZ, score: bestScore } : null;
}

function updateRadioAirstrikeScanner(world, dt, bb) {
  if (world.phase !== 'active' && world.phase !== 'extraction') return;
  const meta = getAiMeta(world);
  meta.radioScanTimer -= dt;
  if (meta.radioScanTimer > 0) return;
  meta.radioScanTimer = 1.0;

  if ((world.pendingAirstrikes?.length || 0) >= 2) return;
  const caller = getActiveRadioOfficer(world);
  if (!caller) return;
  if ((caller.commsCooldown || 0) > 0 || (caller.airstrikeCallTimer || 0) > 0) return;
  if (caller.downed || caller.pinnedBy || caller.draggingId || (caller.stunTimer || 0) > 0) return;
  if (countNearZombiesGrid(caller.x, caller.z, 3.2 * 3.2) > 0) return;

  const target = findRadioAirstrikeTarget(world, caller);
  if (!target) return;

  caller.airstrikeCallTimer = 1.6;
  caller.airstrikeTargetX = target.x;
  caller.airstrikeTargetZ = target.z;
  caller.order = null;
  caller.state = 'Pidiendo apoyo';
  caller.posture = 'crouch';
  caller.angle = Math.atan2(target.z - caller.z, target.x - caller.x);
  tryContextualBark(world, caller, 'commsCall', 'amber', 3.0, 4, bb, 1.0);
  pushRadio(world, `${caller.rankTitle ? caller.rankTitle + ' ' : ''}${caller.name} pide napalm por radio.`, 'amber');
}

function updatePendingAirstrikes(world, dt, bb) {
  const meta = getAiMeta(world);
  const strikes = world.pendingAirstrikes;
  if (strikes && strikes.length > 0) {
    let write = 0;
    for (let i = 0; i < strikes.length; i++) {
      const a = strikes[i];
      a.delay -= dt;
      if (a.delay <= 0) {
        const baseR = a.radius || 8.4;
        const baseD = a.damage || 250;
        tryRoleBark(world, 'airstrikeIncoming', 'amber', 4, 2.5, 'TAC', bb, 'airstrike');
        pushRadio(world, '¡Bombardeo de napalm impactando! ¡Despejen la zona!', 'amber');
        triggerExplosion(world, a.x, a.z, baseR, baseD, true, 'airstrike');
        meta.napalmStrikes.push(
          { x: a.x + 3.1, z: a.z - 1.9, radius: baseR * 0.78, damage: baseD * 0.72, delay: 0.22 },
          { x: a.x - 2.9, z: a.z + 2.0, radius: baseR * 0.78, damage: baseD * 0.72, delay: 0.44 }
        );
        continue;
      }
      strikes[write++] = a;
    }
    strikes.length = write;
  }

  // Follow-up staggered napalm impacts
  const follow = meta.napalmStrikes;
  if (follow.length > 0) {
    let write = 0;
    for (let i = 0; i < follow.length; i++) {
      const f = follow[i];
      f.delay -= dt;
      if (f.delay <= 0) {
        triggerExplosion(world, f.x, f.z, f.radius, f.damage, true, 'explosion');
        continue;
      }
      follow[write++] = f;
    }
    follow.length = write;
  }
}

function updateLampStates(world, dt, bb) {
  const lamps = world.lampStates;
  if (!lamps || lamps.length === 0) return;
  const meta = getAiMeta(world);
  const targetAngle = Math.PI * 0.48;
  const hitR = 1.75;
  const hitR2 = hitR * hitR;

  for (let i = 0; i < lamps.length; i++) {
    const lamp = lamps[i];
    if (!lamp) continue;
    lamp.shake = Math.max(0, (lamp.shake || 0) - dt * 1.8);
    if (lamp.fallen) {
      lamp.fallAngle = (lamp.fallAngle || 0) + (targetAngle - (lamp.fallAngle || 0)) * Math.min(1, dt * 4.8);
      continue;
    }

    const lid = lamp.id || `lamp-${i}`;
    const cd = (meta.lampHitCooldowns.get(lid) || 0) - dt;
    if (cd > 0) {
      meta.lampHitCooldowns.set(lid, cd);
      continue;
    }

    const gx0 = clamp(Math.floor((lamp.x - hitR - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
    const gx1 = clamp(Math.floor((lamp.x + hitR - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
    const gz0 = clamp(Math.floor((lamp.z - hitR - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
    const gz1 = clamp(Math.floor((lamp.z + hitR - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
    let count = 0;
    let hasHeavy = false;
    let pushX = 0;
    let pushZ = 0;

    for (let gz = gz0; gz <= gz1; gz++) {
      const row = gz * SEP_RES;
      for (let gx = gx0; gx <= gx1; gx++) {
        const cell = sepBuckets[row + gx];
        for (let k = 0; k < cell.length; k++) {
          const zm = cell[k];
          if (!zm.alive || zm.climbing || zm.vaulting) continue;
          if (dist2(zm.x, zm.z, lamp.x, lamp.z) <= hitR2) {
            count++;
            pushX += lamp.x - zm.x;
            pushZ += lamp.z - zm.z;
            if (zm.type === 'brute' || zm.type === 'charger' || zm.type === 'amalgam') {
              hasHeavy = true;
            }
          }
        }
      }
    }

    if (hasHeavy || count >= 2) {
      meta.lampHitCooldowns.set(lid, 0.65);
      const dmg = hasHeavy ? 28 : Math.min(40, count * 11);
      const plen = Math.hypot(pushX, pushZ) || 1;
      const dx = pushX / plen;
      const dz = pushZ / plen;
      const wasFallen = Boolean(lamp.fallen);

      if (typeof worldApi.damageLamp === 'function') {
        worldApi.damageLamp(world, lamp, dmg, dx, dz);
      } else {
        lamp.hp = Math.max(0, (lamp.hp ?? lamp.maxHp ?? 80) - dmg);
        lamp.shake = Math.min(1, (lamp.shake || 0) + 0.35);
        if (lamp.hp <= 0 && !lamp.fallen) {
          lamp.fallen = true;
          lamp.fallDir = Math.atan2(dz, dx);
          lamp.fallAngle = 0.06;
          spawnDebrisBurst(world, lamp.x, lamp.z, 10, 0.72, [0x444850, 0xffd26a, 0x9aa4b2, 0x222428]);
          pushEvent(world, 'lampFall', { id: lid, x: lamp.x, z: lamp.z, fallDir: lamp.fallDir });
        }
      }

      if (!wasFallen && lamp.fallen) {
        world.weldSparks.push({ x: lamp.x + dx * 0.4, z: lamp.z + dz * 0.4, life: 0.45 });
        world.weldSparks.push({ x: lamp.x - dx * 0.3, z: lamp.z - dz * 0.3, life: 0.38 });
      }
    }
  }
}

function updateMines(world, dt, bb) {
  const arr = world.mines;
  if (!arr || arr.length === 0) return;
  let write = 0;
  const trigR = 2.4;
  const trigR2 = trigR * trigR;
  for (let i = 0; i < arr.length; i++) {
    const m = arr[i];
    if (m.alive === false) continue;
    // Arming delay (handles both countdown armTimer: 0.45..0.8->0 and count-up age->0.8)
    if ((m.armTimer ?? 0) > 0) {
      m.armTimer = Math.max(0, m.armTimer - dt);
      if (m.armTimer <= 0) m.armed = true;
      arr[write++] = m;
      continue;
    }
    if (!m.armed) {
      if (m.armTimer === undefined) {
        m.age = (m.age || 0) + dt;
        if (m.age >= 0.8) m.armed = true;
      } else {
        m.armed = true;
      }
      if (!m.armed) {
        arr[write++] = m;
        continue;
      }
    }

    const gx0 = clamp(Math.floor((m.x - trigR - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
    const gx1 = clamp(Math.floor((m.x + trigR - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
    const gz0 = clamp(Math.floor((m.z - trigR - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
    const gz1 = clamp(Math.floor((m.z + trigR - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
    let count = 0;
    let hasHeavy = false;
    for (let gz = gz0; gz <= gz1 && !hasHeavy && count < 2; gz++) {
      const row = gz * SEP_RES;
      for (let gx = gx0; gx <= gx1 && !hasHeavy && count < 2; gx++) {
        const cell = sepBuckets[row + gx];
        for (let k = 0; k < cell.length; k++) {
          const zm = cell[k];
          if (!zm.alive) continue;
          if (dist2(zm.x, zm.z, m.x, m.z) <= trigR2) {
            count++;
            if (zm.type === 'brute' || zm.type === 'charger' || zm.type === 'amalgam') {
              hasHeavy = true;
              break;
            }
          }
        }
      }
    }

    if (count >= 2 || hasHeavy) {
      m.alive = false;
      const blastR = m.blastRadius || (m.radius && m.radius >= 3.0 ? m.radius : 5.2);
      triggerExplosion(world, m.x, m.z, blastR, m.damage || 240, false, 'explosion');
      addCrater(world, m.x, m.z, 2.2);
      tryRoleBark(world, 'mineBoom', 'amber', 3, 4.0, 'ING', bb, 'grenade');
      continue;
    }
    arr[write++] = m;
  }
  arr.length = write;
}

function updateDrones(world, dt, bb) {
  const arr = world.drones;
  if (!arr || arr.length === 0) return;
  const maxTether = 26.0;
  const fob = getFobDepot(world);
  const zombies = world.zombies;
  let write = 0;

  for (let i = 0; i < arr.length; i++) {
    const d = arr[i];
    if (d.hp !== undefined && d.hp <= 0) continue;

    if (d.homeX === undefined) d.homeX = d.x;
    if (d.homeZ === undefined) d.homeZ = d.z;
    const range = d.range || 25.0;
    const range2 = range * range;
    const maxAmmo = d.maxAmmo || 120;
    if (d.ammo === undefined) d.ammo = maxAmmo;
    d.fireCooldown = Math.max(0, (d.fireCooldown || 0) - dt);
    d.muzzleTimer = Math.max(0, (d.muzzleTimer || 0) - dt);
    d.rotorAngle = (d.rotorAngle || 0) + dt * 32;
    d.orbitAngle = (d.orbitAngle || 0) + dt * 0.9;
    d.y = 6.2 + Math.sin(world.time * 2.6 + i * 1.9) * 0.16;

    // Auto-reload when dry (3.5s) drifting toward home / FOB
    if (d.ammo <= 0) {
      if ((d.reloadTimer || 0) <= 0) {
        d.reloadTimer = 3.5;
        d.state = 'Recargando';
      }
      d.reloadTimer -= dt;
      const rx = d.homeX ?? fob.x;
      const rz = d.homeZ ?? fob.z;
      const rdx = rx - d.x;
      const rdz = rz - d.z;
      const rd = Math.hypot(rdx, rdz);
      if (rd > 1.2) {
        const step = Math.min(rd, 5.5 * dt);
        d.x += (rdx / rd) * step;
        d.z += (rdz / rd) * step;
        d.angle = Math.atan2(rdz, rdx);
      }
      if (d.reloadTimer <= 0) {
        d.ammo = maxAmmo;
        d.reloadTimer = 0;
        d.state = 'Patrulla';
      }
      arr[write++] = d;
      continue;
    }

    // Target selection: focusTarget -> tower climbers -> rat swarms -> pickTacticalTarget
    let target = null;
    if (bb?.focusTargetObj && bb.focusTargetObj.alive && dist2(d.x, d.z, bb.focusTargetObj.x, bb.focusTargetObj.z) <= range2) {
      target = bb.focusTargetObj;
    }
    if (!target) {
      let bestD2 = (maxTether + 6) * (maxTether + 6);
      for (let zi = 0; zi < zombies.length; zi++) {
        const zm = zombies[zi];
        if (!zm.alive) continue;
        if (zm.climbing) {
          const d2 = dist2(d.x, d.z, zm.x, zm.z);
          if (d2 <= range2 && d2 < bestD2) { bestD2 = d2; target = zm; }
        }
      }
    }
    if (!target) {
      let bestRatD2 = range2;
      for (let zi = 0; zi < zombies.length; zi++) {
        const zm = zombies[zi];
        if (!zm.alive || zm.type !== 'rat') continue;
        const d2 = dist2(d.x, d.z, zm.x, zm.z);
        if (d2 < bestRatD2) { bestRatD2 = d2; target = zm; }
      }
    }
    if (!target) {
      target = pickTacticalTarget(world, d.x, d.z, range, null, null, 'TAC', null, bb);
    }

    // Orbit around active threat or home patrol point (tethered within 26m)
    let orbitX = d.homeX + Math.cos(world.time * 0.75 + i * 2.1) * 5.8;
    let orbitZ = d.homeZ + Math.sin(world.time * 0.52 + i * 2.1) * 4.4;
    if (target) {
      d.targetId = target.id;
      d.state = 'Apoyo aéreo';
      const oa = world.time * 0.9 + i * 1.7;
      const desiredX = target.x + Math.cos(oa) * 6.0;
      const desiredZ = target.z + Math.sin(oa) * 6.0;
      const tx = desiredX - d.homeX;
      const tz = desiredZ - d.homeZ;
      const td = Math.hypot(tx, tz);
      if (td > maxTether) {
        orbitX = d.homeX + (tx / td) * maxTether;
        orbitZ = d.homeZ + (tz / td) * maxTether;
      } else {
        orbitX = desiredX;
        orbitZ = desiredZ;
      }
    } else {
      d.targetId = null;
      d.state = 'Patrulla';
    }

    const mdx = orbitX - d.x;
    const mdz = orbitZ - d.z;
    const md = Math.hypot(mdx, mdz);
    if (md > 0.35) {
      const step = Math.min(md, 6.8 * dt);
      d.x += (mdx / md) * step;
      d.z += (mdz / md) * step;
    }

    if (target) {
      const ang = Math.atan2(target.z - d.z, target.x - d.x);
      d.angle = ang;
      if (d.fireCooldown <= 0) {
        const fireRate = d.fireRate || 5.5;
        const dmg = d.damage || 26;
        d.fireCooldown = 1 / fireRate;
        d.ammo = Math.max(0, d.ammo - 1);
        d.muzzleTimer = 0.055;
        const mx = d.x + Math.cos(ang) * 0.55;
        const mz = d.z + Math.sin(ang) * 0.55;
        world.tracers.push({
          id: ++world.nextId,
          x1: mx,
          y1: d.y - 0.28,
          z1: mz,
          x2: target.x + randRange(-0.14, 0.14),
          y2: (target.y || 0) + (target.lowProfile ? 0.35 : 1.0),
          z2: target.z + randRange(-0.14, 0.14),
          ammo: 'DRONE',
          color: 0x3ef0ff,
          life: 0.16,
        });
        world.muzzleFlashes.push({ x: mx, y: d.y - 0.28, z: mz, life: 0.05, power: 1.45 });
        pushEvent(world, 'shot', { x: d.x, y: d.y, z: d.z, role: 'TAC' });
        commitIncomingDamage(bb, target, dmg);
        target.hp -= dmg;
        target.hitFlash = 0.14;
        if (target.hp <= 0) killZombieAndRelease(world, target, null);
      }
    } else if (md > 0.35) {
      d.angle = Math.atan2(mdz, mdx);
    }

    arr[write++] = d;
  }
  arr.length = write;
}

function updateMedbays(world, dt, bb) {
  const arr = world.medbays;
  if (!arr || arr.length === 0) return;
  const meta = getAiMeta(world);
  const soldiers = world.soldiers;
  let write = 0;

  for (let i = 0; i < arr.length; i++) {
    const m = arr[i];
    if (m.damageFlash) m.damageFlash = Math.max(0, m.damageFlash - dt);
    if (m.hp !== undefined && m.hp <= 0) {
      m.alive = false;
      spawnDebrisBurst(world, m.x, m.z, 12, 0.85, [0xdce6e8, 0x3de0a0, 0x454a52]);
      pushEvent(world, 'break', { x: m.x, z: m.z });
      pushRadio(world, '¡Puesto médico destruido por la horda!', 'red');
      continue;
    }
    m.healPulse = Math.max(0, (m.healPulse || 0) - dt * 1.8);

    const rad = m.radius || 5.2;
    const r2 = rad * rad;
    const hasChargesProp = m.charges !== undefined;
    const hasGrenChargesProp = m.grenadeCharges !== undefined;
    if (!hasChargesProp && !hasGrenChargesProp) m.charges = 4;

    for (let j = 0; j < soldiers.length; j++) {
      const s = soldiers[j];
      if (!s.alive || s.isElevated) continue;
      if (dist2(s.x, s.z, m.x, m.z) > r2) continue;

      if (s.downed) {
        // Slow bleed-out & auto-revive in ~3.2s
        s.bleedTimer = Math.min(28, (s.bleedTimer || 0) + dt * 2.5);
        const prog = (meta.medRevive.get(s.id) || 0) + dt;
        if (prog >= 3.2) {
          meta.medRevive.delete(s.id);
          s.downed = false;
          s.devourProgress = 0;
          s.lowHpRetreat = false;
          clearDragLinksFor(world, s, meta);
          s.hp = Math.round(s.maxHp * 0.65);
          s.stress = 0.28;
          s.suppression = 0;
          pushEvent(world, 'civ', { x: s.x, z: s.z });
          pushBubble(world, s, pick(BARKS.revived), 'cyan', 2.4, 2);
          tryRoleBark(world, 'medbayHeal', 'cyan', 2, 7.0, 'MED', bb, 'revived');
        } else {
          meta.medRevive.set(s.id, prog);
        }
      } else {
        meta.medRevive.delete(s.id);
        if (s.hp < s.maxHp) {
          s.hp = Math.min(s.maxHp, s.hp + 14 * dt);
          if (s.hp >= s.maxHp * 0.55) s.lowHpRetreat = false;
          s.suppression = Math.max(0, (s.suppression || 0) - dt * 0.35);
          s.stress = Math.max(0.04, (s.stress || 0) - dt * 0.16);
          m.healPulse = 1.0;
          if (Math.random() < dt * 0.18) {
            tryRoleBark(world, 'medbayHeal', 'cyan', 2, 9.0, null, bb, 'revived');
          }
        }
        // Refill +1 grenade if soldier below maxGrenades (consumes 1 charge)
        if ((s.maxGrenades || 0) > 0 && (s.grenades || 0) < s.maxGrenades) {
          const curCharges = hasGrenChargesProp ? m.grenadeCharges : m.charges;
          if ((curCharges || 0) > 0) {
            s.grenades = Math.min(s.maxGrenades, (s.grenades || 0) + 1);
            if (hasGrenChargesProp) m.grenadeCharges = curCharges - 1;
            else m.charges = curCharges - 1;
            pushEvent(world, 'reload', { x: s.x, z: s.z });
          }
        }
      }
    }

    arr[write++] = m;
  }
  arr.length = write;
}

function updateZoneRetreat(world, dt, bb) {
  const lines = world?.mapDef?.defenseLines;
  if (!lines || lines.length < 2) return;
  const curIdx = clamp(world.currentZone || 0, 0, lines.length - 1);
  if (curIdx >= lines.length - 1) return;

  const line = lines[curIdx];
  const nextLine = lines[curIdx + 1];
  const lineZ = line.z;

  let zombiesPast = 0;
  const zs = world.zombies;
  for (let i = 0; i < zs.length; i++) {
    const z = zs[i];
    if (z.alive && !z.fused && z.z > lineZ + 2.0) zombiesPast++;
  }

  let intactBars = 0;
  const bars = world.barricades;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    if (b.hp > 0 && Math.abs(b.z - lineZ) < 6.0) intactBars++;
  }

  if (zombiesPast >= 10 || (intactBars === 0 && zombiesPast >= 4)) {
    world.currentZone = curIdx + 1;
    const prevLabel = line.shortLabel || line.label || String.fromCharCode(65 + curIdx);
    const nextLabel = nextLine.label || nextLine.shortLabel || String.fromCharCode(65 + curIdx + 1);
    pushRadio(world, `¡${prevLabel} ROTA! ¡REPLIEGUE A ${nextLabel}!`, 'red');
    tryRoleBark(world, 'lineBreached', 'red', 4, 2.0, 'SGT', bb, 'retreat');
    tryRoleBark(world, 'retreatZone', 'amber', 3, 2.0, null, bb, 'retreat');

    const bounds = getMapBounds(world);
    const rzBase = Number.isFinite(line.retreatZ) ? Math.max(nextLine.z + 1.2, line.retreatZ) : (nextLine.z + 2.2);
    const soldiers = world.soldiers;
    for (let i = 0; i < soldiers.length; i++) {
      const s = soldiers[i];
      if (!s.alive || s.downed || s.pinnedBy || s.isElevated) continue;
      if (s.order && s.order.source === 'player') continue;
      if (s.order && s.order.type === 'reloadTurret') {
        const tur = findById(world.turrets, s.order.targetId);
        if (tur && tur.reloadingBy === s.id) tur.reloadingBy = null;
        s.carryingCrate = false;
      } else if (s.order && s.order.type === 'resupplyAlly') {
        if (s.carryingCrate) {
          spawnCrate(world, s.x, s.z);
          s.carryingCrate = false;
        }
        s.ammoResupplyTargetId = null;
      }
      const rx = clamp((s.homeX ?? s.x) * 0.72 + randRange(-2.5, 2.5), bounds.minX + 3.5, bounds.maxX - 3.5);
      const rz = clamp(rzBase + randRange(0.2, 3.0), nextLine.z + 1.2, (bounds.canalZ ?? bounds.maxZ - 4) - 2.0);
      s.assignedSector = rx < -8.0 ? 'west' : (rx > 8.0 ? 'east' : 'south');
      s.coverSlotId = null;
      s.order = { type: 'retreatZone', x: rx, z: rz, source: 'ai' };
      s.intent = 'retreat';
      s.intentGoalX = rx;
      s.intentGoalZ = rz;
      s.intentTone = 'retreat';
      s.state = 'Repliegue';
    }

    if (world.tank && world.tank.active) {
      world.tank.goalZ = Math.max(world.tank.goalZ || 0, nextLine.z + 3.5);
    }
    if (world.drones) {
      for (let i = 0; i < world.drones.length; i++) {
        const dr = world.drones[i];
        dr.homeZ = Math.max(dr.homeZ ?? dr.z, nextLine.z + 1.5);
      }
    }
  }
}

function updateVehicles(world, dt) {
  const vehicles = world.vehicles;
  if (!vehicles) return;
  const lerpK = Math.min(1, dt * 5.2);
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    const target = v.targetFlip || 0;
    const cur = v.flipAngle || 0;
    v.flipAngle = cur + (target - cur) * lerpK;

    if (!v.burning) continue;
    const rad = (v._colRad ?? (v._colRad = (v.w && v.d) ? Math.min(2.35, (v.w + v.d) * 0.25) : 1.65)) + 1.5;
    const r2 = rad * rad;
    // Ignorar zombis lejanos usando sepGrid dinámico
    const gx0 = clamp(Math.floor((v.x - rad - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
    const gx1 = clamp(Math.floor((v.x + rad - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
    const gz0 = clamp(Math.floor((v.z - rad - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
    const gz1 = clamp(Math.floor((v.z + rad - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
    for (let gz = gz0; gz <= gz1; gz++) {
      const row = gz * SEP_RES;
      for (let gx = gx0; gx <= gx1; gx++) {
        const cell = sepBuckets[row + gx];
        for (let k = 0; k < cell.length; k++) {
          const zm = cell[k];
          if (zm.alive && dist2(zm.x, zm.z, v.x, v.z) < r2) {
            zm.burnTimer = Math.max(zm.burnTimer || 0, 2.6);
          }
        }
      }
    }
    // Daño leve si un soldado insiste en pegarse a un coche ardiendo
    const sr2 = (rad - 0.35) * (rad - 0.35);
    for (let j = 0; j < world.soldiers.length; j++) {
      const s = world.soldiers[j];
      if (!s.alive || s.isElevated || s.downed) continue;
      if (dist2(s.x, s.z, v.x, v.z) < sr2) {
        s.hp = Math.max(1, s.hp - 5 * dt);
        s.hitFlash = 0.08;
      }
    }
  }
}

function updateWaveDirector(world, dt) {
  const wave = WAVES[world.waveIndex];
  world.phaseTimer -= dt;

  if (world.phase === 'prep') {
    if (world.phaseTimer <= 0) {
      startWaveActive(world);
    }
    return;
  }

  // Spawnear oleadas masivas en grupos intensos
  if (world.spawnQueue.length > 0 && world.zombies.length < MAX_ZOMBIES) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      const total = Math.max(1, world.waveTotal || world.spawnQueue.length);
      const batch = world.waveIndex >= 4 ? (Math.random() < 0.6 ? 6 : 4)
        : world.waveIndex >= 2 ? (Math.random() < 0.55 ? 4 : 3)
        : (Math.random() < 0.5 ? 3 : 2);
      const rate = clamp(((wave.duration * 0.56) / total) * batch, 0.28, 1.05);
      world.spawnTimer = rate;
      for (let i = 0; i < batch && world.spawnQueue.length > 0 && world.zombies.length < MAX_ZOMBIES; i++) {
        const type = world.spawnQueue.shift();
        const pt = pickZombieSpawn(world, type);
        spawnZombie(world, type, pt.x, pt.z);
      }
    }
  }

  // Bocas de metro abiertas generan corredores, rastreros y ratitas zombi periódicamente
  for (let i = 0; i < world.grates.length; i++) {
    const g = world.grates[i];
    if (!g.open) continue;
    g.spawnTimer -= dt;
    if (g.spawnTimer <= 0 && world.phase !== 'prep') {
      g.spawnTimer = world.phase === 'extraction' ? 4.8 : 7.2;
      const roll = Math.random();
      if (roll < 0.25 && ZOMBIE_TYPES.rat) {
        const burst = 2 + (Math.random() < 0.5 ? 1 : 0);
        for (let k = 0; k < burst && world.zombies.length < MAX_ZOMBIES; k++) {
          spawnZombie(world, 'rat', g.x + randRange(-1.1, 1.1), g.z + randRange(-1.1, 1.1));
        }
        tryRoleBark(world, 'ratsBurst', 'amber', 3, 7.5, null, null, 'grateOpen');
      } else {
        const t = roll < 0.62 ? 'runner' : (roll < 0.85 ? 'crawler' : 'walker');
        spawnZombie(world, t, g.x + randRange(-1, 1), g.z + randRange(-1, 1));
      }
    }
  }

  // Refugiados continuos en Mapa 2 (corredor) si hay menos de 8 civiles activos
  if (world.mapId === 'corredor' && world.phase !== 'prep') {
    const meta = getAiMeta(world);
    meta.refugeeTimer -= dt;
    if (meta.refugeeTimer <= 0) {
      meta.refugeeTimer = randRange(10.5, 16.0);
      let activeCivs = 0;
      for (let i = 0; i < world.civilians.length; i++) {
        const cv = world.civilians[i];
        if (cv.alive && !cv.saved) activeCivs++;
      }
      if (activeCivs < 8) {
        const count = Math.min(8 - activeCivs, Math.random() < 0.5 ? 2 : 1);
        const spots = world.mapDef?.civSpots || world.civSpots || [];
        const b = getMapBounds(world);
        for (let k = 0; k < count; k++) {
          let sx, sz;
          if (spots.length > 0 && Math.random() < 0.65) {
            const sp = pick(spots);
            sx = sp.x + randRange(-1.2, 1.2);
            sz = sp.z + randRange(-1.2, 1.2);
          } else if (Math.random() < 0.5) {
            sx = randRange(b.minX + 5.0, b.maxX - 5.0);
            sz = randRange(b.minZ + 6.0, b.minZ + 24.0);
          } else {
            const side = Math.random() < 0.5 ? -1 : 1;
            sx = side * (Math.max(8, Math.abs(b.maxX) - 4.0));
            sz = randRange(b.minZ + 14.0, getCurrentDefenseZ(world) - 4.0);
          }
          spawnCivilian(world, sx, sz);
          const created = world.civilians[world.civilians.length - 1];
          if (created) created.fleeing = true;
        }
        pushRadio(world, '¡Nuevos refugiados huyendo por el corredor!', 'cyan');
      }
    }
  }

  // Avance de nivel o victoria de extracción
  if (world.phase === 'active') {
    const aliveLeft = world.zombies.length + world.spawnQueue.length;
    if (world.phaseTimer <= 0 || (world.spawnQueue.length === 0 && aliveLeft <= 4)) {
      if (world.waveIndex < WAVES.length - 1) {
        world.supplies += wave.reward;
        // Estabilizar heridos al superar nivel para transición limpia
        for (let i = 0; i < world.soldiers.length; i++) {
          const s = world.soldiers[i];
          if (!s.alive) continue;
          s.draggingId = null;
          s.draggedBy = null;
          s.devourProgress = 0;
          s.airstrikeCallTimer = 0;
          s.airstrikeTargetX = null;
          s.airstrikeTargetZ = null;
          s.lowHpRetreat = false;
          if (s.pinnedBy) {
            const pinner = findById(world.zombies, s.pinnedBy);
            if (pinner && pinner.pinningSoldierId === s.id) pinner.pinningSoldierId = null;
            s.pinnedBy = null;
          }
          if (s.downed) {
            s.downed = false;
            s.hp = Math.round(s.maxHp * 0.65);
            s.stress = 0.25;
          }
        }
        const clearedIdx = world.waveIndex;
        const clearedNum = wave.num;
        applyLevelReinforcements(world, clearedIdx);
        world.waveIndex++;
        const nextWave = WAVES[world.waveIndex];
        world.level = nextWave.num;
        world.phase = 'prep';
        world.phaseTimer = nextWave.prep;
        world.waveBanner = `NIVEL ${nextWave.num}: ${nextWave.name}`;
        pushRadio(world, `Nivel ${clearedNum} superado (+${wave.reward} suministro). Checkpoint NIVEL ${nextWave.num} guardado.`, 'cyan');
        saveLevelCheckpoint(world);
        pushEvent(world, 'levelup', { level: nextWave.num, name: nextWave.name });
      }
    }
  } else if (world.phase === 'extraction') {
    if (world.phaseTimer <= 0) {
      world.ended = true;
      world.victory = true;
      pushRadio(world, '¡ÁGUILA-1 EN EL AIRE! Sector 04 evacuado con éxito.', 'cyan');
      recordAARFrame(world);
      pushEvent(world, 'end', { victory: true });
    }
  }
}

function pickZombieSpawn(world, type) {
  if (type === 'runner' || type === 'crawler' || type === 'rat') {
    let openCount = 0;
    for (let i = 0; i < world.grates.length; i++) {
      if (world.grates[i].open) openCount++;
    }
    if (openCount > 0 && Math.random() < (type === 'rat' ? 0.58 : 0.42)) {
      let pickIdx = Math.floor(Math.random() * openCount);
      for (let i = 0; i < world.grates.length; i++) {
        const g = world.grates[i];
        if (!g.open) continue;
        if (pickIdx-- === 0) {
          return { x: g.x + randRange(-1.2, 1.2), z: g.z + randRange(-1.2, 1.2) };
        }
      }
    }
  }
  const zones = world?.mapDef?.spawnZones;
  if (zones && zones.length > 0) {
    let totalW = 0;
    for (let i = 0; i < zones.length; i++) totalW += (zones[i].weight ?? 1);
    let r = Math.random() * totalW;
    let z = zones[0];
    for (let i = 0; i < zones.length; i++) {
      r -= (zones[i].weight ?? 1);
      if (r <= 0) { z = zones[i]; break; }
    }
    if (z.minX !== undefined && z.maxX !== undefined && z.minZ !== undefined && z.maxZ !== undefined) {
      return { x: randRange(z.minX, z.maxX), z: randRange(z.minZ, z.maxZ) };
    }
    const hw = (z.w ?? (z.r ? z.r * 2 : 6)) * 0.5;
    const hd = (z.d ?? (z.r ? z.r * 2 : 4)) * 0.5;
    return { x: (z.x || 0) + randRange(-hw, hw), z: (z.z || -32) + randRange(-hd, hd) };
  }
  const r = Math.random();
  if (r < 0.56) {
    return { x: randRange(-9.5, 9.5), z: randRange(-36.5, -31.8) };
  }
  if (r < 0.78) {
    return { x: randRange(-36.5, -32.2), z: randRange(-6.2, 6.2) };
  }
  return { x: randRange(32.2, 36.5), z: randRange(-6.2, 6.2) };
}

function findBarricadeBlockingLane(world, x, z, dirZ, laneHalfW = 2.25, ahead = 3.2) {
  const bars = world.barricades;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    if (b.hp <= 0 || b.built < 0.45) continue;
    const pt = closestBarricadePoint2(b, x, z + dirZ * 1.4);
    const dz = (b.z - z) * dirZ;
    if (dz > 0.2 && dz < ahead && Math.abs(pt.x - x) < laneHalfW) {
      return b;
    }
  }
  return null;
}

function updateSupplyTruck(world, dt, bb) {
  const tr = world.truck;
  if (!tr.active) return;
  const meta = getAiMeta(world);
  const stopPos = getTruckStop(world);
  const exitPos = getTruckExit(world);
  const fob = getFobDepot(world);
  tr.muzzleTimer = Math.max(0, (tr.muzzleTimer || 0) - dt);
  tr.fireCooldown = Math.max(0, (tr.fireCooldown || 0) - dt);

  if (tr.phase === 'in') {
    const dz = stopPos.z - tr.z;
    if (Math.abs(dz) < 0.6) {
      tr.phase = 'unload';
      tr.timer = 2.6;
      meta.truckBlockedWarned = false;
    } else {
      const dirZ = Math.sign(dz);
      const blocker = findBarricadeBlockingLane(world, tr.x, tr.z, dirZ, 2.2, 3.1);
      if (blocker) {
        if (!meta.truckBlockedWarned) {
          meta.truckBlockedWarned = true;
          pushRadio(world, 'Convoy detenido: barricada bloqueando el carril.', 'amber');
        }
        // Si ya está cerca del FOB, descargar allí en vez de atravesar el muro o bloquearse para siempre
        if (Math.abs(dz) < 14.0) {
          tr.phase = 'unload';
          tr.timer = 2.6;
        }
      } else {
        tr.z += dirZ * tr.speed * dt;
      }
    }
  } else if (tr.phase === 'unload') {
    tr.timer -= dt;
    if (tr.timer <= 0) {
      for (let i = 0; i < tr.crates; i++) {
        spawnCrate(world, fob.x - 1.5 + i * 1.1, fob.z - 0.5);
      }
      world.supplies += 55;
      for (let i = 0; i < world.soldiers.length; i++) {
        const s = world.soldiers[i];
        if (s.alive && !s.downed && dist2(s.x, s.z, tr.x, tr.z) < 18 * 18) {
          s.ammo = Math.min(s.maxAmmo, s.ammo + Math.round(s.maxAmmo * 0.5));
        }
      }
      pushRadio(world, 'Convoy descargado: 3 cajas de munición y +55 suministro.', 'cyan');
      pushEvent(world, 'reload', { x: tr.x, z: tr.z });
      tr.phase = 'out';
      meta.truckBlockedWarned = false;
    }
  } else if (tr.phase === 'out') {
    const blocker = findBarricadeBlockingLane(world, tr.x, tr.z, 1, 2.2, 3.1);
    if (!blocker) {
      tr.z += tr.speed * dt;
    }
    if (tr.z >= exitPos.z) {
      tr.active = false;
      tr.phase = 'idle';
    }
  }

  // Ametralladora de techo del convoy mientras está activo
  if (tr.active && tr.hasGun && (tr.ammo ?? 0) > 0 && tr.fireCooldown <= 0) {
    const target = pickTacticalTarget(world, tr.x, tr.z, 21.0, null, null, 'TURRET', null, bb);
    if (target) {
      const ang = Math.atan2(target.z - tr.z, target.x - tr.x);
      tr.gunAngle = ang;
      tr.fireCooldown = 0.14;
      tr.ammo--;
      tr.muzzleTimer = 0.06;
      const mx = tr.x + Math.cos(ang) * 1.1;
      const mz = tr.z + Math.sin(ang) * 1.1;
      world.tracers.push({
        id: ++world.nextId,
        x1: mx,
        y1: 2.55,
        z1: mz,
        x2: target.x + randRange(-0.25, 0.25),
        y2: (target.y || 0) + (target.lowProfile ? 0.35 : 1.0),
        z2: target.z + randRange(-0.25, 0.25),
        ammo: 'TURRET',
        color: 0xffc65a,
        life: 0.20,
      });
      world.muzzleFlashes.push({ x: mx, y: 2.55, z: mz, life: 0.055, power: 2.1 });
      addNoise(world, tr.x, tr.z, 0.18);
      pushEvent(world, 'turret', { id: 'truck-mg', x: tr.x, z: tr.z });
      commitIncomingDamage(bb, target, 24);
      target.hp -= 24;
      target.hitFlash = 0.12;
      if (target.hp <= 0) killZombieAndRelease(world, target, null);
    }
  }
}

function wrapAngleDiff(target, cur) {
  let diff = target - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function steerTankTowards(world, tk, tx, tz, dt, stopRadius = 1.6) {
  const dx = tx - tk.x;
  const dz = tz - tk.z;
  const d = Math.hypot(dx, dz);
  if (!Number.isFinite(d) || d <= stopRadius) return false;
  const bounds = getMapBounds(world);
  const canalZ = Number.isFinite(bounds.canalZ) ? bounds.canalZ : 27.0;
  let desiredAng = Math.atan2(dz, dx);

  // Evitar edificios, muros de hormigón/barricadas y coches en llamas con muestreo frontal/lateral
  const spd = tk.speed || 3.8;
  const probeDist = 3.4;
  const candAngles = [0, 0.55, -0.55, 1.1, -1.1, 1.65, -1.65];
  let foundClear = false;
  const bars = world.barricades || [];
  for (let i = 0; i < candAngles.length; i++) {
    const a = desiredAng + candAngles[i];
    const px = tk.x + Math.cos(a) * probeDist;
    const pz = tk.z + Math.sin(a) * probeDist;
    if (px < bounds.minX + 4 || px > bounds.maxX - 4 || pz < bounds.minZ + 5 || pz > canalZ - 0.5) continue;
    if (isInsideBuilding(world, px, pz, 2.0)) continue;
    let blocked = false;
    for (let vIdx = 0; vIdx < world.vehicles.length; vIdx++) {
      const v = world.vehicles[vIdx];
      if (!v.burning) continue;
      if (dist2(px, pz, v.x, v.z) < 4.2 * 4.2) { blocked = true; break; }
    }
    if (!blocked) {
      for (let bi = 0; bi < bars.length; bi++) {
        const b = bars[bi];
        if (b.hp <= 0 || b.built < 0.4) continue;
        const hitR = isHeavyBarricade(b) ? 2.4 : 1.9;
        if (closestBarricadePoint2(b, px, pz).d2 < hitR * hitR) { blocked = true; break; }
      }
    }
    if (!blocked) { desiredAng = a; foundClear = true; break; }
  }

  const diff = wrapAngleDiff(desiredAng, tk.angle || -Math.PI / 2);
  tk.angle = (tk.angle || -Math.PI / 2) + clamp(diff, -dt * 1.9, dt * 1.9);
  if (!foundClear) {
    // Detener limpiamente si no hay hueco sin atravesar muros
    return false;
  }
  const step = Math.min(d, spd * dt * (Math.abs(diff) < 0.8 ? 1.0 : 0.45));
  const nextX = tk.x + Math.cos(tk.angle) * step;
  const nextZ = tk.z + Math.sin(tk.angle) * step;
  let barBlocked = false;
  for (let bi = 0; bi < bars.length; bi++) {
    const b = bars[bi];
    if (b.hp <= 0 || b.built < 0.4) continue;
    const hitR = isHeavyBarricade(b) ? 2.1 : 1.5;
    const nextD2 = closestBarricadePoint2(b, nextX, nextZ).d2;
    const curD2 = closestBarricadePoint2(b, tk.x, tk.z).d2;
    if (nextD2 < hitR * hitR && nextD2 < curD2) {
      barBlocked = true;
      break;
    }
  }
  if (!barBlocked) {
    tk.x = clamp(nextX, bounds.minX + 3.5, bounds.maxX - 3.5);
    tk.z = clamp(nextZ, bounds.minZ + 4.5, bounds.maxZ - 2.0);
  }
  if (tk.z < canalZ - 0.8) resolveObstaclePush(world, tk, 1.8);
  return !barBlocked;
}

function findTankCannonTarget(world, tk, bb) {
  const minR2 = 4.5 * 4.5;
  const maxR2 = 32.0 * 32.0;

  // 1) Priorizar foco de escuadra si está dentro de rango seguro
  if (bb && bb.focusTargetObj && bb.focusTargetObj.alive && !bb.focusTargetObj.fused) {
    const fz = bb.focusTargetObj;
    const d2 = dist2(tk.x, tk.z, fz.x, fz.z);
    if (d2 >= minR2 && d2 <= maxR2 && hasLineOfSight(world, tk.x, tk.z, fz.x, fz.z)) {
      return fz;
    }
  }

  // 2) Evaluar amalgamas / embestidores / brutos / agrupaciones densas (>= 3 zombis)
  let best = null;
  let bestScore = -1;
  const zombies = world.zombies;
  for (let i = 0; i < zombies.length; i++) {
    const zm = zombies[i];
    if (!zm.alive || zm.fused) continue;
    const d2 = dist2(tk.x, tk.z, zm.x, zm.z);
    if (d2 < minR2 || d2 > maxR2) continue;
    let score = 0;
    if (zm.type === 'amalgam') score = 120;
    else if (zm.type === 'charger') score = 85;
    else if (zm.type === 'brute') score = 70;
    else {
      const clump = countNearZombiesGrid(zm.x, zm.z, 4.5 * 4.5);
      if (clump < 3) continue;
      score = clump * 12;
    }
    score -= Math.sqrt(d2) * 0.8;
    if (score > bestScore && hasLineOfSight(world, tk.x, tk.z, zm.x, zm.z)) {
      bestScore = score;
      best = zm;
    }
  }
  return best;
}

function updateTank(world, dt, bb) {
  const tk = world.tank;
  if (!tk || !tk.active) return;

  tk.fireCooldown = Math.max(0, (tk.fireCooldown || 0) - dt);
  tk.mgCooldown = Math.max(0, (tk.mgCooldown || 0) - dt);
  tk.recoil = Math.max(0, (tk.recoil || 0) - dt * 3.5);
  tk.muzzleTimer = Math.max(0, (tk.muzzleTimer || 0) - dt);
  tk.mgMuzzleTimer = Math.max(0, (tk.mgMuzzleTimer || 0) - dt);
  tk.damageFlash = Math.max(0, (tk.damageFlash || 0) - dt);

  const defZ = getCurrentDefenseZ(world);
  if (tk.arriving) {
    tk.state = 'Desplegando';
    const deployZ = defZ - 2.0;
    const d = Math.hypot(0 - tk.x, deployZ - tk.z);
    if (d < 0.9) {
      tk.arriving = false;
      tk.state = 'Operativo';
      pushEvent(world, 'tankDeploy', { x: tk.x, z: tk.z });
      pushRadio(world, '¡CENTAURO-1 en posición central! Fuego HE autorizado.', 'cyan');
      tryRoleBark(world, 'tankArrived', 'cyan', 3, 2.0, 'SGT', bb);
    } else {
      const step = Math.min(d, (tk.speed || 5.2) * dt);
      const dx = (0 - tk.x) / d;
      const dz = (deployZ - tk.z) / d;
      tk.x += dx * step;
      tk.z += dz * step;
      tk.angle = Math.atan2(dz, dx);
      tk.turretAngle = -Math.PI / 2;
    }
  } else {
    // Punto de escolta dinámico detrás o sobre la línea de defensa activa
    const focus = bb && bb.focusTargetObj && bb.focusTargetObj.alive ? bb.focusTargetObj : null;
    const tx = focus ? focus.x : (bb ? bb.threatX : 0);
    const tz = focus ? focus.z : (bb ? bb.threatZ : defZ - 24);
    const hasLines = Boolean(world?.mapDef?.defenseLines?.length > 0);
    const minTankZ = hasLines ? (defZ + 1.5) : 2.5;
    const maxTankZ = hasLines ? (defZ + 10.5) : 14.5;
    tk.goalX = clamp(tx * 0.55, -11.0, 11.0);
    tk.goalZ = clamp(tz < minTankZ ? (minTankZ + 2.0) : Math.min(maxTankZ, tz + 4.5), minTankZ, maxTankZ);
    const moving = steerTankTowards(world, tk, tk.goalX, tk.goalZ, dt, 1.8);
    // Evitar aparcar o pisar torretas centinela desplegadas
    for (let ti = 0; ti < world.turrets.length; ti++) {
      const tur = world.turrets[ti];
      const dx = tk.x - tur.x;
      const dz = tk.z - tur.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 3.4 * 3.4 && d2 > 0.001) {
        const d = Math.sqrt(d2);
        tk.x += (dx / d) * (3.4 - d) * 0.4;
        tk.z += (dz / d) * (3.4 - d) * 0.4;
      }
    }
    tk.state = tk.hp < (tk.maxHp || 600) * 0.35
      ? 'Daño crítico'
      : (moving ? 'Maniobrando' : 'Posición de fuego');

    // Aplastar zombis que queden justo bajo el blindado
    const crush = countNearZombiesGrid(tk.x, tk.z, 2.7 * 2.7);
    if (crush > 0) {
      const zs = world.zombies;
      for (let i = 0; i < zs.length; i++) {
        const zm = zs[i];
        if (!zm.alive || zm.climbing) continue;
        const dx = zm.x - tk.x;
        const dz = zm.z - tk.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < 2.6 * 2.6 && d2 > 0.001) {
          const d = Math.sqrt(d2);
          zm.x += (dx / d) * (2.65 - d) * 0.6;
          zm.z += (dz / d) * (2.65 - d) * 0.6;
          if (moving) {
            zm.hp -= 18 * dt;
            if (zm.hp <= 0) killZombieAndRelease(world, zm, null);
          }
        }
      }
    }
  }

  // Cañón principal HE (2.35s cooldown, radio 4.8m, daño 170)
  const cannonTarget = (tk.ammo ?? 0) > 0 ? findTankCannonTarget(world, tk, bb) : null;
  if (cannonTarget) {
    tk.targetId = cannonTarget.id;
    const desired = Math.atan2(cannonTarget.z - tk.z, cannonTarget.x - tk.x);
    const diff = wrapAngleDiff(desired, tk.turretAngle ?? -Math.PI / 2);
    tk.turretAngle = (tk.turretAngle ?? -Math.PI / 2) + clamp(diff, -dt * 2.4, dt * 2.4);
    if (tk.fireCooldown <= 0 && Math.abs(diff) < 0.36) {
      tk.ammo--;
      tk.fireCooldown = 2.35;
      tk.recoil = 1.0;
      tk.muzzleTimer = 0.16;
      const bx = tk.x + Math.cos(tk.turretAngle) * 3.0;
      const bz = tk.z + Math.sin(tk.turretAngle) * 3.0;
      world.tankShells = world.tankShells || [];
      world.tankShells.push({
        id: `tsh-${world.nextId++}`,
        x1: bx,
        y1: 1.55,
        z1: bz,
        x2: cannonTarget.x,
        y2: 0.7,
        z2: cannonTarget.z,
        x: bx,
        y: 1.55,
        z: bz,
        age: 0,
        maxAge: 0.22,
        life: 0.22,
        maxLife: 0.22,
      });
      world.muzzleFlashes.push({ x: bx, y: 1.55, z: bz, life: 0.14, power: 4.0 });
      triggerExplosion(world, cannonTarget.x, cannonTarget.z, 4.8, 170, false, 'tankShot');
      tryRoleBark(world, 'tankFire', 'cyan', 2, 7.5, null, bb);
    }
  } else {
    tk.targetId = null;
    if (!tk.arriving) {
      const scanTarget = Math.atan2((bb ? bb.threatZ : -14) - tk.z, (bb ? bb.threatX : 0) - tk.x);
      const diff = wrapAngleDiff(scanTarget, tk.turretAngle ?? -Math.PI / 2);
      tk.turretAngle = (tk.turretAngle ?? -Math.PI / 2) + clamp(diff, -dt * 1.4, dt * 1.4);
    }
  }

  // Ametralladora coaxial (< 18m, 0.14s cooldown)
  if ((tk.mgAmmo ?? 0) > 0 && tk.mgCooldown <= 0) {
    const mgTarget = pickTacticalTarget(world, tk.x, tk.z, 18.0, null, null, 'TURRET', null, bb);
    if (mgTarget) {
      const ang = Math.atan2(mgTarget.z - tk.z, mgTarget.x - tk.x);
      tk.mgAmmo--;
      tk.mgCooldown = 0.14;
      tk.mgMuzzleTimer = 0.06;
      const mx = tk.x + Math.cos(ang) * 1.85;
      const mz = tk.z + Math.sin(ang) * 1.85;
      world.tracers.push({
        id: ++world.nextId,
        x1: mx,
        y1: 1.42,
        z1: mz,
        x2: mgTarget.x + randRange(-0.22, 0.22),
        y2: (mgTarget.y || 0) + (mgTarget.lowProfile ? 0.35 : 1.0),
        z2: mgTarget.z + randRange(-0.22, 0.22),
        ammo: 'TURRET',
        color: 0xffd268,
        life: 0.20,
      });
      world.muzzleFlashes.push({ x: mx, y: 1.42, z: mz, life: 0.05, power: 2.0 });
      addNoise(world, tk.x, tk.z, 0.18);
      pushEvent(world, 'turret', { id: 'tank-mg', x: tk.x, z: tk.z });
      commitIncomingDamage(bb, mgTarget, 22);
      mgTarget.hp -= 22;
      mgTarget.hitFlash = 0.12;
      if (Math.random() < 0.3) {
        pushEvent(world, 'blood', { x: mgTarget.x, y: (mgTarget.y || 0) + 0.9, z: mgTarget.z, dx: Math.cos(ang), dz: Math.sin(ang), count: 4, scale: 0.7 });
      }
      if (mgTarget.hp <= 0) killZombieAndRelease(world, mgTarget, null);
    }
  }
}

function updateHelicopter(world, dt) {
  const h = world.heli;
  if (!h.active) return;
  h.rotorAngle += dt * 26;
  h.searchAngle += dt * 0.9;
  h.z += (h.targetZ - h.z) * dt * 0.35;
  h.y += (h.targetY - h.y) * dt * 0.45;
  h.downwash = clamp(1 - Math.abs(h.z - h.targetZ) / 28, 0.25, 1.0);
  if (Math.random() < 0.08) {
    addNoise(world, h.x, h.z, 0.35);
  }
}

const CIV_PROBE_ANGLES = [0, 0.45, -0.45, 0.9, -0.9, 1.38, -1.38, 1.9, -1.9];

function steerCivDirection(world, c, desiredAng) {
  const bounds = getMapBounds(world);
  const canalZ = Number.isFinite(bounds.canalZ) ? bounds.canalZ : 27.0;
  const bridgeHalfW = Number.isFinite(bounds.bridgeHalfW) ? bounds.bridgeHalfW : 10.2;
  const bars = world.barricades || [];
  const vehs = world.vehicles || [];
  for (let i = 0; i < CIV_PROBE_ANGLES.length; i++) {
    const a = desiredAng + CIV_PROBE_ANGLES[i];
    const px = c.x + Math.cos(a) * 1.55;
    const pz = c.z + Math.sin(a) * 1.55;
    if (px < bounds.minX + 1.0 || px > bounds.maxX - 1.0 || pz < bounds.minZ + 1.0 || pz > bounds.maxZ - 0.5) continue;
    if (pz > canalZ - 0.4 && Math.abs(px) > bridgeHalfW - 0.6) continue;
    if (isInsideBuilding(world, px, pz, 0.55)) continue;
    let blocked = false;
    for (let vi = 0; vi < vehs.length; vi++) {
      const v = vehs[vi];
      const vr = (v._colRad ?? 1.65) + (v.burning ? 1.8 : 0.45);
      if (dist2(px, pz, v.x, v.z) < vr * vr) { blocked = true; break; }
    }
    if (!blocked) {
      for (let bi = 0; bi < bars.length; bi++) {
        const b = bars[bi];
        if (!isHeavyBarricade(b) || b.hp <= 0 || b.built < 0.4) continue;
        if (closestBarricadePoint2(b, px, pz).d2 < 0.85 * 0.85) { blocked = true; break; }
      }
    }
    if (!blocked) return a;
  }
  return desiredAng;
}

function updateCivilians(world, dt, bb = null) {
  const meta = getAiMeta(world);
  const bridge = getBridgeZone(world);
  const bridgeMidX = ((bridge.minX ?? -9.5) + (bridge.maxX ?? 9.5)) * 0.5;
  const bridgeMinZ = bridge.minZ ?? 31.0;
  const bars = world.barricades || [];
  const fleeR = 14.0;
  const fleeR2 = fleeR * fleeR;

  for (let i = 0; i < world.civilians.length; i++) {
    const c = world.civilians[i];
    if (!c.alive || c.saved) continue;
    const startX = c.x;
    const startZ = c.z;
    if (c.turnFlash) c.turnFlash = Math.max(0, c.turnFlash - dt);

    // Progreso de salto sobre sacos de arena
    let vault = meta.civVaults.get(c.id);
    if (vault) {
      vault.t += dt;
      const vt = clamp(vault.t / vault.dur, 0, 1);
      c.y = Math.sin(vt * Math.PI) * 1.12;
      c.vaulting = true;
      if (vt >= 1) {
        meta.civVaults.delete(c.id);
        c.vaulting = false;
        c.y = 0;
      }
    } else {
      c.vaulting = false;
      c.y = Math.max(0, (c.y || 0) - dt * 5.0);
    }

    // Buscar zombis cercanos dentro de 14m (rejilla dinámica O(1))
    let repX = 0;
    let repZ = 0;
    let nearZ = 0;
    let minZD2 = fleeR2;
    const gx0 = clamp(Math.floor((c.x - fleeR - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
    const gx1 = clamp(Math.floor((c.x + fleeR - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
    const gz0 = clamp(Math.floor((c.z - fleeR - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
    const gz1 = clamp(Math.floor((c.z + fleeR - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
    for (let gz = gz0; gz <= gz1; gz++) {
      const row = gz * SEP_RES;
      for (let gx = gx0; gx <= gx1; gx++) {
        const cell = sepBuckets[row + gx];
        for (let k = 0; k < cell.length; k++) {
          const zm = cell[k];
          if (!zm.alive) continue;
          const dx = c.x - zm.x;
          const dz = c.z - zm.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < fleeR2 && d2 > 0.0001) {
            nearZ++;
            if (d2 < minZD2) minZD2 = d2;
            const d = Math.sqrt(d2);
            const w = 1 / Math.max(1.2, d);
            repX += (dx / d) * w;
            repZ += (dz / d) * w;
          }
        }
      }
    }

    // Detectar escolta cercana si aún no está escoltado
    if (!c.escorted) {
      let rescuer = null;
      for (let j = 0; j < world.soldiers.length; j++) {
        const s = world.soldiers[j];
        if (s.alive && !s.downed && !s.pinnedBy && !s.isElevated && dist2(s.x, s.z, c.x, c.z) < 6.0 * 6.0) {
          rescuer = s;
          break;
        }
      }
      if (rescuer) {
        c.escorted = true;
        pushBubble(world, rescuer, '¡Civiles conmigo, al puente!', 'cyan', 2.4, 2);
      }
    }

    const tx = c.z > bridgeMinZ - 10 ? bridgeMidX : clamp(c.x, (bridge.minX ?? -9.5) + 1.5, (bridge.maxX ?? 9.5) - 1.5);
    const tz = bridgeMinZ + 4.5;
    const toBridgeX = tx - c.x;
    const toBridgeZ = tz - c.z;
    const bd = Math.hypot(toBridgeX, toBridgeZ) || 1;
    let mx = toBridgeX / bd;
    let mz = toBridgeZ / bd;
    let speed = 2.1;

    if (!c.escorted) {
      if (nearZ > 0) {
        const wasFleeing = c.fleeing;
        c.fleeing = true;
        speed = 4.1;
        const rl = Math.hypot(repX, repZ) || 1;
        const bx = (repX / rl) * 0.68 + (toBridgeX / bd) * 0.56;
        const bz = (repZ / rl) * 0.68 + (toBridgeZ / bd) * 0.56;
        const bl = Math.hypot(bx, bz) || 1;
        mx = bx / bl;
        mz = bz / bl;
        if (!wasFleeing) {
          tryRoleBark(world, 'civFlee', 'amber', 2, 7.0, null, bb, 'rescueCiv');
        }
      } else {
        c.fleeing = false;
        speed = 2.2;
      }
    } else {
      if (minZD2 < 10.0 * 10.0 && nearZ > 0) {
        c.fleeing = true;
        speed = 4.2;
        const rl = Math.hypot(repX, repZ) || 1;
        const bx = (toBridgeX / bd) * 0.78 + (repX / rl) * 0.36;
        const bz = (toBridgeZ / bd) * 0.78 + (repZ / rl) * 0.36;
        const bl = Math.hypot(bx, bz) || 1;
        mx = bx / bl;
        mz = bz / bl;
      } else {
        c.fleeing = false;
        speed = 3.9;
      }
    }

    const steerAng = steerCivDirection(world, c, Math.atan2(mz, mx));
    mx = Math.cos(steerAng);
    mz = Math.sin(steerAng);

    // Saltar sacos de arena bajos si están justo delante
    if (!c.vaulting) {
      for (let bi = 0; bi < bars.length; bi++) {
        const b = bars[bi];
        if (isHeavyBarricade(b) || b.hp <= 0 || b.built < 0.4) continue;
        const pt = closestBarricadePoint2(b, c.x + mx * 0.75, c.z + mz * 0.75);
        if (pt.d2 < 1.25 * 1.25) {
          meta.civVaults.set(c.id, { t: 0, dur: 0.42 });
          c.vaulting = true;
          c.y = 0.25;
          break;
        }
      }
    }

    c.x += mx * speed * dt;
    c.z += mz * speed * dt;
    resolveObstaclePush(world, c, 0.4);

    c.vx = (c.x - startX) / dt;
    c.vz = (c.z - startZ) / dt;
    const moveSpd = Math.hypot(c.vx, c.vz);
    // Orientación frontal estricta en la dirección de desplazamiento (nunca de lado)
    const desiredAngle = moveSpd > 0.12 ? Math.atan2(mz, mx) : (c.angle ?? Math.atan2(mz, mx));
    if (c.angle === undefined) c.angle = desiredAngle;
    else c.angle += wrapAngleDiff(desiredAngle, c.angle) * Math.min(1, dt * 11);
    c.walkPhase = (c.walkPhase || 0) + dt * (c.fleeing ? 11.5 : 7.0);

    if (c.z > bridgeMinZ - 0.5) {
      c.saved = true;
      world.civsSaved++;
      world.supplies += 40;
      pushRadio(world, 'Civil evacuado por el puente sur (+40 suministro).', 'cyan');
      tryRoleBark(world, 'civSaved', 'cyan', 2, 4.0, null, bb, 'civ');
      pushEvent(world, 'civ', {});
    }
  }
}

function findById(arr, id) {
  for (let i = 0; i < arr.length; i++) {
    if (arr[i].id === id) return arr[i];
  }
  return null;
}

function updateSoldier(world, s, dt, bb) {
  // La velocidad de marcha alimenta el rig, el balanceo en primera persona y las pisadas.
  // No se considera el empuje lateral de otros soldados en reposo.
  const startX = s.x;
  const startZ = s.z;
  s.vx = 0;
  s.vz = 0;
  s.hitFlash = Math.max(0, s.hitFlash - dt);
  s.muzzleTimer = Math.max(0, s.muzzleTimer - dt);
  s.recoil = Math.max(0, s.recoil - dt * 6);
  s.barkCooldown = Math.max(0, s.barkCooldown - dt);
  s.grenadeCooldown = Math.max(0, (s.grenadeCooldown || 0) - dt);
  s.commsCooldown = Math.max(0, (s.commsCooldown || 0) - dt);

  const meta = getAiMeta(world);
  const sVault = meta.soldierVaults.get(s.id);
  if (sVault) {
    sVault.t += dt;
    const vt = clamp(sVault.t / sVault.dur, 0, 1);
    s.vaultY = Math.sin(vt * Math.PI) * 1.12;
    s.vaulting = true;
    if (vt >= 1) {
      meta.soldierVaults.delete(s.id);
      s.vaulting = false;
      s.vaultY = 0;
    }
  } else {
    s.vaulting = false;
    s.vaultY = Math.max(0, (s.vaultY || 0) - dt * 5.0);
  }

  // Salvaguarda si la torre del francotirador colapsó
  if (s.isElevated && s.postId && world.sniperPosts) {
    const post = findById(world.sniperPosts, s.postId);
    if (post && post.collapsed) {
      s.isElevated = false;
      s.postId = null;
      s.y = 0;
      s.stance = 'auto';
    }
  }

  // Asegurar altura elevada constante para francotiradores (o arco de salto para suelo)
  s.y = s.isElevated ? (s.homeY ?? 4.5) : (s.vaultY || 0);

  // Decaimiento de supresión y control de aturdimiento (embestida / caída de torre)
  s.suppression = Math.max(0, (s.suppression || 0) - dt * (s.inCover ? 0.16 : 0.095));
  if ((s.stunTimer || 0) > 0 && !s.downed) {
    s.stunTimer = Math.max(0, s.stunTimer - dt);
    s.posture = 'prone';
    s.state = 'Aturdido';
    clearAimTarget(s);
    if (!s.isElevated) resolveObstaclePush(world, s, 0.45);
    return;
  }

  // Estado herido / caído / placado (NUNCA dispara, recarga, lanza granada ni pide apoyo aéreo)
  if (s.pinnedBy) {
    const pinner = bb.zombieById.get(s.pinnedBy) || findById(world.zombies, s.pinnedBy);
    if (!pinner || !pinner.alive || pinner.pinningSoldierId !== s.id) {
      s.pinnedBy = null;
    }
  }
  if (s.downed || s.pinnedBy) {
    s.downed = true;
    clearAimTarget(s);
    s.posture = 'prone';
    s.coverSlotId = null;
    s.intent = null;
    s.intentGoalX = null;
    s.intentGoalZ = null;
    s.reloadTimer = 0;
    s.fireCooldown = 0;
    s.airstrikeCallTimer = 0;
    s.airstrikeTargetX = null;
    s.airstrikeTargetZ = null;
    if (s.carryingCrate) {
      spawnCrate(world, s.x, s.z);
      s.carryingCrate = false;
    }
    s.ammoResupplyTargetId = null;
    if (s.draggingId) clearDragLinksFor(world, s, meta);
    if (s.draggedBy) {
      const dragger = findById(world.soldiers, s.draggedBy);
      if (!dragger || !dragger.alive || dragger.downed || dragger.draggingId !== s.id) {
        s.draggedBy = null;
      }
    }
    if (world.tank && world.tank.repairBy === s.id) world.tank.repairBy = null;
    releaseTurretClaimBy(world, s.id);
    if (s.order) s.order = null;

    const devourers = s.isElevated ? 0 : countNearZombiesGrid(s.x, s.z, 2.4 * 2.4);
    if (devourers >= 1 || s.pinnedBy) {
      if (s.pinnedBy) {
        // Pinning zombie drives +0.42/s in updateZombies; extra piling zombies add +0.18/s each
        const extra = Math.max(0, devourers - 1);
        if (extra > 0) {
          s.devourProgress = clamp((s.devourProgress || 0) + dt * (0.18 * extra), 0, 1);
        }
      } else {
        s.devourProgress = clamp((s.devourProgress || 0) + dt * (0.34 + 0.18 * devourers), 0, 1);
      }
      if (devourers >= 1) {
        s.bleedTimer -= dt * (2.5 + devourers * 1.4);
      } else {
        s.bleedTimer -= dt * 1.8;
      }
      if (!s.pinnedBy && Math.random() < dt * 2.2) {
        pushEvent(world, 'blood', { x: s.x, y: 0.35, z: s.z, dx: 0, dz: 0, count: 4, scale: 0.72 });
      }
      s.bpm = clamp(166 + Math.sin(world.time * 7) * 14, 148, 192);
      s.state = s.pinnedBy
        ? `¡PLACADO ${Math.round((s.devourProgress || 0) * 100)}%!`
        : `¡DEVORADO ${Math.round((s.devourProgress || 0) * 100)}%!`;
      if (s.devourProgress >= 1.0) {
        killSoldierPermanently(world, s, meta, bb, true);
        return;
      }
    } else {
      s.bleedTimer -= s.draggedBy ? dt * 0.45 : dt;
      s.bpm = clamp(148 + Math.sin(world.time * 4) * 14, 130, 178);
      s.state = s.draggedBy ? 'Siendo arrastrado' : `HERIDO ${Math.ceil(Math.max(0, s.bleedTimer))}s`;
    }

    if (s.bleedTimer <= 0) {
      killSoldierPermanently(world, s, meta, bb, false);
    }
    return;
  }

  // Biometría ECG y pánico contagioso (O(1) 3x3 sepBuckets para suelo; saltado para elevados)
  const nearZ = s.isElevated ? 0 : countNearZombiesGrid(s.x, s.z, 7.5 * 7.5);
  let nearDowned = false;
  let sgtNear = false;
  let livingSgt = null;
  for (let i = 0; i < world.soldiers.length; i++) {
    const o = world.soldiers[i];
    if (!o.alive) continue;
    if (o.role === 'SGT' && !o.downed) {
      if (!livingSgt) livingSgt = o;
      if (dist2(o.x, o.z, s.x, s.z) < 14 * 14) sgtNear = true;
    }
    if (o.id !== s.id && o.downed && dist2(o.x, o.z, s.x, s.z) < 12 * 12) {
      nearDowned = true;
    }
  }
  let litByFlare = false;
  for (let i = 0; i < world.flares.length; i++) {
    const f = world.flares[i];
    if (dist2(f.x, f.z, s.x, s.z) < f.radius * f.radius) { litByFlare = true; break; }
  }
  const inDark = !world.power.online && !litByFlare;

  let stressDelta = -0.058;
  if (inDark) stressDelta += s.role === 'SNP' ? 0.015 : 0.045;
  if (s.ammo <= 0) stressDelta += 0.14;
  else if (s.ammo < s.maxAmmo * 0.2) stressDelta += 0.042;
  if (nearZ > 0) stressDelta += Math.min(0.18, nearZ * 0.016);
  if (nearDowned) stressDelta += 0.048;
  if (sgtNear) stressDelta -= 0.068;
  if (s.role === 'SGT' || s.isElevated) stressDelta *= 0.45;
  s.stress = clamp(s.stress + stressDelta * dt, 0.04, 1.0);
  const targetBpm = 72 + s.stress * 98 + (s.fireCooldown > 0 ? 9 : 0);
  s.bpm += (targetBpm - s.bpm) * dt * 2.2;

  if (!s.panic && s.stress > 0.87 && s.role !== 'SGT' && !s.isElevated) {
    s.panic = true;
    s.panicTimer = 4.2;
    pushBubble(world, s, pick(BARKS.panic), 'red', 2.8, 3);
  }
  if (s.panic) {
    s.panicTimer -= dt;
    if (s.panicTimer <= 0 || (sgtNear && s.stress < 0.7)) {
      s.panic = false;
      if (sgtNear && livingSgt) {
        pushBubble(world, livingSgt, pick(BARKS.calm), 'white', 2.2, 2);
      }
    }
  }

  // Cobertura
  let inCover = s.isElevated;
  if (!inCover) {
    for (let i = 0; i < world.barricades.length; i++) {
      const b = world.barricades[i];
      if (dist2(s.x, s.z, b.x, b.z) < 2.9 * 2.9) { inCover = true; break; }
    }
  }
  if (!inCover) {
    for (let i = 0; i < world.vehicles.length; i++) {
      const v = world.vehicles[i];
      if (v.burning || v.exploded) continue;
      if (dist2(s.x, s.z, v.x, v.z) < 3.4 * 3.4) { inCover = true; break; }
    }
  }
  s.inCover = inCover;

  // Recarga en curso (solo francotiradores elevados; tropa de suelo depende de logística real)
  if (s.reloadTimer > 0) {
    if (!s.isElevated) {
      s.reloadTimer = 0;
    } else {
      clearAimTarget(s);
      s.posture = 'crouch';
      s.reloadTimer -= dt;
      s.state = 'Recargando';
      if (s.reloadTimer <= 0) {
        s.ammo = s.maxAmmo;
        pushEvent(world, 'reload', { x: s.x, y: s.y || 0, z: s.z });
      }
      return;
    }
  }

  // Llamada activa de napalm por radio (oficial se agacha hasta completar transmisión)
  if ((s.airstrikeCallTimer || 0) > 0) {
    clearAimTarget(s);
    if (s.draggingId) {
      s.airstrikeCallTimer = 0;
      s.airstrikeTargetX = null;
      s.airstrikeTargetZ = null;
    } else {
      s.posture = 'crouch';
      s.state = 'Pidiendo apoyo';
      s.intent = 'support';
      if (Number.isFinite(s.airstrikeTargetX) && Number.isFinite(s.airstrikeTargetZ)) {
        s.angle = Math.atan2(s.airstrikeTargetZ - s.z, s.airstrikeTargetX - s.x);
      }
      s.airstrikeCallTimer -= dt;
      if (s.airstrikeCallTimer <= 0) {
        const tx = s.airstrikeTargetX;
        const tz = s.airstrikeTargetZ;
        s.airstrikeCallTimer = 0;
        s.airstrikeTargetX = null;
        s.airstrikeTargetZ = null;
        let called = false;
        if (Number.isFinite(tx) && Number.isFinite(tz)) {
          if (typeof worldApi.callRadioAirstrike === 'function') {
            s.commsCooldown = 0;
            called = Boolean(worldApi.callRadioAirstrike(world, s, tx, tz));
          }
          if (!called) {
            world.pendingAirstrikes = world.pendingAirstrikes || [];
            world.pendingAirstrikes.push({
              id: `air-${world.nextId++}`,
              callerId: s.id,
              x: tx,
              z: tz,
              delay: 2.3,
              maxDelay: 2.3,
              radius: 8.6,
              damage: 240,
            });
            pushRadio(world, `${s.name}: ¡Napalm por radio confirmado! Impacto en 2.3s.`, 'amber');
            pushEvent(world, 'radioCall', { x: s.x, z: s.z, tx, tz });
          }
        }
        // callRadioAirstrike in world.js re-sets airstrikeCallTimer=1.6; clear it cleanly so it does not loop
        s.airstrikeCallTimer = 0;
        s.airstrikeTargetX = null;
        s.airstrikeTargetZ = null;
        s.commsCooldown = Math.max(s.commsCooldown || 0, 28.0);
      }
      return;
    }
  }

  // Arrastre activo de compañero caído hacia puesto médico / zona segura
  if (s.draggingId) {
    const downed = findById(world.soldiers, s.draggingId);
    const closeThreats = countNearZombiesGrid(s.x, s.z, 1.8 * 1.8);
    if (!downed || !downed.alive || !downed.downed) {
      releaseDrag(world, s, downed, meta);
      s.order = null;
    } else if (closeThreats >= 2) {
      // Zombis demasiado cerca: soltar al compañero y combatir/replegar
      releaseDrag(world, s, downed, meta);
      s.order = null;
      s.state = '¡Soltado!';
    } else {
      clearAimTarget(s);
      const dest = findSafeDragDestination(world, s);
      const defZ = getCurrentDefenseZ(world);
      const elapsed = (meta.dragTimers.get(s.id) || 0) + dt;
      meta.dragTimers.set(s.id, elapsed);

      s.intent = 'revive';
      s.intentGoalX = dest.x;
      s.intentGoalZ = dest.z;
      s.intentTone = 'rescue';
      s.posture = 'crouch';
      s.state = 'Arrastrando';
      const draggedMoving = steerSoldierTowards(world, s, dest.x, dest.z, 2.2, dt, 1.2, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
      if (draggedMoving) {
        s.walkPhase += dt * 7.5;
        s.vx = (s.x - startX) / dt;
        s.vz = (s.z - startZ) / dt;
      }
      // Arrastrar cuerpo justo detrás del rescatador
      const backX = s.x - Math.cos(s.angle) * 0.95;
      const backZ = s.z - Math.sin(s.angle) * 0.95;
      const lk = Math.min(1, dt * 10);
      downed.x += (backX - downed.x) * lk;
      downed.z += (backZ - downed.z) * lk;
      resolveObstaclePush(world, downed, 0.42);
      downed.angle = s.angle;
      downed.posture = 'prone';
      downed.draggedBy = s.id;
      downed.state = 'Siendo arrastrado';
      resolveObstaclePush(world, s, 0.45);

      const inDest = dist2(s.x, s.z, dest.x, dest.z) <= dest.rad * dest.rad;
      const inSafeRear = s.z >= defZ + 4.5 && countNearZombiesGrid(s.x, s.z, 6.0 * 6.0) === 0;
      const dragDone = elapsed >= 3.0 && countNearZombiesGrid(s.x, s.z, 4.0 * 4.0) === 0;
      if (inDest || inSafeRear || dragDone) {
        downed.downed = false;
        downed.hp = Math.round(downed.maxHp * 0.50);
        downed.devourProgress = 0;
        downed.draggedBy = null;
        downed.lowHpRetreat = downed.hp < downed.maxHp * 0.50;
        downed.stress = 0.36;
        downed.suppression = 0;
        s.revives++;
        releaseDrag(world, s, downed, meta);
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
        pushEvent(world, 'civ', { x: downed.x, z: downed.z });
        pushBubble(world, downed, pick(BARKS.revived), 'cyan', 2.4, 2);
      }
      return;
    }
  }

  // Curación leve de campaña en FOB medZone o junto a un MED vivo (para soldados heridos en repliegue)
  const hpRatio = s.maxHp > 0 ? (s.hp / s.maxHp) : 1;
  if (!s.isElevated && s.hp < s.maxHp && nearZ < 4) {
    const medZ = getMedZone(world);
    if (dist2(s.x, s.z, medZ.x, medZ.z) < 4.2 * 4.2) {
      s.hp = Math.min(s.maxHp, s.hp + 7.5 * dt);
      if (s.hp >= s.maxHp * 0.55) s.lowHpRetreat = false;
    } else if (s.role !== 'MED' && bb.livingMedCount > 0) {
      for (let i = 0; i < world.soldiers.length; i++) {
        const o = world.soldiers[i];
        if (!o.alive || o.downed || o.isElevated || o.role !== 'MED' || o.id === s.id) continue;
        if (dist2(s.x, s.z, o.x, o.z) < 3.6 * 3.6) {
          s.hp = Math.min(s.maxHp, s.hp + 10.5 * dt);
          if (s.hp >= s.maxHp * 0.55) s.lowHpRetreat = false;
          break;
        }
      }
    }
  }

  // Cerebro autónomo 3 capas (blackboard + utility AI + hysteresis + postura)
  const prevOrderType = s.order?.type || null;
  const wasCarrying = Boolean(s.carryingCrate);
  evaluateSoldierBrain(world, s, dt, bb);
  if (wasCarrying && !s.carryingCrate && prevOrderType === 'resupplyAlly' && s.order?.type !== 'resupplyAlly') {
    spawnCrate(world, s.x, s.z);
  }

  // Multiplicador de velocidad según postura (con sprint si malherido < 30%)
  const postureSpeed = s.posture === 'prone' ? 0.52 : (s.posture === 'crouch' ? 0.85 : 1.0);
  const effSpeed = s.lowHpRetreat && hpRatio < 0.30 ? s.speed * 1.24 : s.speed * postureSpeed;

  // Ejecutar orden activa con navegación urbana + context steering
  let moving = false;
  let busy = false;
  const fob = getFobDepot(world);
  const gen = getGenerator(world);
  const bounds = getMapBounds(world);
  const heli = getHelipad(world);
  const southSafeZ = Number.isFinite(bounds.canalZ) ? bounds.canalZ - 0.8 : bounds.maxZ - 4;

  if (s.order) {
    const o = s.order;
    if (s.isElevated && o.type !== 'move') {
      // Un francotirador elevado no baja del balcón por órdenes de suelo
      s.order = null;
    } else if (o.type === 'move') {
      const tx = s.isElevated ? clamp(o.x, (s.homeX ?? s.x) - 1.4, (s.homeX ?? s.x) + 1.4) : o.x;
      const tz = s.isElevated ? clamp(o.z, (s.homeZ ?? s.z) - 1.4, (s.homeZ ?? s.z) + 1.4) : o.z;
      moving = s.isElevated
        ? moveTowardsSimple(s, tx, tz, effSpeed, dt, 0.55)
        : steerSoldierTowards(world, s, tx, tz, effSpeed, dt, 0.55, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
      s.state = moving ? 'Avanzando' : (s.isElevated ? 'Nido elevado' : 'En posición');
      if (!moving) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      }
    } else if (o.type === 'cover') {
      moving = steerSoldierTowards(world, s, o.x, o.z, effSpeed, dt, 0.65, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
      s.state = moving ? (o.isFlank ? 'Flanqueando' : 'Tomando cobertura') : (o.isFlank ? 'Flanqueando' : 'En cobertura');
      if (!moving) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      }
    } else if (o.type === 'retreat') {
      const rSpd = o.urgent || (s.lowHpRetreat && hpRatio < 0.30) ? s.speed * 1.24 : (s.lowHpRetreat ? s.speed * 1.12 : s.speed * 1.08);
      moving = steerSoldierTowards(world, s, o.x, o.z, rSpd, dt, 0.75, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
      s.state = s.lowHpRetreat ? 'Repliegue herido' : 'Repliegue';
      if (!moving) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      }
    } else if (o.type === 'retreatZone') {
      moving = steerSoldierTowards(world, s, o.x, o.z, s.speed * 1.15, dt, 1.0, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
      s.state = moving ? 'Repliegue' : 'Nueva línea';
      if (!moving) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      }
    } else if (o.type === 'healMedbay') {
      const m = world.medbays ? findById(world.medbays, o.targetId) : null;
      if (!m || m.hp <= 0 || s.hp >= s.maxHp * 0.95) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      } else {
        s.intentGoalX = m.x;
        s.intentGoalZ = m.z;
        moving = steerSoldierTowards(world, s, m.x, m.z, s.speed * 1.05, dt, Math.min(2.6, (m.radius || 5.2) * 0.5), sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
        s.state = moving ? 'A hospital' : 'Curándose';
      }
    } else if (o.type === 'rescueCiv') {
      const cv = findById(world.civilians, o.targetId);
      if (!cv || !cv.alive || cv.saved || cv.escorted) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      } else {
        s.intentGoalX = cv.x;
        s.intentGoalZ = cv.z;
        moving = steerSoldierTowards(world, s, cv.x, cv.z, effSpeed * 1.08, dt, 3.8, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
        s.state = 'Rescatando civil';
      }
    } else if (o.type === 'escortCiv') {
      const cv = findById(world.civilians, o.targetId);
      if (!cv || !cv.alive || cv.saved || !cv.escorted) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      } else {
        const vx = bb.threatX - cv.x;
        const vz = bb.threatZ - cv.z;
        const vl = Math.hypot(vx, vz) || 1;
        const gx = clamp(cv.x + (vx / vl) * 2.8, bounds.minX + 3, bounds.maxX - 3);
        const gz = clamp(cv.z + (vz / vl) * 2.8, bounds.minZ + 3, southSafeZ);
        s.intentGoalX = gx;
        s.intentGoalZ = gz;
        moving = steerSoldierTowards(world, s, gx, gz, effSpeed * 1.02, dt, 1.0, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
        s.state = 'Escoltando civil';
      }
    } else if (o.type === 'escortAlly') {
      const ally = findById(world.soldiers, o.targetId);
      const allyWorking = ally && ally.alive && !ally.downed && ally.order &&
        (ally.order.type === 'weld' || ally.order.type === 'power' || ally.order.type === 'revive');
      if (!allyWorking) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      } else {
        if (dist2(o.x, o.z, ally.x, ally.z) > 49) {
          const vx = bb.threatX - ally.x;
          const vz = bb.threatZ - ally.z;
          const vl = Math.hypot(vx, vz) || 1;
          o.x = ally.x + (vx / vl) * 3.8;
          o.z = ally.z + (vz / vl) * 3.8;
          s.intentGoalX = o.x;
          s.intentGoalZ = o.z;
        }
        moving = steerSoldierTowards(world, s, o.x, o.z, s.speed, dt, 0.9, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
        s.state = 'Cubriendo aliado';
      }
    } else if (o.type === 'protectVip') {
      const vip = findById(world.soldiers, o.targetId);
      if (!vip || !vip.alive || vip.downed || s.lowHpRetreat || hpRatio < 0.50) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      } else {
        const th = queryNearestThreatToPoint(vip.x, vip.z, 24.0, bb);
        const tx = th.found ? th.x : bb.threatX;
        const tz = th.found ? th.z : bb.threatZ;
        const vx = tx - vip.x;
        const vz = tz - vip.z;
        const vl = Math.hypot(vx, vz) || 1;
        const gx = clamp(vip.x + (vx / vl) * 3.1, bounds.minX + 2.5, bounds.maxX - 2.5);
        const gz = clamp(vip.z + (vz / vl) * 3.1, bounds.minZ + 3.0, southSafeZ);
        if (dist2(o.x, o.z, gx, gz) > 2.2 * 2.2) {
          const gp = { x: gx, z: gz };
          resolveObstaclePush(world, gp, 0.5);
          o.x = gp.x;
          o.z = gp.z;
        }
        s.intentGoalX = o.x;
        s.intentGoalZ = o.z;
        moving = steerSoldierTowards(world, s, o.x, o.z, effSpeed * 1.06, dt, 1.15, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
        s.state = 'Proteg. VIP';
      }
    } else if (o.type === 'revive') {
      const target = findById(world.soldiers, o.targetId);
      if (!target || !target.alive || !target.downed || (target.draggedBy && target.draggedBy !== s.id)) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      } else {
        const devCount = countNearZombiesGrid(target.x, target.z, 2.4 * 2.4);
        if (target.pinnedBy || devCount >= 1) {
          // Peligro inmediato sobre el herido: soltar orden para limpiar zombis primero
          s.order = null;
          s.intentGoalX = null;
          s.intentGoalZ = null;
        } else {
          s.intentGoalX = target.x;
          s.intentGoalZ = target.z;
          moving = steerSoldierTowards(world, s, target.x, target.z, s.speed * 1.12, dt, 1.55, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
          s.state = 'A rescate';
          if (!moving) {
            // Enganchar y arrastrar al compañero a salvo
            s.draggingId = target.id;
            target.draggedBy = s.id;
            meta.dragTimers.set(s.id, 0);
            s.state = 'Arrastrando';
            target.state = 'Siendo arrastrado';
            tryContextualBark(world, s, 'dragAlly', 'cyan', 2.4, 3, bb, 2.0);
            busy = true;
          }
        }
      }
    } else if (o.type === 'weld') {
      const g = findById(world.grates, o.targetId);
      if (!g || g.seal >= 100) {
        if (g) {
          g.open = false;
          s.welds++;
          world.gratesWelded++;
          pushBubble(world, s, pick(BARKS.grateSealed), 'white', 2.4, 2);
        }
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      } else {
        moving = steerSoldierTowards(world, s, g.x, g.z + 1.4, s.speed, dt, 1.6, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
        s.state = moving ? 'A metro' : 'Soldando';
        if (!moving) {
          busy = true;
          g.seal = Math.min(100, g.seal + dt * (s.role === 'ING' ? 28 : 13));
          if (g.seal >= 100) g.open = false;
          if (Math.random() < 0.6) {
            world.weldSparks.push({ x: g.x + randRange(-0.5, 0.5), z: g.z + randRange(-0.5, 0.5), life: 0.25 });
            pushEvent(world, 'weld', { x: g.x, z: g.z });
          }
        }
      }
    } else if (o.type === 'power') {
      if (world.power.online && world.power.hp >= 95) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      } else {
        moving = steerSoldierTowards(world, s, gen.x + 1.5, gen.z, s.speed, dt, 1.8, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
        s.state = moving ? 'A generador' : 'Reparando red';
        if (!moving) {
          busy = true;
          world.power.hp = Math.min(100, world.power.hp + dt * (s.role === 'ING' ? 26 : 12));
          if (Math.random() < 0.55) {
            world.weldSparks.push({ x: gen.x, z: gen.z, life: 0.25 });
            pushEvent(world, 'weld', { x: gen.x, z: gen.z });
          }
          if (world.power.hp >= 100) {
            world.power.online = true;
            world.powerRestores++;
            pushEvent(world, 'deploy', { x: gen.x, z: gen.z });
            s.welds++;
            pushBubble(world, s, pick(BARKS.powerFixed), 'cyan', 2.8, 3);
            pushRadio(world, 'Red eléctrica restaurada.', 'cyan');
            s.order = null;
            s.intentGoalX = null;
            s.intentGoalZ = null;
          }
        }
      }
    } else if (o.type === 'repairTower') {
      const post = world.sniperPosts ? findById(world.sniperPosts, o.targetId) : null;
      if (!post || post.collapsed || post.hp >= (post.maxHp || 340)) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      } else {
        moving = steerSoldierTowards(world, s, post.x, post.z + 2.2, s.speed, dt, 2.8, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
        s.state = moving ? 'A torre' : 'Repara torre';
        if (!moving) {
          busy = true;
          post.hp = Math.min(post.maxHp || 340, post.hp + dt * (s.role === 'ING' ? 42 : 18));
          if (Math.random() < 0.5) {
            world.weldSparks.push({ x: post.x + randRange(-0.8, 0.8), z: post.z + randRange(-0.8, 0.8), life: 0.25 });
            pushEvent(world, 'weld', { x: post.x, z: post.z });
          }
          if (post.hp >= (post.maxHp || 340)) {
            s.welds++;
            pushEvent(world, 'reload', { x: post.x, z: post.z });
            s.order = null;
            s.intentGoalX = null;
            s.intentGoalZ = null;
          }
        }
      }
    } else if (o.type === 'repairTank') {
      const tk = world.tank;
      if (!tk || !tk.active || tk.hp >= (tk.maxHp || 600)) {
        if (tk && tk.repairBy === s.id) tk.repairBy = null;
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      } else {
        tk.repairBy = s.id;
        s.intentGoalX = tk.x;
        s.intentGoalZ = tk.z;
        moving = steerSoldierTowards(world, s, tk.x, tk.z, s.speed, dt, 3.6, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
        s.state = moving ? 'A tanque' : 'Repara tanque';
        if (!moving) {
          busy = true;
          tk.hp = Math.min(tk.maxHp || 600, tk.hp + dt * (s.role === 'ING' ? 38 : 16));
          if (Math.random() < 0.55) {
            world.weldSparks.push({ x: tk.x + randRange(-1.1, 1.1), z: tk.z + randRange(-1.1, 1.1), life: 0.25 });
            pushEvent(world, 'weld', { x: tk.x, z: tk.z });
          }
          if (tk.hp >= (tk.maxHp || 600)) {
            s.welds++;
            tk.repairBy = null;
            pushEvent(world, 'reload', { x: tk.x, z: tk.z });
            s.order = null;
            s.intentGoalX = null;
            s.intentGoalZ = null;
          }
        }
      }
    } else if (o.type === 'barricade') {
      const b = findById(world.barricades, o.targetId);
      if (!b || (b.built >= 1 && b.hp >= b.maxHp)) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      } else {
        moving = steerSoldierTowards(world, s, b.x, b.z + 1.1, s.speed, dt, 1.8, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
        s.state = moving ? 'A obra' : 'Fortificando';
        if (!moving) {
          busy = true;
          const spd = s.role === 'ING' ? 0.52 : 0.25;
          b.built = Math.min(1, b.built + dt * spd);
          b.hp = Math.min(b.maxHp, b.hp + dt * (s.role === 'ING' ? (isHeavyBarricade(b) ? 58 : 42) : 20));
          if (b.built >= 1 && b.hp >= b.maxHp) {
            s.welds++;
            pushEvent(world, 'reload', { x: b.x, z: b.z });
            if (s.barkCooldown <= 0) {
              const bk = (isHeavyBarricade(b) && BARKS.concreteBuilt?.length) ? 'concreteBuilt' : 'barricade';
              pushBubble(world, s, pick(BARKS[bk]), 'white', 1.8, 1);
              s.barkCooldown = 6;
            }
          }
        }
      }
    } else if (o.type === 'reloadTurret') {
      const tur = findById(world.turrets, o.targetId);
      if (!tur || tur.ammo >= tur.maxAmmo * 0.85) {
        s.carryingCrate = false;
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      } else if (!s.carryingCrate) {
        const cr = o.crateId ? findById(world.cratesOnGround, o.crateId) : null;
        if (!cr) {
          moving = steerSoldierTowards(world, s, fob.x, fob.z, s.speed, dt, 2.2, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
          s.state = 'Por munición';
          if (!moving) s.carryingCrate = true;
        } else {
          moving = steerSoldierTowards(world, s, cr.x, cr.z, s.speed, dt, 1.4, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
          s.state = 'Recogiendo caja';
          if (!moving) {
            s.carryingCrate = true;
            const cIdx = world.cratesOnGround.indexOf(cr);
            if (cIdx >= 0) world.cratesOnGround.splice(cIdx, 1);
          }
        }
      } else {
        moving = steerSoldierTowards(world, s, tur.x, tur.z + 0.9, s.speed * 0.8, dt, 1.6, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
        s.state = 'Llevando caja';
        if (!moving) {
          tur.ammo = tur.maxAmmo;
          tur.overheated = false;
          tur.heat = 0;
          tur.reloadingBy = null;
          s.carryingCrate = false;
          s.reloadsDone++;
          world.cratesDelivered++;
          pushEvent(world, 'reload', { x: tur.x, z: tur.z });
          pushBubble(world, s, pick(BARKS.turretReloaded), 'white', 2.2, 2);
          s.order = null;
          s.intentGoalX = null;
          s.intentGoalZ = null;
        }
      }
    } else if (o.type === 'resupplyAlly') {
      const ally = findById(world.soldiers, o.targetId);
      if (!ally || !ally.alive || ally.downed || ally.pinnedBy || ally.isElevated || ally.ammo >= (ally.maxAmmo || 100) * 0.85) {
        if (s.carryingCrate) {
          spawnCrate(world, s.x, s.z);
          s.carryingCrate = false;
        }
        s.ammoResupplyTargetId = null;
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      } else if (!s.carryingCrate) {
        s.ammoResupplyTargetId = ally.id;
        const cr = o.crateId ? findById(world.cratesOnGround, o.crateId) : findNearestGroundCrate(world, s.x, s.z);
        if (cr && !o.crateId) o.crateId = cr.id;
        if (!cr) {
          s.intentGoalX = fob.x;
          s.intentGoalZ = fob.z;
          moving = steerSoldierTowards(world, s, fob.x, fob.z, s.speed * 1.05, dt, 2.2, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
          s.state = 'Abastece';
          if (!moving) {
            s.carryingCrate = true;
            pushBubble(world, s, pick(BARKS.ammoDrop?.length ? BARKS.ammoDrop : BARKS.supply), 'cyan', 2.0, 1);
          }
        } else {
          s.intentGoalX = cr.x;
          s.intentGoalZ = cr.z;
          moving = steerSoldierTowards(world, s, cr.x, cr.z, s.speed * 1.05, dt, 1.4, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
          s.state = 'Abastece';
          if (!moving) {
            s.carryingCrate = true;
            const cIdx = world.cratesOnGround.indexOf(cr);
            if (cIdx >= 0) world.cratesOnGround.splice(cIdx, 1);
          }
        }
      } else {
        s.ammoResupplyTargetId = ally.id;
        s.intentGoalX = ally.x;
        s.intentGoalZ = ally.z;
        moving = steerSoldierTowards(world, s, ally.x, ally.z, s.speed * 0.96, dt, 1.9, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
        s.state = 'Abastece';
        if (!moving) {
          ally.ammo = ally.maxAmmo;
          if ((ally.maxGrenades || 0) > 0) {
            ally.grenades = Math.min(ally.maxGrenades, (ally.grenades || 0) + 1);
          }
          if (ally.order?.type === 'resupplySelf' && ally.order.source !== 'player') {
            ally.order = null;
            ally.intentGoalX = null;
            ally.intentGoalZ = null;
          }
          s.carryingCrate = false;
          s.ammoResupplyTargetId = null;
          s.reloadsDone++;
          world.cratesDelivered++;
          pushEvent(world, 'reload', { x: ally.x, z: ally.z });
          pushBubble(world, s, pick(BARKS.resupplyAlly?.length ? BARKS.resupplyAlly : BARKS.turretReloaded), 'cyan', 2.4, 2);
          s.order = null;
          s.intentGoalX = null;
          s.intentGoalZ = null;
        }
      }
    } else if (o.type === 'resupplySelf') {
      let destX = fob.x - 1.5;
      let destZ = fob.z - 1.0;
      let stopR = 2.4;
      let chosenCrate = null;
      let isCarrierTarget = false;
      let bestD2 = dist2(s.x, s.z, destX, destZ);
      const cr = o.crateId ? findById(world.cratesOnGround, o.crateId) : findNearestGroundCrate(world, s.x, s.z);
      if (cr) {
        const cd2 = dist2(s.x, s.z, cr.x, cr.z);
        if (cd2 < bestD2) {
          bestD2 = cd2;
          destX = cr.x;
          destZ = cr.z;
          stopR = 1.4;
          chosenCrate = cr;
        }
      }
      for (let ci = 0; ci < world.soldiers.length; ci++) {
        const carrier = world.soldiers[ci];
        if (!carrier.alive || carrier.downed || carrier.pinnedBy || carrier.isElevated || !carrier.carryingCrate || carrier.id === s.id) continue;
        if (carrier.ammoResupplyTargetId !== s.id && !(carrier.order?.type === 'resupplyAlly' && carrier.order.targetId === s.id)) continue;
        const cad2 = dist2(s.x, s.z, carrier.x, carrier.z);
        if (cad2 < bestD2) {
          bestD2 = cad2;
          destX = carrier.x;
          destZ = carrier.z;
          stopR = 1.6;
          chosenCrate = null;
          isCarrierTarget = true;
        }
      }
      s.intentGoalX = destX;
      s.intentGoalZ = destZ;
      moving = steerSoldierTowards(world, s, destX, destZ, s.speed * (s.ammo <= 0 ? 1.12 : 1.0), dt, stopR, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
      s.state = s.ammo <= 0 ? '¡SIN MUNICIÓN!' : 'Reponiendo balas';
      if (!moving && !isCarrierTarget) {
        s.ammo = s.maxAmmo;
        if (chosenCrate) {
          const cIdx = world.cratesOnGround.indexOf(chosenCrate);
          if (cIdx >= 0) world.cratesOnGround.splice(cIdx, 1);
          if ((s.maxGrenades || 0) > 0) {
            s.grenades = Math.min(s.maxGrenades, (s.grenades || 0) + 1);
          }
          pushBubble(world, s, pick(BARKS.ammoDrop?.length ? BARKS.ammoDrop : BARKS.reload), 'cyan', 2.0, 2);
        }
        pushEvent(world, 'reload', { x: s.x, z: s.z });
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      }
    }
  }

  // En extracción final, solo soldados de suelo se repliegan al helipuerto (sin pisar orden jugador ni doble steer)
  const extractZ = (heli?.z ?? 29.5) - 3.5;
  if (
    !s.isElevated &&
    world.phase === 'extraction' &&
    world.phaseTimer < 26 &&
    (!s.order || s.order.source !== 'player') &&
    dist2(s.x, s.z, 0, extractZ) > 8.5 * 8.5
  ) {
    if (s.order && s.order.type !== 'revive' && s.order.type !== 'rescueCiv') {
      if (s.order.type === 'reloadTurret') {
        const tur = findById(world.turrets, s.order.targetId);
        if (tur && tur.reloadingBy === s.id) tur.reloadingBy = null;
        s.carryingCrate = false;
      } else if (s.order.type === 'resupplyAlly') {
        if (s.carryingCrate) {
          spawnCrate(world, s.x, s.z);
          s.carryingCrate = false;
        }
        s.ammoResupplyTargetId = null;
      }
      s.order = null;
      s.coverSlotId = null;
    }
    if (!s.order) {
      const ex = clamp(s.homeX * 0.35, -4, 4);
      moving = steerSoldierTowards(world, s, ex, extractZ, s.speed * 0.9, dt, 1.0, sepBuckets, SEP_RES, sepGrid.cell, sepGrid.offset, sepGrid);
      s.state = 'A extracción';
      s.intent = 'retreat';
      s.intentGoalX = ex;
      s.intentGoalZ = extractZ;
      s.intentTone = 'rescue';
    }
  }

  if (moving) {
    s.walkPhase += dt * 10;
    s.vx = (s.x - startX) / dt;
    s.vz = (s.z - startZ) / dt;
    // Permitir a soldados saltar sacos de arena bajos en marcha/repliegue
    if (!s.isElevated && !s.vaulting && s.order && (s.order.type === 'retreatZone' || s.order.type === 'retreat' || s.order.type === 'move' || s.order.type === 'rescueCiv' || s.order.type === 'revive' || s.order.type === 'healMedbay')) {
      const bars = world.barricades;
      for (let bi = 0; bi < bars.length; bi++) {
        const b = bars[bi];
        if (isHeavyBarricade(b) || b.hp <= 0 || b.built < 0.4) continue;
        if (closestBarricadePoint2(b, s.x, s.z).d2 < 1.35 * 1.35) {
          meta.soldierVaults.set(s.id, { t: 0, dur: 0.42 });
          s.vaulting = true;
          s.vaultY = 0.25;
          s.y = 0.25;
          break;
        }
      }
    }
  }

  // Separación suave entre soldados en la misma cota (nunca empuja elevados al suelo ni contra edificios)
  if (s.isElevated) {
    clampToElevatedPost(s);
  } else {
    for (let i = 0; i < world.soldiers.length; i++) {
      const o = world.soldiers[i];
      if (o.id === s.id || !o.alive || o.isElevated) continue;
      const dx = s.x - o.x;
      const dz = s.z - o.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 1.2 * 1.2 && d2 > 0.001) {
        const d = Math.sqrt(d2);
        s.x += (dx / d) * (1.2 - d) * 0.25;
        s.z += (dz / d) * (1.2 - d) * 0.25;
      }
    }
    resolveObstaclePush(world, s, 0.45);
  }

  // Combate autónomo
  if (busy) {
    clearAimTarget(s);
    return;
  }

  // Granada autónoma del soldado (1 por soldado, con verificación anti-fuego amigo)
  if (!s.isElevated && !s.downed && !s.pinnedBy && s.ammo > 0 && (s.grenades || 0) > 0 && (s.grenadeCooldown || 0) <= 0 && (bb?.totalThreats || 0) >= 3) {
    trySoldierAutoGrenade(world, s, bb);
  }

  s.fireCooldown = Math.max(0, s.fireCooldown - dt);
  if (s.ammo <= 0) {
    clearAimTarget(s);
    if (s.isElevated) {
      s.reloadTimer = 2.6;
      s.state = 'Recargando';
      if (s.barkCooldown <= 0) {
        pushBubble(world, s, pick(BARKS.reload), 'amber', 2.0, 1);
        s.barkCooldown = 5.5;
      }
      return;
    }
    s.state = '¡SIN MUNICIÓN!';
    s.stress = clamp(Math.max(s.stress || 0, 0.56), 0.04, 1.0);
    if (s.barkCooldown <= 0) {
      pushBubble(world, s, pick(BARKS.noAmmoPanic?.length ? BARKS.noAmmoPanic : BARKS.needAmmo), 'red', 2.5, 3);
      s.barkCooldown = 5.0;
    }
    if (s.stance === 'auto' && !s.order) {
      const cr = findNearestGroundCrate(world, s.x, s.z);
      let gx = fob.x - 1.5;
      let gz = fob.z - 1.0;
      let crateId = null;
      if (cr && dist2(s.x, s.z, cr.x, cr.z) < dist2(s.x, s.z, gx, gz)) {
        gx = cr.x;
        gz = cr.z;
        crateId = cr.id;
      }
      s.order = { type: 'resupplySelf', crateId, x: gx, z: gz, source: 'ai' };
      s.intent = 'resupply';
      s.intentGoalX = gx;
      s.intentGoalZ = gz;
      s.intentTone = 'support';
    }
    return;
  }

  const isSniper = s.role === 'SNP';
  const isPyro = s.role === 'PYRO';
  const isHvy = s.role === 'HVY';
  const isExo = s.role === 'EXO';
  const baseRange = (s.lowHpRetreat && hpRatio < 0.30 && moving) ? Math.min(s.range, 11.0) : s.range;
  const effRange = inDark ? baseRange * (isSniper || isExo ? 0.86 : (isPyro ? 0.92 : 0.68)) : baseRange;
  const effRange2 = effRange * effRange;

  // Caché de targetId cuando fireCooldown > dt (drop inmediato si muerto/fuera de rango/sin LoS o hay aliado placado)
  let target = null;
  const urgentRescueFocus = bb.focusTargetObj && bb.focusTargetObj.alive &&
    (bb.focusTargetObj.pinningSoldierId || bb.focusTargetObj.pouncing) &&
    dist2(s.x, s.z, bb.focusTargetObj.x, bb.focusTargetObj.z) <= effRange2 &&
    hasLineOfSight(world, s.x, s.z, bb.focusTargetObj.x, bb.focusTargetObj.z);
  if (urgentRescueFocus) {
    target = bb.focusTargetObj;
  } else if (s.fireCooldown > dt && s.targetId) {
    const cached = bb.zombieById.get(s.targetId);
    if (
      cached &&
      cached.alive &&
      dist2(s.x, s.z, cached.x, cached.z) <= effRange2 &&
      hasLineOfSight(world, s.x, s.z, cached.x, cached.z)
    ) {
      target = cached;
    }
  }
  if (!target) {
    target = pickTacticalTarget(world, s.x, s.z, effRange, null, null, s.role, s, bb);
  }

  if (target) {
    const aimAngle = Math.atan2(target.z - s.z, target.x - s.x);
    s.angle = aimAngle;
    setAimTarget(s, target);
    if (!moving && !s.panic && (!s.order || s.order.type === 'cover' || s.order.type === 'move')) {
      if (bb.focusTargetId && target.id === bb.focusTargetId) {
        s.state = 'Foco coloso';
      } else if (isPyro) {
        s.state = 'Quema horda';
      } else if (isExo) {
        s.state = 'Rayo EXO';
      } else if (isHvy) {
        s.state = 'Fuego pesado';
      } else if (s.posture === 'prone') {
        s.state = 'Cuerpo a tierra';
      } else if (s.posture === 'crouch') {
        s.state = 'Agachado';
      } else {
        s.state = isSniper ? 'Francotirador · Fuego' : (s.inCover ? 'Cubierto · Fuego' : 'Fuego libre');
      }
    }
    if (s.fireCooldown <= 0) {
      s.fireCooldown = 1 / Math.max(0.2, s.fireRate || 2.0);
      s.ammo = Math.max(0, s.ammo - 1);
      s.recoil = (isSniper || isExo) ? 1.35 : (isHvy ? 1.25 : 1.0);
      s.muzzleTimer = isPyro ? 0.14 : (isSniper || isExo ? 0.095 : 0.068);

      const y1 = (s.y || 0) + (s.posture === 'prone' ? 0.48 : (s.posture === 'crouch' ? 0.92 : MUZZLE.height));
      const y2 = (target.y || 0) + (target.lowProfile ? 0.35 : 1.05);
      const reach = MUZZLE.reach[s.role] || MUZZLE.reach.FUS;
      const muzzleX = s.x + Math.cos(aimAngle) * reach - Math.sin(aimAngle) * MUZZLE.lateral;
      const muzzleZ = s.z + Math.sin(aimAngle) * reach + Math.cos(aimAngle) * MUZZLE.lateral;

      // Lanzallamas PYRO: cono de fuego + world.flames + burnTimer = 2.8s
      if (isPyro) {
        const coneHalf = s.cone || 0.42;
        const pRange = s.range || 9.2;
        world.flames = world.flames || [];
        if (world.flames.length < 96) {
          for (let f = 0; f < 3; f++) {
            const fa = aimAngle + randRange(-coneHalf * 0.85, coneHalf * 0.85);
            const spd = randRange(7.5, 13.5);
            world.flames.push({
              x: muzzleX,
              y: y1 - 0.12,
              z: muzzleZ,
              vx: Math.cos(fa) * spd,
              vy: randRange(-0.2, 0.7),
              vz: Math.sin(fa) * spd,
              scale: randRange(0.55, 1.1),
              color: f === 0 ? 0xffef7a : (f === 1 ? 0xff7a18 : 0xff3b0e),
              life: randRange(0.32, 0.46),
              maxLife: 0.46,
            });
          }
        }
        world.muzzleFlashes.push({ x: muzzleX, y: y1 - 0.05, z: muzzleZ, life: 0.11, power: 2.2 });
        addNoise(world, s.x, s.z, (s.noise || 0.45) * 0.2);
        pushEvent(world, 'shot', { x: s.x, y: s.y || 0, z: s.z, role: s.role });

        const zs = world.zombies;
        for (let i = 0; i < zs.length; i++) {
          const zm = zs[i];
          if (!zm.alive) continue;
          if (dist2(s.x, s.z, zm.x, zm.z) > pRange * pRange) continue;
          if (!isTargetInCone(s.x, s.z, zm.x, zm.z, aimAngle, coneHalf)) continue;
          zm.hp -= s.damage;
          zm.hitFlash = 0.16;
          zm.burnTimer = Math.max(zm.burnTimer || 0, 2.8);
          commitIncomingDamage(bb, zm, s.damage * 0.7);
          if (zm.hp <= 0) killZombieAndRelease(world, zm, s);
        }
        if (Math.random() < 0.12) {
          tryContextualBark(world, s, 'pyroFire', 'amber', 2.0, 2, bb, 6.0);
        }
      } else {
        // Registrar daño esperado para evitar overkill entre soldados en este tick
        commitIncomingDamage(bb, target, s.damage * 0.9);

        const postureSpread = s.posture === 'prone' ? 0.65 : (s.posture === 'crouch' ? 0.78 : 1.0);
        const panicSpread = s.panic ? 0.24 : 0;
        const shotAngle = aimAngle + randRange(-s.spread * postureSpread - panicSpread, s.spread * postureSpread + panicSpread);
        const targetDist = dist(s.x, s.z, target.x, target.z);
        const spreadDist = targetDist + ((isSniper || isExo) ? randRange(-0.1, 0.1) : randRange(-0.35, 0.35));
        const endX = s.x + Math.cos(shotAngle) * spreadDist;
        const endZ = s.z + Math.sin(shotAngle) * spreadDist;

        // Precisión (crawler más escurridizo a distancia para no-francotiradores)
        let hitChance = s.panic ? 0.45 : (inDark ? ((isSniper || isExo) ? 0.92 : 0.74) : ((isSniper || isExo) ? 0.97 : 0.92));
        if (target.lowProfile && !isSniper && !isExo && !isHvy && s.role !== 'TAC' && targetDist > 9) {
          hitChance *= 0.80;
        }
        const didHit = Math.random() < hitChance;

        // Hit-zone ballistics: head / torso / legs derived from soldier accuracy tier
        let hitZone = 'torso';
        if (didHit) {
          const baseAcc = clamp(
            s.accuracy ?? (isSniper ? 0.94 : isExo ? 0.90 : s.role === 'TAC' ? 0.84 : s.role === 'SGT' ? 0.78 : s.role === 'MG' ? 0.56 : 0.66),
            0.52,
            0.95
          );
          const postureBonus = s.posture === 'prone' ? 0.10 : (s.posture === 'crouch' ? 0.06 : 0);
          const distPen = clamp((targetDist - (isSniper || isExo ? 16 : 6)) * (isSniper || isExo ? 0.008 : 0.016), 0, 0.24);
          const panicSupPen = (s.panic ? 0.26 : 0) + (s.suppression || 0) * 0.20;
          const ratPen = target.type === 'rat' ? 0.28 : (target.lowProfile ? 0.08 : 0);
          const headScale = (isSniper || isExo) ? 0.76 : 0.52;
          const headChance = clamp(baseAcc * headScale + postureBonus - distPen - panicSupPen - ratPen, 0.04, (isSniper || isExo) ? 0.82 : 0.58);
          const zoneRoll = Math.random();
          if (zoneRoll < headChance) {
            hitZone = 'head';
          } else if (zoneRoll < headChance + (1 - headChance) * 0.68) {
            hitZone = 'torso';
          } else {
            hitZone = 'legs';
          }
        }
        const hitY2 = target.lowProfile
          ? (target.y || 0) + 0.35
          : (hitZone === 'head' ? (target.y || 0) + 1.48 : (hitZone === 'legs' ? (target.y || 0) + 0.38 : y2));

        const tracerColor = isExo
          ? 0x55eeff
          : (isSniper
            ? 0xaaf8ff
            : (isHvy
              ? 0xff9a3a
              : (s.role === 'MG' ? 0xff7e26 : (s.role === 'TAC' ? 0xfff0aa : 0xffd98a))));
        world.tracers.push({
          id: ++world.nextId,
          x1: muzzleX,
          y1,
          z1: muzzleZ,
          x2: endX,
          y2: hitY2,
          z2: endZ,
          ammo: s.role,
          color: tracerColor,
          life: isExo ? 0.36 : (isSniper ? 0.32 : 0.24),
          pierce: isSniper || isExo,
        });
        world.muzzleFlashes.push({
          x: muzzleX,
          y: y1 - 0.04,
          z: muzzleZ,
          life: (isSniper || isExo) ? 0.095 : 0.068,
          power: isExo ? 3.2 : (isSniper ? 2.6 : (s.role === 'MG' || isHvy ? 2.3 : 1.55)),
        });
        addNoise(world, s.x, s.z, s.noise * 0.24);
        pushEvent(world, (isSniper || isExo) ? 'sniper' : 'shot', { x: s.x, y: s.y || 0, z: s.z, role: s.role });

        // Barks tácticos circunstanciales en combate (con anti-spam global)
        if ((target.type === 'amalgam') && Math.random() < 0.08) {
          tryContextualBark(world, s, 'amalgam', 'red', 2.4, 3, bb, 6.0);
        } else if (target.type === 'brute' && Math.random() < 0.08) {
          tryContextualBark(world, s, 'focusBrute', 'amber', 2.2, 2, bb, 4.5);
        } else if (s.role === 'MG' && nearZ >= 3 && Math.random() < 0.04) {
          tryContextualBark(world, s, 'coverFire', 'white', 2.0, 1, bb, 5.5);
        }

        if (didHit) {
          const rdx = Math.cos(aimAngle);
          const rdz = Math.sin(aimAngle);
          const exoBonus = (isExo && (target.type === 'brute' || target.type === 'charger' || target.type === 'amalgam')) ? 1.35 : 1.0;
          let zoneMult = 0.85;
          if (hitZone === 'head') {
            zoneMult = (isSniper || isExo) ? 3.0 : 2.6;
            target.headshotFlash = 0.25;
            s.headshots = (s.headshots || 0) + 1;
          } else if (hitZone === 'legs') {
            zoneMult = 0.52;
            target.slowTimer = Math.max(target.slowTimer || 0, 3.2);
            target.slowMult = Math.min(target.slowMult ?? 1.0, 0.50);
          }
          target.lastHitZone = hitZone;
          const primaryDmg = s.damage * exoBonus * zoneMult;
          target.hp -= primaryDmg;
          target.hitFlash = 0.16;

          if (isHvy) {
            // HVY: explosión/metralla radial (splash: 2.2m) + empuje + sangre
            const splashR = s.splash || 2.2;
            const splashR2 = splashR * splashR;
            spawnDebrisBurst(world, target.x, target.z, 6, 0.55, [0xffaa33, 0x55524d, 0x2a2a2d]);
            pushEvent(world, 'blood', { x: target.x, y: hitY2, z: target.z, dx: rdx, dz: rdz, count: 10, scale: 1.05 });
            const zs = world.zombies;
            for (let i = 0; i < zs.length; i++) {
              const zm = zs[i];
              if (!zm.alive || zm.id === target.id) continue;
              const d2 = dist2(target.x, target.z, zm.x, zm.z);
              if (d2 <= splashR2) {
                const dd = Math.sqrt(d2) || 0.01;
                const fall = 1 - (dd / splashR) * 0.45;
                zm.hp -= s.damage * 0.65 * fall;
                zm.hitFlash = 0.15;
                zm.lastHitZone = 'torso';
                zm.x += ((zm.x - target.x) / dd) * 0.42;
                zm.z += ((zm.z - target.z) / dd) * 0.42;
                commitIncomingDamage(bb, zm, s.damage * 0.5);
                if (zm.hp <= 0) killZombieAndRelease(world, zm, s);
              }
            }
          } else if (hitZone === 'head') {
            pushEvent(world, 'blood', {
              x: target.x,
              y: hitY2,
              z: target.z,
              dx: rdx,
              dz: rdz,
              count: (isSniper || isExo) ? 12 : 9,
              scale: (isSniper || isExo) ? 1.15 : 0.9,
            });
            if (isSniper || isExo || target.hp <= 0 || Math.random() < 0.45) {
              pushEvent(world, 'headshot', { x: target.x, y: (target.y || 0) + 1.4, z: target.z });
            }
            if (Math.random() < (isSniper || isExo ? 0.25 : 0.12)) {
              tryContextualBark(world, s, 'headshot', 'cyan', 1.9, 2, bb, 6.5);
            }
          } else if (hitZone === 'legs') {
            if (Math.random() < 0.36) {
              pushEvent(world, 'blood', { x: target.x, y: hitY2, z: target.z, dx: rdx, dz: rdz, count: 4, scale: 0.68 });
            }
            if (Math.random() < 0.10) {
              tryContextualBark(world, s, 'legShot', 'white', 1.9, 1, bb, 7.5);
            }
          } else if (isSniper || isExo || Math.random() < 0.36) {
            pushEvent(world, 'blood', {
              x: target.x,
              y: hitY2,
              z: target.z,
              dx: rdx,
              dz: rdz,
              count: (isSniper || isExo) ? 12 : 4,
              scale: (isSniper || isExo) ? 1.15 : 0.65,
            });
          }

          if (!isSniper && !isExo && Math.random() < 0.28) {
            pushEvent(world, 'hit', { x: target.x, z: target.z, metal: false });
          }
          if (target.hp <= 0) {
            const wasSpecial = target.type === 'screamer' || target.type === 'spitter' || target.type === 'brute' || target.type === 'hurler' || target.type === 'charger' || target.type === 'amalgam';
            killZombieAndRelease(world, target, s);
            if ((isSniper || isExo) && wasSpecial && s.barkCooldown <= 0) {
              pushBubble(world, s, pick(BARKS.sniper), 'cyan', 2.0, 2);
              s.barkCooldown = 9;
            }
          }

          // Perforación de francotirador (1 extra) o railgun EXO (pierceCount - 1)
          if (isSniper || isExo) {
            let extraLeft = isExo ? Math.max(1, (s.pierceCount || 3) - 1) : 1;
            const maxProj = isExo ? 24 : 12;
            const perpPad = isExo ? 0.72 : 0.65;
            for (let i = 0; i < world.zombies.length && extraLeft > 0; i++) {
              const zm = world.zombies[i];
              if (!zm.alive || zm.id === target.id) continue;
              const vx = zm.x - target.x;
              const vz = zm.z - target.z;
              const proj = vx * rdx + vz * rdz;
              if (proj > 0.15 && proj < maxProj) {
                const perp = Math.abs(vx * rdz - vz * rdx);
                if (perp <= perpPad * zm.scale && hasLineOfSight(world, target.x, target.z, zm.x, zm.z)) {
                  const pMult = (isExo && (zm.type === 'brute' || zm.type === 'charger' || zm.type === 'amalgam')) ? 1.15 : (isExo ? 0.85 : 0.55);
                  zm.hp -= s.damage * pMult;
                  zm.hitFlash = 0.16;
                  zm.lastHitZone = 'torso';
                  pushEvent(world, 'blood', { x: zm.x, y: (zm.y || 0) + 1.0, z: zm.z, dx: rdx, dz: rdz, count: 7, scale: 0.9 });
                  commitIncomingDamage(bb, zm, s.damage * pMult);
                  if (zm.hp <= 0) killZombieAndRelease(world, zm, s);
                  extraLeft--;
                }
              }
            }
          }
        }
      }

      if (s.ammo === Math.round(s.maxAmmo * 0.18) && s.barkCooldown <= 0) {
        pushBubble(world, s, pick(BARKS.needAmmo), 'amber', 2.4, 2);
        s.barkCooldown = 7;
      }
    }
  } else {
    if (s.isElevated) {
      // Francotiradores elevados siempre barren/rastrean el blanco de mayor valor
      const trackObj = bb?.focusTargetObj && bb.focusTargetObj.alive ? bb.focusTargetObj : null;
      if (trackObj) {
        s.aimTargetX = trackObj.x;
        s.aimTargetY = (trackObj.y || 0) + (trackObj.lowProfile ? 0.35 : 1.05);
        s.aimTargetZ = trackObj.z;
        s.angle = Math.atan2(trackObj.z - s.z, trackObj.x - s.x);
        s.state = 'Rastreando blanco';
        if (Math.random() < dt * 0.08) {
          tryContextualBark(world, s, 'focusFire', 'cyan', 2.2, 2, bb, 8.0);
        }
      } else {
        const sweepOff = Math.sin(world.time * 0.45 + (s.x < 0 ? 0.0 : 1.9)) * 10.5;
        const tx = clamp((bb ? bb.threatX : 0) + sweepOff, bounds.minX + 4, bounds.maxX - 4);
        const tz = bb ? bb.threatZ : bounds.minZ + 12;
        s.aimTargetX = tx;
        s.aimTargetY = 1.0;
        s.aimTargetZ = tz;
        s.angle = Math.atan2(tz - s.z, tx - s.x);
        s.state = 'Rastreando sector';
      }
    } else {
      clearAimTarget(s);
    }
    if (!s.isElevated && !moving && (!s.order || s.order.type === 'cover' || s.order.type === 'move')) {
      s.state = s.posture === 'prone'
        ? 'Cuerpo a tierra'
        : (s.posture === 'crouch'
          ? 'Agachado'
          : (s.inCover ? 'En cobertura' : (s.stance === 'hold' ? 'Fijado' : 'Vigilando sector')));
      if (world.phase === 'prep' && bb.totalThreats === 0 && Math.random() < dt * 0.03) {
        tryContextualBark(world, s, 'sectorClear', 'white', 2.0, 1, bb, 9.0);
      }
    }
  }
}

function updateTurret(world, t, dt, bb) {
  t.muzzleTimer = Math.max(0, t.muzzleTimer - dt);
  t.fireCooldown = Math.max(0, t.fireCooldown - dt);
  t.heat = Math.max(0, t.heat - dt * 0.35);
  if (t.overheated && t.heat < 0.25) t.overheated = false;

  if (t.ammo <= 0) {
    if (t.targetId !== 'empty_warned') {
      t.targetId = 'empty_warned';
      pushEvent(world, 'dryclick', { x: t.x, z: t.z });
      pushRadio(world, '¡Torreta centinela sin munición! Enviad caja.', 'amber');
      const sgt = world.soldiers.find((s) => s.alive && !s.downed && !s.pinnedBy);
      if (sgt) pushBubble(world, sgt, pick(BARKS.turretEmpty), 'red', 3.0, 3);
    }
    return;
  }
  if (t.overheated) return;

  const r2 = t.range * t.range;
  let target = null;
  const urgentTurretRescue = bb.focusTargetObj && bb.focusTargetObj.alive &&
    (bb.focusTargetObj.pinningSoldierId || bb.focusTargetObj.pouncing) &&
    dist2(t.x, t.z, bb.focusTargetObj.x, bb.focusTargetObj.z) <= r2 &&
    isTargetInCone(t.x, t.z, bb.focusTargetObj.x, bb.focusTargetObj.z, t.baseAngle, t.arc) &&
    hasLineOfSight(world, t.x, t.z, bb.focusTargetObj.x, bb.focusTargetObj.z);
  if (urgentTurretRescue) {
    target = bb.focusTargetObj;
  } else if (t.fireCooldown > dt && t.targetId && t.targetId !== 'empty_warned') {
    const cached = bb.zombieById.get(t.targetId);
    if (
      cached &&
      cached.alive &&
      dist2(t.x, t.z, cached.x, cached.z) <= r2 &&
      isTargetInCone(t.x, t.z, cached.x, cached.z, t.baseAngle, t.arc) &&
      hasLineOfSight(world, t.x, t.z, cached.x, cached.z)
    ) {
      target = cached;
    }
  }
  if (!target) {
    target = pickTacticalTarget(world, t.x, t.z, t.range, t.baseAngle, t.arc, 'TURRET', null, bb);
  }

  if (target) {
    t.targetId = target.id;
    const ang = Math.atan2(target.z - t.z, target.x - t.x);
    t.angle = ang;
    if (t.fireCooldown <= 0) {
      t.fireCooldown = 0.095;
      t.ammo--;
      t.heat = Math.min(1, t.heat + 0.022);
      if (t.heat >= 1) t.overheated = true;
      t.muzzleTimer = 0.06;
      const mx = t.x + Math.cos(ang) * 1.18;
      const mz = t.z + Math.sin(ang) * 1.18;
      world.tracers.push({
        id: ++world.nextId,
        x1: mx,
        y1: 0.98,
        z1: mz,
        x2: target.x + randRange(-0.28, 0.28),
        y2: (target.y || 0) + (target.lowProfile ? 0.35 : 1.0),
        z2: target.z + randRange(-0.28, 0.28),
        ammo: 'TURRET',
        color: 0xffb83d,
        life: 0.22,
      });
      world.muzzleFlashes.push({ x: mx, y: 0.98, z: mz, life: 0.055, power: 2.2 });
      addNoise(world, t.x, t.z, 0.22);
      pushEvent(world, 'turret', { id: t.id, x: t.x, z: t.z });
      commitIncomingDamage(bb, target, 20);
      target.hp -= 20;
      target.hitFlash = 0.12;
      if (Math.random() < 0.28) {
        pushEvent(world, 'blood', { x: target.x, y: (target.y || 0) + 0.9, z: target.z, dx: Math.cos(ang), dz: Math.sin(ang), count: 4, scale: 0.65 });
      }
      if (target.hp <= 0) killZombieAndRelease(world, target, null);
      if (t.ammo === 100) {
        const sgt = world.soldiers.find((s) => s.alive && !s.downed && !s.pinnedBy);
        if (sgt) pushBubble(world, sgt, pick(BARKS.turretLow), 'amber', 2.6, 2);
      }
    }
  } else {
    t.targetId = null;
    t.angle = t.baseAngle + Math.sin(world.time * 0.9) * (t.arc * 0.55);
  }
}

function trySoldierAutoGrenade(world, s, bb) {
  if (!s || !s.alive || s.downed || s.pinnedBy) return false;
  const minD2 = 6.5 * 6.5;
  const maxD2 = 19.0 * 19.0;
  const clusterR = 4.6;
  const clusterR2 = clusterR * clusterR;
  const ffR2 = 5.3 * 5.3;

  const gx0 = clamp(Math.floor((s.x - 19.0 - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
  const gx1 = clamp(Math.floor((s.x + 19.0 - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
  const gz0 = clamp(Math.floor((s.z - 19.0 - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
  const gz1 = clamp(Math.floor((s.z + 19.0 - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);

  let bestScore = -1;
  let bestX = 0;
  let bestZ = 0;

  for (let gz = gz0; gz <= gz1; gz++) {
    const row = gz * SEP_RES;
    for (let gx = gx0; gx <= gx1; gx++) {
      const cell = sepBuckets[row + gx];
      if (cell.length === 0) continue;
      let cand = cell[0];
      if (cell.length < 2) {
        let bossInCell = null;
        for (let k = 0; k < cell.length; k++) {
          if (cell[k].alive && (cell[k].type === 'amalgam' || cell[k].type === 'charger')) {
            bossInCell = cell[k];
            break;
          }
        }
        if (!bossInCell) continue;
        cand = bossInCell;
      }
      if (!cand || !cand.alive) continue;
      const cd2 = dist2(s.x, s.z, cand.x, cand.z);
      if (cd2 < minD2 || cd2 > maxD2) continue;
      if (isInsideBuilding(world, cand.x, cand.z, 0.3)) continue;

      // Contar zombis en radio 4.6m y detectar amalgam/charger
      const cx0 = clamp(Math.floor((cand.x - clusterR - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
      const cx1 = clamp(Math.floor((cand.x + clusterR - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
      const cz0 = clamp(Math.floor((cand.z - clusterR - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
      const cz1 = clamp(Math.floor((cand.z + clusterR - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
      let cnt = 0;
      let hasBoss = false;
      let sumX = 0;
      let sumZ = 0;
      for (let qz = cz0; qz <= cz1; qz++) {
        const qrow = qz * SEP_RES;
        for (let qx = cx0; qx <= cx1; qx++) {
          const qcell = sepBuckets[qrow + qx];
          for (let k = 0; k < qcell.length; k++) {
            const zm = qcell[k];
            if (!zm.alive) continue;
            if (dist2(cand.x, cand.z, zm.x, zm.z) <= clusterR2) {
              cnt++;
              sumX += zm.x;
              sumZ += zm.z;
              if (zm.type === 'amalgam' || zm.type === 'charger') hasBoss = true;
            }
          }
        }
      }
      if (!(cnt >= 5 || (hasBoss && cnt >= 3))) continue;
      const tx = sumX / cnt;
      const tz = sumZ / cnt;
      if (isInsideBuilding(world, tx, tz, 0.3)) continue;

      // Chequeo anti-fuego amigo: ningún soldado de suelo vivo ni civil activo en 5.3m
      let unsafe = false;
      for (let i = 0; i < world.soldiers.length; i++) {
        const ally = world.soldiers[i];
        if (!ally.alive || ally.isElevated) continue;
        if (dist2(tx, tz, ally.x, ally.z) < ffR2) { unsafe = true; break; }
      }
      if (unsafe) continue;
      for (let i = 0; i < world.civilians.length; i++) {
        const cv = world.civilians[i];
        if (!cv.alive || cv.saved) continue;
        if (dist2(tx, tz, cv.x, cv.z) < ffR2) { unsafe = true; break; }
      }
      if (unsafe) continue;

      const score = cnt + (hasBoss ? 4 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestX = tx;
        bestZ = tz;
      }
    }
  }

  if (bestScore < 0) return false;
  world.grenades = world.grenades || [];
  const flightD = Math.hypot(bestX - s.x, bestZ - s.z);
  world.grenades.push({
    id: `grd-${world.nextId++}`,
    ownerId: s.id,
    x: s.x,
    y: 1.35,
    z: s.z,
    startX: s.x,
    startY: 1.35,
    startZ: s.z,
    targetX: bestX,
    targetZ: bestZ,
    age: 0,
    maxAge: clamp(0.68 + flightD * 0.02, 0.72, 1.05),
    arcHeight: clamp(2.8 + flightD * 0.16, 3.2, 6.2),
    radius: 6.0,
    damage: 210,
    bounced: false,
    rot: 0,
  });
  s.grenades--;
  s.grenadeCooldown = 4.0;
  s.fireCooldown = Math.max(s.fireCooldown || 0, 0.35);
  s.angle = Math.atan2(bestZ - s.z, bestX - s.x);
  const gKey = BARKS.grenadeCluster?.length ? 'grenadeCluster' : 'grenade';
  tryContextualBark(world, s, gKey, 'amber', 2.4, 3, bb, 1.5);
  return true;
}

function turnCivilianIntoRunner(world, c, bb) {
  if (!c || !c.alive) return;
  c.alive = false;
  c.turnFlash = 0.5;
  spawnZombie(world, 'runner', c.x, c.z);
  pushEvent(world, 'blood', { x: c.x, y: 0.9, z: c.z, dx: 0, dz: 0, count: 22, scale: 1.15 });
  pushEvent(world, 'civTurned', { x: c.x, z: c.z });
  pushRadio(world, '¡Un civil ha sido infectado y se ha levantado!', 'red');
  tryRoleBark(world, 'civTurned', 'red', 3, 6.0, null, bb);
}

function updateZombieFusion(world, dt, bb) {
  world.fusionEvents = world.fusionEvents || [];
  const events = world.fusionEvents;
  let write = 0;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    ev.age += dt;
    if (ev.age >= ev.maxAge) {
      // Consumir hasta 4 zombis vivos cercanos no-amalgama, no-escaladores, no-fusionados
      let consumed = 0;
      const r2 = ((ev.radius || 4.0) + 1.8) * ((ev.radius || 4.0) + 1.8);
      const zs = world.zombies;
      for (let j = 0; j < zs.length && consumed < 4; j++) {
        const zm = zs[j];
        if (!zm.alive || zm.fused || zm.climbing || zm.type === 'amalgam') continue;
        if (dist2(zm.x, zm.z, ev.x, ev.z) <= r2) {
          clearZombiePin(world, zm);
          zm.fused = true;
          zm.alive = false;
          consumed++;
        }
      }
      pushEvent(world, 'blood', { x: ev.x, y: 1.0, z: ev.z, dx: 0, dz: 0, count: 28, scale: 1.6 });
      addBloodDecal(world, ev.x, ev.z, 'amalgam');
      spawnZombie(world, 'amalgam', ev.x, ev.z);
      pushEvent(world, 'fusion', { x: ev.x, z: ev.z, stage: 'complete' });
      pushRadio(world, '¡FUSIÓN COMPLETADA! ¡Un coloso Amalgama se alza en la calle!', 'red');
      world.cameraShake = Math.min(1.0, world.cameraShake + 0.35);
      tryRoleBark(world, 'amalgam', 'red', 4, 4.0, 'SGT', bb);
      continue;
    }
    events[write++] = ev;
  }
  events.length = write;

  // Escanear celdas densas cada 1.2s para iniciar una nueva fusión
  const meta = getAiMeta(world);
  meta.fusionScanTimer -= dt;
  if (meta.fusionScanTimer > 0) return;
  meta.fusionScanTimer = 1.2;

  if (events.length >= 2) return;
  if (world.waveIndex < 1 && world.time <= 22) return;

  let aliveAmalgams = 0;
  for (let i = 0; i < world.zombies.length; i++) {
    const z = world.zombies[i];
    if (z.alive && z.type === 'amalgam') aliveAmalgams++;
  }
  if (aliveAmalgams >= 3) return;

  const bounds = getMapBounds(world);
  const totalCells = SEP_RES * SEP_RES;
  for (let i = 0; i < totalCells; i++) {
    const cell = sepBuckets[i];
    if (cell.length < 4) continue;
    const gx = i % SEP_RES;
    const gz = (i - gx) / SEP_RES;
    const cx = sepGrid.minX + (gx + 0.5) * sepGrid.cellX;
    const cz = sepGrid.minZ + (gz + 0.5) * sepGrid.cellZ;
    if (cx < bounds.minX + 3 || cx > bounds.maxX - 3 || cz < bounds.minZ + 4 || cz > (bounds.canalZ ?? bounds.maxZ - 6) - 1) continue;

    let tooClose = false;
    for (let e = 0; e < events.length; e++) {
      if (dist2(cx, cz, events[e].x, events[e].z) < 6.0 * 6.0) { tooClose = true; break; }
    }
    if (tooClose) continue;

    let eligible = 0;
    let sumX = 0;
    let sumZ = 0;
    for (let k = 0; k < cell.length; k++) {
      const zm = cell[k];
      if (!zm.alive || zm.fused || zm.climbing || zm.type === 'amalgam') continue;
      if (dist2(zm.x, zm.z, cx, cz) <= 3.6 * 3.6) {
        eligible++;
        sumX += zm.x;
        sumZ += zm.z;
      }
    }
    if (eligible >= 4) {
      const fx = sumX / eligible;
      const fz = sumZ / eligible;
      events.push({
        id: `fus-${world.nextId++}`,
        x: fx,
        z: fz,
        radius: 4.0,
        age: 0,
        maxAge: 1.25,
      });
      pushEvent(world, 'fusion', { x: fx, z: fz, stage: 'start' });
      pushRadio(world, '¡Alerta biológica! Múltiples infectados se están fusionando.', 'red');
      tryRoleBark(world, 'fusionStart', 'red', 3, 5.5, null, bb);
      break;
    }
  }
}

function updateZombies(world, dt, bb) {
  const zombies = world.zombies;
  const flares = world.flares;
  const soldiers = world.soldiers;
  const civilians = world.civilians;
  const barricades = world.barricades;
  const vehicles = world.vehicles;
  const posts = world.sniperPosts || [];
  const fusions = world.fusionEvents || [];
  const spSpec = ZOMBIE_TYPES.spitter || { range: 21.5, spitCooldown: 3.1 };
  const spRange2 = spSpec.range * spSpec.range;
  const chSpec = ZOMBIE_TYPES.charger || { chargeSpeed: 9.8, chargeCooldown: 6.2 };
  const hSpec = ZOMBIE_TYPES.hurler || { range: 27, hurlCooldown: 4.2 };
  const hRange2 = hSpec.range * hSpec.range;
  const tk = world.tank;
  const bounds = getMapBounds(world);
  const gen = getGenerator(world);
  const bridge = getBridgeZone(world);
  const bridgeGoalX = ((bridge.minX ?? -9.5) + (bridge.maxX ?? 9.5)) * 0.5;
  const bridgeGoalZ = (bridge.minZ ?? 31.0) + 4.0;
  const medbays = world.medbays || [];
  const buildings = world.buildings || [];
  const meta = getAiMeta(world);

  // Contar escaladores activos por torre para repartir el asedio
  const climbersByPost = Object.create(null);
  for (let i = 0; i < zombies.length; i++) {
    const zm = zombies[i];
    if (zm.alive && zm.climbing && zm.climbPostId) {
      climbersByPost[zm.climbPostId] = (climbersByPost[zm.climbPostId] || 0) + 1;
    }
  }

  for (let zi = 0; zi < zombies.length; zi++) {
    const z = zombies[zi];
    if (!z.alive || z.fused) continue;
    z.hitFlash = Math.max(0, z.hitFlash - dt);
    if ((z.headshotFlash || 0) > 0) z.headshotFlash = Math.max(0, z.headshotFlash - dt);
    if ((z.slowTimer || 0) > 0) {
      z.slowTimer -= dt;
      if (z.slowTimer <= 0) {
        z.slowTimer = 0;
        z.slowMult = 1.0;
      }
    }
    const slowMult = (z.slowTimer || 0) > 0 ? clamp(z.slowMult ?? 0.5, 0.48, 1.0) : 1.0;
    z.attackTimer = Math.max(0, z.attackTimer - dt);
    z.pounceCooldown = Math.max(0, (z.pounceCooldown || 0) - dt);
    z.walkPhase += dt * z.speed * slowMult * 3.1;

    // Daño por quemaduras (lanzallamas PYRO / vehículos ardiendo)
    if ((z.burnTimer || 0) > 0) {
      z.burnTimer = Math.max(0, z.burnTimer - dt);
      z.hp -= 16 * dt;
      if (Math.random() < dt * 2.1 && world.flames && world.flames.length < 96) {
        world.flames.push({
          x: z.x + randRange(-0.22, 0.22),
          y: (z.y || 0) + 0.85,
          z: z.z + randRange(-0.22, 0.22),
          vx: randRange(-0.4, 0.4),
          vy: randRange(1.2, 2.2),
          vz: randRange(-0.4, 0.4),
          scale: randRange(0.28, 0.55),
          color: Math.random() < 0.5 ? 0xff9a28 : 0xff4512,
          life: 0.28,
          maxLife: 0.28,
        });
      }
      if (z.hp <= 0) {
        killZombieAndRelease(world, z, null);
        continue;
      }
    }

    // Zombi escalando torre de francotirador (runner / crawler)
    if (z.climbing) {
      const post = findById(posts, z.climbPostId);
      if (!post || post.collapsed) {
        z.climbing = false;
        z.climbProgress = 0;
        z.climbPostId = null;
        z.y = 0;
        z.hp *= 0.5;
        z.hitFlash = 0.25;
        if (z.hp <= 0) killZombieAndRelease(world, z, null);
        continue;
      }
      // Pegar al borde de la torre
      const pdx = z.x - post.x;
      const pdz = z.z - post.z;
      const pd = Math.hypot(pdx, pdz) || 1;
      const rim = 1.35;
      z.x += ((post.x + (pdx / pd) * rim) - z.x) * Math.min(1, dt * 6);
      z.z += ((post.z + (pdz / pd) * rim) - z.z) * Math.min(1, dt * 6);
      z.angle = Math.atan2(post.z - z.z, post.x - z.x);

      if ((z.climbProgress || 0) < 1) {
        z.climbProgress = Math.min(1, (z.climbProgress || 0) + dt * 0.36);
        z.y = z.climbProgress * (post.y || 4.5);
      } else {
        z.y = post.y || 4.5;
        let snp = null;
        for (let sIdx = 0; sIdx < soldiers.length; sIdx++) {
          const s = soldiers[sIdx];
          if (!s.alive || !s.isElevated) continue;
          if (s.postId === post.id || dist2(s.x, s.z, post.x, post.z) < 3.4 * 3.4) {
            snp = s;
            break;
          }
        }
        if (snp) {
          if (z.attackTimer <= 0) {
            z.attackTimer = z.type === 'rat' ? 0.55 : 0.85;
            pushEvent(world, 'maul', { x: z.x, z: z.z });
            applyDamageToSoldier(world, snp, z.dmg, {
              ranged: false,
              suppression: 0.25,
              radioMsg: `¡${snp.name} atacado en la torre!`,
            });
          }
        } else {
          // Ya no hay francotirador arriba; bajar al suelo
          z.climbing = false;
          z.climbProgress = 0;
          z.climbPostId = null;
          z.y = 0;
        }
      }
      continue;
    }

    // Zombi sujetando/mordiendo a un soldado placado (bloqueado encima hasta que lo abatan o devore)
    if (z.pinningSoldierId) {
      const victim = findById(soldiers, z.pinningSoldierId);
      if (!victim || !victim.alive || victim.isElevated || !victim.downed || victim.pinnedBy !== z.id) {
        if (victim && victim.pinnedBy === z.id) victim.pinnedBy = null;
        z.pinningSoldierId = null;
        z.y = 0;
        z.pounceCooldown = Math.max(z.pounceCooldown || 0, 2.5);
      } else {
        const ang = Number.isFinite(z.angle) ? z.angle : 0;
        z.x = victim.x - Math.cos(ang) * 0.42;
        z.z = victim.z - Math.sin(ang) * 0.42;
        z.y = 0.08;
        z.biteAnimPhase = (z.biteAnimPhase || 0) + dt * 11;
        if (z.attackTimer <= 0) {
          z.attackTimer = 0.42;
          pushEvent(world, 'blood', {
            x: victim.x,
            y: 0.35,
            z: victim.z,
            dx: Math.cos(ang),
            dz: Math.sin(ang),
            count: 5,
            scale: 0.78,
          });
        }
        victim.devourProgress = clamp((victim.devourProgress || 0) + dt * 0.42, 0, 1);
        if (victim.devourProgress >= 1.0) {
          killSoldierPermanently(world, victim, meta, bb, true);
          z.pinningSoldierId = null;
          z.y = 0;
        }
        continue;
      }
    }

    // Salto/placaje parabólico activo sobre un soldado
    if (z.pouncing) {
      const victim = findById(soldiers, z.pounceTargetId);
      if (!victim || !victim.alive || victim.isElevated) {
        z.pouncing = false;
        z.pounceTargetId = null;
        z.y = 0;
        continue;
      }
      z.pounceTimer = (z.pounceTimer || 0) + dt;
      const dur = z.pounceDur || 0.42;
      const t = clamp(z.pounceTimer / dur, 0, 1);
      const sx = z.pounceStartX ?? z.x;
      const sz = z.pounceStartZ ?? z.z;
      z.x = sx + (victim.x - sx) * t;
      z.z = sz + (victim.z - sz) * t;
      z.y = Math.sin(t * Math.PI) * 1.38;
      z.angle = Math.atan2(victim.z - z.z, victim.x - z.x);
      const d2V = dist2(z.x, z.z, victim.x, victim.z);
      if (t >= 1 || d2V <= 1.05 * 1.05) {
        z.pouncing = false;
        z.pounceTargetId = null;
        if (victim.alive && !victim.isElevated && !victim.pinnedBy) {
          const wasDowned = Boolean(victim.downed);
          const ang = Number.isFinite(z.angle) ? z.angle : 0;
          victim.downed = true;
          victim.hp = 1;
          victim.bleedTimer = 13;
          if (!wasDowned) victim.devourProgress = 0;
          victim.pinnedBy = z.id;
          victim.posture = 'prone';
          victim.order = null;
          victim.lowHpRetreat = false;
          victim.reloadTimer = 0;
          victim.fireCooldown = 0;
          victim.airstrikeCallTimer = 0;
          victim.airstrikeTargetX = null;
          victim.airstrikeTargetZ = null;
          if (victim.carryingCrate) {
            spawnCrate(world, victim.x, victim.z);
            victim.carryingCrate = false;
          }
          victim.ammoResupplyTargetId = null;
          clearDragLinksFor(world, victim, meta);
          if (world.tank && world.tank.repairBy === victim.id) world.tank.repairBy = null;
          releaseTurretClaimBy(world, victim.id);
          clearAimTarget(victim);
          z.pinningSoldierId = victim.id;
          z.biteAnimPhase = 0;
          z.attackTimer = 0.42;
          z.x = victim.x - Math.cos(ang) * 0.42;
          z.z = victim.z - Math.sin(ang) * 0.42;
          z.y = 0.08;
          pushEvent(world, 'blood', {
            x: victim.x,
            y: 0.4,
            z: victim.z,
            dx: Math.cos(ang),
            dz: Math.sin(ang),
            count: 14,
            scale: 0.95,
          });
          pushEvent(world, 'maul', { x: victim.x, z: victim.z });
          pushBubble(world, victim, pick(BARKS.pounced?.length ? BARKS.pounced : BARKS.downed), 'red', 3.4, 4);
          pushRadio(world, `¡${victim.name} HA SIDO PLACADO! ¡Abatid al infectado de encima!`, 'red');
        } else {
          z.y = 0;
        }
      }
      continue;
    }

    // Atracción visual suave hacia vórtice de fusión activo cercano
    if (fusions.length > 0 && z.type !== 'amalgam') {
      for (let f = 0; f < fusions.length; f++) {
        const ev = fusions[f];
        const dx = ev.x - z.x;
        const dz = ev.z - z.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < (ev.radius || 4.0) * (ev.radius || 4.0) && d2 > 0.25) {
          const dd = Math.sqrt(d2);
          z.x += (dx / dd) * 1.45 * dt;
          z.z += (dz / dd) * 1.45 * dt;
          break;
        }
      }
    }

    // Embestidor (charger): windup -> charging (9.8 m/s) -> recover
    if (z.type === 'charger') {
      const cState = z.chargeState || 'none';
      if (cState === 'windup') {
        z.chargeTimer = (z.chargeTimer || 0) - dt;
        z.angle = Math.atan2(z.chargeDirZ || 1, z.chargeDirX || 0);
        if (z.chargeTimer <= 0) {
          z.chargeState = 'charging';
          z.chargeTimer = 1.15;
          addNoise(world, z.x, z.z, 0.45);
        }
        continue;
      } else if (cState === 'charging') {
        const cSpd = (chSpec.chargeSpeed || 9.8) * slowMult;
        const dx = z.chargeDirX || 0;
        const dz = z.chargeDirZ || 1;
        z.x += dx * cSpd * dt;
        z.z += dz * cSpd * dt;
        z.angle = Math.atan2(dz, dx);
        let stopCharge = false;

        // Romper barricadas al paso
        for (let bIdx = barricades.length - 1; bIdx >= 0; bIdx--) {
          const b = barricades[bIdx];
          if (dist2(z.x, z.z, b.x, b.z) < 2.2 * 2.2) {
            b.hp -= (z.bDmg || 45) * 2.2;
            spawnDebrisBurst(world, b.x, b.z, 8, 0.85, [0x6c5a44, 0x3b352f, 0xa89275]);
            if (b.hp <= 0) {
              barricades.splice(bIdx, 1);
              pushEvent(world, 'break', { x: b.x, z: b.z });
            }
          }
        }
        // Embestir vehículos
        for (let vIdx = 0; vIdx < vehicles.length; vIdx++) {
          const v = vehicles[vIdx];
          if (v.exploded) continue;
          const vr = (v._colRad ?? 1.65) + 1.25;
          if (dist2(z.x, z.z, v.x, v.z) < vr * vr) {
            damageVehicle(world, v, (z.bDmg || 45) * 2.6);
            stopCharge = true;
            break;
          }
        }
        // Embestir torres de francotirador
        if (!stopCharge) {
          for (let pIdx = 0; pIdx < posts.length; pIdx++) {
            const post = posts[pIdx];
            if (post.collapsed) continue;
            if (dist2(z.x, z.z, post.x, post.z) < 3.0 * 3.0) {
              post.hp = Math.max(0, (post.hp ?? post.maxHp ?? 340) - (z.bDmg || 45) * 1.4);
              post.shake = 0.36;
              pushEvent(world, 'towerHit', { id: post.id, x: post.x, z: post.z });
              tryRoleBark(world, 'towerHit', 'red', 3, 5.5, 'SNP', bb);
              if (post.hp <= 0) triggerTowerCollapseWithFall(world, post);
              stopCharge = true;
              break;
            }
          }
        }
        // Embestir tanque
        if (!stopCharge && tk && tk.active && dist2(z.x, z.z, tk.x, tk.z) < 3.2 * 3.2) {
          damageTank(world, 34);
          stopCharge = true;
        }
        // Arrollar soldados de suelo (aturdimiento 1.1s + prone + supresión 0.9)
        for (let sIdx = 0; sIdx < soldiers.length; sIdx++) {
          const s = soldiers[sIdx];
          if (!s.alive || s.isElevated) continue;
          if (dist2(z.x, z.z, s.x, s.z) < 2.0 * 2.0) {
            s.x += dx * 1.65 + (Math.random() - 0.5) * 0.5;
            s.z += dz * 1.65 + (Math.random() - 0.5) * 0.5;
            resolveObstaclePush(world, s, 0.45);
            applyDamageToSoldier(world, s, z.dmg * 1.15, {
              ranged: false,
              stun: 1.1,
              suppression: 0.9,
              dx,
              dz,
            });
          }
        }
        // Arrollar civiles (se levantan como corredores)
        for (let cIdx = 0; cIdx < civilians.length; cIdx++) {
          const c = civilians[cIdx];
          if (!c.alive || c.saved) continue;
          if (dist2(z.x, z.z, c.x, c.z) < 1.8 * 1.8) {
            turnCivilianIntoRunner(world, c, bb);
          }
        }

        if (isInsideBuilding(world, z.x, z.z, 0.65)) {
          stopCharge = true;
        }
        resolveObstaclePush(world, z, 0.48 * z.scale);

        z.chargeTimer = (z.chargeTimer || 0) - dt;
        if (stopCharge || z.chargeTimer <= 0) {
          z.chargeState = 'recover';
          z.chargeTimer = 0.8;
        }
        continue;
      } else if (cState === 'recover') {
        z.chargeTimer = (z.chargeTimer || 0) - dt;
        if (z.chargeTimer <= 0) {
          z.chargeState = 'none';
          z.chargeTimer = chSpec.chargeCooldown || 6.2;
        }
        continue;
      } else {
        z.chargeTimer = Math.max(0, (z.chargeTimer || 0) - dt);
        if (z.chargeTimer <= 0 && z.z > bounds.minZ + 1.5 && z.x > bounds.minX + 1.5 && z.x < bounds.maxX - 1.5) {
          let chTarget = null;
          let bestD2 = 15.0 * 15.0;
          for (let sIdx = 0; sIdx < soldiers.length; sIdx++) {
            const s = soldiers[sIdx];
            if (!s.alive || s.isElevated) continue;
            const d2 = dist2(z.x, z.z, s.x, s.z);
            if (d2 >= 3.0 * 3.0 && d2 < bestD2) { bestD2 = d2; chTarget = s; }
          }
          if (!chTarget) {
            for (let pIdx = 0; pIdx < posts.length; pIdx++) {
              const post = posts[pIdx];
              if (post.collapsed) continue;
              const d2 = dist2(z.x, z.z, post.x, post.z);
              if (d2 >= 3.5 * 3.5 && d2 < bestD2) { bestD2 = d2; chTarget = post; }
            }
          }
          if (!chTarget) {
            for (let bIdx = 0; bIdx < barricades.length; bIdx++) {
              const b = barricades[bIdx];
              const d2 = dist2(z.x, z.z, b.x, b.z);
              if (d2 >= 3.0 * 3.0 && d2 < bestD2) { bestD2 = d2; chTarget = b; }
            }
          }
          if (!chTarget) {
            for (let vIdx = 0; vIdx < vehicles.length; vIdx++) {
              const v = vehicles[vIdx];
              if (v.exploded) continue;
              const d2 = dist2(z.x, z.z, v.x, v.z);
              if (d2 >= 3.5 * 3.5 && d2 < bestD2) { bestD2 = d2; chTarget = v; }
            }
          }
          if (chTarget) {
            const cd = Math.sqrt(bestD2) || 1;
            z.chargeState = 'windup';
            z.chargeTimer = 0.85;
            z.chargeDirX = (chTarget.x - z.x) / cd;
            z.chargeDirZ = (chTarget.z - z.z) / cd;
            z.angle = Math.atan2(z.chargeDirZ, z.chargeDirX);
            tryRoleBark(world, 'charger', 'red', 3, 6.0, null, bb);
            continue;
          }
        }
      }
    }

    // Aullador: emite anillos de onda sonora, sube NoiseGrid y convoca corredores extra
    if (z.type === 'screamer') {
      z.screamTimer = (z.screamTimer || 0) - dt;
      if (z.screamTimer <= 0 && z.z > bounds.minZ + 1.5 && z.x > bounds.minX + 1.5 && z.x < bounds.maxX - 1.5) {
        z.screamTimer = ZOMBIE_TYPES.screamer.screamCooldown || 7.5;
        world.screams.push({
          id: `scr-${world.nextId++}`,
          x: z.x,
          z: z.z,
          radius: 1.0,
          maxRadius: 15.5,
          age: 0,
          maxAge: 1.15,
        });
        addNoise(world, z.x, z.z, 1.0);
        addNoise(world, z.x + 4, z.z, 0.7);
        addNoise(world, z.x - 4, z.z, 0.7);
        addNoise(world, z.x, z.z + 4, 0.7);
        pushEvent(world, 'scream', { x: z.x, z: z.z });
        const summonCount = world.waveIndex >= 3 ? 3 : 2;
        for (let k = 0; k < summonCount && zombies.length < MAX_ZOMBIES - 2; k++) {
          const pt = pickZombieSpawn(world, 'runner');
          spawnZombie(world, 'runner', pt.x, pt.z);
        }
        if (world.screamWarnCooldown <= 0) {
          world.screamWarnCooldown = 9.0;
          pushRadio(world, '¡Aullador convocando corredores extra! Francotiradores, eliminadlo.', 'red');
          const snp = soldiers.find((s) => s.alive && !s.downed && !s.pinnedBy && s.role === 'SNP');
          if (snp) pushBubble(world, snp, pick(BARKS.screamer), 'red', 2.8, 3);
        }
      }
    }

    // Selección de blanco: Bengala -> Soldado de suelo -> Civil -> Torre (siege/climb) -> Tanque -> Medbay -> Puente sur
    let tx = bridgeGoalX;
    let tz = bridgeGoalZ;
    let targetSoldier = null;
    let targetCiv = null;
    let targetDist2 = dist2(z.x, z.z, tx, tz);
    let bestScore = 9999;

    for (let i = 0; i < flares.length; i++) {
      const f = flares[i];
      const d2 = dist2(z.x, z.z, f.x, f.z);
      if (d2 < 16 * 16) {
        const sc = Math.sqrt(d2) * 0.72;
        if (sc < bestScore) { bestScore = sc; tx = f.x; tz = f.z; targetDist2 = d2; }
      }
    }

    for (let i = 0; i < soldiers.length; i++) {
      const s = soldiers[i];
      if (!s.alive || s.isElevated) continue;
      const d2 = dist2(z.x, z.z, s.x, s.z);
      if (d2 < 23 * 23) {
        const sc = Math.sqrt(d2) * (s.downed ? 0.95 : 0.85);
        if (sc < bestScore) {
          bestScore = sc;
          tx = s.x;
          tz = s.z;
          targetSoldier = s;
          targetCiv = null;
          targetDist2 = d2;
        }
      }
    }

    for (let i = 0; i < civilians.length; i++) {
      const c = civilians[i];
      if (!c.alive || c.saved) continue;
      const d2 = dist2(z.x, z.z, c.x, c.z);
      if (d2 < 14 * 14) {
        const sc = Math.sqrt(d2) * 0.9;
        if (sc < bestScore) {
          bestScore = sc;
          tx = c.x;
          tz = c.z;
          targetCiv = c;
          targetSoldier = null;
          targetDist2 = d2;
        }
      }
    }

    // Torres de francotirador cercanas atraen atacantes/escaladores
    for (let i = 0; i < posts.length; i++) {
      const post = posts[i];
      if (post.collapsed) continue;
      const d2 = dist2(z.x, z.z, post.x, post.z);
      const attractR = (z.type === 'runner' || z.type === 'crawler' || z.type === 'brute' || z.type === 'amalgam') ? 14 : 9;
      if (d2 < attractR * attractR) {
        const sc = Math.sqrt(d2) * (z.type === 'brute' || z.type === 'amalgam' ? 0.72 : 0.88);
        if (sc < bestScore) {
          bestScore = sc;
          tx = post.x;
          tz = post.z;
          targetSoldier = null;
          targetCiv = null;
          targetDist2 = d2;
        }
      }
    }

    // Tanque activo atrae a colosos/brutos cercanos
    if (tk && tk.active && (z.type === 'amalgam' || z.type === 'brute' || z.type === 'charger')) {
      const d2 = dist2(z.x, z.z, tk.x, tk.z);
      if (d2 < 18 * 18) {
        const sc = Math.sqrt(d2) * 0.78;
        if (sc < bestScore) {
          bestScore = sc;
          tx = tk.x;
          tz = tk.z;
          targetSoldier = null;
          targetCiv = null;
          targetDist2 = d2;
        }
      }
    }

    // Escupidor: ataque ácido a distancia sobre barricadas o soldados de suelo
    if (z.type === 'spitter') {
      z.spitTimer = (z.spitTimer || 0) - dt;
      if (z.spitTimer <= 0 && z.z > bounds.minZ + 1.5) {
        let spitTarget = null;
        let spitType = 'barricade';
        let bestSpitD2 = spRange2;
        for (let i = 0; i < barricades.length; i++) {
          const b = barricades[i];
          const d2 = dist2(z.x, z.z, b.x, b.z);
          if (d2 >= 5.2 * 5.2 && d2 < bestSpitD2) {
            bestSpitD2 = d2;
            spitTarget = b;
            spitType = 'barricade';
          }
        }
        if (!spitTarget) {
          for (let i = 0; i < soldiers.length; i++) {
            const s = soldiers[i];
            if (!s.alive || s.isElevated) continue;
            const d2 = dist2(z.x, z.z, s.x, s.z);
            if (d2 >= 5.5 * 5.5 && d2 < bestSpitD2) {
              bestSpitD2 = d2;
              spitTarget = s;
              spitType = 'soldier';
            }
          }
        }
        if (spitTarget) {
          const bestSpitD = Math.sqrt(bestSpitD2);
          z.spitTimer = spSpec.spitCooldown || 3.4;
          z.angle = Math.atan2(spitTarget.z - z.z, spitTarget.x - z.x);
          const flightTime = clamp(bestSpitD / 11.5, 0.45, 1.45);
          world.acidProjectiles.push({
            id: `ac-${world.nextId++}`,
            x: z.x,
            y: 1.25,
            z: z.z,
            startX: z.x,
            startZ: z.z,
            targetX: spitTarget.x,
            targetZ: spitTarget.z,
            age: 0,
            maxAge: flightTime,
            arcHeight: 2.2 + bestSpitD * 0.14,
            damage: z.dmg + 4,
            bDmg: z.bDmg + 6,
            targetType: spitType,
          });
          pushEvent(world, 'acid', { x: z.x, z: z.z });
          continue;
        }
      }
    }

    // Lanzador (hurler): arroja escombros parabólicos (world.thrownRocks) contra torres/tanque/soldados/barricadas
    if (z.type === 'hurler') {
      z.hurlTimer = Math.max(0, (z.hurlTimer || 0) - dt);
      if (z.hurlTimer <= 0 && z.z > bounds.minZ + 1.5) {
        let rt = null;
        let rtType = 'soldier';
        let bestHD2 = hRange2;

        // Priorizar torres vivas
        for (let i = 0; i < posts.length; i++) {
          const post = posts[i];
          if (post.collapsed) continue;
          const d2 = dist2(z.x, z.z, post.x, post.z);
          if (d2 >= 6.5 * 6.5 && d2 < bestHD2) {
            bestHD2 = d2;
            rt = post;
            rtType = 'tower';
          }
        }
        if (!rt && tk && tk.active) {
          const d2 = dist2(z.x, z.z, tk.x, tk.z);
          if (d2 >= 6.5 * 6.5 && d2 < bestHD2) {
            bestHD2 = d2;
            rt = tk;
            rtType = 'tank';
          }
        }
        if (!rt) {
          for (let i = 0; i < soldiers.length; i++) {
            const s = soldiers[i];
            if (!s.alive || s.isElevated) continue;
            const d2 = dist2(z.x, z.z, s.x, s.z);
            if (d2 >= 6.5 * 6.5 && d2 < bestHD2) {
              bestHD2 = d2;
              rt = s;
              rtType = 'soldier';
            }
          }
        }
        if (!rt) {
          for (let i = 0; i < barricades.length; i++) {
            const b = barricades[i];
            const d2 = dist2(z.x, z.z, b.x, b.z);
            if (d2 >= 6.5 * 6.5 && d2 < bestHD2) {
              bestHD2 = d2;
              rt = b;
              rtType = 'barricade';
            }
          }
        }
        if (rt) {
          const hd = Math.sqrt(bestHD2) || 1;
          z.hurlTimer = hSpec.hurlCooldown || 4.2;
          z.angle = Math.atan2(rt.z - z.z, rt.x - z.x);
          world.thrownRocks = world.thrownRocks || [];
          const flightTime = clamp(hd / 10.5, 0.78, 1.95);
          world.thrownRocks.push({
            id: `rk-${world.nextId++}`,
            x: z.x,
            y: 1.65,
            z: z.z,
            startX: z.x,
            startY: 1.65,
            startZ: z.z,
            targetX: rt.x,
            targetZ: rt.z,
            age: 0,
            maxAge: flightTime,
            arcHeight: 4.2 + hd * 0.16,
            radius: 3.3,
            damage: (z.dmg || 20) + 6,
            bDmg: (z.bDmg || 28) + 8,
            rot: Math.random() * Math.PI * 2,
            targetType: rtType,
          });
          tryRoleBark(world, 'hurler', 'amber', 2, 7.5, null, bb);
          continue;
        }
      }
    }

    // Atractivo del mapa acústico (NoiseGrid con NOISE_DIRS hoisted)
    if (!targetSoldier && !targetCiv && world.noisePeak > 0.2 && z.z < 12) {
      let bestN = sampleNoise(world, z.x, z.z);
      let nx = tx;
      let nz = tz;
      for (let i = 0; i < NOISE_DIRS.length; i++) {
        const dx = NOISE_DIRS[i][0];
        const dz = NOISE_DIRS[i][1];
        const n = sampleNoise(world, z.x + dx, z.z + dz);
        if (n > bestN + 0.14) {
          bestN = n;
          nx = z.x + dx;
          nz = z.z + dz;
        }
      }
      if (bestN > 0.25 && (nx !== tx || nz !== tz)) {
        tx = nx;
        tz = nz;
        targetDist2 = dist2(z.x, z.z, tx, tz);
      }
    }

    // Asedio / escalada de torres de francotirador (runner, crawler y ratita)
    let handledTower = false;
    for (let i = 0; i < posts.length; i++) {
      const post = posts[i];
      if (post.collapsed) continue;
      const pd2 = dist2(z.x, z.z, post.x, post.z);
      const maxClimb = z.type === 'rat' ? 4 : 3;
      if ((z.type === 'runner' || z.type === 'crawler' || z.type === 'rat') && pd2 < 3.0 * 3.0 && (climbersByPost[post.id] || 0) < maxClimb) {
        z.climbing = true;
        z.climbPostId = post.id;
        z.climbProgress = 0;
        z.y = 0;
        climbersByPost[post.id] = (climbersByPost[post.id] || 0) + 1;
        tryRoleBark(world, 'towerClimb', 'red', 3, 6.0, 'SNP', bb);
        handledTower = true;
        break;
      }
      if (
        (z.type === 'walker' || z.type === 'brute' || z.type === 'charger' || z.type === 'amalgam' || z.type === 'hazmat') &&
        pd2 < 3.4 * 3.4
      ) {
        z.angle = Math.atan2(post.z - z.z, post.x - z.x);
        if (z.attackTimer <= 0) {
          z.attackTimer = 0.82;
          const mult = z.type === 'amalgam' ? 1.55 : (z.type === 'brute' ? 1.25 : 0.78);
          post.hp = Math.max(0, (post.hp ?? post.maxHp ?? 340) - z.bDmg * mult);
          post.shake = 0.25;
          pushEvent(world, 'towerHit', { id: post.id, x: post.x, z: post.z });
          tryRoleBark(world, 'towerHit', 'amber', 3, 6.0, 'SNP', bb);
          if (post.hp <= 0) triggerTowerCollapseWithFall(world, post);
        }
        handledTower = true;
        break;
      }
    }
    if (handledTower) continue;

    // Atacar puesto médico cercano
    let hitMedbay = false;
    for (let i = 0; i < medbays.length; i++) {
      const m = medbays[i];
      if (m.hp !== undefined && m.hp <= 0) continue;
      if (dist2(z.x, z.z, m.x, m.z) < 2.2 * 2.2) {
        z.angle = Math.atan2(m.z - z.z, m.x - z.x);
        if (z.attackTimer <= 0) {
          z.attackTimer = z.type === 'rat' ? 0.55 : 0.88;
          if (m.hp !== undefined) {
            m.hp = Math.max(0, m.hp - z.bDmg * 0.9);
            m.damageFlash = 0.18;
          }
          pushEvent(world, 'hit', { x: m.x, z: m.z, metal: true });
        }
        hitMedbay = true;
        break;
      }
    }
    if (hitMedbay) continue;

    // Atacar tanque activo en cuerpo a cuerpo
    if (tk && tk.active && dist2(z.x, z.z, tk.x, tk.z) < 3.3 * 3.3) {
      z.angle = Math.atan2(tk.z - z.z, tk.x - z.x);
      if (z.attackTimer <= 0) {
        z.attackTimer = 0.9;
        const tDmg = z.type === 'amalgam' ? 32 : (z.type === 'brute' || z.type === 'charger' ? 18 : 6);
        damageTank(world, tDmg);
      }
      continue;
    }

    // Salto/placaje (pounce): runner, crawler, charger y walker (20%) entre 2.1..5.3m con LoS
    if (
      (z.type === 'runner' || z.type === 'crawler' || z.type === 'charger' || z.type === 'walker') &&
      !z.vaulting &&
      (z.pounceCooldown || 0) <= 0 &&
      (z.type !== 'charger' || !z.chargeState || z.chargeState === 'none') &&
      targetSoldier &&
      targetSoldier.alive &&
      !targetSoldier.isElevated &&
      !targetSoldier.downed &&
      !targetSoldier.pinnedBy &&
      targetDist2 >= 2.1 * 2.1 &&
      targetDist2 <= 5.3 * 5.3 &&
      hasLineOfSight(world, z.x, z.z, targetSoldier.x, targetSoldier.z) &&
      !isBlockedByTallWall(world, z.x, z.z, targetSoldier.x, targetSoldier.z)
    ) {
      if (z.type === 'walker' && Math.random() >= 0.20) {
        z.pounceCooldown = 2.0;
      } else {
        z.pouncing = true;
        z.pounceTimer = 0;
        z.pounceDur = 0.42;
        z.pounceStartX = z.x;
        z.pounceStartZ = z.z;
        z.pounceTargetId = targetSoldier.id;
        z.pounceCooldown = 6.5;
        z.angle = Math.atan2(targetSoldier.z - z.z, targetSoldier.x - z.x);
        continue;
      }
    }

    // Progreso de salto (vault) activo sobre barricada o muro de hormigón
    if (z.vaulting) {
      z.vaultTimer = (z.vaultTimer || 0) + dt;
      const vt = clamp(z.vaultTimer / (z.vaultDur || 0.45), 0, 1);
      z.y = Math.sin(vt * Math.PI) * (z.vaultHeight || 1.08);
      if (vt >= 1) {
        z.vaulting = false;
        z.y = 0;
      }
    }

    // Barricada enfrente: runner/crawler saltan sacos; ratita salta sacos, hormigón Y búnker; resto golpea y se detiene
    let hitBarIdx = -1;
    let canVaultBar = null;
    for (let i = 0; i < barricades.length; i++) {
      const b = barricades[i];
      if (b.hp <= 0) continue;
      const pt = closestBarricadePoint2(b, z.x, z.z);
      if (pt.d2 < 1.55 * 1.55) {
        const isConc = isHeavyBarricade(b);
        const agile = (z.type === 'rat') || (!isConc && (z.type === 'runner' || z.type === 'crawler'));
        if (agile) {
          canVaultBar = b;
          break;
        }
        hitBarIdx = i;
        break;
      }
    }
    if (canVaultBar && !z.vaulting) {
      z.vaulting = true;
      z.vaultTimer = 0;
      z.vaultDur = z.type === 'rat' ? 0.36 : 0.48;
      z.vaultHeight = isHeavyBarricade(canVaultBar) ? 1.38 : 1.08;
      z.y = 0.25;
    }
    if (hitBarIdx >= 0 && !z.vaulting) {
      const hitBar = barricades[hitBarIdx];
      z.angle = Math.atan2(hitBar.z - z.z, hitBar.x - z.x);
      if (z.attackTimer <= 0) {
        z.attackTimer = 0.72;
        hitBar.hp -= z.bDmg;
        if (hitBar.hp <= 0) {
          barricades.splice(hitBarIdx, 1);
          pushEvent(world, 'break', { x: hitBar.x, z: hitBar.z });
          const sgt = soldiers.find((s) => s.alive && !s.downed && !s.pinnedBy);
          if (sgt) pushBubble(world, sgt, '¡ROMPEN LA BARRICADA!', 'red', 2.4, 3);
        }
      }
      continue;
    }

    // Atacar generador si pasa cerca en nivel 3+
    if (world.power.online && world.waveIndex >= 2 && dist2(z.x, z.z, gen.x, gen.z) < 3.0 * 3.0) {
      if (z.attackTimer <= 0) {
        z.attackTimer = 0.9;
        world.power.hp = Math.max(0, world.power.hp - z.bDmg * 0.8);
        if (world.power.hp <= 0) {
          world.power.online = false;
          pushRadio(world, '¡El generador ha caído! Apagón total.', 'red');
          pushEvent(world, 'blackout', {});
        }
      }
      continue;
    }

    // Destrucción ocasional de cristales de fachada por brute / hurler (throttle global sin spam)
    if (meta.windowBreakCooldown <= 0 && (z.type === 'brute' || z.type === 'hurler')) {
      for (let bi = 0; bi < buildings.length; bi++) {
        const b = buildings[bi];
        if (Math.abs(b.cx) > 38 || Math.abs(b.cz) > 38) continue;
        const hw = b.w * 0.5;
        const hd = b.d * 0.5;
        const wx = clamp(z.x, b.cx - hw, b.cx + hw);
        const wz = clamp(z.z, b.cz - hd, b.cz + hd);
        if (dist2(z.x, z.z, wx, wz) < 3.2 * 3.2) {
          meta.windowBreakCooldown = randRange(5.0, 8.5);
          spawnDebrisBurst(world, wx, wz, 10, 0.72, [0x9bd6ff, 0xdcf4ff, 0x6ba0c4, 0x3b4856]);
          pushEvent(world, 'windowBreak', { x: wx, y: randRange(2.8, 5.2), z: wz, buildingId: b.id });
          addNoise(world, wx, wz, 0.25);
          tryRoleBark(world, 'windowBreak', 'white', 1, 10.0, null, bb);
          break;
        }
      }
    }

    // Atacar soldado o civil al alcance cuerpo a cuerpo (reutiliza targetDist2)
    if (targetSoldier && targetDist2 < 1.55 * 1.55) {
      z.angle = Math.atan2(targetSoldier.z - z.z, targetSoldier.x - z.x);
      if (z.attackTimer <= 0) {
        z.attackTimer = z.type === 'rat' ? 0.52 : 0.78;
        pushEvent(world, 'maul', { x: z.x, z: z.z });
        applyDamageToSoldier(world, targetSoldier, z.dmg, {
          ranged: false,
          suppression: z.type === 'amalgam' ? 0.48 : 0.18,
          dx: Math.cos(z.angle),
          dz: Math.sin(z.angle),
        });
      }
      continue;
    }

    if (targetCiv && targetDist2 < 1.5 * 1.5) {
      if (z.attackTimer <= 0) {
        z.attackTimer = z.type === 'rat' ? 0.6 : 0.9;
        pushEvent(world, 'maul', { x: z.x, z: z.z });
        turnCivilianIntoRunner(world, targetCiv, bb);
      }
      continue;
    }

    // Interacción con vehículos: escalar capós (runner/crawler/rat) y dañar/volcar coches
    let onVehicleHood = false;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const vRad = v._colRad ?? (v._colRad = (v.w && v.d) ? Math.min(2.35, (v.w + v.d) * 0.25) : 1.65);
      const vd2 = dist2(z.x, z.z, v.x, v.z);
      if (vd2 < (vRad + 1.05) * (vRad + 1.05)) {
        if (!v.burning && (z.type === 'runner' || z.type === 'crawler' || z.type === 'rat')) {
          onVehicleHood = true;
        }
        if (!v.exploded && z.attackTimer <= 0) {
          if (z.type === 'amalgam' || z.type === 'brute' || z.type === 'charger') {
            z.attackTimer = 0.88;
            damageVehicle(world, v, z.bDmg * 1.3);
          } else if (Math.random() < 0.28) {
            z.attackTimer = 1.0;
            damageVehicle(world, v, z.bDmg * 0.65);
          }
        }
        break;
      }
    }
    if (!z.vaulting) {
      if (onVehicleHood) {
        z.y = Math.min(1.1, (z.y || 0) + dt * 4.5);
      } else if (z.type === 'rat') {
        // Ratita zombi: rebote continuo de saltitos sobre el asfalto
        z.y = Math.max(0, Math.abs(Math.sin(z.walkPhase * 1.45)) * 0.72);
      } else if ((z.y || 0) > 0) {
        z.y = Math.max(0, (z.y || 0) - dt * 3.8);
      }
    }

    // Movimiento guiado hacia el objetivo (zigzag errático para ratita)
    if (targetDist2 > 0.25 * 0.25) {
      const d = Math.sqrt(targetDist2);
      let mx = (tx - z.x) / d;
      let mz = (tz - z.z) / d;
      if (z.type === 'rat') {
        const zig = Math.sin(z.walkPhase * 1.1 + (z.numId || 0) * 1.7) * 0.58;
        const rx = mx - mz * zig;
        const rz = mz + mx * zig;
        const rl = Math.hypot(rx, rz) || 1;
        mx = rx / rl;
        mz = rz / rl;
      }
      z.x += mx * z.speed * slowMult * dt;
      z.z += mz * z.speed * slowMult * dt;
      z.angle = Math.atan2(mz, mx);
    }

    // Daño al puente de evacuación sur
    const brMinZ = bridge.minZ ?? 31.0;
    const brHalfW = (Math.abs((bridge.maxX ?? 9.5) - (bridge.minX ?? -9.5)) * 0.5) + 1.0;
    if (z.z > brMinZ + 0.8 && Math.abs(z.x - bridgeGoalX) < brHalfW) {
      if (z.attackTimer <= 0) {
        z.attackTimer = 1.0;
        const bHit = z.type === 'amalgam' ? 16 : (z.type === 'brute' || z.type === 'charger' ? 9 : 3);
        world.bridgeHp = Math.max(0, world.bridgeHp - bHit);
        world.cameraShake = Math.min(0.6, world.cameraShake + 0.15);
      }
    }

    // Separación sólida usando rejilla espacial dinámica (O(1) vecinos cercanos)
    const gx = clamp(Math.floor((z.x - sepGrid.minX) / sepGrid.cellX), 0, SEP_RES - 1);
    const gz = clamp(Math.floor((z.z - sepGrid.minZ) / sepGrid.cellZ), 0, SEP_RES - 1);
    const cell = sepBuckets[gz * SEP_RES + gx];
    let checked = 0;
    for (let i = 0; i < cell.length && checked < 6; i++) {
      const o = cell[i];
      if (o.id === z.id || !o.alive || o.climbing) continue;
      checked++;
      const dx = z.x - o.x;
      const dz = z.z - o.z;
      const d2 = dx * dx + dz * dz;
      const minD = 0.95 * (z.scale + o.scale) * 0.5;
      if (d2 < minD * minD && d2 > 0.0001) {
        const dd = Math.sqrt(d2);
        const push = (minD - dd) * 0.34;
        z.x += (dx / dd) * push;
        z.z += (dz / dd) * push;
      }
    }

    resolveObstaclePush(world, z, 0.42 * z.scale);
  }
}

function moveTowardsSimple(entity, tx, tz, speed, dt, stopRadius = 0.6) {
  const dx = tx - entity.x;
  const dz = tz - entity.z;
  const d = Math.hypot(dx, dz);
  if (d <= stopRadius) return false;
  const step = Math.min(d, speed * dt);
  entity.x += (dx / d) * step;
  entity.z += (dz / d) * step;
  entity.angle = Math.atan2(dz, dx);
  return true;
}

export function getNoiseGridSize() {
  return NOISE_RES;
}
