import * as THREE from '../../vendor/three.module.js';
import { fieldModel } from './fieldModels.js';
import { isAvailable } from '../sim/operation.js';
import { COLORS, teamOf } from '../sim/commands.js';
import { seeded } from './meshKit.js';
import { SIM_DT } from '../config.js';

const amber=0xffd835,lime=0x70ffae,red=0xff5634,pink=0xff90dd;
const goals=['shelter','apc','triage','switch','valve','dock','door','switch','beacon','apc'];
const clamp=t=>Math.max(0,Math.min(1,t));
function ring(color){
  // Las auras de gas son amplias y pueden solaparse por decenas: trazo fino y tenue.
  const aura=color===0xb1e257||color===0xc0ec56;
  const m=new THREE.Mesh(new THREE.RingGeometry(color===0x65eeff||aura ? .968 : .91,1,56),
    new THREE.MeshBasicMaterial({color,transparent:true,opacity:aura?.42:.85,depthWrite:false,side:THREE.DoubleSide}));
  m.rotation.x=-Math.PI*.5;
  return m;
}
function makeRain(){
  const r=seeded(572),path=[];
  for(let i=0;i<1950;i++){
    const x=r()*92-46,z=r()*96-46,y=r()*23;
    path.push(x,y,z,x+.17,y-1.42,z+.07,x,y+23,z,x+.17,y+21.58,z+.07);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(path,3));
  return new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0xb8dbef,transparent:true,opacity:.38,depthWrite:false}));
}
function fountainDrops(){
  const mesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
    new THREE.MeshBasicMaterial({color:0xe9ffff}),18*7);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled=false;
  return mesh;
}
const dropMatrix=new THREE.Matrix4();
function spray(mesh,time){
  for(let j=0;j<18;j++){
    const a=j*Math.PI/9,h=j%3===0?2.16:1.04,x=Math.cos(a),z=Math.sin(a);
    const cycle=h<2?1.5:1;
    for(let i=0;i<7;i++){
      const u=(time*cycle+j*.38+i/7)%1;
      const r=3.87-u*1.15;
      const y=.548+4*u*(1-u)*h;
      const size=i%2?.039:.028;
      dropMatrix.makeScale(size,size*(1+Math.abs(.5-u)*3),size);
      dropMatrix.setPosition(x*r,y,-6+z*r);
      mesh.setMatrixAt(j*7+i,dropMatrix);
    }
  }
  mesh.instanceMatrix.needsUpdate=true;
}
function fog(){
  const g=new THREE.Group(),geo=new THREE.IcosahedronGeometry(1,1);
  const mat=new THREE.MeshBasicMaterial({color:0x9def55,transparent:true,opacity:.24,depthWrite:false});
  for(let j=0;j<7;j++){
    const m=new THREE.Mesh(geo,mat);
    m.position.set(Math.sin(j)*.48,.24+(j%3)*.07,Math.cos(j)*.48);
    m.scale.set(.55,.28,.52);g.add(m);
  }
  return g;
}
// Reutiliza geometría e instancias al entrar y salir de plano las distintas ayudas.
// El progreso y los impactos se leen siempre del reloj de simulación.
export class Field {
  constructor(view){
    this.view=view;
    this.root=new THREE.Group();
    view.scene.add(this.root);
    this.pools=new Map();
    this.families=[];
  }
  get(key,factory){
    let pool=this.pools.get(key);
    if(!pool){pool={used:0,list:[]};this.pools.set(key,pool)}
    const i=pool.used++;
    if(i===pool.list.length){
      const model=i?pool.list[0].clone():factory();
      this.root.add(model);
      pool.list.push(model);
    }
    const model=pool.list[i];
    model.visible=true;
    return model;
  }
  put(type,x,z,angle=0,y=0){
    const g=this.get(type,()=>fieldModel(type));
    g.position.set(x,y,z);
    g.rotation.set(0,angle,0);g.scale.setScalar(1);
    return g;
  }
  circle(x,z,r,color,y=.119){
    const m=this.get('ring'+color,()=>ring(color));
    m.position.set(x,y,z);
    m.scale.setScalar(r);
    return m;
  }
  civilian(i,x,z,angle,pace,phase){
    if(!this.families[i]){
      const avatar=this.view.models.createCivilianVisual();
      if(!avatar)return;
      const g=new THREE.Group();
      g.add(avatar.root);
      g.scale.setScalar(.91+.027*(i%5));
      this.view.scene.add(g);
      this.families[i]={g,avatar};
    }
    const {g,avatar}=this.families[i];
    g.visible=true;
    g.position.set(x,0,z);g.rotation.y=angle;
    avatar.updateAnim(pace>.08,pace,0,i*1.38+phase);
  }
  update(w){
    const o=w.op;
    if(!o)return;
    for(const pool of this.pools.values())pool.used=0;
    for(const a of this.families)if(a)a.g.visible=false;
    const motion=this.view.motion,lag=(1-motion.alpha)*SIM_DT;
    const t=Math.max(0,w.time-lag), pulse=Math.sin(t*5)*.045+1;
    const active=this.view.cameraMode!=='fpv'&&!o.outro&&!o.intro;
    if(w.mapId==='cibeles')spray(this.get('spray',fountainDrops),o.intro?Math.max(0,o.intro.time-lag):t);
    if(o.weather==='rain')this.get('rain',makeRain).position.y=-(t*19)%23;
    for(const n of o.nodes){
      const p=motion.sample(n);
      if(!o.outro||!['escort','exit'].includes(n.kind)&&o.index!==8)this.put(goals[o.index],p.x,p.z,p.angle);
      if(n.done&&!o.outro)this.put('lamp',p.x,p.z);
      if(active&&!n.done){
        const enabled=isAvailable(w,n);
        this.circle(p.x,p.z,Math.min(n.r,4)*pulse,enabled?amber:0x919fb2);
        if(n.progress>0)this.circle(p.x,p.z,Math.min(n.r,4)*n.progress,lime);
      }
    }
    if(o.aid&&!o.outro){
      const n=o.aid,p=motion.sample(n);
      this.put(n.model||'crate',p.x,p.z,p.angle);
      if(active)this.circle(p.x,p.z,n.r*pulse,pink);
    }
    if(active) {
      for(const f of o.fronts)if(f.at<=o.elapsed+6||w.phase==='prep')this.circle(f.x,f.z,2.4*pulse,f.at>o.elapsed?amber:red);
      for(const s of w.soldiers)if(s.alive&&s.selected&&s.directive&&!s.passenger){
        this.circle(s.intentGoalX??s.directive.x,s.intentGoalZ??s.directive.z,.7,COLORS[teamOf(s)]);
      }
    }
    if(!o.outro)for(const f of o.forts){
      if(f.type==='movable')continue;
      this.put(f.type,f.x,f.z);
      if(f.type==='light'&&o.power?.lights){
        this.put('beam',f.x,f.z);
        if(active)this.circle(f.x,f.z,13,0x88e5fc).scale.setScalar(13);
      }
      if(f.type==='fence'&&o.power?.walls)this.put('charge',f.x,f.z,0,Math.sin(t*29)*.09);
    }
    if(!o.outro)for(const a of o.assets) {
      const p=motion.sample(a);
      const air=a.type==='gunship',y=air?11+Math.sin(t*5)*.22:0;
      this.put(a.type,p.x,p.z,p.angle,y);
      if(air)this.put('rotor',p.x,p.z,t*25,y+2.25);
      if(a.type==='humvee')this.put('turret',p.x,p.z,a.aim??p.angle,2.82);
      if(a.spray>t)this.put('water',p.x,p.z,a.aim,2.9);
      if(active&&a.pickup)this.circle(a.pickup.x,a.pickup.z,3.4*pulse,lime);
      if(active&&a.goal&&!a.arrived&&!air)this.circle(a.goal.x,a.goal.z,1.05,0xb5eaff);
    }
    if(!o.outro)for(const h of o.hazards){
      if(h.type==='gas'){
        const g=this.get('fog',fog);
        g.position.set(h.x,.14,h.z);g.rotation.y=t*.27;g.scale.setScalar(h.r*pulse);
        this.circle(h.x,h.z,h.r,0xc0ec56);
      }else if(h.type==='rubble')this.put('rubble',h.x,h.z);
      else if(h.type==='wreck')this.put('gunship',h.x+2,h.z+2,.65,1.4).rotation.z=1.5;
      else {
        this.circle(h.x,h.z,h.r,red);
        this.circle(h.x,h.z,h.r*clamp(h.left/h.duration),amber);
        if(h.type==='car'){
          const u=clamp(1-(h.left+lag)/h.duration);
          const x=h.fromX+(h.x-h.fromX)*u,z=h.fromZ+(h.z-h.fromZ)*u;
          const car=this.put('car',x,z,u*4,4*(1-u)+12*Math.sin(Math.PI*u));
          car.rotation.x=u*Math.PI*2;
        }
      }
    }
    if(!o.outro)for(const z of w.zombies)if(z.alive){
      if(z.boss){
        this.circle(z.x,z.z,2.5*pulse,z.shield?0x71dffa:red);
        if(z.shield)this.circle(z.x,z.z,2.2,0x71dffa,1.8);
      }
      if(z.type==='plague'&&!z.hidden)this.circle(z.x,z.z,4.7,0xb1e257);
    }
    this.finale(w,t,lag);
    if(o.intro)this.arrival(o,lag);
    for(const p of this.pools.values())for(let j=p.used;j<p.list.length;j++)p.list[j].visible=false;
  }
  // De la grulla al barrio y de ahí al encuadre táctico del jugador.
  arrival(o,lag){
    const cam=this.view.camera,t=clamp((o.intro.time-lag)/o.intro.duration);
    const ease=x=>x*x*(3-2*x);
    const rise=ease(clamp(t/.55)),pan=ease(clamp((t-.54)/.46));
    const tactical=cam.position.clone();
    const target=cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(this.view.camDist).add(tactical);
    const look=new THREE.Vector3();
    if(o.index===0){
      cam.position.set(-8-16*rise,2.4+24.8*rise,5+55*rise);
      look.set(7.7*rise,2.45+11.1*rise,-6-4*rise);
    }else{
      cam.position.set(17+rise,20+11*rise,-7-24*rise);
      look.set(-27+7*rise,11-2*rise,17);
    }
    cam.position.lerp(tactical,pan);
    cam.lookAt(look.lerp(target,pan));
    cam.updateMatrixWorld();
  }
  finale(w,t,lag){
    const o=w.op,idx=o.index,u=o.outro?clamp((o.outro.time-lag)/o.outro.duration):0;
    const move=u*u*(3-2*u);
    const focus=(x,y,z,dx,dy,dz)=>{
      if(!o.outro)return;
      const cam=this.view.camera;
      cam.position.set(x+dx-move*2,y+dy-move,z+dz);
      cam.lookAt(x,y,z);
      cam.updateMatrixWorld();
    };
    if(idx===0){
      const close=clamp((u-.38)/.58);
      for(const s of [-1,1])this.put('gate',s*(15.75-10.5*close),31);
      if(o.outro)for(let i=0;i<4;i++){
        this.civilian(i,(i-1.5)*1.44,25+(i%2)*2+u*20,-Math.PI/2,3.6,u*56);
      }
      focus(0,1.2,29+3*move,7,4.2+5*move,18+3*move);
    }
    if(idx===1&&o.outro){
      const n=o.nodes[0];
      const z=n.z+13.5*move;
      this.put('apc',0,z);
      for(const s of [-1,1]){
        this.put('humvee',s*3,z-s*5.5);
        this.put('turret',s*3,z-s*5.5,s*.66,2.82);
      }
      focus(0,1,z,-12,6,16);
    }
    if(idx===2&&o.outro){
      for(let j=0;j<3;j++){
        const x=Math.cos(j*Math.PI)*2.1,z=16+31*move-j*6.4;
        this.put('ambulance',x,z);
        this.put('siren',x+.51*Math.sign(Math.cos(t*19+j)),z+1.32,0,3.18);
      }
      focus(0,1.4,10+30*move,12,6,15);
    }
    if(idx===3){
      this.put('train',8,-18-37*u*u);
      focus(8,2,-6-14*move,-6,5,15);
    }
    if(idx===4){
      for(let i=0;i<3;i++){
        const x=-31+i*4;
        const fire=this.put('flame',x,-25,t*1.35,26.42);
        fire.scale.set(.96,.97+.2*Math.sin(t*11+i),.96).multiplyScalar(1-move);
        if(o.outro&&move>.12){
          const steam=this.get('steam',()=>{
            const vapor=fog();
            vapor.children[0].material.color.setHex(0xd9e7f2);
            return vapor;
          });
          const rise=(move-.12)/.88;
          steam.position.set(x+rise*1.26,27+rise*4+i*.3,-25);
          steam.rotation.y=t*.27;
          steam.scale.setScalar(.71+1.6*rise);
          steam.children[0].material.opacity=.21*Math.sin(rise*Math.PI);
        }
      }
      focus(-27,25,-25,12,5,24);
    }
    if(idx===5){
      const x=-21-30*u*u,z=32+8.8*u*u,a=-Math.PI*.5+.32*move;
      const boat=this.put('boat',x,z,a,-.31+.094*Math.sin(t*2));
      boat.rotation.order='YXZ';
      boat.rotation.z=.026*Math.sin(t*2.9);
      if(u>.02){
        const wake=this.put('wake',x,z,a,.193);
        wake.scale.set(1,1,move*(1+.07*Math.sin(t*7)));
      }
      focus(x,2.66,z,10+5*move,7+6*move,20+6*move);
    }
    if(idx===6){
      this.put('entry',-26,9.43,Math.PI);
      for(const s of [-1,1])this.put('leaf',-26+s*(.73+1.6*clamp(u*4)),9.14,Math.PI);
      if(o.outro){
        for(let i=0;i<8;i++){
          const z=5.8-1.3*Math.floor(i/2)-.35*(i%2)+8.7*u;
          if(z<9.5)this.civilian(i,-26+(i%2?-.49:.49),z,-Math.PI/2,1.6,u*35);
        }
        focus(-26,1.88,6.6,7,3,-7);
      }
    }
    if(idx===7&&o.outro){
      for(let i=0;i<3;i++){
        const r=(u*23+i*4.5)%13.5;
        this.circle(28,17,r,0x65eeff,17+r*.55);
      }
      focus(28,17,17,-16,11,15);
    }
    if(idx===8&&o.outro){
      const z=21-68*u*u, y=2.05+Math.max(0,u-.42)**2*54;
      const plane=this.put('plane',0,z,Math.PI,y);
      plane.scale.setScalar(.82);
      plane.rotation.order='YXZ';plane.rotation.x=-Math.min(.3,y*.017);
      plane.rotation.z=-.131*clamp((u-.72)/.28);
      if(u<.77){
        const gear=this.put('undercarriage',0,z,Math.PI,y);
        gear.rotation.copy(plane.rotation);
        gear.scale.set(.82,.82*clamp((.77-u)/.14),.82);
      }
      focus(0,y+1,z,14,7+6*move,18+11*move);
    }
    if(idx===9&&o.outro){
      const z=25+15*u;
      for(const s of [-1,1])this.put('beacon',s*6,33);
      for(let j=0;j<4;j++){
        const pulse=clamp((u-.18*j-.12)*4.2);
        if(pulse){
          const flare=this.put('flare',-9+j*6,20-3*pulse,0,2+(4.5+4*move)*pulse);
          flare.scale.setScalar(.51+.52*pulse);
          flare.rotation.z=(1.5-j)*pulse*.18;
        }
      }
      focus(0,1+move*3.5,z,5+7*move,3+move*4,12+move*18);
    }
  }
  // El cierre transcurre tras despejar el sector. Retiramos del plano los
  // avisos y el combate congelado sin tocar la simulación ni el reintento.
  presentOutro(w,render){
    const v=this.view,cut=[],i=w.op.index;
    const hide=obj=>{if(obj?.visible){obj.visible=false;cut.push(obj)}};
    hide(v.fx);hide(v.tacPlane);hide(v.truckMesh);hide(v.tankMesh.grp);
    for(const groups of [v.civMeshes,v.flareMeshes,v.droneMeshes]){
      for(const m of groups.values())hide(m.grp);
    }
    const lane=i===8?10:(i===3||i===6)?0:6;
    if(lane){
      for(const groups of [v.barricadeMeshes,v.turretMeshes,v.medbayMeshes,v.mineMeshes,v.crateMeshes]){
        for(const m of groups.values()){
          const obj=m.grp||m;
          if(Math.abs(obj.position.x)<lane)hide(obj);
        }
      }
    }
    for(const m of v.soldierMeshes.values()){
      hide(m.laserDot);hide(m.sniperLaser);hide(m.selRing);hide(m.flashSprite);
      if(i!==9&&Math.abs(m.grp.position.x)<lane)hide(m.grp);
    }
    try{
      if(i===9)this.march(w);
      render();
    }finally{
      for(const obj of cut)obj.visible=true;
    }
  }
  // La marcha final reutiliza únicamente los supervivientes de este combate.
  // Se edita la pose 3D tras la sincronización, sin cambiar el informe ni la simulación.
  march(w){
    const o=w.op;
    if(!o?.outro||o.index!==9)return;
    const u=clamp((o.outro.time-(1-this.view.motion.alpha)*SIM_DT)/o.outro.duration);
    let n=0;
    for(const s of w.soldiers){
      const m=this.view.soldierMeshes.get(s.id);
      if(!m)continue;
      if(m.laserDot)m.laserDot.visible=false;
      m.grp.visible=!!(s.alive&&!s.downed&&!s.pinnedBy);
      if(!m.grp.visible)continue;
      const lane=n%4,step=25+17*u;
      m.grp.position.set((lane-1.5)*1.62,0,step-Math.floor(n/4)*1.74+.45*Math.sin(n));
      m.grp.rotation.y=-Math.PI*.5+.055*Math.sin(u*6+n);
      m.selRing.visible=m.crate.visible=m.flash.visible=m.flashSprite.visible=false;
      if(m.sniperLaser)m.sniperLaser.visible=false;
      m.visual?.updateAnim(true,3.1,false,0,u*52+1.23*n);
      n++;
    }
  }
  dispose(){
    for(const a of this.families)if(a){a.g.removeFromParent();a.avatar.dispose()}
    this.families.length=0;
    this.root.removeFromParent();
    const seen=new Set();
    this.root.traverse(m=>{
      if(m.isInstancedMesh)m.dispose();
      for(const part of [m.geometry,m.material])if(part&&!seen.has(part)){seen.add(part);part.dispose()}
    });
    this.pools.clear();
  }
}
