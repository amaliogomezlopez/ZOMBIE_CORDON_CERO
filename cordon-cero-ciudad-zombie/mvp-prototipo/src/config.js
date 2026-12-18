export const WORLD_SIZE = 84;
export const WORLD_HALF = WORLD_SIZE / 2;
export const SIM_HZ = 20;
export const SIM_DT = 1 / SIM_HZ;
export const NOISE_RES = 28; // celda de 3m x 3m
export const MAX_ZOMBIES = 320;
export const MAX_CRATERS = 28;
export const MAX_BLOOD_DECALS = 80;
export const MAX_DEBRIS = 180;

// Local position of each specialist's barrel, shared by the model and tracers.
export const MUZZLE = {
  reach:{ SGT:1.04, FUS:1.04, TAC:1.17, MG:1.23, ING:.83, MED:.83, SNP:1.55 },
  height:1.316, lateral:.083,
};

export const COSTS = {
  barricadeSegment: 10,
  turret: 60,
  flare: 10,
  grenade: 30,
  airstrike: 75,
  recruitFus: 55,
  recruitSnp: 85,
  maxTurrets: 3,
  maxSoldiers: 16,
  supplyCooldown: 28,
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
    { id: 'post-nw', x: -13.8, z: -14.8, y: 4.5, w: 3.4, d: 3.4, label: 'AZOTEA NOROESTE' },
    { id: 'post-se', x: 13.8, z: 12.8, y: 4.5, w: 3.4, d: 3.4, label: 'BALCÓN SURESTE' },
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
  { id: 'cop-1', type: 'police', x: -4.2, z: -10.8, rot: 0.42, w: 2.2, d: 4.5, burning: false },
  { id: 'cop-2', type: 'police', x: 14.2, z: 2.6, rot: 1.38, w: 2.2, d: 4.5, burning: false },
  { id: 'taxi-1', type: 'taxi', x: 5.2, z: -17.5, rot: -0.35, w: 2.1, d: 4.3, burning: false },
  { id: 'suv-burn', type: 'suv', x: -20.5, z: -2.2, rot: 0.25, w: 2.3, d: 4.6, burning: true },
  { id: 'van-1', type: 'van', x: 23.0, z: -2.6, rot: 1.62, w: 2.5, d: 5.4, burning: false },
  { id: 'sedan-1', type: 'sedan', x: -2.2, z: 16.5, rot: -0.18, w: 2.0, d: 4.2, burning: false },
  { id: 'cop-3', type: 'police', x: -13.5, z: 26.2, rot: 1.52, w: 2.2, d: 4.5, burning: false },
  { id: 'amb-1', type: 'ambulance', x: 17.6, z: 22.8, rot: -0.45, w: 2.5, d: 5.4, burning: false },
  { id: 'fire-1', type: 'firetruck', x: -8.6, z: -27.8, rot: 0.36, w: 2.7, d: 6.4, burning: false },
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

export const SOLDIER_TEMPLATES = {
  FUS: { hp: 105, maxHp: 105, ammo: 130, maxAmmo: 130, fireRate: 2.9, damage: 22, range: 19.5, speed: 4.4, spread: 0.062, noise: 0.56 },
  SNP: { hp: 95, maxHp: 95, ammo: 60, maxAmmo: 60, fireRate: 0.95, damage: 125, range: 38, speed: 4.0, spread: 0.008, noise: 0.92 },
};

export const RECRUIT_NAMES = [
  'Méndez', 'Ortega', 'Blanco', 'Serrano', 'Ibarra', 'Lozano',
  'Ramos', 'Gómez', 'Vargas', 'Herrero', 'Castillo', 'Pardo',
];

// Escuadra ampliada a 12 especialistas: SGT, 4 FUS, 2 MG, ING, MED, TAC, 2 SNP elevados
export const SQUAD_ROSTER = [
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
];

// 7 arquetipos de zombi
export const ZOMBIE_TYPES = {
  walker:   { hp: 78,  speed: 2.15, dmg: 9,  bDmg: 10, scale: 1.00, color: 0x5c6661, eyeColor: 0xcfe8c8, label: 'Caminante' },
  runner:   { hp: 48,  speed: 4.35, dmg: 11, bDmg: 9,  scale: 0.94, color: 0x7e423d, eyeColor: 0xff8f78, label: 'Corredor' },
  brute:    { hp: 360, speed: 1.65, dmg: 24, bDmg: 34, scale: 1.44, color: 0x3b4450, eyeColor: 0xffb347, label: 'Bruto' },
  hazmat:   { hp: 96,  speed: 1.88, dmg: 11, bDmg: 14, scale: 1.08, color: 0xe3b224, eyeColor: 0xfff08a, label: 'Hazmat' },
  spitter:  { hp: 84,  speed: 1.90, dmg: 8,  bDmg: 14, scale: 1.02, color: 0x4ca64a, eyeColor: 0x9bff4d, range: 21.5, spitCooldown: 3.1, label: 'Escupidor' },
  crawler:  { hp: 58,  speed: 3.55, dmg: 12, bDmg: 11, scale: 0.88, lowProfile: true, color: 0x5a4e48, eyeColor: 0xffcc99, label: 'Rastrero' },
  screamer: { hp: 105, speed: 2.10, dmg: 10, bDmg: 10, scale: 1.06, color: 0x8f2842, eyeColor: 0xff4070, screamCooldown: 7.0, label: 'Aullador' },
};

// 5 niveles masivos: 45, 75, 115, 165, 235 infectados
export const WAVES = [
  {
    num: 1,
    name: 'CONTACTO NORTE',
    prep: 16,
    duration: 48,
    reward: 110,
    clockHour: 20.15,
    counts: { walker: 26, runner: 8, brute: 1, hazmat: 2, spitter: 2, crawler: 5, screamer: 1 },
    openGrates: false,
    blackout: false,
    civs: 2,
    radio: 'Avenida norte en movimiento. Francotiradores en posición, sostened el cruce.',
  },
  {
    num: 2,
    name: 'BRECHA DE METRO',
    prep: 15,
    duration: 54,
    reward: 135,
    clockHour: 21.6,
    counts: { walker: 34, runner: 18, brute: 3, hazmat: 4, spitter: 5, crawler: 8, screamer: 3 },
    openGrates: true,
    blackout: false,
    civs: 2,
    radio: '¡Las bocas de metro ceden! Cuidado con escupidores y aulladores.',
  },
  {
    num: 3,
    name: 'APAGÓN SECTOR 04',
    prep: 14,
    duration: 58,
    reward: 160,
    clockHour: 23.3,
    counts: { walker: 48, runner: 28, brute: 5, hazmat: 7, spitter: 9, crawler: 13, screamer: 5 },
    openGrates: true,
    blackout: true,
    civs: 2,
    radio: '¡Se ha caído la subestación! Usad bengalas y reparad el generador.',
  },
  {
    num: 4,
    name: 'ASALTO DE RUPTURA',
    prep: 14,
    duration: 64,
    reward: 190,
    clockHour: 1.25,
    counts: { walker: 62, runner: 42, brute: 9, hazmat: 12, spitter: 14, crawler: 18, screamer: 8 },
    openGrates: true,
    blackout: false,
    civs: 1,
    radio: '¡Horda masiva en los tres accesos! Granadas listas y priorizad brutos.',
  },
  {
    num: 5,
    name: 'MAREA Y EXTRACCIÓN',
    prep: 12,
    duration: 72,
    reward: 0,
    clockHour: 4.85,
    counts: { walker: 86, runner: 58, brute: 14, hazmat: 16, spitter: 20, crawler: 29, screamer: 12 },
    openGrates: true,
    blackout: false,
    civs: 0,
    extraction: true,
    radio: 'ÁGUILA-1 en descenso sobre el puente sur. ¡Sostened 72 segundos hasta embarcar!',
  },
];

export const BARKS = {
  cover: ['Tomando cobertura', 'Esquina asegurada', 'Cubriendo avenida'],
  reload: ['¡Recargando!', 'Cambio cargador', '¡Sin cinta!'],
  needAmmo: ['¡Munición baja!', '¡Necesito caja!', '¡Último cargador!'],
  turretLow: ['¡Torreta bajo 100!', '¡Llevad caja a la torreta!'],
  turretEmpty: ['¡TORRETA SECA!', '¡Cero balas en centinela!'],
  turretReloaded: ['Torreta recargada: 500', 'Centinela operativa'],
  grateOpen: ['¡SALEN DEL METRO!', '¡CERRAD LA REJILLA!'],
  grateSealed: ['Rejilla soldada', 'Metro sellado'],
  welding: ['Soldando...', 'Chispa fuera, cubridme'],
  blackout: ['¡SIN LUZ! ¡BENGALAS!', '¡Apagón en el cruce!'],
  powerFixed: ['¡Corriente restaurada!', 'Farolas en línea'],
  downed: ['¡MÉDICO! ¡CAÍDO!', '¡Me han dado! ¡Ayuda!'],
  revived: ['¡De pie, gracias!', 'Estabilizado, sigue'],
  panic: ['¡NOS RODEAN!', '¡NO AGUANTO MÁS!', '¡RETIRADA!'],
  calm: ['¡Firmes, mantened fuego!', '¡Cierra esa línea!'],
  flare: ['¡Bengala fuera!', '¡Luz en el cruce!'],
  grenade: ['¡GRANADA FUERA!', '¡Fuego en el agujero!'],
  sniper: ['Blanco fijado', 'Tiro limpio', '¡Especial abatido!'],
  recruit: ['¡Refuerzo en línea!', 'En posición, órdenes'],
  barricade: ['Sacos desplegados', 'Línea reforzada'],
  airstrike: ['¡Napalm en camino!', '¡Despejad el blanco!'],
  supply: ['Convoy en el puente sur', 'Cajas en el FOB'],
  civ: ['¡Civiles a salvo!', '¡Escoltadlos al puente!'],
  brute: ['¡BRUTO ROMPELÍNEAS!', '¡Fuego concentrado!'],
  screamer: ['¡AULLADOR! ¡Abatidlo!', '¡Llama a la horda!'],
  spitter: ['¡Ácido en la línea!', '¡Escupidor al frente!'],
  heli: ['¡ÁGUILA-1 EN PLATAFORMA!', '¡A LA EXTRACCIÓN!'],
  rescueCiv: ['¡Voy por el civil!', '¡Cubridme, saco al civil!', 'Civil avistado, voy'],
  escortCiv: ['Escoltando al puente', 'Conmigo, por aquí', 'Civil cubierto, avanza'],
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
};
