import { BARKS, MAX_ZOMBIES } from '../config.js';
import { dist2, killZombie, pushBubble, pushEvent, pushRadio, spawnZombie, triggerExplosion } from './world.js';
import { navigatorFor, placeOnStreet, clearPath } from './navigation.js';
import { resolveHazard } from './incidents.js';

const d2=(a,b)=>dist2(a.x,a.z,b.x,b.z);
const exposed=s=>s.alive&&!s.downed&&!s.passenger&&!s.isElevated;
const bosses=['warden','docker','colonel'];
function show(w,text,z,duration=4) {
  w.op.signal={label:text,x:z.x,z:z.z,left:duration};
  pushRadio(w,text,'red');
}
function bark(w,key){
  const voice=w.soldiers.find(s=>exposed(s)&&!s.pinnedBy);
  if(voice)pushBubble(w,voice,BARKS[key],'red',3.3,3);
}

function spawnBoss(w) {
  const o=w.op;
  if(o.flags.bossRound===o.round||w.zombies.length>=MAX_ZOMBIES)return;
  const survival=o.mode==='survival';
  if(survival?o.round%5!==0:!o.boss||w.waveIndex!==4)return;
  if(o.elapsed<5)return;
  const type=survival?bosses[(o.round/5-1)%3]:bosses[({2:0,5:1,9:2})[o.index]];
  const f=o.fronts[0],z=spawnZombie(w,type,f.x,f.z);
  if(!z)return;
  placeOnStreet(navigatorFor(w,'heavy'),z);
  o.flags.bossRound=o.round;
  o.bossDefeated=false;
  z.ability=3;z.nextShield=2;z.shield=false;z.baseSpeed=z.speed;
  show(w,z.boss+' · Pulsa su nombre para concentrar el fuego',z,6);
  bark(w,'giant');
  pushEvent(w,'scream',{x:z.x,z:z.z});
}
function assault(w,z,dt){
  const o=w.op;
  const stage=z.hp>z.maxHp*.64?1:z.hp>z.maxHp*.28?2:3;
  if(stage!==z.stage){
    z.stage=stage;
    z.speed=(z.baseSpeed||z.speed)*(1+.13*(stage-1));
    pushEvent(w,'scream',{x:z.x,z:z.z});
    for(let i=0;i<stage+1;i++){
      const child=spawnZombie(w,z.type==='warden'?'runner':z.type==='docker'?'hound':'armored',z.x+Math.sin(i*2)*2,z.z+Math.cos(i*2)*2);
      if(child)placeOnStreet(navigatorFor(w,'infected'),child);
    }
    show(w,z.boss+' · Fase '+stage,z);
    z.ability=Math.min(z.ability,1.25);
  }
  if(z.type==='warden'||z.type==='colonel'&&stage===2){
    z.nextShield=(z.nextShield??.1)-dt;
    if(z.nextShield<=0){z.shield=!z.shield;z.nextShield=z.shield?3.9:4.7}
  }else z.shield=false;
  z.ability=(z.ability??2)-dt;
  if(z.ability>0)return;
  let unit,near=Infinity;
  for(const s of w.soldiers)if(exposed(s)&&d2(z,s)<near){unit=s;near=d2(z,s)}
  if(!unit)return;
  const car=z.type==='colonel',hook=z.type==='docker';
  if(near>(car?45:hook?26:14)**2)return;
  const type=car?'car':hook?'hook':'shock';
  const duration=car?2.9:2.5;
  o.hazards.push({type,fromX:z.x,fromZ:z.z,x:unit.x,z:unit.z,duration,left:duration,
    r:car?5.8:hook?4.7:4,title:car?'¡Coche!':hook?'Gancho':'Onda',source:z.id,stage});
  z.ability=10.4-stage*1.35;
  pushEvent(w,'scream',{x:z.x,z:z.z});
}
function impact(w,h,damage) {
  if(h.type==='car'||h.type==='collapse'||h.type==='breach'){
    const power=h.type==='car'?54+6*h.stage:33;
    for(const s of w.soldiers)if(exposed(s)&&d2(s,h)<h.r*h.r){
      damage(w,s,power*(1-.65*Math.sqrt(d2(s,h))/h.r),{stun:.72,suppression:.63});
    }
    for(const a of w.op.assets)if(a.type!=='gunship'&&d2(a,h)<h.r*h.r)a.hp-=power;
  }
  if(h.type==='car'){
    triggerExplosion(w,h.x,h.z,h.r,110+h.stage*18,true);
    return;
  }
  if(h.type==='hook'||h.type==='shock'){
    const hook=h.type==='hook';
    const boss=w.zombies.find(z=>z.alive&&z.id===h.source);
    if(!boss)return;
    const nav=navigatorFor(w);
    for(const s of w.soldiers){
      if(!exposed(s)||d2(s,h)>h.r*h.r)continue;
      damage(w,s,(hook?16:21)+h.stage*6,{stun:hook?.6:1.75,suppression:.7});
      if(hook&&s.alive&&!s.pinnedBy&&!s.downed){
        const d=Math.hypot(s.x-boss.x,s.z-boss.z)||1;
        const t=Math.max(0,Math.min(.86,6/d));
        const x=s.x+(boss.x-s.x)*t,z=s.z+(boss.z-s.z)*t;
        if(clearPath(nav,s.x,s.z,x,z)){s.x=x;s.z=z}
      }
    }
    if(!hook)for(const b of w.barricades)if(d2(b,h)<h.r*h.r)b.hp-=130;
    pushEvent(w,'explosion',{x:h.x,z:h.z,radius:h.r});
    w.cameraShake=.38;
    return;
  }
  if(h.type==='tunnel'){
    const z=w.zombies.find(a=>a.alive&&a.id===h.source);
    if(!z)return;
    if(h.seal>=100){killZombie(w,z);return}
    z.hidden=false;z.under=false;z.x=h.x;z.z=h.z;
    for(let j=0;j<2;j++)spawnZombie(w,'crawler',h.x+j-.5,h.z+.35);
    pushEvent(w,'break',{x:h.x,z:h.z});
    return;
  }
  resolveHazard(w,h);
}
function hazards(w,dt,damage) {
  const effects=w.op.hazards;
  for(let i=effects.length-1;i>=0;i--){
    const h=effects[i];
    h.left-=dt;
    if(h.type==='gas'){
      h.tick-=dt;
      if(h.tick<=0){
        h.tick=.55;
        for(const s of w.soldiers)if(exposed(s)&&!s.onTower&&d2(s,h)<h.r*h.r)damage(w,s,7,{blood:false});
        if(w.fires.some(f=>d2(f,h)<12)){
          h.left=0;
          triggerExplosion(w,h.x,h.z,5.6,112);
        }
      }
    }
    if(h.type==='tunnel'&&h.seal>=100)h.left=0;
    if(h.type==='rubble'&&!w.barricades.some(b=>b.hp>0&&h.ids.includes(b.id)))h.left=0;
    if(h.left<=0){
      effects.splice(i,1);
      impact(w,h,damage);
    }
  }
}

function burrow(w,z){
  const o=w.op;
  if(z.dug||o.hazards.some(h=>h.type==='tunnel')||o.elapsed<4)return;
  const pt={x:z.x>0?7:-7,z:o.index===1?10:16};
  placeOnStreet(navigatorFor(w),pt);
  z.dug=z.under=z.hidden=true;
  o.hazards.push({...pt,id:'hole-'+w.nextId++,type:'tunnel',seal:30,r:2.4,left:11,duration:11,
    title:'Túnel · R',source:z.id});
  show(w,'Túnel · Sella con R',pt,5);bark(w,'rumble');
}
function shadow(w,z){
  const lit=(z.revealed||0)>w.time||w.flares.some(f=>d2(f,z)<f.radius*f.radius);
  const reach=lit?Infinity:w.op.power?.lights===false?3.6:6.7;
  z.hidden=!lit&&!z.burnTimer&&!z.hitFlash&&!w.soldiers.some(s=>exposed(s)&&d2(s,z)<reach*reach);
  if(!z.hidden&&!w.op.flags.seenStalker){
    bark(w,'ambush');w.op.flags.seenStalker=true;
  }
}
function spread(w,z){
  if((z.pulse||0)>w.time)return;
  z.pulse=w.time+.6;
  for(const u of w.zombies)if(u!==z&&u.alive&&!u.boss&&!u.under&&d2(z,u)<22){
    u.haste=w.time+.76;u.hp=Math.min(u.maxHp,u.hp+6);
  }
}
export function tickMutants(w,dt,damage){
  const o=w.op;
  if(!o)return;
  hazards(w,dt,damage);
  if(w.phase==='prep')return;
  spawnBoss(w);
  for(const z of w.zombies){
    if(!z.alive||z.under)continue;
    if(z.boss)assault(w,z,dt);
    else if(z.type==='plague')spread(w,z);
    else if(z.type==='digger')burrow(w,z);
    else if(z.type==='stalker')shadow(w,z);
  }
}
export function specialTarget(w,z){
  let nearest=null,best=Infinity;
  const consider=t=>{const d=d2(t,z);if(d<best){best=d;nearest=t}};
  if(z.type==='demolisher'){
    for(const b of w.barricades)if(b.hp>0)consider(b);
    for(const b of w.turrets)if(b.hp>0)consider(b);
    for(const b of w.op?.forts||[])if(b.hp>0)consider(b);
    if(nearest&&best<6&&nearest.type&&nearest.type!=='movable'&&z.attackTimer<=0){
      nearest.hp-=z.bDmg;z.attackTimer=.74;
    }
  }else if(z.type==='climber'){
    for(const b of w.sniperPosts)if(!b.collapsed)consider(b);
    for(const s of w.soldiers)if(exposed(s)&&s.onTower)consider(s);
  }else if(z.type==='stalker'||z.type==='hound'){
    for(const s of w.soldiers)if(exposed(s)&&!w.soldiers.some(u=>u!==s&&exposed(u)&&d2(s,u)<25))consider(s);
    if(z.type==='hound'&&!nearest&&w.op?.nodes)for(const n of w.op.nodes)if(n.kind==='dock'||n.kind==='escort')consider(n);
  }
  return nearest&&best<32**2?nearest:null;
}
