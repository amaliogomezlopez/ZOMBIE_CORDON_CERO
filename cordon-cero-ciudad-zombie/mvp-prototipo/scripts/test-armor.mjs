import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { createInitialWorld, callTank, callSupplyTruck, deployTurret, dropAmmoSupply, spawnZombie, saveLevelCheckpoint,
  restartCurrentLevel, addBarricadeSegment, killZombie } from '../src/sim/world.js';
import { stepSimulation } from '../src/sim/ai.js';
import { advanceTank } from '../src/sim/armor.js';
import { vehicleFootprint, segmentInFootprint, barricadeThickness } from '../src/sim/navigation.js';
import { syncTurretWrecks } from '../src/view/arsenal.js';

const dt=.05;
let seed=865321;
Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;

function arena() {
  const w=createInitialWorld();
  w.started=true;
  w.phaseTimer=500;
  w.vehicles=[]; w.barricades=[]; w.barrels=[]; w.fires=[]; w.sniperPosts=[]; w.turrets=[];
  w.soldiers=w.soldiers.filter(s=>s.role==='SNP').slice(0,1);
  Object.assign(w.soldiers[0],{x:25,z:30,homeX:25,homeZ:30,ammo:0,grenades:0,range:0});
  w.supplies=1000;
  return w;
}
function advance(w,n) {
  for (let i=0;i<n;i++) {
    stepSimulation(w,dt);
    assert.ok(!w.ended,'unexpected defeat in isolated scenario');
  }
}
function tankAt(w,x,z) {
  assert.ok(callTank(w,true));
  Object.assign(w.tank,{x,z});
  return w.tank;
}
function zombie(w,type,x,z) {
  spawnZombie(w,type,x,z);
  return w.zombies.at(-1);
}

const seeds=[21111,43333,...Array.from({length:100},(_,i)=>12123+i*83)];
let passages=0, breaches=0, blocked=0;
for(const map of ['encrucijada','corredor']) {
  for (const layout of map==='corredor'?seeds:[21111]) {
    const w=createInitialWorld(map,layout), t=w.tank;
    callTank(w,true);
    const rigid=w.vehicles.map(vehicleFootprint);
    for(const b of w.barricades) if(b.kind!=='sandbag') {
      rigid.push({x:b.x,z:b.z,c:Math.cos(b.angle),s:Math.sin(b.angle),hw:b.length/2,hd:barricadeThickness(b)});
    }
    const before=w.barricades.length;
    for(let i=0;i<800;i++) {
      const x=t.x,z=t.z;
      w.time+=dt;
      advanceTank(w,t,dt);
      assert.ok(Math.hypot(x-t.x,z-t.z)<=dt*t.speed+.0001,'tank teleported '+layout);
      for(const r of rigid) assert.ok(!segmentInFootprint(r,x,z,t.x,t.z,1.34),'solid obstacle crossed '+layout);
      if(t.z < w.mapDef.bounds.minZ+4) break;
    }
    if(t.z>=w.mapDef.bounds.minZ+4) {
      // Some layouts leave less than a tank width between the broadside of
      // a bus and the last hard cover. Reopen this street and test replanning.
      assert.equal(t.state,'Vanguardia','tank stuck in a turn '+layout);
      assert.ok(t.z < w.mapDef.bounds.canalZ && t.driveSpeed===0,'tank stopped on approach '+layout);
      blocked++;
      w.vehicles=w.vehicles.filter(v=>v.type!=='bus');
      for(let i=0;i<650;i++) { w.time+=dt; advanceTank(w,t,dt); }
      assert.ok(t.z < w.mapDef.bounds.minZ+4,'reopened route not taken '+layout);
    }
    if(w.barricades.length < before) breaches++;
    passages++;
  }
}
console.log('Forward routes tested:',passages,'soft breaches:',breaches,'blocked until bus removed:',blocked);

{
  const w=arena(),t=tankAt(w,0,9);
  addBarricadeSegment(w,-36,0,36,0,1,false,'concrete');
  advance(w,60);
  assert.ok(t.z>1.8,'crossed sealed wall');
  w.barricades=w.barricades.filter(b=>Math.abs(b.x)>5);
  advance(w,44);
  assert.ok(t.z<0,'failed to use newly opened gap');
}
{
  const w=arena(),t=tankAt(w,0,9);
  addBarricadeSegment(w,-36,0,36,0,1,false,'sandbag');
  const before=w.barricades.length;
  advance(w,42);
  assert.ok(t.z<0 && w.barricades.length<before && w.pendingEvents.some(e=>e.type==='break'));
}
{
  const w=arena(),t=tankAt(w,0,8);
  t.ammo=t.mgAmmo=0;
  const z=zombie(w,'walker',0,4);
  advance(w,12);
  assert.equal(z.alive,false);
  assert.equal(t.runOver,1);
  assert.equal(w.kills,1);
  assert.equal(w.tankShells.length,0);
  assert.equal(w.tracers.length,0);
}
{
  const w=arena(),t=tankAt(w,0,6);
  const target=zombie(w,'brute',0,-9);
  const hp=target.hp;
  advance(w,1);
  assert.equal(t.ammo,t.maxAmmo-1);
  assert.equal(t.mgAmmo,t.maxMgAmmo-1);
  assert.equal(t.mgTargetId,target.id);
  assert.ok(t.muzzleTimer>0 && t.mgMuzzleTimer>0);
  assert.ok(w.tankShells.length===1 && w.tracers.some(tr=>tr.ammo==='TURRET'));
  assert.equal(w.explosions.length,0,'HE shell detonated on launch');
  assert.equal(target.hp,hp-22);
  advance(w,5);
  assert.equal(w.explosions.length,1);
  assert.equal(w.tankShells.length,0);
  assert.ok(target.hp<hp-155,'no HE damage');
}
{
  const w=arena(),t=tankAt(w,0,w.mapDef.bounds.minZ+2.7);
  t.hp=14;
  t.ammo=t.mgAmmo=0;
  const z=zombie(w,'walker',0,t.z+6);
  advance(w,6);
  assert.ok(z.z<t.z+5.7,'ordinary walker ignored the tank');
  advance(w,58);
  assert.equal(t.active,false);
  assert.equal(t.hp,0);
  assert.ok(w.explosions.length>0 || w.craters.length>0);
  assert.ok(callTank(w,false),'tank redeploy failed');
  assert.equal(t.hp,t.maxHp);
}
console.log('Tank collision, dynamic replanning, HE projectile, MG, horde attacks and redeployment passed.');

for(const type of ['hazmat','charger']) {
  const w=arena();
  assert.ok(deployTurret(w,0,0,0,6));
  const sentry=w.turrets[0];
  sentry.ammo=0;
  saveLevelCheckpoint(w);
  const hit=zombie(w,type,-7,0);
  advance(w,80);
  assert.equal(w.turrets.length,0,type+' missed the sentry');
  assert.equal(w.turretWrecks.length,1);
  assert.equal(w.turretWrecks[0].cause,type);
  assert.equal(w.turretWrecks[0].id,sentry.id);
  if(type==='hazmat') assert.ok(!hit.alive && w.craters.length>0);
  assert.equal(w.pendingEvents.filter(e=>e.type==='break' && e.id===sentry.id).length,1);
  assert.ok(dropAmmoSupply(w,0,0));
  assert.equal(w.turrets.length,0);
  assert.equal(sentry.ammo,0);
  assert.equal(deployTurret(w,0,0,0,6),false);
  assert.ok(deployTurret(w,5,0,0,6));
  const view={scene:new THREE.Scene()};
  syncTurretWrecks(view,w.turretWrecks);
  assert.equal(view.wreckMesh.count,1);
  assert.ok(view.wreckMesh.visible && view.wreckMesh.geometry.index.count>100);
  assert.ok(view.wreckMesh.geometry.attributes.position.array.every(Number.isFinite));
  restartCurrentLevel(w);
  syncTurretWrecks(view,w.turretWrecks);
  assert.equal(view.wreckMesh.visible,false);
  assert.equal(w.turrets[0].id,sentry.id,'checkpoint did not restore intact sentry');
  killZombie(w,zombie(w,'hazmat',.2,.3));
  saveLevelCheckpoint(w);
  restartCurrentLevel(w);
  assert.equal(w.turrets.length,0,'checkpoint resurrected a destroyed sentry');
  syncTurretWrecks(view,w.turretWrecks);
  assert.ok(view.wreckMesh.visible && view.wreckMesh.count===1);
}
console.log('Sentry hits, debris, supply exclusion and checkpoint restoration passed.');

{
  const w=arena();
  assert.ok(deployTurret(w,0,.68,0,5));
  addBarricadeSegment(w,-2,0,2,0,1,false,'concrete');
  killZombie(w,zombie(w,'hazmat',0,-.7));
  advance(w,2);
  assert.equal(w.turrets.length,1,'contact damage passed through a wall');
  assert.equal(w.turretWrecks.length,0);
}

for (const mode of ['clear','detour','sealed','sealed-exit','reopen']) {
  const w=arena(), tr=w.truck;
  const supplies=w.supplies;
  const seal=()=>addBarricadeSegment(w,-10,32,10,32,1,false,'concrete');
  if(mode==='sealed' || mode==='reopen') seal();
  if(mode==='detour') addBarricadeSegment(w,4,30,10,30,1,false,'concrete');
  assert.ok(callSupplyTruck(w));
  let shifted=false,closedExit=false,aborted=false;
  for(let i=0;i<320 && tr.active;i++) {
    if(mode==='reopen' && i===22) w.barricades=[];
    if(mode==='sealed-exit' && tr.phase==='unload' && !closedExit) {
      seal();
      closedExit=true;
    }
    const x=tr.x,z=tr.z;
    advance(w,1);
    if(tr.x<w.mapDef.truckSpawn.x-2) shifted=true;
    if(tr.phase==='out' && w.supplies===supplies) aborted=true;
    for (const b of w.barricades) {
      const shape={x:b.x,z:b.z,c:1,s:0,hw:b.length/2,hd:1.9+barricadeThickness(b)};
      assert.ok(!segmentInFootprint(shape,x,z,tr.x,tr.z,1.3),'convoy crossed a wall '+mode);
    }
  }
  assert.equal(tr.active,false,'convoy never released '+mode);
  assert.equal(tr.phase,'idle');
  assert.equal(w.supplies,supplies+(mode==='sealed'?0:55),'incorrect delivery '+mode);
  if(mode==='detour') assert.ok(shifted,'truck ignored partial obstruction');
  if(mode==='sealed') assert.ok(aborted,'truck did not abort');
  if(mode==='sealed-exit') assert.ok(closedExit && tr.z < 32,'no sealed-exit test');
  w.supplyCooldown=0;
  assert.ok(callSupplyTruck(w),'convoy unavailable after '+mode);
}
console.log('Convoy arrival, detour, sealed entrance, sealed exit, dynamic opening and recall passed.');

for(const layout of [0,21111,43333,15775]) {
  const w=createInitialWorld(layout?'corredor':'encrucijada',layout);
  w.started=true;
  w.phaseTimer=500;
  const supplies=w.supplies;
  callTank(w,true);
  callSupplyTruck(w);
  for(let i=0;i<320 && w.truck.active;i++) {
    advance(w,1);
    const dx=Math.abs(w.tank.x-w.truck.x),dz=Math.abs(w.tank.z-w.truck.z);
    assert.ok(dx>=2.65 || dz>=5.55,'tank and truck overlapped '+layout);
  }
  assert.equal(w.truck.active,false);
  assert.equal(w.supplies,supplies+55);
}
console.log('Simultaneous tank and truck deployments passed on four layouts.');
