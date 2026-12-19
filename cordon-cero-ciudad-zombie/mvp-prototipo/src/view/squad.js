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
  HVY:[0x555c4a,0x363b30,0x3d4234,0xff6b2b,0xffb837],
  PYRO:[0x8c4228,0x2c292b,0x3a2e28,0xff991f,0xffe066],
  EXO:[0x25354f,0x192335,0x212f48,0x3de8ff,0x7df9ff],
};
const REACH_FALLBACK={HVY:1.08,PYRO:1.12,EXO:1.48};
function roleReach(role) {
  return MUZZLE.reach[role] ?? REACH_FALLBACK[role] ?? 1.04;
}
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
  const heavy=role==='HVY', pyro=role==='PYRO', exo=role==='EXO';
  const k=new MeshKit();
  k.loft(coat,[[.75,.149,.181],[.89,.155,.191],[1.16,.172,.208,.025],[1.367,.14,.223,.052],[1.414,.119,.133,.066]],10);
  plate(k,vest,.014,1.118,0,heavy?.428:.378,.452,heavy?.465:.419,heavy?.062:.054,[0,0,-.074]);
  k.cylinder(ink,0,.887,0,.201,.081,null,10);
  k.box(steel,.193,.887,0,.031,.062,.105);
  for(const s of [-1,1]) {
    k.rod(vest,[-.11,1.356,.142*s],[.159,1.346,.162*s],.054,6);
    k.box(navy,.19,1.055,s*.101,.065,.256,.142);
    k.box(steel,.229,1.146,s*.101,.015,.037,.139);
    k.oval(coat,.045,1.294,.245*s,(gunner||heavy)?.168:.125,(heavy?.158:.139),.109,null,9);
    plate(k,heavy?vest:helmet,.024,1.315,(heavy?.338:.309)*s,heavy?.245:.183,heavy?.198:.156,heavy?.135:.095,heavy?.04:.032);
    k.box(mark,.04,1.341,(heavy?.405:.358)*s,heavy?.158:.112,.028,.013);
    if(role==='SGT' || heavy) k.box(mark,.04,1.287,(heavy?.405:.358)*s,heavy?.142:.112,.028,.013);
    if(exo) {
      // Angled aerodynamic shoulder fins with cyan accent edges.
      k.box(navy,-.06,1.44,.32*s,.22,.16,.042,[s*.28,0,.22]);
      k.box(mark,-.05,1.51,.33*s,.18,.024,.048,[s*.28,0,.22]);
    }
    plate(k,vest,-.005,.893,.213*s,.148,.157,.068,.018);
  }
  // Field pack. The battalion colours remain visible from a bird's-eye view.
  plate(k,navy,-.212,1.159,0,heavy?.225:.192,.421,heavy?.425:.375,.047);
  if(pyro) {
    // Dual red-yellow pressurized fuel tanks + valves & supply hose.
    for(const s of [-1,1]) {
      k.cylinder(0xc4281f,-.325,1.19,.118*s,.108,.48,null,10);
      k.cylinder(0xffcc29,-.325,1.29,.118*s,.112,.068,null,10);
      k.cylinder(0xffcc29,-.325,1.06,.118*s,.112,.052,null,10);
      k.oval(0xc4281f,-.325,1.43,.118*s,.107,.068,.107,null,9);
      k.cylinder(ink,-.325,1.49,.118*s,.038,.06,null,8);
      k.box(steel,-.325,1.53,.118*s,.068,.026,.026);
    }
    k.rod(ink,[-.325,1.50,.118],[-.325,1.50,-.118],.022,6);
    k.rod(ink,[-.29,1.01,.13],[.18,1.08,.24],.024,6);
    // Heavy heat-shield collar.
    k.cylinder(0x2c292b,.02,1.43,0,.21,.075,null,10);
  } else if(exo) {
    // Glowing cyan capacitor pack with twin cooling fins.
    plate(k,vest,-.305,1.20,0,.135,.375,.355,.028);
    k.box(mark,-.378,1.21,0,.028,.275,.075);
    for(const s of [-1,1]) {
      k.box(navy,-.34,1.25,.21*s,.15,.31,.036,[0,s*.16,0]);
      k.box(mark,-.39,1.25,.22*s,.024,.23,.014);
    }
    k.rod(mark,[-.24,1.39,.13],[-.18,1.62,.15],.014,6);
  } else if(heavy) {
    // Thick armored drum-ammo crate + grenade bandolier.
    plate(k,vest,-.315,1.18,0,.15,.36,.40,.03);
    k.box(mark,-.395,1.28,0,.022,.055,.32);
    for(let i=0;i<5;i++) {
      const s=i-2;
      k.cylinder(0xffa928,.22,1.16-.025*Math.abs(s),s*.068,.028,.11,[0,0,.25],7);
      k.cylinder(0x363b30,.22,1.16-.025*Math.abs(s),s*.068,.031,.035,[0,0,.25],7);
    }
  } else {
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
  plate(k,ink,.23,1.561,0,.107,exo?.195:.144,exo?.365:.34,.036);
  plate(k,lens,.274,1.563,0,.046,exo?.145:.093,exo?.335:.303,.019);
  k.box(exo?0xc8ffff:0xc3ffff,.299,1.587,-.057,.008,.01,.134);
  if(pyro) {
    // Respirator filter canister under visor.
    k.cylinder(ink,.295,1.465,0,.058,.085,alongX,8);
    k.cylinder(mark,.342,1.465,0,.048,.018,alongX,8);
  } else {
    k.box(navy,.298,1.514,0,.029,.048,.045);
  }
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
  if(exo) {
    // Sleek angled crest ridge on EXO helmet.
    k.box(mark,.075,1.81,0,.22,.024,.032);
    k.box(navy,.01,1.79,0,.18,.04,.11);
  }
  if(heavy) k.box(mark,.09,1.815,0,.19,.028,.12);
  if(medic) {
    k.box(mark,.077,1.805,0,.165,.016,.051);
    k.box(mark,.077,1.806,0,.051,.016,.165);
  }
  if(role==='SGT') k.box(mark,.078,1.806,0,.184,.015,.047);
  return k.geometry();
}

function gunAndArms(role,kit) {
  const [coat,vest,,mark,lens]=colors[role], k=new MeshKit(), end=roleReach(role);
  const sniper=kit==='marksman'||role==='SNP'&&kit==='standard', mg=kit==='heavy'||role==='MG', heavy=role==='HVY'||kit==='launcher', pyro=role==='PYRO', exo=role==='EXO';
  const compact=end<.9;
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
  if(heavy) {
    // Chunky drum-fed auto-shotgun / grenade launcher.
    plate(k,ink,.28,y-.01,z,.38,.15,.11,.02);
    plate(k,steel,.54,y+.01,z,.42,.18,.145,.022);
    k.cylinder(vest,.56,y-.14,z,.145,.21,alongX,10);
    k.cylinder(mark,.56,y-.14,z,.15,.04,alongX,10);
    k.cylinder(ink,(end+.56)/2,y+.01,z,.078,end-.56,alongX,10);
    k.cylinder(steel,end-.06,y+.01,z,.092,.14,alongX,10);
    k.cylinder(ink,end,y+.01,z,.066,.02,alongX,10);
    k.box(mark,.52,y+.125,z,.24,.03,.07);
    k.box(lens,.64,y+.135,z,.012,.048,.062);
  } else if(pyro) {
    // Wide-nozzle industrial flamethrower with underslung fuel tank & pilot prongs.
    plate(k,ink,.30,y-.02,z,.42,.125,.10,.018);
    plate(k,steel,.56,y,z,.34,.145,.12,.018);
    k.cylinder(0xc4281f,.54,y-.15,z,.095,.36,alongX,9);
    k.cylinder(0xffcc29,.54,y-.15,z,.099,.048,alongX,9);
    k.cylinder(ink,(end+.52)/2,y,z,.056,end-.52,alongX,10);
    k.cylinder(0x3a2e28,end-.10,y,z,.086,.21,alongX,10,1.25);
    k.cylinder(mark,end-.03,y,z,.074,.05,alongX,10);
    k.oval(0xff8c1a,end+.04,y-.02,z,.026,.026,.026,null,6);
    for(const s of [-1,1]) k.rod(steel,[end-.16,y+.065,z+s*.055],[end+.04,y+.025,z+s*.042],.012,5);
    k.box(mark,.48,y+.09,z,.22,.028,.085);
  } else if(exo) {
    // Sleek long dual-rail glowing cyan antimaterial railgun.
    plate(k,navy,.30,y-.01,z,.40,.13,.098,.018);
    plate(k,vest,.56,y,z,.36,.16,.122,.018);
    k.box(mark,.56,y,z,.38,.04,.07);
    // Upper and lower dual magnetic rails enclosing glowing cyan core strip.
    const rLen=end-.56, rMid=(end+.56)/2;
    k.box(steel,rMid,y+.056,z,rLen,.032,.064);
    k.box(steel,rMid,y-.056,z,rLen,.032,.064);
    k.box(lens,rMid-.02,y,z,rLen-.06,.026,.026);
    for(let i=0;i<5;i++) {
      const rx=.68+i*(rLen-.22)/4;
      k.box(navy,rx,y,z,.034,.15,.092);
    }
    k.box(steel,end-.04,y,z,.12,.145,.088);
    k.box(ink,.48,y+.125,z,.18,.064,.056);
    k.cylinder(navy,.52,y+.178,z,.054,.41,alongX,9);
    k.cylinder(lens,.73,y+.178,z,.058,.012,alongX,9);
    for(const s of [-1,1]) k.rod(ink,[.86,y-.06,z],[1.01,1.12,z+s*.105],.014);
  } else {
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
    if(kit==='silent')k.cylinder(ink,end-.08,y,z,.067,.21,alongX,10);
    if(kit==='shotgun'){
      k.cylinder(steel,end-.127,y-.063,z,.036,.25,alongX,9);
      k.box(0xa5663b,end-.232,y-.059,z,.19,.085,.131);
    }
    if(kit==='fire'||kit==='armor')k.box(kit==='fire'?0xff591e:0x79cbff,.467,y-.148,z,.118,.074,.101);
    if(sniper || role==='TAC'&&kit==='standard') {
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
export function makeSpecialist(role,kit='standard') {
  if(!colors[role]) role='FUS';
  const key=role+'-'+kit;
  if(!models.has(key)) models.set(key,[torso(role),gunAndArms(role,kit)]);
  legs??=legSections();
  const [suit,rifle]=models.get(key);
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
  let currentKick=0, armsBaseX=0, armsBaseY=0, armsBaseRotZ=0, struggleTime=0;
  const shoulderX=.055, shoulderY=1.306;
  function applyRecoil() {
    arms.position.x=armsBaseX-.063*currentKick*Math.cos(armsBaseRotZ);
    arms.position.y=armsBaseY-.063*currentKick*Math.sin(armsBaseRotZ);
    arms.rotation.z=armsBaseRotZ+.03*currentKick;
  }
  function alignArmsHorizontal(totalTilt) {
    const a=-totalTilt, ca=Math.cos(a), sa=Math.sin(a);
    armsBaseX=shoulderX-(shoulderX*ca-shoulderY*sa);
    armsBaseY=shoulderY-(shoulderX*sa+shoulderY*ca);
    armsBaseRotZ=a;
  }
  return {
    root,
    muzzleOffset:new THREE.Vector3(roleReach(role),MUZZLE.height,MUZZLE.lateral),
    updateAnim(moving,speed,down,dt,phase,posture='stand',isPinned=false) {
      const swing=moving&&!down?Math.min(.63,speed*.145):0;
      const step=Math.sin(phase), bounce=swing*.072*Math.cos(phase*2);
      if(down && isPinned) {
        struggleTime += dt > 0 ? dt : 0;
        const t = struggleTime * 11.5 + phase * 0.35;
        const squirm = Math.sin(t);
        const flail = Math.sin(t * 1.43 + 0.8);
        const tremor = Math.sin(t * 3.7) * 0.032;
        pivot.position.set(Math.sin(t * 1.9) * 0.035, 0.27 + Math.abs(Math.sin(t * 0.9)) * 0.05, squirm * 0.09);
        pivot.rotation.set(squirm * 0.24 + tremor, Math.sin(t * 0.85) * 0.18, 1.46 - Math.abs(squirm) * 0.08);
        body.position.y = Math.abs(flail) * 0.035;
        body.rotation.set(flail * 0.18 + tremor, squirm * 0.26, -0.06 + Math.sin(t * 1.7) * 0.10);
        // Defensive arm flail pushing up off the biting zombie, anchored at the shoulders.
        const pushZ = 0.12 + flail * 0.22;
        alignArmsHorizontal(-pushZ);
        armsBaseX += 0.09 + Math.abs(flail) * 0.06;
        arms.position.z = squirm * 0.04;
        arms.rotation.x = flail * 0.30 + tremor * 1.5;
        arms.rotation.y = squirm * 0.28;
        for(const {s,thigh,shin} of limbs) {
          const kick = Math.sin(t * 1.25 + (s > 0 ? 0 : 2.1));
          thigh.rotation.z = 0.28 + s * 0.22 + kick * 0.34;
          shin.rotation.z = -0.52 - Math.max(0, kick) * 0.42;
          thigh.position.y = 0.805;
        }
      } else if(down) {
        pivot.position.set(0,.254,0);
        pivot.rotation.set(0,0,1.46);
        body.position.y=0;
        body.rotation.set(0,0,0);
        armsBaseX=0; armsBaseY=0; armsBaseRotZ=0;
        arms.position.z=0; arms.rotation.x=0; arms.rotation.y=0;
        for(const {s,thigh,shin} of limbs) {
          thigh.rotation.z=.174+s*.125;
          shin.rotation.z=-.348;
          thigh.position.y=.805;
        }
      } else if(posture==='prone') {
        const crawlBounce=moving?.015*Math.cos(phase*2):0;
        pivot.rotation.set(0,0,-1.36);
        pivot.position.set(-.58,.18+(moving?.018*Math.abs(step):0),0);
        body.position.y=crawlBounce;
        body.rotation.set(0,moving?.08*step:0,.12);
        alignArmsHorizontal(pivot.rotation.z+body.rotation.z);
        arms.position.z=0; arms.rotation.x=0; arms.rotation.y=0;
        for(const {s,thigh,shin} of limbs) {
          thigh.rotation.z=.08+(moving?.16*step*s:s*.06);
          shin.rotation.z=-.18-(moving?.24*Math.max(0,step*s):0);
          thigh.position.y=.805+crawlBounce;
        }
      } else if(posture==='crouch') {
        const moveCrouch=moving&&swing>.05;
        pivot.rotation.set(0,0,0);
        pivot.position.set(0,moveCrouch?-.21+bounce*.5:-.31,0);
        body.position.y=moveCrouch?bounce*.45:0;
        body.rotation.set(0,moveCrouch?swing*.08*step:0,moveCrouch?-.16:-.14);
        alignArmsHorizontal(body.rotation.z);
        arms.position.z=0; arms.rotation.x=0; arms.rotation.y=0;
        for(const {s,thigh,shin} of limbs) {
          if(moveCrouch) {
            const bend=Math.max(0,Math.cos(phase)*s)*swing;
            thigh.rotation.z=1.0+step*s*swing*.8+bend*.35;
            shin.rotation.z=-1.25-bend*.45;
            thigh.position.y=.805+bounce*.45;
          } else if(s===1) {
            thigh.rotation.z=1.38;
            shin.rotation.z=-1.38;
            thigh.position.y=.805;
          } else {
            thigh.rotation.z=.08;
            shin.rotation.z=-1.55;
            thigh.position.y=.805;
          }
        }
      } else {
        pivot.rotation.set(0,0,0);
        pivot.position.set(0,0,0);
        body.position.y=bounce;
        body.rotation.set(0,swing*.096*step,0);
        armsBaseX=0; armsBaseY=0; armsBaseRotZ=0;
        arms.position.z=0; arms.rotation.x=0; arms.rotation.y=0;
        for(const {s,thigh,shin} of limbs) {
          const bend=Math.max(0,Math.cos(phase)*s)*swing;
          thigh.rotation.z=.174+s*.125+step*s*swing+bend*.55;
          shin.rotation.z=-.348-bend*.97;
          thigh.position.y=.805+bounce;
        }
      }
      applyRecoil();
    },
    setHitFlash(hit,panic) {
      const next=hit>0?hitMat:panic?panicMat:normalMat;
      if(next===currentMat) return;
      currentMat=next;
      body.material=arms.material=next;
      for(const {thigh,shin} of limbs) thigh.material=shin.material=next;
    },
    setWeaponRecoil(kick) {
      currentKick=kick;
      applyRecoil();
    },
    dispose(){}
  };
}
