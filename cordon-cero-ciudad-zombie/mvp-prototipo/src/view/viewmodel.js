import * as THREE from '../../vendor/three.module.js';
import { MeshKit } from './meshKit.js';
import { makeCrate } from './logistics.js';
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

// Match the drum, pilot nozzle and rail silhouettes on the tactical specialists.
// The small fittings are baked into the same coloured mesh as the hands.
function specialist(k, group, key) {
  const rail = key === 'EXO', flame = key === 'PYRO';
  const accent = rail ? 0x54f1ff : flame ? yellow : signal;
  const body = rail ? 0x2d456d : flame ? 0xa73923 : 0x646348;
  const end = rail ? -.94 : flame ? -.71 : -.62;
  plate(k,ink,0,-.01,.14,.088,.09,.26,.014);
  plate(k,body,0,0,-.07,.124,.143,.424,.016);
  k.box(dark,0,-.114,.07,.07,.17,.078,[-.28,0,0]);
  k.box(steel,0,.074,-.07,.095,.016,.41);
  for (let i=0;i<8;i++) k.box(ink,-.063,.033,.075-i*.042,.006,.029,.016,[.35,0,0]);
  for (const z of [.11,-.075,-.25]) {
    k.cylinder(rim,-.066,-.03,z,.012,.014,alongX,6);
    k.cylinder(ink,-.074,-.03,z,.007,.005,alongX,6);
  }
  if (rail) {
    for (const y of [-.045,.058]) k.box(steel,0,y,-.602,.072,.036,.68);
    for (const side of [-1,1]) {
      k.box(accent,.064*side,.006,-.066,.006,.011,.384);
      k.box(accent,.038*side,.005,-.59,.01,.024,.6);
    }
    for (let i=0;i<7;i++) {
      const z=-.34-i*.086;
      plate(k,ink,0,.008,z,.111,.154,.038,.008);
      k.box(accent,0,.087,z,.061,.006,.016);
    }
    plate(k,body,0,.011,-.91,.121,.169,.092,.012);
    k.box(accent,0,.097,-.922,.069,.008,.021);
    optic(k,group,true);
  } else if (flame) {
    k.cylinder(ink,0,.01,-.47,.049,.46,alongZ);
    k.cylinder(0x9e2619,0,-.126,-.23,.081,.35,alongZ);
    for (const z of [-.092,-.302]) k.cylinder(yellow,0,-.126,z,.083,.028,alongZ);
    k.cylinder(steel,0,.01,-.58,.088,.234,alongZ,12,.79);
    for (let i=0;i<5;i++) k.cylinder(i%2 ? ink : bronze,0,.01,-.47-i*.052,.074+.004*i,.023,alongZ);
    for (const side of [-1,1]) {
      k.rod(ink,[side*.056,.071,-.515],[side*.039,.067,-.742],.012,8);
      k.oval(yellow,.04*side,.061,-.745,.016,.019,.023);
    }
    k.cylinder(ink,0,.123,-.034,.066,.059,alongZ,16);
    k.cylinder(rim,0,.123,-.003,.061,.005,alongZ,16);
    k.cylinder(0xffe6af,0,.123,.001,.052,.006,alongZ,16);
    for(let i=0;i<11;i++) {
      const a=i*.38-.36;
      k.box(i<3 ? signal : dark,.043*Math.cos(a),.123+.043*Math.sin(a),.005,.014,.004,.003,[0,0,a]);
    }
    k.rod(signal,[0,.123,.006],[.027,.149,.006],.0035,6);
    k.rod(dark,[-.066,-.025,-.003],[-.134,-.163,.086],.021,8);
    k.rod(steel,[-.068,-.025,-.003],[-.087,-.064,.024],.026,8);
  } else {
    k.cylinder(ink,0,.01,-.42,.07,.39,alongZ);
    k.cylinder(steel,0,.01,-.558,.091,.14,alongZ);
    for(const z of [-.521,-.59]) k.cylinder(signal,0,.01,z,.094,.018,alongZ);
    k.cylinder(ink,0,-.149,-.111,.138,.236,alongX,14);
    k.cylinder(body,-.114,-.149,-.111,.127,.043,alongX,14);
    k.cylinder(signal,-.138,-.149,-.111,.091,.012,alongX,14);
    k.cylinder(steel,-.145,-.149,-.111,.077,.014,alongX,14);
    k.box(dark,0,.106,-.083,.112,.061,.198);
    for (let i=0;i<6;i++) k.box(i%2 ? signal : ink,0,.14,-.146+i*.023,.081,.01,.018);
    k.box(ink,0,.1,-.482,.028,.058,.044);
    k.box(yellow,0,.125,-.458,.018,.02,.008);
  }
  badge(group,stencil(key,rail ? 'RIEL' : flame ? 'IGNICIÓN' : 'FRAG',2.4,rail ? '#7df9ff' : '#ffbf4a'),.085,.036,-.065,-.026,.018,-H);
  return end;
}

function weapon(key) {
  const group = new THREE.Group(), k = new MeshKit();
  group.name = key;
  const pistol=key==='compact';
  const special = key === 'HVY' || key === 'PYRO' || key === 'EXO';
  let muzzle = special ? specialist(k,group,key) :
    pistol ? sideArm(k,group) : longGun(k,group,key==='mg',key==='dmr');
  if(key==='silent'){
    k.cylinder(ink,0,.01,muzzle-.077,.043,.249,alongZ,12);
    for(let i=0;i<5;i++)k.cylinder(dark,0,.01,muzzle-.03-i*.027,.044,.009,alongZ,10);
    muzzle-=.197;
  }
  if(key==='shotgun'){
    k.cylinder(steel,0,-.053,-.496,.034,.426,alongZ,10);
    plate(k,0x864531,0,-.018,-.376,.124,.129,.256,.013);
    for(let i=0;i<7;i++)k.box(0x64352d,0,-.021,-.251-i*.038,.13,.134,.016);
    for(let i=0;i<4;i++){
      k.cylinder(0x9c3030,-.061,.014,.08-i*.04,.017,.089);
      k.cylinder(bronze,-.061,.061,.08-i*.04,.018,.014);
    }
  }
  if(key==='fire'||key==='armor'){
    const paint=key==='fire'?0xe3542f:0x68d4ed;
    k.box(paint,0,-.133,-.092,.07,.035,.108);
    k.box(paint,-.052,.04,.019,.01,.018,.19);
    for(const z of [-.409,-.45])k.cylinder(paint,0,.01,z,.061,.014,alongZ,10);
  }
  grip(k,pistol);
  group.add(assembly(k,false));
  group.rotation.set(pistol ? .047 : .008,pistol ? .214 : .153,pistol ? .053 : .015);
  if(pistol) group.position.set(-.073,.028,-.116);
  else group.position.set(-.007,.014,-.036);
  return {group,muzzle};
}

function makeHandProp(kind) {
  const k = new MeshKit();
  const raised = kind === 'guard';
  k.rod(fabric,[-.14,-.27,.14],[-.045,-.061,.031],.068,9,.78);
  k.rod(ink,[-.052,-.08,.04],[-.027,-.058,.026],.059,9,.91);
  k.oval(leather,0,-.015,0,.066,.075,.04);
  k.oval(steel,-.013,-.009,.025,.048,.048,.017);
  for (let i=0;i<4;i++) {
    const x = -.05 + i*.027;
    const tip = (raised ? .12 : .067) - Math.abs(1.7-i)*.015;
    k.rod(leather,[x,.018,0],[x,tip,raised ? -.022 : -.048],.016,7,.85);
    k.oval(dark,x,.039,.012,.014,.017,.007);
  }
  k.rod(leather,[.035,-.028,.002],[.078,.044,-.04],.019,7);
  if (kind === 'radio') {
    plate(k,ink,.028,.052,-.04,.115,.222,.082,.01);
    k.cylinder(steel,.054,.17,-.04,.017,.04,null,8);
    k.cylinder(ink,-.006,.232,-.04,.007,.16,null,8);
    k.box(0x71e0cd,.028,.119,.003,.088,.035,.008);
    for (let i=0;i<7;i++) k.box(i === 0 ? yellow : steel,.031,.083-i*.009,.005,.081,.005,.006);
  } else if (kind === 'work') {
    k.rod(steel,[.006,-.043,-.044],[.025,.17,-.048],.021,8);
    for (const sign of [-1,1]) {
      k.rod(rim,[.025,.15,-.048],[.025+sign*.043,.18,-.048],.019,6);
      k.rod(steel,[.025+sign*.043,.18,-.048],[.025+sign*.038,.227,-.048],.018,6,.72);
    }
    k.rod(yellow,[.012,.059,-.045],[.017,.09,-.045],.024,7);
  }
  return assembly(k,false);
}

// Keep props in a second group so a soldier can put down the gun without
// losing the crate, calling radio or hands fighting off a pouncing zombie.
export function updateFpvProps(view, s, action, phase, struggle) {
  const kind = s.pinnedBy ? 'guard' : action === 'work' || action === 'radio' ? action :
    !action && s.carryingCrate && !(s.muzzleTimer > 0) ? 'crate' : '';
  const props = view.fpvProps;
  props.visible = Boolean(kind);
  if (!kind) return;
  if (view.fpvPropKind !== kind) {
    props.clear();
    let set = view.propKits.get(kind);
    if (!set) {
      if (kind === 'crate') set = [makeCrate(true)];
      else {
        const left = makeHandProp(kind);
        set = kind === 'guard' ? [left,left.clone()] : [left];
        if (set[1]) set[1].scale.x = -1;
      }
      view.propKits.set(kind,set);
    }
    props.add(...set);
    view.fpvPropKind = kind;
  }
  const [left,right] = props.children;
  if (kind === 'guard') {
    left.position.set(-.204,-.146+.052*struggle,-.423-.047*struggle);
    left.rotation.set(-.15,.42,-.33-struggle*.12);
    right.position.set(.204,-.142-.045*struggle,-.427+.038*struggle);
    right.rotation.set(-.2,-.44,.32-struggle*.14);
  } else if (kind === 'crate') {
    left.position.set(-.22,-.372+.008*Math.sin(phase),-.58);
    left.rotation.set(.16,.42,.04);
  } else {
    const angle = kind === 'work' ? Math.sin(view.world.time*7)*.4 : 0;
    left.position.set(-.224,-.22+.023*angle,-.43);
    left.rotation.set(-.2,.37,angle-.12);
  }
}

export function buildViewmodel(view) {
  const container=view.fpvViewGroup=new THREE.Group();
  const pivot=view.fpvGunPivot=new THREE.Group();
  pivot.position.set(.24,-.22,-.44);
  view.weaponKits=new Map();
  view.propKits=new Map();
  view.fpvProps=new THREE.Group();
  view.fpvProps.visible=false;
  view.camera.add(view.fpvProps);
  view.fpvFlashSprite=new THREE.Sprite(flashMaterial());
  view.fpvFlashSprite.visible=false;
  container.add(pivot);
  container.visible=false;
  view.camera.add(container);
  syncWeaponVariant(view,'FUS');
}

export function syncWeaponVariant(view,role,kit='standard') {
  const key = kit!=='standard'?({launcher:'HVY',marksman:'dmr',heavy:'mg'}[kit]||kit) :
    role === 'HVY' || role === 'PYRO' || role === 'EXO' ? role :
    role === 'MG' ? 'mg' : role === 'TAC' || role === 'SNP' ? 'dmr' :
    role === 'ING' || role === 'MED' ? 'compact' : 'rifle';
  if(!view.weaponKits.has(key)) view.weaponKits.set(key,weapon(key));
  const {group,muzzle}=view.weaponKits.get(key);
  if(view.fpvGunPivot.children[0]===group) return;
  view.fpvGunPivot.clear();
  view.fpvGunPivot.add(group);
  group.add(view.fpvFlashSprite);
  view.fpvFlashSprite.material.color.setHex(key === 'EXO' ? 0x5cfaff : key === 'PYRO' ? 0xff932d : 0xffffff);
  view.fpvFlashSprite.position.set(0,.012,muzzle-.053);
  view.fpvFlashSprite.scale.setScalar(key === 'mg' || key === 'HVY' ? .54 : key === 'compact' ? .255 : .39);
}
