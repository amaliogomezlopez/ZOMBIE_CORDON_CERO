import * as THREE from '../../vendor/three.module.js';
import { MUZZLE } from '../config.js';
import { MeshKit } from './meshKit.js';
import { plate, alongX, alongZ } from './arsenalStyle.js';

const navy=0x1b2537, ink=0x101524, steel=0x51677b, edge=0x90a7b0;
const colors={
  // jacket, armour, helmet, specialisation, visor
  SGT:[0x657853,0x354637,0x475738,0xffb837,0x69edca],
  FUS:[0x698373,0x36494a,0x536d61,0xd1bc80,0x8adcda],
  TAC:[0x55749d,0x273b56,0x3e516b,0x6bbffb,0x64d1ff],
  MG: [0x516473,0x2d3b49,0x354658,0xff7432,0xffab37],
  ING:[0xb27334,0x694736,0xffb732,0xffcd46,0x7dd6ff],
  MED:[0x659197,0x3f515d,0xe7ede6,0xff4744,0x72e2d9],
  SNP:[0x63785c,0x303f40,0x364438,0x77c8fc,0xfd6552],
};
const models=new Map();
function compileComicCel(shader) {
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    float light=dot(normal,normalize(vec3(-.2,.82,.39)));
    vec3 fill=vec3(.39,.45,.56)+vec3(.41,.37,.31)*smoothstep(.24,.29,light);
    outgoingLight=outgoingLight*.63+diffuseColor.rgb*fill;
    outgoingLight+=vec3(.035,.07,.095)*(1.-smoothstep(.12,.22,facing));
    #include <opaque_fragment>
  `);
}
function makeUnitMaterial(emissive=0) {
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,emissive});
  mat.onBeforeCompile=compileComicCel;
  return mat;
}
const normalMat=makeUnitMaterial(0);
const hitMat=makeUnitMaterial(0x992812);
const panicMat=makeUnitMaterial(0x3b0f06);
function torso(role) {
  const [coat,vest,helmet,mark,lens]=colors[role];
  const medic=role==='MED', gunner=role==='MG', scout=role==='SNP';
  const k=new MeshKit();
  k.loft(coat,[[.75,.149,.181],[.89,.155,.191],[1.16,.172,.208,.025],[1.367,.14,.223,.052],[1.414,.119,.133,.066]],10);
  plate(k,vest,.014,1.118,0,.378,.452,.419,.054,[0,0,-.074]);
  k.cylinder(ink,0,.887,0,.201,.081,null,10);
  k.box(steel,.193,.887,0,.031,.062,.105);
  for(const s of [-1,1]) {
    k.rod(vest,[-.11,1.356,.142*s],[.159,1.346,.162*s],.054,6);
    k.box(navy,.19,1.055,s*.101,.065,.256,.142);
    k.box(steel,.229,1.146,s*.101,.015,.037,.139);
    k.oval(coat,.045,1.294,.245*s,gunner?.156:.125,.139,.109,null,9);
    plate(k,helmet,.024,1.315,.309*s,.183,.156,.095,.032);
    k.box(mark,.04,1.341,.358*s,.112,.028,.011);
    if(role==='SGT') k.box(mark,.04,1.287,.358*s,.112,.028,.011);
    plate(k,vest,-.005,.893,.213*s,.148,.157,.068,.018);
  }
  // Field pack. The battalion colours remain visible from a bird's-eye view.
  plate(k,navy,-.212,1.159,0,.192,.421,.375,.047);
  plate(k,medic?0xe9ebe0:coat,-.289,1.19,0,.111,.319,.347,.023);
  if(medic) {
    for(const [h,w] of [[.189,.068],[.068,.189]]) k.box(mark,-.351,1.196,0,.022,h,w);
  } else {
    k.box(mark,-.348,1.268,0,.02,.042,.289);
    for(const s of [-1,1]) {
      k.box(vest,-.354,1.12,s*.081,.042,.136,.135);
      k.box(edge,-.377,1.142,s*.081,.009,.03,.063);
    }
  }
  if(role==='TAC' || role==='SGT') {
    k.rod(ink,[-.26,1.31,-.158],[-.34,1.96,-.169],.012,5,.65);
    k.cylinder(mark,-.339,1.96,-.169,.015,.044,null,6);
  }
  if(gunner) for(let i=0;i<8;i++) {
    k.cylinder(0xeda738,-.363,1.286-i*.018,-.133+i*.036,.015,.074,null,6,.68);
  }
  if(role==='ING') {
    k.cylinder(0xda762a,-.338,1.168,.101,.072,.34,null,8);
    k.cylinder(ink,-.338,1.314,.101,.078,.043,null,8);
    k.cylinder(steel,-.338,1.361,.101,.036,.071,null,8);
  }

  // Balaclava, helmet shell, visor gasket, ear protection and radio boom.
  k.oval(navy,.087,1.544,0,.18,.213,.178,null,12);
  k.loft(helmet,[[1.58,.207,.199],[1.686,.203,.201],[1.758,.164,.161],[1.8,.079,.094]],12,null,[.074,0,0]);
  k.cylinder(ink,.077,1.619,0,.211,.041,null,12);
  k.oval(helmet,.157,1.662,0,.189,.032,.192,null,10);
  plate(k,ink,.23,1.561,0,.107,.144,.34,.036);
  plate(k,lens,.274,1.563,0,.046,.093,.303,.019);
  k.box(0xc3ffff,.299,1.587,-.057,.008,.01,.134);
  k.box(navy,.298,1.514,0,.029,.048,.045);
  for(const side of [-1,1]) {
    k.cylinder(ink,.035,1.545,.188*side,.087,.067,alongZ,9);
    k.cylinder(steel,.035,1.545,.223*side,.055,.021,alongZ,9);
    k.box(mark,.087,1.714,.176*side,.131,.035,.035);
  }
  k.rod(ink,[.046,1.495,.216],[.237,1.437,.121],.01);
  k.oval(ink,.243,1.433,.103,.025,.02,.037);
  if(scout) {
    for(let i=0;i<12;i++){
      const a=i/12*Math.PI*2;
      k.oval(i%2?coat:helmet,.085+.151*Math.cos(a),1.732,.16*Math.sin(a),.067,.081,.061,null,6);
    }
  }
  if(medic) {
    k.box(mark,.077,1.805,0,.165,.016,.051);
    k.box(mark,.077,1.806,0,.051,.016,.165);
  }
  if(role==='SGT') k.box(mark,.078,1.806,0,.184,.015,.047);
  return k.geometry();
}

function gunAndArms(role) {
  const [coat,vest,,,lens]=colors[role], k=new MeshKit(), end=MUZZLE.reach[role];
  const sniper=role==='SNP', mg=role==='MG', compact=end<.9;
  const y=MUZZLE.height,z=MUZZLE.lateral;
  // Both hands and forearms recoil together. Elbows sit directly below the pauldrons.
  for(const s of [-1,1]) {
    const elbow=[s===1?.108:.242,s===1?1.01:1.074,.304*s];
    const hand=s===1?[.35,1.226,z]:[compact?.494:.631,1.262,z-.052];
    k.rod(coat,[.055,1.306,.253*s],elbow,.092,8,.82);
    k.oval(vest,...elbow,.086,.093,.084,null,8);
    k.rod(coat,elbow,hand,.079,8,.75);
    k.oval(navy,...hand,.078,.083,.073,null,8);
  }
  plate(k,ink,.26,y-.017,z,.352,.111,.086,.019);
  plate(k,steel,.49,y,z,.382,.154,.117,.017);
  k.box(navy,.464,y+.084,z,.329,.024,.094);
  k.box(edge,.489,y+.029,z+.061,.201,.017,.007);
  k.box(ink,.48,y-.143,z,.094,.207,.081,[0,0,.17]);
  k.cylinder(ink,(end+.535)/2,y,z,mg?.047:.033,end-.535,alongX,9);
  k.cylinder(steel,end-.063,y,z,mg?.056:.048,.123,alongX,9);
  k.cylinder(ink,end,y,z,.035,.012,alongX,9);
  if(!compact) {
    plate(k,vest,.708,y,z,.257,.107,.109,.016);
    for(let i=0;i<5;i++) k.box(ink,.612+.042*i,y,z,.016,.122,.121);
  }
  if(sniper || role==='TAC') {
    k.box(ink,.448,y+.121,z,.143,.062,.053);
    k.cylinder(navy,.478,y+.173,z,.052,.372,alongX,9);
    k.cylinder(ink,.647,y+.173,z,.076,.106,alongX,9);
    k.cylinder(lens,.701,y+.173,z,.058,.006,alongX,9);
    for(const s of [-1,1]) k.rod(ink,[.8,y,z],[.941,1.128,z+s*.092],.014);
  } else {
    plate(k,ink,.442,y+.118,z,.122,.084,.085,.014);
    k.box(lens,.506,y+.131,z,.009,.045,.054);
    if(mg) k.cylinder(vest,.47,y-.144,z,.115,.213,alongZ,10);
  }
  return k.geometry();
}

function legSections() {
  const thigh=new MeshKit(), shin=new MeshKit();
  thigh.loft(0x35435a,[[-.39,.092,.102],[-.286,.103,.109],[-.129,.119,.109],[.048,.114,.106]],8);
  thigh.cylinder(navy,0,-.173,0,.123,.048,null,8);
  shin.loft(0x35435a,[[-.337,.076,.074],[-.174,.097,.083],[.028,.105,.094]],9);
  plate(shin,navy,.073,-.015,0,.122,.188,.164,.028);
  plate(shin,steel,.116,-.011,0,.053,.136,.138,.02);
  shin.cylinder(ink,0,-.271,0,.092,.156,null,9);
  plate(shin,0x242631,.056,-.367,0,.319,.134,.184,.038);
  plate(shin,ink,.056,-.426,0,.323,.044,.182,.014);
  return [thigh.geometry(),shin.geometry()];
}

let legs;
export function makeSpecialist(role) {
  if(!colors[role]) role='FUS';
  if(!models.has(role)) models.set(role,[torso(role),gunAndArms(role)]);
  legs??=legSections();
  const [suit,rifle]=models.get(role);
  const root=new THREE.Group(), pivot=new THREE.Group();
  root.add(pivot);
  let currentMat=normalMat;
  const body=new THREE.Mesh(suit,currentMat);
  const arms=new THREE.Mesh(rifle,currentMat);
  body.add(arms);
  pivot.add(body);
  const limbs=[-1,1].map(s=>{
    const thigh=new THREE.Mesh(legs[0],currentMat), shin=new THREE.Mesh(legs[1],currentMat);
    thigh.position.set(s*.061,.805,s*.123);
    thigh.add(shin); shin.position.y=-.372;
    pivot.add(thigh);
    return {s,thigh,shin};
  });
  return {
    root,
    muzzleOffset:new THREE.Vector3(MUZZLE.reach[role],MUZZLE.height,MUZZLE.lateral),
    updateAnim(moving,speed,down,dt,phase) {
      pivot.rotation.z=down?1.46:0;
      pivot.position.y=down?.254:0;
      const swing=moving&&!down?Math.min(.63,speed*.145):0;
      const step=Math.sin(phase), bounce=swing*.072*Math.cos(phase*2);
      body.position.y=bounce;
      body.rotation.y=swing*.096*step;
      for(const {s,thigh,shin} of limbs) {
        const bend=Math.max(0,Math.cos(phase)*s)*swing;
        thigh.rotation.z=.174+s*.125+step*s*swing+bend*.55;
        shin.rotation.z=-.348-bend*.97;
        thigh.position.y=.805+bounce;
      }
    },
    setHitFlash(hit,panic) {
      const next=hit>0?hitMat:panic?panicMat:normalMat;
      if(next===currentMat) return;
      currentMat=next;
      body.material=arms.material=next;
      for(const {thigh,shin} of limbs) thigh.material=shin.material=next;
    },
    setWeaponRecoil(kick) {
      arms.position.x=-.063*kick;
      arms.rotation.z=.03*kick;
    },
    dispose(){}
  };
}
