import * as THREE from '../../vendor/three.module.js';
import { MeshKit, seeded } from './meshKit.js';

const stone=0xefe1c5,light=0xfff5dc,gray=0xaca8a0,slate=0x34445c,ink=0x162538,
  bronze=0x567f76,gold=0xf5b136,red=0xd44134,blue=0x4172a1,teal=0x44c6c7,white=0xf3f4ea;
const pi=Math.PI;
function cranePaper(k,x,y,z){
  k.oval(gold,x,y+.06,z,.18,.13,.17,null,5);
  for(const s of [-1,1])k.rod(0xffe252,[x,y+.05,z],[x+.09,y+.4,z+.54*s],.134,3,.025);
  k.rod(gold,[x+.07,y+.1,z],[x+.54,y+.44,z],.086,3,.025);
  k.rod(gold,[x-.09,y+.09,z],[x-.35,y+.5,z],.082,3,.57);
  k.rod(gold,[x-.35,y+.5,z],[x-.53,y+.41,z],.067,3,.025);
}
function arc(k,c,x,y,z,r,from,to,thick,count=24) {
  const pos=a=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r];
  for(let i=0;i<count;i++)k.rod(c,pos(from+(to-from)*i/count),pos(from+(to-from)*(i+1)/count),thick,6);
}
function lion(k,x,z,cart=0) {
  // Cuartos traseros, caja torácica y cuello de una sola pieza.
  k.loft(stone,[[-1,.1,.14,0,.03],[-.81,.32,.4],[-.46,.39,.45],[0,.32,.38],
    [.48,.48,.58,0,-.08],[.74,.35,.42,0,-.23]],12,[pi/2,0,0],[x,1.79,z]);
  const mane=0xb9ae9d;
  k.oval(mane,x,2.1,z+.61,.59,.63,.54);
  for(let j=0;j<20;j++){
    const a=j*pi/10,s=Math.sin(a),c=Math.cos(a),u=j%2;
    k.rod(j%3?stone:gray,[x+c*.33,2.15+s*.42,z+.95],
      [x+c*(.64-u*.1),2.02+s*(.73-u*.06),z+.53-u*.16],.15,6,.12);
    k.rod(j%2?stone:mane,[x+c*.33,2.08+s*.36,z+.77],
      [x+c*.5,1.93+s*.48,z+.98],.112,6,.16);
  }
  k.loft(light,[[1.88,.18,.16],[2.1,.33,.31],[2.24,.39,.27],[2.47,.31,.25],[2.58,.15,.13]],
    12,null,[x,0,z+1]);
  k.oval(mane,x,1.955,z+1.23,.193,.105,.148);
  k.oval(light,x,2.2,z+1.24,.13,.177,.135);
  k.oval(slate,x,2.168,z+1.394,.108,.053,.058,null,8);
  for(const s of [-1,1]){
    k.oval(light,x+s*.101,2.096,z+1.31,.123,.103,.119);
    k.oval(slate,x+s*.154,2.283,z+1.246,.064,.034,.048,[0,0,.15*s]);
    k.rod(stone,[x+s*.083,2.313,z+1.28],[x+s*.294,2.397,z+1.196],.055,7,.55);
    k.oval(stone,x+s*.31,2.507,z+.91,.109,.115,.067,[0,0,-.4*s]);
    k.oval(mane,x+s*.318,2.523,z+.956,.071,.074,.042);
    for(const a of [-1,1]){
      const f=x+a*.224,p=z+s*.59,h=p+a*.14;
      k.oval(stone,f,1.78,p,.212,.377,.283);
      k.rod(stone,[f,1.74,p],[f,1.32,h-.14],.151,8,.64);
      k.rod(light,[f,1.32,h-.14],[f,1,h+.08],.107);
      for(let j=-1;j<=1;j++)k.oval(light,f+j*.087,1.044,h+.14,.077,.089,.2);
    }
    if(cart!==null)k.rod(gray,[x+s*.43,1.87,z],[(x+cart)*.5+s*.22,2.3,z-1.6],.042);
  }
  k.rod(stone,[x,1.9,z-.66],[x+.28,2.31,z-1.1],.059);
}
function statue(k,x,y,z,c,pointing=false) {
  const rim=pointing?0x3c5a54:0xc2b59b;
  if(pointing){
    for(const s of [-1,1]){
      k.rod(c,[x+s*.176,y+1,z],[x+s*.214,y+.07,z+s*.12],.154,9,.63);
      k.oval(c,x+s*.218,y+.081,z+s*.12+.1,.134,.09,.22);
    }
    k.loft(c,[[.28,.6,.34,0,-.24],[.91,.37,.31,0,-.16],[1.61,.408,.28]],
      11,null,[x,y,z]);
    k.cylinder(rim,x,y+2.212,z,.3,.144,null,11,.72);
    k.rod(c,[x-.35,y+1.54,z],[x-.46,y+1,z+.36],.125);
    k.rod(rim,[x-.47,y+1,z+.36],[x-.33,y+1.23,z+.45],.099);
    k.rod(c,[x+.28,y+1.6,z],[x+.53,y+1.73,z+1.15],.127,9,.67);
    k.rod(c,[x+.53,y+1.73,z+1.15],[x+.58,y+1.76,z+1.39],.044);
  }else{
    k.loft(c,[[.02,.58,.67,0,.49],[.27,.53,.45,0,.455],[.78,.5,.55,0,.32],
      [1,.37,.32],[1.47,.409,.29]],18,null,[x,y,z],
      (p,j,i,a)=>{p.x+=Math.cos(a*6)*.03;p.z+=Math.cos(a*7)*.043;return i%2?.94:1});
    for(const s of [-1,1]){
      k.oval(c,x+s*.263,y+.777,z+.454,.234,.236,.396);
      for(let j=-1;j<=1;j++)k.rod(c,[x+s*.29+j*.107,y+.75,z+.685],
        [x+s*.39+j*.106,y+.026,z+1.065],.074);
    }
    k.cylinder(c,x,y+2.22,z,.265,.182,null,12,1.17);
    for(let i=0;i<8;i++)k.box(c,x+.26*Math.cos(i*pi/4),y+2.36,z+.26*Math.sin(i*pi/4),.12,.2,.11);
    k.rod(c,[x-.33,y+1.57,z],[x-.573,y+1.05,z+.19],.126);
    k.rod(c,[x-.573,y+1.05,z+.19],[x-.44,y+.968,z+.479],.094);
    k.oval(c,x-.44,y+1.04,z+.54,.184,.198,.184);
    k.rod(c,[x+.35,y+1.62,z],[x+.69,y+1.35,z+.14],.128);
    k.rod(c,[x+.69,y+1.35,z+.14],[x+.66,y+1.88,z+.43],.099);
    k.rod(gray,[x+.68,y+.14,z+.38],[x+.69,y+2.52,z+.5],.043);
    k.oval(c,x+.69,y+2.58,z+.5,.094,.145,.094);
  }
  k.oval(c,x,y+1.346,z,.425,.509,.283);
  for(let j=0;j<4;j++)k.rod(j%2?rim:c,[x-.31,y+1.19-j*.055,z+.183],[x+.283,y+1.63-j*.055,z+.219],.05);
  k.cylinder(rim,x,y+1.023,z,.365,.095);
  k.cylinder(c,x,y+1.754,z,.144,.247);
  k.oval(rim,x,y+1.982,z-.095,.277,.323,.216);
  k.oval(c,x,y+1.974,z+.047,.239,.293,.225);
  k.oval(c,x,y+1.948,z+.263,.048,.077,.053);
  for(const d of [-1,1]){
    k.oval(rim,x+d*.099,y+1.997,z+.248,.055,.019,.016);
    for(let j=0;j<4;j++)k.oval(c,x+d*(.207+.027*j),y+2.104-j*.135,z-.022,.081,.099,.149);
  }
  k.oval(rim,x,y+1.859,z+.248,.069,.015,.018);
}
function cibeles(k,l,x,z) {
  for(const [h,r,c] of [[.06,5.25,gray],[.12,5.04,0x598241],[.25,4.59,gray],[.48,4.44,light],[.52,4.18,0x2a909f]]){
    k.cylinder(c,x,h/2,z,r,h,null,48);
  }
  arc(k,stone,x,.52,z,4.35,0,2*pi,.16,48);
  for(let i=0;i<58;i++){
    const a=i/58*2*pi;
    k.oval(i%4===0?red:i%7===0?gold:0x56834b,x+4.82*Math.cos(a),.18,z+4.82*Math.sin(a),.23,.14,.22);
  }
  const rng=seeded(1782);
  for(let i=0;i<50;i++) {
    const a=rng()*pi*2,r=2.6+rng()*1.34;
    arc(l,i%2?0x60b5bf:0xace5da,x,.537,z,r,a,a+.21,.017,4);
  }
  k.oval(gray,x,.64,z,1.9,.45,3.17);
  for(let i=0;i<24;i++)k.oval(i%3?stone:gray,x+rng()*3-1.5,.84,z+rng()*4.6-2.45,.42,.29,.45);
  for(const d of [-1,1]){
    lion(k,x+d*.78,z+1.33);
    k.cylinder(gray,x+d*.87,1.49,z-1.02,.71,.24,[0,0,pi/2],18);
    k.cylinder(light,x+d*1.01,1.49,z-1.02,.57,.1,[0,0,pi/2],18);
    k.cylinder(gray,x+d*1.08,1.49,z-1.02,.19,.12,[0,0,pi/2],10);
    k.rod(stone,[x+d*.75,.87,z-1.29],[x+d*.75,2.4,z-1.6],.21);
  }
  k.box(stone,x,1.67,z-1,1.77,.5,1.69);
  k.box(gray,x,2.15,z-1.72,1.63,1.1,.35);
  statue(k,x,1.91,z-.99,light);
  cranePaper(l,x+.55,.69,z+4.31);
  for(let j=0;j<18;j++){
    const a=j*pi/9,alt=j%3===0?2.16:1.04;
    const jet=t=>[x+(3.87-t*1.15)*Math.cos(a),.54+4*t*(1-t)*alt,z+(3.87-t*1.15)*Math.sin(a)];
    for(let n=0;n<12;n++)l.rod(n%4?0x86dced:0xd9fcff,jet(n/12),jet((n+1)/12),.022,5,.95);
    l.oval(white,...jet(.985),.14,.09,.16);
  }
}
function palacePortal(k,l,x,z) {
  // Fachada principal mirando a la glorieta, con la torre sobre la diagonal de la manzana.
  const a=new MeshKit(),trim=new MeshKit(),roof=0x8c8273;
  const facade=3.12;
  a.cylinder(stone,0,10.6,0,3.8,21.2,[0,pi/8,0],8);
  a.box(stone,0,8.5,facade-.51,6.6,17,1.52);
  a.box(gray,0,1.17,facade+.17,5.48,2.4,.51);
  function arch(px,py,pz,r,h,shell,glass){
    a.box(shell,px,py+h/2,pz,r*2,h,.21);
    a.cylinder(shell,px,py+h,pz,r,.21,[pi/2,0,0],20);
    a.box(glass,px,py+h/2,pz+.066,r*1.71,h,.14);
    a.cylinder(glass,px,py+h,pz+.063,r*.854,.14,[pi/2,0,0],20);
    a.box(stone,px,py+h,pz+.145,r*1.86,.079,.06);
    a.box(roof,px,py+h*.5,pz+.155,.075,h,.06);
  }
  for(const [j,r] of [2.77,2.45,2.17].entries())arch(0,.1,facade+.421+j*.15,r,3.05,j===1?gray:light,j===2?ink:stone);
  a.box(0x935633,0,1.64,facade+.886,3.51,3.103,.14);
  for(let i=-6;i<=6;i++)a.box(roof,i*.28,1.67,facade+.98,.056,3.1,.07);
  for(let j=0;j<7;j++){
    const u=j*pi/6;
    a.rod(gray,[0,3.2,facade+.94],[1.81*Math.cos(u),3.2+1.81*Math.sin(u),facade+.94],.043);
  }
  for(let i=-2;i<=2;i++){
    arch(i*1.17,7.23,facade+.39,.51,2.24,gray,slate);
    arch(i*1.17,11.31,facade+.39,.49,2.46,light,ink);
    arch(i*1.17,15.1,facade+.39,.46,1.36,light,slate);
  }
  for(const side of [-1,1]){
    for(let i=0;i<2;i++){
      const tx=side*(2.99+.46*i);
      a.cylinder(light,tx,8.27,facade+.54,.213,16.56,null,9);
      for(const ty of [.48,5,6.71,10.37,14.22,17.1])a.cylinder(gray,tx,ty,facade+.54,.258,.28,null,8);
      a.cylinder(light,tx,17.9,facade+.54,.36,2,null,7,.13);
      a.oval(gold,tx,19.05,facade+.54,.126,.166,.126);
    }
    a.rod(light,[0,8.43,facade+.795],[side*2.85,5.51,facade+.795],.181);
    a.box(roof,side*1.45,6.74,facade+.66,.12,3,.14,[0,0,side*.776]);
  }
  for(let j=0;j<3;j++){
    a.box(gray,0,.13+j*.16,facade+1.38-.23*j,5.03,.22,1.37);
  }
  a.cylinder(light,0,6.65,facade+.89,1,.16,[pi/2,0,0],8);
  a.cylinder(roof,0,6.65,facade+1,.75,.1,[pi/2,0,0],8);
  a.box(stone,0,6.66,facade+1.1,.78,1.03,.15);
  a.cylinder(light,0,6.16,facade+1.11,.38,.14,[pi/2,0,0],12);
  for(const y of [5.21,10.51,14.61,17.31]){
    a.box(gray,0,y,facade+.36,6.83,.21,.6);
    a.box(light,0,y+.141,facade+.42,7.19,.16,.75);
  }
  for(const y of [10.86,17.7,21.49]){
    for(let j=-13;j<=13;j++)a.box(stone,j*.222,y,facade+.69,.105,.63,.13);
    a.box(light,0,y+.38,facade+.69,6.16,.135,.26);
  }
  a.cylinder(light,0,22.26,0,3.7,2.13,null,8);
  a.cylinder(roof,0,23.5,0,3.81,.42,null,8);
  a.cylinder(stone,0,24.38,0,3.88,1.57,null,8,.64);
  a.cylinder(light,0,25.9,0,2.22,2.16,null,8,.4);
  for(let i=0;i<8;i++){
    const angle=i*pi/4,px=Math.cos(angle)*3.71,pz=Math.sin(angle)*3.71;
    a.cylinder(light,px,21.78,pz,.233,6.2,null,6);
    a.cylinder(stone,px,25.1,pz,.38,2.98,null,6,.11);
    a.oval(gold,px,26.67,pz,.131,.179,.131);
  }
  const clockZ=4.21;
  a.cylinder(roof,0,20.23,clockZ,1.79,.32,[pi/2,0,0],32);
  a.cylinder(slate,0,20.23,clockZ+.18,1.63,.19,[pi/2,0,0],32);
  trim.cylinder(light,0,20.23,clockZ+.291,1.5,.1,[pi/2,0,0],32);
  for(let j=0;j<60;j++){
    const u=j*pi/30;
    trim.box(slate,1.36*Math.sin(u),20.23+1.36*Math.cos(u),clockZ+.369,.06,j%5===0?.241:.079,.08,[0,0,-u]);
  }
  for(const [u,r] of [[6.7*pi/6,.78],[42*pi/30,1.18]]){
    trim.rod(ink,[0,20.23,clockZ+.427],[Math.sin(u)*r,20.23+Math.cos(u)*r,clockZ+.427],.075);
  }
  a.rod(slate,[0,26,0],[0,30,0],.06);
  // Dos franjas rojas y una central amarilla del doble de anchura.
  for(const [py,h] of [[29.72,.38],[29.15,.76],[28.58,.38]]){
    for(let j=0;j<9;j++){
      const curve=.54*j;
      a.box(h>.4?gold:red,.173+j*.34,py-.016*j,.15*Math.sin(curve),.36,h,.074,[0,-.224*Math.cos(curve),-.045]);
    }
  }
  for(const [to,from] of [[k,a],[l,trim]]){
    const geometry=from.geometry();
    to.add(geometry,0xffffff,x,0,z,1,1,1,[0,-pi/4,0]);
    geometry.dispose();
  }
}
function palace(k,l,b){
  const {cx:x,cz:z,w,d,h}=b;
  k.box(stone,x,h/2,z,w,h,d);
  k.box(slate,x,h,z,w-.6,.33,d-.6);
  for(const side of [-1,1]) {
    const face=z+side*d*.5,edge=x+side*w*.5;
    for(let i=-5;i<=5;i++){
      const delta=i*1.69;
      for(let j=0;j<4;j++){
        const y=2+j*3.23;
        for(const [c,dy,width,depth] of [[gray,0,1.3,.28],[ink,0,1.04,.36],[0x548092,.1,.76,.4],[light,-1.13,1.32,.56]]){
          const height=dy<0?.16:1.96;
          k.box(c,x+delta,y+dy,face,width,height,depth);
          k.box(c,edge,y+dy,z+delta,depth,height,width);
        }
        const f=face+side*.21,e=edge+side*.21;
        k.box(stone,x+delta,y,f,.06,2,.08);
        k.box(stone,e,y,z+delta,.08,2,.06);
        k.box(stone,x+delta,y+.42,f,1.08,.07,.08);
        k.box(stone,e,y+.42,z+delta,.08,.07,1.08);
        k.cylinder(light,x+delta,y+1.15,f,.19,.12,[pi/2,0,0],6);
        k.cylinder(light,e,y+1.15,z+delta,.19,.12,[0,0,pi/2],6);
      }
      k.cylinder(light,x+delta,h+.87,face,.31,1.9,null,6,.1);
      k.cylinder(light,edge,h+.87,z+delta,.31,1.9,null,6,.1);
    }
    for(const p of [4,7.3,10.5,13.4,14.95]){
      k.box(light,x,p,face,w,.28,.8);k.box(light,edge,p,z,.8,.28,d);
    }
    for(let j=-27;j<=27;j++){
      const shade=j%3?light:gray;
      k.box(shade,x+j*.35,14.18,face,.15,1.36,.44);
      k.box(shade,edge,14.18,z+j*.35,.44,1.36,.15);
    }
    for(let j=-2;j<=2;j++){
      k.cylinder(light,x+j*3.4+.84,7.56,face,.148,14.85,null,6);
      k.cylinder(light,edge,7.56,z+j*3.4+.84,.148,14.85,null,6);
    }
  }
  for(const [dx,dz,bh,r] of [[8.81,8.81,18,2.1],[-8.81,-8.81,18,2.1],[8,-8,17,1.72]]){
    k.cylinder(stone,x+dx,bh*.5,z+dz,r,bh,null,5);
    for(const ph of [bh-5,bh-1,bh]){
      k.cylinder(light,x+dx,ph,z+dz,r+.34,.38,null,5);
    }
    for(let i=0;i<5;i++){
      const a=i*pi*.4,px=x+dx+Math.sin(a)*r,pz=z+dz+Math.cos(a)*r;
      const b=a+pi*.2;
      k.box(slate,x+dx+Math.sin(b)*r*.81,bh-2.85,z+dz+Math.cos(b)*r*.81,1.26,2.83,.14,[0,b,0]);
      k.cylinder(light,px,(bh+1.5)*.5,pz,.23,bh+1.5,null,6);
      for(const ty of [3.6,7.2,10.63,bh-1,bh+1.4])k.cylinder(gray,px,ty,pz,.31,.32,null,6);
      k.cylinder(stone,px,bh+2.71,pz,.34,2.5,null,6,.05);
      k.oval(gold,px,bh+4,pz,.12,.21,.12);
    }
    k.cylinder(gray,x+dx,bh+1,z+dz,r,2.6,null,5,.35);
    k.cylinder(light,x+dx,bh+3,z+dz,r*.39,4,null,5,.08);
  }
  palacePortal(k,l,x-7.9,z+7.9);
}
function freight(k,b,j){
  const {cx:x,cz:z,w,h,d}=b;
  const c=[0xb84938,0x266781,0xe6882b,0x338679,0xa4312c][j%5];
  k.box(c,x,h/2,z,w,h,d);
  for(const s of [-1,1]){
    for(let a=-w/2;a<=w/2;a+=.53) k.box(c,x+a,h/2,z+s*d/2,.12,h,.15);
    for(let a=-d/2;a<=d/2;a+=.53) k.box(c,x+s*w/2,h/2,z+a,.15,h,.12);
    for(const y of [.12,h-.12])k.box(slate,x,y,z+s*d/2,w+.17,.16,.24);
    for(const t of [-1,1])k.box(gray,x+w/2*s,h/2,z+t*d/3,.13,h,.12);
  }
  for(let a=-w/2;a<=w/2;a+=.43)k.box(c,x+a,h,z,.14,.12,d);
}
export function train(k,l,x,z){
  k.box(slate,x,1.4,z,4.7,2.75,28);
  k.box(white,x,2.1,z,4.85,3,28.5);
  k.box(red,x,1.35,z,4.92,.37,28.6);
  k.box(slate,x,.46,z+14.25,4.62,.63,.36);
  k.box(ink,x,.57,z+14.57,1.29,.35,.42);
  k.box(ink,x,1.27,z+14.35,1.63,.43,.09);
  for(let i=0;i<3;i++)k.box(gray,x,1.13+.137*i,z+14.41,1.4,.034,.04);
  k.box(ink,x,2.44,z+14.28,4.25,1.38,.13);
  l.box(0x3e81ae,x,2.43,z+14.36,3.91,1.12,.07);
  k.box(slate,x,3.33,z+14.27,2.67,.43,.21);
  l.box(gold,x,3.34,z+14.4,1.86,.13,.06);
  k.box(white,x,2.44,z+14.44,.15,1.43,.08);
  for(const s of [-1,1]){
    k.rod(ink,[x+.4*s,1.87,z+14.45],[x+1.36*s,2.43,z+14.45],.031);
    k.box(ink,x+s*1.76,1.2,z+14.36,.98,.44,.11);
    l.box(0xf3513a,x+s*1.86,1.2,z+14.43,.44,.25,.07);
    l.box(0xfffba6,x+s*1.46,1.2,z+14.43,.19,.25,.07);
    k.box(slate,x+s*2.39,3.54,z,.14,.17,28.25);
    k.box(ink,x+s*2.33,.58,z,.18,.22,28);
    for(let i=-6;i<=6;i++){
      k.box(slate,x+2.44*s,2.46,z+2*i,.09,1.32,1.7);
      if(i%4===0){
        k.box(blue,x+s*2.52,1.96,z+2*i,.07,2.9,1.5);
        k.box(ink,x+s*2.57,1.96,z+2*i,.044,2.9,.075);
        for(const d of [-1,1])l.box(0x94dced,x+2.58*s,2.46,z+2*i+d*.36,.04,1.09,.5);
      }else l.box(i%3?0xffd697:0x72adcb,x+2.5*s,2.46,z+2*i,.04,1.09,1.46);
    }
  }
  for(let i=-2;i<=2;i++){
    k.box(gray,x,3.72,z+5*i,2,.29,2.6);
    for(let j=0;j<7;j++)k.box(slate,x,3.88,z+5*i-1+j*.31,1.6,.056,.12);
  }
}
function industrial(k,l,x,z,r,h){
  k.cylinder(gray,x,h/2,z,r,h,null,18);
  k.oval(white,x,h,z,r,1.35,r);
  k.cylinder(slate,x,h+1.27,z,.63,.54);
  for(const y of [.4,1,h*.5,h-.8,h])k.cylinder(y===h*.5?red:slate,x,y,z,r+.1,y===h*.5?.85:.19,null,18);
  for(const s of [-1,1])k.box(gold,x+s*.44,h/2,z+r,.08,h+1.6,.1);
  for(let y=.4;y<h+1.2;y+=.4)k.box(gold,x,y,z+r,.92,.064,.13);
  l.oval(red,x,h+1.61,z,.22,.2,.22);
}
function crane(k,x,z){
  for(const s of [-1,1])for(const a of [-1,1]){
    k.rod(gold,[x+3*s,0,z+2*a],[x+s,13,z+a],.38);
    k.rod(red,[x+3*s,0,z+2*a],[x-s,12,z+a],.14);
  }
  k.box(gold,x-3,13,z,20,.71,2);
  k.box(red,x+4,13,z,3.6,2.7,3.6);
  k.box(ink,x,14,z,2.8,2,2);
  k.rod(gold,[x,14,z],[x,19,z],.41);
  for(const d of [-12,6])k.rod(ink,[x+d,13,z],[x,19,z],.093);
  k.rod(ink,[x-10,13,z],[x-10,7,z],.04);
  k.box(gold,x-10,6.8,z,.5,.6,.51);
}
function tree(k,x,z){
  k.cylinder(0x674932,x,2,z,.2,4,null,8,.76);
  k.oval(0x285e4a,x,4.4,z,1.68,1.89,1.62);
  k.oval(0x62934d,x-.3,5.2,z,1.44,1.57,1.32);
}
function palm(k,x,z,y){
  k.cylinder(0x885631,x,y/2,z,.29,y,null,8,.63);
  for(let i=0;i<8;i++)k.cylinder(0x593926,x,y-.34*i,z,.3,.28,null,7,.65);
  k.cylinder(0x906547,x,y,z,.42,1.25,null,7,.56);
  for(let j=0;j<14;j++){
    const a=pi*.714*j,c=Math.cos(a),s=Math.sin(a);
    const col=[0x235943,0x569b54,0x89b955][j%3];
    const h=y+1.23-(j%3)*.51,r=1.09+(j%3)*.21;
    k.rod(col,[x,y,z],[x+c*r,h,z+s*r],.143,4,2.1);
    k.rod(col,[x+c*r,h,z+s*r],[x+c*2*r,h-1.11,z+s*2*r],.33,4,.045);
  }
}
function promenade(k,l){
  // La rambla sigue hacia el fondo sin entorpecer la entrada de la Lonja.
  k.box(0xc39577,-54,.04,17,31,.31,12);
  for(let j=0;j<19;j++){
    k.box(gray,-39-j*1.63,.19,17,.087,.042,12);
    if(j%2)k.box(stone,-39-j*1.63,.04,6.51,1.43,.12,.17);
  }
  for(const s of [-1,1]){
    const z=17+s*5;
    k.box(stone,-54,.27,z,31,.2,.3);
    for(let i=0;i<5;i++){
      const x=-41-i*6;
      k.box(light,x,.37,z,1.81,.5,1.91);
      k.box(0x584737,x,.64,z,1.53,.1,1.63);
      palm(k,x,z,6+(i%3)*.87);
      if(i%2!==0){
        k.rod(ink,[x-3,.12,z],[x-3,4.16,z],.081);
        l.cylinder(0xffcd6b,x-3,4.44,z,.287,.62,null,6,1.2);
        k.cylinder(ink,x-3,4.91,z,.42,.34,null,6,.17);
      }
    }
  }
  for(const z of [8.52,25.39])k.box(0xd0b890,-54,.023,z,31,.1,.143);
  for(const x of [-21.2,-32.8]){
    palm(k,x,25.8,5.9);
    k.cylinder(stone,x,.28,25.8,.93,.56);
  }
}
// Torre de Jaume I, la terminal de costa y las dos cabinas detenidas.
function cableway(k,l){
  function pylon(x,z,height) {
    const width=y=>3.16-1.54*y/height;
    k.box(gray,x,.54,z,11,.99,12);
    k.box(slate,x,1.08,z,11.3,.24,12.3);
    for(const s of [-1,1])for(const d of [-1,1]){
      for(let j=0;j<5;j++){
        const y0=j*height/5,y1=y0+height/5,r=width(y0),q=width(y1);
        const base=[x+r*s,y0,z+r*d];
        k.rod(slate,base,[x+q*s,y1,z+q*d],.219,6);
        k.rod(slate,base,[x-q*s,y1,z+q*d],.095,5);
        k.rod(slate,base,[x+q*s,y1,z-q*d],.095,5);
        k.rod(ink,base,[x-r*s,y0,z+r*d],.126,6);
        k.rod(ink,base,[x+r*s,y0,z-r*d],.126,6);
      }
    }
    for(const y of [.6*height,height]){
      const r=y===height?3.11:4.37;
      k.cylinder(slate,x,y,z,r,.57,null,8);
      k.cylinder(stone,x,y+.489,z,r*.9,.76,null,8);
      k.cylinder(ink,x,y+1.18,z,r*.84,1.03,null,8);
      k.cylinder(stone,x,y+1.83,z,r,.29,null,8);
      for(let i=0;i<8;i++){
        const a=i*pi/4;
        k.cylinder(stone,x+r*.85*Math.cos(a),y+1.09,z+r*.85*Math.sin(a),.12,1.32);
      }
    }
    k.cylinder(slate,x,height+2.94,z,.086,2.47);
    l.oval(red,x,height+4.23,z,.19,.19,.19);
  }
  pylon(-107,89,22);pylon(-74,15,16);
  const line=(u,s)=>[-107+33*u+s*.89,22-6*u-4*u*(1-u),89-74*u];
  for(const s of [-1,1]){
    for(let j=0;j<20;j++)k.rod(ink,line(j/20,s),line((j+1)/20,s),.055,5);
    k.rod(slate,line(0,s),[52+s,19,123],.055,5);
    const [x,y,z]=line(s<0?.21:.7,s);
    k.cylinder(slate,x,y-.58,z,.107,1.2);
    k.cylinder(red,x,y-1.96,z,1.14,1.79,null,8);
    k.cylinder(ink,x,y-1.82,z,1.16,.86,null,8);
    k.cylinder(stone,x,y-2.37,z,1.16,.15,null,8);
    for(let i=0;i<8;i++){
      const a=i*pi/4;
      k.cylinder(red,x+1.14*Math.sin(a),y-1.75,z+1.14*Math.cos(a),.066,1.32);
    }
  }
}
function cross(l,x,y,z){
  l.box(0xfdf6e3,x,y,z,4.9,4.9,.24);
  l.box(red,x,y,z+.17,1.5,3.94,.18);
  l.box(red,x,y,z+.19,3.94,1.5,.18);
}
function tower(k,l,x,z){
  k.cylinder(stone,x,7,z,2.45,14,null,8,.7);
  k.cylinder(slate,x,15,z,2,3,null,8,2.3);
  k.cylinder(0x2e596a,x,17.1,z,4.55,2.4,null,8,1.22);
  k.cylinder(white,x,18.55,z,5.8,.53,null,8);
  k.rod(ink,[x,18,z],[x,24,z],.15);
  l.oval(red,x,24,z,.19,.19,.19);
}
// Continuación escénica fuera del área jugable. Se combina con los dos lotes de
// la ciudad y deja libres las prolongaciones de las calles de entrada.
function cityEdge(k,l,id){
  const water=id==='puerto',rand=seeded(7169);
  k.box(0x505568,0,-.27,0,186,.3,190);
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const along=45+i*4.74;
      k.box(stone,along*s,-.043,.3,2.1,.05,.127);
      k.box(stone,0,-.044,-along,.14,.05,2.2);
      k.box(slate,s*5.7,-.02,-along,.42,.1,4.75);
    }
    for(let i=0;i<5;i++){
      const x=34+i*6;
      for(const j of [1,-1]){
        const z=11*j;
        if(!water||s>0)tree(k,s*(x+9),z);
      }
    }
    for(const z of [-38,-20,16]){
      if(water&&s<0&&z>0)continue;
      const x=55*s,h=5+rand()*5;
      k.box(0xaf8874,x,h/2,z,12,h,12);
      k.box(0x815e55,x,h,z,12.3,.52,12.3);
      for(let j=0;j<3;j++)for(let n=-2;n<=2;n++){
        const y=1.63+j*2.7;
        if(y>h-.5)continue;
        k.box(slate,x-s*6,y,z+n*2.1,.2,1.64,.94);
        k.box(stone,x-s*6,y-.83,z+n*2.1,.59,.19,1.12);
      }
    }
    if(!water)for(let i=0;i<5;i++){
      k.box(stone,s*10.15,.42,44+5*i,.53,.98,5.04);
      k.box(gold,s*10.12,.96,44+5*i,.58,.17,4.95);
    }
    k.box(0x3f4356,s*5,water?.021:-.036,56,10,.16,28);
    k.box(gold,s*.28,water?.13:.062,56,.14,.061,28);
  }
  if(!water)return;
  // Dique, bolardos y veleros a la salida del Port Vell.
  promenade(k,l);
  cableway(k,l);
  for(const s of [-1,1]){
    k.box(0x30788a,s*65,-.04,34,46,.2,13.3);
    k.box(0xbab198,s*43,.18,26.8,62,.45,.82);
    for(let i=0;i<15;i++){
      const x=s*(13+i*3.77);
      k.cylinder(ink,x,.61,26.78,.23,.7);
      k.cylinder(gold,x,1.02,26.78,.32,.14);
    }
  }
  for(let i=0;i<330;i++){
    const x=(rand()-.5)*158,z=43+rand()*68;
    if(Math.abs(x)<11)continue;
    l.box(i%7===0?0xffd48c:0x5e9fb7,x,.161,z,rand()*3+.31,.037,.089);
  }
  for(let i=0;i<10;i++){
    const x=(i-6)*12+3,z=55+rand()*15;
    if(Math.abs(x)<12)continue;
    const h=7+rand()*4;
    k.oval(i%3?white:blue,x,.36,z,4.4,.69,1.35);
    k.box(white,x+.78,1,z,3.55,.91,1.89);
    k.box(slate,x+.8,1.27,z,3.13,.53,1.99);
    k.cylinder(slate,x,h*.5+.58,z,.075,h);
    k.loft(light,[[1.81,1.68,.041,-1.69],[h*.47,1.24,.11,-1.25],[h*.9,.036,.018,-.04]],5,null,[x,0,z-.19]);
    k.loft(stone,[[1.75,1.16,.04,1.28],[h*.39,.79,.07,.87],[h*.76,.03,.017,.089]],5,null,[x,0,z+.21]);
    k.rod(slate,[x,1.32,z],[x-3.54,1.32,z],.085);
    k.box(red,x+.5,h+.5,z,.97,.45,.14);
  }
}
export function landmarks(view,k,l) {
  const w=view.world,id=w.mapId;
  if(id!=='metro')cityEdge(k,l,id);
  for(const [i,b] of w.buildings.entries()){
    const {cx:x,cz:z,w:width,h,d}=b;
    switch(b.model){
      case 'palace':palace(k,l,b);break;
      case 'fountain':cibeles(k,l,x,z);break;
      case 'container':freight(k,b,i);break;
      case 'silo':industrial(k,l,x,z,width*.46,h);break;
      case 'bunker':
        k.box(0x7d8171,x,h/2,z,width,h,d);
        k.box(ink,x,h*.64,z+d*.5,width*.75,.75,.19);
        k.box(slate,x,h,z,width+.5,.43,d+.5);
        for(let a=0;a<width;a+=.8)k.box(0x8e8761,x+a-width*.5,h+.39,z+d*.42,.73,.4,.52);
        break;
      case 'wall':
      case 'column':
        k.box(slate,x,h/2,z,width,h,d);
        for(const s of [-1,1]){
          k.box(white,x+width*.5*s,2,z,.16,3.8,d);
          k.box(red,x+width*.51*s,2.8,z,.24,.52,d);
          for(let a=-d/2+2;a<d/2;a+=4)l.box(0x81ddee,x+(width*.5+.2)*s,4,z+a,.45,.19,2.2);
        }
        break;
      case 'train':
        if(x<0)train(k,l,x,z);
        break;
    }
  }
  if(id==='metro'){
    for(const s of [-1,1]){
      for(let i=-38;i<=20;i+=5){
        k.box(ink,s*24,3,i,.6,6,.6);
        l.box(0xbc9afd,s*23.6,5.82,i,.28,.25,3);
      }
    }
    k.box(ink,0,6,-40,60,12,2);
    for(const x of [-17,-8,0,8,17]){
      const vía=Math.abs(x)===8;
      k.box(slate,x,3,-38.9,7.8,7,.4);
      k.box(0x060811,x,3,-38.6,6.65,6,.6);
      for(const s of [-1,1]){
        k.box(gray,x+s*3.48,2.86,-38.49,.28,5.72,.59);
        l.box(vía?teal:gold,x+s*3.48,3.63,-38.15,.2,.9,.16);
      }
      l.box(vía?teal:blue,x,6.22,-38.54,5.87,.13,.11);
    }
  }
  if(id==='hospital'){
    for(const x of [-26,26]) {
      cross(l,x,8,-13.1);
      k.box(white,x,3.2,-11.4,15,.36,4.7);
      for(const s of [-1,1])k.cylinder(white,x+6*s,1.6,-10,.17,3.2);
    }
  }
  if(id==='industria'){
    for(let i=0;i<3;i++){
      const x=-31+i*4;
      for(let n=0;n<9;n++){
        k.cylinder(n%2?stone:red,x,10+n*1.9,-25,1.21,1.9);
        k.cylinder(slate,x,10.94+n*1.9,-25,1.25,.1);
      }
      k.cylinder(ink,x,26.22,-25,1.29,.25,null,16);
      k.cylinder(0x101416,x,26.36,-25,.94,.07,null,16);
      for(const y of [16.4,23.2]){
        k.cylinder(slate,x,y,-25,1.74,.22,null,12);
        arc(k,gold,x,y+1,-25,1.65,0,pi*2,.056,12);
        for(let j=0;j<8;j++){
          const a=j*pi/4;
          k.cylinder(gray,x+Math.sin(a)*1.65,y+.5,-25+Math.cos(a)*1.65,.054,1);
        }
      }
      for(const side of [-.32,.32])k.box(ink,x+side,17.34,-23.63,.09,15.1,.09);
      for(let j=0;j<42;j++)k.box(gold,x,10+j*.36,-23.61,.71,.05,.083);
      l.oval(red,x,24.3,-23.39,.14,.17,.14);
    }
    for(const s of [-1,1])k.rod(gold,[13*s,4,-3],[25*s,6,-20],.31);
  }
  if(id==='puerto'){
    crane(k,33,-26);crane(k,-24,-23);
    const x=-27,z=17;
    for(let i=0;i<5;i++)k.cylinder(i%2?stone:gray,x,.1+i*.2,z,4.6-.25*i,.2,null,12);
    k.cylinder(stone,x,3,z,3.54,4.22,null,8,.77);
    for(const s of [-1,1]){
      lion(k,x+2.35*s,z+2.82,null);
      for(const a of [-1,1])k.cylinder(bronze,x+1.79*s,3.02,z+2.32*a,.42,3.4,null,10);
    }
    k.cylinder(gray,x,6.34,z,3,3,null,8,.72);
    for(const [y,r] of [[1.19,3.55],[4.92,2.94],[5.3,3.2],[7.56,2.48],[7.88,2.24]])
      k.cylinder(y===5.3?bronze:stone,x,y,z,r,.23,null,12);
    for(let j=0;j<8;j++){
      const a=pi*.25*j,dx=Math.sin(a),dz=Math.cos(a);
      k.box(0x42655d,x+dx*3.24,2.94,z+dz*3.24,1.13,2.25,.25,[0,a,0]);
      k.box(gold,x+dx*3.39,3.13,z+dz*3.39,.59,.86,.06,[0,a,0]);
      k.oval(bronze,x+dx*2.16,6.28,z+dz*2.16,.52,.79,.53);
    }
    k.cylinder(bronze,x,13,z,1.18,11,null,14,.63);
    for(const y of [8,8.5,18.3,18.7])k.cylinder(gold,x,y,z,1.46,.32);
    for(let i=0;i<14;i++){
      const a=i/7*pi,dx=Math.cos(a),dz=Math.sin(a);
      k.rod(0x36554d,[x+dx*1.15,8.35,z+dz*1.15],[x+dx*.765,18.42,z+dz*.765],.051);
      k.rod(bronze,[x+dx*.88,17.69,z+dz*.88],[x+dx*1.43,18.26,z+dz*1.43],.097);
    }
    k.cylinder(bronze,x,18.56,z,1.58,.22);
    k.cylinder(bronze,x,18.94,z,1.15,.45,null,16,.56);
    statue(k,x,19.1,z,bronze,true);
    cranePaper(l,x+2.35,2.84,z+3.45);
  }
  if(id==='cibeles'||id==='barrio'){
    for(const s of [-1,1])for(let i=0;i<5;i++){
      const z=-32+i*4;
      if(id==='cibeles'&&s>0&&z>=-20)continue;
      if(id==='cibeles')tree(k,15.6*s,z);
      else tree(k,6.5*s,z);
    }
  }
  if(id==='base'){
    for(const x of [-22,22])tower(k,l,x,-24);
    for(let j=0;j<5;j++)k.rod(slate,[28,0,17],[28+Math.sin(j*1.256)*2,16,17+Math.cos(j*1.256)*2],.14);
    k.cylinder(gray,28,16,17,1,1.6,[.9,0,0],24,3.65);
    // Aro del reflector y tres riostras hasta el alimentador.
    const dish=(r,h,a)=>[28+r*Math.cos(a),16+Math.cos(.9)*h-Math.sin(.9)*r*Math.sin(a),17+Math.sin(.9)*h+Math.cos(.9)*r*Math.sin(a)];
    for(let j=0;j<24;j++){
      const a=j*pi/12,b=a+pi/12;
      k.rod(light,dish(3.61,.81,a),dish(3.61,.81,b),.082);
      if(j%3===0)k.rod(stone,dish(.26,.86,a),dish(3.52,.86,a),.043);
      if(j%8===0)k.rod(slate,dish(3.58,.85,a),dish(0,3.3,0),.062);
    }
    k.rod(slate,dish(0,2.7,0),dish(0,3.6,0),.33,10);
    l.oval(red,...dish(0,3.73,0),.23,.23,.23);
  }
  if(id==='aeropuerto'){
    tower(k,l,-29,-14);
    k.box(0x192435,0,-.53,-197,450,.54,296);
    for(let j=0;j<74;j++){
      const a=j*pi/74,x=133*Math.cos(a),z=-78-73*Math.sin(a);
      const height=7+4*Math.sin(a*7)+3*Math.cos(a*17);
      k.box(slate,x,height*.5,z,10,height,12);
      l.box(j%3?0xffcb77:teal,x,height-1,z+6,.83,.44,.081);
    }
    k.box(0x252939,0,-.055,-94,18,.095,104);
    for(let i=0;i<30;i++){
      const z=-43.7-i*3.46;
      k.box(stone,0,.033,z,.24,.055,2.1);
      for(const s of [-1,1]){
        k.box(stone,8.63*s,.033,z,.19,.055,3.46);
        l.box(i%3?teal:gold,8.2*s,.16,z,.32,.14,.33);
      }
    }
  }
  if(id==='cordon'){
    for(const s of [-1,1]){
      k.box(stone,11*s,10,25,1.8,20,2);
      l.oval(red,11*s,20.1,25,.32,.32,.3);
      for(let i=0;i<9;i++)k.rod(white,[11*s,19-i*.8,25],[11*s,.14,4+i*2],.08);
    }
  }
}

// Cartografía pintada en la textura física del terreno. El mapa táctico usa las mismas huellas.
export function paintDistrict(view,tex) {
  const w=view.world, id=w.mapId;
  if(!w.mapDef.theme)return;
  const g=tex.map.image.getContext('2d'),glow=tex.emissiveMap.image.getContext('2d');
  const r=seeded(w.op?.index+812);
  const rect=(c,x,z,a,b)=>{g.fillStyle=c;g.fillRect(x,z,a,b)};
  const text=(s,x,z,size,color='#ffde8a')=>{
    g.fillStyle=color;g.textAlign='center';g.font='bold '+size+'px Arial';g.fillText(s,x,z);
  };
  const circle=(c,x,z,rad,width)=>{
    g.beginPath();g.arc(x,z,rad,0,Math.PI*2);g.strokeStyle=c;g.lineWidth=width;g.stroke();
  };
  for(const ctx of [g,glow]){
    const a=ctx.canvas.width/84;
    ctx.setTransform(a,0,0,a,a*42,a*42);
  }
  if(id==='cibeles'){
    for(const [rad,c,width] of [[6.5,'#515362',4],[7.6,'#d7c58c',.16],[5.5,'#fae3b2',.2]])circle(c,0,-6,rad,width);
    text('ALCALÁ',-25,2.8,1.35);text('RECOLETOS',0,-24,1.45);text('PRADO',0,8.35,1.1);
    return;
  }
  const tone=({metro:'#384460',industria:'#564d49',aeropuerto:'#505365',puerto:'#5a646e',base:'#555d53',cordon:'#414c60',hospital:'#5b676d',barrio:'#574e52'})[id];
  glow.clearRect(-42,-42,84,69);
  rect(tone,-42,-42,84,69);
  const tiles=id==='metro'?1:id==='base'?6:3;
  for(let x=-42;x<42;x+=tiles)for(let z=-42;z<27;z+=tiles){
    rect(r()<.6?'#151d271f':'#aabcd414',x,z,tiles-.034,tiles-.034);
    rect('#121c2c75',x,z,tiles,.038);rect('#121c2c75',x,z,.038,tiles);
  }
  for(const b of w.buildings) {
    const x=b.cx-b.w/2,z=b.cz-b.d/2;
    const c=id==='metro'?'#66598f':'#777885';
    rect('#1a1d2b',x-.75,z-.75,b.w+1.5,b.d+1.5);
    rect(c,x-.62,z-.62,b.w+1.24,b.d+1.24);
    rect('#262932',x-.18,z-.18,b.w+.36,b.d+.36);
  }
  if(id==='metro'){
    for(const x of [-8,8]){
      rect('#1c2335',x-2.55,-42,5.1,69);
      for(let z=-41;z<27;z+=.72)rect('#393641',x-1.6,z,3.2,.26);
      for(const s of [-1,1]){
        rect('#a4a8ba',x+s*1,-42,.185,69);
        rect('#fed059',x+s*2.9,-42,.26,69);
      }
    }
    text('ANDÉN 2',0,1,1.24);
  }else if(id==='aeropuerto'){
    rect('#303543',-9,-42,18,69);
    for(const s of [-1,1]){
      rect('#eee5ca',s*8.6,-42,.19,69);
      for(let i=1;i<=5;i++)rect('#ece8da',s*i*1.52-.5,-26,1,7);
      for(let z=-40;z<27;z+=3){
        rect('#f9ad33',s*9.25,z,.67,.34);
        glow.fillStyle='#ffae3c';glow.fillRect(s*9.25,z,.67,.34);
      }
    }
    text('09',0,-9,9,'#e7e5db');
  }else if(['hospital','barrio','cordon'].includes(id)){
    for(const a of [-1,1]){
      const x=a*(id==='cordon'?8:6.5);
      rect('#282f43',x-2.65,-41,5.3,67);
      for(let z=-40;z<26;z+=3.8)rect('#d7d1b3',x,z,.14,2);
    }
    for(let i=-16;i<=16;i+=.8)rect('#ece7d9bb',i,5.4,.48,2.2);
    if(id==='hospital'){
      circle('#e6dabb',0,-5,4,.28);
      text('H',0,-3.3,4.7,'#ebdfce');
    }
    if(id==='barrio')for(const x of [-20,20])for(let i=0;i<6;i++)rect('#d0936a',x-2,i*.2+1,4,.085);
  }else{
    for(let x=-34;x<35;x+=6)for(let z=-33;z<23;z+=8){
      rect('#fbc558a8',x,z,1.83,.12);
      rect('#fbc558a8',x,z,.12,1.83);
    }
    for(const s of [-1,1]){
      rect('#f2af38',s*8,-37,.19,62);
      for(let i=0;i<26;i++){
        g.save();g.translate(s*8,-32+i*2.2);g.rotate(s*.72);rect('#d99935',0,0,1.15,.22);g.restore();
      }
    }
    text(id==='puerto'?'MOLL 06':id==='base'?'BRAVO':'PELIGRO',0,-6,1.94);
  }
  if(id==='puerto'){
    for(const [rad,c,width] of [[6.2,'#aa8e82',4],[7.82,'#e1ccac',.26],[6.68,'#715d5f',.16],[5.6,'#e7d4be',.25]])circle(c,-27,17,rad,width);
    for(let j=0;j<32;j++){
      g.save();g.translate(-27,17);g.rotate(j*pi/16);rect('#5a4a55',4.72,-.06,3.43,.12);g.restore();
    }
    for(let i=0;i<9;i++)rect('#ecd5b8',-37.6,13+i*.94,2.35,.44);
    for(let i=0;i<19;i++)rect('#dcd1b8',-41.7+i*1.45,25.6,.72,.24);
  }
  if(id!=='metro')for(let z=0;z<24;z+=5)rect('#f3e5b3',-.17,z,.34,2.7);
  for(let i=0;i<11000;i++)rect(r()<.5?'#131a2449':'#d9cab338',r()*84-42,r()*69-42,.025+r()*.12,.07);
  for(const v of w.vehicles){
    g.save();g.translate(v.x,v.z);g.rotate(-v.rot);rect('#0c1526a6',-v.w*.54,-v.d*.48,v.w*1.2,v.d*1.07);g.restore();
  }
}
