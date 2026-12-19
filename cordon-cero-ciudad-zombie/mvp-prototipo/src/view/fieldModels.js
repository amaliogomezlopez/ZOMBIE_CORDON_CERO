import * as THREE from '../../vendor/three.module.js';
import { MeshKit } from './meshKit.js';
import { train } from './landmarks.js';

const dark=0x1d2b37, steel=0x667783, light=0xeaf0df, blue=0x5bcce9,
  gold=0xffbb29, red=0xe0432e, olive=0x738a55, green=0x40f498, turn=Math.PI/2;
function road(k,l,type) {
  const body={humvee:olive,ambulance:light,engine:red,apc:0x5f7869,dozer:gold,tanker:0xd06827,bus:0xf9aa2f}[type];
  const long=type==='bus',length=long?8:type==='tanker'?6:4.7;
  k.box(dark,0,.68,0,2.2,.53,length);
  k.box(body,0,1.18,0,2.37,.7,length+.1);
  k.box(dark,0,1,length/2+.1,1.35,.49,.15);
  for(const s of [-1,1]) {
    k.box(steel,0,.65,s*(length/2+.18),2.52,.23,.27);
    l.box(0xffed94,.9*s,1.16,length/2+.1,.33,.23,.16);
    l.box(red,.86*s,1.1,-length/2-.07,.42,.19,.15);
    for(const z of [-length*.31,length*.3]){
      k.cylinder(dark,s*1.14,.55,z,.55,.44,[0,0,turn],12);
      k.cylinder(steel,s*1.38,.55,z,.29,.04,[0,0,turn],10);
      k.cylinder(dark,s*1.412,.55,z,.149,.04,[0,0,turn],8);
      k.box(body,s*1.195,1.128,z,.47,.147,1.25);
    }
  }
  for(let i=-3;i<=3;i++)k.box(steel,i*.176,1.05,length*.5+.186,.07,.29,.053);
  k.box(light,0,.65,length*.5+.332,.5,.136,.04);
  const height=long?1.85:type==='apc'?.8:type==='humvee'?.86:1.39;
  const front=length*.5-(type==='humvee'?.88:.26);
  const mid=(front-length/2+.12)*.5;
  const size=front+length/2-.12;
  if(type==='tanker'){
    k.cylinder(light,0,2.3,-1,1.06,4.2,[turn,0,0],16);
    for(const z of [-2.7,-1,.7])k.cylinder(red,0,2.3,z,1.08,.21,[turn,0,0],16);
    k.box(body,0,2,1.95,2.35,1.7,1.8);
    k.box(gold,0,2.3,-3.15,.85,.85,.08,[0,0,.785]);
  }else{
    k.box(body,0,1.49+height*.48,mid,2.28,height,size);
    k.box(steel,0,1.54+height,mid,2.39,.12,size+.12);
  }
  k.box(dark,0,1.52+height*.58,front+.04,2.14,height*.57,.12);
  k.box(0x5ca1b4,0,1.53+height*.6,front+.116,1.95,height*.42,.04);
  k.box(steel,0,1.52+height*.58,front+.14,.12,height*.54,.04);
  for(const s of [-1,1]){
    k.rod(dark,[s*1.11,1.82,front],[s*1.42,2,front+.14],.033);
    k.box(dark,s*1.42,2.1,front+.14,.168,.34,.12);
    k.box(steel,s*1.2,1.64,front-.99,.076,.086,.36);
    k.box(dark,s*1.195,1.42,front-1.29,.033,1.43,.04);
    k.rod(dark,[s*.25,1.54+height*.35,front+.175],[s*.89,1.57+height*.45,front+.17],.026);
    k.box(dark,s*1.2,.69,0,.157,.15,1.78);
  }
  if(type==='apc'||type==='humvee'){
    const top=1.6+height;
    k.cylinder(dark,0,top+.035,-.58,.65,.136,null,10);
    k.cylinder(body,0,top+.11,-.58,.58,.082,null,10);
    k.rod(dark,[-.82,top,-1.69],[-.82,top+1.49,-1.91],.032);
    k.cylinder(dark,0,1.52,-length*.5-.16,.52,.33,[turn,0,0],14);
    k.cylinder(steel,0,1.52,-length*.5-.35,.291,.06,[turn,0,0],12);
    for(const s of [-1,1]){
      for(let j=0;j<3;j++)k.box(body,s*1.23,1.36,-1.77+j*.47,.147,.48,.42);
      k.box(olive,s*1.216,1.41,front-.59,.11,.44,.98);
      k.box(light,s*1.279,1.36,front-.59,.044,.169,.48);
      k.box(light,s*1.28,1.36,front-.59,.044,.39,.17);
      k.box(dark,s*.94,.98,length*.5+.32,.1,.79,.146);
    }
    for(const y of [.83,1.23])k.box(steel,0,y,length*.5+.34,2.42,.09,.08);
    if(type==='apc')for(const s of [-1,1]){
      k.cylinder(dark,s*1.14,.55,0,.55,.44,[0,0,turn],12);
      k.cylinder(steel,s*1.38,.55,0,.29,.04,[0,0,turn],10);
      for(let j=0;j<3;j++)k.box(dark,s*1.17,2.05,-1.79+.56*j,.09,.21,.38);
      k.box(olive,s*.65,top+.17,-1.8,.89,.34,.68);
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<(long?6:type==='humvee'?2:1);i++){
      k.box(dark,1.15*s,1.5+height*.57,front-.65-i*1.24,.05,height*.61,1.14);
      k.box(0x6dacc7,1.19*s,1.5+height*.57,front-.65-i*1.24,.04,height*.42,.99);
    }
    if(type==='ambulance'){
      k.box(red,s*1.2,1.45,0,.05,.22,length);
      k.box(gold,s*1.2,1.15,0,.048,.11,length);
      k.box(red,s*.76,1.39,2.438,.72,.15,.084);
      k.box(steel,s*.5,2,-2.27,.96,1.61,.062);
      k.box(light,s*.5,2,-2.32,.88,1.56,.061);
      l.box(blue,s*.5,2.32,-2.37,.68,.43,.042);
      for(let j=0;j<4;j++)k.box(gold,s*1.225,1.05,-1.78+j*.52,.04,.22,.21);
      k.box(red,s*1.17,2.18,-.9,.05,.32,1.05);
      k.box(red,s*1.17,2.18,-.9,.05,1.05,.32);
    }
    if(type==='engine'){
      k.box(steel,1.18*s,2.11,-.86,.09,1.25,2.46);
      for(let j=0;j<5;j++)k.box(light,1.235*s,1.66+j*.22,-.86,.06,.06,2.3);
      k.rod(light,[.63*s,3.18,-2],[.63*s,3.18,1.7],.07);
    }
    if(type==='dozer'){
      k.rod(gold,[s,1.3,1],[1.3*s,.82,3.1],.13);
    }
    if(type==='ambulance'||type==='engine')l.box(s<0?blue:red,.52*s,1.78+height,1.32,.98,.21,.39);
  }
  if(type==='dozer'){
    k.box(gold,0,.9,3.17,3.55,1.58,.22,[-.3,0,0]);
    k.box(steel,0,.23,3.56,3.6,.24,.31);
  }
  if(type==='ambulance'){
    l.box(red,0,3.01,-.65,1.7,.09,.43);
    l.box(red,0,3.01,-.65,.43,.09,1.66);
  }
  if(type==='engine')for(let j=0;j<10;j++)k.box(light,0,3.19,-1.96+j*.4,1.26,.08,.08);
  if(type==='humvee')k.cylinder(olive,0,2.51,-.4,.74,.34);
}
function aircraft(k,l,heli) {
  if(heli){
    k.oval(olive,0,0,0,1.6,1.57,3.32);
    k.oval(dark,0,.36,1.48,1.54,1.19,2.12);
    k.box(olive,0,1.24,0,2.29,.89,2.01);
    k.rod(olive,[0,.36,-1],[0,1,-7],.85,10,.27);
    k.box(olive,0,1.65,-6.8,.22,2.5,1.16,[-.25,0,0]);
    k.cylinder(steel,0,1.9,0,.13,.8);
    for(const s of [-1,1]){
      k.rod(dark,[1.3*s,-1.67,-2.14],[1.3*s,-1.67,2.1],.11);
      for(const z of [-1,1])k.rod(dark,[.83*s,-.6,z],[1.3*s,-1.67,z],.085);
      k.box(olive,1.81*s,-.16,-.67,1.5,.18,1.03);
      k.cylinder(dark,2*s,-.53,-.44,.32,2.2,[turn,0,0]);
      l.oval(s>0?green:red,2.5*s,-.16,-.62,.12,.17,.19);
    }
  }else{
    k.oval(light,0,0,0,1.68,1.77,11,null,18);
    k.oval(0x264562,0,.5,8,1.18,.82,2.45);
    k.box(blue,0,2.04,-8,.42,4.22,2.1,[-.55,0,0]);
    k.box(light,0,2.86,-8.51,.45,.36,2.13,[-.55,0,0]);
    l.oval(red,0,4.26,-9.15,.095,.105,.11);
    l.oval(red,0,1.74,0,.16,.122,.15);
    k.box(light,0,1,-8.5,7.3,.33,1.82);
    for(const s of [-1,1]){
      k.box(light,s*6,-.11,-1,10.64,.35,3.87,[0,s*.24,s*.04]);
      k.box(blue,s*11.3,.46,-2.3,.21,1.3,2.32);
      for(const off of [-1,1])k.box(steel,s*6,.071,-1+1.53*off,9.95,.05,.058,[0,s*.24,s*.04]);
      for(let i=-5;i<=5;i++){
        const x=s*1.68*Math.sqrt(1-(i/11)**2-(.43/1.77)**2);
        k.box(dark,x,.43,i,.12,.43,.48);
        l.box(0xffe6ac,x+.067*s,.45,i,.03,.29,.34);
      }
      for(const x of [3.7,7.1]){
        k.cylinder(steel,s*x,-1.04,-.43,.88,3.7,[turn,0,0],12);
        k.cylinder(dark,s*x,-1.04,1.46,.75,.1,[turn,0,0],12);
        k.cylinder(blue,s*x,-1.04,.98,.92,.37,[turn,0,0],12);
        k.cylinder(dark,s*x,-1.04,-2.55,.61,.77,[turn,0,0],12,1.2);
        k.cylinder(steel,s*x,-1.04,-2.96,.28,.13,[turn,0,0],10);
        k.box(steel,s*x,-.5,-1.13,.37,1.02,2.1);
      }
      l.oval(s<0?red:green,11.36*s,.64,-2.2,.21,.23,.22);
      l.oval(0xffffca,2.08*s,.03,1.57,.32,.166,.14);
    }
  }
}
function boat(k,l){
  const hull=(color,y0,y1,r0,r1)=>k.loft(color,[
    [y0,3*r0,8.35*r0,0,.5],[y1,3*r1,8.35*r1,0,.5]
  ],28,null,[0,0,0],(p,j,i,a)=>{
    p.z=Math.max(-7.3,p.z);
    p.x*=1+.43*(1-Math.abs(Math.cos(a)));
    p.y+=.49*Math.max(0,Math.sin(a))**4;
  });
  hull(dark,-.56,.84,.83,1);
  hull(red,.84,1.29,1,1.045);
  hull(dark,1.29,1.65,1.045,1.061);
  hull(light,1.65,1.82,1.061,1.08);
  k.box(light,0,2.54,-1,5.5,1.63,10.2);
  k.box(light,0,3.9,.77,4.31,1.41,6.62);
  k.box(blue,0,4,.87,4.4,.82,6.73);
  k.box(steel,0,3.35,-1,5.88,.17,10.64);
  k.box(light,0,4.74,.77,4.8,.22,6.93);
  for(let i=-4;i<=4;i++)for(const s of [-1,1]){
    k.box(dark,s*2.79,2.59,i-1,.11,.99,.81);
    l.box(i%3?0xffd787:blue,s*2.85,2.59,i-1,.064,.75,.65);
    k.box(light,s*2.68,3.82,i-1,.058,.94,.06);
    if(i>-4)k.box(steel,s*2.2,4.08,i,.1,.84,.09);
  }
  for(const s of [-1,1]){
    k.box(dark,s*2.67,3.9,-1,.064,.09,9.21);
    k.box(light,s*2.67,4.22,-1,.084,.085,9.21);
    k.rod(steel,[s*2.67,4.22,3.5],[s*1.93,4.22,4.13],.044);
    k.box(light,s*1.64,4,4.26,.11,.88,.12);
    k.box(steel,s*2,4.99,-1,.35,.21,1.39);
    l.oval(s<0?red:green,s*2.41,4.79,2.22,.13,.16,.17);
    for(let i=0;i<5;i++){
      const x=s*(2.9-.236*i*i*.56),z=4.3+i;
      k.box(light,x,2.39,z,.076,.82,.078);
      if(i<4)k.rod(light,[x,2.77,z],[s*(2.9-.236*(i+1)**2*.56),2.77,z+1],.047);
    }
    for(let i=0;i<5;i++){
      const z=3.09-i*1.92;
      k.cylinder(dark,s*3.1,1.64,z,.384,.2,[0,0,turn],10);
      k.cylinder(steel,s*3.221,1.64,z,.196,.059,[0,0,turn],10);
    }
    k.cylinder(gold,s*1.42,5.02,.16,.26,2.6,[turn,0,0],10);
    for(const z of [-.6,.9])k.cylinder(light,s*1.42,5.02,z,.284,.29,[turn,0,0],10);
  }
  k.box(light,0,2.77,8.3,1.57,.087,.089);
  k.box(light,0,4.02,4.26,.1,.91,.12);
  k.box(steel,0,5.87,0,2.61,.12,.13);
  for(const s of [-1,1])k.rod(dark,[0,6.87,0],[s*1.66,4.81,-2.61],.035);
  k.box(light,0,6.51,0,1.33,.23,.27);
  k.cylinder(light,0,5.44,-1.62,.45,1.17);
  k.cylinder(red,0,4.24,-4,.71,2.43);
  k.cylinder(dark,0,5.36,-4,.74,.42);
  k.rod(steel,[0,4,0],[0,7,0],.09);
  l.oval(gold,0,7,0,.2,.2,.21);
}

function post(k,l,type) {
  switch(type) {
    case 'wire':
    case 'fence':
      for(let r=-2;r<=2;r+=2)k.box(steel,r,.78,0,.13,1.58,.15);
      for(let r=1;r<5;r++)k.box(steel,0,r*.31,0,4,.075,.09);
      if(type==='wire')for(let i=0;i<19;i++)k.rod(steel,[-2+i*.21,.48,-.4],[-1.8+i*.21,1.18,.4],.045);
      else {
        k.box(gold,0,1.05,0,.66,.66,.15,[0,0,.785]);
        k.box(dark,0,1.09,.1,.11,.5,.1,[0,0,-.45]);
      }
      break;
    case 'charge':
      for(let j=0;j<3;j++)for(let i=0;i<10;i++)
        l.rod(blue,[-2+i*.4,.47+j*.47+(i%2)*.24,0],[-1.6+i*.4,.47+j*.47+((i+1)%2)*.24,0],.04);
      break;
    case 'siren':
      l.box(0xfaffff,0,0,0,.96,.25,.42);
      l.box(0xe4ffff,0,0,0,1.32,.049,.043);
      break;
    case 'undercarriage':
      for(const [x,z,r] of [[-1.28,-1.8,.55],[1.28,-1.8,.55],[0,6,.47]]){
        k.cylinder(steel,x,-1.45,z,.12,.99);
        k.cylinder(dark,x,-1.88,z,r,.69,[0,0,turn]);
        for(const s of [-1,1])k.cylinder(steel,x+.35*s,-1.88,z,r*.51,.064,[0,0,turn]);
      }
      break;
    case 'wake':
      for(const s of [-1,1])for(let i=0;i<18;i++){
        const x=s*(2.12+i*.26+.44*Math.sin(i*9.67)),z=-5-i*.84;
        l.oval(i%3?0x84bccc:0xd9fcff,x,0,z,.42-.015*i,.044,.85,[0,-s*.3,0],6);
      }
      break;
    case 'light':
      k.cylinder(dark,0,.2,0,.74,.36);
      k.cylinder(steel,0,1.81,0,.12,3.56);
      k.box(dark,0,3.66,0,1.35,.76,.58,[-.3,0,0]);break;
    case 'beam':
      l.box(0xffffcc,0,3.53,-.31,1.12,.54,.15,[-.3,0,0]);break;
    case 'tower':
      for(const x of [-1.4,1.4])for(const z of [-1.4,1.4]){
        k.box(steel,x,1.68,z,.19,3.36,.18);
        k.rod(steel,[x,0,z],[-x,2.4,z],.085);
        k.rod(gold,[x,3.31,z],[z>0?-x:x,3.31,z>0?z:-z],.07);
      }
      k.box(0xa18859,0,2.33,0,3.4,.24,3.4);
      for(let i=0;i<7;i++)k.box(steel,0,.3+i*.32,1.67,1,.084,.11);
      for(const s of [-1,1])k.box(steel,s*.46,1.25,1.67,.09,2.5,.1);
      k.rod(gold,[1.4,3.31,1.4],[1.4,3.31,-1.4],.07);
      k.rod(gold,[1.4,3.31,-1.4],[-1.4,3.31,-1.4],.07);
      break;
    case 'trap':
      for(let i=-1;i<=1;i++)k.cylinder(red,i*.42,.4,0,.21,.76);
      l.box(gold,0,.68,0,1.28,.19,.41);break;
    case 'gate':
      k.box(steel,0,1,0,10.5,2,.56);
      for(let i=-4;i<=4;i++)k.box(dark,i,1.06,0,.29,2.31,.68);
      for(const y of [.5,1.81])k.box(gold,0,y,0,10.5,.25,.71);
      l.box(red,0,2.25,0,.76,.17,.48);break;
    case 'triage':
      k.box(steel,0,.48,0,1.91,.56,1.31);
      k.box(light,0,.88,0,2,.35,1.36);
      l.box(red,0,1.07,0,.4,.06,1.22);l.box(red,0,1.07,0,1.32,.06,.36);
      break;
    case 'valve':
      k.cylinder(steel,0,.67,0,.35,1.4);
      k.cylinder(red,0,1.38,0,.78,.2);
      for(let i=0;i<5;i++)k.box(gold,0,1.57,0,1.77,.16,.11,[0,i*.628,0]);
      break;
    case 'dock':
      for(const s of [-1,1]){
        k.cylinder(steel,s, .7,0,.38,1.43);
        k.cylinder(gold,s,1.25,0,.55,.31);
        k.cylinder(dark,s,.83,0,.48,.21);
      }
      k.box(0xe5e2a2,0,.86,0,2,.1,.2);break;
    case 'beacon':
      k.cylinder(dark,0,.39,0,.7,.76);
      k.cylinder(gold,0,.9,0,.58,.34);
      l.oval(0xff5d33,0,1.1,0,.45,.43,.45);break;
    case 'switch':
      k.box(steel,0,.95,0,1.45,1.91,.61);
      k.box(gold,0,1.25,.32,1.29,.94,.06);
      l.box(blue,0,1.46,.38,.84,.33,.06);
      for(const s of [-1,1])k.box(dark,s*.32,.75,.41,.13,.66,.14);break;
    case 'door':
      k.box(dark,0,1.47,0,2.52,2.94,.39);
      l.box(gold,0,1.33,.23,2,2.66,.08);
      k.box(dark,0,1.33,.29,.12,2.71,.12);break;
    case 'shelter':
      k.box(steel,0,1.3,0,3.62,2.6,2.25);
      k.box(dark,0,2.64,.26,4,.28,3.34);
      k.box(olive,0,1.23,1.13,2.52,2.41,.2);
      for(const s of [-1,1]){
        k.box(dark,s*1.33,1.23,1.16,.22,2.44,.32);
        k.box(light,s*.18,1.1,1.28,.12,.43,.09);
        l.box(0xffdd94,s*.58,1.81,1.23,.73,.49,.05);
        for(let i=0;i<5;i++)k.box(steel,s*.71,.28+i*.1,1.24,.57,.047,.05);
      }
      k.box(blue,0,2.84,1.85,1.02,1.02,.16,[0,0,.785]);
      l.box(light,0,2.84,1.95,.58,.58,.06);
      k.box(green,0,2.84,2,.48,.12,.08);
      k.box(green,0,2.84,2,.12,.48,.08);
      break;
    case 'entry':
      k.box(steel,0,1.69,0,3.94,3.4,.28);
      l.box(0xffd070,0,1.55,.14,2.89,3.14,.11);
      k.box(dark,0,3.45,.57,5,.25,1.65);
      for(const s of [-1,1]){
        k.box(dark,1.65*s,1.58,.22,.33,3.2,.39);
        l.box(0xfeffbc,1.14*s,3.29,.87,1.19,.1,.36);
        k.box(steel,2.26*s,.064,1.28,.22,.12,2.6);
      }
      break;
    case 'leaf':
      k.box(olive,0,1.56,0,1.45,3.1,.2);
      k.box(dark,0,2.05,.11,1.05,.75,.05);
      l.box(gold,0,2.05,.14,.95,.65,.05);
      for(let j=0;j<3;j++)k.box(dark,0,.42+j*.18,.12,.66,.08,.05);
      k.box(light,0,1.25,.17,.89,.09,.13);break;
    case 'rubble':
      for(let i=0;i<16;i++)k.box(i%2?steel:0xbba27c,Math.sin(i*2)*2.1,.38+(i%3)*.3,Math.cos(i)*1.1,1.61,.71,.83,[i,.1*i,i*.35]);
      break;
    case 'crate':
      k.box(olive,0,.67,0,2,1.31,1.68);
      for(const s of [-1,1])k.box(gold,s*.65,.72,0,.14,1.49,1.73);break;
    case 'flame':
      l.loft(0xff7c18,[[0,.95,.94],[1,1.1,1.01],[2,.56,.67,.23],[3.3,.32,.36,-.28],[4.4,.03,.03,.24]],9);
      for(let i=0;i<9;i++){
        const a=i*.698,h=1.64+(i%4)*.62;
        const x=Math.sin(a),z=Math.cos(a);
        l.loft(i%2?0xf94217:gold,[[0,.41,.38],[.38*h,.56,.5,x*.22,z*.22],
          [.74*h,.24,.21,x*.42-.16,z*.3],[h,.02,.02,x*.44+.21,z*.5]],6,null,[x*.69,0,z*.69]);
        l.loft(0xfff196,[[0,.21,.21],[.48,.29,.26,x*.19,z*.23],[.5*h,.02,.02,x*.31-.12,z*.31]],6,null,[x,0,z]);
      }
      break;
    case 'car':
      k.box(red,0,.85,0,2,1,4.2);k.box(dark,0,1.59,0,1.84,.77,2.68);
      for(const s of [-1,1])for(const j of [-1,1])k.cylinder(dark,s,.52,j*1.41,.48,.39,[0,0,turn]);break;
    case 'attack':
    case 'water':
      l.rod(type==='water'?blue:gold,[0,0,0],[0,-1.75,6],.085);break;
    case 'turret':
      k.cylinder(olive,0,0,0,.41,.56);
      k.box(dark,0,.12,.92,.19,.26,2);break;
    case 'rotor':
      for(let j=0;j<3;j++)k.box(dark,0,0,0,11.86,.066,.24,[0,j*Math.PI/3,0]);
      break;
    case 'flare':
      l.oval(0xffffb3,0,0,0,.32,.32,.32);
      for(let i=0;i<11;i++){
        const a=i/11*2*Math.PI;
        l.rod(i%2?gold:0xffffca,[0,0,0],[Math.cos(a)*1.21,Math.sin(a)*1.25,.18],.055);
      }
      for(let i=0;i<13;i++)l.oval(i%2?0xff6a33:gold,.17*Math.sin(i),-i*.45,0,.16-i*.01,.21,.16-i*.01);
      break;
    case 'lamp':
      l.cylinder(green,0,1.48,0,.58,.22);
      break;
  }
}
export function fieldModel(type){
  const k=new MeshKit(),l=new MeshKit();
  if(['humvee','ambulance','dozer','apc','engine','tanker','bus'].includes(type))road(k,l,type);
  else if(type==='train')train(k,l,0,0);
  else if(type==='boat')boat(k,l);
  else if(type==='plane'||type==='gunship')aircraft(k,l,type==='gunship');
  else post(k,l,type);
  const grp=new THREE.Group();
  if(k.xyz.length)grp.add(k.mesh());
  if(l.xyz.length)grp.add(l.mesh(new THREE.MeshBasicMaterial({vertexColors:true}),false));
  return grp;
}
