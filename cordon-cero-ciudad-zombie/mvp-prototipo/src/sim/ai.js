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
} from './soldierBrain.js';

// Rejilla espacial reutilizable para separación fluida de hasta 320 zombis (O(N), sin GC)
const SEP_RES = 14;
const SEP_CELL = 6.0;
const SEP_OFFSET = 42.0;
const sepBuckets = Array.from({ length: SEP_RES * SEP_RES }, () => []);

// Direcciones de muestreo acústico reutilizables (sin alocaciones en updateZombies)
const NOISE_DIRS = [[0, 6], [6, 0], [-6, 0], [5, 5], [-5, 5]];

// Metadatos efímeros por mundo (WeakMap para no ensuciar world/clonado/ensureFinite)
const aiMetaCache = new WeakMap();
function getAiMeta(world) {
  let m = aiMetaCache.get(world);
  if (!m) {
    m = { lastTime: -999, fusionScanTimer: 1.2, barks: Object.create(null) };
    aiMetaCache.set(world, m);
  }
  if (world.time < m.lastTime) {
    m.fusionScanTimer = 1.2;
    m.barks = Object.create(null);
  }
  m.lastTime = world.time;
  return m;
}

function tryRoleBark(world, key, tone = 'amber', prio = 2, cooldown = 6.5, role = null, bb = null) {
  const meta = getAiMeta(world);
  const last = meta.barks[key] ?? -99;
  if ((world.time - last) < cooldown) return false;
  let speaker = null;
  if (role) speaker = world.soldiers.find((s) => s.alive && !s.downed && s.role === role);
  if (!speaker) speaker = world.soldiers.find((s) => s.alive && !s.downed && !s.isElevated) || world.soldiers.find((s) => s.alive && !s.downed);
  if (!speaker) return false;
  const ok = tryContextualBark(world, speaker, key, tone, 2.5, prio, bb, 1.8);
  if (ok) meta.barks[key] = world.time;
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

function applyDamageToSoldier(world, s, rawDmg, opts = {}) {
  if (!s || !s.alive || s.downed || !Number.isFinite(rawDmg) || rawDmg <= 0) return;
  const { ranged = false, stun = 0, suppression = 0, radioMsg = null, blood = true, dx = 0, dz = 0 } = opts;
  const posture = s.posture || 'stand';
  const postureMult = ranged
    ? (posture === 'prone' ? 0.48 : (posture === 'crouch' ? 0.72 : 1.0))
    : 1.0;
  const coverMult = s.inCover ? (ranged ? 0.78 : 0.65) : 1.0;
  const finalDmg = rawDmg * postureMult * coverMult;
  s.hp = Math.max(0, s.hp - finalDmg);
  s.hitFlash = 0.22;
  s.stress = clamp((s.stress || 0) + (ranged ? 0.08 : 0.14), 0, 1);
  if (suppression > 0) {
    s.suppression = clamp((s.suppression || 0) + suppression, 0, 1);
  }
  if (stun > 0) {
    s.stunTimer = Math.max(s.stunTimer || 0, stun);
    s.posture = 'prone';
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
    s.bleedTimer = 26;
    if (world.tank && world.tank.repairBy === s.id) world.tank.repairBy = null;
    clearAimTarget(s);
    pushBubble(world, s, pick(BARKS.downed), 'red', 3.4, 4);
    pushRadio(world, radioMsg || `¡${s.name} ha caído! Necesita médico.`, 'red');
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
    if (zm.hp <= 0) killZombie(world, zm, null);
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
  for (let i = 0; i < sepBuckets.length; i++) sepBuckets[i].length = 0;
  const zombies = world.zombies;
  for (let i = 0; i < zombies.length; i++) {
    const z = zombies[i];
    if (!z.alive) continue;
    const gx = clamp(Math.floor((z.x + SEP_OFFSET) / SEP_CELL), 0, SEP_RES - 1);
    const gz = clamp(Math.floor((z.z + SEP_OFFSET) / SEP_CELL), 0, SEP_RES - 1);
    sepBuckets[gz * SEP_RES + gx].push(z);
  }
}

function countNearZombiesGrid(x, z, r2) {
  const cgx = clamp(Math.floor((x + SEP_OFFSET) / SEP_CELL), 0, SEP_RES - 1);
  const cgz = clamp(Math.floor((z + SEP_OFFSET) / SEP_CELL), 0, SEP_RES - 1);
  const gx0 = cgx > 0 ? cgx - 1 : 0;
  const gx1 = cgx < SEP_RES - 1 ? cgx + 1 : SEP_RES - 1;
  const gz0 = cgz > 0 ? cgz - 1 : 0;
  const gz1 = cgz < SEP_RES - 1 ? cgz + 1 : SEP_RES - 1;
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

  // Proyectiles ácidos del Escupidor y rocas del Lanzador
  updateAcidProjectiles(world, dt);
  updateThrownRocks(world, dt);
  updateTankShells(world, dt);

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

  // Poblar rejilla espacial y pizarra táctica ANTES de convoy, tanque y soldados
  populateSepBuckets(world);
  const bb = buildSquadBlackboard(world, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);

  // Interpolación de vuelcos y daño por fuego de vehículos
  updateVehicles(world, dt);

  // Camión de suministros artillado
  updateSupplyTruck(world, dt, bb);

  // Tanque autónomo CENTAURO-1
  updateTank(world, dt, bb);

  // Helicóptero de extracción
  updateHelicopter(world, dt);

  // IA Autónoma de soldados (incluyendo HVY, PYRO, EXO y francotiradores elevados)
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

  // Civiles evacuables
  updateCivilians(world, dt);

  // Horda zombi (10 arquetipos + asedio de torres + escalada + vehículos + NoiseGrid)
  updateZombies(world, dt, bb);

  // Fusión dinámica de hordas en colosos Amalgama
  updateZombieFusion(world, dt, bb);

  // Compactar muertos in-place (sin GC)
  {
    let write = 0;
    const zs = world.zombies;
    for (let i = 0; i < zs.length; i++) {
      const z = zs[i];
      if (z.alive) zs[write++] = z;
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
    // Ignorar zombis lejanos usando sepBuckets 3x3
    const gx0 = clamp(Math.floor((v.x - rad + SEP_OFFSET) / SEP_CELL), 0, SEP_RES - 1);
    const gx1 = clamp(Math.floor((v.x + rad + SEP_OFFSET) / SEP_CELL), 0, SEP_RES - 1);
    const gz0 = clamp(Math.floor((v.z - rad + SEP_OFFSET) / SEP_CELL), 0, SEP_RES - 1);
    const gz1 = clamp(Math.floor((v.z + rad + SEP_OFFSET) / SEP_CELL), 0, SEP_RES - 1);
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

  // Bocas de metro abiertas generan corredores y rastreros periódicos
  for (let i = 0; i < world.grates.length; i++) {
    const g = world.grates[i];
    if (!g.open) continue;
    g.spawnTimer -= dt;
    if (g.spawnTimer <= 0 && world.phase !== 'prep') {
      g.spawnTimer = world.phase === 'extraction' ? 4.8 : 7.2;
      const roll = Math.random();
      const t = roll < 0.52 ? 'runner' : (roll < 0.8 ? 'crawler' : 'walker');
      spawnZombie(world, t, g.x + randRange(-1, 1), g.z + randRange(-1, 1));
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
          if (s.alive && s.downed) {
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
  if (type === 'runner' || type === 'crawler') {
    let openCount = 0;
    for (let i = 0; i < world.grates.length; i++) {
      if (world.grates[i].open) openCount++;
    }
    if (openCount > 0 && Math.random() < 0.42) {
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
  const r = Math.random();
  if (r < 0.56) {
    return { x: randRange(-9.5, 9.5), z: randRange(-36.5, -31.8) };
  }
  if (r < 0.78) {
    return { x: randRange(-36.5, -32.2), z: randRange(-6.2, 6.2) };
  }
  return { x: randRange(32.2, 36.5), z: randRange(-6.2, 6.2) };
}

function updateSupplyTruck(world, dt, bb) {
  const tr = world.truck;
  if (!tr.active) return;
  tr.muzzleTimer = Math.max(0, (tr.muzzleTimer || 0) - dt);
  tr.fireCooldown = Math.max(0, (tr.fireCooldown || 0) - dt);

  if (tr.phase === 'in') {
    const dz = KEY_LOCATIONS.truckStop.z - tr.z;
    if (Math.abs(dz) < 0.6) {
      tr.phase = 'unload';
      tr.timer = 2.6;
    } else {
      tr.z += Math.sign(dz) * tr.speed * dt;
    }
  } else if (tr.phase === 'unload') {
    tr.timer -= dt;
    if (tr.timer <= 0) {
      for (let i = 0; i < tr.crates; i++) {
        spawnCrate(world, KEY_LOCATIONS.fobDepot.x - 1.5 + i * 1.1, KEY_LOCATIONS.fobDepot.z - 0.5);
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
    }
  } else if (tr.phase === 'out') {
    tr.z += tr.speed * dt;
    if (tr.z >= KEY_LOCATIONS.truckExit.z) {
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
      if (target.hp <= 0) killZombie(world, target, null);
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
  let desiredAng = Math.atan2(dz, dx);

  // Evitar edificios y coches en llamas con muestreo frontal/lateral simple
  const spd = tk.speed || 5.2;
  const probeDist = 3.2;
  const candAngles = [0, 0.55, -0.55, 1.1, -1.1];
  for (let i = 0; i < candAngles.length; i++) {
    const a = desiredAng + candAngles[i];
    const px = tk.x + Math.cos(a) * probeDist;
    const pz = tk.z + Math.sin(a) * probeDist;
    if (Math.abs(px) > 30 || pz < -28 || pz > 26.5) continue;
    if (isInsideBuilding(world, px, pz, 2.0)) continue;
    let blocked = false;
    for (let vIdx = 0; vIdx < world.vehicles.length; vIdx++) {
      const v = world.vehicles[vIdx];
      if (!v.burning) continue;
      if (dist2(px, pz, v.x, v.z) < 4.2 * 4.2) { blocked = true; break; }
    }
    if (!blocked) { desiredAng = a; break; }
  }

  const diff = wrapAngleDiff(desiredAng, tk.angle || -Math.PI / 2);
  tk.angle = (tk.angle || -Math.PI / 2) + clamp(diff, -dt * 1.9, dt * 1.9);
  const step = Math.min(d, spd * dt * (Math.abs(diff) < 0.8 ? 1.0 : 0.45));
  tk.x += Math.cos(tk.angle) * step;
  tk.z += Math.sin(tk.angle) * step;
  tk.x = clamp(tk.x, -26, 26);
  tk.z = clamp(tk.z, -24, 42);
  if (tk.z < 26.2) resolveObstaclePush(world, tk, 1.8);
  return true;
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

  if (tk.arriving) {
    tk.state = 'Desplegando';
    const d = Math.hypot(0 - tk.x, 10.5 - tk.z);
    if (d < 0.9) {
      tk.arriving = false;
      tk.state = 'Operativo';
      pushEvent(world, 'tankDeploy', { x: tk.x, z: tk.z });
      pushRadio(world, '¡CENTAURO-1 en posición central! Fuego HE autorizado.', 'cyan');
      tryRoleBark(world, 'tankArrived', 'cyan', 3, 2.0, 'SGT', bb);
    } else {
      const step = Math.min(d, (tk.speed || 5.2) * dt);
      const dx = (0 - tk.x) / d;
      const dz = (10.5 - tk.z) / d;
      tk.x += dx * step;
      tk.z += dz * step;
      tk.angle = Math.atan2(dz, dx);
      tk.turretAngle = -Math.PI / 2;
    }
  } else {
    // Punto de escolta dinámico entre la amenaza principal / foco y el centro de escuadra
    const focus = bb && bb.focusTargetObj && bb.focusTargetObj.alive ? bb.focusTargetObj : null;
    const tx = focus ? focus.x : (bb ? bb.threatX : 0);
    const tz = focus ? focus.z : (bb ? bb.threatZ : -14);
    tk.goalX = clamp(tx * 0.55, -11.0, 11.0);
    tk.goalZ = clamp(tz < 4 ? 6.5 : Math.min(14.5, tz + 4.5), 2.5, 14.5);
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
            if (zm.hp <= 0) killZombie(world, zm, null);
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
      if (mgTarget.hp <= 0) killZombie(world, mgTarget, null);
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

function updateCivilians(world, dt) {
  for (let i = 0; i < world.civilians.length; i++) {
    const c = world.civilians[i];
    if (!c.alive || c.saved) continue;
    c.walkPhase += dt * 6;
    if (!c.escorted) {
      let rescuer = null;
      for (let j = 0; j < world.soldiers.length; j++) {
        const s = world.soldiers[j];
        if (s.alive && !s.downed && !s.isElevated && dist2(s.x, s.z, c.x, c.z) < 6.0 * 6.0) {
          rescuer = s;
          break;
        }
      }
      if (rescuer) {
        c.escorted = true;
        pushBubble(world, rescuer, '¡Civiles conmigo, al puente!', 'cyan', 2.4, 2);
      }
    } else {
      const tx = c.z > 20 ? 0 : Math.sign(c.x || 1) * 4.5;
      const tz = c.z > 20 ? 35 : 22;
      const d = dist(c.x, c.z, tx, tz);
      if (d > 0.3) {
        c.x += ((tx - c.x) / d) * 3.8 * dt;
        c.z += ((tz - c.z) / d) * 3.8 * dt;
      }
      resolveObstaclePush(world, c, 0.4);
      if (c.z > 30.5) {
        c.saved = true;
        world.civsSaved++;
        world.supplies += 40;
        pushRadio(world, 'Civil evacuado por el puente sur (+40 suministro).', 'cyan');
        pushEvent(world, 'civ', {});
      }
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

  // Asegurar altura elevada constante para francotiradores en azotea/balcón
  s.y = s.isElevated ? (s.homeY ?? 4.5) : 0;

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

  // Estado herido / caído
  if (s.downed) {
    clearAimTarget(s);
    s.posture = 'prone';
    s.coverSlotId = null;
    s.intent = null;
    s.intentGoalX = null;
    s.intentGoalZ = null;
    if (world.tank && world.tank.repairBy === s.id) world.tank.repairBy = null;
    if (s.order && s.order.type === 'reloadTurret') {
      const tur = findById(world.turrets, s.order.targetId);
      if (tur && tur.reloadingBy === s.id) tur.reloadingBy = null;
      s.carryingCrate = false;
      s.order = null;
    }
    s.bleedTimer -= dt;
    s.bpm = clamp(148 + Math.sin(world.time * 4) * 14, 130, 178);
    s.state = `HERIDO ${Math.ceil(s.bleedTimer)}s`;
    if (s.bleedTimer <= 0) {
      s.alive = false;
      pushRadio(world, `${s.name} ha caído en combate.`, 'red');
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
  if (s.ammo < s.maxAmmo * 0.2) stressDelta += 0.042;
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

  // Recarga en curso (incluye recarga en azotea para francotiradores elevados)
  if (s.reloadTimer > 0) {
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

  // Cerebro autónomo 3 capas (blackboard + utility AI + hysteresis + postura)
  evaluateSoldierBrain(world, s, dt, bb);

  // Multiplicador de velocidad según postura
  const postureSpeed = s.posture === 'prone' ? 0.52 : (s.posture === 'crouch' ? 0.85 : 1.0);
  const effSpeed = s.speed * postureSpeed;

  // Ejecutar orden activa con navegación urbana + context steering
  let moving = false;
  let busy = false;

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
        : steerSoldierTowards(world, s, tx, tz, effSpeed, dt, 0.55, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
      s.state = moving ? 'Avanzando' : (s.isElevated ? 'Nido elevado' : 'En posición');
      if (!moving) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      }
    } else if (o.type === 'cover') {
      moving = steerSoldierTowards(world, s, o.x, o.z, effSpeed, dt, 0.65, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
      s.state = moving ? (o.isFlank ? 'Flanqueando' : 'Tomando cobertura') : (o.isFlank ? 'Flanqueando' : 'En cobertura');
      if (!moving) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      }
    } else if (o.type === 'retreat') {
      moving = steerSoldierTowards(world, s, o.x, o.z, s.speed * 1.08, dt, 0.75, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
      s.state = 'Repliegue';
      if (!moving) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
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
        moving = steerSoldierTowards(world, s, cv.x, cv.z, effSpeed * 1.08, dt, 3.8, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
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
        const gx = clamp(cv.x + (vx / vl) * 2.8, -33, 33);
        const gz = clamp(cv.z + (vz / vl) * 2.8, -32, 26.2);
        s.intentGoalX = gx;
        s.intentGoalZ = gz;
        moving = steerSoldierTowards(world, s, gx, gz, effSpeed * 1.02, dt, 1.0, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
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
        moving = steerSoldierTowards(world, s, o.x, o.z, s.speed, dt, 0.9, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
        s.state = 'Cubriendo aliado';
      }
    } else if (o.type === 'revive') {
      const target = findById(world.soldiers, o.targetId);
      if (!target || !target.alive || !target.downed) {
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      } else {
        s.intentGoalX = target.x;
        s.intentGoalZ = target.z;
        moving = steerSoldierTowards(world, s, target.x, target.z, s.speed * 1.1, dt, 1.5, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
        s.state = moving ? 'A rescate' : 'Estabilizando';
        if (!moving) {
          busy = true;
          target.bleedTimer = Math.min(28, target.bleedTimer + dt * 4);
          if (Math.random() < dt * (s.role === 'MED' ? 0.72 : 0.38)) {
            target.downed = false;
            target.hp = Math.round(target.maxHp * 0.65);
            target.stress = 0.42;
            s.revives++;
            pushEvent(world, 'civ', { x: target.x, z: target.z });
            pushBubble(world, target, pick(BARKS.revived), 'cyan', 2.4, 2);
            s.order = null;
            s.intentGoalX = null;
            s.intentGoalZ = null;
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
        moving = steerSoldierTowards(world, s, g.x, g.z + 1.4, s.speed, dt, 1.6, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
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
        moving = steerSoldierTowards(world, s, KEY_LOCATIONS.generator.x + 1.5, KEY_LOCATIONS.generator.z, s.speed, dt, 1.8, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
        s.state = moving ? 'A generador' : 'Reparando red';
        if (!moving) {
          busy = true;
          world.power.hp = Math.min(100, world.power.hp + dt * (s.role === 'ING' ? 26 : 12));
          if (Math.random() < 0.55) {
            world.weldSparks.push({ x: KEY_LOCATIONS.generator.x, z: KEY_LOCATIONS.generator.z, life: 0.25 });
            pushEvent(world, 'weld', { x: KEY_LOCATIONS.generator.x, z: KEY_LOCATIONS.generator.z });
          }
          if (world.power.hp >= 100) {
            world.power.online = true;
            world.powerRestores++;
            pushEvent(world, 'deploy', { x: KEY_LOCATIONS.generator.x, z: KEY_LOCATIONS.generator.z });
            s.welds++;
            pushBubble(world, s, pick(BARKS.powerFixed), 'cyan', 2.8, 3);
            pushRadio(world, 'Red eléctrica del Sector 04 restaurada.', 'cyan');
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
        moving = steerSoldierTowards(world, s, post.x, post.z + 2.2, s.speed, dt, 2.8, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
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
        moving = steerSoldierTowards(world, s, tk.x, tk.z, s.speed, dt, 3.6, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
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
        moving = steerSoldierTowards(world, s, b.x, b.z + 1.1, s.speed, dt, 1.8, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
        s.state = moving ? 'A obra' : 'Fortificando';
        if (!moving) {
          busy = true;
          const spd = s.role === 'ING' ? 0.52 : 0.25;
          b.built = Math.min(1, b.built + dt * spd);
          b.hp = Math.min(b.maxHp, b.hp + dt * (s.role === 'ING' ? 42 : 20));
          if (b.built >= 1 && b.hp >= b.maxHp) {
            s.welds++;
            pushEvent(world, 'reload', { x: b.x, z: b.z });
            if (s.barkCooldown <= 0) {
              pushBubble(world, s, pick(BARKS.barricade), 'white', 1.8, 1);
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
          moving = steerSoldierTowards(world, s, KEY_LOCATIONS.fobDepot.x, KEY_LOCATIONS.fobDepot.z, s.speed, dt, 2.2, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
          s.state = 'Por munición';
          if (!moving) s.carryingCrate = true;
        } else {
          moving = steerSoldierTowards(world, s, cr.x, cr.z, s.speed, dt, 1.4, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
          s.state = 'Recogiendo caja';
          if (!moving) {
            s.carryingCrate = true;
            const cIdx = world.cratesOnGround.indexOf(cr);
            if (cIdx >= 0) world.cratesOnGround.splice(cIdx, 1);
          }
        }
      } else {
        moving = steerSoldierTowards(world, s, tur.x, tur.z + 0.9, s.speed * 0.8, dt, 1.6, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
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
    } else if (o.type === 'resupplySelf') {
      moving = steerSoldierTowards(world, s, KEY_LOCATIONS.fobDepot.x - 1.5, KEY_LOCATIONS.fobDepot.z - 1.0, s.speed, dt, 2.4, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
      s.state = 'Reponiendo balas';
      if (!moving) {
        s.ammo = s.maxAmmo;
        pushEvent(world, 'reload', { x: s.x, z: s.z });
        s.order = null;
        s.intentGoalX = null;
        s.intentGoalZ = null;
      }
    }
  }

  // En extracción final, solo soldados de suelo se repliegan al helipuerto (sin pisar orden jugador ni doble steer)
  if (
    !s.isElevated &&
    world.phase === 'extraction' &&
    world.phaseTimer < 26 &&
    (!s.order || s.order.source !== 'player') &&
    dist2(s.x, s.z, 0, 26) > 8.5 * 8.5
  ) {
    if (s.order && s.order.type !== 'revive' && s.order.type !== 'rescueCiv') {
      if (s.order.type === 'reloadTurret') {
        const tur = findById(world.turrets, s.order.targetId);
        if (tur && tur.reloadingBy === s.id) tur.reloadingBy = null;
        s.carryingCrate = false;
      }
      s.order = null;
      s.coverSlotId = null;
    }
    if (!s.order) {
      const ex = clamp(s.homeX * 0.35, -4, 4);
      moving = steerSoldierTowards(world, s, ex, 26, s.speed * 0.9, dt, 1.0, sepBuckets, SEP_RES, SEP_CELL, SEP_OFFSET);
      s.state = 'A extracción';
      s.intent = 'retreat';
      s.intentGoalX = ex;
      s.intentGoalZ = 26;
      s.intentTone = 'rescue';
    }
  }

  if (moving) {
    s.walkPhase += dt * 10;
    s.vx = (s.x - startX) / dt;
    s.vz = (s.z - startZ) / dt;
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
    if (s.barkCooldown <= 0) {
      pushBubble(world, s, pick(BARKS.needAmmo), 'amber', 2.4, 2);
      s.barkCooldown = 5.5;
    }
    if (s.stance === 'auto' && !s.order) {
      s.order = { type: 'resupplySelf', source: 'ai' };
      s.intent = 'resupply';
      s.intentGoalX = KEY_LOCATIONS.fobDepot.x;
      s.intentGoalZ = KEY_LOCATIONS.fobDepot.z;
      s.intentTone = 'support';
    }
    return;
  }

  const isSniper = s.role === 'SNP';
  const isPyro = s.role === 'PYRO';
  const isHvy = s.role === 'HVY';
  const isExo = s.role === 'EXO';
  const effRange = inDark ? s.range * (isSniper || isExo ? 0.86 : (isPyro ? 0.92 : 0.68)) : s.range;
  const effRange2 = effRange * effRange;

  // Caché de targetId cuando fireCooldown > dt (drop inmediato si muerto/fuera de rango/sin LoS)
  let target = null;
  if (s.fireCooldown > dt && s.targetId) {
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
          if (zm.hp <= 0) killZombie(world, zm, s);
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
          y2,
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

        // Precisión (crawler más escurridizo a distancia para no-francotiradores)
        let hitChance = s.panic ? 0.45 : (inDark ? ((isSniper || isExo) ? 0.92 : 0.74) : ((isSniper || isExo) ? 0.97 : 0.92));
        if (target.lowProfile && !isSniper && !isExo && !isHvy && s.role !== 'TAC' && targetDist > 9) {
          hitChance *= 0.80;
        }

        if (Math.random() < hitChance) {
          const rdx = Math.cos(aimAngle);
          const rdz = Math.sin(aimAngle);
          const exoBonus = (isExo && (target.type === 'brute' || target.type === 'charger' || target.type === 'amalgam')) ? 1.35 : 1.0;
          const primaryDmg = s.damage * exoBonus;
          target.hp -= primaryDmg;
          target.hitFlash = 0.16;

          if (isHvy) {
            // HVY: explosión/metralla radial (splash: 2.2m) + empuje + sangre
            const splashR = s.splash || 2.2;
            const splashR2 = splashR * splashR;
            spawnDebrisBurst(world, target.x, target.z, 6, 0.55, [0xffaa33, 0x55524d, 0x2a2a2d]);
            pushEvent(world, 'blood', { x: target.x, y: y2, z: target.z, dx: rdx, dz: rdz, count: 10, scale: 1.05 });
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
                zm.x += ((zm.x - target.x) / dd) * 0.42;
                zm.z += ((zm.z - target.z) / dd) * 0.42;
                commitIncomingDamage(bb, zm, s.damage * 0.5);
                if (zm.hp <= 0) killZombie(world, zm, s);
              }
            }
          } else if (isSniper || isExo || Math.random() < 0.36) {
            pushEvent(world, 'blood', {
              x: target.x,
              y: y2,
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
            killZombie(world, target, s);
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
                  pushEvent(world, 'blood', { x: zm.x, y: (zm.y || 0) + 1.0, z: zm.z, dx: rdx, dz: rdz, count: 7, scale: 0.9 });
                  commitIncomingDamage(bb, zm, s.damage * pMult);
                  if (zm.hp <= 0) killZombie(world, zm, s);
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
    clearAimTarget(s);
    if (!moving && (!s.order || s.order.type === 'cover' || s.order.type === 'move')) {
      s.state = s.isElevated
        ? 'Nido elevado'
        : (s.posture === 'prone'
          ? 'Cuerpo a tierra'
          : (s.posture === 'crouch'
            ? 'Agachado'
            : (s.inCover ? 'En cobertura' : (s.stance === 'hold' ? 'Fijado' : 'Vigilando sector'))));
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
      const sgt = world.soldiers.find((s) => s.alive && !s.downed);
      if (sgt) pushBubble(world, sgt, pick(BARKS.turretEmpty), 'red', 3.0, 3);
    }
    return;
  }
  if (t.overheated) return;

  const r2 = t.range * t.range;
  let target = null;
  if (t.fireCooldown > dt && t.targetId && t.targetId !== 'empty_warned') {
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
      if (target.hp <= 0) killZombie(world, target, null);
      if (t.ammo === 100) {
        const sgt = world.soldiers.find((s) => s.alive && !s.downed);
        if (sgt) pushBubble(world, sgt, pick(BARKS.turretLow), 'amber', 2.6, 2);
      }
    }
  } else {
    t.targetId = null;
    t.angle = t.baseAngle + Math.sin(world.time * 0.9) * (t.arc * 0.55);
  }
}

function turnCivilianIntoRunner(world, c, bb) {
  if (!c || !c.alive) return;
  c.alive = false;
  spawnZombie(world, 'runner', c.x, c.z);
  pushEvent(world, 'blood', { x: c.x, y: 0.9, z: c.z, dx: 0, dz: 0, count: 16, scale: 0.9 });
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

  const totalCells = SEP_RES * SEP_RES;
  for (let i = 0; i < totalCells; i++) {
    const cell = sepBuckets[i];
    if (cell.length < 4) continue;
    const gx = i % SEP_RES;
    const gz = (i - gx) / SEP_RES;
    const cx = (gx + 0.5) * SEP_CELL - SEP_OFFSET;
    const cz = (gz + 0.5) * SEP_CELL - SEP_OFFSET;
    if (Math.abs(cx) > 32 || cz < -31 || cz > 25) continue;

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
    z.attackTimer = Math.max(0, z.attackTimer - dt);
    z.walkPhase += dt * z.speed * 3.1;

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
        killZombie(world, z, null);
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
        if (z.hp <= 0) killZombie(world, z, null);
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
            z.attackTimer = 0.85;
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
        const cSpd = chSpec.chargeSpeed || 9.8;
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
        if (z.chargeTimer <= 0 && z.z > -34 && Math.abs(z.x) < 35) {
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
      if (z.screamTimer <= 0 && z.z > -35 && Math.abs(z.x) < 36) {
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
          const snp = soldiers.find((s) => s.alive && !s.downed && s.role === 'SNP');
          if (snp) pushBubble(world, snp, pick(BARKS.screamer), 'red', 2.8, 3);
        }
      }
    }

    // Selección de blanco: Bengala -> Soldado de suelo -> Civil -> Torre (siege/climb) -> Tanque -> Puente sur
    let tx = 0;
    let tz = 35;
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
      if (z.spitTimer <= 0 && z.z > -35) {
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
      if (z.hurlTimer <= 0 && z.z > -35) {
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

    // Asedio / escalada de torres de francotirador
    let handledTower = false;
    for (let i = 0; i < posts.length; i++) {
      const post = posts[i];
      if (post.collapsed) continue;
      const pd2 = dist2(z.x, z.z, post.x, post.z);
      if ((z.type === 'runner' || z.type === 'crawler') && pd2 < 3.0 * 3.0 && (climbersByPost[post.id] || 0) < 3) {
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

    // Atacar barricada si está enfrente (bucle plano + splice sin .filter)
    let hitBarIdx = -1;
    for (let i = 0; i < barricades.length; i++) {
      const b = barricades[i];
      if (dist2(z.x, z.z, b.x, b.z) < 1.95 * 1.95) {
        hitBarIdx = i;
        break;
      }
    }
    if (hitBarIdx >= 0) {
      const hitBar = barricades[hitBarIdx];
      z.angle = Math.atan2(hitBar.z - z.z, hitBar.x - z.x);
      if (z.attackTimer <= 0) {
        z.attackTimer = 0.72;
        hitBar.hp -= z.bDmg;
        if (hitBar.hp <= 0) {
          barricades.splice(hitBarIdx, 1);
          pushEvent(world, 'break', { x: hitBar.x, z: hitBar.z });
          const sgt = soldiers.find((s) => s.alive && !s.downed);
          if (sgt) pushBubble(world, sgt, '¡ROMPEN LA BARRICADA!', 'red', 2.4, 3);
        }
      }
      continue;
    }

    // Atacar generador si pasa cerca en nivel 3+
    if (world.power.online && world.waveIndex >= 2 && dist2(z.x, z.z, KEY_LOCATIONS.generator.x, KEY_LOCATIONS.generator.z) < 3.0 * 3.0) {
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

    // Atacar soldado o civil al alcance cuerpo a cuerpo (reutiliza targetDist2)
    if (targetSoldier && targetDist2 < 1.55 * 1.55) {
      z.angle = Math.atan2(targetSoldier.z - z.z, targetSoldier.x - z.x);
      if (z.attackTimer <= 0) {
        z.attackTimer = 0.85;
        pushEvent(world, 'maul', { x: z.x, z: z.z });
        applyDamageToSoldier(world, targetSoldier, z.dmg, {
          ranged: false,
          suppression: z.type === 'amalgam' ? 0.45 : 0.16,
          dx: Math.cos(z.angle),
          dz: Math.sin(z.angle),
        });
      }
      continue;
    }

    if (targetCiv && targetDist2 < 1.5 * 1.5) {
      if (z.attackTimer <= 0) {
        z.attackTimer = 0.9;
        pushEvent(world, 'maul', { x: z.x, z: z.z });
        turnCivilianIntoRunner(world, targetCiv, bb);
      }
      continue;
    }

    // Interacción con vehículos: escalar capós (runner/crawler) y dañar/volcar coches
    let onVehicleHood = false;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const vRad = v._colRad ?? (v._colRad = (v.w && v.d) ? Math.min(2.35, (v.w + v.d) * 0.25) : 1.65);
      const vd2 = dist2(z.x, z.z, v.x, v.z);
      if (vd2 < (vRad + 1.05) * (vRad + 1.05)) {
        if (!v.burning && (z.type === 'runner' || z.type === 'crawler')) {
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
    if (onVehicleHood) {
      z.y = Math.min(1.1, (z.y || 0) + dt * 4.5);
    } else if ((z.y || 0) > 0) {
      z.y = Math.max(0, (z.y || 0) - dt * 3.8);
    }

    // Movimiento guiado hacia el objetivo (reutiliza targetDist2 sin recalcular hypot)
    if (targetDist2 > 0.25 * 0.25) {
      const d = Math.sqrt(targetDist2);
      const mx = (tx - z.x) / d;
      const mz = (tz - z.z) / d;
      z.x += mx * z.speed * dt;
      z.z += mz * z.speed * dt;
      z.angle = Math.atan2(mz, mx);
    }

    // Daño al puente de evacuación sur
    if (z.z > 31.8 && Math.abs(z.x) < 10.5) {
      if (z.attackTimer <= 0) {
        z.attackTimer = 1.0;
        const bHit = z.type === 'amalgam' ? 16 : (z.type === 'brute' || z.type === 'charger' ? 9 : 3);
        world.bridgeHp = Math.max(0, world.bridgeHp - bHit);
        world.cameraShake = Math.min(0.6, world.cameraShake + 0.15);
      }
    }

    // Separación sólida usando rejilla espacial local (O(1) vecinos cercanos)
    const gx = clamp(Math.floor((z.x + SEP_OFFSET) / SEP_CELL), 0, SEP_RES - 1);
    const gz = clamp(Math.floor((z.z + SEP_OFFSET) / SEP_CELL), 0, SEP_RES - 1);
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
