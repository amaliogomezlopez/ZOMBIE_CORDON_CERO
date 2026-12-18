import * as THREE from '../../vendor/three.module.js';
import { MeshKit, seeded } from './meshKit.js';
import { createCanvasTexture } from './textures.js';

const ink=0x141b27, steel=0x424957, chrome=0xa9aea8, yellow=0xffbc2b;
let crateGeometry, drumGeometry, paint;

// Use one brushed-steel swatch sheet for both props. The white quarter in the
// bottom right lets unprinted parts keep the colours baked into their vertices.
function makePaint() {
  const map=createCanvasTexture(512,512,g=>{
    const rand=seeded(191);
    g.fillStyle='#fff'; g.fillRect(0,0,512,512);
    const enamel=g.createLinearGradient(0,0,0,256);
    for (const [t,color] of [[0,'#722328'],[.11,'#eb4c34'],[.47,'#d72b25'],[.87,'#a82524'],[1,'#4e1b21']]) {
      enamel.addColorStop(t,color);
    }
    g.fillStyle=enamel; g.fillRect(0,0,512,256);
    g.fillStyle='#231e26'; g.fillRect(0,101,512,54);
    g.fillStyle='#ffc132';
    for (let x=-32;x<512;x+=32) {
      g.beginPath(); g.moveTo(x,152); g.lineTo(x+15,152); g.lineTo(x+35,104); g.lineTo(x+20,104); g.fill();
    }
    for(let i=0;i<140;i++) {
      g.fillStyle=i%2?'#ffcd8370':'#531b28b3';
      g.fillRect(rand()*512,3+rand()*248,rand()*13+1,rand()*2+.7);
    }
    for(const x of [0,128,256,384,512]) {
      g.save(); g.translate(x,128); g.rotate(Math.PI/4);
      g.fillStyle='#251d24'; g.fillRect(-28,-28,56,56);
      g.fillStyle='#fff1ba'; g.fillRect(-25,-25,50,50);
      g.fillStyle='#ee4025'; g.fillRect(-21,-21,42,42);
      g.restore();
      g.save(); g.translate(x,128); g.fillStyle='#211c28'; g.beginPath();
      g.moveTo(-2,-21); g.bezierCurveTo(3,-9,-8,-10,-8,0);
      g.lineTo(-14,-7); g.bezierCurveTo(-22,18,16,24,14,-3);
      g.lineTo(9,0); g.quadraticCurveTo(11,-12,-2,-21); g.fill();
      g.fillStyle='#ffd252'; g.beginPath();
      g.moveTo(1,-6); g.quadraticCurveTo(-11,11,0,12); g.quadraticCurveTo(9,9,1,-6); g.fill();
      g.fillStyle='#211c28'; g.fillRect(-10,16,20,3); g.restore();
    }
    for (const y of [256,384]) {
      g.fillStyle='#27332e'; g.fillRect(0,y,256,128);
      g.strokeStyle='#9e9858'; g.lineWidth=4; g.strokeRect(9,y+8,238,112);
      for (let i=0;i<3;i++) {
        const x=(y===256?28:61)+i*(y===256?26:49),w=y===256?18:35;
        g.fillStyle='#ffd456'; g.fillRect(x,y+52,w,43); g.fillRect(x,y+98,w,6);
        g.beginPath(); g.moveTo(x+2,y+48); g.lineTo(x+w/2,y+21); g.lineTo(x+w-2,y+48);g.fill();
      }
      if(y===256) {
        g.font='900 48px Arial'; g.fillText('5.56',113,y+69,117);
        g.font='bold 23px monospace'; g.fillText('LOT  041',113,y+97,118);
      }
    }
  },{anisotropy:4});
  return new THREE.MeshLambertMaterial({map,vertexColors:true});
}

function useWhiteSwatch(kit) {
  for(let i=0;i<kit.uv.length;i+=2) {
    kit.uv[i]=.75;
    kit.uv[i+1]=.25;
  }
}

function stencil(kit,geometry,x,y,z,tile,rotation) {
  const uv=geometry.attributes.uv;
  const [u,v,w,h]=[[0,.505,1,.49],[.01,.26,.48,.23],[.01,.01,.48,.23]][tile];
  for(let i=0;i<uv.count;i++) {
    uv.setXY(i,u+uv.getX(i)*w,v+uv.getY(i)*h);
  }
  kit.add(geometry,0xffffff,x,y,z,1,1,1,rotation);
  geometry.dispose();
}

function buildCrate() {
  const metal=new MeshKit();
  metal.box(0x637044,0,-.045,0,.808,.399,.56);
  metal.box(0x303e38,0,-.255,0,.846,.04,.596);
  metal.box(ink,0,.146,0,.848,.032,.594);
  metal.box(0x81904e,0,.184,0,.85,.052,.6);
  metal.box(0x6a784d,0,.217,0,.795,.025,.549);
  for(const s of [-1,1]) {
    metal.box(yellow,s*.277,.231,0,.09,.014,.554);
    metal.box(ink,s*.408,-.023,0,.021,.095,.247);
    metal.box(chrome,s*.419,-.027,0,.012,.033,.179);
    metal.box(steel,s*.13,.243,-.131,.059,.055,.063);
    for(const d of [-1,1]) {
      metal.box(0x324135,s*.383,-.047,d*.264,.057,.378,.051);
      metal.box(yellow,s*.277,-.046,d*.281,.09,.38,.012);
      metal.box(ink,s*.277,.098,d*.289,.079,.161,.021);
      metal.box(chrome,s*.277,.096,d*.297,.055,.108,.006);
      metal.box(steel,s*.277,.081,d*.299,.03,.039,.002);
      metal.box(yellow,s*.277,.183,d*.297,.09,.045,.006);
    }
  }
  metal.box(ink,0,.257,-.131,.277,.036,.051);
  useWhiteSwatch(metal);
  for(const d of [-1,1]) {
    stencil(metal,new THREE.PlaneGeometry(.397,.202),0,-.057,d*.283,1,[0,d<0?Math.PI:0,0]);
  }
  stencil(metal,new THREE.PlaneGeometry(.381,.228),0,.232,.094,2,[-Math.PI/2,0,0]);
  return metal.geometry();
}

function buildBarrels() {
  const metal=new MeshKit();
  // Open hoops give each drum a rolled steel edge without hidden end caps.
  const hoop=new THREE.LatheGeometry([
    new THREE.Vector2(.327,-.035),new THREE.Vector2(.34,-.019),
    new THREE.Vector2(.34,.019),new THREE.Vector2(.327,.035),
  ],16);
  for(const y of [.332,.708]) metal.add(hoop,steel,0,y,0);
  hoop.dispose();
  const rim=new THREE.LatheGeometry([
    new THREE.Vector2(.34,.981),new THREE.Vector2(.34,1.032),
    new THREE.Vector2(.29,1.032),new THREE.Vector2(.29,.991),
  ],16);
  metal.add(rim,steel);
  rim.dispose();
  metal.cylinder(0xa32d27,0,.998,0,.301,.009,null,16);
  metal.cylinder(ink,0,.026,0,.34,.052,null,16);
  for (const d of [-1,1]) {
    metal.cylinder(ink,d*.177,1.012,.054,.072,.024,null,8);
    metal.cylinder(d===1?chrome:steel,d*.177,1.03,.054,.048,.02,null,6);
  }
  for (let j=0;j<8;j++) {
    const a=j*Math.PI/4;
    metal.cylinder(0xbd956d,Math.cos(a)*.313,1.035,Math.sin(a)*.313,.015,.009,null,5);
  }
  useWhiteSwatch(metal);
  stencil(metal,new THREE.CylinderGeometry(.328,.328,.98,16,1,true),0,.52,0,0);
  const one=metal.geometry(),group=new MeshKit();
  for(const [x,z] of [[-.52,.05],[.54,.34],[-.02,-.58]]) {
    group.add(one,0xffffff,x,0,z,1,1,1,[0,x*1.4,0]);
  }
  one.dispose();
  return group.geometry();
}

export function makeCrate(carried=false) {
  const crate=new THREE.Mesh(crateGeometry??=buildCrate(),paint??=makePaint());
  if(carried) crate.scale.set(.55/.85,.4/.55,.4/.6);
  return crate;
}

export function makeBarrels(br) {
  const barrels=new THREE.Mesh(drumGeometry??=buildBarrels(),paint??=makePaint());
  barrels.position.set(br.x,0,br.z);
  return barrels;
}
