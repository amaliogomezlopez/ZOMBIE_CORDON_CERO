import { WAVES } from '../config.js';
import { MISSIONS } from '../operations.js';
import { applyCareer, freshCareer } from '../career.js';
import { navigatorFor, nextBend, placeOnStreet, clearPath } from './navigation.js';

export const PATTERNS=['Avalancha','Pinza','Distracción','Cerco','Ruptura','Estampida'];
const tactics=[
  [0,4,2,1,5],[0,5,4,2,5],[1,1,2,3,4],[0,1,2,4,3],[2,1,5,3,4],
  [1,2,1,3,4],[2,3,5,1,3],[4,2,1,5,3],[5,1,3,2,5],[1,4,2,3,5]
];
const near=(a,b,r)=>(a.x-b.x)**2+(a.z-b.z)**2<=r*r;
const standing=s=>s.alive&&!s.downed&&!s.pinnedBy&&!s.isElevated&&!s.passenger;
const clean=(n,nav)=>{placeOnStreet(nav,n);return n};
const clockHour=m=>Number(m.hour.split(':')[0])+Number(m.hour.split(':')[1])/60;
export function beginOperation(w,options,seed=null) {
  const index=MISSIONS.findIndex(m=>m.id===w.mapId);
  if(index<0||(!options&&!w.mapDef.theme))return;
  const {mode='free',slot=0,hardcore=false,profile=freshCareer()}=options||{};
  const m=MISSIONS[index],survival=mode==='survival';
  const goal=survival?[]:index===1?[['Blindado',0,1,1]]:w.mapDef.goal;
  const nav=navigatorFor(w);
  const nodes=goal.map(([label,x,z,work],i)=>clean({
    id:'goal-'+i,label,x,z,hp:100,work,progress:0,r:index===1?8:index===9?5.5:3.3,
    ready:index===1||index===9?4:index===5?0:Math.min(i,2),
    kind:index===1?'escort':index===5?'dock':index===9?'exit':'work',done:false
  },nav));
  w.op={index,mode,hardcore,slot,round:1,nodes,seed:w.layoutSeed||(Number.isSafeInteger(seed)&&seed>0?seed:Math.floor(Math.random()*90000+10000)),
    intro:options?.flyover?{time:0,duration:6}:null,
    hour:index===3?1:clockHour(m),boss:survival?null:m.boss,bossDefeated:false,
    early:false,aids:0,aid:null,incidents:[],hazards:[],forts:[],assets:[],dispatches:[],
    weather:index===6||index===8?'rain':'clear',grid:{lights:true,hospital:true,turrets:true,walls:true},
    flags:{},fallen:{},failure:'',settled:false};
  w.clockHour=w.op.hour;
  w.phaseTimer=25;
  applyCareer(w,profile);
  planFronts(w);
}
export function operationWave(w) {
  const base=WAVES[w.waveIndex],o=w.op;
  if(!o)return base;
  return {...base,num:o.round,name:o.pattern+' · '+o.fronts.map(f=>f.name).join(' / '),
    clockHour:(o.hour+.15*w.waveIndex)%24,extraction:false,prep:w.waveIndex?20:25,
    radio:o.pattern+' · '+o.fronts.map(f=>f.name).join(' y '),
    openGrates:allowMetro(w)};
}
export function allowMetro(w) {
  return !w.op || w.op.mode==='survival' || w.op.index>1 || w.waveIndex>=2;
}
export function planFronts(w) {
  const o=w.op;
  if(!o)return;
  const i=w.waveIndex;
  const zones=w.mapDef.spawnZones, lanes=w.mapDef.route?.[i]||'0';
  const pattern=o.mode==='survival'&&o.round>5?(o.seed+o.round)%6:tactics[o.index][i];
  o.pattern=PATTERNS[pattern];
  o.fronts=Array.from(lanes,(n,j)=>{
    const a=zones[Number(n)];
    return {name:a.name||'Avenida',x:a.x??0,z:a.z??-47,id:a.id,
      at:j===0?0:pattern===1?0:pattern===2?10+j*3:pattern===3?j*5:j*3};
  });
  o.elapsed=0;
  o.frontIndex=0;
  o.detour=null;
  o.signal=null;
  o.aid=null;
  o.flags.alerted=false;
}
export function frontZone(w) {
  const o=w.op;
  if(!o)return null;
  if(o.detour&&o.elapsed>=o.detourAt&&o.elapsed<o.detourAt+14&&Math.random()<.85)
    return w.mapDef.spawnZones.find(a=>a.id===o.detour);
  let n=o.fronts.length;
  while(n>1&&o.fronts[n-1].at>o.elapsed)n--;
  const j=o.pattern==='Distracción'&&n>1&&Math.random()<.66?n-1:Math.floor(Math.random()*n);
  return w.mapDef.spawnZones.find(a=>a.id===o.fronts[j].id);
}
export function isAvailable(w,n) {
  if(!n||n.done||w.waveIndex<n.ready)return false;
  if(n.id==='aid')return true;
  const o=w.op;
  if(n.kind==='exit'&&!o.bossDefeated)return false;
  if(o.index===8||o.index===7) return o.nodes.filter(p=>!p.done)[0]===n;
  return true;
}
export function missionStatus(w) {
  const o=w.op,m=MISSIONS[o.index];
  if(o.mode==='survival')return 'Resiste · Oleada '+o.round;
  if(o.index===0){
    const door=o.nodes[0];
    if(!door.done)return w.soldiers.some(s=>s.alive&&s.assignment===door.id)?'Cubre al equipo de rescate':'Envía ayuda al refugio';
    return 'Civiles a salvo · '+Math.min(4,w.civsSaved)+'/4';
  }
  if(o.index===1)return o.nodes[0].done?'Blindado a salvo':w.waveIndex===4?'Escolta · '+(o.nodes[0].blocked?'Ruta cerrada':Math.round(o.nodes[0].progress*100)+' %'):'Escolta en la 5.ª oleada';
  if(o.index===5)return o.nodes.map(n=>n.label+' '+Math.ceil(n.hp)+'%').join(' · ');
  if(o.index===9)return o.bossDefeated?'Salida · '+(o.nodes[0].count||0)+'/3':'Coronel · 5.ª oleada';
  const completed=o.nodes.filter(n=>n.done).length;
  if(completed===o.nodes.length){
    if(o.index===3&&!w.power.online)return 'Repara el generador';
    if(m.boss&&!o.bossDefeated)return m.boss+' · 5.ª oleada';
    return 'Objetivo cumplido';
  }
  return (['','','Triaje','Cuadros','Válvulas','','Portales','Grabación','Balizas'][o.index])+' · '+completed+'/'+o.nodes.length;
}
export function missionFailure(w) {
  const o=w.op;
  if(!o||o.mode==='survival')return '';
  if(o.index===0&&!o.nodes[0].done)return 'Los vecinos siguen atrapados en el refugio';
  if(o.index===0&&w.civsSaved<4)return 'Faltan civiles por evacuar';
  if(o.index===3&&!w.power.online)return 'El tren se ha quedado sin corriente';
  if(o.nodes.some(n=>n.hp<=0))return o.index===5?'Embarcadero perdido':'Blindado destruido';
  if(o.boss&&!o.bossDefeated)return 'Sigue en pie · '+o.boss;
  if(o.nodes.some(n=>!n.done&&n.kind!=='dock'))return MISSIONS[o.index].objective;
  return '';
}
// El blindado de escolta avanza por una ruta con gálibo propio. Una barrera
// añadida en combate obliga a recalcularla y nunca cuenta como llegada.
const vehicles=new WeakMap();
export function roadFor(w,unit,pad=1.05) {
  const base=navigatorFor(w);
  let nav=vehicles.get(unit);
  if(nav?.base!==base||nav.pad!==pad){
    nav={...base,base,pad,graph:null};
    vehicles.set(unit,nav);
  }
  return nav;
}
export function moveVehicle(w,n,goal,speed,dt){
  const nav=roadFor(w,n,n.pad||1.05);
  if(!clearPath(nav,n.x,n.z,n.x,n.z))placeOnStreet(nav,n);
  const step=nextBend(nav,n,goal.x,goal.z)||goal;
  const dx=step.x-n.x,dz=step.z-n.z,d=Math.hypot(dx,dz);
  n.blocked=d<.02&&!near(n,goal,1.3);
  if(d>.001){
    const t=Math.min(1,dt*speed/d);
    n.angle=Math.atan2(dx,dz);
    n.x+=dx*t;n.z+=dz*t;
  }
  return near(n,goal,1.3);
}
export function tickMission(w,dt,api){
  const o=w.op;
  if(!o||o.mode==='survival')return;
  for(const n of o.nodes){
    if(!isAvailable(w,n))continue;
    let count=0;
    // Un soldado que solo cruza el punto en busca de munición no puede
    // abrir una puerta, activar un cuadro ni poner en marcha el blindado.
    let assigned=0;
    for(const s of w.soldiers)if(standing(s)&&near(n,s,n.r)){
      count++;
      if(s.assignment===n.id)assigned++;
    }
    if(n.kind==='work')count=assigned;
    n.count=count;
    if(n.kind==='dock'||n.kind==='escort'){
      let attackers=0;
      for(const z of w.zombies)if(z.alive&&!z.under&&near(n,z,3.8))attackers++;
      n.hp=Math.max(0,Math.min(100,n.hp+dt*((count?1.8:0)-Math.min(8,attackers)*(count?.5:1.55))));
      if(n.hp<=0) {
        o.failure=missionFailure(w);w.ended=true;w.victory=false;
        api.recordAARFrame(w);api.pushEvent(w,'end',{victory:false});return;
      }
    }
    if(n.kind==='dock'||!count)continue;
    if(n.kind==='escort'){
      if(!assigned)continue;
      const finish=w.mapDef.canalZ+3;
      n.done=moveVehicle(w,n,{x:0,z:finish},2.1,dt);
      n.progress=n.done?1:Math.min(.99,Math.max(0,n.z/finish));
    }else{
      if(n.kind==='exit'&&count<3)continue;
      n.progress=Math.min(1,n.progress+dt*Math.min(2,1+(count-1)*.25)/n.work);
      n.done=n.progress>=1;
    }
    if(n.done){
      api.pushRadio(w,n.label+' · Cumplido (+30)','cyan');
      api.pushEvent(w,'deploy',{x:n.x,z:n.z});
      w.supplies+=30;
      for(const s of w.soldiers)if(s.assignment===n.id)s.assignment=null;
      if(o.index===0||o.index===2||o.index===6){
        const families=o.index===0?4:3;
        for(let k=0;k<families;k++)api.spawnCivilian(w,n.x+k*.55,n.z+1);
      }
      if(w.waveIndex<4&&o.nodes.every(p=>p.done))o.early=true;
    }
  }
}
