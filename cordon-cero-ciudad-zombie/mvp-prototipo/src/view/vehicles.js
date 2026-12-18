import * as THREE from '../../vendor/three.module.js';
import { MeshKit, seeded } from './meshKit.js';
import { createCanvasTexture } from './textures.js';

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

function detail(entry,paint,metal,variant) {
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
  // Bits of safety glass catch the light beside the broken pane.
  const rand=seeded(9128+variant), shard=new THREE.PlaneGeometry(1,1);
  for(let i=0;i<14;i++) {
    const s=i%2?1:-1;
    metal.add(shard,i%3?0x9cb6c1:0x527892,s*(1+rand()*.78),.018+rand()*.009,rand()*1.8-1.11,
      .025+rand()*.093,.021+rand()*.042,1,[-Math.PI/2,0,rand()*6.28]);
  }
  shard.dispose();
}

// Batch the static models only. The original transforms remain available for
// interaction and the rotating emergency lights stay in their original groups.
export function dressVehicles(view) {
  const body=new MeshKit(),trim=new MeshKit();
  let palette;
  const packedWraps=[];
  for(const [i,entry] of view.vehicleEntries.entries()) {
    if(!entry.upgraded) continue;
    if(!palette) entry.modelWrap.traverse(o=>{ palette ??= o.material?.map?.image; });
    if(!palette) continue;
    const paint=new MeshKit(),metal=new MeshKit();
    packModel(entry.modelWrap,paint,i);
    detail(entry,paint,metal,i);
    const {x,z,rot}=entry.v;
    const model=paint.geometry(), extras=metal.geometry();
    body.add(model,0xffffff,x,0,z,1,1,1,[0,rot,0]);
    trim.add(extras,0xffffff,x,0,z,1,1,1,[0,rot,0]);
    model.dispose(); extras.dispose();
    entry.modelWrap.visible=false;
    packedWraps.push(entry.modelWrap);
  }
  if(!palette) return;
  const material=new THREE.MeshStandardMaterial({map:makeAtlas(palette),vertexColors:true,roughness:.48,metalness:.18});
  for(const wrap of packedWraps) {
    wrap.clear();
    wrap.removeFromParent();
  }
  const cars=body.mesh(material);
  cars.name='Vehículos abandonados';
  view.scene.add(cars);
  const accessories=trim.mesh(new THREE.MeshLambertMaterial({vertexColors:true}),false);
  accessories.name='Rotativos y piezas';
  view.scene.add(accessories);
  if(view.truckModelWrap && !view.truckModelWrap.children.includes(view.truckFallback)) {
    const truck=new MeshKit();
    packModel(view.truckModelWrap,truck,1);
    view.truckModelWrap.visible=false;
    view.truckModelWrap.clear();
    view.truckModelWrap.removeFromParent();
    view.truckMesh.add(truck.mesh(material));
  }
}
