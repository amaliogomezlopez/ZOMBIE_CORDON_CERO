// Regression scenarios for the mechanics in REGISTRO_MEJORAS_Y_FEEDBACK.md.
// Run with node --test scripts/test-feedback.mjs. No GPU or browser required.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../src/sim/world.js';
import { stepSimulation } from '../src/sim/ai.js';
import { MARCH, ZOMBIE_TYPES, BARKS, COSTS, MAX_ZOMBIES, SIM_DT } from '../src/config.js';
import { generateCorridorLayout, getMapDef, mulberry32 } from '../src/maps.js';
import { toolLock } from '../src/sim/tools.js';
import { updateDialogue } from '../src/sim/dialogue.js';

beforeEach(()=>{ Math.random=mulberry32(80941); });
function setup(roles=['FUS']) {
  const w=sim.createInitialWorld();
  w.started=true;
  w.phaseTimer=500;
  w.supplies=500;
  w.soldiers=roles.map((role,i)=>Object.assign(w.soldiers.find(s=>s.role===role),{
    stance:'hold',x:0,z:10+i*2,angle:-Math.PI/2,barkCooldown:0,grenades:0,
  }));
  for (const name of ['turrets','barricades','vehicles','barrels','grates','fires','sniperPosts','cratesOnGround','buildings']) w[name]=[];
  w.pendingEvents=[];
  return w;
}
function step(w,n=1) { for(let i=0;i<n&&!w.ended;i++) stepSimulation(w,SIM_DT); }
function zombie(w,x,z,type='walker') {
  sim.spawnZombie(w,type,x,z);
  return w.zombies.at(-1);
}
const events = (w,type)=>w.pendingEvents.filter(e=>e.type===type);
const spawnVictim=(w,s=w.soldiers[0])=>Object.assign(s,{downed:true,hp:1,bleedTimer:13,grenades:1,devourProgress:.32});

test('El ritmo de marcha respeta el equipo y ningún rol deja atrás al infectado más lento',()=>{
  const maximum=Math.max(...Object.values(MARCH))*1.24;
  for(const z of Object.values(ZOMBIE_TYPES)) assert(z.speed*.88>maximum,z.label);
  for(const id of ['corredor','encrucijada']) {
    const w=sim.createInitialWorld(id,41217);
    for(const s of w.soldiers) assert.equal(s.speed,MARCH[s.role]);
    for(const role of Object.keys(MARCH)) assert.equal(sim.recruitSoldier(w,role,1,1,true).speed,MARCH[role]);
  }
  const w=setup(), s=w.soldiers[0];
  Object.assign(s,{stance:'auto',order:{type:'move',x:0,z:-5,source:'player'}});
  const z=zombie(w,0,-12);
  step(w,20);
  assert(10-s.z>1 && 10-s.z<=MARCH.FUS+.001);
  assert(z.z+12>10-s.z);
});
test('Una voz por soldado, diálogo con respuesta, prioridad y rotación de frases',()=>{
  const w=setup(['FUS','MED','MG','TAC']),s=w.soldiers[0];
  w.time=1; updateDialogue(w,{totalThreats:0});
  assert.equal(w.bubbles.length,1);
  assert(BARKS.standBy.includes(w.bubbles[0].text));
  w.time=3; updateDialogue(w,{totalThreats:0});
  assert.equal(BARKS.standBy.length,BARKS.standByReply.length);
  assert.equal(w.bubbles[1].text,BARKS.standByReply[BARKS.standBy.indexOf(w.bubbles[0].text)]);
  assert.notEqual(w.bubbles[0].entityId,w.bubbles[1].entityId);
  sim.pushBubble(w,s,BARKS.pounced,'red',3,4);
  const old=s.lastSpeech.text;
  assert.equal(sim.pushBubble(w,s,BARKS.cover,'white',1,1),false);
  assert.equal(s.lastSpeech.text,old);
  sim.pushBubble(w,s,BARKS.pounced,'red',3,4);
  assert.notEqual(s.lastSpeech.text,old);
  for(const other of w.soldiers) sim.pushBubble(w,other,BARKS.blackout,'amber',3,3);
  assert(w.bubbles.length<=3 && w.bubbles.some(b=>b.priority===4));
  s.alive=false;
  assert.equal(sim.pushBubble(w,s,'Fantasma'),false);
});
test('Un compañero abatido no sigue contestando, y el reintento olvida réplicas pendientes',()=>{
  const w=setup(['FUS','MED']);
  w.time=1; updateDialogue(w,{totalThreats:0});
  w.soldiers[0].alive=false;
  w.time=3; updateDialogue(w,{totalThreats:0});
  assert.equal(w.bubbles.length,1);
  sim.restartCurrentLevel(w);
  assert.equal(w.bubbles.length,0);
  assert(w.soldiers.every(s=>!s.lastSpeech));
});
test('Última defensa solo al morir rodeado, una sola explosión con autor',()=>{
  const w=setup(),s=spawnVictim(w);
  for(let i=-1;i<=1;i++) zombie(w,i,10.4);
  step(w);
  assert(s.alive && s.grenades===1 && BARKS.lastStand.includes(s.lastSpeech.text));
  step(w,50);
  assert(!s.alive && !s.grenades && s.kills===3);
  assert.equal(events(w,'grenade').length,1);
  assert(!w.bubbles.some(b=>b.entityId===s.id));
  assert(!events(w,'allyEaten').length);
});
test('Sin explosión junto a civiles, compañeros, sin granada o si se libera al herido',()=>{
  for (const scenario of ['civil','compañero','vacío','rescate','aislado']) {
    const w=setup(scenario==='compañero'?['FUS','MED']:['FUS']),s=spawnVictim(w);
    if (scenario==='civil') sim.spawnCivilian(w,3.8,10);
    if (scenario==='vacío') s.grenades=0;
    for(let i=0;i<(scenario==='aislado'?1:3);i++) zombie(w,i*.5,10.4);
    if(scenario==='rescate'){
      step(w); w.zombies.length=0; step(w,22);
      assert(s.alive && s.grenades===1);
      assert(!s.lastStandWarned && !s.lastSpeech && !w.bubbles.some(b=>b.entityId===s.id));
    }else{
      s.devourProgress=.999;
      step(w);
      assert(!s.alive);
    }
    assert.equal(events(w,'grenade').length,0,scenario);
  }
});
test('Placaje, prioridad de rescate y veto de disparos, munición y radio a caídos',()=>{
  const w=setup(['SGT','FUS']), [s,guard]=w.soldiers;
  guard.ammo=0;
  const z=zombie(w,0,9,'runner');
  Object.assign(z,{pouncing:true,pounceTargetId:s.id,pounceStartX:0,pounceStartZ:9,pounceTimer:.39,pounceDur:.4,hp:500});
  s.ammo=0;
  step(w,2);
  assert.equal(s.pinnedBy,z.id);
  assert.equal(w.focusTargetId,z.id);
  assert(!sim.fireFpvShot(w,s,0,-1).fired);
  assert(!sim.callRadioAirstrike(w,s,0,-15));
  assert(sim.dropAmmoSupply(w,s.x,s.z));
  assert.equal(s.ammo,0);
  assert.equal(guard.ammo,guard.maxAmmo);
  z.hp=.01;
  step(w,10);
  assert(!s.pinnedBy && !z.alive && s.alive);
  assert(!BARKS.pounced.includes(s.lastSpeech?.text));
});
test('Desangrado, reanimación en hospital y arrastre hasta zona segura',()=>{
  const w=setup(),s=spawnVictim(w);
  step(w,250); assert(s.alive);
  step(w,15); assert(!s.alive && !events(w,'allyEaten').length);
  const med=setup(),patient=spawnVictim(med);
  assert(sim.deployMedbay(med,0,10));
  step(med,66); assert(!patient.downed && patient.hp>=patient.maxHp*.6);
  const rescue=setup(['MED','FUS']), [a,b]=rescue.soldiers;
  spawnVictim(rescue,b); b.z=a.z-1;
  a.stance='auto';a.order={type:'revive',targetId:b.id,source:'player'};
  step(rescue,3); assert.equal(a.draggingId,b.id);
  step(rescue,70); assert(!b.downed && b.alive && a.revives===1);
});
test('Una granada por grupo en lugar de gastar las de todo el pelotón a la vez',()=>{
  const w=setup(['FUS','MG','TAC']);
  for (const s of w.soldiers) s.grenades=1;
  for(let i=0;i<8;i++) zombie(w,.2*i,-1);
  step(w,3);
  assert.equal(w.grenades.length,1);
  assert.equal(w.soldiers.filter(s=>s.grenades).length,2);
});
test('Una orden de radio produce tres impactos y respeta la espera de 28 s',()=>{
  const w=setup(['TAC']),s=w.soldiers[0]; s.commsCooldown=0;
  assert(sim.callRadioAirstrike(w,s,0,-18));
  assert(!sim.callRadioAirstrike(w,s,0,-18));
  step(w,42);assert.equal(w.explosions.length,0);
  step(w,15);
  assert.equal(events(w,'airstrike').length,1);
  assert.equal(events(w,'explosion').length,2);
  assert.equal(events(w,'radioCall').length,1);
  assert(!w.pendingAirstrikes.length && s.commsCooldown>24);
});
test('El operador inicia la transmisión automáticamente ante una concentración segura',()=>{
  const w=setup(['TAC']),s=w.soldiers[0];
  Object.assign(w,{phase:'active',phaseTimer:65});
  Object.assign(s,{commsCooldown:0,fireCooldown:20});
  for(let i=0;i<13;i++) zombie(w,i*.15,-17).speed=0;
  step(w,24);assert(s.airstrikeCallTimer>0);
  step(w,34);assert.equal(w.pendingAirstrikes.length,1);
});
test('Balística individual, impactos de cabeza, torso y piernas con ralentización',()=>{
  const w=setup(),s=w.soldiers[0],z=zombie(w,0,3);
  z.speed=0;z.hp=100000;z.pounceCooldown=200;
  const hits=new Set();
  for(let i=0;i<150 && hits.size<3;i++){
    s.fireCooldown=0;s.ammo=100;
    const hp=z.hp;step(w);
    if(hp===z.hp)continue;
    hits.add(z.lastHitZone);
    const mult={head:2.6,torso:.85,legs:.52}[z.lastHitZone];
    assert(Math.abs(hp-z.hp-mult*s.damage)<.001);
    if (z.lastHitZone==='legs') assert(z.slowTimer>3 && z.slowMult===.5);
  }
  assert.equal(hits.size,3);
  assert(s.headshots>0);
});
test('Límites de fase, crédito, unidades y convoy',()=>{
  const w=setup();
  for(const phase of ['prep','active','extraction']){
    w.phase=phase;
    for(const k of ['turret','concreteWall','mine','medbay']) assert.equal(!toolLock(w,k),phase==='prep');
    for(const k of ['drone','airstrike']) assert.equal(!toolLock(w,k),phase!=='prep');
  }
  w.supplies=0;
  w.tank.active=true;
  for(const key of ['tank','barricade','ammoDrop','recruitSniper','recruitRifle','airstrike','drone']) assert.equal(toolLock(w,key).lock,'$');
  w.supplies=500; w.phase='prep';
  for(let i=0;i<COSTS.maxTurrets;i++) assert(sim.deployTurret(w,i*2,2,i*2,-1));
  assert.equal(toolLock(w,'turret').lock,'MÁX');
  assert(sim.callSupplyTruck(w)); assert(!sim.callSupplyTruck(w));
  assert.equal(toolLock(w,'supply').lock,'28s');
});
test('Munición de campo, sin recarga gratuita, caja, granada y radio efectivo',()=>{
  const w=setup(['FUS','MED']), [s,med]=w.soldiers;
  s.ammo=0;med.z=21;
  step(w,65);assert.equal(s.ammo,0);
  med.ammo=7;
  assert(sim.deployTurret(w,1,10,1,0));
  const t=w.turrets[0];t.ammo=0;
  const cash=w.supplies;
  assert(sim.dropAmmoSupply(w,0,10));
  assert.equal(cash-w.supplies,45);
  assert(s.ammo===s.maxAmmo && s.grenades===1 && t.ammo===260 && med.ammo===7);
  assert(w.cratesOnGround.length);
});
test('Un ingeniero recoge una caja, cruza el frente y entrega a un aliado o a una torreta',()=>{
  for (const target of ['ally','turret']) {
    const w=setup(['ING','MG']), [eng,mg]=w.soldiers;
    Object.assign(eng,{stance:'auto',z:15,x:0});
    sim.spawnCrate(w,0,15);
    const isTurret=target==='turret';
    if (isTurret) assert(sim.deployTurret(w,0,7,0,0));
    const unit=isTurret?w.turrets[0]:mg;
    unit.ammo=0;
    unit.z=7;
    const before=w.cratesDelivered;
    step(w,10);
    assert.equal(eng.order?.type,isTurret?'reloadTurret':'resupplyAlly');
    assert(eng.carryingCrate && w.cratesOnGround.length===0 && unit.ammo===0);
    step(w,180);
    assert.equal(unit.ammo,unit.maxAmmo,target);
    assert.equal(w.cratesDelivered,before+1);
    assert.equal(eng.reloadsDone,1);
    assert(!eng.carryingCrate && !unit.reloadingBy && !eng.ammoResupplyTargetId);
  }
});
test('Una entrega anulada deja la caja y suelta la reserva de la centinela',()=>{
  const w=setup(['ING']),s=w.soldiers[0];
  assert(sim.deployTurret(w,1,6,0,0));
  const t=w.turrets[0];
  t.ammo=t.maxAmmo;
  t.reloadingBy=s.id;
  s.order={type:'reloadTurret',targetId:t.id,source:'player'};
  s.carryingCrate=true;
  step(w,2);
  assert.equal(t.reloadingBy,null);
  assert(!s.carryingCrate && !s.order);
  assert.equal(w.cratesOnGround.length,1);
});
test('Al quedar herido busca retaguardia y vuelve al servicio tras curarse',()=>{
  const w=setup(),s=w.soldiers[0];
  Object.assign(s,{stance:'auto',hp:20,x:0,z:0});
  assert(sim.deployMedbay(w,2,9));
  step(w,6);
  assert(s.lowHpRetreat && s.z>0);
  step(w,190);
  assert(!s.lowHpRetreat && s.hp>=s.maxHp*.55);
});
test('Minas, disparo automático del dron y camión armado con entrega',()=>{
  const w=setup(); w.soldiers[0].fireCooldown=20;
  assert(sim.placeMinefield(w,1,1));assert.equal(w.mines.length,3);
  zombie(w,1,1,'brute').speed=0;
  step(w,13);assert(w.mines.length<3 && w.explosions.length);
  assert(sim.deployDrone(w,0,3));
  const z=zombie(w,0,4,'brute');z.speed=0;
  step(w,30);assert(z.hp<z.maxHp*1.15 && w.drones.length);
  const convoy=setup(); const cash=convoy.supplies;
  assert(sim.callSupplyTruck(convoy));
  zombie(convoy,5,28,'brute').speed=0;
  step(convoy,180);
  assert(convoy.truck.ammo<320 && convoy.supplies>=cash+55 && convoy.cratesOnGround.length>=3);
});
test('Fusión interrumpible sin colosos fantasma y enjambres de ratitas',()=>{
  for(const n of [0,3,4]){
    const w=setup(); w.soldiers[0].fireCooldown=20;
    for(let i=0;i<n;i++) zombie(w,.3*i,-1);
    w.fusionEvents.push({id:'f',age:1.24,maxAge:1.25,x:0,z:-1,radius:4});
    step(w);
    assert.equal(w.zombies.length,n===4?1:n);
    if(n===4){
      assert.equal(w.zombies[0].type,'amalgam');
      step(w);assert.equal(w.focusTargetId,w.zombies[0].id);
      sim.killZombie(w,w.zombies[0]);assert(w.zombies.filter(z=>z.type==='rat').length>=10);
    }
  }
});
test('Torres, farolas, vuelcos, fuego y sangre',()=>{
  const w=sim.createInitialWorld(),p=w.sniperPosts[0],lamp=w.lampStates[0],car=w.vehicles.find(v=>!v.burning);
  const sniper=w.soldiers.find(s=>s.postId===p.id);
  assert(sim.collapseSniperTower(w,p));assert(!sniper.isElevated && p.collapsed && sniper.y===0);
  assert(sim.damageLamp(w,lamp,1000));assert(lamp.fallen);
  sim.damageVehicle(w,car,car.maxHp*.8);assert.equal(car.damageState,'flipped');
  sim.damageVehicle(w,car,car.maxHp);assert(car.exploded && car.burning && w.pendingExplosions.length);
  sim.killZombie(w,zombie(w,0,0)); assert(w.bloodDecals.length);
});
test('La guardia se adelanta a su VIP y busca al atacante',()=>{
  const w=setup(['SGT','FUS']), [vip,guard]=w.soldiers;
  guard.stance='auto'; guard.x=6;
  zombie(w,0,0,'brute');
  step(w,5);
  assert(vip.isVIP && guard.order?.type==='protectVip');
  assert.equal(guard.order.targetId,vip.id);
  assert(guard.order.z<vip.z && guard.x<6);
});
test('Una mordedura convierte al civil en corredor una única vez',()=>{
  const w=setup(),s=w.soldiers[0];
  s.ammo=0;
  sim.spawnCivilian(w,0,0);
  const c=w.civilians[0];
  const z=zombie(w,.1,.2);
  z.attackTimer=0;
  step(w,16);
  assert(!c.alive && !c.saved && w.civsSaved===0);
  assert.equal(w.zombies.filter(z=>z.type==='runner').length,1);
  assert.equal(events(w,'civTurned').length,1);
});
test('El ingeniero puede sellar el metro y devolver la luz sin puntuar dos veces',()=>{
  const w=setup(['ING']),s=w.soldiers[0];
  const g={id:'metro',open:true,seal:0,x:0,z:9,spawnTimer:30};
  w.grates.push(g);
  const order={type:'weld',targetId:g.id,source:'player'};
  s.order=order;
  step(w,77);
  assert(!g.open && g.seal===100 && w.gratesWelded===1);
  s.order=order;
  step(w,2);
  assert.equal(w.gratesWelded,1);
  const gen=w.mapDef.generator;
  Object.assign(s,{x:gen.x+1,z:gen.z,order:{type:'power',source:'player'}});
  Object.assign(w.power,{hp:10,online:false});
  step(w,76);
  assert(w.power.online && w.powerRestores===1 && s.welds===2);
  assert(sim.computeMedals(w).some(m=>m.badge==='OBRERO DEL SILENCIO'));
});
test('Un corredor trepa a una torre y cae al derrumbarse. Un bruto rompe los cristales cercanos',()=>{
  const w=sim.createInitialWorld(),post=w.sniperPosts[0];
  w.started=true;
  w.turrets=[];
  for(const s of w.soldiers) s.fireCooldown=50;
  const runner=zombie(w,post.x+.6,post.z,'runner');
  step(w,9);
  assert(runner.climbing && runner.climbPostId===post.id && runner.y>0);
  sim.collapseSniperTower(w,post);
  assert.equal(runner.y,0);
  assert(!runner.climbing && !runner.climbPostId);
  const a=setup();
  a.soldiers[0].ammo=0;
  a.buildings.push({id:'fachada',cx:3,cz:-6,w:3,d:4});
  step(a,53);
  zombie(a,.3,-6,'brute');
  step(a,5);
  assert.equal(events(a,'windowBreak').length,1);
});
test('Ambos mapas conservan sus cinco oleadas, roles, mejoras y extracción',()=>{
  for(const id of ['encrucijada','corredor']){
    const w=sim.createInitialWorld(id,21111,'clasico');
    w.started=true;
    const totals=id==='corredor'?[252,379,514,662,822]:[187,280,380,490,610];
    for(let i=0;i<5;i++){
      sim.sendNextWaveNow(w);
      assert.equal(w.waveTotal,totals[i]);assert.equal(w.zombies.length+w.spawnQueue.length,totals[i]);
      assert.equal(w.weaponTier,i+1);
      if(!i)assert(w.tank.active && w.grates.some(g=>g.open));
      if(i===2)assert(!w.power.online);
      if(i===4)assert(w.heli.active && w.phase==='extraction');
      w.zombies=[];w.spawnQueue=[];w.phaseTimer=0;
      for(const g of w.grates)g.open=false;
      step(w);
    }
    assert(w.victory && w.ended);
    assert(w.radioLog[0].text.includes(w.mapDef.shortName));
    assert(w.aarFrames.length>0);
    for (const role of ['PYRO','HVY','EXO']) assert(w.soldiers.some(s=>s.role===role));
  }
});
test('El reintento conserva la semilla, las bajas anteriores y a los civiles en tránsito',()=>{
  const w=sim.createInitialWorld('corredor',23456);
  sim.spawnCivilian(w,0,0);
  w.soldiers[2].alive=false; w.time=41;
  sim.saveLevelCheckpoint(w);
  w.soldiers[5].alive=false;w.time=59;w.civilians=[];
  sim.restartCurrentLevel(w);
  assert.equal(w.time,41);
  assert(!w.soldiers[2].alive && w.soldiers[5].alive && w.civilians.length===1 && w.layoutSeed===23456);
});
test('Repliegue por zonas A, B y C y límite de horda',()=>{
  const w=sim.createInitialWorld('corredor',43333);w.started=true;
  for(let i=0;i<22;i++) zombie(w,i%10-5,17,'brute');
  step(w,3);assert.equal(w.currentZone,2);
  for(let i=0;i<MAX_ZOMBIES;i++) zombie(w,0,-44);
  assert.equal(w.zombies.length,650);
});

// Independent separating-axis check using world-space rotation, not the map generator.
function overlap(a,b) {
  function radius(s,t){return .5*(Math.abs(Math.cos(t-s.angle))*s.w+Math.abs(Math.sin(t-s.angle))*s.d);}
  return [a.angle,b.angle,a.angle+Math.PI/2,b.angle+Math.PI/2].every(theta=>
    Math.abs((a.x-b.x)*Math.cos(theta)+(a.z-b.z)*Math.sin(theta))<radius(a,theta)+radius(b,theta)-.001);
}
test('104 semillas reproducibles, sin solapes entre vehículos, torres ni defensas',()=>{
  for(let i=0;i<104;i++) {
    const seed=10000+(i*751)%90000, m=getMapDef('corredor',seed);
    assert.equal(m.layoutSeed,seed);assert.deepEqual(m,generateCorridorLayout(seed));
    const buses=m.vehicles.filter(v=>v.type==='bus').length;
    assert(buses>=2 && buses<=3 && m.sniperPosts.length>=2 && m.sniperPosts.length<=3);
    assert(m.initialBarricades.some(b=>b.kind==='bunker'));
    const rects=[...m.vehicles.map(v=>({...v,angle:-v.rot})),...m.sniperPosts.map(p=>({...p,angle:0})),
      ...m.initialBarricades.map(b=>({x:(b.x1+b.x2)/2,z:(b.z1+b.z2)/2,w:Math.hypot(b.x1-b.x2,b.z1-b.z2),
        d:b.kind==='bunker'?1.12:1.04,angle:Math.atan2(b.z2-b.z1,b.x2-b.x1)}))];
    for(let j=0;j<rects.length;j++)for(let k=0;k<j;k++)assert(!overlap(rects[j],rects[k]),seed+' '+j+' '+k);
  }
});
