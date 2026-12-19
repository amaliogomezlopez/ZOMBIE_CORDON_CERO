import { test,beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, EXTRA, canReadExtra } from '../src/operations.js';
import { ZOMBIE_TYPES, SIM_DT, MAX_ZOMBIES } from '../src/config.js';
import { mulberry32 } from '../src/maps.js';
import { freshCareer, challenges, rating, readCareer, settle, unlocked, rankOf, exportCareer, importCareer } from '../src/career.js';
import * as sim from '../src/sim/world.js';
import { navigatorFor, nextBend, clearPath } from '../src/sim/navigation.js';
import { stepSimulation } from '../src/sim/ai.js';
import { operationWave, tickMission, planFronts, frontZone, moveVehicle, missionFailure, isAvailable } from '../src/sim/operation.js';
import { waveCounts } from '../src/sim/difficulty.js';
import { command, selectTeam, teamOf, tickOrders } from '../src/sim/commands.js';
import { costOf, dispatch, grid, tickSupport, supportLock } from '../src/sim/support.js';
import { launchIncident, tickIncidents } from '../src/sim/incidents.js';
import { tickMutants, specialTarget } from '../src/sim/mutants.js';
import { handsOccupied } from '../src/sim/fpv.js';
import { toolLock } from '../src/sim/tools.js';
import { sceneSound } from '../src/audio/scenes.js';
import { frontReport } from '../src/view/alerts.js';

beforeEach(()=>{Math.random=mulberry32(10291)});
const world=(i=0,options={},seed=12345)=>{
  const w=sim.createInitialWorld(MISSIONS[i].id,seed,'tactico',{mode:'story',...options});
  w.started=true;
  return w;
};
const step=(w,n,fn=stepSimulation)=>{
  for(let i=0;i<n&&!w.ended;i++)fn(w,SIM_DT);
};
function wave(w,n){
  w.waveIndex=n;w.op.round=n+1;planFronts(w);
}
const move=(a,b)=>{a.x=b.x;a.z=b.z};
const near=(a,b,r=3)=>Math.hypot(a.x-b.x,a.z-b.z)<r;
const mutant=w=>tickMutants(w,SIM_DT,(_,s,damage)=>{s.hp-=damage});

test('El tanque intacto no cobra dos veces y vuelve a admitir una recarga cuando consume munición',()=>{
  const w=world();
  w.supplies=480;
  assert(sim.callTank(w));
  assert.equal(toolLock(w,'tank').lock,'LISTO');
  assert(!sim.callTank(w));
  assert.equal(w.supplies,360);
  w.tank.mgAmmo--;
  assert.equal(toolLock(w,'tank'),null);
  assert(sim.callTank(w));
  assert.equal(w.supplies,240);
  assert.equal(w.tank.mgAmmo,w.tank.maxMgAmmo);
});

test('Al reintentar se conserva la repetición previa y se descarta la oleada fallida',()=>{
  const w=world();
  w.time=15;sim.recordAARFrame(w);
  wave(w,1);w.time=50;sim.saveLevelCheckpoint(w);
  w.time=80;w.bridgeHp=0;sim.recordAARFrame(w);
  sim.restartCurrentLevel(w);
  sim.restartCurrentLevel(w);
  assert.deepEqual(w.aarFrames.map(f=>[f.t,f.wave]),[[0,1],[15,1],[50,2]]);
  assert(w.aarFrames.every(f=>f.bridge===100));
});

test('El informe sigue el plano y la oleada real, sin ocultar el final de una supervivencia larga',()=>{
  const w=world(5,{mode:'survival'});
  const [a,b]=w.vehicles;
  const frame=w.aarFrames[0];
  assert.equal(frame.vehicles.length,w.vehicles.length);
  assert.equal(frame.vehicles[0][2],-a.rot);
  b.x+=3;
  assert.notEqual(frame.vehicles[1][0],b.x);
  for(let i=0;i<182;i++) {
    w.op.round=1+Math.floor(i/20);
    w.time+=3;
    sim.recordAARFrame(w);
  }
  assert.equal(w.aarFrames.length,180);
  assert.equal(w.aarFrames[0].t,9);
  for(let i=0;i<201;i++)sim.spawnZombie(w,'walker',0,0);
  const boss=sim.spawnZombie(w,'docker',-2,0);
  w.zombies[0].hidden=true;
  w.zombies[1].under=true;
  sim.recordAARFrame(w);
  const f=w.aarFrames.at(-1);
  assert.equal(f.wave,10);
  assert.equal(f.zombies.length,600);
  assert.equal(f.zombies.at(-1),2);
  boss.x+=3;
  assert.notEqual(f.zombies.at(-3),Math.round(4*boss.x));
  assert.equal(f.soldiers[0][2],teamOf(w.soldiers[0]));
});

test('La ficha de objetivos y las estrellas se rigen por los mismos límites',()=>{
  for(const [i,m] of MISSIONS.entries()){
    const w=world(i);
    w.victory=true;
    assert.equal(rating(w),1,m.name);
    w.civsSaved=19;w.gratesWelded=2;w.op.aids=1;w.op.early=true;
    const [silver,gold]=challenges(w);
    assert(silver.met&&gold.met);
    assert.equal(silver.label,m.secondary);
    assert.equal(gold.label,m.gold);
    assert.equal(rating(w),3,m.name);
    if(i===2||i===6||i===9)w.soldiers.slice(0,3).forEach(s=>s.alive=false);
    else if(i===1||i===5)w.op.nodes[0].hp=59;
    else if(i===4||i===8){w.op.early=false;wave(w,4);assert(challenges(w)[1].failed)}
    else w.bridgeHp=74;
    assert.equal(rating(w),2,m.name);
  }
});

test('Nombres únicos, escuadras compensadas y bajas conservadas al sustituir las tarjetas',()=>{
  for(const hardcore of [false,true]){
    const p=freshCareer(),w=world(2,{hardcore,profile:p});
    const original=w.soldiers[0];
    for(let i=0;i<10;i++)assert(sim.recruitSoldier(w,'FUS',0,13,true));
    const counts=()=>[0,1,2].map(team=>w.soldiers.filter(s=>teamOf(s)===team).length);
    assert.deepEqual(counts(),[8,7,7]);
    original.alive=false;original.kills=13;
    assert(sim.recruitSoldier(w,'EXO',0,13,true));
    assert.deepEqual(counts(),[8,7,7]);
    assert.equal(w.soldiers.length,22);
    assert.equal(w.replacements,1);
    assert.equal(w.op.fallen[original.id].kills,13);
    sim.saveLevelCheckpoint(w);
    for(let i=0;i<30;i++){
      w.soldiers[0].alive=false;
      assert(sim.recruitSoldier(w,'FUS',0,13,true));
      const names=w.soldiers.map(s=>s.name.split(' "')[0].split(' ').at(-1));
      assert.equal(new Set(names).size,22);
      assert(!names.includes('undefined'));
    }
    assert.equal(w.replacements,31);
    assert.equal(Object.keys(w.op.fallen).length,12);
    sim.restartCurrentLevel(w);
    assert.equal(w.replacements,1);
    assert.equal(Object.keys(w.op.fallen).length,1);
    w.victory=true;w.civsSaved=20;
    assert.equal(rating(w),2,'Reponer la baja no da la estrella de pelotón intacto');
    settle(w,p);
    assert.equal(p.roster[original.id].lost,hardcore);
    assert.equal(p.roster[original.id].wounded,!hardcore);
    assert.equal(p.roster[original.id].kills,13);
    assert(Number.isFinite(p.roster[original.id].xp));
    const next=world(3,{profile:p,hardcore});
    assert(next.soldiers[0].reserve);
    next.victory=true;settle(next,p);
    assert.equal(world(4,{profile:p,hardcore}).soldiers[0].reserve===true,hardcore);
  }
});

test('El radar distingue entradas, oculta emboscadas, agrupa alertas próximas y despeja el aviso',()=>{
  const w=world(5);wave(w,4);
  const a=w.op.fronts[0],b=w.op.fronts[1];
  const h=sim.spawnZombie(w,'stalker',a.x,a.z);
  sim.spawnZombie(w,'walker',b.x,b.z).under=true;
  assert.deepEqual(frontReport(w).counts,[0,0,0,0]);
  h.hidden=false;
  assert.deepEqual(frontReport(w).counts,[1,0,0,0]);
  w.soldiers[0].pinnedBy='z1';
  Object.assign(w.soldiers[0],{x:0,z:0});
  sim.spawnZombie(w,'walker',0,23);
  sim.spawnZombie(w,'walker',0,24);
  sim.spawnZombie(w,'walker',-11,9);
  w.op.hazards.push({type:'tunnel',x:-11,z:10});
  const copy=structuredClone(w.op);
  const report=frontReport(w);
  assert.deepEqual(report.points.map(p=>p.label),['Paso sur','Placaje','Babor']);
  assert.equal(report.points[0].z,24);
  assert.deepEqual(w.op,copy);
  w.soldiers[0].pinnedBy=null;w.zombies=[];w.op.hazards.length=0;
  assert.deepEqual(frontReport(w),{counts:[0,0,0,0],points:[]});
});

test('Las dos entradas y diez salidas suenan, dejan margen y respetan la duración del plano',()=>{
  const ctx={createBuffer(ch,n,hz){
    assert.equal(ch,1);
    const data=new Float32Array(n);
    return {duration:n/hz,getChannelData:()=>data};
  }};
  for(const {id} of MISSIONS){
    for(const entry of [false,true]){
      if(entry&&!['cibeles','puerto'].includes(id))continue;
      const length=entry?6:5.5;
      const track=sceneSound(ctx,id,entry,length);
      assert.equal(track.duration,length);
      const data=track.getChannelData(0);
      const peak=data.reduce((max,v)=>Math.max(max,Math.abs(v)),0);
      assert(peak>.06&&peak<.95,id+' '+peak);
      assert(Math.abs(data[0])<.001&&Math.abs(data.at(-1))<.001);
    }
  }
});

test('La última postal exige ambas ciudades y el viaducto en el mismo expediente, en cualquier orden',()=>{
  assert.equal(EXTRA.story.length,4);
  const normal=freshCareer(),extreme=freshCareer();
  normal.secrets.push('cibeles','puerto');
  assert(!canReadExtra(normal));
  extreme.medals.fill(1);
  extreme.secrets.push('puerto');
  assert(!canReadExtra(extreme));
  extreme.secrets.push('cibeles');
  normal.medals.fill(2);
  for(const p of [normal,extreme])assert(canReadExtra(readCareer(p)));
  normal.medals[4]=0;
  assert(!canReadExtra(readCareer(normal)));
});
test('Diez misiones, salidas alcanzables, accesos de la horda y zonas de trabajo libres',()=>{
  assert.equal(MISSIONS.length,10);
  assert.equal(new Set(MISSIONS.map(m=>m.end)).size,10);
  for(const [i,m] of MISSIONS.entries()){
    const w=world(i),nav=navigatorFor(w),heavy=navigatorFor(w,'heavy');
    assert.equal(w.mapId,m.id);
    assert.equal(w.op.seed,12345);
    assert.equal(m.story.length,5);
    assert(!operationWave(w).extraction);
    for(const a of [...w.op.nodes,...w.grates,...w.mapDef.civSpots,...w.soldiers.filter(s=>!s.isElevated),
      ...w.sniperPosts,w.mapDef.generator,w.mapDef.fobDepot]){
      assert(clearPath(nav,a.x,a.z,a.x,a.z),m.id+' ocupado '+(a.id||a.x));
      assert.notEqual(nextBend(nav,a,0,w.mapDef.canalZ+4),a,m.name);
    }
    for(const area of w.mapDef.spawnZones){
      for(const x of [area.minX,area.maxX])for(const z of [area.minZ,area.maxZ]){
        const a={x,z};
        assert(clearPath(heavy,x,z,x,z),JSON.stringify({area,a}));
        assert.notEqual(nextBend(heavy,a,0,w.mapDef.canalZ+4),a,m.id);
      }
    }
  }
});
test('La visita a Cibeles y el puerto conserva los 25 segundos de preparación y no se repite al reintentar',()=>{
  for(const index of [0,5]){
    const w=world(index,{flyover:true});
    const intro=w.op.intro,initial=w.levelCheckpoint;
    step(w,46);
    assert(intro.time>2&&intro.time<2.5);
    assert.equal(w.time,0);
    if(index===0)intro.skip=true;
    for(let i=0;i<80&&w.op.intro;i++)stepSimulation(w,SIM_DT);
    assert.equal(w.op.intro,null);
    assert.equal(w.phaseTimer,25);
    assert.equal(w.time,0);
    step(w,20);
    assert(Math.abs(w.phaseTimer-24)<.001);
    sim.restartCurrentLevel(w);
    assert.equal(w.op.intro,null);
    assert.equal(w.phaseTimer,25);
    assert.equal(initial.op.intro.time,0);
    assert.equal(w.levelCheckpoint.op.intro,null);
  }
});
test('Cibeles enseña un solo frente y las pinzas activan varios flancos de forma gradual',()=>{
  const w=world();
  for(let i=0;i<2;i++){
    wave(w,i);assert.equal(w.op.fronts.length,1);assert(!operationWave(w).openGrates);
    sim.startWaveActive(w);
    assert(w.zombies.every(z=>z.z<=-30));
  }
  wave(w,2);
  assert.equal(w.op.fronts.length,2);
  assert.equal(w.op.pattern,'Distracción');
  for(let i=0;i<20;i++)assert.equal(frontZone(w).id,w.op.fronts[0].id);
  w.op.elapsed=22;
  assert.equal(new Set(Array.from({length:80},()=>frontZone(w).id)).size,2);
  const last=world(9);wave(last,4);
  assert.equal(last.op.fronts.length,5);
  const types=new Set();
  for(const [i] of MISSIONS.entries()){
    const w=world(i);wave(w,4);
    for(const [id,n] of Object.entries(waveCounts(w)))if(n)types.add(id);
  }
  assert.equal(Object.keys(ZOMBIE_TYPES).length,23);
  for(const [id,type] of Object.entries(ZOMBIE_TYPES))if(!type.boss&&id!=='rat')assert(types.has(id),id);
});
test('El refugio de Cibeles espera la orden de apertura y libera una sola vez a cuatro vecinos',()=>{
  const w=world(),n=w.op.nodes[0],s=w.soldiers[0];
  move(s,n);tickMission(w,5,sim);
  assert(!n.done&&n.progress===0);
  assert.equal(command(w,'escort',n,n,n,[s]),'');
  const before=w.civilians.length;
  tickMission(w,5,sim);tickMission(w,5,sim);
  assert.equal(w.civilians.length,before+4);
  assert(n.done&&!s.assignment);
  assert(missionFailure(w));
  w.civsSaved=4;assert.equal(missionFailure(w),'');
});
test('El convoy cruza la línea C en cincuenta trazados y se detiene si no hay escolta',()=>{
  for(let seed=11111;seed<99999;seed+=1777){
    const w=world(1,{},seed),n=w.op.nodes[0];
    wave(w,4);w.soldiers.length=0;
    tickMission(w,1,sim);assert.equal(n.progress,0);
    const goal={x:0,z:w.mapDef.canalZ+3};
    for(let i=0;i<1200&&!n.done;i++)n.done=moveVehicle(w,n,goal,2.1,SIM_DT);
    assert(n.done&&near(n,goal,1.3),'Semilla '+seed);
  }
  const w=world(1),n=w.op.nodes[0];
  wave(w,4);
  move(w.soldiers[0],n);
  tickMission(w,1,sim);
  assert.equal(n.progress,0);
  assert.equal(command(w,'escort',n,n,n,[w.soldiers[0]]),'');
  tickMission(w,1,sim);
  assert(n.progress>0);
  // El acceso al puente se estrecha en z=32. Antes hay arcén y el camión puede rodear el muro.
  sim.addBarricadeSegment(w,-11,32,11,32,1,false,'concrete');
  assert(!moveVehicle(w,n,{x:0,z:35},2.1,SIM_DT));
  assert(n.blocked);
  for(const b of w.barricades)if(b.z===32&&Math.abs(b.x)<3)b.hp=0;
  for(let i=0;i<1200&&!n.done;i++)n.done=moveVehicle(w,n,{x:0,z:35},2.1,SIM_DT);
  assert(n.done&&!n.blocked);
});
test('Generador, embarcaderos, paneles secuenciales y tres supervivientes exigen su propio desenlace',()=>{
  for(const i of [3,5,7,8,9]){
    const w=world(i),o=w.op;
    wave(w,4);
    if(i===5){
      o.bossDefeated=true;
      assert.equal(missionFailure(w),'');
      o.nodes[0].hp=0;
      assert.match(missionFailure(w),/Embarcadero/);continue;
    }
    assert(missionFailure(w));
    if(i===9){
      assert(!isAvailable(w,o.nodes[0]));
      o.bossDefeated=true;
      for(const s of w.soldiers.slice(0,2))move(s,o.nodes[0]);
      tickMission(w,7,sim);
      assert(!o.nodes[0].done);
      move(w.soldiers[2],o.nodes[0]);
    }
    if(i===7||i===8)assert(!isAvailable(w,o.nodes[1]));
    for(const n of o.nodes){
      assert(isAvailable(w,n));move(w.soldiers[0],n);
      if(n.kind==='work'){
        tickMission(w,7,sim);assert.equal(n.progress,0);
        assert.equal(command(w,'escort',n,n,n,[w.soldiers[0]]),'');
      }
      tickMission(w,7,sim);assert(n.done);
    }
    assert.equal(missionFailure(w),'');
    if(i===3){w.power.online=false;assert(missionFailure(w))}
  }
});
test('El tiempo de los diez finales pertenece a la simulación y el fallo no concede una victoria',()=>{
  for(const [i] of MISSIONS.entries()){
    const w=world(i);
    wave(w,4);w.phase='active';w.phaseTimer=0;
    w.civsSaved=4;w.op.bossDefeated=true;w.op.nodes.forEach(n=>n.done=true);
    step(w,1);assert(w.op.outro&&w.victory&&!w.ended);
    const old=w.kills;
    step(w,40);assert(!w.ended);
    step(w,80);assert(w.ended&&w.victory&&w.kills===old);
    assert.equal(w.pendingEvents.filter(e=>e.type==='end').length,1);
  }
  const w=world();wave(w,4);w.phase='active';w.phaseTimer=0;
  step(w,1);assert(w.ended&&!w.victory&&!w.op.outro);
});
test('La carrera guarda medallas, experiencia, equipo, reserva temporal y bajas permanentes una sola vez',()=>{
  const p=freshCareer(),w=world();
  assert(unlocked(p,0)&&!unlocked(p,1));
  w.victory=true;w.civsSaved=13;w.op.aids=2;w.op.mechanic=true;
  const [a,b]=w.soldiers;
  a.kills=104;b.alive=false;
  assert.equal(rating(w),3);settle(w,p);settle(w,p);
  assert.deepEqual(w.op.awards.kits,['Perforante','Incendiaria']);
  assert(w.op.awards.promoted.includes(a.name)&&w.op.awards.wounded.includes(b.name));
  assert(unlocked(p,1)&&!unlocked(p,2));assert.equal(p.wins,1);
  assert(rankOf(p.roster[a.id].xp)>0);
  assert(p.roster[b.id].wounded);
  p.branch[a.id]=0;p.gear[a.id]='marksman';
  const w2=world(1,{profile:p,hardcore:true});
  assert(w2.soldiers[1].reserve&&w2.op.mechanic);
  assert.equal(w2.supplies,185+60+45);
  assert(w2.soldiers[0].range>a.range);
  w2.soldiers[0].alive=false;w2.victory=true;
  settle(w2,p);
  assert(!p.roster[b.id].wounded&&p.roster[a.id].lost);
  assert(world(1,{profile:p}).soldiers[0].reserve);
  const copy=structuredClone(p);
  const free=world(2,{profile:p,mode:'free'});free.victory=true;
  settle(free,p);assert.deepEqual(p,copy);
});
test('La copia de un expediente conserva el historial sin mezclar modos ni aceptar archivos incompletos',()=>{
  const profile=freshCareer(),w=world();
  w.victory=true;
  settle(w,profile);
  profile.secrets=['cibeles'];
  profile.best['puerto-asedio']=7;
  profile.squads.s1=2;
  profile.gear.s3='marksman';
  const copy=exportCareer(profile);
  const imported=importCareer(copy);
  assert.deepEqual(imported,readCareer(profile));
  assert.throws(()=>importCareer(copy,true),/normal/);
  assert.throws(()=>importCareer(exportCareer(profile,true)),/extrema/);
  for(const s of ['{','null','{}',JSON.stringify(profile),copy.replace('"version": 1','"version": 5')])
    assert.throws(()=>importCareer(s),/válido/);
  const data=JSON.parse(copy);
  data.profile.medals[4]=3;
  assert.throws(()=>importCareer(JSON.stringify(data)),/válido/);
  imported.secrets.length=0;
  assert.deepEqual(profile.secrets,['cibeles']);
});
test('Un expediente parcial conserva el progreso válido y descarta ventajas sin desbloquear',()=>{
  const p=readCareer({medals:[2,1,0,2],gear:{s1:'fire',s2:'launcher',s3:'toString'},
    roster:{s1:{xp:'???'}},squads:{s2:5},bonus:-91,branch:{s2:4},secrets:'Madrid'});
  assert.deepEqual(p.medals,[2,1,0,0,0,0,0,0,0,0]);
  assert.deepEqual(p.gear,{s1:'fire'});
  assert.deepEqual(p.squads,{});assert.deepEqual(p.branch,{});assert.deepEqual(p.secrets,[]);
  assert(!p.bonus&&!p.roster.s1.xp);
  assert(world(1,{profile:p}).soldiers[0].kit==='fire');
});
test('Reintentar conserva la semilla, los objetivos ya resueltos, la red y las directivas sin mutar el historial',()=>{
  const w=world(4),o=w.op,s=w.soldiers[0];
  wave(w,2);o.nodes[0].done=true;o.grid.turrets=false;
  selectTeam(w,0);assert.equal(command(w,'line',{x:-8,z:5},{x:8,z:5}),'');
  sim.saveLevelCheckpoint(w);
  const prior=w.levelCheckpoint,copy=structuredClone(prior);
  s.directive.x=50;o.nodes[0].done=false;
  sim.restartCurrentLevel(w);tickOrders(w,SIM_DT);
  assert.deepEqual(prior,copy);
  assert(w.op.nodes[0].done&&!w.op.grid.turrets&&w.soldiers[0].directive.x!==50);
  assert.equal(w.op.seed,12345);
  assert.notEqual(w.op,prior.op);
  assert.notEqual(w.soldiers[0].directive,prior.soldiers[0].directive);
});
test('Supervivencia rebasa las cinco oleadas, aumenta la presión y separa el récord por dificultad',()=>{
  const w=world(0,{mode:'survival'});wave(w,4);
  const count=waveCounts(w).walker;
  w.phaseTimer=0;w.phase='active';
  step(w,1);assert.equal(w.op.round,6);assert(!w.ended);
  assert(waveCounts(w).walker>count&&w.supplies>185);
  assert(!operationWave(w).extraction);
  const p=freshCareer();
  settle(w,p);
  assert.equal(p.best['cibeles-tactico'],5);
  assert(!unlocked(p,1));
});

test('Las órdenes distinguen escuadras, relevos, reserva, fuego y cancelación',()=>{
  const w=world(),[s,t,u]=w.soldiers;
  selectTeam(w,0);
  assert(s.selected&&t.selected&&!u.selected);
  for(const a of w.soldiers)a.selected=a===t||a===u;
  selectTeam(w,2,true);
  assert(t.team===2&&u.team===2&&!s.selected);
  const x={x:1,z:22};
  const order=(kind,target=x)=>command(w,kind,target,target,null,[t,u]);
  assert.equal(order('fallback'),'');
  tickOrders(w,SIM_DT);
  assert(t.order?.directive&&!u.order&&u.stance==='hold');
  w.time+=3.5;tickOrders(w,SIM_DT);assert(u.order?.directive);
  assert.equal(order('reserve'),'');
  const z=sim.spawnZombie(w,'hound',-2,w.mapDef.canalZ-3);
  tickOrders(w,SIM_DT);assert(Math.abs(t.order.x-z.x)<1);
  assert.equal(order('focus',z),'');assert.equal(t.mark,z.id);
  z.hidden=true;assert(order('focus',z));
  order('save');assert.equal(u.firePolicy,'save');
  order('suppress');sim.shotModifier(t,z);assert(z.slowTimer>0&&z.slowMult<1);
  order('hold');assert(!t.directive&&t.stance==='hold');
  order('clear');assert(!u.mark&&!t.firePolicy&&t.stance==='auto');
});
test('El transporte protege a los pasajeros y los devuelve a la calle al llegar o al ser destruido',()=>{
  for(const destroyed of [false,true]){
    const w=world(),s=w.soldiers[0];
    for(const a of w.soldiers)a.selected=false;
    assert(supportLock(w,'apc'));
    s.selected=true;
    const goal={x:0,z:22};
    assert.equal(dispatch(w,'apc',goal),'');
    const unit=w.op.assets[0];
    for(let i=0;i<500&&!s.passenger;i++)tickSupport(w,SIM_DT);
    assert.equal(s.passenger,unit.id);
    assert(handsOccupied(s)&&supportLock(w,'apc'));
    assert(!sim.fireFpvShot(w,s,0,-1).fired);
    if(destroyed)unit.hp=0;
    for(let i=0;i<500&&s.passenger;i++)tickSupport(w,SIM_DT);
    assert(!s.passenger&&!unit.boarding&&Number.isFinite(s.x));
    assert(clearPath(navigatorFor(w),s.x,s.z,s.x,s.z));
    assert.equal(w.op.assets.length,Number(!destroyed));
    if(!destroyed)assert(unit.arrived&&near(unit,goal,1.3));
  }
});
test('El transporte espera al grupo, recoge cuatro plazas y baja a toda la escuadra en la calle',()=>{
  const w=world(),goal={x:0,z:24},aboard=new Set();
  for(const [i,s] of w.soldiers.entries())s.selected=i<4;
  assert.equal(dispatch(w,'apc',goal),'');
  for(let i=0;i<320;i++){
    stepSimulation(w,SIM_DT);
    for(const s of w.soldiers)if(s.passenger)aboard.add(s.id);
  }
  assert.equal(aboard.size,4);
  assert(w.op.assets[0].arrived&&near(w.op.assets[0],goal,1.3));
  assert(w.soldiers.every(s=>!s.passenger&&!s.assignment));
});
test('El apoyo comprueba coste, rutas, red eléctrica, puesto elevado, límite aéreo y recolocación',()=>{
  const w=world(),s=w.soldiers[0],p={x:0,z:15};
  assert(supportLock(w,'gunship'));
  const metro=world(3);metro.phase='active';assert(supportLock(metro,'gunship'));
  assert(dispatch(w,'wire',{x:120,z:12}));
  assert.equal(w.supplies,185);
  assert.equal(dispatch(w,'tower',p),'');
  move(s,w.op.forts[0]);tickSupport(w,SIM_DT);
  assert(s.onTower&&s.y>2);
  s.x+=6;tickSupport(w,SIM_DT);assert(!s.onTower&&!s.y);
  assert.equal(dispatch(w,'movable',{x:-6,z:16}),'');
  const id=w.op.forts.at(-1).bar,stock=w.supplies;
  assert.equal(dispatch(w,'movable',{x:6,z:16}),'');
  assert(!w.barricades.some(a=>a.id===id));assert.equal(w.supplies,stock);
  w.op.forts.push(...Array.from({length:4},()=>({type:'light',hp:50,x:0,z:0})));
  assert(grid(w).load>5&&!grid(w).lights);
  w.op.grid.turrets=false;
  assert(grid(w).lights&&!grid(w).turrets);
  assert(supportLock(w,'gunship'));w.phase='active';w.supplies=160;
  assert.equal(dispatch(w,'gunship',p),'');assert(supportLock(w,'gunship'));
  step(w,365,tickSupport);
  assert.equal(w.op.assets.length,0);
});
test('Ambulancia, bomberos, Humvee, excavadora y cisterna actúan al desplegar y admiten nuevos destinos',()=>{
  for(const type of ['ambulance','engine','humvee','dozer','tanker']){
    const w=world(),s=w.soldiers[1],p={x:0,z:18};
    assert.equal(dispatch(w,type,p),'');
    const a=w.op.assets[0],bars=w.barricades.length;
    for(let i=0;i<500&&!a.arrived;i++)tickSupport(w,SIM_DT);
    assert(a.arrived,type);assert.equal(costOf(w,type),0);
    move(s,a);s.hp=30;
    const z=sim.spawnZombie(w,'walker',a.x+.4,a.z);
    const hp=z.hp;
    if(type==='engine')w.fires.push({x:a.x,z:a.z,life:12});
    if(type==='tanker')for(let i=0;i<2;i++)sim.spawnZombie(w,'runner',a.x+i,a.z);
    tickSupport(w,SIM_DT);
    if(type==='ambulance')assert(s.hp>30);
    if(type==='engine')assert(w.fires.at(-1).life<=.15&&z.slowMult<1);
    if(type==='humvee')assert(z.hp<hp);
    if(type==='dozer')assert(w.barricades.length>bars);
    if(type==='tanker')assert(!z.alive&&!w.op.assets.length);
    else{
      const money=w.supplies;
      assert.equal(dispatch(w,type,{x:2,z:23}),'');
      assert(!a.arrived&&w.supplies===money&&w.op.assets.length===1);
    }
  }
});
test('La ambulancia de socorro encuentra salida en cien trazados de Avenida Larga',()=>{
  for(let seed=12345;seed<12445;seed++){
    const w=world(1,{},seed);
    launchIncident(w,'ambulance');
    const a=w.op.aid;
    let done=false;
    for(let i=0;!done&&i<640;i++)done=moveVehicle(w,a,{x:0,z:21},2.4,SIM_DT);
    assert(done,String(seed));
  }
});
test('Las llamadas opcionales modifican la partida solo si se atienden a tiempo',()=>{
  for(const kind of ['bus','ambulance','relief','crash']){
    const w=world(2),s=w.soldiers[0],o=w.op;
    const before=w.civilians.length;
    s.hp=25;launchIncident(w,kind);
    const n=o.aid,stock=w.supplies;
    move(s,n);
    tickIncidents(w,1);assert.equal(n.progress,0);
    assert.equal(command(w,'escort',n,n,n,[s]),'');
    for(let i=0;i<800&&o.aid;i++){
      move(s,o.aid);
      tickIncidents(w,SIM_DT);
    }
    assert(n.done&&!o.aid&&o.aids===1,kind);
    assert.equal(o.incidents.at(-1).result,'rescued');
    if(kind==='bus')assert(o.mechanic&&costOf(w,'dozer')===45&&w.civilians.length===before+17);
    if(kind==='ambulance')assert(s.hp>25&&w.supplies===stock+45);
    if(kind==='relief')assert.equal(o.assets[0].type,'humvee');
    if(kind==='crash')assert.equal(w.supplies,stock+90);
  }
  const w=world();w.soldiers.length=0;
  launchIncident(w,'bus');tickIncidents(w,35);
  assert(!w.op.aid&&!w.op.mechanic&&w.op.incidents[0].result==='lost');
});
test('La alerta precede al derrumbe, la brecha abre el paso, el desvío cambia de calle y la tormenta pasa',()=>{
  const w=world(5);wave(w,1);w.phase='active';
  const o=w.op,s=w.soldiers[0];
  launchIncident(w,'collapse');const h=o.hazards[0];
  move(s,h);const hp=s.hp,bars=w.barricades.length;
  step(w,110,mutant);assert.equal(s.hp,hp);
  step(w,12,mutant);assert(s.hp<hp&&w.barricades.length>bars);
  launchIncident(w,'breach');step(w,122,mutant);
  assert(w.zombies.length===5&&w.barricades.some(b=>b.hp<=0));
  launchIncident(w,'turn');assert(o.detour&&o.detourAt>o.elapsed);
  launchIncident(w,'rain');assert.equal(o.weather,'rain');
  w.time+=30;tickIncidents(w,SIM_DT);assert.equal(o.weather,'clear');
  launchIncident(w,'blackout');assert(!grid(w).lights&&!grid(w).turrets);
});


test('Perforantes, fuego, flanqueo y focos contrarrestan blindados y acechadores',()=>{
  const w=world(6),s=w.soldiers[1];
  w.phase='active';
  const armored=sim.spawnZombie(w,'armored',s.x,s.z-5);
  assert(sim.shotModifier(s,armored)<.3);
  s.kit='armor';assert.equal(sim.shotModifier(s,armored),1);
  s.kit='fire';armored.angle=-Math.PI/2;
  assert.equal(sim.shotModifier(s,armored),1);assert(armored.burnTimer>0);
  const a=sim.spawnZombie(w,'stalker',0,-20);
  mutant(w);assert(a.hidden);
  assert.equal(dispatch(w,'light',a),'');
  tickSupport(w,SIM_DT);mutant(w);assert(!a.hidden);
  w.op.grid.lights=false;w.time+=2;
  tickSupport(w,SIM_DT);mutant(w);assert(a.hidden);
  move(s,a);mutant(w);assert(!a.hidden);
});
test('Sellar el túnel anula al excavador y los refuerzos. Ignorarlo permite la emboscada',()=>{
  for(const seal of [false,true]){
    const w=world(3);w.phase='active';w.op.elapsed=6;
    const z=sim.spawnZombie(w,'digger',-6,-20);
    mutant(w);
    const h=w.op.hazards[0];
    assert(z.hidden&&z.under&&h.type==='tunnel');
    sim.triggerExplosion(w,z.x,z.z,6,1500,true);
    assert(z.alive);
    if(seal)h.seal=100;
    step(w,225,mutant);
    assert(!w.op.hazards.length);
    assert.equal(!z.alive,seal);
    if(!seal)assert(!z.hidden&&!z.under&&near(z,h,.1)&&w.zombies.length===3);
  }
});
test('Peste, gas, portadores y demoledores respetan refugios, cadenas y el máximo de horda',()=>{
  const w=world(6),s=w.soldiers[0];
  w.phase='active';
  const walker=sim.spawnZombie(w,'walker',0,8);walker.hp=15;
  sim.spawnZombie(w,'plague',0,7);mutant(w);
  assert(walker.hp===21&&walker.haste>w.time);
  sim.killZombie(w,sim.spawnZombie(w,'bloated',s.x,s.z));
  const hp=s.hp;mutant(w);assert(s.hp<hp);
  s.onTower=true;
  const prior=s.hp;
  step(w,25,mutant);assert.equal(s.hp,prior);
  w.fires.push({x:s.x,z:s.z,life:5});step(w,15,mutant);
  assert(!w.op.hazards.some(h=>h.type==='gas'));
  const d=sim.spawnZombie(w,'demolisher',1,20);
  assert.equal(dispatch(w,'wire',d),'');
  const wire=w.op.forts[0];
  assert.equal(specialTarget(w,d),wire);assert(wire.hp<200);
  const carrier=sim.spawnZombie(w,'carrier',-6,5);
  sim.killZombie(w,carrier);
  assert.equal(w.zombies.filter(z=>z.type==='rat'||z.type==='crawler').length,3);
  while(w.zombies.length<MAX_ZOMBIES-2)sim.spawnZombie(w,'walker',0,0);
  sim.killZombie(w,sim.spawnZombie(w,'carrier',0,0));
  assert.equal(w.zombies.length,MAX_ZOMBIES);
});
test('Los tres jefes se anuncian, atacan con retardo, cambian de fase y pagan una sola recompensa',()=>{
  for(const [id,type,hazard] of [[2,'warden','shock'],[5,'docker','hook'],[9,'colonel','car']]){
    const w=world(id),o=w.op,s=w.soldiers[0];
    w.phase='active';wave(w,4);o.elapsed=5;mutant(w);
    const boss=w.zombies.find(z=>z.boss);
    assert(boss&&boss.type===type);
    boss.x=s.x;boss.z=s.z-5;boss.ability=0;
    const hp=s.hp;
    mutant(w);
    assert.equal(o.hazards[0].type,hazard);
    assert.equal(s.hp,hp);
    step(w,60,mutant);assert(s.hp<hp);
    if(type==='warden')assert(boss.shield);
    boss.hp=boss.maxHp*.51;mutant(w);assert.equal(boss.stage,2);
    boss.hp=boss.maxHp*.2;mutant(w);assert.equal(boss.stage,3);
    const stock=w.supplies;sim.killZombie(w,boss);sim.killZombie(w,boss);mutant(w);
    assert(o.bossDefeated&&w.supplies===stock+70);
    assert.equal(w.zombies.filter(z=>z.boss).length,1);
  }
});
