export const WORLD_SIZE = 84;
export const WORLD_HALF = WORLD_SIZE / 2;
export const SIM_HZ = 20;
export const SIM_DT = 1 / SIM_HZ;
export const NOISE_RES = 28; // celda de 3m x 3m
export const MAX_ZOMBIES = 650;
export const MAX_CRATERS = 28;
export const MAX_BLOOD_DECALS = 180;
export const MAX_DEBRIS = 220;

// Local position of each specialist's barrel, shared by the model and tracers.
export const MUZZLE = {
  reach:{ SGT:1.04, FUS:1.04, TAC:1.17, MG:1.23, ING:.83, MED:.83, SNP:1.55, HVY:1.08, PYRO:1.12, EXO:1.48 },
  height:1.316, lateral:.083,
};

export const COSTS = {
  barricadeSegment: 10,
  concreteWall: 35,
  mine: 25,
  turret: 60,
  drone: 70,
  maxDrones: 3,
  medbay: 80,
  maxMedbays: 2,
  flare: 10,
  grenade: 40,
  airstrike: 95,
  recruitFus: 55,
  recruitSnp: 85,
  tank: 120,
  maxTurrets: 4,
  maxSoldiers: 22,
  supplyCooldown: 28,
  ammoDrop: 45,
};

export const TOOL_PHASE = {
  select: 'any',
  barricade: 'any',
  concreteWall: 'prep',
  turret: 'prep',
  weld: 'any',
  mine: 'prep',
  drone: 'active',
  flare: 'active',
  medbay: 'prep',
  supply: 'any',
  ammoDrop: 'any',
  recruitSniper: 'any',
  recruitRifle: 'any',
  airstrike: 'active',
  tank: 'any',
};

export const KEY_LOCATIONS = {
  fobDepot: { x: 14.5, z: 18.5, r: 4.5 },
  truckStop: { x: 7.4, z: 19.5 },
  truckSpawn: { x: 7.4, z: 45 },
  truckExit: { x: 7.4, z: 45 },
  generator: { x: -16.5, z: 16.5, r: 2.2 },
  helipad: { x: 0, z: 29.5, r: 6.5 },
  bridgeZone: { minX: -9.5, maxX: 9.5, minZ: 31, maxZ: 42 },
  medZone: { x: 12.2, z: 17.5 },
  sniperPosts: [
    { id: 'post-nw', x: -13.8, z: -14.8, y: 4.5, w: 3.4, d: 3.4, label: 'AZOTEA NOROESTE', hp: 340, maxHp: 340, collapsed: false },
    { id: 'post-se', x: 13.8, z: 12.8, y: 4.5, w: 3.4, d: 3.4, label: 'BALCÓN SURESTE', hp: 340, maxHp: 340, collapsed: false },
  ],
};

// Edificios con colisión exacta (cx, cz, w, d, h, style)
export const BUILDINGS = [
  { id: 'b-nw', cx: -26.5, cz: -23.5, w: 21, d: 19, h: 15.5, style: 'brick', sign: 'FARMACIA 24H', signColor: '#3de0a0' },
  { id: 'b-ne', cx: 26.5, cz: -23.5, w: 21, d: 19, h: 20.0, style: 'office', sign: 'HOTEL PLAZA', signColor: '#ffae42' },
  { id: 'b-sw', cx: -29.0, cz: 19.0, w: 16, d: 15, h: 12.5, style: 'concrete', sign: 'TALLER SUR', signColor: '#ff6454' },
  { id: 'b-se', cx: 29.5, cz: 19.5, w: 15, d: 14, h: 14.0, style: 'brick', sign: 'BANCO CENTRAL', signColor: '#69c9ff' },
  // Edificios de borde decorativos para silueta urbana
  { id: 'b-bg-nw', cx: -29.0, cz: -43.0, w: 22, d: 12, h: 26.0, style: 'office', sign: '', signColor: '#fff' },
  { id: 'b-bg-ne', cx: 28.0, cz: -43.0, w: 24, d: 12, h: 22.0, style: 'concrete', sign: '', signColor: '#fff' },
  { id: 'b-bg-w', cx: -45.5, cz: -1.0, w: 11, d: 24, h: 17.0, style: 'brick', sign: '', signColor: '#fff' },
  { id: 'b-bg-e', cx: 45.5, cz: -2.0, w: 11, d: 22, h: 18.5, style: 'office', sign: '', signColor: '#fff' },
];

// Vehículos abandonados / cobertura (incluye modelos CC0 Kenney: ambulance, firetruck)
export const PROPS_VEHICLES = [
  { id: 'cop-1', type: 'police', x: -4.2, z: -10.8, rot: 0.42, w: 2.2, d: 4.5, burning: false, hp: 260 },
  { id: 'cop-2', type: 'police', x: 14.2, z: 2.6, rot: 1.38, w: 2.2, d: 4.5, burning: false, hp: 260 },
  { id: 'taxi-1', type: 'taxi', x: 5.2, z: -17.5, rot: -0.35, w: 2.1, d: 4.3, burning: false, hp: 230 },
  { id: 'suv-burn', type: 'suv', x: -20.5, z: -2.2, rot: 0.25, w: 2.3, d: 4.6, burning: true, hp: 240 },
  { id: 'van-1', type: 'van', x: 23.0, z: -2.6, rot: 1.62, w: 2.5, d: 5.4, burning: false, hp: 300 },
  { id: 'sedan-1', type: 'sedan', x: -2.2, z: 16.5, rot: -0.18, w: 2.0, d: 4.2, burning: false, hp: 210 },
  { id: 'cop-3', type: 'police', x: -13.5, z: 26.2, rot: 1.52, w: 2.2, d: 4.5, burning: false, hp: 260 },
  { id: 'amb-1', type: 'ambulance', x: 17.6, z: 22.8, rot: -0.45, w: 2.5, d: 5.4, burning: false, hp: 320 },
  { id: 'fire-1', type: 'firetruck', x: -8.6, z: -27.8, rot: 0.36, w: 2.7, d: 6.4, burning: false, hp: 380 },
];

export const INITIAL_BARRELS = [
  { id: 'bar-1', x: -2.2, z: -22.5, hp: 28, alive: true },
  { id: 'bar-2', x: 18.5, z: -4.0, hp: 28, alive: true },
  { id: 'bar-3', x: -16.8, z: 2.6, hp: 28, alive: true },
  { id: 'bar-4', x: 4.0, z: -27.5, hp: 28, alive: true },
  { id: 'bar-5', x: -19.5, z: -9.5, hp: 28, alive: true },
];

export const METRO_GRATES = [
  { id: 'm-oeste', label: 'METRO OESTE', x: -15.5, z: -10.5, seal: 100, open: false, spawnTimer: 0 },
  { id: 'm-este', label: 'METRO ESTE', x: 17.5, z: 10.5, seal: 100, open: false, spawnTimer: 0 },
];

export const STREET_LAMPS = [
  { x: -11.2, z: -9.5 },
  { x: 11.2, z: -9.5 },
  { x: -11.2, z: 9.5 },
  { x: 11.2, z: 9.5 },
  { x: -11.2, z: 23.0 },
  { x: 11.2, z: 23.0 },
  { x: -11.2, z: -25.0 },
  { x: 11.2, z: -25.0 },
];

// Metros por segundo con el equipo puesto. La retirada urgente multiplica por 1.24.
// Incluso el coloso más lento (2.75 × 0.88) alcanza a un sanitario en retirada.
export const MARCH = Object.freeze({
  MG:1.45, HVY:1.48, EXO:1.50, PYRO:1.52, SNP:1.60,
  ING:1.65, SGT:1.70, TAC:1.72, FUS:1.78, MED:1.85,
});

export const SOLDIER_TEMPLATES = {
  FUS:  { hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9,  damage: 22,  range: 19.5, speed: MARCH.FUS,  spread: 0.062, noise: 0.56, rank: 1, rankTitle: 'Soldado',  isVIP: false, radioOfficer: false, accuracy: 0.63 },
  SNP:  { hp: 95,  maxHp: 95,  ammo: 60,  maxAmmo: 60,  fireRate: 0.95, damage: 125, range: 38,   speed: MARCH.SNP,  spread: 0.008, noise: 0.92, rank: 3, rankTitle: 'Veterano', isVIP: false, radioOfficer: false, accuracy: 0.90 },
  HVY:  { hp: 138, maxHp: 138, ammo: 96,  maxAmmo: 96,  fireRate: 1.65, damage: 46,  range: 15.5, speed: MARCH.HVY,  spread: 0.13,  noise: 0.88, splash: 2.2, rank: 3, rankTitle: 'Veterano', isVIP: false, radioOfficer: false, accuracy: 0.68 },
  PYRO: { hp: 122, maxHp: 122, ammo: 180, maxAmmo: 180, fireRate: 8.5,  damage: 13,  range: 9.2,  speed: MARCH.PYRO,  spread: 0.24,  noise: 0.72, cone: 0.42, rank: 2, rankTitle: 'Cabo', isVIP: false, radioOfficer: false, accuracy: 0.66 },
  EXO:  { hp: 108, maxHp: 108, ammo: 45,  maxAmmo: 45,  fireRate: 0.72, damage: 195, range: 34,   speed: MARCH.EXO, spread: 0.012, noise: 1.0,  pierceCount: 3, rank: 3, rankTitle: 'Veterano', isVIP: false, radioOfficer: false, accuracy: 0.87 },
};

export const RECRUIT_NAMES = [
  'Méndez', 'Ortega', 'Blanco', 'Serrano', 'Ibarra', 'Lozano',
  'Ramos', 'Gómez', 'Vargas', 'Herrero', 'Castillo', 'Pardo',
  'Navas', 'Cano', 'Nieto', 'Ríos', 'Cortés', 'Delgado',
  'Fuentes', 'Lara', 'Roca', 'Ros', 'Vidal', 'Bosch',
];

export const WEAPON_TIERS = [
  { tier: 1, label: 'ESTÁNDAR', dmgMult: 1.0, fireRateMult: 1.0, ammoMult: 1.0 },
  { tier: 2, label: 'REFORZADO', dmgMult: 1.18, fireRateMult: 1.06, ammoMult: 1.15 },
  { tier: 3, label: 'INCENDIARIO', dmgMult: 1.32, fireRateMult: 1.12, ammoMult: 1.25 },
  { tier: 4, label: 'ANTIMATERIAL', dmgMult: 1.48, fireRateMult: 1.18, ammoMult: 1.35 },
  { tier: 5, label: 'PROTOCOLO OMEGA', dmgMult: 1.68, fireRateMult: 1.25, ammoMult: 1.5 },
];

export const LEVEL_REINFORCEMENTS = {
  0: { roles: ['HVY'], spawnTank: true, repairTowers: 0.45, tier: 2, msg: '¡Refuerzo Artillero Pesado (HVY), tanque CENTAURO-1 y armas NV.2!' },
  1: { roles: ['PYRO', 'FUS'], spawnTank: true, repairTowers: 0.65, tier: 3, msg: '¡Refuerzo Lanzallamas (PYRO), Fusilero y armas incendiarias NV.3!' },
  2: { roles: ['EXO', 'MED'], spawnTank: true, repairTowers: 0.85, tier: 4, msg: '¡Refuerzo Railgun Antimaterial (EXO), Médico y armas NV.4!' },
  3: { roles: ['HVY', 'PYRO', 'SNP'], spawnTank: true, repairTowers: 1.0, tier: 5, msg: '¡Escuadra de élite final desplegada y Protocolo Omega NV.5!' },
};

// Escuadra ampliada a 12 especialistas: SGT, 4 FUS, 2 MG, ING, MED, TAC, 2 SNP elevados
export const SQUAD_ROSTER = [
  { id: 's1', role: 'SGT', name: 'Navarro "Muro"', hp: 135, maxHp: 135, ammo: 160, maxAmmo: 160, fireRate: 3.2, damage: 25, range: 20.5, speed: MARCH.SGT, spread: 0.052, noise: 0.64, x: -0.5, y: 0, z: 11.8 },
  { id: 's2', role: 'FUS', name: 'Cabo Ruiz', hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: MARCH.FUS, spread: 0.062, noise: 0.56, x: -6.2, y: 0, z: 11.6 },
  { id: 's3', role: 'FUS', name: 'Sold. Vega', hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: MARCH.FUS, spread: 0.062, noise: 0.56, x: 5.0, y: 0, z: 11.6 },
  { id: 's4', role: 'FUS', name: 'Sold. Prieto', hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: MARCH.FUS, spread: 0.062, noise: 0.56, x: -8.2, y: 0, z: 14.2 },
  { id: 's5', role: 'FUS', name: 'Sold. Morales', hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: MARCH.FUS, spread: 0.062, noise: 0.56, x: 8.6, y: 0, z: 12.2 },
  { id: 's6', role: 'MG', name: 'Korman "Trillo"', hp: 125, maxHp: 125, ammo: 280, maxAmmo: 280, fireRate: 7.6, damage: 18, range: 21.5, speed: MARCH.MG, spread: 0.105, noise: 1.0, x: 2.6, y: 0, z: 11.2 },
  { id: 's7', role: 'MG', name: 'Reyes "Yunque"', hp: 125, maxHp: 125, ammo: 280, maxAmmo: 280, fireRate: 7.4, damage: 18, range: 21.5, speed: MARCH.MG, spread: 0.108, noise: 1.0, x: -4.4, y: 0, z: 13.0 },
  { id: 's8', role: 'ING', name: 'Torres "Chispa"', hp: 112, maxHp: 112, ammo: 100, maxAmmo: 100, fireRate: 2.3, damage: 18, range: 16.5, speed: MARCH.ING, spread: 0.078, noise: 0.5, x: -11.4, y: 0, z: 14.0 },
  { id: 's9', role: 'MED', name: 'Alba "Pulso"', hp: 105, maxHp: 105, ammo: 100, maxAmmo: 100, fireRate: 2.3, damage: 17, range: 16.5, speed: MARCH.MED, spread: 0.074, noise: 0.44, x: 8.8, y: 0, z: 14.8 },
  { id: 's10', role: 'TAC', name: 'Salas "Faro"', hp: 108, maxHp: 108, ammo: 115, maxAmmo: 115, fireRate: 1.8, damage: 48, range: 27, speed: MARCH.TAC, spread: 0.024, noise: 0.78, x: 6.4, y: 0, z: 15.0 },
  { id: 's11', role: 'SNP', name: 'Valdés "Águila"', hp: 95, maxHp: 95, ammo: 60, maxAmmo: 60, fireRate: 0.95, damage: 125, range: 38, speed: MARCH.SNP, spread: 0.008, noise: 0.92, x: -13.8, y: 4.5, z: -14.8, isElevated: true, postId: 'post-nw', stance: 'hold' },
  { id: 's12', role: 'SNP', name: 'Duarte "Sombra"', hp: 95, maxHp: 95, ammo: 60, maxAmmo: 60, fireRate: 0.95, damage: 125, range: 38, speed: MARCH.SNP, spread: 0.008, noise: 0.92, x: 13.8, y: 4.5, z: 12.8, isElevated: true, postId: 'post-se', stance: 'hold' },
];

// Arquetipos de infectado y jefes de campaña
export const ZOMBIE_TYPES = {
  walker:   { hp: 122,  speed: 3.24, dmg: 12, bDmg: 11, scale: 1.00, color: 0x5c6661, eyeColor: 0xcfe8c8, label: 'Caminante' },
  runner:   { hp: 78,   speed: 5.25, dmg: 15, bDmg: 10, scale: 0.94, color: 0x7e423d, eyeColor: 0xff8f78, label: 'Corredor' },
  brute:    { hp: 920,  speed: 2.86, dmg: 32, bDmg: 36, scale: 1.44, color: 0x3b4450, eyeColor: 0xffb347, label: 'Bruto' },
  hazmat:   { hp: 108,  speed: 3.12, dmg: 15, bDmg: 15, scale: 1.08, color: 0xe3b224, eyeColor: 0xfff08a, label: 'Hazmat' },
  spitter:  { hp: 92,   speed: 2.96, dmg: 11, bDmg: 15, scale: 1.02, color: 0x4ca64a, eyeColor: 0x9bff4d, range: 21.5, spitCooldown: 3.0, label: 'Escupidor' },
  crawler:  { hp: 96,   speed: 4.15, dmg: 16, bDmg: 12, scale: 0.88, lowProfile: true, color: 0x5a4e48, eyeColor: 0xffcc99, label: 'Rastrero' },
  screamer: { hp: 112,  speed: 3.25, dmg: 13, bDmg: 11, scale: 1.06, color: 0x8f2842, eyeColor: 0xff4070, screamCooldown: 6.6, label: 'Aullador' },
  charger:  { hp: 510,  speed: 3.66, chargeSpeed: 9.8, dmg: 27, bDmg: 58, scale: 1.28, color: 0x6b2824, eyeColor: 0xff5a26, chargeCooldown: 6.2, label: 'Embestidor' },
  hurler:   { hp: 215,  speed: 2.9, dmg: 15, bDmg: 28, scale: 1.22, range: 27, hurlCooldown: 4.2, color: 0x4b5c42, eyeColor: 0xd9ff66, label: 'Lanzador' },
  amalgam:  { hp: 2200, speed: 2.75, dmg: 46, bDmg: 75, scale: 2.05, color: 0x441c2c, eyeColor: 0xff2f6d, label: 'Coloso' },
  rat:      { hp: 30,   speed: 5.95,  dmg: 7,  bDmg: 4,  scale: 0.44, lowProfile: true, jumpHeight: 0.72, color: 0x3b2c2a, eyeColor: 0xff3b2f, label: 'Ratita' },
  armored:  { hp: 270, speed: 2.85, dmg: 18, bDmg: 20, scale: 1.09, color: 0x364b68, eyeColor: 0x9deaff, label: 'Blindado' },
  climber:  { hp: 148, speed: 4.77, dmg: 21, bDmg: 10, scale: .92, color: 0xd29042, eyeColor: 0xffd184, label: 'Trepador' },
  bloated:  { hp: 255, speed: 2.71, dmg: 16, bDmg: 20, scale: 1.16, color: 0xbec94c, eyeColor: 0xe9ff8a, label: 'Hinchado' },
  digger:   { hp: 177, speed: 3.78, dmg: 18, bDmg: 28, scale: 1.01, color: 0xa36837, eyeColor: 0xffcd38, label: 'Excavador' },
  hound:    { hp: 83, speed: 6.85, dmg: 13, bDmg: 9, scale: .96, lowProfile:true, color: 0x8e482f, eyeColor: 0xff6354, label: 'Sabueso' },
  stalker:  { hp: 112, speed: 4.55, dmg: 23, bDmg: 12, scale: .95, color: 0x54557a, eyeColor: 0xd395ff, label: 'Acechador' },
  plague:   { hp: 208, speed: 3.08, dmg: 14, bDmg: 10, scale: 1.01, color: 0x298575, eyeColor: 0x70ff8a, label: 'Pestilente' },
  demolisher:{ hp: 455, speed: 2.84, dmg: 16, bDmg: 95, scale: 1.32, color: 0xdf662e, eyeColor: 0xff9421, label: 'Demoledor' },
  carrier:  { hp: 239, speed: 3.28, dmg: 12, bDmg: 14, scale: 1.11, color: 0xad4870, eyeColor: 0xff8ad3, label: 'Portador' },
  warden:   { hp: 4600, speed: 2.65, dmg: 36, bDmg: 77, scale: 2.06, color: 0xb9c6bf, eyeColor: 0x4effe3, label: 'Celador', boss:true },
  docker:   { hp: 6800, speed: 2.66, dmg: 39, bDmg: 90, scale: 2.22, color: 0xed9b23, eyeColor: 0xffda23, label: 'Estibador', boss:true },
  colonel:  { hp: 9500, speed: 2.64, dmg: 45, bDmg: 117, scale: 2.43, color: 0x883b45, eyeColor: 0xff1a39, label: 'Coronel', boss:true },
};

// 5 niveles masivos: 187, 280, 380, 490, 610 infectados (+ ratitas de cadáveres grandes)
export const WAVES = [
  {
    num: 1,
    name: 'CONTACTO NORTE',
    prep: 18,
    duration: 54,
    reward: 125,
    clockHour: 20.15,
    counts: { walker: 95, runner: 48, brute: 4, hazmat: 6, spitter: 8, crawler: 20, screamer: 3, charger: 3, hurler: 0, amalgam: 0 },
    openGrates: true,
    blackout: false,
    civs: 6,
    radio: '¡Avenida norte y metro oeste en ruptura! CENTAURO-1 en ruta, sostened el cruce.',
  },
  {
    num: 2,
    name: 'BRECHA DE METRO',
    prep: 18,
    duration: 60,
    reward: 150,
    clockHour: 21.6,
    counts: { walker: 120, runner: 68, brute: 10, hazmat: 14, spitter: 16, crawler: 30, screamer: 6, charger: 9, hurler: 6, amalgam: 1 },
    openGrates: true,
    blackout: false,
    civs: 7,
    radio: '¡Las dos bocas de metro ceden! Detección de Embestidores, Lanzadores y un Coloso.',
  },
  {
    num: 3,
    name: 'APAGÓN DEL SECTOR',
    prep: 18,
    duration: 66,
    reward: 175,
    clockHour: 23.3,
    counts: { walker: 158, runner: 90, brute: 16, hazmat: 20, spitter: 22, crawler: 42, screamer: 9, charger: 12, hurler: 9, amalgam: 2 },
    openGrates: true,
    blackout: true,
    civs: 7,
    radio: '¡Se ha caído la subestación! Reparad el generador o apoyad con drones.',
  },
  {
    num: 4,
    name: 'ASALTO DE RUPTURA',
    prep: 16,
    duration: 72,
    reward: 210,
    clockHour: 1.25,
    counts: { walker: 196, runner: 118, brute: 24, hazmat: 26, spitter: 30, crawler: 50, screamer: 12, charger: 17, hurler: 14, amalgam: 3 },
    openGrates: true,
    blackout: false,
    civs: 6,
    radio: '¡Horda masiva en los accesos! Granadas listas y priorizad Colosos y brutos.',
  },
  {
    num: 5,
    name: 'MAREA Y EXTRACCIÓN',
    prep: 16,
    duration: 80,
    reward: 0,
    clockHour: 4.85,
    counts: { walker: 238, runner: 145, brute: 32, hazmat: 34, spitter: 38, crawler: 64, screamer: 16, charger: 21, hurler: 18, amalgam: 4 },
    openGrates: true,
    blackout: false,
    civs: 4,
    extraction: true,
    radio: 'ÁGUILA-1 en descenso sobre el puente sur. ¡Sostened 80 segundos hasta embarcar!',
  },
];

export const BARKS = {
  bus:['¡Diecisiete personas en ese autobús!', '¡Hay alguien pidiendo ayuda en el autobús!'],
  ambulance:['Esa ambulancia necesita escolta hasta el paso.'],
  relief:['¡Una radio del ejército! A ver si nos oyen.'],
  crash:['¡Cayó el helicóptero! Salvemos la carga.'],
  turn:['¡Han cambiado de calle! ¡Cubrid el flanco!'],
  rain:['¡Con esta cortina de agua no veo nada!'],
  collapse:['¡Cuidado con esa fachada!'],
  breach:['¡Alejaos del escape de gas!'],
  aidDone:['¡Ya está, Central!', 'Todo en orden por aquí.'],
  giant:['¡Es enorme! Marcadlo y rodeadlo.'],
  rumble:['¡Vibra el suelo! ¡Soldad el túnel!'],
  ambush:['¡Cuidad la espalda! Hay algo entre las sombras.'],
  // Each response matches the line at the same index.
  standBy: ['¿Alguien ha visto mi café?', '¿Qué pedisteis para desayunar?', 'Al salir de aquí invito yo.', '¿Alguien lleva algo de comer?', '¿Esto cuenta como horas extra?', '¿Quién aparcó el autobús?', '¿He cerrado el coche?', '¿Seguro que este es el atajo?'],
  standByReply: ['En la torreta. Se mantiene caliente.', 'Lo que sea, pero sin sesos.', 'Hay doce testigos. Que conste.', 'En el puente tienen churros. Dicen.', 'Ficha al llegar al puente.', 'Espero que le quiten puntos.', 'Creo que se lo han llevado puesto.', 'El GPS acaba de dimitir.'],
  watchDoor: ['Te cubro. Tú a lo tuyo.', 'Vigilo tu espalda.', 'Recibido. Yo me ocupo de los dientes.', 'Si alguno se acerca, es mío.'],
  clearRoute: ['Te cubro hasta el puente.', 'Voy a despejarles el camino.', 'Tú guíalos, yo vigilo la cola.', 'Cubriendo el cruce. ¡Seguid!'],
  goingForAlly: ['Voy a por el herido.', '¡No cierres los ojos, ya llego!', 'Voy a sacarlo. ¡Cubridme!'],
  goingToMedic: ['Voy al hospital. Guardadme el sitio.', 'Necesito puntos. De sutura.', 'Me retiro al puesto médico.'],
  feedingTurret: ['Voy a alimentar a la centinela.', 'Llevo cinta a la torreta.', 'Esa torreta come más que nosotros.'],
  tankTools: ['Voy a reparar el blindado.', '¡Centauro, te llevo la llave inglesa!', 'A ver qué le han mordido al tanque.'],
  towerTools: ['Voy a apuntalar la torre.', '¡Franco, no saltes! Voy con refuerzos.', 'Asegurando el nido.'],
  fixingPower: ['Voy al generador. ¿Quién lleva luz?', 'A ver si es el diferencial.', 'Voy a devolverle la luz a la calle.'],
  building: ['Me faltan manos para estos sacos.', 'Levantando la línea.', 'Un saco más y me jubilo.'],
  takeAmmo: ['Voy con munición para el frente.', 'Llevo cargadores. ¡Aguanta!', '¡Reparto a domicilio!'],
  fetchAmmo: ['Voy a por una caja.', 'Vuelvo al depósito. Cubrid el hueco.', 'Se me acaban las balas y los chistes.'],
  lastStand: ['¡Atrás! Me queda una granada.', '¡Al puente! Yo cierro la puerta.', '¡Apartaos! La última va por mi cuenta.', 'Me han rodeado. ¡No volváis a por mí!'],
  farewell: ['Nos ha abierto paso. ¡Seguid!', 'Se ha quedado cubriendo el cruce.', 'Que nadie olvide su nombre.', 'Ese hueco lo cubro yo.'],
  bledOut: ['No hemos llegado a tiempo.', '¡Hemos perdido a uno!', 'Tenemos una baja. Cubrid el hueco.'],
  cover: ['Tomando cobertura', 'Esquina asegurada', 'Cubriendo avenida'],
  reload: ['¡Recargando!', 'Cambio cargador', '¡Sin cinta!'],
  needAmmo: ['¡Munición baja!', '¡Necesito caja!', '¡Último cargador!'],
  turretLow: ['¡Torreta bajo 100!', '¡Llevad caja a la torreta!'],
  turretEmpty: ['¡TORRETA SECA!', '¡Cero balas en centinela!'],
  turretReloaded: ['Torreta recargada', 'Centinela operativa', 'Ya tiene cinta. ¡Que cante!'],
  grateOpen: ['¡SALEN DEL METRO!', '¡CERRAD LA REJILLA!'],
  grateSealed: ['Rejilla soldada', 'Metro sellado'],
  welding: ['Soldando...', 'Chispa fuera, cubridme'],
  blackout: ['¡SIN LUZ! ¡MANTENED LÍNEA!', '¡Apagón en el cruce!'],
  powerFixed: ['¡Corriente restaurada!', 'Farolas en línea'],
  downed: ['¡MÉDICO! ¡CAÍDO!', '¡Me han dado! ¡Ayuda!'],
  revived: ['¡De pie, gracias!', 'Te debo una.', '¿Cuánto he dormido?', '¡Otra vez en pie!', 'La próxima te arrastro yo.'],
  panic: ['¡NOS RODEAN!', '¡NO AGUANTO MÁS!', '¡RETIRADA!'],
  calm: ['¡Firmes, mantened fuego!', '¡Cierra esa línea!'],
  flare: ['¡Bengala fuera!', '¡Luz en el cruce!'],
  grenade: ['¡GRANADA FUERA!', '¡Fuego en el agujero!'],
  sniper: ['Blanco fijado', 'Tiro limpio', '¡Especial abatido!'],
  recruit: ['¡Refuerzo en línea!', 'En posición, órdenes'],
  barricade: ['Sacos desplegados', 'Línea reforzada'],
  airstrike: ['¡Napalm en camino!', '¡Despejad el blanco!'],
  supply: ['Convoy en el puente sur.', 'Suministros en camino. Dejad libre el acceso.'],
  civ: ['¡Civiles a salvo!', '¡Escoltadlos al puente!'],
  brute: ['¡BRUTO ROMPELÍNEAS!', '¡Fuego concentrado!'],
  screamer: ['¡AULLADOR! ¡Abatidlo!', '¡Llama a la horda!'],
  spitter: ['¡Ácido en la línea!', '¡Escupidor al frente!'],
  heli: ['¡ÁGUILA-1 EN PLATAFORMA!', '¡A LA EXTRACCIÓN!'],
  rescueCiv: ['¡Voy por el civil!', '¡Cubridme, saco al civil!', 'Civil avistado, voy'],
  escortCiv: ['Escoltando al puente', 'Conmigo, por aquí', 'Civil cubierto, avanza', 'Miradme a mí. Paso a paso.', '¡Sin empujar, hay sitio para todos!'],
  coverShift: ['Buscando ángulo', 'A otra cobertura', 'Cubro este flanco'],
  flank: ['¡Cerrando brecha!', 'Flanqueo lateral', 'Tomando ángulo'],
  flankWest: ['Flanqueo oeste', '¡Cerrando flanco oeste!'],
  flankEast: ['Flanqueo este', '¡Cerrando flanco este!'],
  retreat: ['¡Me repliego!', '¡Demasiados, atrás!', '¡Reagrupando!'],
  escortAlly: ['¡Cubro tu espalda!', 'Suelda tranquilo, cubro', 'Vigilando el perímetro'],
  hazmatDanger: ['¡Cuidado, hazmat cerca!', '¡No disparéis al amarillo!', '¡Hazmat junto a aliado!'],
  sectorClear: ['Sector despejado', 'Avenida tranquila', 'Recargando y atento'],
  overwhelmed: ['¡Herido, necesito apoyo!', '¡Me estoy quedando sin aire!', '¡Me superan!'],
  lowHp: ['¡Herido, necesito apoyo!', '¡Tocado, cubridme!', '¡Aguantando como puedo!'],
  focusBrute: ['¡Fuego al bruto!', '¡Ese grande cae ya!', '¡Concentrad en el bruto!'],
  coverFire: ['¡Fuego de supresión!', '¡No pasarán!', '¡Cabezas bajas!'],
  towerHit: ['¡Golpean la torre!', '¡Estructura bajo ataque!', '¡Sacadlos de la base!'],
  towerClimb: ['¡TREPAN AL NIDO!', '¡Zombi en la escalera!', '¡Cuidado arriba, franco!'],
  towerCollapse: ['¡LA TORRE SE CAE!', '¡ESTRUCTURA COLAPSADA!', '¡HOMBRE AL SUELO!'],
  carFlip: ['¡Volcaron el coche!', '¡Cobertura comprometida!', '¡Ese vehículo ha cedido!'],
  carBurn: ['¡COCHE EN LLAMAS!', '¡Apartaos del tanque de gasolina!', '¡Chatarra ardiendo!'],
  fusionStart: ['¡SE ESTÁN FUSIONANDO!', '¡Cortad ese nexo ya!', '¡Anomalía biológica en el cruce!'],
  amalgam: ['¡COLOSO EN EL SECTOR!', '¡ESA COSA ES ENORME!', '¡Todo al Coloso!'],
  focusFire: ['¡Fuego concentrado al blanco!', '¡Marcado, destrozadlo!', '¡Todos sobre el objetivo!'],
  charger: ['¡EMBESTIDOR EN CAMINO!', '¡Apartad la línea!', '¡Carga brutal al frente!'],
  hurler: ['¡Cuidado, lanza escombros!', '¡Rocas volando!', '¡Abatid al Lanzador!'],
  civTurned: ['¡El civil ha caído!', '¡Demasiado tarde, infectado!', '¡Perdimos al superviviente!'],
  tankArrived: ['¡CENTAURO-1 en el puente!', '¡Blindado desplegado, abriendo paso!', '¡Apoyo blindado en línea!'],
  tankFire: ['¡Cañón de 120mm fuera!', '¡Despejando avenida!', '¡Impacto blindado!'],
  weaponUpgrade: ['¡Armamento actualizado!', '¡Nueva munición recibida!', '¡Arsenal mejorado!'],
  reinforce: ['¡Refuerzos entrando al sector!', '¡Escuadra fresca en el puente!', '¡Apoyo táctico desplegado!'],
  pyroFire: ['¡Purgando con fuego!', '¡Que ardan!', '¡Línea incendiaria activa!'],
  crouch: ['Agachando perfil', 'Bajo cobertura', 'Rodilla en tierra'],
  prone: ['Cuerpo a tierra', 'Perfil mínimo', '¡Rastreo bajo!'],
  grenadeCluster: ['¡Granada fuera!', '¡Granada al grupo!', '¡A cubierto!', '¡Ahí va el postre!', '¡Regalo para la última fila!'],
  droneDeploy: ['¡Dron centinela en el aire!', 'Apoyo aéreo ligero en línea'],
  medbayHeal: ['¡Puesto médico operativo!', 'Curando bajas en el radio'],
  mineBoom: ['¡Mina detonada!', '¡Trampa activada!'],
  ratsBurst: ['¡Ratas! ¡Ojo a los tobillos!', '¡Enjambre bajo, fuego al suelo!', '¡Necesito un gato y lo necesito ya!', '¡También muerden las pequeñas!'],
  lineBreached: ['¡LÍNEA ROTA! ¡Replegad!', '¡Han atravesado la barrera!'],
  retreatZone: ['¡RETIRADA A LA SIGUIENTE LÍNEA!', '¡Ceded metros, salvad el puente!'],
  civFlee: ['¡Al puente, sin parar!', '¡Despejad el paso a los civiles!', '¡Ojo, les pisan los talones!'],
  civSaved: ['¡Civil evacuado con éxito!', '¡Uno más a salvo!'],
  concreteBuilt: ['Muro de hormigón asegurado', 'Barrera pesada en posición'],
  vipAlert: ['¡OFICIAL BAJO FUEGO!', '¡Cuiden al mando!', '¡VIP en peligro!'],
  protectVip: ['¡Cubriendo al oficial!', '¡Escudo sobre el mando!', '¡No toquen al VIP!'],
  commsCall: ['¡Pidiendo napalm por radio!', '¡Aire al sector, ya!', '¡Fuego aéreo en camino!'],
  airstrikeIncoming: ['¡Cabezas abajo, bombardeo!', '¡Despejen la zona!', '¡Avión en picado!'],
  headshot: ['¡Tiro en la cabeza!', '¡Cráneo fuera!', '¡Uno menos, limpio!'],
  legShot: ['¡Le volé las piernas!', '¡Frenado! ¡Rematadlo!', '¡Rastrero ahora!'],
  lowHpRetreat: ['¡Me estoy desangrando!', '¡Atrás, no aguanto!', '¡Repliegue, herido!'],
  dragAlly: ['¡Te saco de aquí!', '¡Aguanta, tiro de ti!', '¡Cubridme, lo arrastro!'],
  allyEaten: ['¡SE LO COMEN!', '¡Maldición, lo devoran!', '¡Lo perdimos!'],
  lampFall: ['¡Cuidado, farola abajo!', '¡Poste derribado!', '¡Se cae el alumbrado!'],
  windowBreak: ['¡Cristales rotos!', '¡Ventanal hecho añicos!', '¡Impacto en la fachada!'],
  pounced: ['¡Me tiene encima!', '¡Quitádmelo!', '¡Ayuda, me muerde!', '¡No puedo moverme!', '¡Disparad al de encima!'],
  freeAlly: ['¡Quitádselo de encima!', '¡Tirad al que lo sujeta!', '¡Tenemos a uno en el suelo!', '¡Que alguien cubra al caído!'],
  incomingLeap: ['¡Cuidado, salta!', '¡Se nos echa encima!', '¡Al que viene por el aire!'],
  noAmmoPanic: ['¡Sin balas! ¡Necesito una caja!', '¡Clic en seco!', '¡Estoy a cero! ¡Cubridme!', 'Solo me queda tirar el fusil.'],
  ammoDrop: ['¡Munición aérea recibida!', '¡Cargadores llenos!', '¡Suministro crítico en línea!'],
  resupplyAlly: ['¡Ahí tienes la caja!', 'Cargadores para ti. Dame los vacíos.', 'Entrega hecha. ¡No hay cambio!'],
  restocked: ['¡Vuelvo a tener munición!', '¡Cargadores llenos!', 'Otra vez en el negocio.'],
  corridorSeed: ['Sector trazado, atentos al terreno', 'Nueva ruta táctica asegurada'],
};
