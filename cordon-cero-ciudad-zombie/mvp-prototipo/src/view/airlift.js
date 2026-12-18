import * as THREE from '../../vendor/three.module.js';
import { MeshKit } from './meshKit.js';
import { createCanvasTexture } from './textures.js';
import { ink, rim, steel, dark, paint, yellow, H, alongX, alongZ,
  plate, unlit, assembly, stencil, badge } from './arsenalStyle.js';

const glass=0x33536a, reflection=0x83bac4, pale=0xffefb5;
const Y = new THREE.Vector3(0,1,0), axis = new THREE.Vector3();

// Each windscreen pane is a flat polygon, so the drawn highlights and gaskets
// follow its edges exactly. Normals point outwards on both mirrored halves.
function panel(kit,color,points,sign) {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
  const indices=[];
  for(let i=2;i<points.length;i++) {
    if(sign>0) indices.push(0,i,i-1);
    else indices.push(0,i-1,i);
  }
  g.setIndex(indices);
  g.computeVertexNormals();
  kit.add(g,color);
  g.dispose();
}

function cockpit(k,s) {
  const a=[0,.03,-4.039], b=[.928*s,.009,-3.674], c=[1.383*s,-.011,-2.934], d=[1.49*s,-.032,-1.37];
  const e=[0,1.14,-2.55], f=[.936*s,1.034,-2.411], g=[1.162*s,.894,-2.345], h=[1.284*s,.855,-1.374];
  const j=[0,1.225,-1.374];
  const lower=[[0,-.572,-3.974],[.737*s,-.443,-3.695],[1.165*s,-.423,-2.943],[1.315*s,-.392,-1.373]];
  const sill=[a,b,c,d],top=[e,f,g,h];
  for(let i=0;i<3;i++) {
    panel(k,i===1?0x233d52:glass,[sill[i],sill[i+1],top[i+1],top[i]],s);
    panel(k,paint,[lower[i],lower[i+1],sill[i+1],sill[i]],s);
    k.rod(ink,sill[i],sill[i+1],.049,7);
    k.rod(ink,top[i],top[i+1],.061,7);
    k.rod(yellow,lower[i],lower[i+1],.047,7);
  }
  panel(k,paint,[e,f,j],s);
  panel(k,paint,[f,g,h,j],s);
  panel(k,dark,[d,[1.34*s,-.031,-1.1],[1.167*s,.855,-1.1],h],s);
  k.rod(ink,b,f,.051); k.rod(ink,c,g,.055); k.rod(ink,d,h,.069);
  if(s>0) k.rod(ink,a,e,.055);
  // Reflected strips in the front and lateral windscreen panes.
  k.rod(reflection,[.443*s,.203,-3.719],[.51*s,.753,-3.006],.034,5,.3);
  k.rod(reflection,[.581*s,.204,-3.662],[.617*s,.535,-3.246],.013,5,.25);
  k.rod(reflection,[1.359*s,.265,-2.492],[1.305*s,.74,-1.993],.041,4,.09);
  k.rod(ink,[.124*s,.109,-3.968],[.535*s,.283,-3.582],.026,5,.6);
  k.rod(ink,[.283*s,.216,-3.792],[.739*s,.363,-3.415],.022,5,.7);
}

function body(hull) {
  const k = new MeshKit();
  // Local flight direction -Z. Positive Y in loft space runs from the nose towards the tail.
  k.loft(paint,[
    [-4.02,.37,.31,0,.43],[-3.75,.91,.507,0,.444],[-3.1,1.21,.773,0,.396],
    [-2.04,1.39,1.002,0,.173],[-1.28,1.455,1.17],[1.53,1.455,1.17],
    [2.4,1.22,1.02,0,-.16],[3.32,.62,.56,0,-.46]
  ],12,alongZ);
  k.loft(ink,[
    [-3.88,.59,.22,0,.623],[-2.8,1.031,.312,0,.922],
    [1.32,1.205,.34,0,.949],[2.67,.66,.246,0,.577],
  ],10,alongZ);

  // Exposed cockpit glass, windshield ribs, cheek panels and a rescue search head.
  k.box(dark,0,-.928,-3.447,.53,.364,.514);
  k.oval(ink,0,-1.16,-3.448,.241,.205,.226);
  k.cylinder(pale,0,-1.323,-3.488,.158,.061,[-.34,0,0]);

  for(const s of [-1,1]) {
    const x=s*1.41;
    cockpit(k,s);
    k.rod(steel,[s*1.384,-.567,-1.56],[s*1.322,-.565,-2.321],.049);
    k.rod(ink,[s*.944,-.549,-3.619],[s*1.149,-.564,-3.305],.08);

    // Recessed cabin opening, door runners and step.
    plate(k,dark,x,-.116,.215,.156,1.812,2.973,.074);
    k.box(ink,s*1.492,-.098,.088,.035,1.624,2.375);
    k.box(glass,s*1.518,.14,.088,.026,1.11,2.226);
    for(let i=0;i<3;i++) {
      const z=-.607+i*.728;
      k.box(ink,s*1.533,.205,z,.046,1.007,.641);
      k.box(0x356577,s*1.561,.261,z,.03,.802,.539);
      k.box(reflection,s*1.582,.253,z-.055,.015,.74,.087,[-.29,0,0]);
      k.box(ink,s*1.569,.494,z,.033,.036,.566);
    }
    k.box(paint,s*1.569,-.526,.108,.107,.723,2.496);
    k.box(yellow,s*1.628,-.516,.109,.017,.186,2.484);
    k.box(ink,s*1.637,-.538,-.225,.015,.676,.043);
    k.box(dark,s*1.642,-.415,-.036,.025,.049,.189);
    k.box(ink,s*1.649,-.681,.523,.028,.234,.944);
    k.rod(rim,[s*1.49,.812,-1.358],[s*1.49,.812,1.705],.036);
    k.rod(ink,[s*1.462,-1.021,-1.256],[s*1.462,-1.021,1.702],.065);
    k.rod(steel,[s*1.77,-1.231,-1.11],[s*1.77,-1.231,1.28],.059);
    for(const z of [-1.063,1.203]) k.rod(ink,[s*1.24,-.928,z],[s*1.79,-1.239,z],.05);
    for(let j=0;j<5;j++) k.box(ink,s*1.293,.026,1.954+.077*j,.072,.44,.048,[.189,0,0]);

    // Twin turbine nacelles, exhaust, cabin winch and skid runners.
    k.cylinder(dark,s*.696,1.098,.322,.502,2.961,alongZ,12,.84);
    k.cylinder(paint,s*.696,1.128,.175,.479,2.624,alongZ,12,.82);
    k.cylinder(rim,s*.696,1.094,-1.19,.47,.108,alongZ,12);
    k.cylinder(ink,s*.696,1.094,-1.261,.406,.06,alongZ,12);
    for(let j=-2;j<=2;j++) k.box(steel,s*.696,1.094+j*.109,-1.309,.63,.039,.037);
    k.cylinder(steel,s*.703,1.083,1.98,.342,.668,alongZ,12,.72);
    k.cylinder(ink,s*.703,1.082,2.322,.221,.038,alongZ,12);
    k.cylinder(yellow,s*.699,1.103,.955,.452,.139,alongZ,12);
    for(const z of [-1.617,1.329]) {
      k.rod(dark,[s*.674,-.872,z],[s*1.441,-1.779,z],.089);
      k.rod(steel,[s*1.028,-.954,z-.197],[s*1.44,-1.778,z],.075,6,.7);
      k.rod(yellow,[s*1.373,-1.656,z],[s*1.44,-1.78,z],.092);
    }
    k.cylinder(ink,s*1.443,-1.784,.101,.092,4.876,alongZ,8);
    k.rod(ink,[s*1.443,-1.785,-2.343],[s*1.443,-1.43,-3.051],.09,8,.6);
    k.rod(yellow,[s*1.443,-1.53,-2.842],[s*1.443,-1.433,-3.067],.079,8,.6);
    k.box(dark,s*1.262,.947,.595,.86,.143,.225);
    k.cylinder(steel,s*1.712,.955,.587,.185,.411,alongZ,10);
    k.box(yellow,s*1.722,.831,.422,.196,.181,.196);
    k.rod(ink,[s*1.744,.859,.47],[s*1.744,.472,.47],.021);
    k.rod(yellow,[s*1.749,.493,.472],[s*1.749,.354,.49],.032);
  }

  // Tapered, elevated tail boom, fin, and stabilisers.
  k.rod(paint,[0,.337,2.422],[0,1.154,8.231],.628,10,.34);
  k.rod(ink,[0,.769,5.276],[0,1.109,7.991],.454,10,.59);
  for(let i=0;i<3;i++) {
    const z=5.712+i*.438;
    k.cylinder(yellow,0,.337+(z-2.422)*.142,z,.466-.034*i,.235,[H-.146,0,0],10,.964);
  }
  k.loft(paint,[
    [-.11,.055,.239,0,7.887],[1.061,.144,.497,0,8.113],
    [1.643,.108,.501,0,8.314],[2.78,.077,.321,0,8.814]
  ],8);
  k.box(yellow,0,2.651,8.758,.169,.196,.556,[.381,0,0]);
  k.box(dark,0,1.077,7.391,3.8,.097,.621);
  for(const s of [-1,1]) k.box(yellow,s*1.825,1.097,7.4,.221,.142,.641);
  k.cylinder(dark,.279,1.698,8.263,.155,.558,alongX,10);

  // Rotor mast and transmission.
  k.cylinder(dark,0,1.42,.011,.582,.531,null,12,.62);
  k.cylinder(ink,0,1.777,0,.209,.548);
  k.cylinder(steel,0,1.871,0,.365,.091);
  for(let i=0;i<4;i++) k.rod(rim,[Math.sin(i*H)*.415,1.422,Math.cos(i*H)*.415],[Math.sin(i*H+.41)*.246,2.09,Math.cos(i*H+.41)*.246],.039);
  hull.add(assembly(k));
  const tag=stencil('ÁGUILA 1','EVACUACIÓN',4.35);
  for(const s of [-1,1]) badge(hull,tag,.899,.206,s*1.67,-.681,.523,s*H);
}

function rotor(radius,count,width) {
  const root=new THREE.Group(), k=new MeshKit();
  k.cylinder(steel,0,0,0,width,width*.62);
  k.cylinder(ink,0,width*.21,0,width*.631,width*.6);
  k.cylinder(yellow,0,width*.526,0,width*.339,width*.07);
  for(let i=0;i<count;i++) {
    const a=2*Math.PI*i/count;
    const c=Math.cos(a),s=Math.sin(a);
    k.rod(rim,[0,0,0],[c*radius*.21,0,s*radius*.21],width*.184);
    k.box(ink,c*radius*.575,0,s*radius*.575,radius*.852,width*.151,width,[.07,-a,0]);
    k.box(yellow,c*radius*.946,0,s*radius*.946,radius*.059,width*.165,width*1.013,[.07,-a,0]);
  }
  root.add(assembly(k,false));
  const arc=createCanvasTexture(256,256,(ctx,w,h)=>{
    ctx.translate(w/2,h/2);
    ctx.lineWidth=1.51;
    for(let i=0;i<count;i++) for(let r=33;r<126;r+=2) {
      const a=i*2*Math.PI/count;
      ctx.strokeStyle=r>115?'rgba(246,199,88,.43)':'rgba(107,151,179,.32)';
      ctx.beginPath(); ctx.arc(0,0,r,a,a+.252+Math.sin(r*12.54)*.21); ctx.stroke();
    }
  });
  const blur=new THREE.Mesh(new THREE.PlaneGeometry(radius*2,radius*2),new THREE.MeshBasicMaterial({
    map:arc,transparent:true,side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true,
  }));
  blur.rotation.x=-H;
  root.add(blur);
  return root;
}

function downwash() {
  const tex=createCanvasTexture(512,512,(c,w,h)=>{
    c.translate(w*.5,h*.5);
    for(let i=0;i<46;i++) {
      const t=2.399*i, r=104+Math.abs(Math.sin(i*4.181))*135;
      c.beginPath();
      c.strokeStyle=i%4?'#b4d7ed':'#fff4bf';
      c.lineWidth=i%4+1;
      c.arc(0,0,r,t,t+.13+(i%6)*.069); c.stroke();
    }
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(13,13), new THREE.MeshBasicMaterial({
    map:tex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  }));
  ring.rotation.x=-H;
  return ring;
}

export function buildHelicopter(view) {
  const grp = new THREE.Group(), fuselage = new THREE.Group();
  body(fuselage);
  const main=rotor(6.898,4,.422);
  main.position.set(0,2.097,0);
  const tail=rotor(1.278,4,.19);
  tail.position.set(.531,1.699,8.264);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(.111,8,5),unlit(0xff3025));
  beacon.position.set(0,2.838,8.821);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:view.glowRed,blending:THREE.AdditiveBlending,depthWrite:false}));
  glow.scale.set(1.1,1.1,1);
  beacon.add(glow);
  fuselage.add(main,tail,beacon);
  for(const s of [-1,1]) {
    const lamp = new THREE.Mesh(beacon.geometry,unlit(s===-1?0xff3425:0x50ffb8));
    lamp.position.set(s*1.69,.975,.739);
    fuselage.add(lamp);
  }

  // The unlit shaft and textured pool share one computed ground target.
  const coneGeo = new THREE.CylinderGeometry(.104,1,1,24,1,true).translate(0,-.5,0);
  const map=createCanvasTexture(8,128,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'rgba(215,254,255,.82)');
    g.addColorStop(.21,'rgba(168,222,249,.32)');
    g.addColorStop(.94,'rgba(168,222,249,.12)');
    g.addColorStop(1,'rgba(166,214,254,.02)');
    c.fillStyle=g; c.fillRect(0,0,w,h);
  });
  const cone = new THREE.Mesh(coneGeo,new THREE.MeshBasicMaterial({
    map,transparent:true,opacity:.46,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:false,blending:THREE.AdditiveBlending,
  }));
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({
    map:view.glowWhite,color:0xbbf6ff,transparent:true,opacity:.63,depthWrite:false,blending:THREE.AdditiveBlending,
  }));
  pool.rotation.x=-H;
  const ring=downwash();
  grp.add(fuselage,cone,pool,ring);
  grp.visible=false;
  view.scene.add(grp);
  view.heliMesh=grp;
  view.airlift={main,tail,fuselage,beacon,cone,pool,ring,dust:0,angle:0};
}

export function updateHelicopter(view,w,dt) {
  const h=w.heli, grp=view.heliMesh, kit=view.airlift;
  const entering=h?.active&&!grp.visible;
  grp.visible=Boolean(h?.active);
  if(!grp.visible) return;
  const {main,tail,fuselage,beacon,cone,pool,ring}=kit;
  const time=w.time;
  if(entering) kit.angle=h.rotorAngle;
  else kit.angle+=26*dt;
  grp.position.set(h.x,h.y,h.z);
  main.rotation.y=kit.angle;
  tail.rotation.set(0,0,-H);
  tail.rotateY(-kit.angle*2.15);
  beacon.visible=time%1.3<.21;
  fuselage.rotation.set(.019*Math.cos(time*1.65),.058*Math.sin(time*.67),.038*Math.sin(time*1.274));
  fuselage.position.y=.117*Math.sin(time*2.2);
  const dx=4.5*Math.sin(h.searchAngle),dz=-4.5+1.5*Math.cos(h.searchAngle*.6);
  cone.position.set(0,-1.301,-3.483).applyQuaternion(fuselage.quaternion).add(fuselage.position);
  pool.position.set(dx,-h.y+.123,dz);
  axis.subVectors(cone.position,pool.position);
  const len=axis.length(), radius=Math.min(4.5,len*.341);
  cone.quaternion.setFromUnitVectors(Y,axis.normalize());
  cone.scale.set(radius,len,radius);
  pool.scale.set(radius*3,radius*3,1);

  const dw=h.downwash;
  ring.position.y=-h.y+.193;
  ring.rotation.z=time*.74;
  ring.scale.setScalar(.81+.141*Math.sin(time*5.4));
  ring.material.opacity=dw*.36;
  if(dt>0 && (kit.dust-=dt)<=0) {
    const t=time*81.632;
    view.spawnParticle(h.x+Math.cos(t)*2.6,.36,h.z+Math.sin(t)*2.6,view.smokeTex,1.5,.4,.7,
      {vx:Math.cos(t)*6*dw,vz:Math.sin(t)*6*dw,opacity:.26*dw,grow:1.55});
    kit.dust=.045;
  }
}
