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
  addBloodDecal,
  spawnDebrisBurst,
  spawnZombie,
  spawnCrate,
  killZombie,
  hasLineOfSight,
  resolveObstaclePush,
  pushBubble,
  pushRadio,
  pushEvent,
  triggerExplosion,
  startWaveActive,
  recordAARFrame,
  saveLevelCheckpoint,
} from './world.js';

// Rejilla espacial reutilizable para separación fluida de hasta 320 zombis (O(N), sin GC)
const SEP_RES = 14;
const SEP_CELL = 6.0;
const SEP_OFFSET = 42.0;
const sepBuckets = Array.from({ length: SEP_RES * SEP_RES }, () => []);

function clampToElevatedPost(s) {
  s.y = s.homeY ?? 4.5;
  const maxOffset = 1.6;
  s.x = clamp(s.x, (s.homeX ?? s.x) - maxOffset, (s.homeX ?? s.x) + maxOffset);
  s.z = clamp(s.z, (s.homeZ ?? s.z) - maxOffset, (s.homeZ ?? s.z) + maxOffset);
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
    g[i] = Math.max(0, g[i] - dt * 0.19);
    if (g[i] > peak) peak = g[i];
  }
  world.noisePeak = peak;

  // Limpiar efectos efímeros
  world.tracers = world.tracers.filter((t) => { t.life -= dt; return t.life > 0; });
  world.explosions = world.explosions.filter((e) => { e.age += dt; return e.age < e.maxAge; });
  world.weldSparks = world.weldSparks.filter((s) => { s.life -= dt; return s.life > 0; });
  world.muzzleFlashes = world.muzzleFlashes.filter((m) => { m.life -= dt; return m.life > 0; });
  world.bubbles = world.bubbles.filter((b) => { b.ttl -= dt; return b.ttl > 0; });
  world.fires = world.fires.filter((f) => {
    if (!Number.isFinite(f.life)) return true;
    f.life -= dt;
    return f.life > 0;
  });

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

  // Proyectiles ácidos del Escupidor
  updateAcidProjectiles(world, dt);

  // Procesar explosiones en cadena (Hazmat / barriles cook-off)
  if (world.pendingExplosions && world.pendingExplosions.length > 0) {
    const queue = world.pendingExplosions;
    world.pendingExplosions = [];
    for (const ex of queue) {
      triggerExplosion(world, ex.x, ex.z, ex.r, ex.d, true);
    }
  }

  // Bengalas
  for (const f of world.flares) {
    f.life -= dt;
    addNoise(world, f.x, f.z, dt * 0.25);
  }
  world.flares = world.flares.filter((f) => f.life > 0);

  // Gestión de niveles / oleadas masivas y spawns
  updateWaveDirector(world, dt);

  // Camión de suministros
  updateSupplyTruck(world, dt);

  // Helicóptero de extracción
  updateHelicopter(world, dt);

  // IA Autónoma de soldados (12 especialistas + francotiradores elevados)
  for (const s of world.soldiers) {
    if (!s.alive) continue;
    updateSoldier(world, s, dt);
  }

  // Torretas centinela (500 -> 0)
  for (const t of world.turrets) {
    updateTurret(world, t, dt);
  }

  // Civiles evacuables
  updateCivilians(world, dt);

  // Horda zombi (7 arquetipos + NoiseGrid + separación espacial)
  updateZombies(world, dt);

  // Limpiar muertos
  world.zombies = world.zombies.filter((z) => z.alive);

  // Tracker acústico
  let nearZombies = 0;
  for (const z of world.zombies) {
    if (dist2(z.x, z.z, 0, 8) < 30 * 30) nearZombies++;
  }
  world.radarEchoes = nearZombies;
  world.radarPingTimer -= dt;
  if (nearZombies > 0 && world.radarPingTimer <= 0) {
    world.radarPingTimer = clamp(2.8 - nearZombies * 0.03, 0.65, 2.5);
    pushEvent(world, 'ping', { count: nearZombies });
  }

  // Actualizar posición (incluyendo Y para francotiradores elevados) de bocadillos
  for (const b of world.bubbles) {
    const owner = world.soldiers.find((s) => s.id === b.entityId);
    if (owner) {
      b.x = owner.x;
      b.z = owner.z;
      b.y = (owner.y || 0) + 2.35;
    }
  }

  // Comprobar derrota
  const livingSoldiers = world.soldiers.filter((s) => s.alive).length;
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

      // Daño ácido a barricadas cercanas
      for (const b of world.barricades) {
        if (dist2(b.x, b.z, p.targetX, p.targetZ) < 2.2 * 2.2) {
          b.hp -= p.bDmg;
        }
      }
      world.barricades = world.barricades.filter((b) => b.hp > 0);

      // Daño ácido a soldados en suelo
      for (const s of world.soldiers) {
        if (!s.alive || s.isElevated) continue;
        if (dist2(s.x, s.z, p.targetX, p.targetZ) < 1.95 * 1.95) {
          s.hp -= p.damage * (s.inCover ? 0.75 : 1.0);
          s.hitFlash = 0.22;
          s.stress = clamp(s.stress + 0.08, 0, 1);
          if (s.hp <= 0 && !s.downed) {
            s.hp = 0;
            s.downed = true;
            s.bleedTimer = 26;
            pushBubble(world, s, pick(BARKS.downed), 'red', 3.4, 4);
            pushRadio(world, `¡${s.name} alcanzado por ácido! Necesita médico.`, 'red');
          }
        }
      }
      continue;
    }
    world.acidProjectiles[write++] = p;
  }
  world.acidProjectiles.length = write;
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
  for (const g of world.grates) {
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
        for (const s of world.soldiers) {
          if (s.alive && s.downed) {
            s.downed = false;
            s.hp = Math.round(s.maxHp * 0.65);
            s.stress = 0.25;
          }
        }
        const clearedNum = wave.num;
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
  const openGrates = world.grates.filter((g) => g.open);
  if (openGrates.length > 0 && (type === 'runner' || type === 'crawler') && Math.random() < 0.42) {
    const g = pick(openGrates);
    return { x: g.x + randRange(-1.2, 1.2), z: g.z + randRange(-1.2, 1.2) };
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

function updateSupplyTruck(world, dt) {
  const tr = world.truck;
  if (!tr.active) return;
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
      for (const s of world.soldiers) {
        if (s.alive && !s.downed && dist(s.x, s.z, tr.x, tr.z) < 18) {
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
  for (const c of world.civilians) {
    if (!c.alive || c.saved) continue;
    c.walkPhase += dt * 6;
    if (!c.escorted) {
      const rescuer = world.soldiers.find((s) => s.alive && !s.downed && !s.isElevated && dist2(s.x, s.z, c.x, c.z) < 6.0 * 6.0);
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

function updateSoldier(world, s, dt) {
  // La velocidad de marcha alimenta el rig, el balanceo en primera persona y las pisadas.
  // No se considera el empuje lateral de otros soldados en reposo.
  const startX = s.x, startZ = s.z;
  s.vx = s.vz = 0;
  s.hitFlash = Math.max(0, s.hitFlash - dt);
  s.muzzleTimer = Math.max(0, s.muzzleTimer - dt);
  s.recoil = Math.max(0, s.recoil - dt * 6);
  s.barkCooldown = Math.max(0, s.barkCooldown - dt);

  // Asegurar altura elevada constante para francotiradores en azotea/balcón
  if (s.isElevated) {
    s.y = s.homeY ?? 4.5;
  } else {
    s.y = 0;
  }

  // Estado herido / caído
  if (s.downed) {
    if (s.order && s.order.type === 'reloadTurret') {
      const tur = world.turrets.find((t) => t.id === s.order.targetId);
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

  // Biometría ECG y pánico contagioso
  const nearZ = world.zombies.reduce((acc, z) => acc + (!s.isElevated && dist2(z.x, z.z, s.x, s.z) < 7.5 * 7.5 ? 1 : 0), 0);
  const nearDowned = world.soldiers.some((o) => o.id !== s.id && o.alive && o.downed && dist2(o.x, o.z, s.x, s.z) < 12 * 12);
  const sgtNear = world.soldiers.some((o) => o.role === 'SGT' && o.alive && !o.downed && dist2(o.x, o.z, s.x, s.z) < 14 * 14);
  const litByFlare = world.flares.some((f) => dist2(f.x, f.z, s.x, s.z) < f.radius * f.radius);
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
      if (sgtNear) {
        const sgt = world.soldiers.find((o) => o.role === 'SGT' && o.alive && !o.downed);
        if (sgt) pushBubble(world, sgt, pick(BARKS.calm), 'white', 2.2, 2);
      }
    }
  }

  // Cobertura
  s.inCover = s.isElevated ||
    world.barricades.some((b) => dist2(s.x, s.z, b.x, b.z) < 2.9 * 2.9) ||
    world.vehicles.some((v) => dist2(s.x, s.z, v.x, v.z) < 3.4 * 3.4);

  // Recarga en curso (incluye recarga en azotea para francotiradores elevados)
  if (s.reloadTimer > 0) {
    s.reloadTimer -= dt;
    s.state = 'Recargando';
    if (s.reloadTimer <= 0) {
      s.ammo = s.maxAmmo;
      pushEvent(world, 'reload', { x: s.x, y: s.y || 0, z: s.z });
    }
    return;
  }

  // Utility AI: solo para soldados de suelo en modo 'auto'
  if (!s.isElevated && !s.order && s.stance === 'auto') {
    assignAutonomousOrder(world, s);
  }

  // Ejecutar orden activa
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
      moving = moveTowards(world, s, tx, tz, s.speed, dt, 0.55);
      s.state = moving ? 'Avanzando' : (s.isElevated ? 'Nido elevado' : 'En posición');
      if (!moving) s.order = null;
    } else if (o.type === 'revive') {
      const target = world.soldiers.find((u) => u.id === o.targetId && u.alive && u.downed);
      if (!target) { s.order = null; }
      else {
        moving = moveTowards(world, s, target.x, target.z, s.speed * 1.1, dt, 1.5);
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
          }
        }
      }
    } else if (o.type === 'weld') {
      const g = world.grates.find((gr) => gr.id === o.targetId);
      if (!g || g.seal >= 100) {
        if (g) { g.open = false; s.welds++; world.gratesWelded++; pushBubble(world, s, pick(BARKS.grateSealed), 'white', 2.4, 2); }
        s.order = null;
      } else {
        moving = moveTowards(world, s, g.x, g.z + 1.4, s.speed, dt, 1.6);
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
      } else {
        moving = moveTowards(world, s, KEY_LOCATIONS.generator.x + 1.5, KEY_LOCATIONS.generator.z, s.speed, dt, 1.8);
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
          }
        }
      }
    } else if (o.type === 'barricade') {
      const b = world.barricades.find((br) => br.id === o.targetId);
      if (!b || (b.built >= 1 && b.hp >= b.maxHp)) {
        s.order = null;
      } else {
        moving = moveTowards(world, s, b.x, b.z + 1.1, s.speed, dt, 1.8);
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
      const tur = world.turrets.find((t) => t.id === o.targetId);
      if (!tur || tur.ammo >= tur.maxAmmo * 0.85) {
        s.carryingCrate = false;
        s.order = null;
      } else if (!s.carryingCrate) {
        const cr = world.cratesOnGround.find((c) => c.id === o.crateId);
        if (!cr) {
          moving = moveTowards(world, s, KEY_LOCATIONS.fobDepot.x, KEY_LOCATIONS.fobDepot.z, s.speed, dt, 2.2);
          s.state = 'Por munición';
          if (!moving) s.carryingCrate = true;
        } else {
          moving = moveTowards(world, s, cr.x, cr.z, s.speed, dt, 1.4);
          s.state = 'Recogiendo caja';
          if (!moving) {
            s.carryingCrate = true;
            world.cratesOnGround = world.cratesOnGround.filter((c) => c.id !== cr.id);
          }
        }
      } else {
        moving = moveTowards(world, s, tur.x, tur.z + 0.9, s.speed * 0.8, dt, 1.6);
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
        }
      }
    } else if (o.type === 'resupplySelf') {
      moving = moveTowards(world, s, KEY_LOCATIONS.fobDepot.x - 1.5, KEY_LOCATIONS.fobDepot.z - 1.0, s.speed, dt, 2.4);
      s.state = 'Reponiendo balas';
      if (!moving) {
        s.ammo = s.maxAmmo;
        pushEvent(world, 'reload', { x: s.x, z: s.z });
        s.order = null;
      }
    }
  }

  // En extracción final, solo soldados de suelo se repliegan al helipuerto
  if (!s.isElevated && world.phase === 'extraction' && !s.order && dist(s.x, s.z, 0, 26) > 8.5 && world.phaseTimer < 26) {
    moving = moveTowards(world, s, randRange(-4, 4), 26, s.speed * 0.85, dt, 1.0);
    s.state = 'A extracción';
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
    for (const o of world.soldiers) {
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
  if (!busy) {
    s.fireCooldown = Math.max(0, s.fireCooldown - dt);
    if (s.ammo <= 0) {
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
        s.order = { type: 'resupplySelf' };
      }
      return;
    }

    const isSniper = s.role === 'SNP';
    const effRange = inDark ? s.range * (isSniper ? 0.86 : 0.68) : s.range;
    const target = pickBestZombieTarget(world, s.x, s.z, effRange, null, null, s.role);
    if (target) {
      const aimAngle = Math.atan2(target.z - s.z, target.x - s.x);
      s.angle = aimAngle;
      if (!moving && !s.panic) {
        s.state = isSniper ? 'Francotirador · Fuego' : (s.inCover ? 'Cubierto · Fuego' : 'Fuego libre');
      }
      if (s.fireCooldown <= 0) {
        s.fireCooldown = 1 / s.fireRate;
        s.ammo = Math.max(0, s.ammo - 1);
        s.recoil = isSniper ? 1.35 : 1.0;
        s.muzzleTimer = isSniper ? 0.09 : 0.065;

        const panicSpread = s.panic ? 0.24 : 0;
        const shotAngle = aimAngle + randRange(-s.spread - panicSpread, s.spread + panicSpread);
        const targetDist = dist(s.x, s.z, target.x, target.z);
        const spreadDist = targetDist + (isSniper ? randRange(-0.1, 0.1) : randRange(-0.35, 0.35));
        const endX = s.x + Math.cos(shotAngle) * spreadDist;
        const endZ = s.z + Math.sin(shotAngle) * spreadDist;
        const y1 = (s.y || 0) + MUZZLE.height;
        const y2 = target.lowProfile ? 0.35 : 1.05;

        const reach = MUZZLE.reach[s.role] || MUZZLE.reach.FUS;
        const muzzleX = s.x + Math.cos(aimAngle)*reach - Math.sin(aimAngle)*MUZZLE.lateral;
        const muzzleZ = s.z + Math.sin(aimAngle)*reach + Math.cos(aimAngle)*MUZZLE.lateral;
        world.tracers.push({
          id: ++world.nextId,
          x1: muzzleX,
          y1,
          z1: muzzleZ,
          x2: endX,
          y2,
          z2: endZ,
          ammo: s.role,
          color: isSniper ? 0xaaf8ff : (s.role === 'MG' ? 0xff7e26 : (s.role === 'TAC' ? 0xfff0aa : 0xffd98a)),
          life: isSniper ? 0.32 : 0.24,
          pierce: isSniper,
        });
        world.muzzleFlashes.push({
          x: muzzleX,
          y: y1 - 0.04,
          z: muzzleZ,
          life: isSniper ? 0.095 : 0.068,
          power: isSniper ? 2.6 : (s.role === 'MG' ? 2.3 : 1.55),
        });
        addNoise(world, s.x, s.z, s.noise * 0.24);
        pushEvent(world, isSniper ? 'sniper' : 'shot', { x: s.x, y: s.y || 0, z: s.z, role: s.role });

        // Precisión (crawler más escurridizo a distancia para no-francotiradores)
        let hitChance = s.panic ? 0.45 : (inDark ? (isSniper ? 0.90 : 0.72) : (isSniper ? 0.97 : 0.92));
        if (target.lowProfile && !isSniper && s.role !== 'TAC' && targetDist > 9) {
          hitChance *= 0.80;
        }

        if (Math.random() < hitChance) {
          target.hp -= s.damage;
          target.hitFlash = 0.16;
          if (!isSniper && Math.random() < 0.28) {
            pushEvent(world, 'hit', { x: target.x, z: target.z, metal: false });
          }
          if (target.hp <= 0) {
            const wasSpecial = target.type === 'screamer' || target.type === 'spitter' || target.type === 'brute';
            killZombie(world, target, s);
            if (isSniper && wasSpecial && s.barkCooldown <= 0) {
              pushBubble(world, s, pick(BARKS.sniper), 'cyan', 2.0, 2);
              s.barkCooldown = 9;
            }
          }
          // Perforación de bala de francotirador sobre un segundo blanco alineado detrás
          if (isSniper) {
            const rdx = Math.cos(aimAngle);
            const rdz = Math.sin(aimAngle);
            for (const zm of world.zombies) {
              if (!zm.alive || zm.id === target.id) continue;
              const vx = zm.x - target.x;
              const vz = zm.z - target.z;
              const proj = vx * rdx + vz * rdz;
              if (proj > 0.2 && proj < 12) {
                const perp = Math.abs(vx * rdz - vz * rdx);
                if (perp <= 0.65 * zm.scale && hasLineOfSight(world, target.x, target.z, zm.x, zm.z)) {
                  zm.hp -= s.damage * 0.55;
                  zm.hitFlash = 0.14;
                  if (zm.hp <= 0) killZombie(world, zm, s);
                  break;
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
    } else if (!moving) {
      s.state = s.isElevated ? 'Nido elevado' : (s.inCover ? 'En cobertura' : (s.stance === 'hold' ? 'Fijado' : 'Vigilando'));
    }
  }
}

function assignAutonomousOrder(world, s) {
  if (s.isElevated) return;

  // 1) Rescatar compañero caído (prioridad máxima para Médico)
  const downed = world.soldiers.find((u) => u.alive && u.downed && !u.isElevated && u.id !== s.id);
  if (downed && (s.role === 'MED' || !world.soldiers.some((m) => m.alive && !m.downed && !m.isElevated && m.role === 'MED'))) {
    const already = world.soldiers.some((o) => o.order && o.order.type === 'revive' && o.order.targetId === downed.id);
    if (!already) {
      s.order = { type: 'revive', targetId: downed.id };
      return;
    }
  }

  // 2) Recargar munición propia si está seca
  if (s.ammo < 12) {
    s.order = { type: 'resupplySelf' };
    return;
  }

  // 3) Ingeniero: reparar generador -> soldar metro abierto -> levantar barricadas
  if (s.role === 'ING') {
    if (!world.power.online) {
      s.order = { type: 'power' };
      return;
    }
    const openGrate = world.grates.find((g) => g.open);
    if (openGrate) {
      s.order = { type: 'weld', targetId: openGrate.id };
      return;
    }
    const unbuilt = world.barricades.find((b) => b.built < 1 || b.hp < b.maxHp * 0.65);
    if (unbuilt) {
      s.order = { type: 'barricade', targetId: unbuilt.id };
      return;
    }
  }

  // 4) Fusilero: llevar caja a torreta con poca munición
  if (s.role === 'FUS') {
    const dryTurret = world.turrets.find((t) => t.ammo < 160 && !t.reloadingBy);
    if (dryTurret && (world.cratesOnGround.length > 0 || world.fobCrates > 0)) {
      const crate = world.cratesOnGround[0];
      dryTurret.reloadingBy = s.id;
      s.order = { type: 'reloadTurret', targetId: dryTurret.id, crateId: crate ? crate.id : null };
      if (s.barkCooldown <= 0) {
        pushBubble(world, s, '¡Llevo caja a torreta!', 'white', 2.0, 1);
        s.barkCooldown = 8;
      }
      return;
    }
  }
}

function updateTurret(world, t, dt) {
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

  const target = pickBestZombieTarget(world, t.x, t.z, t.range, t.baseAngle, t.arc, 'TURRET');
  if (target) {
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
        y2: target.lowProfile ? 0.35 : 1.0,
        z2: target.z + randRange(-0.28, 0.28),
        ammo: 'TURRET',
        color: 0xffb83d,
        life: 0.22,
      });
      world.muzzleFlashes.push({ x: mx, y: 0.98, z: mz, life: 0.055, power: 2.2 });
      addNoise(world, t.x, t.z, 0.22);
      pushEvent(world, 'turret', { id: t.id, x: t.x, z: t.z });
      target.hp -= 20;
      target.hitFlash = 0.12;
      if (target.hp <= 0) killZombie(world, target, null);
      if (t.ammo === 100) {
        const sgt = world.soldiers.find((s) => s.alive && !s.downed);
        if (sgt) pushBubble(world, sgt, pick(BARKS.turretLow), 'amber', 2.6, 2);
      }
    }
  } else {
    t.angle = t.baseAngle + Math.sin(world.time * 0.9) * (t.arc * 0.55);
  }
}

function updateZombies(world, dt) {
  // Poblar rejilla espacial para separación de horda masiva
  for (let i = 0; i < sepBuckets.length; i++) sepBuckets[i].length = 0;
  for (let i = 0; i < world.zombies.length; i++) {
    const z = world.zombies[i];
    if (!z.alive) continue;
    const gx = clamp(Math.floor((z.x + SEP_OFFSET) / SEP_CELL), 0, SEP_RES - 1);
    const gz = clamp(Math.floor((z.z + SEP_OFFSET) / SEP_CELL), 0, SEP_RES - 1);
    sepBuckets[gz * SEP_RES + gx].push(z);
  }

  for (const z of world.zombies) {
    if (!z.alive) continue;
    z.hitFlash = Math.max(0, z.hitFlash - dt);
    z.attackTimer = Math.max(0, z.attackTimer - dt);
    z.walkPhase += dt * z.speed * 3.1;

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
        for (let k = 0; k < summonCount && world.zombies.length < MAX_ZOMBIES - 2; k++) {
          const pt = pickZombieSpawn(world, 'runner');
          spawnZombie(world, 'runner', pt.x, pt.z);
        }
        if (world.screamWarnCooldown <= 0) {
          world.screamWarnCooldown = 9.0;
          pushRadio(world, '¡Aullador convocando corredores extra! Francotiradores, eliminadlo.', 'red');
          const snp = world.soldiers.find((s) => s.alive && !s.downed && s.role === 'SNP');
          if (snp) pushBubble(world, snp, pick(BARKS.screamer), 'red', 2.8, 3);
        }
      }
    }

    // Selección de blanco: Bengala -> Soldado de suelo -> Civil -> Puente sur
    let tx = 0;
    let tz = 35;
    let targetSoldier = null;
    let targetCiv = null;
    let bestScore = 9999;

    for (const f of world.flares) {
      const d = dist(z.x, z.z, f.x, f.z);
      if (d < 16) {
        const sc = d * 0.72;
        if (sc < bestScore) { bestScore = sc; tx = f.x; tz = f.z; }
      }
    }

    for (const s of world.soldiers) {
      if (!s.alive || s.isElevated) continue; // Los elevados no son atacables cuerpo a cuerpo
      const d = dist(z.x, z.z, s.x, s.z);
      const sc = d * (s.downed ? 0.95 : 0.85);
      if (d < 23 && sc < bestScore) {
        bestScore = sc;
        tx = s.x;
        tz = s.z;
        targetSoldier = s;
      }
    }

    for (const c of world.civilians) {
      if (!c.alive || c.saved) continue;
      const d = dist(z.x, z.z, c.x, c.z);
      if (d < 14 && d * 0.9 < bestScore) {
        bestScore = d * 0.9;
        tx = c.x;
        tz = c.z;
        targetCiv = c;
        targetSoldier = null;
      }
    }

    // Escupidor: ataque ácido a distancia sobre barricadas o soldados de suelo
    if (z.type === 'spitter') {
      z.spitTimer = (z.spitTimer || 0) - dt;
      const spSpec = ZOMBIE_TYPES.spitter;
      if (z.spitTimer <= 0 && z.z > -35) {
        let spitTarget = null;
        let spitType = 'barricade';
        let bestSpitD = spSpec.range;
        for (const b of world.barricades) {
          const d = dist(z.x, z.z, b.x, b.z);
          if (d >= 5.2 && d < bestSpitD) {
            bestSpitD = d;
            spitTarget = b;
            spitType = 'barricade';
          }
        }
        if (!spitTarget) {
          for (const s of world.soldiers) {
            if (!s.alive || s.isElevated) continue;
            const d = dist(z.x, z.z, s.x, s.z);
            if (d >= 5.5 && d < bestSpitD) {
              bestSpitD = d;
              spitTarget = s;
              spitType = 'soldier';
            }
          }
        }
        if (spitTarget) {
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

    // Atractivo del mapa acústico (NoiseGrid)
    if (!targetSoldier && !targetCiv && world.noisePeak > 0.2 && z.z < 12) {
      let bestN = sampleNoise(world, z.x, z.z);
      let nx = tx;
      let nz = tz;
      const dirs = [[0, 6], [6, 0], [-6, 0], [5, 5], [-5, 5]];
      for (const [dx, dz] of dirs) {
        const n = sampleNoise(world, z.x + dx, z.z + dz);
        if (n > bestN + 0.14) {
          bestN = n;
          nx = z.x + dx;
          nz = z.z + dz;
        }
      }
      if (bestN > 0.25) {
        tx = nx;
        tz = nz;
      }
    }

    // Atacar barricada si está enfrente
    const hitBar = world.barricades.find((b) => dist2(z.x, z.z, b.x, b.z) < 1.95 * 1.95);
    if (hitBar) {
      z.angle = Math.atan2(hitBar.z - z.z, hitBar.x - z.x);
      if (z.attackTimer <= 0) {
        z.attackTimer = 0.72;
        hitBar.hp -= z.bDmg;
        if (hitBar.hp <= 0) {
          world.barricades = world.barricades.filter((b) => b.id !== hitBar.id);
          pushEvent(world, 'break', { x: hitBar.x, z: hitBar.z });
          const sgt = world.soldiers.find((s) => s.alive && !s.downed);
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

    // Atacar soldado o civil al alcance cuerpo a cuerpo
    if (targetSoldier && dist(z.x, z.z, targetSoldier.x, targetSoldier.z) < 1.55) {
      z.angle = Math.atan2(targetSoldier.z - z.z, targetSoldier.x - z.x);
      if (z.attackTimer <= 0) {
        z.attackTimer = 0.85;
        pushEvent(world, 'maul', { x: z.x, z: z.z });
        targetSoldier.hp -= z.dmg * (targetSoldier.inCover ? 0.65 : 1.0);
        targetSoldier.hitFlash = 0.22;
        targetSoldier.stress = clamp(targetSoldier.stress + 0.14, 0, 1);
        if (targetSoldier.hp <= 0 && !targetSoldier.downed) {
          targetSoldier.hp = 0;
          targetSoldier.downed = true;
          targetSoldier.bleedTimer = 26;
          pushBubble(world, targetSoldier, pick(BARKS.downed), 'red', 3.4, 4);
          pushRadio(world, `¡${targetSoldier.name} ha caído! Necesita médico.`, 'red');
        }
      }
      continue;
    }

    if (targetCiv && dist(z.x, z.z, targetCiv.x, targetCiv.z) < 1.5) {
      if (z.attackTimer <= 0) {
        z.attackTimer = 0.9;
        targetCiv.alive = false;
        pushEvent(world, 'maul', { x: z.x, z: z.z });
        pushRadio(world, '¡Hemos perdido a un civil!', 'red');
      }
      continue;
    }

    // Movimiento guiado hacia el objetivo
    const d = dist(z.x, z.z, tx, tz);
    if (d > 0.25) {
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
        world.bridgeHp = Math.max(0, world.bridgeHp - (z.type === 'brute' ? 9 : 3));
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
      if (o.id === z.id || !o.alive) continue;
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

function pickBestZombieTarget(world, x, z, range, coneCenter = null, halfArc = null, role = 'FUS') {
  let best = null;
  let bestScore = Infinity;
  const r2 = range * range;
  const isSniper = role === 'SNP';
  const isTac = role === 'TAC';

  for (const zm of world.zombies) {
    if (!zm.alive) continue;
    const d2 = dist2(x, z, zm.x, zm.z);
    if (d2 > r2) continue;
    if (coneCenter !== null && halfArc !== null) {
      let diff = Math.atan2(zm.z - z, zm.x - x) - coneCenter;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > halfArc) continue;
    }

    let weight = Math.sqrt(d2);
    if (isSniper) {
      // Prioridad de francotirador: screamer > spitter > hazmat > brute
      if (zm.type === 'screamer') weight *= 0.40;
      else if (zm.type === 'spitter') weight *= 0.50;
      else if (zm.type === 'hazmat') weight *= 0.56;
      else if (zm.type === 'brute') weight *= 0.62;
      else if (zm.type === 'runner') weight *= 0.84;
      else if (zm.type === 'crawler') weight *= 0.90;
    } else if (isTac) {
      if (zm.type === 'screamer') weight *= 0.60;
      else if (zm.type === 'spitter') weight *= 0.66;
      else if (zm.type === 'brute') weight *= 0.72;
      else if (zm.type === 'hazmat') weight *= 0.78;
    } else {
      if (zm.type === 'brute') weight *= 0.80;
      else if (zm.type === 'screamer') weight *= 0.78;
      else if (zm.type === 'runner') weight *= 0.84;
      else if (zm.type === 'spitter') weight *= 0.86;
      else if (zm.type === 'hazmat') weight *= 0.88;
      else if (zm.type === 'crawler') weight *= 0.94;
    }

    if (weight < bestScore && hasLineOfSight(world, x, z, zm.x, zm.z)) {
      bestScore = weight;
      best = zm;
    }
  }
  return best;
}

function moveTowards(world, entity, tx, tz, speed, dt, stopRadius = 0.6) {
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
