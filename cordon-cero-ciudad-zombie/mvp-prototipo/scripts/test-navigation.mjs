import assert from 'node:assert/strict';
import { createInitialWorld, addBarricadeSegment, spawnCivilian, spawnZombie } from '../src/sim/world.js';
import { stepSimulation } from '../src/sim/ai.js';
import { advanceCivilian, CIVILIAN_PACE } from '../src/sim/civilians.js';
import { navigatorFor, clearPath, vehicleFootprint, pointInFootprint } from '../src/sim/navigation.js';
import { steerSoldierTowards, pickTacticalTarget } from '../src/sim/soldierBrain.js';

// Reproducible map, hit, AI, fire and movement rolls even outside a browser.
let randomSeed = 67183;
Math.random = () => ((randomSeed = (Math.imul(randomSeed,1664525) + 1013904223) >>> 0) / 4294967296);
const dt = 1 / 30;
let evacuations = 0, marches = 0, climbs = 0;

function walk(w, c, change) {
  let nav = navigatorFor(w, 'civilian');
  for (let tick = 0; tick < 3200; tick++) {
    if (change?.(tick)) nav = navigatorFor(w, 'civilian');
    const { x, z } = c;
    advanceCivilian(nav, c, dt);
    const speed = Math.hypot(c.x-x, c.z-z) / dt;
    if (Math.abs(speed - CIVILIAN_PACE) > 1e-6 || !clearPath(nav, x, z, c.x, c.z)) {
      assert.fail(`Blocked or changed pace on ${w.mapId} #${w.layoutSeed}: ${x},${z}, speed=${speed}`);
    }
    if (c.z >= w.mapDef.bridgeZone.minZ) {
      assert.ok(c.x >= w.mapDef.bridgeZone.minX && c.x <= w.mapDef.bridgeZone.maxX);
      evacuations++;
      return;
    }
  }
  assert.fail('Civilian never reached the bridge');
}

for (let i=0; i<=104; i++) {
  const w = createInitialWorld(i ? 'corredor' : 'encrucijada', 11111 + 199*i);
  w.fires.length = 0;
  for (const p of w.mapDef.civSpots) {
    spawnCivilian(w, p.x, p.z);
    walk(w, w.civilians.at(-1));
    if (i % 5) continue;
    const s = { x:p.x, z:p.z, angle:0 };
    for (let k=0; k<2700; k++) {
      w.time += dt;
      if (!steerSoldierTowards(w, s, 0, 35, 1.55, dt, .5)) break;
    }
    assert.ok(Math.hypot(s.x, s.z-35) <= .5, `Soldier stalled on layout ${w.layoutSeed}`);
    marches++;
  }
}

function emptyStreet() {
  const w = createInitialWorld();
  w.started = true;
  w.phaseTimer = 130;
  w.barricades = []; w.fires = []; w.vehicles = []; w.sniperPosts = []; w.turrets = [];
  w.soldiers = w.soldiers.slice(0,1);
  Object.assign(w.soldiers[0], { x:25, z:0, isElevated:true, ammo:0 });
  return w;
}

// A U-shaped trap requires temporarily moving away from the destination.
{
  const w = emptyStreet();
  spawnCivilian(w, 0, -6);
  const c = w.civilians[0];
  walk(w, c, tick => {
    if (tick !== 90) return false;
    addBarricadeSegment(w, -5, 3, 5, 3, 1, false, 'bunker');
    addBarricadeSegment(w, -5, 3, -5, -6, 1, false, 'concrete');
    addBarricadeSegment(w, 5, 3, 5, -6, 1, false, 'sandbag');
    addBarricadeSegment(w, -8, 13, 9, 17, .01, false, 'concrete');
    return true;
  });
}

// A sealed bridge permits neither phasing nor remote work. Opening a gap
// must wake the cached plan, even if the destroyed object remains in the array.
{
  const w = emptyStreet();
  addBarricadeSegment(w, -12, 29, 12, 29, 1, false, 'concrete');
  spawnCivilian(w, 2, 24);
  const c = w.civilians[0], s = { x:1, z:24, angle:0 };
  for (let i=0;i<70;i++) {
    advanceCivilian(navigatorFor(w, 'civilian'), c, dt);
    assert.equal(steerSoldierTowards(w, s, 0, 33, 1.6, dt, 1), true);
  }
  assert.ok(c.z < 28 && s.z < 28);
  w.barricades[Math.floor(w.barricades.length/2)].hp = 0;
  walk(w, c);
}

// Real simulation: covering fire, loss of a guard and one reward per evacuation.
{
  const w = emptyStreet();
  const s = w.soldiers[0];
  Object.assign(s, { x:0, z:17, isElevated:false, ammo:99 });
  spawnCivilian(w, 0, 21);
  const c = w.civilians[0];
  stepSimulation(w,dt);
  assert.equal(c.escortId, s.id);
  spawnZombie(w, 'walker', 0, 23);
  spawnZombie(w, 'walker', 0, 13);
  const bb = { activeCivs:[c], downedAllies:[], incomingDmg:new Map() };
  assert.equal(pickTacticalTarget(w, 0, 17, 15, null, null, 'FUS', s, bb), w.zombies[0]);
  w.zombies.length = 0;
  Object.assign(s, { x:25, z:0, isElevated:true, ammo:0 });
  stepSimulation(w,dt);
  assert.equal(c.escorted,false);
  const before = w.supplies;
  for (let i=0;i<350;i++) stepSimulation(w,dt);
  assert.ok(c.saved);
  assert.equal(w.civsSaved,1);
  assert.equal(w.supplies, before+40);
}

// Check the complete ascent, roof traversal, recovery and exit on real AI ticks.
for (const type of ['walker','runner','rat','brute','amalgam']) {
  for (const bus of [false,true]) {
    const w=emptyStreet();
    const vehicle={ id:'wreck', type:bus?'bus':'taxi', x:0,z:-8,rot:1.35,
      w:bus?2.9:2.1,d:bus?9:4.5,hp:500,maxHp:500 };
    w.vehicles.push(vehicle);
    spawnZombie(w,type,0,-13);
    const z=w.zombies[0];
    let high=0,landed=false,above=false;
    for (let k=0;k<250;k++) {
      stepSimulation(w,dt);
      high=Math.max(high,z.y);
      if (pointInFootprint(vehicleFootprint(vehicle),z.x,z.z)) {
        assert.ok(z.y > (bus ? 2.85 : 1.38), `${type} clipped through ${vehicle.type}`);
        above=true;
      }
      if (above && !z.crossingVehicle) {
        assert.equal(z.y,0);
        assert.ok(z.z>vehicle.z+vehicle.w/2);
        landed=true;
        break;
      }
    }
    assert.ok(landed && high>1.4, `No landing for ${type} on ${vehicle.type}`);
    climbs++;
  }
}
// Standing beside a line of sandbags and marching parallel to it never
// triggers a vault. A perpendicular order over the same line triggers one.
for (const parallel of [true,false]) {
  const w = emptyStreet(), s = w.soldiers[0];
  w.barricades.push({ x:0,z:0,angle:0,built:1,kind:'sandbag',hp:100,length:6 });
  Object.assign(s,{ x:parallel?-3:0,z:-1.1,isElevated:false,ammo:90,
    order:{ type:'move',source:'player',x:parallel?3:0,z:parallel?-1.1:4 } });
  let jumps=0, previous=false;
  for (let k=0;k<110;k++) {
    stepSimulation(w,dt);
    if (s.vaulting && !previous) jumps++;
    previous=s.vaulting;
  }
  assert.equal(jumps,parallel ? 0 : 1);
  assert.ok(parallel ? s.x>1 && s.z<0 : s.z>1);
}

// Brutes still damage a vehicle on contact, even if they immediately climb.
for (const hp of [100,36]) {
  const w=emptyStreet();
  const v={ id:'taxi',type:'taxi',x:0,z:-8,rot:1.35,w:2.1,d:4.5,hp,maxHp:250 };
  w.vehicles.push(v);
  spawnZombie(w,'brute',0,-11);
  const z=w.zombies[0];
  for(let i=0;i<22;i++) stepSimulation(w,dt);
  assert.ok(z.crossingVehicle && z.y>0);
  assert.ok(v.hp < hp && Math.abs(v.flipAngle) > .3);
  assert.equal(v.damageState,hp===100?'flipped':'burning');
  if (hp===36) assert.ok(v.burning && v.exploded && w.fires.length);
}
// Two opposing orders share the corner of Corredor's third bus. Radial
// separation alone used to pin both soldiers here for the entire extraction.
for (const tick of [1/20,1/30,1/60]) {
  const w = createInitialWorld('corredor',12345);
  w.started=true; w.phaseTimer=130;
  w.fires=[]; w.barricades=[]; w.sniperPosts=[]; w.turrets=[];
  w.vehicles=w.vehicles.filter(v=>v.id==='c-bus-3');
  const bus=vehicleFootprint(w.vehicles[0]);
  w.soldiers.length=2;
  for (const [i,s] of w.soldiers.entries()) {
    const dir=1-2*i;
    Object.assign(s,{ x:2.45,z:13.5-dir*1.5,angle:dir*Math.PI/2,isElevated:false,ammo:90,speed:1.55,
      order:{ type:'move',source:'player',x:2.45,z:13.5+dir*6 } });
  }
  for (let k=0;k<6/tick;k++) {
    stepSimulation(w,tick);
    for (const s of w.soldiers) assert.ok(!pointInFootprint(bus,s.x,s.z,.45));
  }
  assert.ok(w.soldiers[0].z>16 && w.soldiers[1].z<11, 'Soldiers blocked each other at the bus');
}
// An empty magazine must not replace the helipad destination with the depot.
{
  const w=emptyStreet(), s=w.soldiers[0];
  w.phase='extraction'; w.phaseTimer=20;
  Object.assign(s,{ x:0,z:30,isElevated:false,ammo:0,stance:'auto' });
  for (let k=0;k<240;k++) {
    stepSimulation(w,dt);
    assert.equal(s.intent,'retreat');
    assert.notEqual(s.order?.type,'resupplySelf');
  }
  assert.ok(Math.hypot(s.intentGoalX-s.x,s.intentGoalZ-s.z)<=.65);
  assert.equal(s.ammo,0);
}
console.log({ evacuations, marches, climbs, pace:CIVILIAN_PACE, dynamicBarriers:true, escort:true, headOn:true,
  soldierVault:true, vehicleFlip:true, vehicleFire:true });
