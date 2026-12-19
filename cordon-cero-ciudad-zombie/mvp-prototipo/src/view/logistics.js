import * as THREE from '../../vendor/three.module.js';
import { MeshKit, seeded } from './meshKit.js';
import { createCanvasTexture } from './textures.js';
import { flashMaterial } from './arsenalStyle.js';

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

// ==================== PROXIMITY MINES, AVISPA DRONE & FIELD HOSPITAL ====================

let mineClusterGeo, mineLedGeo, mineClusterMat;
let droneBodyGeo, droneRotorGeo, droneBodyMat, droneConeGeo, droneConeTex, dronePoolGeo, dronePoolTex;
let medbayBodyGeo, medbayBodyMat, medbayCrossGeo, medbayCrossMat, medbayRingGeo, medbayRingTex, medbayBeaconGeo;

function ensureMineAssets() {
  if (mineClusterGeo) return;
  const k = new MeshKit();
  const spots = [[-0.25, 0.14, 0.3], [0.26, 0.11, -0.4], [-0.02, -0.24, 0.9]];
  // Subtle contact disc keeping the cluster anchored on wet asphalt
  k.cylinder(ink, 0, 0.008, 0, 0.56, 0.014, null, 8);
  for (let i = 0; i < spots.length; i++) {
    const [mx, mz, rot] = spots[i];
    const bodyCol = i === 1 ? 0x2b333f : 0x5c6942;
    k.cylinder(ink, mx, 0.032, mz, 0.215, 0.056, [0, rot, 0], 6);
    k.cylinder(bodyCol, mx, 0.044, mz, 0.19, 0.048, [0, rot, 0], 6);
    k.cylinder(0x303844, mx, 0.072, mz, 0.11, 0.022, [0, rot, 0], 6);
    k.cylinder(0x7c8a96, mx, 0.086, mz, 0.05, 0.016, null, 6);
    // Crisp yellow hazard lug ticks around each mine rim
    for (let j = 0; j < 3; j++) {
      const a = rot + (j * Math.PI * 2) / 3;
      k.box(yellow, mx + Math.cos(a) * 0.145, 0.068, mz + Math.sin(a) * 0.145, 0.052, 0.016, 0.026, [0, -a, 0]);
    }
  }
  mineClusterGeo = k.geometry();
  mineClusterMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mineLedGeo = new THREE.SphereGeometry(0.046, 8, 6);
}

export function buildMineMesh() {
  ensureMineAssets();
  const grp = new THREE.Group();
  const base = new THREE.Mesh(mineClusterGeo, mineClusterMat);
  base.receiveShadow = true;
  grp.add(base);
  const ledMat = new THREE.MeshBasicMaterial({
    color: 0xff2b22,
    transparent: true,
    opacity: 1,
    toneMapped: false,
  });
  const led = new THREE.Mesh(mineLedGeo, ledMat);
  led.position.set(-0.02, 0.105, -0.24);
  grp.add(led);
  return {
    grp,
    led,
    dispose() {
      ledMat.dispose();
    },
  };
}

function ensureDroneAssets() {
  if (droneBodyGeo) return;
  const k = new MeshKit();
  const darkHull = 0x1e2632, armor = 0x2f3c4c, cyan = 0x2ee8ff, slate = 0x4c5d70;
  // Armored faceted charcoal/cyan central fuselage facing +X local.
  k.box(ink, 0, 0.01, 0, 0.72, 0.18, 0.44);
  k.box(armor, 0, 0.04, 0, 0.64, 0.14, 0.36);
  k.box(darkHull, -0.08, 0.12, 0, 0.46, 0.075, 0.28);
  k.box(cyan, 0.06, 0.135, 0, 0.28, 0.026, 0.26);
  // Slanted sensor nose & cyan optical lens
  k.box(ink, 0.36, -0.01, 0, 0.18, 0.12, 0.24, [0, 0, -0.25]);
  k.oval(cyan, 0.45, -0.015, 0, 0.045, 0.045, 0.055, null, 8);
  // Underslung rapid MG gimbal pointing +X
  k.box(ink, 0.08, -0.14, 0, 0.22, 0.12, 0.16);
  k.cylinder(steel, 0.02, -0.22, 0, 0.07, 0.11, [Math.PI / 2, 0, 0], 8);
  k.cylinder(ink, 0.40, -0.17, 0, 0.032, 0.56, [0, 0, -Math.PI / 2], 7);
  k.cylinder(cyan, 0.66, -0.17, 0, 0.036, 0.06, [0, 0, -Math.PI / 2], 7);
  // 4 swept quadcopter struts & brushless motor housings with protective bumper arcs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const mx = sx * 0.50, mz = sz * 0.50;
      k.rod(darkHull, [sx * 0.22, 0.02, sz * 0.14], [mx, 0.05, mz], 0.044, 6);
      k.cylinder(ink, mx, 0.055, mz, 0.105, 0.10, null, 8);
      k.cylinder(slate, mx, 0.095, mz, 0.075, 0.04, null, 8);
      k.box(cyan, sx * 0.37, 0.068, sz * 0.33, 0.14, 0.024, 0.048, [0, -Math.sign(sx * sz) * 0.785, 0]);
      // Sleek outer guard ring
      const guard = new THREE.TorusGeometry(0.28, 0.02, 5, 14);
      k.add(guard, darkHull, mx, 0.09, mz, 1, 1, 1, [Math.PI / 2, 0, 0]);
      guard.dispose();
    }
  }
  droneBodyGeo = k.geometry();
  droneBodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });

  const rk = new MeshKit();
  rk.box(0x88f4ff, 0, 0, 0, 0.50, 0.012, 0.068);
  rk.box(0x162230, 0, 0, 0, 0.068, 0.012, 0.50);
  rk.cylinder(chrome, 0, 0.016, 0, 0.04, 0.024, null, 6);
  droneRotorGeo = rk.geometry();

  // Soft vertical-gradient additive searchlight cone (zero extra PointLight).
  droneConeTex = createCanvasTexture(64, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, 'rgba(92,238,255,0.45)');
    grad.addColorStop(0.35, 'rgba(72,222,255,0.18)');
    grad.addColorStop(1.0, 'rgba(72,222,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  droneConeGeo = new THREE.CylinderGeometry(0.11, 2.05, 3.6, 16, 1, true);
  dronePoolTex = createCanvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.5);
    g.addColorStop(0.0, 'rgba(96,240,255,0.42)');
    g.addColorStop(0.55, 'rgba(54,210,255,0.14)');
    g.addColorStop(1.0, 'rgba(54,210,255,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  dronePoolGeo = new THREE.PlaneGeometry(4.2, 4.2);
}

export function buildDroneMesh() {
  ensureDroneAssets();
  const grp = new THREE.Group();
  const body = new THREE.Mesh(droneBodyGeo, droneBodyMat);
  grp.add(body);

  const rotors = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const r = new THREE.Mesh(droneRotorGeo, droneBodyMat);
      r.position.set(sx * 0.50, 0.125, sz * 0.50);
      grp.add(r);
      rotors.push(r);
    }
  }

  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0x3ef2ff,
    transparent: true,
    opacity: 0.95,
    toneMapped: false,
  });
  const beacon = new THREE.Mesh(mineLedGeo ??= new THREE.SphereGeometry(0.046, 8, 6), beaconMat);
  beacon.scale.setScalar(1.35);
  beacon.position.set(-0.18, 0.19, 0);
  grp.add(beacon);

  const flashSprite = new THREE.Sprite(flashMaterial());
  flashSprite.position.set(0.76, -0.17, 0);
  flashSprite.scale.set(0.78, 0.78, 1);
  flashSprite.visible = false;
  grp.add(flashSprite);

  const coneMat = new THREE.MeshBasicMaterial({
    map: droneConeTex,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const cone = new THREE.Mesh(droneConeGeo, coneMat);
  cone.position.y = -1.92;
  grp.add(cone);

  const poolMat = new THREE.MeshBasicMaterial({
    map: dronePoolTex,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const pool = new THREE.Mesh(dronePoolGeo, poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = -3.45;
  grp.add(pool);

  return {
    grp,
    rotors,
    beacon,
    flashSprite,
    dispose() {
      beaconMat.dispose();
      flashSprite.material.dispose();
      coneMat.dispose();
      poolMat.dispose();
    },
  };
}

function ensureMedbayAssets() {
  if (medbayBodyGeo) return;
  const k = new MeshKit();
  const canvas = 0xf0ece0, olive = 0x5c6b47, oliveDark = 0x3b4730, matDark = 0x262f3b;
  const cotSheet = 0xe9eef0, wood = 0x6f553c;
  // Ground pallet deck + ink perimeter trim
  k.box(ink, 0, 0.04, 0, 4.15, 0.08, 3.35);
  k.box(wood, 0, 0.075, 0, 3.92, 0.05, 3.12);
  // Steel tent frame corner posts & ridge beam
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      k.box(ink, sx * 1.85, 0.96, sz * 1.44, 0.13, 1.92, 0.13);
      k.box(steel, sx * 1.85, 0.96, sz * 1.44, 0.09, 1.88, 0.09);
    }
    // Side walls (white upper canvas + olive reinforced skirting)
    k.box(canvas, sx * 1.84, 1.24, 0, 0.10, 1.05, 2.86);
    k.box(olive, sx * 1.84, 0.42, 0, 0.12, 0.64, 2.90);
    // Pitched white canvas roof slopes with olive eaves & dark ribs
    k.box(canvas, sx * 1.02, 2.38, 0, 2.26, 0.13, 3.24, [0, 0, -sx * 0.44]);
    k.box(oliveDark, sx * 1.96, 1.92, 0, 0.22, 0.16, 3.30, [0, 0, -sx * 0.44]);
    for (const rz of [-1.42, 0, 1.42]) {
      k.box(ink, sx * 1.02, 2.45, rz, 2.28, 0.07, 0.09, [0, 0, -sx * 0.44]);
    }
  }
  k.rod(ink, [0, 2.87, -1.64], [0, 2.87, 1.64], 0.07, 6);
  // Closed rear wall (-Z) & open front bay (+Z) with rolled olive canvas flaps
  k.box(canvas, 0, 1.22, -1.44, 3.68, 2.15, 0.10);
  k.box(olive, 0, 0.42, -1.44, 3.70, 0.64, 0.12);
  // Triangular gable fills (rear & high front header)
  for (let i = 0; i < 4; i++) {
    const w = 3.55 - i * 0.85;
    k.box(canvas, 0, 1.98 + i * 0.22, -1.43, w, 0.24, 0.11);
    if (i >= 1) k.box(olive, 0, 2.02 + i * 0.22, 1.43, w, 0.22, 0.12);
  }
  for (const sx of [-1, 1]) {
    k.box(olive, sx * 1.40, 0.96, 1.44, 0.78, 1.78, 0.14);
    k.box(oliveDark, sx * 0.98, 1.04, 1.48, 0.22, 1.64, 0.18, [0, 0, sx * 0.08]);
  }
  // Open bay interior: medical cot/stretcher + pillow + olive blanket + IV stand + medkit case
  k.box(matDark, -0.35, 0.42, 0.15, 0.88, 0.10, 1.88);
  for (const lx of [-0.72, 0.02]) for (const lz of [-0.62, 0.92]) {
    k.cylinder(chrome, lx, 0.24, lz, 0.032, 0.36, null, 6);
  }
  k.box(cotSheet, -0.35, 0.50, -0.45, 0.76, 0.12, 0.52);
  k.box(olive, -0.35, 0.50, 0.42, 0.80, 0.13, 1.15);
  // IV stand beside cot
  k.cylinder(chrome, 0.45, 0.95, -0.25, 0.025, 1.72, null, 6);
  k.box(chrome, 0.45, 0.10, -0.25, 0.44, 0.04, 0.44);
  k.box(chrome, 0.45, 1.80, -0.25, 0.36, 0.03, 0.03);
  k.box(0x88ffce, 0.32, 1.62, -0.25, 0.11, 0.22, 0.06);
  // Field medkit case
  k.box(0xcf382e, 0.85, 0.24, 0.45, 0.52, 0.28, 0.38);
  k.box(0xffffff, 0.85, 0.39, 0.45, 0.24, 0.03, 0.08);
  k.box(0xffffff, 0.85, 0.39, 0.45, 0.08, 0.03, 0.24);
  // Top beacon mast
  k.cylinder(steel, 0, 3.16, 0.35, 0.055, 0.62, null, 6);
  medbayBodyGeo = k.geometry();
  medbayBodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });

  // Glowing green medical crosses on both roof slopes & both side walls
  const ck = new MeshKit();
  for (const sx of [-1, 1]) {
    // Roof cross
    ck.box(0xffffff, sx * 1.04, 2.47, 0, 0.96, 0.05, 0.32, [0, 0, -sx * 0.44]);
    ck.box(0xffffff, sx * 1.04, 2.47, 0, 0.32, 0.05, 0.96, [0, 0, -sx * 0.44]);
    // Outer side wall cross
    ck.box(0xffffff, sx * 1.92, 1.24, 0, 0.05, 0.72, 0.24);
    ck.box(0xffffff, sx * 1.92, 1.24, 0, 0.05, 0.24, 0.72);
  }
  medbayCrossGeo = ck.geometry();
  medbayCrossMat = new THREE.MeshBasicMaterial({ color: 0x2cff7d, toneMapped: false });

  // Soft additive green healing aura ring (radius 5.2m)
  medbayRingTex = createCanvasTexture(256, 256, (ctx, w, h) => {
    const c = w * 0.5;
    const wash = ctx.createRadialGradient(c, c, c * 0.32, c, c, c);
    wash.addColorStop(0.0, 'rgba(38,255,126,0.02)');
    wash.addColorStop(0.76, 'rgba(38,255,126,0.12)');
    wash.addColorStop(0.92, 'rgba(64,255,148,0.58)');
    wash.addColorStop(0.97, 'rgba(130,255,180,0.88)');
    wash.addColorStop(1.0, 'rgba(38,255,126,0.0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(160,255,196,0.92)';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.arc(c, c, c - 9, 0, Math.PI * 2);
    ctx.stroke();
  });
  medbayRingGeo = new THREE.PlaneGeometry(10.4, 10.4); // radius 5.2m
  medbayBeaconGeo = new THREE.SphereGeometry(0.14, 10, 8);
}

export function buildMedbayMesh() {
  ensureMedbayAssets();
  const grp = new THREE.Group();
  const tent = new THREE.Mesh(medbayBodyGeo, medbayBodyMat);
  tent.castShadow = false;
  tent.receiveShadow = true;
  grp.add(tent);

  const crosses = new THREE.Mesh(medbayCrossGeo, medbayCrossMat);
  grp.add(crosses);

  const ringMat = new THREE.MeshBasicMaterial({
    map: medbayRingTex,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const ring = new THREE.Mesh(medbayRingGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  grp.add(ring);

  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0x2eff78,
    transparent: true,
    opacity: 0.95,
    toneMapped: false,
  });
  const beacon = new THREE.Mesh(medbayBeaconGeo, beaconMat);
  beacon.position.set(0, 3.52, 0.35);
  grp.add(beacon);

  return {
    grp,
    ring,
    beacon,
    dispose() {
      ringMat.dispose();
      beaconMat.dispose();
    },
  };
}
