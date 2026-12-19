import { cancelDelivery, hasLineOfSight, pushRadio } from './world.js';
import { defaultTeam } from '../career.js';
import { navigatorFor, placeOnStreet, nextBend } from './navigation.js';

export const TEAMS=['Alfa','Bravo','Charlie'];
export const COLORS=['#65ceff','#ffb54d','#74e69f'];
export const COMMANDS={
  line:['Defender','Arrastra una línea en la calle. El equipo busca cobertura y se repliega si queda herido.','barricade'],
  focus:['Concentrar','Pulsa sobre un infectado para concentrar el fuego.','focus'],
  save:['Ahorrar','Reduce el alcance y la cadencia para mejorar la precisión.','crate'],
  suppress:['Supresión','Ráfagas rápidas que ralentizan al enemigo.','turret'],
  fallback:['Repliegue','Marca un punto. Una mitad cubre a la otra mientras retrocede.','auto'],
  escort:['Escoltar','Pulsa sobre un civil, un vehículo aliado o un aviso de socorro.','supply'],
  reserve:['Reserva','Marca una retaguardia. Acude a una brecha y vuelve cuando quede despejada.','alert'],
  hold:['Resistir','Se mantiene en su posición incluso con poca salud.','hold'],
  clear:['Autonomía','Cancela órdenes tácticas y recupera la iniciativa.','select']
};
export const teamOf=s=>s.team??defaultTeam(s);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const able=s=>s.alive&&!s.downed&&!s.pinnedBy&&!s.draggingId&&!s.draggedBy&&!s.passenger;
export function selectTeam(w,i,assign=false) {
  if(assign&&w.soldiers.some(s=>s.selected&&s.alive)){
    for(const s of w.soldiers)if(s.selected&&s.alive)s.team=i;
    pushRadio(w,'Selección asignada a '+TEAMS[i],'cyan');
  }
  for(const s of w.soldiers)s.selected=s.alive&&teamOf(s)===i;
}
export function clearDirective(w,s) {
  if(s.order?.directive){cancelDelivery(w,s);s.order=null}
  s.directive=null;
  s.assignment=null;
  s.stance=s.isElevated?'hold':'auto';
  s.intentGoalX=s.intentGoalZ=null;
}
function slot(w,s,pt,cover){
  const nav=navigatorFor(w);
  const a={x:pt.x,z:pt.z};
  if(cover){
    const b=w.barricades.find(b=>b.hp>0&&distance(b,a)<3.1);
    if(b){a.x=b.x-Math.sin(b.angle)*1.25;a.z=b.z+Math.cos(b.angle)*1.25}
  }
  placeOnStreet(nav,a);
  if(nextBend(nav,s,a.x,a.z)===s)return null;
  return a;
}
export function escortables(w) {
  return [
    ...w.civilians.filter(c=>c.alive&&!c.saved),...w.op?.assets||[],
    ...w.op?.nodes||[],w.op?.aid,
    w.truck.active?{...w.truck,id:'truck'}:null,w.tank.active?{...w.tank,id:'tank'}:null
  ].filter(a=>a&&!a.done&&!a.departed);
}
export function command(w,kind,a,b=a,assignment=null,units=null) {
  let targets=units||w.soldiers.filter(s=>s.selected&&s.alive);
  if(!targets.length)targets=w.soldiers;
  const fire=kind==='focus'||kind==='save'||kind==='suppress';
  targets=targets.filter(s=>able(s)&&(fire||!s.isElevated||kind==='clear'||kind==='hold'));
  if(!targets.length)return 'Selecciona soldados disponibles en la calle';
  const disablePolicy=targets.every(s=>s.firePolicy===kind);
  if(kind==='focus'||kind==='escort'){
    const list=kind==='focus'?w.zombies.filter(z=>z.alive&&!z.hidden):escortables(w);
    const target=assignment||list.filter(t=>distance(t,a)<5).sort((u,v)=>distance(u,a)-distance(v,a))[0];
    if(!target)return 'No hay un blanco válido en ese punto';
    assignment=target;
  }
  let given=0;
  targets.forEach((s,i)=>{
    if(fire){
      if(kind==='focus'){s.mark=assignment.id;s.targetId=null}
      else s.firePolicy=disablePolicy?null:kind;
      given++;return;
    }
    const offset=(i-(targets.length-1)/2)*1.6;
    let pos={x:s.x,z:s.z};
    if(kind==='line'){
      const t=(i+.5)/targets.length;
      pos=distance(a,b)<2?{x:a.x+offset,z:a.z}:{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
    }else if(kind==='fallback'||kind==='reserve')pos={x:a.x+offset,z:a.z};
    else if(kind==='escort')pos={x:assignment.x,z:assignment.z};
    const p=s.isElevated||kind==='clear'||kind==='hold'?pos:slot(w,s,pos,kind==='line');
    if(!p)return;
    cancelDelivery(w,s);
    s.order=null;
    clearDirective(w,s);
    if(kind==='clear'){s.firePolicy=null;s.mark=null;given++;return}
    if(kind==='hold'){s.stance='hold';given++;return}
    s.assignment=assignment?.id||null;
    s.directive={kind,x:p.x,z:p.z,until:w.time+(kind==='fallback'&&i%2?3:0),slot:i,next:0};
    given++;
  });
  if(!given)return 'Ruta cerrada · Abre un pasillo';
  return '';
}
export function tickOrders(w,dt) {
  for(const s of w.soldiers){
    if(!able(s))continue;
    if(s.role==='MED'&&s.branch===1){
      for(const u of w.soldiers)if(u.alive&&!u.downed&&u.hp<u.maxHp&&distance(u,s)<4.5){
        const add=Math.min(dt*2,u.maxHp-u.hp);u.hp+=add;s.healXP=Math.min(60,(s.healXP||0)+add*.15);
      }
    }
    const d=s.directive;
    if(!d||s.isElevated||w.time<d.next)continue;
    d.next=w.time+.26;
    if(s.order&&!s.order.directive&&(s.order.source==='player'||['revive','resupplySelf','reloadTurret','healMedbay','weld','power','repairTank'].includes(s.order.type)))continue;
    if(s.ammo<=0||s.hp<s.maxHp*.28){
      if(s.order?.directive)s.order=null;
      s.stance='auto';
      if(d.kind==='line'&&s.hp<s.maxHp*.28){d.x=Math.sign(s.x)*3;d.z=21}
      continue;
    }
    let dest=d,margin=1.1;
    if(d.kind==='escort'){
      const unit=w.op?.assets.find(a=>a.pickup?.id===s.assignment)?.pickup||
        escortables(w).find(t=>t.id===s.assignment);
      if(!unit){clearDirective(w,s);continue}
      const angle=d.slot*2.4;
      dest={x:unit.x+Math.cos(angle)*1.5,z:unit.z+Math.sin(angle)*1.5};
      margin=1.05;
    }else if(d.kind==='reserve'){
      let worst=null;
      for(const z of w.zombies)if(z.alive&&!z.hidden&&z.z>w.mapDef.bounds.canalZ-11&&(!worst||z.z>worst.z))worst=z;
      if(worst)dest={x:worst.x+Math.sin(d.slot*2)*2,z:Math.min(worst.z+3,w.mapDef.bounds.canalZ+3)};
      margin=2;
    }
    cancelDelivery(w,s);
    if(w.time<d.until||distance(dest,s)<margin) {
      s.order=null;
      s.stance='hold';
      s.intentGoalX=s.intentGoalZ=null;
      continue;
    }
    const p=slot(w,s,dest,false);
    if(!p){s.order=null;s.stance='auto';continue}
    s.stance='auto';
    s.order={type:'move',source:'player',directive:true,x:p.x,z:p.z};
    s.intentGoalX=p.x;s.intentGoalZ=p.z;
  }
}
export function markedTarget(w,s,bb,range2){
  if(!s.mark)return null;
  const z=bb.zombieById.get(s.mark);
  if(!z?.alive||z.hidden){s.mark=null;return null}
  return (z.x-s.x)**2+(z.z-s.z)**2<=range2&&hasLineOfSight(w,s.x,s.z,z.x,z.z)?z:null;
}
