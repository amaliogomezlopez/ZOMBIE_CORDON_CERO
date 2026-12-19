import * as THREE from '../../vendor/three.module.js';
import { KEY_LOCATIONS } from '../config.js';
import { MeshKit } from './meshKit.js';
import { createCanvasTexture } from './textures.js';

const ink=0x172332, steel=0x496074, bright=0x9caea9, gold=0xf2a234;
const quarter=Math.PI/2;

function markings() {
  return createCanvasTexture(512,512,g=>{
    g.fillStyle='#fff';g.fillRect(0,0,512,512);
    g.fillStyle='#e5ded0';g.beginPath();g.arc(128,128,121,0,2*Math.PI);g.fill();
    g.fillStyle='#d82b31';g.fillRect(98,39,60,178);g.fillRect(39,98,178,60);
    g.fillStyle='#1f2629';g.fillRect(256,0,256,256);
    g.fillStyle='#ffbb31';g.beginPath();g.moveTo(384,11);g.lineTo(498,216);g.lineTo(270,216);g.fill();
    g.fillStyle='#151a23';g.beginPath();g.moveTo(382,77);g.lineTo(416,77);g.lineTo(384,133);
    g.lineTo(419,133);g.lineTo(368,206);g.lineTo(382,151);g.lineTo(352,151);g.fill();
    g.fillStyle='#fff0c1';g.font='900 27px Arial';g.textAlign='center';g.fillText('ALTA TENSIÓN',384,246);
    g.fillStyle='#203337';g.fillRect(0,256,512,116);
    g.fillStyle='#ffe2a6';g.font='900 71px Arial';g.fillText('PUESTO  04',256,338,463);
    g.lineWidth=4;g.strokeStyle='#c19763';g.strokeRect(7,263,498,102);
  },{anisotropy:4});
}

function sign(k,tile,x,y,z,w,h,rotation) {
  const plane=new THREE.PlaneGeometry(w,h);
  const uv=plane.attributes.uv;
  const [u,v,s,t]=[[.01,.51,.48,.48],[.51,.51,.48,.48],[.005,.279,.99,.216]][tile];
  for(let i=0;i<4;i++) uv.setXY(i,u+s*uv.getX(i),v+t*uv.getY(i));
  k.add(plane,0xffffff,x,y,z,1,1,1,rotation);
  plane.dispose();
}

// Extend the canvas roof, mast and entrance built by district.js.
function command(k,decals,base) {
  const x=base.x+1.1,z=base.z+1.2;
  for(const s of [-1,1]) {
    const side=z+s*2.365;
    k.box(ink,x,2.972,side,2.41,.532,.101);
    sign(decals,2,x,2.972,side+s*.061,2.32,.48,[0,s>0?0:Math.PI,0]);
    k.box(0x424e40,x,.063,side+s*.152,1.9,.126,.583);
    k.box(0x37423b,x,1.161,z+s*2.312,1.495,2.21,.021);
    k.box(ink,x,1.16,z+s*2.338,.042,2.18,.023);
    for(let i=0;i<5;i++) k.box(0x82826a,x,.42+i*.394,z+s*2.358,.153,.045,.032);
    for(const d of [-1,1]) {
      k.box(ink,x+d*.696,2.47,side,.109,.299,.259);
      k.box(0xb69b58,x+d*.696,2.46,side+s*.141,.126,.087,.033);
      k.box(0x76805b,x+d*2.083,1.991,side,1.261,.115,.39,[-s*.16,0,0]);
      k.box(0x656c52,x+d*2.09,1.452,side+s*.032,.955,.042,.049);
      k.rod(0x928063,[x+d*2.806,2.81,z+s*2.239],[x+d*3.108,.04,z+s*2.567],.022,4);
    }
    k.box(0x383e35,x+s*2.998,2.736,z,.151,.117,4.987);
    const roof=new THREE.Quaternion().setFromEuler(new THREE.Euler(-quarter,0,-s*.301,'ZYX'));
    sign(decals,0,x+s*1.515,3.289,z,1.699,1.699,roof);
  }
  const mx=x+2.1,mz=z+1.6;
  for(const y of [3.69,5.1,7.77,9.21]) k.cylinder(steel,mx,y,mz,.135,.188,null,8);
  k.box(steel,mx,7.74,mz,2.06,.075,.075);
  for(let i=-2;i<=2;i++) k.box(bright,mx+i*.469,7.805,mz,.035,.038,1.185+i*.191);
  k.rod(ink,[mx-.82,7.738,mz],[mx,7.181,mz],.031,5);
  k.rod(ink,[mx+.82,7.738,mz],[mx,7.181,mz],.031,5);
  k.rod(ink,[mx+.136,7.743,mz],[mx+.214,4.971,mz+.15],.029,4);
  k.rod(ink,[mx+.214,4.971,mz+.15],[mx,3.36,mz+.246],.029,4);
  k.box(0x586752,mx,5.118,mz+.107,.452,.675,.296);
  for(let j=0;j<4;j++) k.box(ink,mx,5.073+j*.076,mz+.27,.322,.036,.031);
  // Stacked radio cases along the sheltered wall, clear of the aid pickup.
  for(const [a,b] of [[-.48,0],[.48,0],[.4,.455]]) {
    const px=x-3.157,pz=z+.814+a;
    k.box(0x596347,px,b+.207,pz,.607,.403,.861);
    k.box(ink,px,b+.41,pz,.644,.089,.903);
    for(const d of [-1,1]) {
      k.box(0x93905d,px,b+.229,pz+d*.29,.658,.459,.057);
      k.box(bright,px-.334,b+.371,pz+d*.29,.031,.101,.084);
    }
  }
}

function substation(k,decals,gen) {
  const {x,z}=gen;
  for(const s of [-1,1]) {
    const face=z+s*1.707;
    k.box(ink,x,1.047,face,.989,1.025,.138);
    sign(decals,1,x,1.047,face+s*.083,.944,.958,[0,s>0?0:Math.PI,0]);
    // Drooping insulated conduits along the rim, clear of the powered coils.
    for(let i=0;i<8;i++) {
      const end=j=>[x-1.81+j*.4525,2.52-.467*Math.sin(j*Math.PI/8),z+s*1.019];
      k.rod(ink,end(i),end(i+1),.035,5);
    }
    for(const d of [-1,1]) {
      for(let i=0;i<4;i++) k.box(ink,x+d*1.811,.469+i*.369,z+s*1.601,.25,.13,.027,[0,0,d*.362]);
      k.rod(steel,[x+d*1.81,2.485,z+s*.921],[x+d*1.581,2.214,z+s*.921],.092);
      k.rod(0x975637,[x+d*1.581,2.214,z+s*.921],[x+d*.656,2.214,z+s*.921],.082);
      k.rod(steel,[x+d*.656,2.214,z+s*.921],[x+d*.656,1.904,z+s*.921],.111);
      for(const a of [.892,1.399]) k.cylinder(bright,x+d*a,2.214,z+s*.921,.106,.066,[0,0,quarter],8);
    }
    const fx=x+s*2.104;
    k.cylinder(steel,fx,1.073,z,.566,.101,[0,0,quarter],16);
    k.cylinder(ink,fx+s*.052,1.073,z,.494,.019,[0,0,quarter],16);
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      k.box(0x728696,fx+s*.075,1.073+.269*Math.cos(a),z+.269*Math.sin(a),.048,.378,.144,[a+.42,0,0]);
    }
    k.cylinder(gold,fx+s*.115,1.073,z,.123,.109,[0,0,quarter],10);
    for(let i=-2;i<=2;i++) k.box(steel,fx+s*.129,1.073+i*.156,z,.034,.033,1.032);
    for(const d of [-1,1]) k.box(steel,fx+s*.134,1.073,z+d*.365,.043,.982,.052);
  }
}

export function buildOutpost(view) {
  const k=new MeshKit(),decals=new MeshKit();
  const fob=view?.world?.mapDef?.fobDepot||KEY_LOCATIONS.fobDepot;
  const gen=view?.world?.mapDef?.generator||KEY_LOCATIONS.generator;
  command(k,decals,fob);
  substation(k,decals,gen);
  for(let i=0;i<k.uv.length;i+=2) {k.uv[i]=.5;k.uv[i+1]=.102;}
  const signs=decals.geometry();
  k.add(signs,0xffffff); signs.dispose();
  const mesh=k.mesh(new THREE.MeshLambertMaterial({vertexColors:true,map:markings()}),false);
  mesh.name='Puesto de mando y subestación';
  view.scene.add(mesh);
}
