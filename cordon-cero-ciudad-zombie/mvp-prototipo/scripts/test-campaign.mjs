// node scripts/test-campaign.mjs [seed ...]
// No player commands, terrain edits, skipped preparations or artificial buffs.
import { mkdir, writeFile } from 'node:fs/promises';
import { SIM_DT, SIM_HZ, WAVES } from '../src/config.js';
import { createInitialWorld } from '../src/sim/world.js';
import { stepSimulation } from '../src/sim/ai.js';

const seeds = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [12345,21111,43211];
if (!seeds.every(Number.isSafeInteger)) throw new Error('Expected integer seeds');
const maps = ['encrucijada','corredor'];
const out = new URL('../verify/campaign/', import.meta.url);
await mkdir(out, { recursive:true });
const tickLimit = Math.ceil((15+WAVES.reduce((t,v)=>t+v.prep+v.duration,0))/SIM_DT);

function snapshot(w) {
  let living=0, down=0, trapped=0;
  for (const s of w.soldiers) {
    if (!s.alive) continue;
    living++;
    if (s.downed) down++;
    if (s.pinnedBy) trapped++;
  }
  return { seconds:+w.time.toFixed(2), bridge:w.bridgeHp, living, able:living-down, down, trapped,
    roster:w.soldiers.length, saved:w.civsSaved, civilians:w.civsTotal, kills:w.kills, infected:w.zombies.length,
    walking:w.civilians.filter(c=>c.alive&&!c.saved).length, defenses:w.barricades.length, turrets:w.turrets.length,
    posts:w.sniperPosts.filter(p=>!p.collapsed).length, tankHp:w.tank.hp, zone:w.currentZone,
    heavyKills:w.soldiers.reduce((sum,s)=>s.role==='HVY'?sum+s.kills:sum,0) };
}

function play(map,seed) {
  let state=seed;
  Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const w=createInitialWorld(map,seed);
  w.started=true;
  const errors=[], stalls=[], waves=[], anchors=new WeakMap(), seen=new Set(), pins=new Set();
  function report(kind, actor={}, list=errors) {
    const key=kind+'#'+actor.id+'#'+w.waveIndex;
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ kind, wave:w.waveIndex+1, time:+w.time.toFixed(2), id:actor.id,
      x:actor.x, z:actor.z, type:actor.order?.type||actor.type||actor.intent, state:actor.state,
      target:[actor.intentGoalX,actor.intentGoalZ] });
  }
  // Net displacement detects oscillation as well as a completely stuck actor.
  // Only warn for an explicit travelling state, not for standing fire or melee.
  function checkMotion(a,kind,delay,task) {
    const anchor=anchors.get(a);
    if (!task) { anchors.delete(a); return; }
    if (!anchor || anchor.task!==task || (a.x-anchor.x)**2+(a.z-anchor.z)**2>.4**2) {
      anchors.set(a,{ x:a.x,z:a.z,time:w.time,task });
    } else if (w.time-anchor.time>=delay) report(kind,a,stalls);
  }
  function checkCoordinates(a) {
    if (!Number.isFinite(a.x+a.z+(a.y??0)+(a.angle??0)+(a.hp??0)+(a.vx??0)+(a.vz??0))) {
      report('nonfinite-actor',a);
    }
  }
  function check(tick) {
    if (!Number.isFinite(w.time+w.phaseTimer+w.bridgeHp+w.supplies+w.kills+w.civsSaved)) report('nonfinite-game');
    if (w.bridgeHp<0 || w.bridgeHp>w.maxBridgeHp || w.supplies<0) report('invalid-resource');
    if (w.victory && (!w.ended || w.waveIndex!==WAVES.length-1)) report('premature-victory');
    const sample=tick%Math.max(1,Math.floor(SIM_HZ/4))===0;
    for (const s of w.soldiers) {
      checkCoordinates(s);
      if (!Number.isFinite(s.hp+s.ammo) || s.ammo<0 || s.ammo>s.maxAmmo) report('invalid-ammo-or-hp',s);
      if (!s.alive) continue;
      if (s.pinnedBy) pins.add(s.pinnedBy);
      if (s.pinnedBy && !s.downed) report('standing-while-pinned',s);
      if (s.pinnedBy && !w.zombies.some(z=>z.alive && z.id===s.pinnedBy && z.pinningSoldierId===s.id)) report('orphan-pin',s);
      if (s.downed && s.draggingId) report('downed-rescuer',s);
      if (sample) {
        const tx=s.intentGoalX??s.order?.x, tz=s.intentGoalZ??s.order?.z;
        const extraction = w.phase==='extraction' && w.phaseTimer<26 && s.intent==='retreat' && !s.order;
        const moving=!s.downed&&!s.isElevated&&!s.pinnedBy&&!s.stunTimer&&!s.handsBusy &&
          (extraction || !s.fireCooldown) && (tx-s.x)**2+(tz-s.z)**2>4**2;
        // Extraction uses intent coordinates directly and has no ordinary
        // order. Detect cancellations between advancing and defending too.
        checkMotion(s,'soldier',6,moving && (extraction || s.order) && 'travel');
      }
    }
    let saved=0;
    for (const c of w.civilians) {
      checkCoordinates(c);
      if (c.saved) {
        saved++;
        const b=w.mapDef.bridgeZone;
        if (!c.alive || c.x<b.minX || c.x>b.maxX || c.z<b.minZ || c.z>b.maxZ) report('invalid-evacuation',c);
      } else if (c.alive && sample) checkMotion(c,'civilian',2,true);
    }
    if (saved!==w.civsSaved || saved>w.civsTotal) report('evacuation-count');
    const climbing=Object.create(null);
    if (sample) for (const z of w.zombies) {
      if (z.alive && z.climbing) climbing[z.climbPostId]=(climbing[z.climbPostId]||0)+1;
    }
    for (const z of w.zombies) {
      checkCoordinates(z);
      if (z.crossingVehicle && (z.pouncing || z.climbing || z.pinningSoldierId)) report('conflicting-climb',z);
      if (!sample) continue;
      // An agile infected at a full tower is waiting for its climbing slot.
      // Keep tracking arrivals once the tower falls or a slot becomes free.
      const slots=z.type==='rat'?4:(z.type==='runner'||z.type==='crawler')?3:0;
      const waiting=slots && w.sniperPosts.some(p=>!p.collapsed && climbing[p.id]>=slots &&
        (z.x-p.x)**2+(z.z-p.z)**2<3**2);
      checkMotion(z,'infected',7,z.alive&&!z.climbing&&!z.pouncing&&!z.pinningSoldierId&&
        z.attackTimer<=0 && !z.crossingVehicle && !waiting && z.z<w.mapDef.bridgeZone.minZ);
    }
    for (const a of w.turrets) checkCoordinates(a);
    checkCoordinates(w.tank);
    checkCoordinates(w.truck);
  }
  let start=snapshot(w), peak=0, assaultAt=null;
  for (let tick=0;tick<tickLimit && !w.ended;tick++) {
    const index=w.waveIndex;
    // Survivors must be counted before an automatic reinforcement is added.
    const before=w.phase==='active' && (w.phaseTimer<=SIM_DT || (!w.spawnQueue.length && w.zombies.length<=4))
      ? snapshot(w) : null;
    stepSimulation(w,SIM_DT);
    check(tick);
    w.pendingEvents.length=0;
    if (w.phase!=='prep' && assaultAt===null) assaultAt=w.time;
    peak=Math.max(peak,w.zombies.length);
    if (index!==w.waveIndex || w.ended) {
      const end=(index!==w.waveIndex && before) || snapshot(w);
      const cleared=index!==w.waveIndex || w.victory;
      waves.push({ wave:index+1, cleared, assaultSeconds:+(assaultAt===null?0:w.time-assaultAt).toFixed(1),
        peak, starting:start.living, survivors:end.living, standing:end.able, bridge:end.bridge,
        saved:end.saved-start.saved, spawned:end.civilians-start.civilians, carriedOver:start.walking,
        kills:end.kills-start.kills, heavyKills:end.heavyKills-start.heavyKills, attackersPinning:pins.size,
        initialDefenses:start.defenses, defenses:end.defenses, posts:end.posts, turrets:end.turrets,
        tankHp:end.tankHp, zone:end.zone,
        stalls:stalls.filter(e=>e.wave===index+1).length });
      start=snapshot(w); peak=0; assaultAt=null; pins.clear();
    }
  }
  if (!w.ended) report('campaign-timeout');
  const result=w.victory?'victory':w.bridgeHp<=0?'bridge':w.ended?'squad':'timeout';
  return {map,seed,layout:w.layoutSeed,result,waves,final:snapshot(w),errors,stalls};
}

const reports=[];
for (const seed of seeds) for (const map of maps) {
  const report=play(map,seed);
  reports.push(report);
  await writeFile(new URL(map+'-'+seed+'.json',out),JSON.stringify(report,null,2));
  console.log(map,seed,report.result,report.waves.map(w=>[w.wave,w.cleared?'OK':'KO',w.survivors+'/'+w.starting,
    w.saved+'/'+(w.spawned+w.carriedOver)+' civ',w.bridge+' hp',w.assaultSeconds+'s'].join(' ')).join(' | '),
    'errors',report.errors.length,'stalls',report.stalls.length);
}
for(const map of maps) {
  const runs=reports.filter(r=>r.map===map);
  const stalls=runs.flatMap(r=>r.stalls);
  console.log(map,{ games:runs.length, firstWavePassed:runs.filter(r=>r.waves[0]?.cleared).length,
    victories:runs.filter(r=>r.result==='victory').length, errors:runs.reduce((a,r)=>a+r.errors.length,0),
    civilianStalls:stalls.filter(s=>s.kind==='civilian').length,
    soldierStalls:stalls.filter(s=>s.kind==='soldier').length,
    infectedStalls:stalls.filter(s=>s.kind==='infected').length });
}
if (reports.some(r=>r.errors.length || r.stalls.length)) process.exitCode=1;
