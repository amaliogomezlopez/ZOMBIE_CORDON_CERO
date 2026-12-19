import assert from 'node:assert/strict';
import { SIM_DT, SIM_HZ, WAVES } from '../src/config.js';
import * as sim from '../src/sim/world.js';
import { stepSimulation } from '../src/sim/ai.js';
import { toolLock } from '../src/sim/tools.js';
import { DIFFICULTIES } from '../src/sim/difficulty.js';

// Política reproducible con el mismo presupuesto, ventanas de reacción y
// restricciones de despliegue que el jugador. Ninguna mejora externa.
function command(w, state) {
  const m2 = w.mapId === 'corredor';
  const can = tool => !toolLock(w, tool);
  if (can('supply')) sim.callSupplyTruck(w);
  if (w.phase === 'prep') {
    if (state.prepared === w.waveIndex) return;
    state.prepared = w.waveIndex;
    const posts = m2 ? [[-6,4],[6,17],[-5,19],[3,12]] : [[-6,13],[6,13],[2,17],[-3,18],[4,21]];
    for (const [x,z] of posts) {
      if (can('turret') && w.turrets.every(t=>Math.hypot(t.x-x,t.z-z)>2)) sim.deployTurret(w,x,z,x,z-6);
    }
    for (const g of w.grates) if (can('mine') && (w.waveIndex || g===w.grates[0])) sim.placeMinefield(w,g.x,g.z);
    while (can('recruitRifle') && w.supplies>=120) sim.recruitSoldier(w,'FUS',0,13);
    return;
  }
  w.priority = w.zombies.some(z=>z.raider) ? 'bridge' : 'ranged';
  const t = w.tank;
  if (can('tank') && (!t.active || t.hp<t.maxHp*.4)) sim.callTank(w);
  const elapsed = WAVES[w.waveIndex].duration - w.phaseTimer;
  if (elapsed < 3 && can('drone')) sim.deployDrone(w,0,m2 ? -4 : 7);
  if (can('flare') && elapsed>=5 && elapsed<=7) {
    const g = w.grates[w.waveIndex ? 1 : 0];
    sim.throwFlare(w,g.x,g.z-4);
  }
  if (can('airstrike')) {
    const allies = [...w.soldiers,...w.civilians].filter(a=>a.alive&&!a.saved);
    for (const z of w.zombies) {
      if (allies.some(a=>Math.hypot(a.x-z.x,a.z-z.z)<10)) continue;
      if (w.zombies.filter(a=>(a.x-z.x)**2+(a.z-z.z)**2<=7**2).length>=19) {
        sim.callAirstrike(w,z.x,z.z);
        break;
      }
    }
  }
  if (can('ammoDrop') && w.soldiers.filter(s=>s.alive && !s.ammo).length>=3) {
    const s = w.soldiers.find(s=>s.alive && !s.ammo);
    sim.dropAmmoSupply(w,s.x,s.z);
  }
}

function play(map,seed,mode,policy) {
  let state=seed;
  Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const w=sim.createInitialWorld(map,seed,mode);
  const memory={}, waves=[];
  w.started=true;
  let peak=0, peakRaid=0;
  for(let tick=0;tick<500*SIM_HZ && !w.ended;tick++) {
    if (tick%SIM_HZ===0 && (policy==='mando' || (policy==='preparacion' && w.phase==='prep'))) command(w,memory);
    const index=w.waveIndex;
    stepSimulation(w,SIM_DT);
    w.pendingEvents.length=0;
    assert(w.supplies>=0 && w.bridgeHp>=0);
    peak=Math.max(peak,w.zombies.length);
    peakRaid=Math.max(peakRaid,w.zombies.filter(z=>z.raider).length);
    if(w.waveIndex!==index || w.ended) {
      waves.push([w.soldiers.filter(s=>s.alive).length,w.bridgeHp,peak,peakRaid,Math.round(w.supplies)]);
      peak=peakRaid=0;
    }
  }
  assert(w.ended);
  console.log(mode,map,seed,policy,w.victory?'victoria':w.bridgeHp?'bajas':'puente',waves.map(row=>row.join('/')).join(' '));
  return w.victory;
}

const [mode='tactico',control='ambos',...args]=process.argv.slice(2);
assert(Object.hasOwn(DIFFICULTIES,mode) && ['mando','auto','ambos','preparacion','todos'].includes(control));
const seeds=args.length?args.map(Number):[12345,21111,43211];
assert(seeds.every(Number.isSafeInteger));
console.log('Por etapa: efectivos tras refuerzos / puente / pico horda / pico incursión / suministros');
const policies=control==='todos'?['auto','preparacion','mando']:control==='ambos'?['auto','mando']:[control];
const scores=new Map();
for (const seed of seeds) for (const map of ['encrucijada','corredor']) for (const policy of policies) {
  const key=map+' · '+policy;
  scores.set(key,(scores.get(key)||0)+Number(play(map,seed,mode,policy)));
}
for (const [label,won] of scores) console.log(label,'·',won+'/'+seeds.length,'victorias');
