import { WAVES } from '../config.js';
import { allowMetro } from './operation.js';

// M2 concentra todo el fuego en una avenida. M1 ya recibe ataques por tres calles.
export const DIFFICULTIES = {
  clasico: { name: 'Clásico', hint: 'Las cinco oleadas originales, sin incursiones.' },
  tactico: { name: 'Táctico', hint: 'Incursiones por el metro y más fuego a distancia.' },
  asedio: { name: 'Asedio', hint: 'Hordas más densas, resistentes y rápidas.' },
};
export const DEFAULT_DIFFICULTY = 'tactico';
export function difficultyId(id) {
  return Object.hasOwn(DIFFICULTIES, id) ? id : DEFAULT_DIFFICULTY;
}

const classic = { count:1, hp:1, speed:1, ranged:1, reach:1, cooldown:1, raid:0 };
const profiles = {
  encrucijada: {
    clasico: classic,
    tactico: { count:1, hp:1.04, speed:1, ranged:1.2, reach:1.06, cooldown:.93, raid:6 },
    asedio: { count:1.10, hp:1.16, speed:1.06, ranged:1.35, reach:1.12, cooldown:.8, raid:10 },
  },
  corredor: {
    clasico: classic,
    tactico: { count:1.15, hp:1.35, speed:1.08, ranged:1.45, reach:1.24, cooldown:.8, raid:16 },
    asedio: { count:1.22, hp:1.46, speed:1.12, ranged:1.6, reach:1.30, cooldown:.73, raid:22 },
  },
};

export function pressure(world) {
  return (profiles[world.mapId] || profiles.encrucijada)[world.difficulty];
}

export function waveCounts(world) {
  const p = pressure(world);
  const o=world.op;
  const scale=!o?1:o.mode==='survival'?Math.min(1.65,1+.04*Math.max(0,o.round-5)):
    [.95,.95,.93,.97,.99,1,1.02,1.03,1.03,1.06][o.index];
  // El triaje y los andenes canalizan el fuego de los veteranos. Dar tiempo
  // para ocupar los puestos y aumentar la afluencia al abrirse los flancos.
  const ramp=o&&o.mode!=='survival'&&p.raid?(o.index===2?.065:o.index===3?.03:0)*world.waveIndex:0;
  const mult = (world.mapDef.zombieSpawnMult || 1) * p.count*(scale+ramp);
  const counts = {};
  for (const [type,n] of Object.entries(WAVES[world.waveIndex].counts)) {
    const ranged = type === 'spitter' || type === 'hurler';
    counts[type] = Math.round(n * mult * (ranged ? p.ranged : 1));
  }
  if (p.raid && !world.waveIndex) counts.hurler = Math.ceil(p.raid / 4);
  if(o){
    // Los mutantes sustituyen parte de la horda. La presión sube sin vaciar
    // una cola de enemigos inalcanzable en el tiempo restante de la oleada.
    const level=o.mode==='survival'?Math.min(10,o.round+1):o.index+1;
    const n=world.waveIndex;
    const types=[
      ['armored',1,1,1.3],['hound',2,0,2.1],['carrier',2,2,.75],
      ['climber',3,0,1.3],['digger',4,0,.4],['bloated',5,0,1.1],
      ['demolisher',5,1,.85],['plague',6,1,.67],['stalker',7,0,1.5]
    ];
    for(const [type,chapter,wave,factor] of types){
      if(level<chapter||n<wave)continue;
      const frequent=(type==='hound'&&o.pattern==='Estampida')||
        (type==='demolisher'&&o.pattern==='Ruptura')||(type==='stalker'&&o.pattern==='Distracción');
      const count=Math.ceil(factor*(n+2)*mult*(frequent?2:1));
      counts[type]=count;
      const replace=type==='hound'||type==='climber'||type==='stalker'?'runner':'walker';
      counts[replace]=Math.max(1,counts[replace]-count);
    }
  }
  return counts;
}

// El plan es visible en preparación. Solo se dispara con el reloj de simulación.
// Las soldaduras terminadas a tiempo anulan la salida por esa boca.
export function planRaids(world) {
  const base = pressure(world).raid;
  const i = world.waveIndex;
  world.raids = [];
  if (!base || !world.grates.length || !allowMetro(world)) return;
  const times = i === 0 ? [7] : i < 3 ? [7, 19] : [7, 19, 32];
  // En el hospital y el metro las bocas flanquean los puntos de trabajo.
  // Su aviso deja margen para cubrirlas, minarlas o sellarlas.
  const extra=world.mapId==='hospital'?5+i:world.mapId==='metro'?3+i:0;
  for (const [index,at] of times.entries()) {
    const grate = world.grates[i === 0 ? 0 : (index + 1) % world.grates.length];
    world.raids.push({ grateId:grate.id, at, size:base + i * 2 + extra });
  }
}

export function leadingRaider(world) {
  let front = null;
  for (const z of world.zombies) if (z.alive && z.raider && (!front || z.z > front.z)) front = z;
  return front;
}

export function raidCountdown(world) {
  const raid = world.raids[0];
  return raid ? (world.phase === 'prep' ? raid.at : Math.max(0, Math.ceil(raid.at + world.phaseTimer - WAVES[world.waveIndex].duration - 1e-6))) : 0;
}
