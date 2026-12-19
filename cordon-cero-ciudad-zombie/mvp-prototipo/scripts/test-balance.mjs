import assert from 'node:assert/strict';
import { SIM_DT, SIM_HZ, WAVES, SQUAD_ROSTER } from '../src/config.js';
import { badges, freshCareer, readCareer, rankOf, settle, unlocked } from '../src/career.js';
import * as sim from '../src/sim/world.js';
import { stepSimulation } from '../src/sim/ai.js';
import { toolLock } from '../src/sim/tools.js';
import { DIFFICULTIES } from '../src/sim/difficulty.js';
import { MISSIONS } from '../src/operations.js';
import { command as issue } from '../src/sim/commands.js';
import { isAvailable } from '../src/sim/operation.js';
import { dispatch } from '../src/sim/support.js';

function missionOrders(w, one=false) {
  for(const n of w.op.nodes){
    if(!isAvailable(w,n)||n.kind==='dock'||w.soldiers.some(s=>s.alive&&!s.downed&&s.assignment===n.id))continue;
    const crew=w.soldiers.filter(s=>s.alive&&!s.assignment&&!s.downed&&!s.pinnedBy&&!s.isElevated&&s.ammo>0)
      .sort((a,b)=>Math.hypot(n.x-a.x,n.z-a.z)-Math.hypot(n.x-b.x,n.z-b.z));
    if(crew.length){
      issue(w,'escort',n,n,n,crew.slice(0,n.kind==='exit'?6:n.kind==='escort'?4:2));
      if(one)return true;
    }
  }
  const boss=w.zombies.find(z=>z.alive&&z.boss);
  if(boss&&(!one||!w.soldiers.some(s=>s.alive&&s.mark===boss.id))){
    issue(w,'focus',boss);
    if(one)return true;
  }
  if(!w.power.online){
    const engineer=w.soldiers.find(s=>s.alive&&!s.downed&&s.role==='ING');
    if(engineer&&!engineer.assignment&&!engineer.order){
      engineer.order={type:'power',source:'player'};
      return true;
    }
  }
}

// Política reproducible con el mismo presupuesto, ventanas de reacción y
// restricciones de despliegue que el jugador. Ninguna mejora externa.
function command(w, state, one=false) {
  const m2 = w.mapId === 'corredor';
  const can = tool => !toolLock(w, tool);
  if (can('supply')) {
    sim.callSupplyTruck(w);
    if(one)return true;
  }
  if(w.op && w.phase!=='prep'){
    const sent=missionOrders(w,one);
    if(one&&sent)return true;
  }
  if (w.phase === 'prep') {
    if (state.prepared === w.waveIndex) return;
    state.prepared = w.waveIndex;
    if(state.mobile&&!w.op.assets.some(a=>a.type==='humvee'))dispatch(w,'humvee',{x:-4,z:6});
    const posts = m2 ? [[-6,4],[6,17],[-5,19],[3,12]] : [[-6,13],[6,13],[2,17],[-3,18],[4,21]];
    for (const [x,z] of posts) {
      if (can('turret') && w.turrets.every(t=>Math.hypot(t.x-x,t.z-z)>2)) sim.deployTurret(w,x,z,x,z-6);
    }
    for (const g of w.grates) if (can('mine') && (w.waveIndex || g===w.grates[0])) sim.placeMinefield(w,g.x,g.z);
    while (can('recruitRifle') && w.supplies>=120) if(!sim.recruitSoldier(w,'FUS',0,13))break;
    return;
  }
  const priority = w.zombies.some(z=>z.raider&&(!one||z.alive&&!z.hidden)) ? 'bridge' : 'ranged';
  if(w.priority!==priority){
    w.priority=priority;
    if(one)return true;
  }
  const t = w.tank;
  if (can('tank') && (!t.active || t.hp<t.maxHp*.4)) {
    sim.callTank(w);
    if(one)return true;
  }
  const elapsed = WAVES[w.waveIndex].duration - w.phaseTimer;
  if (elapsed < (one?13:3) && can('drone')) {
    sim.deployDrone(w,0,m2 ? -4 : 7);
    if(one)return true;
  }
  if (can('flare') && elapsed>=5 && elapsed<=7) {
    const g = w.grates[w.waveIndex ? 1 : 0];
    sim.throwFlare(w,g.x,g.z-4);
    if(one)return true;
  }
  if (can('airstrike')) {
    const allies = [...w.soldiers,...w.civilians].filter(a=>a.alive&&!a.saved);
    const visible=one?w.zombies.filter(z=>z.alive&&!z.hidden):w.zombies;
    for (const z of visible) {
      if (allies.some(a=>Math.hypot(a.x-z.x,a.z-z.z)<10)) continue;
      if (visible.filter(a=>(a.x-z.x)**2+(a.z-z.z)**2<=7**2).length>=19) {
        sim.callAirstrike(w,z.x,z.z);
        if(one)return true;
        break;
      }
    }
  }
  if (can('ammoDrop') && w.soldiers.filter(s=>s.alive && !s.ammo).length>=3) {
    const s = w.soldiers.find(s=>s.alive && !s.ammo);
    sim.dropAmmoSupply(w,s.x,s.z);
    return true;
  }
}

function play(map,seed,mode,policy,profile=null,attempt=0) {
  let state=seed;
  Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const w=sim.createInitialWorld(map,seed,mode,story?{mode:'story',profile:profile||undefined}:null);
  const memory={mobile:attempt>0,next:0}, waves=[];
  w.started=true;
  let peak=0, peakRaid=0;
  for(let tick=0;tick<520*SIM_HZ && !w.ended;tick++) {
    if(policy==='objetivos'&&!w.op.outro&&w.phase!=='prep'&&tick%SIM_HZ===0)missionOrders(w);
    // Durante la preparación se puede pausar. En el ensayo por intervalos solo
    // se toma una decisión cada cinco segundos de combate, incluido el socorro.
    const one=policy==='intervalos'&&w.phase!=='prep';
    const scheduled=policy==='intervalos'?(!one||tick>=memory.next):
      policy==='progreso'||policy==='mando'||(policy==='preparacion'&&w.phase==='prep');
    if (!w.op?.outro && tick%SIM_HZ===0 && scheduled) {
      if(one)memory.next=tick+5*SIM_HZ;
      const busy=command(w,memory,one);
      if(profile && (!one||!busy) && w.op.aid && !w.soldiers.some(s=>s.alive&&s.assignment==='aid')){
        const n=w.op.aid;
        const crew=w.soldiers.filter(s=>s.alive&&!s.downed&&!s.pinnedBy&&!s.isElevated&&!s.assignment&&s.ammo)
          .sort((a,b)=>Math.hypot(n.x-a.x,n.z-a.z)-Math.hypot(n.x-b.x,n.z-b.z));
        if(crew.length)issue(w,'escort',n,n,n,crew.slice(0,2));
      }
    }
    const index=w.waveIndex;
    stepSimulation(w,SIM_DT);
    w.pendingEvents.length=0;
    assert(w.supplies>=0 && w.bridgeHp>=0);
    if(tick%SIM_HZ===0){
      for(const a of [...w.soldiers,...w.zombies,...(w.op?.assets||[])])assert(Number.isFinite(a.x+a.z+a.hp),a.id);
      for(const c of w.civilians)assert(Number.isFinite(c.x+c.z),c.id);
    }
    peak=Math.max(peak,w.zombies.length);
    peakRaid=Math.max(peakRaid,w.zombies.filter(z=>z.raider).length);
    if(w.waveIndex!==index || w.ended) {
      waves.push([w.soldiers.filter(s=>s.alive).length,w.bridgeHp,peak,peakRaid,Math.round(w.supplies)]);
      peak=peakRaid=0;
    }
  }
  assert(w.ended);
  const outcome=w.victory?'victoria':w.op?.failure||(!w.bridgeHp?'puente':'bajas');
  console.log(mode,map,seed,policy,outcome,waves.map(row=>row.join('/')).join(' '));
  if(profile)settle(w,profile);
  return w.victory;
}

// Campaña con sucesión real de desbloqueos, bajas y equipo. Un fallo obliga
// a repetir la misión, con otra partida completa y el mismo expediente.
function playCampaign(seed,mode,control){
  const compare=control==='comparar';
  let career=freshCareer(),attempts=0,limited=0,idle=0;
  for(const [i,m] of MISSIONS.entries()){
    assert(unlocked(career,i));
    const stars=badges(career);
    for(const s of SQUAD_ROSTER){
      if(rankOf(career.roster[s.id]?.xp||0))career.branch[s.id]=['MED','MG','SNP','FUS'].includes(s.role)?1:0;
      career.gear[s.id]=s.role==='MG'&&stars>=4?'heavy':
        s.id==='s4'&&stars>=6?'launcher':
        s.role==='FUS'&&stars>=1?'armor':s.role==='SNP'?'marksman':'standard';
    }
    // Misma semilla, veteranos y equipo de la primera tentativa. La partida
    // de referencia no altera el expediente que se usa en la campaña real.
    if(compare){
      if(play(m.id,seed,mode,'auto',structuredClone(career)))idle++;
      if(play(m.id,seed,mode,'objetivos',structuredClone(career)))limited++;
    }
    for(let k=0;k<5;k++){
      attempts++;
      // Replantear la defensa tras perder. Desde el segundo intento se
      // prioriza la patrulla móvil. Desde el tercero se modifica la armería.
      if(k===2&&stars>=6)Object.assign(career.gear,{
        s1:'armor',s2:'launcher',s3:'heavy',s5:'heavy',s8:'fire',s9:'heavy',s10:'armor'
      });
      const before=JSON.stringify(career);
      const won=play(m.id,seed+k*31,mode,control==='intervalos'?'intervalos':'progreso',career,k);
      if(won)break;
      assert.equal(JSON.stringify(career),before);
    }
    assert(career.medals[i]>0,'La patrulla no superó '+m.name);
    career=readCareer(JSON.parse(JSON.stringify(career)));
    assert.equal(career.wins,i+1);
    assert(Object.values(career.roster).every(s=>Number.isFinite(s.xp)&&s.xp>=0));
  }
  console.log('Expediente',seed,'·',career.wins,'victorias en',attempts,'partidas ·',badges(career),'estrellas ·',career.saved,'civiles');
  if(compare){
    console.log('Sin intervención con veteranos',seed,'·',idle+'/10 victorias');
    console.log('Solo objetivos con veteranos',seed,'·',limited+'/10 victorias');
  }
}

const story=process.argv[2]==='--historia';
const [mode='tactico',control='ambos',...args]=process.argv.slice(story?3:2);
const campaign=['progreso','comparar','intervalos'].includes(control);
assert(Object.hasOwn(DIFFICULTIES,mode) && (['mando','auto','ambos','preparacion','todos'].includes(control)||story&&(control==='objetivos'||campaign)));
const seeds=args.length?args.map(Number):[12345,21111,43211];
assert(seeds.every(Number.isSafeInteger));
console.log('Por etapa: efectivos tras refuerzos / puente / pico horda / pico incursión / suministros');
const policies=control==='todos'?['auto','preparacion','mando']:control==='ambos'?['auto','mando']:campaign?[]:[control];
if(campaign)for(const seed of seeds)playCampaign(seed,mode,control);
const scores=new Map();
const maps=story?MISSIONS.map(m=>m.id):['encrucijada','corredor'];
for (const seed of seeds) for (const map of maps) for (const policy of policies) {
  const key=map+' · '+policy;
  scores.set(key,(scores.get(key)||0)+Number(play(map,seed,mode,policy)));
}
for (const [label,won] of scores) console.log(label,'·',won+'/'+seeds.length,'victorias');
