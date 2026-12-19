import { BARKS, MAX_ZOMBIES } from '../config.js';
import { addBarricadeSegment, pushBubble, pushEvent, pushRadio, spawnCivilian, spawnCrate, spawnZombie, triggerExplosion } from './world.js';
import { navigatorFor, placeOnStreet } from './navigation.js';
import { moveVehicle } from './operation.js';

const sq=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const helpers=(w,n)=>w.soldiers.filter(s=>s.alive&&!s.downed&&!s.pinnedBy&&!s.passenger&&!s.isElevated&&sq(s,n)<=n.r*n.r);
const appeals={
  bus:['Autobús · 17 vecinos','bus',31,4,'Mecánico rescatado · Vehículos un 25 % más baratos'],
  ambulance:['Escolta sanitaria','ambulance',32,3,'Ambulancia a salvo · Curación de campaña'],
  relief:['Radio del ejército','crate',24,5,'Canal abierto · Patrulla de refuerzo'],
  crash:['Carga del helicóptero','crate',26,3,'Carga recuperada · Dos cajas y 90 suministros']
};
// La semilla y la ronda fijan qué sucederá. La posición se adapta a los obstáculos reales.
const calls=['bus','ambulance','relief','crash'];
const changes=['collapse','breach','rain','turn','blackout'];
export function incidentFor(w){
  const o=w.op,n=o.round,i=o.index;
  if(n===1&&i===0&&o.mode!=='survival')return null;
  const seed=o.seed+i*3;
  if(n===2||n===4||n>5&&n%2===0){
    if(n===2&&(i===0||i===6))return 'bus';
    if(n===2&&i===2)return 'ambulance';
    if(n===2&&i===7)return 'relief';
    if(n===2&&i===8)return 'crash';
    const call=calls[(seed+Math.floor(n/2))%4];
    return i===3?'relief':call;
  }
  let kind=changes[(seed+n)%5];
  if(i===3)kind=n===1?'collapse':n===3?'breach':'blackout';
  if(kind==='turn'&&(i<2||o.fronts.length<2))kind='rain';
  if(kind==='blackout'&&(n===3||!w.power.online))kind='breach';
  if(kind==='rain'&&o.weather==='rain')kind='collapse';
  return kind;
}
function say(w,line,tone='cyan',entity){
  const s=entity||w.soldiers.find(a=>a.alive&&!a.downed&&!a.pinnedBy&&!a.passenger);
  if(s)pushBubble(w,s,BARKS[line],tone,3.8,3);
}
function pickPoint(w,key){
  const o=w.op,left=(o.seed+o.round)%2?-1:1;
  const pt={x:(o.index===1?6:o.index===3?14:11)*left,z:key==='collapse'?-7:key==='ambulance'?5:1};
  placeOnStreet(navigatorFor(w),pt);
  return pt;
}
function alert(w,label,x,z,life=5){
  w.op.signal={label,x,z,left:life};
  pushRadio(w,label,'amber');
  pushEvent(w,'radio',{x,z});
}
export function launchIncident(w,kind) {
  const o=w.op;
  if(!kind)return;
  const pt=pickPoint(w,kind);
  const event={kind,round:o.round,result:'active'};
  o.incidents.push(event);
  if(o.incidents.length>20)o.incidents.shift();
  if(appeals[kind]){
    const [label,model,left,work]=appeals[kind];
    const n=o.aid={...pt,id:'aid',label,model,kind,left,work,r:kind==='ambulance'?6:4,progress:0,ready:0};
    if(kind==='crash'){
      triggerExplosion(w,n.x,n.z,3.5,35);
      o.hazards.push({...pt,type:'wreck',left:26});
    }
    pushRadio(w,label+' · Envía una escuadra','amber');
    say(w,kind,'amber');
    return;
  }
  switch(kind){
    case 'turn': {
      const current=o.fronts[o.fronts.length-1];
      const next=w.mapDef.spawnZones.find(a=>!o.fronts.some(f=>f.id===a.id))||w.mapDef.spawnZones.find(a=>a.id===current.id);
      o.detour=next.id;
      if(!o.fronts.some(f=>f.id===next.id))o.fronts.push({id:next.id,name:next.name,x:next.x,z:next.z,at:o.elapsed+4});
      o.detourAt=o.elapsed+4;
      alert(w,'Cambio de frente · '+next.name,next.x,next.z,7);
      say(w,'turn','red');
      break;
    }
    case 'rain':
      o.weather='rain';o.clearAt=w.time+29;
      alert(w,'Tormenta · Alcance reducido',0,4);
      say(w,'rain','amber');break;
    case 'blackout':
      w.power.online=false;w.power.hp=36;
      pushEvent(w,'blackout',{});
      alert(w,'Corte de red · Repara con R',w.mapDef.generator.x,w.mapDef.generator.z,9);
      say(w,'blackout','red');break;
    case 'collapse':
    case 'breach': {
      const opening=kind==='breach';
      const bar=opening&&w.barricades.filter(b=>b.hp>0).sort((a,b)=>sq(a,pt)-sq(b,pt))[0];
      if(bar){pt.x=bar.x;pt.z=bar.z}
      const title=opening?'Explosión':'Derrumbe';
      o.hazards.push({...pt,type:kind,title,r:4.7,left:6,duration:6});
      alert(w,title+' · Despeja la zona',pt.x,pt.z,6);
      say(w,kind,'red');
      break;
    }
  }
  event.result='done';
}
function complete(w,n){
  const o=w.op;
  const at={x:n.x,z:n.z};
  o.aids++;
  if(n.kind==='bus'){
    o.mechanic=true;
    for(let i=0;i<17;i++){
      const p={x:n.x+Math.sin(i*2.39)*(1+i*.11),z:n.z+Math.cos(i*2.39)*(1+i*.11)};
      placeOnStreet(navigatorFor(w,'civilian'),p);
      spawnCivilian(w,p.x,p.z);
    }
  }else if(n.kind==='ambulance'){
    for(const s of w.soldiers)if(s.alive&&!s.downed)s.hp=Math.min(s.hp+45,s.maxHp);
    w.supplies+=45;
  }else if(n.kind==='relief'){
    const prior=o.assets.find(a=>a.type==='humvee');
    if(prior){prior.hp=220;w.supplies+=65}
    else o.assets.push({id:'v-'+w.nextId++,type:'humvee',goal:at,x:0,z:w.mapDef.canalZ+3,hp:220,angle:Math.PI,pad:1.04,cool:0});
  }else{
    spawnCrate(w,n.x-1,n.z);spawnCrate(w,n.x+1,n.z);
    w.supplies+=90;
  }
  alert(w,appeals[n.kind][4],n.x,n.z,6);
  say(w,'aidDone','cyan',helpers(w,n)[0]);
  pushEvent(w,'deploy',at);
}
export function resolveHazard(w,h){
  if(h.type==='collapse'){
    triggerExplosion(w,h.x,h.z,3.2,45);
    const start=w.barricades.length;
    addBarricadeSegment(w,h.x-2.25,h.z,h.x+2.25,h.z,1,false,'concrete');
    const ids=w.barricades.slice(start).map(b=>b.id);
    if(ids.length)w.op.hazards.push({x:h.x,z:h.z,type:'rubble',ids,left:45});
    for(const s of [...w.soldiers,...w.civilians])if(s.alive&&!s.isElevated&&sq(s,h)<12)placeOnStreet(navigatorFor(w),s);
  }else if(h.type==='breach'){
    triggerExplosion(w,h.x,h.z,h.r,76,true);
    for(const b of w.barricades)if(sq(b,h)<9)b.hp=0;
    for(let i=0;i<5&&w.zombies.length<MAX_ZOMBIES;i++)spawnZombie(w,'runner',h.x+i*.4-.8,h.z-2.3);
  }
}
function tickCall(w,dt){
  const o=w.op,n=o.aid;
  if(!n)return;
  n.left-=dt;
  const crew=helpers(w,n).filter(s=>s.assignment===n.id);
  if(crew.length>0){
    if(n.kind==='ambulance'){
      n.done=moveVehicle(w,n,{x:0,z:21},2.4,dt);
      n.progress=n.done?1:Math.max(0,Math.min(.99,(n.z-5)/16));
    }else{
      n.progress=Math.min(1,n.progress+dt*Math.min(2,1+.3*(crew.length-1))/n.work);
      n.done=n.progress>=1;
    }
  }
  if(!n.done&&n.left>0)return;
  const event=o.incidents.at(-1);
  event.result=n.done?'rescued':'lost';
  if(n.done)complete(w,n);
  else pushRadio(w,n.label+' · Sin respuesta','red');
  o.aid=null;
}
export function tickIncidents(w,dt){
  const o=w.op;
  if(o.signal&&(o.signal.left-=dt)<=0)o.signal=null;
  if(o.clearAt&&w.time>=o.clearAt){o.weather='clear';o.clearAt=0}
  if(!o.flags.alerted&&o.elapsed>=9){
    o.flags.alerted=true;
    launchIncident(w,incidentFor(w));
  }
  tickCall(w,dt);
}
