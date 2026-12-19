import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { SIM_DT, COSTS, WAVES, ZOMBIE_TYPES } from '../src/config.js';
import { mulberry32 } from '../src/maps.js';
import { createInitialWorld, restartCurrentLevel, startWaveActive, spawnZombie, throwFlare } from '../src/sim/world.js';
import { stepSimulation } from '../src/sim/ai.js';
import { pickTacticalTarget } from '../src/sim/soldierBrain.js';
import { planRaids, raidCountdown, pressure, waveCounts } from '../src/sim/difficulty.js';
import { toolLock } from '../src/sim/tools.js';

beforeEach(()=>{ Math.random=mulberry32(80941); });
function advance(w,n) {
  for (let i=0;i<n;i++) stepSimulation(w,SIM_DT);
}

function street(difficulty) {
  const w=createInitialWorld('encrucijada',null,difficulty);
  w.started=true;
  w.soldiers.length=1;
  Object.assign(w.soldiers[0],{x:24,z:0,isElevated:true,stance:'hold',fireCooldown:1000,ammo:0});
  for (const key of ['turrets','barricades','vehicles','barrels','fires','sniperPosts','cratesOnGround','buildings']) w[key]=[];
  w.phaseTimer=500;
  return w;
}

test('Los tres modos aumentan población, resistencia y alcance sin modificar las oleadas base',()=>{
  const base=structuredClone(WAVES);
  for (const map of ['encrucijada','corredor']) {
    const worlds=['clasico','tactico','asedio'].map(id=>createInitialWorld(map,12345,id));
    for (let i=0;i<WAVES.length;i++) {
      let count=0, hp=0, range=0;
      for (const w of worlds) {
        w.waveIndex=i;
        planRaids(w);
        const total=Object.values(waveCounts(w)).reduce((a,b)=>a+b);
        spawnZombie(w,'runner',0,-20);
        const maxHp=w.zombies.at(-1).maxHp;
        assert(total>count && maxHp>hp && pressure(w).reach>range);
        assert.equal(!w.raids.length,w.difficulty==='clasico');
        count=total; hp=maxHp; range=pressure(w).reach;
      }
    }
  }
  assert.deepEqual(WAVES,base);
  assert.equal(createInitialWorld('corredor',12345,'constructor').difficulty,'tactico');
});

test('Ácido y escombros llegan más lejos en Asedio y respetan la espera de cada modo',()=>{
  for (const [type,list,timer,delay,range] of [
    ['hurler','thrownRocks','hurlTimer','hurlCooldown',29],
    ['spitter','acidProjectiles','spitTimer','spitCooldown',23],
  ]) {
    for (const mode of ['clasico','tactico','asedio']) for (const distance of [16,range]) {
      const w=street(mode);
      Object.assign(w,{phase:'active',phaseTimer:50,raids:[],spawnQueue:['walker'],spawnTimer:90});
      Object.assign(w.soldiers[0],{x:0,z:10,isElevated:false});
      spawnZombie(w,type,0,10-distance);
      const z=w.zombies[0];
      z[timer]=0;
      advance(w,1);
      const fired=distance===16 || mode==='asedio';
      assert.equal(w[list].length,Number(fired),type+' · '+mode+' · '+distance+' m');
      if (fired) {
        assert.equal(z[timer],ZOMBIE_TYPES[type][delay]*pressure(w).cooldown);
        assert.equal(w[list][0].targetZ,10);
        advance(w,3);
        assert.equal(w[list].length,1);
      }
    }
  }
});

test('El aviso, el grupo y la semilla se recuperan al reintentar sin mutar el punto de control',()=>{
  const w=createInitialWorld('corredor',23456,'asedio');
  const saved=w.levelCheckpoint;
  const plan=structuredClone(w.raids);
  w.priority='ranged';
  w.raids.shift();
  w.difficulty='clasico';
  restartCurrentLevel(w);
  assert.equal(w.difficulty,'asedio');
  assert.equal(w.priority,'auto');
  assert.equal(saved.difficulty,'asedio');
  assert.equal(w.layoutSeed,23456);
  assert.deepEqual(w.raids,plan);
  assert.equal(raidCountdown(w),7);
});

test('La incursión usa el reloj del asalto y una soldadura a tiempo cancela la salida',()=>{
  for (const sealed of [false,true]) {
    const w=street();
    startWaveActive(w);
    const g=w.grates[0];
    w.zombies=[]; w.civilians=[]; w.tank.active=false;
    w.spawnTimer=90;
    g.spawnTimer=90;
    g.x=0; g.z=10;
    advance(w,139);
    assert.equal(raidCountdown(w),1);
    assert.equal(w.zombies.length,0);
    if (sealed) Object.assign(g,{open:false,seal:100});
    advance(w,2);
    assert.equal(w.raids.length,0);
    assert.equal(w.zombies.filter(z=>z.raider).length,sealed?0:5);
    assert.equal(w.zombies.filter(z=>z.type==='spitter').length,sealed?0:1);
    advance(w,120);
    assert.equal(w.bridgeHp===100,sealed);
  }
});

test('La bengala consume una sola vez, desvía al corredor y caduca en simulación',()=>{
  const w=street();
  const budget=w.supplies;
  assert(toolLock(w,'flare'));
  assert(!throwFlare(w,0,10));
  w.phase='active'; w.spawnQueue=['walker']; w.spawnTimer=60;
  assert(!throwFlare(w,NaN,10));
  assert.equal(toolLock(w,'flare'),null);
  spawnZombie(w,'runner',0,10,true);
  assert(throwFlare(w,-8,10));
  assert(toolLock(w,'flare'));
  assert(!throwFlare(w,8,10));
  assert.equal(w.supplies,budget-COSTS.flare);
  advance(w,35);
  assert(w.zombies[0].x < -6 && w.zombies[0].z < 11);
  advance(w,166);
  assert.equal(w.flares.length,0);
  assert.equal(toolLock(w,'flare'),null);
  advance(w,20);
  assert(w.zombies[0].z>13);
  w.supplies=0;
  assert(toolLock(w,'flare'));
  assert(!throwFlare(w,0,10));
});

test('Cambiar la prioridad respeta el alcance y conserva la autonomía',()=>{
  const w=street(), s=w.soldiers[0];
  spawnZombie(w,'walker',0,8);
  spawnZombie(w,'runner',0,15,true);
  spawnZombie(w,'hurler',0,-15);
  const target=(range=20)=>pickTacticalTarget(w,0,0,range);
  assert.equal(target(),w.zombies[0]);
  w.priority='bridge';
  assert.equal(target(),w.zombies[1]);
  w.priority='ranged';
  assert.equal(target(),w.zombies[2]);
  assert.equal(target(10),w.zombies[0]);
  assert.equal(s.stance,'hold');
});

test('Un rodeo iniciado hacia atrás no deja al caminante oscilando junto al coche',()=>{
  const w=street();
  w.vehicles.push({id:'c-police-4',type:'police',x:-3.23,z:-9.99,w:2.2,d:4.5,rot:.54,hp:150,maxHp:150});
  spawnZombie(w,'walker',-2.8,-13.48);
  w.zombies[0].speed=3.1;
  advance(w,150);
  assert(w.zombies[0].z>-6);
});
