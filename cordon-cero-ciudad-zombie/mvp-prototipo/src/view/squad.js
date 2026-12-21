import * as THREE from '../../vendor/three.module.js';
import { MUZZLE } from '../config.js';
import { MeshKit } from './meshKit.js';
import { plate, alongX, alongZ } from './arsenalStyle.js';

const navy=0x1b2537, ink=0x101524, steel=0x51677b, edge=0x90a7b0;
const colors={
  // uniforme, blindaje, casco o tocado, color de oficio, visor, piel, pantalón
  SGT:[0x5a6038,0x2e3322,0x7a1c22,0xc98f2a,0x69edca,0xc79272,0x3d4229],
  FUS:[0x8a7550,0x3c4029,0x4a4f33,0xd8c79a,0x8adcda,0xa8704c,0x5a4c36],
  TAC:[0x2f4a70,0x1a2a42,0x22364f,0x6ab8e0,0x64d1ff,0xd9ac88,0x243248],
  MG: [0x4a5360,0x272e38,0xa8401c,0xd9622a,0xffab37,0x85543a,0x353c48],
  ING:[0xa5651f,0x4f3222,0xc99620,0xe8b84a,0x7dd6ff,0xbd8660,0x403a45],
  MED:[0xc9c8b8,0x1f6660,0xd8d6c8,0xc4262b,0x72e2d9,0xa06c48,0x2c5a58],
  SNP:[0x2f5552,0x1b333a,0x2c4f4a,0x6aa8c8,0xfd4a3a,0xc08f6c,0x24403f],
  HVY:[0x565a3c,0x31352a,0x41452f,0xd9622a,0xffa030,0xa8704c,0x3a3d2c],
  PYRO:[0x8a3a20,0x2a2226,0x3a2a2a,0xe08a1c,0xffd050,0xa8704c,0x452824],
  EXO:[0x243a60,0x141f36,0x1c2c4a,0x3de8ff,0x7df9ff,0xa8704c,0x182642],
};
const REACH_FALLBACK={HVY:1.08,PYRO:1.12,EXO:1.48};
function roleReach(role) {
  return MUZZLE.reach[role] ?? REACH_FALLBACK[role] ?? 1.04;
}
const models=new Map();
function compileComicCel(shader) {
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    float light=dot(normal,normalize(vec3(-.3,.82,.4)));
    // Sombra azulada, base y luz cálida en tres tonos planos.
    vec3 tone=mix(vec3(.24,.27,.42),vec3(.78,.76,.77),smoothstep(-.04,.03,light));
    tone=mix(tone,vec3(1.26,1.17,1.),smoothstep(.62,.68,light));
    outgoingLight=min(outgoingLight,vec3(1.15))*.42+diffuseColor.rgb*tone*.8;
    // El filo cálido separa a los nuestros del verde de la horda.
    float back=smoothstep(.6,.7,1.-facing)*smoothstep(-.1,.5,normal.y+normal.x*.7);
    outgoingLight+=back*(diffuseColor.rgb*.45+vec3(.34,.2,.07));
    #include <opaque_fragment>
    gl_FragColor.a=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))>1.6 ? .05 : .5;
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

// Cabeza de unos 0,42 m. Las proporciones de tebeo se leen desde la vista táctica.
const HX=.095, HY=1.6;
// Visores encendidos: el color por encima de uno activa el resplandor.
function lit(k,draw,gain=2.2) {
  const from=k.rgb.length;
  draw();
  for(let i=from;i<k.rgb.length;i++) k.rgb[i]*=gain;
}
function face(k,skin,{beard=null,brow=0x3a2418}={}) {
  k.cylinder(skin,.05,1.43,0,.085,.12,null,10);
  k.oval(skin,HX,HY-.01,0,.163,.178,.158,null,16);
  k.oval(skin,HX+.05,HY-.09,0,.118,.085,.115,null,12);
  k.oval(skin,HX+.168,HY-.028,0,.034,.034,.03,null,8);
  for(const s of [-1,1]) {
    k.oval(0xffffff,HX+.143,HY+.022,.06*s,.025,.036,.031,null,8);
    k.oval(0x1c1a2a,HX+.162,HY+.02,.055*s,.012,.023,.017,null,8);
    k.rod(brow,[HX+.165,HY+.064,.026*s],[HX+.138,HY+.082,.098*s],.0145,6);
    k.oval(skin,HX-.01,HY-.005,.162*s,.034,.046,.024,null,8);
  }
  if(beard!==null) {
    k.oval(beard,HX+.052,HY-.105,0,.128,.083,.127,null,12);
    k.oval(skin,HX+.158,HY-.087,0,.022,.012,.038,null,8);
  } else k.rod(0x7c3b34,[HX+.158,HY-.094,-.032],[HX+.158,HY-.094,.032],.0095,5);
}
function shell(k,color,trim) {
  // Casco con ala corta, orejeras y barboquejo.
  k.loft(color,[[HY+.03,.205,.198],[HY+.1,.212,.206],[HY+.175,.182,.178],[HY+.228,.112,.11],[HY+.246,.03,.03]],18,null,[HX-.022,0,0]);
  k.cylinder(trim,HX-.022,HY+.052,0,.216,.034,null,18);
  k.oval(color,HX+.128,HY+.064,0,.115,.024,.165,[0,0,-.12],14);
  for(const s of [-1,1]) {
    plate(k,color,HX-.045,HY-.02,.182*s,.15,.15,.05,.02);
    k.rod(ink,[HX+.01,HY-.05,.172*s],[HX+.09,HY-.165,.06*s],.0135,5);
  }
}
function headset(k,mark,side=1) {
  for(const s of [-1,1]) {
    k.cylinder(ink,HX-.02,HY,.188*s,.066,.05,alongZ,12);
    k.cylinder(mark,HX-.02,HY,.217*s,.036,.014,alongZ,10);
  }
  k.rod(ink,[HX+.0,HY-.035,.205*side],[HX+.165,HY-.105,.085*side],.0115,6);
  k.oval(ink,HX+.17,HY-.107,.075*side,.02,.017,.03,null,7);
}
function goggles(k,lens,y=HY+.02) {
  k.cylinder(ink,HX-.005,y,0,.176,.04,null,16);
  plate(k,ink,HX+.142,y,0,.07,.105,.262,.03);
  plate(k,lens,HX+.168,y,0,.034,.072,.224,.016);
  k.box(0xffffff,HX+.187,y+.014,-.056,.007,.013,.07,[.35,0,0]);
}

function headgear(k,role) {
  const [coat,vest,cap,mark,lens,skin]=colors[role];
  if(role==='SGT') {
    // Boina ladeada, bigote y puro.
    face(k,skin,{brow:0x4b2c1a});
    k.oval(0x4b2c1a,HX+.0,HY+.05,0,.166,.13,.163,null,14);
    k.oval(skin,HX+.045,HY+.015,0,.14,.118,.142,null,14);
    for(const s of [-1,1]) k.rod(0x4b2c1a,[HX+.18,HY-.062,.006*s],[HX+.142,HY-.092,.09*s],.026,7,.35);
    // Parche y cicatriz.
    k.oval(ink,HX+.156,HY+.02,.058,.022,.045,.044,null,10);
    k.rod(ink,[HX+.14,HY+.045,.075],[HX+.05,HY+.12,-.135],.0085,5);
    k.rod(0x7c3b34,[HX+.152,HY+.0,-.09],[HX+.13,HY-.085,-.105],.008,5);
    k.cylinder(0x3c1014,HX-.01,HY+.112,0,.168,.045,null,16);
    k.oval(cap,HX-.03,HY+.165,.045,.225,.062,.222,[.2,0,.05],18);
    k.oval(mark,HX+.142,HY+.148,-.072,.018,.036,.032,null,8);
    k.rod(0x7b4a2a,[HX+.16,HY-.1,-.035],[HX+.262,HY-.112,-.075],.017,7);
    k.oval(0xff6a2a,HX+.266,HY-.112,-.077,.016,.018,.018,null,6);
    headset(k,mark);
  } else if(role==='FUS') {
    face(k,skin);
    shell(k,cap,vest);
    // Respirador de media cara.
    k.oval(ink,HX+.082,HY-.088,0,.115,.08,.112,null,12);
    for(const s of [-1,1]) k.cylinder(steel,HX+.15,HY-.105,.075*s,.043,.06,[0,-.7*s,-Math.PI/2],10);
    // Red de camuflaje y gafas levantadas.
    for(const [x,y,z] of [[.09,.15,.1],[-.07,.19,-.09],[-.17,.11,.05],[.03,.13,-.17],[-.1,.12,.16]]) k.oval(vest,HX-.022+x,HY+y,z,.052,.034,.05,null,8);
    plate(k,ink,HX+.142,HY+.118,0,.08,.082,.27,.024,[0,0,.42]);
    plate(k,lens,HX+.168,HY+.13,0,.04,.054,.232,.014,[0,0,.42]);
  } else if(role==='TAC') {
    face(k,skin,{brow:0x2b2230});
    k.oval(0x2b2230,HX-.03,HY+.04,0,.168,.15,.166,null,14);
    k.oval(skin,HX+.045,HY-.005,0,.132,.13,.143,null,14);
    // Gorra de operaciones y gafas de proyección.
    k.loft(cap,[[HY+.075,.19,.185],[HY+.15,.182,.178],[HY+.2,.13,.128],[HY+.212,.04,.04]],16,null,[HX-.022,0,0]);
    k.oval(cap,HX+.18,HY+.088,0,.13,.018,.135,[0,0,-.12],14);
    k.oval(mark,HX+.158,HY+.135,0,.02,.034,.045,null,8);
    plate(k,ink,HX+.15,HY+.02,0,.05,.082,.27,.02);
    k.box(lens,HX+.182,HY+.022,0,.012,.05,.236);
    headset(k,mark,-1);
  } else if(role==='MG') {
    // Pañuelo, barba y cicatriz.
    face(k,skin,{beard:0x2a1a18,brow:0x2a1a18});
    k.oval(cap,HX-.024,HY+.078,0,.178,.115,.17,null,16);
    k.cylinder(0x7a2c14,HX-.008,HY+.07,0,.174,.044,[0,0,.08],16);
    k.oval(0x7a2c14,HX-.2,HY+.05,.03,.045,.042,.045,null,8);
    k.rod(cap,[HX-.2,HY+.05,.03],[HX-.34,HY-.06,.07],.04,6,.4);
    k.rod(cap,[HX-.2,HY+.05,.03],[HX-.3,HY-.12,.0],.038,6,.4);
    // Media calavera pintada a mano.
    k.oval(0xd8cfa4,HX+.08,HY+.01,.056,.088,.1,.08,null,12);
    k.oval(ink,HX+.15,HY+.02,.062,.026,.04,.038,null,9);
    k.oval(0xffffff,HX+.174,HY+.02,.058,.006,.008,.008,null,7);
    k.rod(0xe8a083,[HX+.14,HY+.06,-.075],[HX+.142,HY-.045,-.088],.009,5);
  } else if(role==='ING') {
    face(k,skin,{brow:0x6b3b1a});
    k.oval(0x9a5222,HX-.03,HY+.03,0,.166,.14,.163,null,14);
    k.oval(skin,HX+.045,HY-.005,0,.132,.13,.143,null,14);
    k.loft(cap,[[HY+.07,.215,.208],[HY+.13,.205,.2],[HY+.2,.15,.147],[HY+.235,.05,.05]],18,null,[HX-.02,0,0]);
    k.cylinder(cap,HX+.01,HY+.075,0,.244,.024,null,18);
    k.box(0xffffff,HX-.02,HY+.225,0,.3,.026,.05);
    k.cylinder(ink,HX+.175,HY+.145,0,.044,.05,alongX,10);
    k.cylinder(0xfff4b8,HX+.203,HY+.145,0,.035,.01,alongX,10);
    goggles(k,lens);
    for(const s of [-1,1]) k.cylinder(0xe5342f,HX-.02,HY-.005,.19*s,.068,.052,alongZ,12);
  } else if(role==='MED') {
    face(k,skin,{brow:0x2c1a1c});
    // Mascarilla y coleta bajo el casco.
    k.oval(0x6fd6cc,HX+.078,HY-.085,0,.108,.078,.112,null,12);
    k.oval(0x2c1a1c,HX-.09,HY-.04,0,.1,.12,.13,null,12);
    k.rod(0x2c1a1c,[HX-.17,HY-.03,0],[HX-.3,HY-.19,.03],.062,8,.25);
    shell(k,cap,mark);
    for(const [d,h] of [[.15,.05],[.05,.15]]) k.box(mark,HX-.022,HY+.243,0,d,.02,h);
    for(const [h,w] of [[.1,.034],[.034,.1]]) k.box(mark,HX+.178,HY+.128,0,.02,h,w,[0,0,.25]);
  } else if(role==='SNP') {
    // Capucha de hojas, pañuelo y visor de un ojo.
    face(k,skin);
    k.oval(vest,HX+.062,HY-.085,0,.13,.085,.13,null,12);
    k.oval(cap,HX-.04,HY+.05,0,.2,.19,.196,null,16);
    k.oval(skin,HX+.075,HY+.02,0,.105,.062,.134,null,14);
    for(const s of [-1,1]) {
      k.oval(0xffffff,HX+.156,HY+.024,.055*s,.022,.03,.028,null,8);
      k.oval(0x1c1a2a,HX+.173,HY+.023,.051*s,.011,.02,.015,null,8);
    }
    k.cylinder(ink,HX+.185,HY+.026,.057,.05,.075,alongX,12);
    k.cylinder(lens,HX+.226,HY+.026,.057,.038,.01,alongX,12);
    for(let i=0;i<13;i++) {
      const t=i*2.4, r=.1+.075*((i*7)%5)/4;
      k.rod(i%3?coat:0x8fd0b4,[HX-.05+Math.cos(t)*r,HY+.15-r*.35,Math.sin(t)*r],[HX-.13+Math.cos(t)*r*1.9,HY+.24-r*.85,Math.sin(t)*r*1.9],.036,5,.1);
    }
  } else if(role==='HVY') {
    // Casco cerrado de artificiero con mirilla ancha.
    k.cylinder(vest,.04,1.43,0,.2,.12,null,14);
    k.loft(cap,[[HY-.16,.17,.17],[HY-.06,.225,.215],[HY+.1,.23,.22],[HY+.2,.175,.17],[HY+.25,.07,.07]],18,null,[HX-.015,0,0]);
    plate(k,ink,HX+.19,HY+.03,0,.06,.12,.33,.03);
    lit(k,()=>plate(k,lens,HX+.21,HY+.03,0,.04,.066,.285,.018));
    k.box(0xffffff,HX+.232,HY+.043,-.075,.006,.012,.085);
    k.box(mark,HX-.02,HY+.235,0,.3,.05,.06);
    for(let i=-1;i<2;i++) k.box(ink,HX+.2,HY-.082,i*.055,.03,.07,.02);
    for(const s of [-1,1]) k.cylinder(mark,HX-.02,HY+.02,.222*s,.052,.03,alongZ,12);
  } else if(role==='PYRO') {
    // Máscara antigás con dos ojos de buey encendidos.
    k.oval(cap,HX,HY+.01,0,.196,.205,.188,null,16);
    k.oval(ink,HX+.09,HY-.045,0,.12,.13,.13,null,12);
    for(const s of [-1,1]) {
      k.cylinder(ink,HX+.168,HY+.03,.076*s,.074,.06,[0,-.35*s,-Math.PI/2],14);
      lit(k,()=>k.cylinder(lens,HX+.2,HY+.03,.086*s,.054,.014,[0,-.35*s,-Math.PI/2],14));
      k.cylinder(steel,HX+.14,HY-.12,.085*s,.054,.09,[0,-.6*s,-Math.PI/2],12);
      k.cylinder(mark,HX+.18,HY-.12,.112*s,.045,.018,[0,-.6*s,-Math.PI/2],12);
    }
    k.box(mark,HX-.02,HY+.205,0,.24,.03,.05);
    k.cylinder(0x3c2f33,.03,1.43,0,.19,.09,null,14);
  } else {
    // Casco de exoesqueleto, afilado hacia atrás.
    k.cylinder(ink,.05,1.43,0,.12,.1,null,12);
    k.oval(cap,HX-.02,HY+.03,0,.205,.2,.185,null,16);
    k.oval(cap,HX-.13,HY+.09,0,.2,.105,.12,[0,0,-.3],14);
    k.oval(ink,HX+.055,HY-.01,0,.155,.15,.165,null,14);
    lit(k,()=>k.oval(lens,HX+.085,HY+.015,0,.14,.082,.15,null,16));
    k.box(mark,HX-.05,HY+.225,0,.34,.022,.035,[0,0,-.14]);
    for(const s of [-1,1]) k.rod(cap,[HX+.0,HY+.05,.18*s],[HX-.24,HY+.2,.22*s],.05,6,.1);
  }
}

function torso(role) {
  const [coat,vest,,mark,,skin,pants]=colors[role];
  const medic=role==='MED', gunner=role==='MG', scout=role==='SNP';
  const heavy=role==='HVY', pyro=role==='PYRO', exo=role==='EXO';
  const bulk=heavy?1.22:gunner?1.12:1;
  const k=new MeshKit();
  // Tronco en V con cintura ceñida.
  k.loft(coat,[[.74,.15,.178],[.88,.142,.17],[1.06,.165*bulk,.205*bulk,.006],[1.25,.188*bulk,.245*bulk,.018],[1.37,.15,.215,.035],[1.43,.1,.12,.05]],16);
  k.cylinder(0x4a3228,0,.885,0,.176,.07,null,16);
  k.box(mark,.176,.885,0,.028,.062,.085);
  // Chaleco, portacargadores y tirantes.
  plate(k,vest,.03,1.16,0,.375*bulk,.36,.43*bulk,.07,[0,0,-.05]);
  for(const s of [-1,1]) {
    k.rod(vest,[-.13,1.36,.135*s],[.15,1.35,.145*s],.052,8);
    if(!heavy) {
      plate(k,ink,.215,1.055,s*.092,.07,.17,.12,.018);
      k.box(mark,.252,1.1,s*.092,.01,.026,.1);
    }
    plate(k,0x4a3228,.0,.86,.195*s,.13,.14,.075,.02);
    // Hombro y hombrera grande con el color del oficio.
    const z=(heavy?.33:.29)*s, big=heavy?1.42:gunner?1.12:1;
    k.oval(gunner?skin:coat,.045,1.29,.262*s,.125*big,.13*big,.105*big,null,12);
    if(!gunner) {
      k.oval(heavy?vest:mark,.03,1.345,z,.145*big,.092*big,.112*big,[.42*s,0,0],14);
      k.oval(heavy?mark:vest,.03,1.318,z+.012*s,.15*big,.052*big,.118*big,[.42*s,0,0],14);
    }
    if(exo) {
      k.rod(coat,[.02,1.38,.3*s],[-.2,1.62,.42*s],.075,6,.1);
      k.rod(mark,[-.02,1.42,.33*s],[-.2,1.615,.425*s],.022,5,.3);
    }
  }
  if(role==='SGT') for(const s of [-1,1]) for(let i=0;i<3;i++)
    k.box(0x7a1d26,.03+.04*i-.04,1.385,.355*s,.018,.05,.09,[.42*s,0,.5]);
  // Pañuelo del color del oficio: referencia rápida desde arriba.
  if(!heavy && !pyro && !exo) {
    k.cylinder(mark,.052,1.425,0,.135,.075,[0,0,-.16],14,.86);
    if(role==='SGT'||scout||role==='TAC') k.rod(mark,[-.07,1.43,.05],[-.3,1.24,.12],.05,6,.5);
  }
  if(medic) for(const [h,w] of [[.17,.056],[.056,.17]]) k.box(0xffffff,.232,1.235,0,.02,h,w,[0,0,-.05]);

  // Mochila de cada especialidad.
  if(pyro) {
    for(const s of [-1,1]) {
      k.cylinder(0x7a1f1c,-.31,1.18,.12*s,.112,.44,null,14);
      k.oval(0x7a1f1c,-.31,1.4,.12*s,.112,.075,.112,null,12);
      k.oval(0x4f1416,-.31,.96,.12*s,.112,.05,.112,null,12);
      k.cylinder(0xb8861c,-.31,1.26,.12*s,.117,.075,null,14);
      k.cylinder(ink,-.31,1.49,.12*s,.034,.07,null,8);
      k.oval(steel,-.31,1.535,.12*s,.055,.018,.055,null,8);
    }
    k.rod(ink,[-.31,1.5,.12],[-.31,1.5,-.12],.022,6);
    k.rod(ink,[-.28,1.0,.14],[.2,1.06,.25],.026,7);
  } else if(exo) {
    plate(k,vest,-.29,1.2,0,.15,.42,.36,.04);
    lit(k,()=>k.oval(mark,-.375,1.25,0,.035,.1,.1,null,14));
    for(const s of [-1,1]) {
      k.box(mark,-.372,1.08,.1*s,.02,.13,.03);
      k.rod(steel,[-.3,1.02,.16*s],[-.05,.8,.24*s],.028,6);
    }
  } else if(heavy) {
    plate(k,vest,-.33,1.16,0,.2,.42,.44,.05);
    k.box(mark,-.436,1.27,0,.014,.06,.36);
    k.box(mark,-.436,1.08,0,.014,.06,.36);
    for(let i=-2;i<3;i++) {
      k.cylinder(0xffb01f,.262,1.13-.02*Math.abs(i),i*.078,.033,.13,[0,0,.12],10);
      k.oval(0xe5342f,.27,1.2-.02*Math.abs(i),i*.078,.033,.036,.033,null,8);
    }
  } else {
    const bag=medic?0xffffff:scout?vest:role==='ING'?0x8b4f28:coat;
    plate(k,bag,-.275,1.15,0,.19,.38,.34,.055);
    k.cylinder(medic?mark:0xcbb386,-.27,1.39,0,.062,.35,alongZ,12);
    if(medic) for(const [h,w] of [[.21,.07],[.07,.21]]) k.box(mark,-.374,1.17,0,.022,h,w);
    else {
      plate(k,vest,-.378,1.09,0,.06,.17,.24,.022);
      k.box(mark,-.374,1.25,0,.02,.045,.27);
    }
  }
  if(role==='TAC' || role==='SGT') {
    k.rod(ink,[-.27,1.3,-.14],[-.36,2.02,-.17],.013,6,.6);
    k.oval(mark,-.36,2.03,-.17,.026,.026,.026,null,8);
  }
  if(gunner) {
    // Cananas cruzadas sobre el pecho.
    for(const s of [-1,1]) for(let i=0;i<9;i++) {
      const t=i/8, z=s*(.17-.34*t), y=1.36-.36*t;
      k.cylinder(0xffc24a,.212+.02*Math.sin(t*Math.PI),y,z,.0165,.075,[s*.72,0,0],7,.7);
    }
  }
  if(role==='ING') {
    k.rod(0x9aa7b5,[-.36,1.0,-.13],[-.36,1.55,-.15],.026,7);
    k.box(0x9aa7b5,-.36,1.57,-.15,.05,.11,.13);
    k.box(0x9aa7b5,-.36,1.63,-.115,.05,.06,.04);k.box(0x9aa7b5,-.36,1.63,-.185,.05,.06,.04);
    k.cylinder(0xe5342f,-.36,1.2,.15,.062,.3,null,12);
    for(let i=0;i<4;i++) k.rod(i%2?0xe5342f:0x9aa7b5,[.05-.08*i,.86,.235],[.05-.08*i,.74,.245],.018,6);
    for(const y of [1.02,1.27]) k.cylinder(0xfbff9a,.0,y,0,.2,.034,null,16);
  }
  if(scout) {
    // Capa de hojas recortadas por la espalda.
    k.loft(colors.SNP[2],[[.78,.2,.27,-.12,0,.7],[1.05,.19,.27,-.07],[1.34,.15,.25,-.02],[1.44,.1,.14,.03]],16,null,[-.04,0,0],(p,j,i)=>{
      if(j===0) { p.y+=i%2?.11:-.05; }
      if(p.x>-.02) p.x=-.02;
      return i%3?1:.78;
    });
  }
  // Farol de pecho: la única luz que cada uno lleva a la calle.
  k.box(ink,.235,1.3,.13,.05,.085,.075);
  lit(k,()=>k.oval(0xffd08a,.266,1.3,.13,.018,.03,.027,null,8),2.6);
  if(medic) for(const [y,z,r] of [[1.0,-.1,.05],[1.32,-.12,.035],[.96,.07,.03]]) k.oval(0x6a1218,.205,y,z,.035,r*1.4,r,null,8);
  headgear(k,role);
  return k.geometry();
}

function gunAndArms(role,kit) {
  const [coat,vest,,mark,lens,skin]=colors[role], k=new MeshKit(), end=roleReach(role);
  const sniper=kit==='marksman'||role==='SNP'&&kit==='standard', mg=kit==='heavy'||role==='MG', heavy=role==='HVY'||kit==='launcher', pyro=role==='PYRO', exo=role==='EXO';
  const compact=end<.9;
  const y=MUZZLE.height,z=MUZZLE.lateral;
  // Both hands and forearms recoil together. Elbows sit directly below the pauldrons.
  for(const s of [-1,1]) {
    const elbow=[s===1?.108:.242,s===1?1.01:1.074,.304*s];
    const hand=s===1?[.35,1.226,z]:[compact?.494:.631,1.262,z-.052];
    // Mangas recogidas en ametrallador, ingeniería y mando.
    const bare=role==='MG', rolled=bare||role==='ING'||role==='SGT';
    k.rod(bare?skin:coat,[.055,1.306,.258*s],elbow,bare?.112:.1,10,.84);
    if(!bare) k.oval(vest,...elbow,.094,.1,.092,null,10);
    else k.oval(skin,...elbow,.092,.096,.09,null,10);
    k.rod(rolled?skin:coat,elbow,hand,bare?.1:.086,10,.72);
    const cuff=[0,1,2].map(i=>hand[i]*.8+elbow[i]*.2);
    k.rod(mark,cuff,[0,1,2].map(i=>hand[i]*.9+elbow[i]*.1),.082,10);
    k.oval(ink,...hand,.088,.09,.084,null,10);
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
    k.cylinder(0xb8861c,.54,y-.15,z,.099,.048,alongX,9);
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

const legs=new Map();
function legSections(role) {
  if(legs.has(role)) return legs.get(role);
  const [,vest,,mark,,,pants]=colors[role];
  const thigh=new MeshKit(), shin=new MeshKit();
  thigh.loft(pants,[[-.39,.096,.1,0,0,.85],[-.27,.116,.115],[-.11,.135,.122],[.055,.12,.112]],14);
  plate(thigh,vest,.02,-.2,0,.2,.12,.235,.03);
  shin.loft(pants,[[-.3,.098,.095,0,0,.85],[-.15,.116,.105],[.03,.104,.1]],14);
  // Rodillera del oficio y bota alta de suela gruesa.
  shin.oval(vest,.07,-.01,0,.075,.105,.098,null,12);
  shin.oval(mark,.098,-.005,0,.056,.068,.07,null,12);
  shin.loft(0x3c2a30,[[-.4,.12,.1,.01],[-.3,.108,.102],[-.235,.116,.11,0,0,1.15]],14);
  shin.oval(0x3c2a30,.075,-.375,0,.168,.078,.105,null,14);
  plate(shin,0x1c1622,.06,-.432,0,.335,.05,.2,.018);
  const made=[thigh.geometry(),shin.geometry()];
  legs.set(role,made);
  return made;
}

export function makeSpecialist(role,kit='standard') {
  if(!colors[role]) role='FUS';
  const key=role+'-'+kit;
  if(!models.has(key)) models.set(key,[torso(role),gunAndArms(role,kit)]);
  const limbGeo=legSections(role);
  const [suit,rifle]=models.get(key);
  const root=new THREE.Group(), pivot=new THREE.Group();
  root.add(pivot);
  let currentMat=normalMat;
  const body=new THREE.Mesh(suit,currentMat);
  const arms=new THREE.Mesh(rifle,currentMat);
  body.add(arms);
  pivot.add(body);
  const limbs=[-1,1].map(s=>{
    const thigh=new THREE.Mesh(limbGeo[0],currentMat), shin=new THREE.Mesh(limbGeo[1],currentMat);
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
