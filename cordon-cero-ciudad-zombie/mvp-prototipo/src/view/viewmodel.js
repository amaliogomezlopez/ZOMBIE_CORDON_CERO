import * as THREE from '../../vendor/three.module.js';
import { MeshKit } from './meshKit.js';
import { ink, rim, steel, dark, paint, yellow, signal, H, alongX, alongZ,
  plate, unlit, assembly, stencil, badge, flashMaterial } from './arsenalStyle.js';

const fabric=0x5c664f, leather=0x292a2e, seam=0x817761, bronze=0xdea242;

function grip(k,short) {
  // Left forearm and glove wrap the support rail or the pistol's firing hand.
  const X=short?-.043:-.061, Z=short?-.08:-.321, y=short?-.094:-.06;
  const elbow=[-.424,-.327,.049],wrist=[X-.063,y-.071,Z+.086], palm=[X,y,Z];
  k.rod(fabric,elbow,wrist,.106,9,.717);
  const sleeve=t=>elbow.map((v,i)=>v*t+wrist[i]*(1-t));
  k.rod(ink,sleeve(.169),wrist,.087,9,.967);
  k.rod(seam,sleeve(.152),sleeve(.081),.091,9,.972);
  k.rod(leather,wrist,palm,.069,8,.785);
  k.oval(leather,X,y,Z,.069,.061,.092,[.02,-.251,.225]);
  k.oval(0x444445,X-.027,y+.012,Z,.047,.045,.072,[.02,-.178,.151]);
  for(let i=0;i<3;i++) k.rod(steel,[X-.069,y+.008,Z+.035-i*.034],[X-.042,y+.051,Z+.035-i*.034],.009,6);
  k.rod(seam,[X-.033,y+.012,Z+.059],[X-.026,y+.051,Z-.039],.017,7,1.12);
  for(let i=0;i<4;i++) {
    const z=Z-.057+i*.033;
    const yt=y-.025+(i%3)*.008;
    k.rod(leather,[X,yt,z],[.049,yt-.001,z],.021,7,.852);
    k.rod(dark,[.048,yt,z],[.047,yt+.058,z-.012],.017,7,.8);
    k.rod(seam,[.046,yt+.032,z],[.046,yt+.039,z-.001],.018,7,.94);
  }
  if(!short) {
    k.rod(leather,[X-.014,y+.025,Z+.053],[X+.006,.021,Z-.025],.027,7,.875);
    k.rod(0x4c4946,[X+.006,.021,Z-.025],[X+.016,.014,Z-.069],.021,7,.877);
  }
  k.rod(fabric,[.206,-.383,.217],[.073,-.193,.133],.107,8,.705);
  k.oval(leather,.042,-.13,.089,.073,.103,.071,[-.5,0,.3]);
  k.rod(leather,[.033,-.071,.066],[.035,-.054,-.061],.017,7);
}

function optic(k,grp,zoom) {
  k.box(ink,0,.068,-.044,.074,.032,.124);
  if(zoom) {
    k.cylinder(dark,0,.115,-.079,.042,.298,alongZ);
    for(const z of [-.208,.055]) {
      k.cylinder(steel,0,.115,z,.061,.087,alongZ,14);
      k.cylinder(ink,0,.115,z,.065,.037,alongZ,14);
    }
    k.cylinder(ink,0,.115,.101,.054,.012,alongZ,14);
    k.cylinder(0x1d7b87,0,.115,.108,.042,.005,alongZ,14);
    k.oval(0x71d2cd,-.014,.133,.112,.014,.006,.003,[0,0,.397]);
    k.cylinder(yellow,0,.115,.086,.062,.009,alongZ,14);
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/6;
      k.box(steel,.065*Math.cos(a),.115+.065*Math.sin(a),.058,.009,.006,.029,[0,0,a]);
    }
    k.cylinder(ink,-.052,.114,-.07,.031,.061,alongX);
    k.cylinder(steel,-.079,.114,-.07,.033,.025,alongX);
    k.cylinder(dark,0,.163,-.07,.031,.046);
    return;
  }
  for(const s of [-1,1]) {
    k.box(dark,s*.039,.109,-.029,.014,.066,.033);
    k.box(rim,s*.039,.111,-.012,.011,.044,.005);
    k.box(ink,s*.032,.145,-.029,.017,.024,.033,[0,0,.734*s]);
    k.cylinder(ink,s*.048,.084,-.041,.016,.027,alongX,10);
    k.cylinder(steel,s*.061,.084,-.041,.011,.006,alongX,6);
  }
  k.box(dark,0,.154,-.029,.061,.013,.033);
  k.box(rim,0,.155,-.011,.048,.004,.003);
  const lens=new THREE.Mesh(new THREE.PlaneGeometry(.066,.065),new THREE.MeshBasicMaterial({
    color:0x6aadae,transparent:true,opacity:.096,depthWrite:false,
  }));
  lens.position.set(0,.115,-.015);
  const dot=new THREE.Mesh(new THREE.CircleGeometry(.0025,10),unlit(0xff3820));
  dot.position.set(0,.114,-.014);
  grp.add(lens,dot);
}

function longGun(k,grp,heavy,zoom) {
  const end=heavy?-.886:zoom?-.826:-.692;
  const color=heavy?0x927c48:zoom?0x435369:paint;
  k.box(ink,0,-.013,.191,.079,.095,.193);
  k.box(dark,0,.015,.201,.085,.064,.175);
  k.box(steel,0,.049,.203,.063,.008,.176);
  plate(k,dark,0,-.004,0,.091,.113,.335,.014);
  plate(k,color,0,.014,-.017,.097,.083,.324,.009);
  k.box(ink,-.05,-.015,.009,.009,.022,.265);
  k.box(rim,-.052,.046,-.024,.005,.006,.287);
  k.box(ink,-.052,.023,-.053,.009,.032,.126);
  k.box(steel,-.057,.024,-.042,.002,.023,.099);
  k.cylinder(bronze,-.063,.025,-.092,.007,.036,alongZ,7);
  k.box(steel,-.071,.016,.028,.052,.018,.021);
  k.box(dark,-.097,.016,.028,.019,.027,.039);
  for(const z of [.114,.068,-.148]) {
    k.cylinder(ink,-.054,-.031,z,.01,.011,alongX,7);
    k.cylinder(rim,-.061,-.031,z,.006,.008,alongX,6);
  }
  k.box(ink,0,-.072,-.081,.077,.064,.121);
  if(heavy) {
    plate(k,fabric,-.046,-.136,-.092,.216,.144,.146,.012);
    k.box(ink,-.103,-.136,-.013,.029,.138,.011);
    for(let i=0;i<7;i++) {
      const t=i*.26;
      k.cylinder(bronze,-.058-.081*Math.sin(t),-.077+.068*Math.cos(t),-.061,.011,.087,alongZ,8);
      k.cylinder(0xf8ce77,-.058-.081*Math.sin(t),-.077+.068*Math.cos(t),-.016,.011,.009,alongZ,8);
    }
  } else {
    k.box(steel,0,-.157,-.099,.062,.141,.096,[.132,0,0]);
    k.box(ink,0,-.176,-.102,.067,.017,.1,[.132,0,0]);
  }
  k.box(ink,0,-.102,.067,.062,.159,.059,[-.371,0,0]);
  k.box(ink,0,.055,-.155,.054,.014,.574);
  for(let i=0;i<27;i++) k.box(i%2?dark:steel,0,.068,.134-i*.022,.062,.012,.014);

  const reach=heavy?-.54:-.467;
  k.cylinder(ink,0,.007,-.312,.056,.334,alongZ,8);
  plate(k,color,0,.011,-.318,.086,.079,.309,.008);
  for(const s of [-1,1]) {
    k.box(ink,s*.047,.016,-.307,.008,.023,.278);
    for(let i=0;i<8;i++) k.box(steel,s*.052,.015,-.189-i*.034,.007,.029,.009);
  }
  k.cylinder(dark,0,.01,(end+reach)*.5,.018,reach-end+.051,alongZ,10);
  k.cylinder(steel,0,.01,reach,.035,.092,alongZ,8);
  k.cylinder(ink,0,.01,end+.04,zoom ? .039 : .027,zoom ? .198 : .091,alongZ,10);
  k.cylinder(rim,0,.01,end+.071,zoom ? .04 : .028,.009,alongZ,10);
  if(!zoom) {
    k.box(ink,0,.061,-.468,.031,.084,.032);
    k.box(yellow,0,.091,-.449,.012,.014,.006);
  }
  k.box(ink,-.024,.013,.148,.053,.064,.016);
  k.box(steel,-.024,.013,.157,.046,.054,.005);
  k.box(yellow,-.024,.035,.16,.038,.007,.004);
  for(let i=0;i<3;i++) k.box(ink,-.024,.021-i*.012,.16,.032,.006,.006);
  badge(grp,stencil(heavy?'TR-7':zoom?'RX-3':'AR-4','SECTOR 04',2.4),.072,.03,-.053,.023,.091,-H);
  optic(k,grp,zoom);
  return end;
}

function sideArm(k,grp) {
  const b = -.147;
  plate(k,ink,0,-.01,b,.082,.084,.344,.008);
  plate(k,steel,0,.033,b,.084,.069,.36,.011);
  k.box(rim,-.037,.061,b,.007,.006,.333);
  k.box(ink,0,.029,.037,.067,.053,.011);
  k.box(dark,0,-.09,-.016,.077,.146,.09,[-.182,0,0]);
  k.cylinder(ink,0,.037,-.337,.023,.056,alongZ,10);
  for(let i=0;i<6;i++) k.box(dark,-.043,.032,-.062+i*.014,.003,.045,.007,[-.231,0,0]);
  for(const s of [-1,1]) {
    k.box(ink,.024*s,.079,.001,.02,.025,.026);
    k.box(yellow,.024*s,.082,.016,.007,.008,.004);
  }
  k.box(ink,0,.079,-.298,.014,.026,.021);
  k.box(signal,0,.083,-.285,.009,.014,.007);
  badge(grp,stencil('P-9','SECTOR 04',2),.083,.042,-.045,.032,-.205,-H);
  return -.373;
}

function weapon(key) {
  const group = new THREE.Group(), k = new MeshKit();
  const pistol=key==='compact';
  const muzzle = pistol?sideArm(k,group):longGun(k,group,key==='mg',key==='dmr');
  grip(k,pistol);
  group.add(assembly(k,false));
  group.rotation.set(pistol ? .047 : .008,pistol ? .214 : .153,pistol ? .053 : .015);
  if(pistol) group.position.set(-.073,.028,-.116);
  else group.position.set(-.007,.014,-.036);
  return {group,muzzle};
}

export function buildViewmodel(view) {
  const container=view.fpvViewGroup=new THREE.Group();
  const pivot=view.fpvGunPivot=new THREE.Group();
  pivot.position.set(.24,-.22,-.44);
  view.weaponKits=new Map();
  view.fpvFlashSprite=new THREE.Sprite(flashMaterial());
  view.fpvFlashSprite.visible=false;
  container.add(pivot);
  container.visible=false;
  view.camera.add(container);
  syncWeaponVariant(view,'FUS');
}

export function syncWeaponVariant(view,role) {
  const key=role==='MG'?'mg':role==='TAC'?'dmr':role==='ING'||role==='MED'?'compact':'rifle';
  if(!view.weaponKits.has(key)) view.weaponKits.set(key,weapon(key));
  const {group,muzzle}=view.weaponKits.get(key);
  if(view.fpvGunPivot.children[0]===group) return;
  view.fpvGunPivot.clear();
  view.fpvGunPivot.add(group);
  group.add(view.fpvFlashSprite);
  view.fpvFlashSprite.position.set(0,.012,muzzle-.053);
  view.fpvFlashSprite.scale.setScalar(key === 'mg' ? .54 : key === 'compact' ? .255 : .39);
}
