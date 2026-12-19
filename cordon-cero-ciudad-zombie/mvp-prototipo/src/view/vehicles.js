import * as THREE from '../../vendor/three.module.js';
import { MeshKit, seeded } from './meshKit.js';
import { createCanvasTexture } from './textures.js';
import { plate, alongX, alongZ, flashMaterial, stencil, badge, unlit } from './arsenalStyle.js';

const dark = 0x171d2b, chrome = 0x93a3b2, red = 0xf94432;
const panels = {
  police:['POLICÍA','#efe9da','#173051'], van:['CARGA  /  04','#244466','#f4e595'],
  ambulance:['112   URGENCIAS','#f2e7db','#b42630'], firetruck:['BOMBEROS','#a12626','#ffe4bd'],
  taxi:['TAXI','#ffc845','#191c2e'], rescue:['+','#ede8da','#cd2034'],
  unit:['04','#193252','#ebefe1'], warning:['','#c23229','#ffd971'],
};

// All Kenney Car Kit bodies use the same gradient swatches. Preserve these in the
// upper left and give each pane and livery its own UV rectangle in the free space.
function makeAtlas(palette) {
  const rand=seeded(1914);
  const texture=createCanvasTexture(1024,1024,(ctx)=>{
    ctx.drawImage(palette,0,0,512,512);
    for(let n=0;n<4;n++) {
      ctx.save(); ctx.translate(512,n*128);
      ctx.beginPath(); ctx.rect(0,0,512,128); ctx.clip();
      const glass=ctx.createLinearGradient(0,0,0,128);
      glass.addColorStop(0,'#17243d'); glass.addColorStop(.31,'#6794b2');
      glass.addColorStop(.38,'#375b73'); glass.addColorStop(1,'#101722');
      ctx.fillStyle=glass; ctx.fillRect(0,0,512,128);
      for(let j=0;j<20;j++) {
        const y=52+rand()*39;
        ctx.fillStyle='#182a3fd9'; ctx.fillRect(j*26,y,25,100);
        if(j%3) {ctx.fillStyle='#e7b8749f';ctx.fillRect(j*26+6,y+5,9,3);}
      }
      for(const x of [97,112,359]) {
        ctx.fillStyle='#a4d3e76a';ctx.beginPath();
        ctx.moveTo(x,0);ctx.lineTo(x+(x===112?65:9),0);ctx.lineTo(x-110+(x===112?65:9),128);ctx.lineTo(x-110,128);ctx.fill();
      }
      if(n!==0) {
        const x=117+rand()*276, y=29+rand()*65;
        for(let i=0;i<9;i++) {
          const a=i/9*Math.PI*2;
          const dx=Math.cos(a),dy=Math.sin(a);
          ctx.beginPath();ctx.moveTo(x,y);
          const mx=x+dx*(25+rand()*37),my=y+dy*(15+rand()*17);
          ctx.lineTo(mx,my);ctx.lineTo(mx+dy*13,my-dx*8);
          ctx.lineTo(mx+dy*14+dx*rand()*91,my-dx*8+dy*rand()*63);
          ctx.strokeStyle=i%2?'#c3dce2':'#0a1422'; ctx.lineWidth=i%2?2.75:3; ctx.stroke();
        }
        ctx.fillStyle='#0c1522';ctx.beginPath();ctx.ellipse(x,y,16,10,0,0,2*Math.PI);ctx.fill();
      }
      ctx.strokeStyle='#121826';ctx.lineWidth=12;ctx.strokeRect(4,4,504,120);
      ctx.restore();
    }
    for(const [index,[type,[text,base,fg]]] of Object.entries(panels).entries()) {
      ctx.save(); ctx.translate((index%2)*512,512+Math.floor(index/2)*128);
      ctx.beginPath(); ctx.rect(0,0,512,128); ctx.clip();
      ctx.fillStyle=base; ctx.fillRect(0,0,512,128);
      if(type==='taxi' || type==='police') {
        for(let i=0;i<32;i++) {
          ctx.fillStyle=i%2?fg:base;
          ctx.fillRect(i*16,99,16,12);ctx.fillRect(i*16+16,111,16,12);
        }
      }
      if(type==='van') {
        ctx.fillStyle='#e0b153';
        for(let i=0;i<3;i++) {
          ctx.beginPath(); ctx.moveTo(20+i*27,36);ctx.lineTo(41+i*27,36);
          ctx.lineTo(60+i*27,68);ctx.lineTo(41+i*27,100);ctx.lineTo(20+i*27,100);ctx.lineTo(39+i*27,68);ctx.fill();
        }
      }
      ctx.fillStyle=fg;ctx.textBaseline='middle';ctx.textAlign='center';
      ctx.font='900 88px "Arial Black", Arial, sans-serif';
      if(type==='warning') {
        ctx.lineWidth=44; ctx.strokeStyle=fg;
        for(let i=0;i<4;i++) {
          ctx.beginPath();
          ctx.moveTo(-166+i*103,128); ctx.lineTo(-55+i*103,0);
          ctx.moveTo(678-i*103,128); ctx.lineTo(567-i*103,0);ctx.stroke();
        }
      } else if(type==='rescue') {
        ctx.fillRect(202,11,108,106); ctx.fillRect(52,50,408,28);
      } else {
        const offset=type==='van'?48:0;
        ctx.fillText(text,256+offset,type==='police'||type==='taxi'?55:67,461-offset*2);
      }
      ctx.restore();
    }
  },{anisotropy:4});
  texture.flipY=false;
  return texture;
}

function packModel(root,destination,variant) {
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert();
  const local=new THREE.Matrix4();
  root.traverse(o=>{
    if(!o.isMesh || !o.geometry.attributes.uv) return;
    const geo=o.geometry.clone().applyMatrix4(local.multiplyMatrices(inverse,o.matrixWorld));
    const {position:p,normal,uv}=geo.attributes;
    // The source GLB has a single white glass swatch. Fit the actual mesh bounds
    // of each window to illustrated glass, keeping the original chassis untouched.
    const windows=new Map();
    for(let i=0;i<uv.count;i++) {
      const u=uv.getX(i),v=uv.getY(i);
      if(Math.abs(u-.09375)<.0001 && v>.74) {
        const side=Math.abs(normal.getX(i))>.65;
        const key=side? (p.getX(i)>0?0:1) : (p.getZ(i)<0?2:3);
        if(!windows.has(key)) windows.set(key,[]);
        windows.get(key).push([i,side?p.getZ(i):p.getX(i),p.getY(i)]);
      } else uv.setXY(i,u*.5,v*.5);
    }
    for(const [key,verts] of windows) {
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      for(const [,x,y] of verts) {
        x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
      }
      const tile=(key+variant)%3===0?1+variant%3:0;
      for(const [i,x,y] of verts) {
        const fx=(x-x0)/Math.max(x1-x0,.001), fy=(y1-y)/Math.max(y1-y0,.001);
        uv.setXY(i,(514+508*fx)/1024,(2+124*fy+tile*128)/1024);
      }
    }
    destination.add(geo,0xffffff);
    geo.dispose();
  });
}

function label(kit,key,x,y,z,w,h,rotation) {
  const tile=Object.keys(panels).indexOf(key);
  const rect=new THREE.PlaneGeometry(w,h);
  const uv=rect.attributes.uv;
  for(let i=0;i<4;i++) uv.setXY(i,
    (tile%2*512+4+uv.getX(i)*504)/1024,
    (512+Math.floor(tile/2)*128+4+(1-uv.getY(i))*120)/1024);
  kit.add(rect,0xffffff,x,y,z,1,1,1,rotation);
  rect.dispose();
}

function detail(entry,paint,metal,shards,variant) {
  const {v,emergencyRig:rig}=entry;
  const type=v.type;
  for(const s of [-1,1]) {
    const side=s*Math.PI*.5;
    if(type==='police') {
      label(paint,'police',s*.767,.629,-.086,1.395,.432,[0,side,0]);
      metal.box(dark,s*.77,.365,.071,.061,.084,1.632);
      metal.box(chrome,s*.77,.863,.116,.066,.042,.193);
      metal.box(dark,s*.43,.89,2.161,.53,.17,.045);
      metal.box(red,s*.46,.902,2.191,.401,.1,.041);
      metal.box(chrome,s*.42,.531,2.208,.49,.032,.048);
      metal.box(dark,s*.53,.76,-1.972,.42,.177,.103);
      metal.box(0xffdf96,s*.53,.765,-2.032,.333,.123,.032);
    } else if(type==='taxi') {
      label(paint,'taxi',s*.75,.58,.021,1.34,.423,[0,side,0]);
      metal.box(dark,s*.753,.333,-.005,.046,.057,1.59);
      metal.box(dark,s*.742,.834,.169,.054,.047,.201);
      metal.box(dark,s*.465,.72,2.114,.389,.137,.064);
      metal.box(red,s*.465,.721,2.154,.298,.092,.03);
      label(paint,'taxi',s*.153,1.562,.277,.806,.221,[0,side,0]);
      metal.box(dark,s*.532,.696,-2.023,.36,.226,.041);
      metal.box(0xfde5a4,s*.532,.697,-2.043,.292,.149,.032);
    } else if(type==='van') {
      label(paint,'van',s*.792,1.401,.943,2.366,.614,[0,side,s*.187,'ZYX']);
      metal.box(0xcab25a,s*.82,1.007,.373,.041,.092,3.98);
      metal.box(dark,s*.818,.9,-.339,.044,.251,.049);
      metal.box(dark,s*.587,1.191,2.471,.383,.166,.074);
      metal.box(0xef913e,s*.587,1.191,2.517,.306,.084,.026);
      metal.box(dark,s*.529,2.061,.42,.059,.127,2.71);
      metal.box(dark,s*.343,.934,2.503,.263,.077,.056);
    } else if(type==='ambulance') {
      label(paint,'ambulance',s*1.003,2.047,.943,2.976,.336,[0,side,0]);
      label(paint,'rescue',s*1.003,1.471,-.136,.821,.794,[0,side,0]);
      metal.box(red,s*1.006,1.129,.931,.042,.105,3.53);
      metal.box(red,s*.93,2.19,2.688,.159,.178,.044);
      metal.box(0xffc241,s*.93,2.016,2.687,.159,.11,.041);
    } else if(type==='firetruck') {
      label(paint,'firetruck',s*1.224,2.307,1.441,2.487,.299,[0,side,0]);
      metal.box(chrome,s*.416,2.705,.82,.088,.115,3.17);
      metal.box(0xdbc69e,s*1.222,.954,.993,.053,.092,3.86);
      metal.box(dark,s*.922,1.669,3.161,.095,1.41,.077);
      for(let j=0;j<4;j++) metal.box(j%2?red:0xffb534,s*1.08,1.11+j*.276,3.155,.145,.142,.051);
    } else if(type==='suv') {
      metal.box(dark,s*.58,1.78,.5,.083,.162,2.35);
      metal.box(dark,0,1.85,.5+s*.711,1.32,.081,.099);
      metal.box(0x222334,s*.791,.798,.095,.044,.083,1.69);
    } else if(type==='sedan') {
      metal.box(dark,s*.73,.788,.132,.052,.044,.213);
      metal.box(dark,s*.73,.345,.013,.082,.096,1.444);
      metal.box(0xe03032,s*.45,.694,2.065,.391,.113,.054);
    }
  }
  if(type==='police') {
    label(paint,'unit',0,1.483,.499,.934,.549,[-Math.PI/2,0,0]);
    label(paint,'police',0,.729,2.202,.801,.19,[0,0,0]);
    metal.rod(dark,[.53,.968,1.575],[.56,1.819,1.808],.014,5,.34);
    for(let i=0;i<4;i++) metal.box(dark,0,.485+.085*i,-2.136,.739,.038,.061);
  } else if(type==='taxi') {
    metal.box(dark,0,1.562,.277,.292,.265,.849);
    for(let i=0;i<3;i++) metal.box(dark,0,.523+i*.073,-2.026,.65,.034,.036);
    metal.box(dark,0,.47,2.126,1.389,.093,.092);
  } else if(type==='ambulance') {
    label(paint,'rescue',0,2.534,.909,1.261,1.26,[-Math.PI/2,0,0]);
    label(paint,'ambulance',0,2.087,2.71,1.516,.265,[0,0,0]);
    label(paint,'warning',0,.741,2.714,1.694,.319,[0,0,0]);
  } else if(type==='van') {
    for(let j=0;j<5;j++) metal.box(chrome,0,2.146,-.679+.57*j,1.251,.084,.079);
    metal.box(dark,0,.922,2.497,.043,.718,.042);
  } else if(type==='firetruck') {
    label(paint,'firetruck',0,2.196,3.168,1.66,.301,[0,0,0]);
    label(paint,'warning',0,.746,3.17,1.861,.262,[0,0,0]);
    for(let i=0;i<10;i++) metal.box(chrome,0,2.71,-.658+.33*i,.856,.055,.054);
    for(let i=0;i<6;i++) metal.box(chrome,0,.996+i*.166,3.168,1.652,.081,.067);
  }
  if(rig) {
    // Place each live lightbar on its cab. It should not float above the ambulance.
    const [y,z]=type==='ambulance'?[2.037,-1.243]:type==='firetruck'?[2.574,-2.002]:[1.658,-.144];
    metal.box(dark,0,y-.125,z,type==='firetruck'?1.672:1.395,.129,.403);
    metal.box(dark,0,y,z,.19,.175,.297);
    for(const s of [-1,1]) {
      const bar=s<0?rig.barA:rig.barB;
      bar.position.set(s*.381,y,z);
      bar.scale.set(1.05,.79,1.23);
      bar.material.toneMapped=false;
      metal.box(chrome,s*.377,y+.087,z,.608,.025,.067);
      for(let i=-1;i<=1;i++) metal.box(dark,s*.381+i*.195,y,z,.016,.138,.339);
    }
    if(rig.pLight) rig.pLight.position.set(0,y+.61,z);
  }
  // Bits of safety glass catch the light beside the broken pane (stay flat on ground).
  const rand=seeded(9128+variant), shard=new THREE.PlaneGeometry(1,1);
  const shardTarget = shards || metal;
  for(let i=0;i<14;i++) {
    const s=i%2?1:-1;
    shardTarget.add(shard,i%3?0x9cb6c1:0x527892,s*(1+rand()*.78),.018+rand()*.009,rand()*1.8-1.11,
      .025+rand()*.093,.021+rand()*.042,1,[-Math.PI/2,0,rand()*6.28]);
  }
  shard.dispose();
}

// Keep each vehicle entry.grp separate so physics can flip, rock, and tint individual wrecks.
// Emergency lightbars stay inside their parent groups, and broken glass shards batch flat on asphalt.
export function dressVehicles(view) {
  const glassShards=new MeshKit();
  let palette;
  const prepared=[];
  for(const [i,entry] of view.vehicleEntries.entries()) {
    if(!entry.upgraded || entry.v?.type==='bus') continue;
    if(!palette) entry.modelWrap.traverse(o=>{ palette ??= o.material?.map?.image; });
    if(!palette) continue;
    const paint=new MeshKit(),metal=new MeshKit(),localShards=new MeshKit();
    packModel(entry.modelWrap,paint,i);
    detail(entry,paint,metal,localShards,i);
    const {x,z,rot}=entry.v;
    const sg=localShards.geometry();
    glassShards.add(sg,0xffffff,x,0,z,1,1,1,[0,rot,0]);
    sg.dispose();
    prepared.push({entry,paint,metal});
  }
  if(!palette) return;
  const sharedAtlas=makeAtlas(palette);
  const baseBodyMat=new THREE.MeshStandardMaterial({map:sharedAtlas,vertexColors:true,roughness:.48,metalness:.18});
  const baseTrimMat=new THREE.MeshLambertMaterial({vertexColors:true});
  for(const {entry,paint,metal} of prepared) {
    entry.modelWrap.visible=false;
    entry.modelWrap.clear();
    entry.modelWrap.removeFromParent();
    const carBodyMat=baseBodyMat.clone();
    const carTrimMat=baseTrimMat.clone();
    const bodyMesh=paint.mesh(carBodyMat,true);
    const trimMesh=metal.mesh(carTrimMat,false);
    bodyMesh.name=`veh_${entry.v.id}_body`;
    trimMesh.name=`veh_${entry.v.id}_trim`;
    entry.grp.add(bodyMesh,trimMesh);
    entry.bodyMesh=bodyMesh;
    entry.trimMesh=trimMesh;
    entry.material=carBodyMat;
    entry.trimMaterial=carTrimMat;
  }
  const shardsMesh=glassShards.mesh(baseTrimMat,false);
  shardsMesh.name='Cristales rotos';
  view.scene.add(shardsMesh);
  if(view.truckModelWrap && !view.truckModelWrap.children.includes(view.truckFallback)) {
    const truck=new MeshKit();
    packModel(view.truckModelWrap,truck,1);
    view.truckModelWrap.visible=false;
    view.truckModelWrap.clear();
    view.truckModelWrap.removeFromParent();
    view.truckMesh.add(truck.mesh(baseBodyMat));
  }
}

function makeCelLambert() {
  const mat = new THREE.MeshLambertMaterial({vertexColors:true});
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight = outgoingLight * 0.90 + diffuseColor.rgb * vec3(0.21, 0.25, 0.32);\n#include <opaque_fragment>');
  };
  return mat;
}

function makeTankShadowTex() {
  return createCanvasTexture(128,128,(ctx,w,h)=>{
    const g=ctx.createRadialGradient(w/2,h/2,12,w/2,h/2,w*.48);
    g.addColorStop(0,'rgba(4,8,16,0.78)');
    g.addColorStop(0.68,'rgba(4,8,16,0.52)');
    g.addColorStop(1,'rgba(4,8,16,0)');
    ctx.fillStyle=g;
    ctx.fillRect(0,0,w,h);
  });
}

function makeHeadlightBeamTex() {
  return createCanvasTexture(128,128,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,h/2,w,h/2);
    g.addColorStop(0,'rgba(255,242,188,0.55)');
    g.addColorStop(0.35,'rgba(255,228,150,0.22)');
    g.addColorStop(1,'rgba(255,220,120,0)');
    ctx.fillStyle=g;
    ctx.beginPath();
    ctx.moveTo(0,h*.36);
    ctx.lineTo(w,h*.04);
    ctx.lineTo(w,h*.96);
    ctx.lineTo(0,h*.64);
    ctx.closePath();
    ctx.fill();
  });
}

let busBodyMat, busLedMat;
function getBusMaterials() {
  if (!busBodyMat) busBodyMat = makeCelLambert();
  if (!busLedMat) {
    const map = createCanvasTexture(256, 48, (ctx, w, h) => {
      ctx.fillStyle = '#0f1219';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#252c38';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      // Subtle LED dot-matrix grid overlay
      ctx.fillStyle = '#1b1d24';
      for (let y = 4; y < h; y += 4) ctx.fillRect(0, y, w, 1);
      ctx.fillStyle = '#ffba3b';
      ctx.font = '900 30px "Consolas", "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LÍNEA 07', w * 0.5, h * 0.53);
      // Dim glitch block for wrecked feel
      ctx.fillStyle = 'rgba(15,18,25,0.45)';
      ctx.fillRect(w * 0.72, 6, 12, h - 12);
    }, { anisotropy: 2 });
    busLedMat = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  }
  return { busBodyMat, busLedMat };
}

// Wrecked urban transit bus oriented along local Z (front = -Z, rear = +Z, matching cityScene.js).
// Returns a Group containing 1 batched MeshKit geometry + 1 tiny unlit destination LED sign.
export function createBusMesh(v = {}) {
  const W = v.w || 2.8, D = v.d || 9.2, H = 2.95;
  const hw = W * 0.5, hl = D * 0.5;
  const idStr = String(v.id || `${v.x || 0}_${v.z || 0}`);
  let seed = 4207;
  for (let i = 0; i < idStr.length; i++) seed = (Math.imul(seed, 31) + idStr.charCodeAt(i)) >>> 0;
  const rand = seeded(seed);

  const inkCol = 0x121826, slate = 0x445362, slateDk = 0x2f3a46;
  const cream = 0xd6cdb8, creamDirty = 0xb5ab96, roofCap = 0xc2b8a3;
  const transitBlue = 0x285e8f, transitYellow = 0xeab538;
  const glassDark = 0x141f2f, glassMid = 0x3b5d78, glassShard = 0x8fb0c7;
  const woodA = 0x7d5a36, woodB = 0x5d4126, rust = 0x6a3a2b;
  const tireCol = 0x1b1e26, hubCol = 0x6d7c8b, metalCol = 0x516270;
  const tailRed = 0xb92c28, headAmber = 0xd9a85a, markerAmber = 0xe89b2d;

  const k = new MeshKit();

  // Chassis belly pan & axle blocks (leaves room for wheel wells).
  k.box(inkCol, 0, 0.36, 0, W * 0.84, 0.24, D - 0.55);
  const wheelZs = [-hl * 0.58, hl * 0.52];
  for (const wz of wheelZs) k.box(slateDk, 0, 0.38, wz, W - 0.55, 0.16, 0.24);

  // Lower weathered slate hull skirt (y: 0.44..1.32) with subtle chamfered body panel.
  plate(k, slate, 0, 0.88, 0, W, 0.88, D - 0.14, 0.08);
  // Subtle lower grime/rust band & transit livery stripe wrapping hull sides, front & rear.
  for (const s of [-1, 1]) {
    k.box(rust, s * (hw + 0.008), 0.54, 0.3, 0.02, 0.16, D - 1.1);
    k.box(transitBlue, s * (hw + 0.012), 1.05, 0, 0.026, 0.24, D - 0.26);
    k.box(transitYellow, s * (hw + 0.016), 1.21, 0, 0.028, 0.09, D - 0.24);
    // Dark ink trim molding rails along skirt & waist belt.
    k.box(inkCol, s * (hw + 0.018), 1.32, 0, 0.036, 0.07, D - 0.18);
    k.box(inkCol, s * (hw + 0.014), 0.45, 0, 0.028, 0.06, D - 0.28);
  }
  for (const sz of [-1, 1]) {
    const faceZ = sz * (hl - 0.06);
    k.box(transitBlue, 0, 1.05, faceZ, W - 0.18, 0.24, 0.03);
    k.box(transitYellow, 0, 1.21, faceZ, W - 0.16, 0.09, 0.034);
    k.box(inkCol, 0, 1.32, faceZ, W - 0.08, 0.07, 0.04);
  }

  // Dark recessed cabin interior cavity behind shattered panoramic side windows.
  k.box(0x10141f, 0, 1.98, 0.15, W - 0.30, 1.28, D - 0.72);
  // Subtle interior bus seat backs visible through broken panes.
  for (let i = 0; i < 6; i++) {
    const sz = -2.1 + i * 1.02;
    for (const s of [-1, 1]) {
      k.box(0x2a3b4f, s * (hw - 0.56), 1.62, sz, 0.62, 0.52, 0.16);
    }
  }

  // Upper cabin corner pillars & horizontal roof fascia band (cream weathered paint).
  const cabinWallX = hw - 0.07;
  const sideSpanStart = -hl + 1.48;
  const sideSpanEnd = hl - 0.42;
  const bayCount = 5;
  const bayStep = (sideSpanEnd - sideSpanStart) / bayCount;
  const boardedLeft = Math.floor(rand() * (bayCount - 1));
  const boardedRight = (boardedLeft + 2) % bayCount;

  for (const s of [-1, 1]) {
    const xFace = s * cabinWallX;
    // Lower window sill & upper window header cream belts.
    k.box(cream, xFace, 1.42, 0.06, 0.14, 0.16, D - 0.24);
    k.box(creamDirty, xFace, 2.52, 0.06, 0.14, 0.28, D - 0.24);
    // Front & rear chunky corner pillars.
    k.box(cream, xFace, 1.98, -hl + 0.24, 0.16, 1.28, 0.36);
    k.box(creamDirty, xFace, 1.98, hl - 0.22, 0.16, 1.28, 0.42);
    // Crisp dark ink outer corner framing strips.
    k.box(inkCol, s * (hw + 0.01), 1.60, -hl + 0.10, 0.07, 2.34, 0.08);
    k.box(inkCol, s * (hw + 0.01), 1.60, hl - 0.08, 0.07, 2.34, 0.08);

    // 5 panoramic side window bays with chunky ink mullions, shattered shards & plywood boards.
    for (let i = 0; i <= bayCount; i++) {
      const mz = sideSpanStart + i * bayStep;
      k.box(inkCol, s * (hw - 0.03), 1.96, mz, 0.10, 1.04, 0.16);
      k.box(cream, s * (hw - 0.06), 1.96, mz, 0.07, 1.00, 0.10);
    }
    for (let i = 0; i < bayCount; i++) {
      const cz = sideSpanStart + (i + 0.5) * bayStep;
      const bw = bayStep - 0.16;
      const isBoarded = (s < 0 ? i === boardedLeft : i === boardedRight);
      // Dark window gasket surround.
      k.box(inkCol, s * (hw - 0.04), 1.50, cz, 0.09, 0.05, bw + 0.04);
      k.box(inkCol, s * (hw - 0.04), 2.40, cz, 0.09, 0.05, bw + 0.04);
      if (isBoarded) {
        // Weathered crossed plywood planks nailed over smashed window cavity.
        k.box(glassDark, s * (hw - 0.11), 1.95, cz, 0.04, 0.88, bw);
        k.box(woodA, s * (hw + 0.01), 2.08, cz, 0.045, 0.24, bw + 0.10, [0.07, 0, 0]);
        k.box(woodB, s * (hw + 0.015), 1.78, cz, 0.045, 0.22, bw + 0.12, [-0.09, 0, 0]);
        k.box(woodA, s * (hw + 0.025), 1.95, cz, 0.04, 0.18, bw + 0.08, [0.58, 0, 0]);
        k.box(inkCol, s * (hw + 0.045), 2.11, cz - bw * 0.42, 0.02, 0.04, 0.04);
        k.box(inkCol, s * (hw + 0.045), 1.79, cz + bw * 0.42, 0.02, 0.04, 0.04);
      } else {
        // Partially intact tinted pane + jagged broken glass teeth along sill & corners.
        if (i % 2 === 0) {
          k.box(glassDark, s * (hw - 0.09), 1.95, cz, 0.03, 0.86, bw);
          k.box(glassMid, s * (hw - 0.072), 2.12, cz - bw * 0.18, 0.015, 0.34, bw * 0.48, [0.22, 0, 0]);
          k.box(glassShard, s * (hw - 0.068), 1.66, cz + bw * 0.26, 0.016, 0.22, 0.18, [0.42, 0, 0]);
        } else {
          // Blown-out open pane with jagged glass teeth clinging to frame corners.
          k.box(glassShard, s * (hw - 0.08), 1.60, cz - bw * 0.34, 0.02, 0.20, 0.18, [0.35, 0, 0]);
          k.box(glassMid, s * (hw - 0.08), 2.28, cz + bw * 0.30, 0.02, 0.24, 0.22, [-0.45, 0, 0]);
          k.box(glassShard, s * (hw - 0.08), 1.56, cz + bw * 0.12, 0.018, 0.14, 0.14, [0.7, 0, 0]);
        }
      }
    }
  }

  // Front double-folding transit entry door on curb side (+X, z ≈ -hl + 0.90), slightly ajar/bashed.
  const doorZ = -hl + 0.92;
  k.box(inkCol, hw - 0.06, 1.50, doorZ, 0.12, 2.02, 1.06);
  // Two vertical door leaves — rear leaf swung slightly outward at an angle.
  k.box(slate, hw + 0.01, 1.48, doorZ - 0.25, 0.06, 1.88, 0.46, [0, 0.04, 0]);
  k.box(glassDark, hw + 0.03, 1.82, doorZ - 0.25, 0.03, 0.92, 0.32);
  k.box(slate, hw + 0.12, 1.48, doorZ + 0.26, 0.06, 1.88, 0.46, [0, -0.34, 0]);
  k.box(glassMid, hw + 0.14, 1.82, doorZ + 0.26, 0.03, 0.92, 0.30, [0, -0.34, 0]);
  // Driver window on left side (-X) opposite entry door.
  k.box(inkCol, -hw + 0.04, 1.96, doorZ, 0.10, 1.04, 1.08);
  k.box(glassDark, -hw + 0.06, 1.96, doorZ, 0.04, 0.90, 0.92);
  k.box(glassShard, -hw + 0.02, 2.04, doorZ - 0.18, 0.016, 0.36, 0.18, [0.4, 0, 0]);

  // Slanted cracked front windshield & destination LED box housing (local front = -Z).
  k.box(cream, 0, 1.38, -hl + 0.14, W - 0.08, 0.22, 0.26);
  // Slightly angled upper brow + LED shroud box (y: 2.34..2.70).
  k.box(creamDirty, 0, 2.50, -hl + 0.16, W - 0.06, 0.36, 0.34, [0.08, 0, 0]);
  k.box(inkCol, 0, 2.48, -hl + 0.01, 1.56, 0.30, 0.14, [0.05, 0, 0]);
  // Slanted dark windshield frame & cracked panes.
  const wsZ = -hl + 0.16;
  k.box(inkCol, 0, 1.94, wsZ, W - 0.20, 1.04, 0.12, [0.16, 0, 0]);
  k.box(glassDark, 0, 1.94, wsZ - 0.02, W - 0.36, 0.88, 0.08, [0.16, 0, 0]);
  k.box(inkCol, 0, 1.94, wsZ - 0.05, 0.08, 0.92, 0.05, [0.16, 0, 0]);
  // Comic pale-cyan starburst crack lines across slanted windshield.
  k.box(glassShard, -0.58, 1.96, wsZ - 0.065, 0.82, 0.026, 0.02, [0.16, 0, 0.42]);
  k.box(glassShard, -0.46, 1.88, wsZ - 0.065, 0.62, 0.022, 0.02, [0.16, 0, -0.65]);
  k.box(glassMid, 0.56, 2.02, wsZ - 0.065, 0.72, 0.024, 0.02, [0.16, 0, -0.35]);
  // Windshield wipers (right wiper bent crooked upward).
  k.rod(inkCol, [-0.72, 1.48, -hl + 0.02], [-0.22, 1.72, -hl - 0.02], 0.022, 5);
  k.rod(inkCol, [0.68, 1.48, -hl + 0.02], [0.42, 2.05, -hl - 0.08], 0.022, 5);

  // Rear face (local +Z): upper dark glass, engine ventilation grille, soot & taillights.
  k.box(creamDirty, 0, 1.98, hl - 0.10, W - 0.12, 1.24, 0.20);
  k.box(inkCol, 0, 2.02, hl - 0.01, W - 0.56, 0.82, 0.06);
  k.box(glassDark, 0, 2.02, hl + 0.01, W - 0.72, 0.68, 0.04);
  k.box(glassShard, 0.52, 2.12, hl + 0.032, 0.52, 0.03, 0.018, [0, 0, 0.5]);
  k.box(inkCol, 0, 0.90, hl + 0.01, W - 0.58, 0.52, 0.06);
  for (let i = 0; i < 5; i++) k.box(metalCol, 0, 0.72 + i * 0.09, hl + 0.035, W - 0.68, 0.038, 0.03);
  k.box(rust, -0.62, 0.72, hl + 0.02, 0.64, 0.26, 0.03);
  for (const s of [-1, 1]) {
    // Front headlights (one shattered dark, one dusty amber).
    k.box(inkCol, s * 0.96, 0.78, -hl + 0.02, 0.52, 0.22, 0.08);
    k.box(s < 0 ? headAmber : 0x262930, s * 0.96, 0.78, -hl - 0.015, 0.40, 0.14, 0.04);
    // Rear taillights.
    k.box(inkCol, s * 1.02, 0.78, hl + 0.01, 0.42, 0.20, 0.08);
    k.box(tailRed, s * 1.02, 0.78, hl + 0.04, 0.30, 0.12, 0.04);
    // Tiny amber roof corner marker lamps.
    k.box(markerAmber, s * 1.18, 2.66, -hl + 0.10, 0.14, 0.08, 0.08);
    k.box(tailRed, s * 1.18, 2.66, hl - 0.08, 0.14, 0.08, 0.08);
    // Exhaust pipe stub rear right.
    if (s > 0) k.cylinder(metalCol, 0.85, 0.40, hl + 0.06, 0.06, 0.26, alongZ, 8);
  }

  // Chunky comic bumpers (front bumper dented & slightly tilted!).
  k.box(inkCol, 0.03, 0.50, -hl - 0.07, W + 0.08, 0.28, 0.24, [0, 0.025, -0.04]);
  k.box(metalCol, 0.03, 0.52, -hl - 0.12, W - 0.18, 0.12, 0.12, [0, 0.025, -0.04]);
  k.box(transitYellow, -0.96, 0.52, -hl - 0.18, 0.42, 0.09, 0.03, [0, 0.025, -0.04]);
  k.box(transitYellow, 1.02, 0.47, -hl - 0.16, 0.42, 0.09, 0.03, [0, 0.025, -0.04]);
  k.box(inkCol, 0, 0.50, hl + 0.06, W + 0.06, 0.26, 0.20);
  k.box(metalCol, 0, 0.52, hl + 0.11, W - 0.24, 0.10, 0.10);

  // Chamfered roof cap (y: 2.64..2.84) with dark ink perimeter rain gutter framing.
  plate(k, roofCap, 0, 2.74, 0, W - 0.04, 0.22, D - 0.12, 0.09);
  for (const s of [-1, 1]) k.box(inkCol, s * (hw - 0.02), 2.65, 0, 0.08, 0.07, D - 0.16);
  k.box(inkCol, 0, 2.65, -hl + 0.08, W - 0.04, 0.07, 0.08);
  k.box(inkCol, 0, 2.65, hl - 0.06, W - 0.04, 0.07, 0.08);
  // Roof transverse seam ribs.
  for (let i = -3; i <= 3; i++) k.box(slateDk, 0, 2.86, i * 1.15, W - 0.46, 0.035, 0.06);

  // 2 ribbed rooftop AC condenser units (bringing bus height ~2.95..3.08m).
  for (const az of [-1.45, 2.25]) {
    k.box(inkCol, 0, 2.94, az, 1.56, 0.22, 1.72);
    plate(k, creamDirty, 0, 2.97, az, 1.48, 0.20, 1.64, 0.05);
    for (let r = -2; r <= 2; r++) k.box(metalCol, r * 0.24, 3.07, az, 0.08, 0.03, 1.38);
    k.box(inkCol, 0, 3.075, az - 0.34, 0.88, 0.03, 0.44);
    k.box(inkCol, 0, 3.075, az + 0.34, 0.88, 0.03, 0.44);
  }
  // Popped/tilted emergency escape hatch between the AC units.
  k.box(inkCol, 0, 2.87, 0.42, 0.92, 0.08, 0.92);
  k.box(transitYellow, 0, 2.96, 0.46, 0.88, 0.07, 0.88, [0.24, 0.05, -0.08]);
  k.box(inkCol, 0, 2.99, 0.46, 0.66, 0.04, 0.66, [0.24, 0.05, -0.08]);

  // 4 framed wheel wells with flat/skewed tires & chunky hubcaps.
  const tirePositions = [
    [-1, wheelZs[0], 0.08, 0.04],
    [1, wheelZs[0], -0.14, 0.02],
    [-1, wheelZs[1], 0.02, 0.0],
    [1, wheelZs[1], -0.10, 0.06],
  ];
  for (const [s, wz, camber, flatDrop] of tirePositions) {
    const wx = s * (hw - 0.16);
    // Chunky inked wheel arch flare.
    k.box(inkCol, s * (hw + 0.02), 0.72, wz, 0.10, 0.56, 1.24);
    k.box(slateDk, s * (hw + 0.01), 0.95, wz, 0.11, 0.14, 1.26);
    // Recessed wheel well cavity backing.
    k.box(0x0c0f17, s * (hw - 0.34), 0.56, wz, 0.32, 0.64, 1.08);
    // Skewed/flattened tire cylinder (axle along X so tire rolls along Z; slightly low so bottom flattens on y = 0).
    const rot = [0, camber * 0.6, -Math.PI * 0.5 + camber];
    k.cylinder(tireCol, wx, 0.42 - flatDrop, wz, 0.46, 0.30, rot, 12);
    k.cylinder(hubCol, wx + s * 0.14, 0.42 - flatDrop, wz, 0.25, 0.06, rot, 10);
    k.cylinder(inkCol, wx + s * 0.17, 0.42 - flatDrop, wz, 0.10, 0.05, rot, 8);
  }

  // Tilted side mirrors extending from front corner pillars.
  // Left mirror (-X): bent sharply downward.
  k.rod(inkCol, [-hw, 2.26, -hl + 0.28], [-hw - 0.32, 2.12, -hl - 0.04], 0.026, 5);
  k.rod(inkCol, [-hw, 1.78, -hl + 0.28], [-hw - 0.26, 1.80, -hl - 0.02], 0.024, 5);
  k.box(inkCol, -hw - 0.32, 1.94, -hl - 0.05, 0.10, 0.44, 0.22, [0.18, 0.24, -0.34]);
  k.box(glassMid, -hw - 0.31, 1.94, -hl + 0.05, 0.08, 0.36, 0.04, [0.18, 0.24, -0.34]);
  // Right mirror (+X): slightly crooked outward.
  k.rod(inkCol, [hw, 2.28, -hl + 0.26], [hw + 0.34, 2.22, -hl - 0.12], 0.026, 5);
  k.rod(inkCol, [hw, 1.80, -hl + 0.26], [hw + 0.30, 1.86, -hl - 0.08], 0.024, 5);
  k.box(inkCol, hw + 0.34, 2.02, -hl - 0.12, 0.10, 0.44, 0.22, [-0.08, -0.18, 0.14]);
  k.box(glassMid, hw + 0.33, 2.02, -hl - 0.02, 0.08, 0.36, 0.04, [-0.08, -0.18, 0.14]);

  const { busBodyMat: bodyMat, busLedMat: ledMat } = getBusMaterials();
  const grp = new THREE.Group();
  grp.name = v.id ? `veh_${v.id}_bus` : 'veh_bus_wreck';

  const bodyMesh = k.mesh(bodyMat, true);
  bodyMesh.name = v.id ? `veh_${v.id}_body` : 'bus_body';
  grp.add(bodyMesh);

  // Tiny unlit destination LED display facing front (-Z).
  const ledGeo = new THREE.PlaneGeometry(1.42, 0.24);
  const ledMesh = new THREE.Mesh(ledGeo, ledMat);
  ledMesh.position.set(0, 2.48, -hl - 0.068);
  ledMesh.rotation.set(0.05, Math.PI, 0);
  ledMesh.name = 'bus_led_sign';
  grp.add(ledMesh);

  grp.userData.dispose = () => {
    bodyMesh.geometry.dispose();
    ledGeo.dispose();
  };
  return grp;
}

// Allied armored tank ("CENTAURO-1"). Local forward is +X, yaw = -tank.angle.
export function buildTank(view) {
  const grp = new THREE.Group();
  // Match the projected track width and muzzle offsets used by the simulation.
  grp.scale.set(.72,.9,.72);
  grp.name = 'CENTAURO-1';
  const hull = new THREE.Group();
  grp.add(hull);

  const damageMat = makeCelLambert();
  const olive = 0x4b5e4c, oliveDk = 0x344236, slate = 0x26313c, armorInk = 0x131924;
  const trimSteel = 0x627782, yellow = 0xffb33e, cyan = 0x4fe3ff;
  const ownedGeos = [];
  const ownedMats = [damageMat];
  const ownedTex = [];

  // Ground contact shadow (no dynamic shadow map cost).
  const shadowTex = makeTankShadowTex();
  const shadowMat = new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false});
  const shadowGeo = new THREE.PlaneGeometry(7.2,4.4).rotateX(-Math.PI/2);
  const shadowMesh = new THREE.Mesh(shadowGeo,shadowMat);
  shadowMesh.position.y = 0.03;
  grp.add(shadowMesh);
  ownedGeos.push(shadowGeo); ownedMats.push(shadowMat); ownedTex.push(shadowTex);

  // Subtle dark chassis outline halo on asphalt for ultra-crisp tactical readability.
  const hullKit = new MeshKit();
  // Undercarriage belly.
  hullKit.box(armorInk,0,0.42,0,5.3,0.38,2.18);
  // Sloped upper glacis hull.
  plate(hullKit,olive,0,0.92,0,5.65,0.68,2.44,0.12);
  // Sloped front nose wedge.
  hullKit.box(olive,2.68,0.82,0,1.02,0.52,2.38,[0,0,-0.34]);
  hullKit.box(oliveDk,2.85,0.62,0,0.72,0.32,2.42,[0,0,0.28]);
  // Reactive armor bricks across glacis.
  for(let row=0;row<2;row++) for(let col=-1;col<=1;col++) {
    hullKit.box(slate,2.52-row*0.36,0.98+row*0.16,col*0.64,0.32,0.13,0.54,[0,0,-0.34]);
  }
  // Front driver periscope + tow hooks.
  hullKit.box(armorInk,2.15,1.28,0,0.28,0.14,0.66);
  for(const s of [-1,1]) {
    hullKit.box(cyan,2.30,1.28,s*0.16,0.04,0.075,0.19);
    hullKit.box(trimSteel,3.16,0.58,s*0.72,0.22,0.12,0.12);
    // Headlight pods.
    hullKit.box(armorInk,2.86,0.92,s*1.04,0.24,0.19,0.26);
  }
  // Rear engine deck louvers & twin exhaust vents.
  plate(hullKit,oliveDk,-2.12,1.29,0,1.55,0.16,2.12,0.04);
  for(let i=0;i<5;i++) hullKit.box(armorInk,-2.65+i*0.26,1.38,0,0.12,0.04,1.62);
  for(const s of [-1,1]) {
    hullKit.box(slate,-2.88,1.02,s*0.68,0.26,0.36,0.52);
    hullKit.cylinder(0x3a241d,-3.02,1.06,s*0.68,0.11,0.16,alongX,8);
    // Tactical yellow/cyan flank identification stripes on hull deck.
    hullKit.box(yellow,1.55,1.27,s*0.92,1.15,0.03,0.18);
    hullKit.box(cyan,1.55,1.27,s*1.08,1.15,0.03,0.10);
  }
  // Twin armored treads, road wheels, idler/sprockets & side skirts.
  for(const s of [-1,1]) {
    const z=s*1.46;
    hullKit.box(armorInk,0,0.48,z,5.58,0.72,0.68);
    hullKit.cylinder(armorInk,2.78,0.56,z,0.44,0.68,alongZ,10);
    hullKit.cylinder(armorInk,-2.78,0.56,z,0.44,0.68,alongZ,10);
    // Road wheels.
    for(let w=0;w<6;w++) {
      const wx=-2.1+w*0.84;
      hullKit.cylinder(slate,wx,0.38,z,0.34,0.74,alongZ,10);
      hullKit.cylinder(oliveDk,wx,0.38,z+s*0.375,0.19,0.06,alongZ,8);
      hullKit.cylinder(trimSteel,wx,0.38,z+s*0.40,0.09,0.05,alongZ,6);
    }
    // Front/rear wheel hubs.
    hullKit.cylinder(trimSteel,2.78,0.56,z+s*0.36,0.22,0.08,alongZ,8);
    hullKit.cylinder(yellow,-2.78,0.56,z+s*0.36,0.24,0.08,alongZ,8);
    // Armored side skirts with beveled panels.
    plate(hullKit,olive,0,0.88,s*1.76,5.88,0.54,0.18,0.04);
    hullKit.box(oliveDk,0,0.64,s*1.85,5.68,0.12,0.06);
    for(let p=-2;p<=2;p++) hullKit.box(armorInk,p*1.12,0.88,s*1.86,0.04,0.50,0.03);
    hullKit.box(yellow,1.95,0.92,s*1.865,0.86,0.13,0.025);
    hullKit.box(cyan,1.95,0.79,s*1.865,0.86,0.06,0.025);
    // Front sloped mudguards.
    hullKit.box(oliveDk,3.02,0.90,s*1.48,0.62,0.16,0.76,[0,0,-0.46]);
    hullKit.box(oliveDk,-3.02,0.90,s*1.48,0.58,0.16,0.76,[0,0,0.42]);
  }
  const hullGeo = hullKit.geometry();
  const hullMesh = new THREE.Mesh(hullGeo,damageMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  hull.add(hullMesh);
  ownedGeos.push(hullGeo);

  // Glowing front headlight bulbs + additive ground beams (zero extra PointLight!).
  const beamTex = makeHeadlightBeamTex();
  const beamMat = new THREE.MeshBasicMaterial({map:beamTex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:0.75});
  const beamGeo = new THREE.PlaneGeometry(6.8,2.2).rotateX(-Math.PI/2);
  ownedTex.push(beamTex); ownedMats.push(beamMat); ownedGeos.push(beamGeo);
  for(const s of [-1,1]) {
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.08,0.11,0.18),unlit(0xfff0b0));
    bulb.position.set(2.98,0.92,s*1.04);
    hull.add(bulb);
    ownedGeos.push(bulb.geometry);
    const beam = new THREE.Mesh(beamGeo,beamMat);
    beam.position.set(6.3,0.06,s*1.04);
    hull.add(beam);
  }

  // Side stencil badges ("01 / CENTAURO-1").
  const tankMatLabel = stencil('01','CENTAURO-1',3.3,'#ffbf4a');
  for(const s of [-1,1]) {
    const sideBadge = badge(hull,tankMatLabel,1.58,0.42,-0.55,0.91,s*1.875,s>0?0:Math.PI);
    ownedGeos.push(sideBadge.geometry);
  }

  // Rotating Turret group.
  const turret = new THREE.Group();
  turret.position.set(0.12,1.30,0);
  hull.add(turret);

  const turretKit = new MeshKit();
  // Turret ring collar.
  turretKit.cylinder(armorInk,0,0.04,0,1.18,0.18,null,14);
  // Composite armored wedge turret body.
  plate(turretKit,olive,-0.08,0.38,0,2.56,0.62,2.14,0.12);
  // Sloped front cheeks.
  for(const s of [-1,1]) {
    turretKit.box(oliveDk,0.98,0.38,s*0.66,0.96,0.52,0.88,[0,s*-0.42,-0.22]);
    turretKit.box(slate,1.18,0.40,s*0.58,0.42,0.38,0.64,[0,s*-0.42,-0.22]);
    // Side smoke grenade dischargers (4 tubes per cheek).
    for(let i=0;i<4;i++) {
      turretKit.cylinder(armorInk,0.38+i*0.13,0.46,s*(1.14+i*0.015),0.055,0.28,[s*0.35,0,-1.05],6);
    }
    // Side armor skirts/stowage rails.
    turretKit.box(trimSteel,-0.58,0.46,s*1.12,1.25,0.14,0.10);
  }
  // Rear bustle ammo rack cage.
  plate(turretKit,oliveDk,-1.68,0.44,0,0.88,0.48,1.94,0.05);
  for(let i=-2;i<=2;i++) turretKit.box(armorInk,-2.16,0.44,i*0.36,0.06,0.42,0.06);
  turretKit.box(trimSteel,-2.16,0.62,0,0.07,0.06,1.88);
  turretKit.box(trimSteel,-2.16,0.26,0,0.07,0.06,1.88);
  // Top ID stripe + commander cupola + gunner optic block.
  turretKit.box(yellow,-0.15,0.70,0,1.45,0.03,0.28);
  turretKit.box(cyan,0.58,0.70,0,0.24,0.03,1.42);
  turretKit.cylinder(oliveDk,-0.24,0.76,0.56,0.40,0.20,null,10);
  turretKit.cylinder(armorInk,-0.24,0.86,0.56,0.32,0.06,null,10);
  turretKit.box(slate,0.48,0.78,-0.52,0.44,0.24,0.42);
  turretKit.box(cyan,0.71,0.79,-0.52,0.04,0.14,0.28);
  // Radio whip antenna.
  turretKit.rod(armorInk,[-1.45,0.68,-0.68],[-1.82,2.65,-0.78],0.02,5,0.5);
  turretKit.oval(cyan,-1.82,2.67,-0.78,0.055,0.055,0.055,null,6);

  const turretGeo = turretKit.geometry();
  const turretMesh = new THREE.Mesh(turretGeo,damageMat);
  turretMesh.castShadow = true;
  turretMesh.receiveShadow = true;
  turret.add(turretMesh);
  ownedGeos.push(turretGeo);

  // Recoiling 120mm main barrel group.
  const barrel = new THREE.Group();
  const barrelBaseX = 1.18;
  barrel.position.set(barrelBaseX,0.34,0);
  turret.add(barrel);

  const barrelKit = new MeshKit();
  barrelKit.box(armorInk,0.08,0,0,0.48,0.38,0.68);
  barrelKit.cylinder(oliveDk,0.62,0,0,0.145,0.92,alongX,10);
  barrelKit.cylinder(trimSteel,1.72,0,0,0.115,2.95,alongX,10);
  // Fume extractor bore evacuator.
  barrelKit.cylinder(olive,1.88,0,0,0.175,0.78,alongX,10);
  barrelKit.cylinder(yellow,1.52,0,0,0.178,0.08,alongX,10);
  barrelKit.cylinder(cyan,2.24,0,0,0.178,0.06,alongX,10);
  // Slotted muzzle brake.
  barrelKit.box(armorInk,3.26,0,0,0.34,0.24,0.28);
  barrelKit.box(slate,3.38,0,0,0.12,0.21,0.26);
  const barrelGeo = barrelKit.geometry();
  const barrelMesh = new THREE.Mesh(barrelGeo,damageMat);
  barrelMesh.castShadow = true;
  barrel.add(barrelMesh);
  ownedGeos.push(barrelGeo);

  const flashMat = flashMaterial();
  const flashSprite = new THREE.Sprite(flashMat);
  flashSprite.position.set(3.85,0,0);
  flashSprite.scale.set(2.8,2.8,1);
  flashSprite.visible = false;
  barrel.add(flashSprite);
  ownedMats.push(flashMat);

  // Roof coaxial MG mounted on commander cupola.
  const mg = new THREE.Group();
  mg.position.set(-0.24,0.88,0.56);
  turret.add(mg);

  const mgKit = new MeshKit();
  mgKit.cylinder(armorInk,0,0.14,0,0.06,0.28,null,8);
  mgKit.box(slate,0.08,0.30,0,0.52,0.16,0.14);
  mgKit.box(olive,0.04,0.28,0.14,0.24,0.19,0.14);
  mgKit.cylinder(armorInk,0.68,0.31,0,0.04,0.86,alongX,8);
  mgKit.cylinder(trimSteel,1.08,0.31,0,0.048,0.14,alongX,8);
  const mgGeo = mgKit.geometry();
  const mgMesh = new THREE.Mesh(mgGeo,damageMat);
  mg.add(mgMesh);
  ownedGeos.push(mgGeo);

  const mgFlashMat = flashMaterial();
  const mgFlash = new THREE.Sprite(mgFlashMat);
  mgFlash.position.set(1.26,0.31,0);
  mgFlash.scale.set(1.1,1.1,1);
  mgFlash.visible = false;
  mg.add(mgFlash);
  ownedMats.push(mgFlashMat);

  if(view?.scene) view.scene.add(grp);

  return {
    grp,
    hull,
    turret,
    barrel,
    mg,
    flashSprite,
    mgFlash,
    damageMat,
    barrelBaseX,
    bobTime:0,
    prevX:null,
    prevZ:null,
    dispose() {
      grp.removeFromParent();
      for(const g of ownedGeos) g.dispose();
      for(const m of ownedMats) m.dispose();
      for(const t of ownedTex) t.dispose();
    },
  };
}

export function updateTankMesh(view, mesh, tank, dt = 0.016) {
  if(!mesh || !tank) return;
  if(tank.active===false || tank.visible===false) {
    mesh.grp.visible=false;
    return;
  }
  mesh.grp.visible=true;
  const x = tank.x ?? 0, y = tank.y ?? 0, z = tank.z ?? 0;
  const angle = tank.angle ?? 0;
  const turretAngle = tank.turretAngle ?? angle;
  mesh.grp.position.set(x,y,z);
  mesh.grp.rotation.y = -angle;
  mesh.turret.rotation.y = -(turretAngle - angle);
  mesh.mg.rotation.y = -((tank.mgAngle ?? turretAngle) - turretAngle);

  // Recoil kick on 120mm cannon barrel.
  const recoil = Math.min(1,Math.max(0,tank.barrelRecoil ?? tank.recoil ?? 0));
  mesh.barrel.position.x = mesh.barrelBaseX - recoil * 0.62;

  // Muzzle flashes.
  const flash = Math.min(1,Math.max(0,(tank.muzzleTimer || 0)/.16));
  mesh.flashSprite.visible = flash > 0.01;
  if(mesh.flashSprite.visible) {
    const s = 2.1 + flash * 2.2;
    mesh.flashSprite.scale.set(s,s,1);
    mesh.flashSprite.material.opacity = Math.min(1,0.4 + flash * 0.8);
    mesh.flashSprite.material.rotation = (mesh.bobTime * 17.3) % (Math.PI * 2);
  }
  const mgFlash = Math.min(1,Math.max(0,(tank.mgMuzzleTimer || 0)/.06));
  mesh.mgFlash.visible = mgFlash > 0.01;
  if(mesh.mgFlash.visible) {
    const ms = 0.85 + mgFlash * 0.85;
    mesh.mgFlash.scale.set(ms,ms,1);
    mesh.mgFlash.material.opacity = Math.min(1,0.45 + mgFlash * 0.7);
    mesh.mgFlash.material.rotation = (mesh.bobTime * 29.1) % (Math.PI * 2);
  }

  // Subtle engine idle rumble + driving bob/tilt + firing kick tilt.
  let speed = tank.driveSpeed;
  if(speed === undefined) {
    if(tank.vx !== undefined || tank.vz !== undefined) {
      speed = Math.hypot(tank.vx || 0, tank.vz || 0);
    } else if(mesh.prevX !== null && dt > 0.001) {
      speed = Math.hypot(x - mesh.prevX, z - mesh.prevZ) / dt;
    } else speed = 0;
  }
  mesh.prevX = x; mesh.prevZ = z;
  mesh.bobTime += dt;
  const moveAmp = Math.min(1, speed / 4.5);
  if(mesh.hull) {
    const bob = Math.sin(mesh.bobTime * 16) * 0.012 * moveAmp + Math.sin(mesh.bobTime * 28) * 0.003;
    const pitch = Math.sin(mesh.bobTime * 9.5) * 0.018 * moveAmp + recoil * 0.042;
    const roll = Math.cos(mesh.bobTime * 7.2) * 0.014 * moveAmp;
    mesh.hull.position.y = bob;
    mesh.hull.rotation.z = pitch;
    mesh.hull.rotation.x = roll;
  }

  // Hit flash tint (and charred tone if wrecked).
  const hit = Math.min(1,Math.max(0,(tank.damageFlash || 0)/.2));
  if(tank.hp !== undefined && tank.hp <= 0) {
    mesh.damageMat.color.setHex(0x4a4a50);
    mesh.damageMat.emissive.setRGB(0.18 + hit * 0.4, 0.05, 0.01);
  } else {
    mesh.damageMat.color.setHex(0xffffff);
    // Successive bites can keep the flash active. Keep the tracks, turret and
    // insignia legible even when the tank is completely surrounded.
    const impact = hit * hit;
    mesh.damageMat.emissive.setRGB(impact * 0.115, impact * 0.019, impact * 0.006);
  }
}

// Roof-mounted heavy MG turret for the supply truck. Forward is +X.
export function buildGunTruckTurret(view) {
  const pivot = new THREE.Group();
  pivot.name = 'GunTruckTurret';
  const mat = makeCelLambert();
  const kit = new MeshKit();
  const gunDark = 0x1c2432, gunSteel = 0x566977, olive = 0x4b5e4c, brass = 0xffb33e;
  // Base pintle ring and pedestal column.
  kit.cylinder(gunDark,0,0.06,0,0.44,0.12,null,12);
  kit.cylinder(olive,0,0.34,0,0.11,0.52,null,8);
  kit.box(gunSteel,0,0.56,0,0.22,0.12,0.24);
  // Sloped armored gun shield.
  plate(kit,olive,0.28,0.68,0,0.10,0.48,0.72,0.025,[0,0,-0.16]);
  kit.box(gunDark,0.31,0.72,0,0.09,0.11,0.18);
  // Receiver, side ammo can, perforated barrel & spade grips.
  kit.box(gunDark,0.16,0.66,0,0.62,0.19,0.17);
  kit.box(olive,0.12,0.61,0.19,0.28,0.24,0.16);
  kit.box(brass,0.12,0.71,0.13,0.18,0.05,0.11);
  kit.cylinder(gunSteel,0.82,0.67,0,0.052,0.92,alongX,9);
  kit.cylinder(gunDark,1.26,0.67,0,0.062,0.16,alongX,9);
  for(const s of [-1,1]) kit.rod(gunDark,[-0.18,0.66,s*0.09],[-0.26,0.58,s*0.14],0.022,6);
  const geo = kit.geometry();
  const turretMesh = new THREE.Mesh(geo,mat);
  turretMesh.castShadow = true;
  pivot.add(turretMesh);

  const flashMat = flashMaterial();
  const flashSprite = new THREE.Sprite(flashMat);
  flashSprite.position.set(1.48,0.67,0);
  flashSprite.scale.set(1.25,1.25,1);
  flashSprite.visible = false;
  pivot.add(flashSprite);

  return {
    pivot,
    flashSprite,
    dispose() {
      pivot.removeFromParent();
      geo.dispose();
      mat.dispose();
      flashMat.dispose();
    },
  };
}
