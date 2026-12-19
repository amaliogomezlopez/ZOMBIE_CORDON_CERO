import * as THREE from '../../vendor/three.module.js';
import { MeshKit } from './meshKit.js';
import { createCanvasTexture } from './textures.js';
import { ink, rim, steel, dark, yellow, signal, H, alongX, alongZ,
  plate, unlit, assembly, badge, flashMaterial } from './arsenalStyle.js';
export { buildHelicopter, updateHelicopter } from './airlift.js';
export { buildViewmodel, syncWeaponVariant } from './viewmodel.js';

const olive=0x8b8b56, edge=0xd4c889, brass=0xe6b258, graphite=0x373439;
const sides=[-1,1];

function cable(k,path) {
  for(let i=1;i<path.length;i++) {
    const a=path[i-1], b=path[i];
    k.rod(ink,a,b,.027);
    k.oval(ink,...b,.027,.027,.027,null,6);
    k.rod(0xe7572a,a.map((v,j)=>v+(b[j]-v)*.35),a.map((v,j)=>v+(b[j]-v)*.52),.028,6);
  }
}

function tripod() {
  const k = new MeshKit();
  for(let n=0;n<3;n++) {
    const theta=n*2*Math.PI/3+.094;
    const c=Math.cos(theta),s=Math.sin(theta);
    const local=(r,y,z=0)=>[c*r-s*z,y,s*r+c*z];
    const turn=[0,-theta,0];
    k.box(ink,...local(.711,.035),.284,.07,.234,turn);
    plate(k,yellow,...local(.711,.078),.263,.084,.219,.029,turn);
    plate(k,graphite,...local(.711,.162),.116,.122,.151,.018,turn);
    k.rod(ink,local(.181,.507),local(.718,.141),.076,4);
    k.box(rim,...local(.449,.358),.625,.066,.094,[0,-theta,-.596]);
    for(const z of [-.051,.051])
      k.box(steel,...local(.452,.351,z),.612,.047,.015,[0,-theta,-.596]);
    for(const [r,y] of [[.698,.183],[.24,.473]]) {
      k.rod(ink,local(r,y,-.089),local(r,y,.089),.055,8);
      k.rod(brass,local(r,y,-.097),local(r,y,.097),.029,6);
    }
    const p=local(.237,.446);
    k.box(ink,...p,.072,.149,.181,turn);
  }
  for(const [color,y,r,h,ratio] of [
    [ink,.271,.151,.13,1], [steel,.309,.191,.083,1], [ink,.45,.258,.22,1],
    [0x656373,.461,.263,.173,1], [edge,.561,.259,.052,.946],
    [ink,.647,.14,.132,1], [dark,.677,.154,.038,1], [brass,.709,.16,.026,1]
  ]) k.cylinder(color,0,y,0,r,h,null,8,ratio);
  for(let i=0;i<8;i++) {
    const t=(i+.5)*Math.PI/4;
    k.box(ink,.245*Math.cos(t),.451,.245*Math.sin(t),.013,.115,.118,[0,-t,0]);
    k.box(steel,.252*Math.cos(t),.455,.252*Math.sin(t),.011,.086,.084,[0,-t,0]);
  }

  // An olive field box near the rear feet. The supply lead meets at the fixed axle.
  const x=-.788,z=.105;
  plate(k,ink,x,.179,z,.551,.361,.436,.027);
  plate(k,0x897850,x,.172,z,.544,.329,.451,.025);
  plate(k,ink,x,.351,z,.568,.091,.474,.021);
  plate(k,olive,x,.37,z,.565,.078,.469,.018);
  k.box(edge,x,.407,z,.507,.015,.403);
  k.box(olive,x,.416,z,.499,.013,.387);
  for(const s of sides) {
    for(const sx of sides) {
      k.box(graphite,x+.179*sx,.212,z+.226*s,.031,.376,.021);
      k.box(brass,x+.179*sx,.317,z+.246*s,.04,.063,.021);
    }
    k.box(ink,x,.243,z+.241*s,.167,.074,.019);
    k.box(brass,x,.263,z+.254*s,.14,.029,.016);
    k.box(dark,x+.082*s,.443,z,.031,.055,.073);
  }
  k.box(yellow,x,.467,z,.184,.033,.074);
  k.box(steel,x,.487,z,.106,.019,.079);
  cable(k,[[-.544,.36,.056],[-.467,.392,.026],[-.301,.474,.021],[-.254,.552,.012],[-.118,.603,0]]);
  return assembly(k);
}

function contactShadow() {
  const map=createCanvasTexture(128,128,(ctx,w,h)=>{
    ctx.translate(w/2,h/2);
    ctx.scale(48,48);
    ctx.fillStyle='rgba(12,10,26,.42)';
    ctx.beginPath(); ctx.ellipse(-.07,.024,.604,.394,0,0,2*Math.PI); ctx.fill();
    ctx.fillStyle='rgba(12,10,26,.78)';
    ctx.fillRect(-1.106,-.135,.632,.523);
    for(let i=0;i<3;i++) {
      ctx.save();
      ctx.rotate(i*2*Math.PI/3+.094);
      ctx.beginPath(); ctx.ellipse(.713,.016,.225,.157,0,0,2*Math.PI); ctx.fill();
      ctx.restore();
    }
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(128/48,128/48),new THREE.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
  }));
  mesh.rotation.x=-H;
  mesh.position.y=.021;
  return mesh;
}

function warningPanel() {
  const map=createCanvasTexture(256,96,(ctx,w,h)=>{
    ctx.fillStyle='#15141b';
    ctx.fillRect(0,0,w,h);
    for(let i=0;i<4;i++) {
      const x=-29+79*i;
      ctx.fillStyle='#ffae0c';
      ctx.beginPath();
      ctx.moveTo(x,96);ctx.lineTo(x+36,96);ctx.lineTo(x+94,0);ctx.lineTo(x+58,0);ctx.fill();
    }
    ctx.lineWidth=7;
    ctx.strokeStyle='#15141b';
    ctx.strokeRect(0,0,w,h);
  });
  return new THREE.MeshBasicMaterial({map,toneMapped:false});
}

function cradle() {
  const k=new MeshKit();
  k.cylinder(ink,0,-.238,0,.225,.067,null,10);
  plate(k,steel,0,-.202,0,.406,.122,.393,.029);
  plate(k,ink,0,0,0,.745,.396,.455,.049);
  plate(k,0x64654e,0,.024,0,.723,.391,.49,.038);
  plate(k,olive,0,.183,0,.679,.097,.449,.024);
  plate(k,edge,0,.224,0,.615,.029,.405,.011);
  k.box(dark,.052,.258,0,.102,.045,.432);
  k.box(rim,.052,.281,0,.076,.008,.406);

  const grp = new THREE.Group();
  const panel = warningPanel();
  for(const s of sides) {
    plate(k,ink,-.007,.012,.232*s,.723,.366,.096,.03);
    k.box(0x656554,-.008,.031,.277*s,.661,.292,.034);
    k.box(edge,-.011,.176,.296*s,.616,.014,.009);
    k.box(ink,-.006,-.007,.299*s,.615,.244,.017);
    badge(grp,panel,.589,.215,-.006,-.005,.311*s,s===1?0:Math.PI);
    for(const x of [-.263,.263]) k.cylinder(brass,x,.14,.298*s,.016,.018,alongZ,6);
    k.box(ink,0,-.223,.196*s,.218,.048,.022);
    for(const x of [-.091,.091]) k.cylinder(brass,x,-.222,.219*s,.014,.016,alongZ,6);
  }

  // Feed assembly, optical pod, red glass and secondary camera lens.
  plate(k,ink,-.479,-.007,0,.249,.341,.406,.033);
  plate(k,0x485b50,-.49,.008,0,.218,.302,.42,.028);
  k.box(olive,-.603,.006,0,.023,.228,.292);
  for(let i=0;i<4;i++) k.box(ink,-.614,.077-i*.046,0,.015,.022,.204);
  for(const s of sides) {
    k.box(dark,-.503,.032,.205*s,.137,.187,.041);
    k.box(olive,-.459,.034,.227*s,.088,.157,.034);
    k.box(brass,-.457,.038,.251*s,.037,.083,.012);
  }
  k.box(dark,-.236,.237,0,.164,.065,.167);
  plate(k,ink,-.246,.356,0,.271,.201,.242,.029);
  plate(k,0x484753,-.252,.363,0,.253,.181,.235,.026);
  k.box(edge,-.246,.454,0,.192,.014,.178);
  k.box(ink,-.114,.356,0,.037,.166,.212);
  k.cylinder(steel,-.091,.358,-.054,.031,.02,alongX,10);
  k.cylinder(0x96fff4,-.077,.358,-.054,.02,.018,alongX,10);
  k.cylinder(ink,-.089,.36,.042,.062,.032,alongX,10);
  for(const s of sides) k.box(0x9d2622,-.25,.354,.121*s,.112,.102,.017);
  k.cylinder(ink,.407,.011,0,.143,.161,alongX,12);
  k.cylinder(steel,.447,.011,0,.126,.112,alongX,12);
  k.cylinder(brass,.487,.011,0,.127,.025,alongX,12);
  cable(k,[[-.478,-.157,0],[-.471,-.257,0],[-.414,-.322,0],[-.301,-.377,0],[-.177,-.385,0],[-.113,-.359,0]]);
  grp.add(assembly(k));
  return grp;
}

function cannon() {
  const k=new MeshKit();
  for(const [c,x,r,l] of [
    [ink,.751,.079,.556],[0x756f72,.681,.091,.325],[ink,.806,.096,.042],
    [0x898189,.887,.082,.122],[ink,.976,.11,.08],[graphite,1.05,.1,.132],
    [brass,1.098,.105,.044],[ink,1.142,.111,.056],[rim,1.171,.093,.017],[ink,1.184,.073,.014]
  ]) k.cylinder(c,x,0,0,r,l,alongX,12);
  k.box(0xdfc9a8,.64,.094,0,.239,.014,.028);
  for(const s of sides) k.box(0xcfbfa2,.644,.043,s*.079,.245,.016,.014);
  return assembly(k);
}

function muzzleBurst() {
  // Flat rays swivel around the bore so their shape is legible from either side or above.
  const points=[[0,.079],[.096,.149],[.062,.273],[.209,.151],[.398,.343],[.321,.14],[.738,.215],
    [.442,.061],[1.046,0],[.427,-.062],[.66,-.263],[.297,-.149],[.408,-.333],[.18,-.147],
    [.087,-.284],[.084,-.116],[0,-.065]];
  const k=new MeshKit();
  for(const [c,scale,depth] of [[0xff7011,1,0],[0xffb816,.88,.004],[0xfff8a6,.733,.008],[0xffffd6,.502,.012]]) {
    const g=new THREE.ShapeGeometry(new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x*scale,y*scale))));
    k.add(g,c,.008,0,depth);
    g.dispose();
  }
  return k.mesh(new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}),false);
}

let mount, frame, barrels, laser, led, blast, contact;
export function buildTurret(view) {
  // All three installations (and retries) share the same buffers.
  if (!mount) {
    mount=tripod();
    contact=contactShadow();
    frame=cradle();
    barrels=cannon();
    laser=new THREE.Mesh(new THREE.CylinderGeometry(.007,.012,1,5),new THREE.MeshBasicMaterial({
      color:0xff622b,transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,
    }));
    laser.rotation.z=-H;
    laser.position.set(6,.358,.031);
    led=new THREE.Mesh(new THREE.SphereGeometry(.049,10,7),unlit(0xff291c));
    led.position.set(-.071,.36,.042);
    blast = muzzleBurst();
  }
  const grp=new THREE.Group(), head=frame.clone(), barrel=barrels.clone();
  const statusLed=led.clone(), beam=laser.clone(), jet=blast.clone();
  const flashSprite = new THREE.Sprite(flashMaterial());
  head.position.y=.969;
  barrel.position.y=.011;
  jet.position.set(1.172,.011,0);
  flashSprite.position.set(1.235,.011,0);
  flashSprite.visible=jet.visible=false;
  head.add(statusLed,beam,barrel,jet,flashSprite);
  const foot=mount.clone();
  foot.add(contact.clone());
  grp.add(foot,head);
  view.scene.add(grp);
  return {grp,foot,head,barrel,statusLed,laser:beam,flashSprite,jet,recoil:0,steam:0};
}

// One permanent, instanced pile for each broken sentry. The detached feed
// housing, scorched tripod and broken barrel remain after the particle burst.
function wreckGeometry() {
  const k = new MeshKit();
  k.oval(0x211e26,.18,.021,0,1.15,.016,.79,null,10);
  k.cylinder(ink,0,.119,0,.27,.214,null,8,.74);
  k.cylinder(steel,0,.241,0,.133,.097,null,7);
  for(let i=0;i<3;i++) {
    const a=2.094*i+.18, x=.73*Math.cos(a), z=.73*Math.sin(a);
    k.rod(ink,[0,.191,0],[x,.081,z],.081,5);
    k.box(i===2 ? steel : 0xad6d2c,x,.074,z,.258,.135,.185,[0,-a,.14]);
  }
  const tilt=[.78,-.48,-.31];
  plate(k,0x444433,.61,.233,.2,.661,.331,.459,.048,tilt);
  k.box(ink,.555,.389,.132,.52,.064,.276,tilt);
  for(let i=0;i<3;i++) k.box(0xd78829,.398+.134*i,.432,.088+.065*i,.07,.07,.215,[.78,-.77,-.31]);
  k.rod(ink,[.86,.162,.13],[1.65,.079,-.26],.091,8);
  k.rod(rim,[1.34,.116,-.111],[1.51,.101,-.19],.105,8);
  k.rod(0x43332a,[-.17,.23,.04],[-.568,.083,.32],.04,5);
  for(let i=0;i<15;i++) {
    const a=i*2.39,r=.48+(i%6)*.179;
    k.box([dark,graphite,steel,brass][i%4],.28+r*Math.cos(a),.068,r*.78*Math.sin(a),
      .198-i*.006,.09,.092,[a*.5,a,.34]);
  }
  return k.geometry();
}

export function syncTurretWrecks(view,wrecks) {
  let mesh=view.wreckMesh;
  if (!wrecks?.length) {
    if(mesh) mesh.visible=false;
    return;
  }
  if(mesh?.visible && mesh.count===wrecks.length && mesh.userData.source===wrecks) return;
  if(!mesh || mesh.instanceMatrix.count < wrecks.length) {
    const capacity=Math.max(8,2**Math.ceil(Math.log2(wrecks.length)));
    const next=new THREE.InstancedMesh(mesh?.geometry ?? wreckGeometry(),
      mesh?.material ?? new THREE.MeshLambertMaterial({vertexColors:true}),capacity);
    mesh?.removeFromParent();
    mesh?.dispose();
    mesh=view.wreckMesh=next;
    mesh.name='Centinelas destruidas';
    view.scene.add(mesh);
  }
  mesh.visible=true;
  mesh.count=wrecks.length;
  mesh.userData.source=wrecks;
  const basis=new THREE.Matrix4();
  for(let i=0;i<mesh.count;i++) {
    const w=wrecks[i];
    mesh.setMatrixAt(i,basis.makeRotationY(-w.angle).setPosition(w.x,0,w.z));
  }
  mesh.instanceMatrix.needsUpdate=true;
  mesh.computeBoundingSphere();
}

export function updateTurret(view,m,t,dt) {
  const time=view.world.time;
  m.grp.position.set(t.x,0,t.z);
  m.foot.rotation.y=-t.baseAngle;
  m.head.rotation.y=-t.angle;
  const shot=t.muzzleTimer>0;
  if(shot) m.recoil=Math.max(m.recoil,Math.min(1,t.muzzleTimer/.06));
  m.barrel.position.x=-.077*m.recoil;
  m.head.position.x=-.022*Math.cos(t.angle)*m.recoil;
  m.head.position.z=-.022*Math.sin(t.angle)*m.recoil;
  m.recoil*=Math.exp(-dt*24);
  m.jet.visible=m.flashSprite.visible=shot;
  if(shot) {
    const p=view.camera.position;
    const localZ=(p.z-t.z)*Math.cos(t.angle)-(p.x-t.x)*Math.sin(t.angle);
    m.jet.rotation.x=-Math.atan2(p.y-.98,localZ);
    const pulse=.956+.19*Math.sin(t.ammo*5.61+time*44);
    m.jet.scale.set(pulse,1,1);
    m.jet.position.x=1.167+m.barrel.position.x;
    m.flashSprite.material.rotation=t.ammo*2.39+time*8;
    m.flashSprite.scale.setScalar(.605*pulse);
  }
  const ammo=t.maxAmmo?t.ammo/t.maxAmmo:1;
  const warning=t.overheated||ammo<=0;
  m.statusLed.material=unlit(warning?(Math.sin(time*15)>0?signal:0x571522):ammo<.25?yellow:0xff291c);
  m.laser.visible=!warning&&!shot;
  m.laser.scale.y=11;
  m.laser.position.x=5.47;
  m.steam-=dt;
  if(dt>0 && t.heat>.72 && m.steam<=0) {
    const x=t.x+.93*Math.cos(t.angle), z=t.z+.93*Math.sin(t.angle);
    view.spawnParticle(x,1.119,z,view.smokeTex,.276,.93,.51,{opacity:.43,grow:.76,vx:.19});
    m.steam = t.overheated ? .067 : .143;
  }
}
