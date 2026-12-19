import { cancelDelivery, dist2, killZombie, addBarricadeSegment, triggerExplosion, pushRadio, pushEvent, hasLineOfSight, spawnDebrisBurst } from './world.js';
import { moveVehicle, roadFor } from './operation.js';
import { command, clearDirective } from './commands.js';
import { navigatorFor, nextBend, placeOnStreet, clearPath, vehicleFootprint } from './navigation.js';

export const SUPPORT={
  humvee:['Humvee',85,'Patrulla armada. Repite la orden para cambiar su destino.','turret'],
  ambulance:['Ambulancia',70,'Clínica móvil. Estabiliza heridos y cura a los aliados cercanos.','people'],
  dozer:['Excavadora',60,'Despeja coches cercanos y levanta sacos en su destino.','weld'],
  engine:['Bomberos',55,'Apaga fuegos y empuja a la horda con agua.','supply'],
  apc:['Transporte',65,'Recoge hasta cuatro soldados seleccionados y llévalos bajo protección.','hold'],
  gunship:['Artillado',105,'Cubre la zona desde el aire durante 18 segundos de asalto.','airstrike'],
  tanker:['Cisterna',60,'Explota cuando se acerca un grupo. Mantén distancia.','alert'],
  wire:['Alambre',20,'Frena a la horda que cruza la alambrada.','barricade'],
  light:['Foco',20,'Ilumina el sector y revela acechadores. Consume energía.','eye'],
  tower:['Atalaya',65,'Puesto elevado para un tirador de tierra. Aumenta su alcance.','recruitSniper'],
  fence:['Electrificar',40,'Instala una valla que daña y frena a la horda. Consume energía.','power'],
  trap:['Incendiaria',35,'Trampa de combustión activada por proximidad.','flare'],
  movable:['Barrera móvil',25,'Protección portátil. Vuelve a usarla para recolocarla.','barricade']
};
export const CIRCUITS={turrets:'Torretas',lights:'Luces',hospital:'Hospital',walls:'Vallas'};
const vehicles=['humvee','ambulance','dozer','engine','apc','gunship','tanker'];
export function grid(w){
  const o=w.op;
  const loads={turrets:w.turrets.length,lights:1+o.forts.filter(f=>f.type==='light').length,
    hospital:w.medbays.length,walls:o.forts.filter(f=>f.type==='fence').length};
  const status={load:0,cap:5,loads};
  for(const k of Object.keys(loads)){
    const use=o.grid[k]?loads[k]:0;
    status.load+=use;
    status[k]=w.power.online&&o.grid[k]&&status.load<=status.cap;
  }
  return status;
}
export function costOf(w,type) {
  if(type==='movable'&&w.op.forts.some(f=>f.type===type))return 0;
  if(vehicles.includes(type)){
    if(type!=='gunship'&&w.op.assets.some(a=>a.type===type))return 0;
    if(w.op.mechanic)return Math.round(SUPPORT[type][1]*.75);
  }
  return SUPPORT[type][1];
}
export function supportLock(w,type){
  if(!w.op)return 'Elige una misión en Todos los mapas';
  if(type==='gunship'&&(w.phase==='prep'||w.mapId==='metro'))return 'Solo en asaltos al aire libre';
  if(type==='gunship'&&w.op.assets.some(a=>a.type===type))return 'Ya hay un helicóptero';
  if(type==='apc'&&w.op.assets.some(a=>a.type===type&&a.boarding))return 'Transporte ocupado';
  if(type==='apc'&&!w.soldiers.some(s=>s.selected&&canRide(s)))return 'Selecciona soldados de tierra';
  if(!vehicles.includes(type)&&w.op.forts.filter(f=>f.type===type).length>=(type==='tower'?2:6))return 'Límite alcanzado';
  if(w.supplies<costOf(w,type))return 'Faltan suministros';
  return '';
}
function canRide(s){return s.alive&&!s.downed&&!s.draggingId&&!s.pinnedBy&&!s.passenger&&!s.isElevated&&!s.carryingCrate&&!s.vaulting}
const near=(x,y,r)=>dist2(x.x,x.z,y.x,y.z)<r*r;
function makeAsset(w,type){
  return {type,x:w.mapDef.truckStop.x,z:w.mapDef.truckStop.z+5,angle:Math.PI,hp:220,
    pad:type==='apc'?1.25:1.04,cool:0,life:type==='gunship'?18:null,id:'v-'+w.nextId++};
}
export function dispatch(w,type,pt){
  const problem=supportLock(w,type);
  if(problem)return problem;
  const o=w.op, cost=costOf(w,type),nav=navigatorFor(w);
  const target={x:pt.x,z:pt.z};
  if(type!=='gunship')placeOnStreet(nav,target);
  if(!near(pt,target,4))return 'Marca un tramo de calle despejado';
  let asset;
  if(vehicles.includes(type)){
    const prior=o.assets.find(a=>a.type===type);
    asset=prior||makeAsset(w,type);
    if(type==='gunship'){asset.x=pt.x;asset.z=pt.z}
    else {
      const road=roadFor(w,asset,asset.pad),from={x:asset.x,z:asset.z};
      placeOnStreet(road,from);placeOnStreet(road,target);
      if(!near(target,pt,4)||nextBend(road,from,target.x,target.z)===from)return 'No hay paso para el vehículo';
      if(type==='apc'){
        const passengers=w.soldiers.filter(s=>s.selected&&canRide(s)).slice(0,4);
        const pickup={id:'board-'+asset.id,x:passengers[0].x,z:passengers[0].z};
        placeOnStreet(road,pickup);
        if(nextBend(road,from,pickup.x,pickup.z)===from)return 'No hay acceso al punto de recogida';
        const error=command(w,'escort',pickup,pickup,pickup,passengers);
        if(error)return error;
        asset.pickup=pickup;
        asset.wait=5;
        asset.boarding=true;
      }
    }
    asset.goal=target;asset.arrived=false;asset.blocked=false;asset.taskDone=false;
    if(!prior)o.assets.push(asset);
  }else{
    if(!clearPath(nav,target.x,target.z,target.x,target.z))return 'No hay espacio';
    if(o.forts.some(f=>near(f,target,2)&&!(type==='movable'&&f.type===type)))return 'Demasiado cerca de otra defensa';
    const old=type==='movable'&&o.forts.find(f=>f.type===type);
    if(old){
      const b=w.barricades.find(b=>b.id===old.bar);
      if(b)w.barricades.splice(w.barricades.indexOf(b),1);
      o.forts.splice(o.forts.indexOf(old),1);
    }
    asset={type,...target,id:'fort-'+w.nextId++,hp:200};
    if(type==='movable'){
      if(!addBarricadeSegment(w,target.x-1.1,target.z,target.x+1.1,target.z,1,false,'concrete')){
        if(old){w.barricades.push(old.backup);o.forts.push(old)}
        return 'Barrera bloqueada';
      }
      const bar=w.barricades.at(-1);
      asset.bar=bar.id;asset.backup={...bar};
    }
    o.forts.push(asset);
  }
  w.supplies-=cost;
  pushEvent(w,'deploy',target);
  pushRadio(w,SUPPORT[type][0]+(vehicles.includes(type)?' en camino':' instalada'),'cyan');
  return '';
}
function fireAt(w,a,dt,air){
  a.cool-=dt;
  a.flash=Math.max(0,(a.flash||0)-dt);
  if(a.cool>0)return;
  let hit,range=air?15**2:18**2;
  for(const z of w.zombies){
    const d=dist2(z.x,z.z,a.x,a.z);
    if(z.alive&&!z.hidden&&d<range&&(air||hasLineOfSight(w,a.x,a.z,z.x,z.z))){hit=z;range=d}
  }
  if(!hit)return;
  a.cool=air?.105:.16;a.flash=.08;
  a.aim=Math.atan2(hit.x-a.x,hit.z-a.z);
  w.tracers.push({id:w.nextId++,x1:a.x,y1:air?11:2.5,z1:a.z,x2:hit.x,y2:1,z2:hit.z,life:.17,color:0xffc553});
  hit.hp-=air?115:62;hit.hitFlash=.13;
  if(hit.hp<=0)killZombie(w,hit);
  pushEvent(w,'shot',{x:a.x,z:a.z,role:'MG'});
}
function unload(w,a){
  if(a.pickup)for(const s of w.soldiers)if(s.assignment===a.pickup.id)clearDirective(w,s);
  let slot=0;
  for(const s of w.soldiers)if(s.passenger===a.id){
    s.passenger=null;
    s.x=a.x+(slot%2?1:-1)*1.7;s.z=a.z+(slot<2?1:-1)*1.35;
    slot++;
    placeOnStreet(navigatorFor(w),s);
    s.stance='auto';
  }
  a.boarding=false;a.pickup=null;
}
function clearRoad(w,a){
  for(const v of w.vehicles)if(near(a,v,5)){
    const nav=navigatorFor(w);
    const others=nav.obstacles.filter(b=>b!==vehicleFootprint(v));
    for(const dir of [1,-1]){
      const x=v.x+dir*4.8,z=v.z;
      const navCar={...nav,obstacles:others,pad:Math.max(v.w,v.d)*.5};
      if(!clearPath(navCar,v.x,v.z,x,z))continue;
      v.x=x;v.z=z;break;
    }
  }
  addBarricadeSegment(w,a.x-2.2,a.z-2.4,a.x+2.2,a.z-2.4,1,false);
  spawnDebrisBurst(w,a.x,a.z,7,.35,[0xb09d68]);
}
function advanceAsset(w,a,dt){
  const air=a.type==='gunship';
  if(air){
    if(w.phase==='prep')return;
    a.life-=dt;
    a.x=a.goal.x+Math.sin(w.time*.74)*5;a.z=a.goal.z+Math.cos(w.time*.74)*5;
    a.angle=w.time*.74+Math.PI*.5;
    if(a.life<=0)a.departed=true;
  }else{
    if(!a.arrived&&moveVehicle(w,a,a.pickup||a.goal,a.type==='humvee'?7:4.7,dt)){
      if(a.pickup){
        a.wait-=dt;
        let waiting=false;
        for(const s of w.soldiers)if(s.assignment===a.pickup.id){
          if(canRide(s)&&near(s,a,3.8)){
            cancelDelivery(w,s);s.order=null;s.directive=null;s.assignment=null;s.passenger=a.id;
          }else if(!s.alive||s.downed||a.wait<=0)clearDirective(w,s);
          else waiting=true;
        }
        if(!waiting){
          a.pickup=null;
          if(!w.soldiers.some(s=>s.passenger===a.id)){
            a.boarding=false;pushRadio(w,'Transporte · Nadie en la recogida','amber');
          }
        }
      }else{
        a.arrived=true;
        if(a.boarding)unload(w,a);
        if(a.type==='dozer')clearRoad(w,a);
      }
    }
    if(a.blocked&&a.boarding){
      unload(w,a);pushRadio(w,'Transporte · Ruta cerrada, evacuad','amber');
    }
    for(const s of w.soldiers)if(s.passenger===a.id){s.x=a.x;s.z=a.z;s.state='A bordo'}
    let touching=0;
    for(const z of w.zombies)if(z.alive&&!z.under&&near(z,a,3.2))touching++;
    a.hp-=Math.min(7,touching)*dt*4;
    if(a.type==='tanker'&&(a.hp<=0||touching>=3)){
      triggerExplosion(w,a.x,a.z,10,520,true);a.departed=true;
    }
    if(a.hp<=0){a.departed=true;unload(w,a);spawnDebrisBurst(w,a.x,a.z,18,1)}
  }
  if(a.departed)return;
  if(air||a.type==='humvee')fireAt(w,a,dt,air);
  if(a.type==='ambulance'){
    for(const s of w.soldiers)if(s.alive&&!s.pinnedBy&&!s.draggedBy&&near(a,s,6)){
      if(s.downed){s.bleedTimer=Math.max(6,s.bleedTimer);continue}
      s.hp=Math.min(s.maxHp,s.hp+6*dt);
    }
  }
  if(a.type==='engine'){
    for(const f of w.fires)if(near(a,f,8))f.life=Math.min(f.life,.15);
    for(const v of w.vehicles)if(near(a,v,8)&&v.burning){v.burning=false;v.damageState='damaged'}
    for(const z of w.zombies)if(z.alive&&!z.under&&near(a,z,6)&&!z.boss&&hasLineOfSight(w,a.x,a.z,z.x,z.z)){
      const angle=Math.atan2(z.z-a.z,z.x-a.x);
      a.aim=Math.PI/2-angle;a.spray=w.time+.15;
      z.x+=Math.cos(angle)*dt*3.5;z.z+=Math.sin(angle)*dt*3.5;
      z.slowTimer=.45;z.slowMult=.5;
    }
  }
}
export function tickSupport(w,dt) {
  const o=w.op;
  if(!o)return;
  o.power=grid(w);
  for(const a of o.assets)advanceAsset(w,a,dt);
  if(o.assets.some(a=>a.departed))o.assets=o.assets.filter(a=>!a.departed);
  for(const f of o.forts){
    if(f.type==='movable'){
      const bar=w.barricades.find(b=>b.id===f.bar);
      if(!bar)f.hp=0;
      else f.backup={...bar};
      continue;
    }
    if(f.type==='tower')continue;
    if((f.type==='light'&&!o.power.lights)||(f.type==='fence'&&!o.power.walls))continue;
    for(const z of w.zombies){
      if(!z.alive||z.under)continue;
      if(f.type==='light'){
        if(near(z,f,13))z.revealed=w.time+1;
        continue;
      }
      if(!near(z,f,f.type==='trap'?2:3))continue;
      if(f.type==='trap'){
        triggerExplosion(w,f.x,f.z,6,180,true);f.hp=0;break;
      }
      f.hp-=dt*2;
      z.slowTimer=.8;z.slowMult=.35;
      if(f.type==='fence'){z.hp-=dt*50;if(z.hp<=0)killZombie(w,z)}
    }
  }
  if(o.forts.some(f=>f.hp<=0))o.forts=o.forts.filter(f=>f.hp>0);
  for(const s of w.soldiers){
    if(s.isElevated||!s.alive)continue;
    const elevated=!s.downed&&!s.passenger&&!s.vaulting&&o.forts.some(f=>f.type==='tower'&&near(f,s,2.4));
    if(elevated)s.y=2.45;
    else if(s.onTower)s.y=0;
    s.onTower=elevated;
  }
}
