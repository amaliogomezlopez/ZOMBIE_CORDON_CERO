import * as THREE from '../../vendor/three.module.js';
import { createCanvasTexture } from './textures.js';
import { MeshKit, seeded } from './meshKit.js';
import { stencil } from './arsenalStyle.js';
import { landmarks } from './landmarks.js';

const ink = 0x141d2e, steel = 0x344962, edge = 0x738596, warm = 0xffb557;
const tau = Math.PI * 2;

function districtSky(scene,light) {
  const rand = seeded(8204);
  const map = createCanvasTexture(2048,1024,(ctx,w,h) => {
    const grad = ctx.createLinearGradient(0,0,0,h*.53);
    const palette=light==='sunrise'?['#17151f','#33262f','#6b3633','#a8502f','#d98a42']:
      light==='day'?['#343b40','#535b57','#777a68','#9c9070','#b39c6c']:
      ['#06050c','#0e0a16','#26101c','#5a1a20','#a23c24'];
    for(const [i,at] of [0,.47,.77,.91,1].entries())grad.addColorStop(at,palette[i]);
    ctx.fillStyle=grad; ctx.fillRect(0,0,w,h);
    const moonX=light==='sunrise'?1336:1550, moonY=light==='sunrise'?435:380;
    const halo=ctx.createRadialGradient(moonX,moonY,30,moonX,moonY,190);
    halo.addColorStop(0,light?'#fff5bfdd':'#ff5a34cc'); halo.addColorStop(.38,light?'#ffcd716b':'#c0241c66'); halo.addColorStop(1,'#a0181800');
    ctx.fillStyle=halo; ctx.fillRect(moonX-190,moonY-190,380,380);
    for(let i=0;!light&&i<800;i++) {
      const x=rand()*w,y=rand()*460;
      ctx.fillStyle=i%3?'#d8fbff9c':'#d4f1ff42';
      ctx.fillRect(x,y,1.3,1.3);
      if(i%36===0) { ctx.fillRect(x-2,y,5,1); ctx.fillRect(x,y-2,1,5); }
    }
    // Luna de sangre, enorme y con los mares marcados. De día, un sol enfermo.
    ctx.fillStyle=light?'#ffe2a0':'#e8583a';
    ctx.beginPath(); ctx.ellipse(moonX,moonY,light?20:44,light?18.6:41,0,0,tau); ctx.fill();
    if(!light) for(const [x,y,r] of [[-14,-10,13],[10,-16,8],[16,6,11],[-6,14,9],[-24,8,6],[2,-2,6]]) {
      ctx.fillStyle='#8f2420a0'; ctx.beginPath(); ctx.ellipse(moonX+x,moonY+y,r,r*.85,0,0,tau); ctx.fill();
    }
    // Hard-edged, overlapping strips read as low, wind-torn storm clouds.
    for(let i=0;i<86;i++) {
      const x=rand()*w,y=258+rand()*218, span=rand()*145+26;
      const shape=[[x-span,y+3]];
      for(let j=0;j<12;j++) shape.push([x-span+span*j/6,y-(5+14*rand())*Math.sin(Math.PI*j/12)]);
      shape.push([x+span,y-3],[x+span*.57,y+2],[x-span*.39,y+6]);
      for(const shift of [0,x<180?w:-w]) {
        ctx.beginPath();
        for(const [u,v] of shape) ctx.lineTo(u+shift,v);
        ctx.fillStyle=light?(i%3?'#ffefe256':'#834e7736'):(i%3?'#0b0810a8':'#1a0c1690'); ctx.fill();
        ctx.fillStyle=light?'#fff8e596':'#c0382850'; ctx.fillRect(x-span*.52+shift,y+4,span*.66,1);
      }
    }
  },{ anisotropy:1 });
  // Rotation only. The sky tracks camera motion without ever intersecting the map.
  const mat = new THREE.ShaderMaterial({
    uniforms:{sky:{value:map}}, side:THREE.BackSide, depthWrite:false,
    vertexShader:`
      varying vec2 vUV;
      void main() {
        vUV=uv;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader:`
      uniform sampler2D sky;
      varying vec2 vUV;
      void main() {
        gl_FragColor=texture2D(sky,vUV);
        #include <colorspace_fragment>
      }`
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1,72,32),mat);
  shell.frustumCulled=false; shell.renderOrder=12; scene.add(shell);
}

function skyline(scene,light,mapId) {
  const rand=seeded(1819);
  // All distant towers share a window atlas and a single draw. Random UV offsets
  // break up repetitions while keeping floor heights comparable in perspective.
  const wall = createCanvasTexture(512,512,(g,w,h)=>{
    g.fillStyle=light?'#80747c':'#121119'; g.fillRect(0,0,w,h);
    const walls=light?['#6f625c','#5e534f','#74624f','#5c5a58','#7a6a58']:['#1c1c28','#14131d','#1f1e2a','#191924','#121119'];
    for(let i=0;i<32;i++) for(let j=0;j<32;j++) {
      g.fillStyle=walls[Math.floor(rand()*5)];
      g.fillRect(i*16,j*16,15,14);
      const lit=rand();
      g.fillStyle=lit<.03?'#ffb04a':lit<.045?'#c8402a':light&&lit<.2?'#5c5a56':light?'#3a3a40':'#0b0a12';
      g.fillRect(i*16+3,j*16+3,10,7);
      if(rand()<.43) {
        g.fillStyle='#142238bf'; g.fillRect(i*16+6,j*16+3,1,8);
      }
    }
  },{wrap:true,anisotropy:2});
  const towers = new MeshKit(), roofs = new MeshKit();
  for(let row=0;row<2;row++) {
    const count=row?39:28;
    for(let j=0;j<count;j++) {
      const angle=(j+row*.43)*tau/count;
      const radius=(row?108:72)+rand()*12;
      const x=Math.sin(angle)*radius,z=-Math.cos(angle)*radius;
      if(mapId==='puerto'&&z>17&&x<40)continue;
      if(mapId==='aeropuerto'&&z<0&&Math.abs(x)<32)continue;
      const h=light?6+rand()*(row?23:9):7+rand()*(row?37:22);
      const width=13+rand()*9,depth=8+rand()*9;
      const color=row?0xa9aac9:0xf0f0ff;
      const start=towers.uv.length, dx=rand(),dy=rand();
      towers.box(color,x,h*.5-.27,z,width,h,depth);
      for(let i=start;i<towers.uv.length;i+=2) {
        towers.uv[i]=dx+towers.uv[i]*width/62;
        towers.uv[i+1]=dy+towers.uv[i+1]*h/82;
      }
      roofs.box(light?0x775762:ink,x,h-.14,z,width+.2,.36,depth+.2);
      roofs.box(light?0x925c56:0x243451,x-width*.12,h+1,z,width*.45,2.1,depth*.72);
      if(j%3===0) {
        roofs.box(ink,x,h+3,z,.19,7,.19);
        roofs.box(0xff674e,x,h+6.6,z,.4,.4,.4);
      }
    }
  }
  scene.add(towers.mesh(new THREE.MeshBasicMaterial({map:wall,vertexColors:true,toneMapped:false}),false));
  scene.add(roofs.mesh(new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false));
}

function pharmacy(k,lit) {
  // Pharmacy on the NW corner. The window boxes and door are actual recesses,
  // with a shallow diorama behind the frame visible at street level.
  const teal=0x266652, cream=0xf1dfae, stone=0x958583;
  const z=-14;
  k.box(ink,-23,1.66,z+.08,8.35,3.32,.15);
  lit.box(0xc87c3b,-23,1.65,z+.172,8.14,3.1,.04);
  const bottleColors=[0xf1d193,0x67969d,0xbc7544,0xecd8bb,0x7d967d];
  const rand=seeded(1914);
  // Lit back shelving and individually labelled packages.
  for(let row=0;row<3;row++) {
    const y=.77+.66*row;
    lit.box(0x513129,-22.05,y,z+.38,5.74,.083,.4);
    lit.box(0xe4ab58,-22.05,y+.03,z+.56,5.74,.04,.05);
    for(let i=0;i<16;i++) {
      if(rand()<.18) continue;
      const x=-24.65+i*.348,h=.18+rand()*.32, w=.16+rand()*.14;
      lit.box(bottleColors[Math.floor(rand()*5)],x,y+.05+h*.5,z+.361,w,h,.173);
      lit.box(i%3?0xffebc1:teal,x,y+.05+h*.62,z+.451,w*.91,h*.24,.012);
      if(i%4===0) lit.box(ink,x,y+h+.073,z+.36,w*.75,.052,.14);
    }
  }
  for(const x of [-27.06,-25.1,-23.07,-21.04,-19.05]) k.box(ink,x,1.573,z+.62,.1,3.144,.13);
  k.box(stone,-22.05,.34,z+.33,6.03,.68,.67);
  k.box(ink,-22.05,.69,z+.38,6.1,.092,.75);
  k.box(cream,-22.05,.748,z+.38,6.1,.035,.75);
  k.box(ink,-23.04,2.77,z+.64,8.15,.095,.13);
  for(const x of [-27.13,-19]) k.box(ink,x,1.66,z+.43,.12,3.32,.67);
  // Door and illuminated prescription cross.
  k.box(ink,-26.06,.42,z+.56,1.92,.84,.12);
  k.box(steel,-26.06,.4,z+.655,1.72,.64,.06);
  k.box(ink,-26.06,2.38,z+.56,1.92,.088,.12);
  k.box(cream,-26.06,.085,z+.83,2.04,.17,.8);
  k.box(ink,-25.32,1.14,z+.66,.064,.53,.084);
  lit.box(cream,-26.06,1.64,z+.663,.72,.72,.034);
  for(const [w,h] of [[.59,.19],[.19,.59]]) lit.box(teal,-26.06,1.64,z+.689,w,h,.031);
  // Scalloped canopy with alternating canvas gores and a rolled edge.
  const count=15, pitch=6.22/count;
  for(let i=0;i<count;i++) {
    const x=-25.17+pitch*(i+.5),c=i%2?cream:teal;
    k.box(c,x,3,z+.96,pitch+.001,.05,1.53,[.396,0,0]);
    k.box(c,x,2.651,z+1.661,pitch,.145,.065);
    k.oval(c,x,2.584,z+1.661,pitch*.5,.135,.034,null,8);
  }
  k.rod(ink,[-25.2,2.711,z+1.667],[-18.93,2.711,z+1.667],.033);
  for(const x of [-25.16,-18.96]) k.rod(ink,[x,2.24,z+.59],[x,2.59,z+1.6],.042);
  // Keep the bevels separated in depth (including at the FPV near plane).
  for(const [w,h,depth,c] of [[2.03,.83,.3,ink],[1.84,.64,.465,0x178437],[1.7,.49,.5,0x90ff80],[1.59,.37,.545,0x08ef49]]) {
    const dst=c===ink?k:lit;
    dst.box(c,-17.91,3.97,z+depth,w,h,.12);
    dst.box(c,-17.91,3.97,z+depth+.009,h,w,.12);
  }
}

function ivy(k,x,y,z,seed) {
  const rand=seeded(seed);
  const greens=[0x405737,0x677c3e,0x738540,0x3c5a36];
  for(let j=0;j<9;j++) {
    const dx=x+(j-4)*.36, l=1.1+rand()*2.9;
    k.rod(0x263e30,[dx,y,z],[dx-.2,y-l,z+.04],.029,5);
    for(let i=0;i<l/.21;i++) {
      const d=(i%2?1:-1);
      const px=dx+d*.11-i*.013, py=y-.2*i;
      k.oval(greens[Math.floor(rand()*greens.length)],px,py,z+.046+rand()*.09,.124,.234,.048,[.06,0,d*.64],5);
    }
  }
}

function rubblePile(k, x, y, z, scale = 1, seed = 1) {
  const rand = seeded(seed);
  const cols = [0x67636c, 0x524c58, 0x7c7170, 0x6f4a41, 0x3b3844];
  const count = 5;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * tau + rand() * 0.65;
    const dist = (0.12 + rand() * 0.48) * scale;
    const bw = (0.28 + rand() * 0.46) * scale;
    const bh = (0.16 + rand() * 0.28) * scale;
    const bd = (0.24 + rand() * 0.38) * scale;
    k.box(
      cols[Math.floor(rand() * cols.length)],
      x + Math.cos(a) * dist,
      y + bh * 0.42,
      z + Math.sin(a) * dist,
      bw, bh, bd,
      [(rand() - 0.5) * 0.55, rand() * tau, (rand() - 0.5) * 0.55]
    );
  }
  // Protruding bent rebar rod
  k.rod(
    ink,
    [x - 0.1 * scale, y + 0.08 * scale, z],
    [x + (rand() - 0.2) * 0.72 * scale, y + (0.48 + rand() * 0.28) * scale, z + (rand() - 0.5) * 0.45 * scale],
    0.028 * Math.max(0.8, scale),
    5
  );
}

function fallenLamp(k, lit, basePt, midPt, tipPt, litFlicker = false) {
  // Snapped collar stub at base + kinked pole + angled lamp head
  k.cylinder(ink, basePt[0], basePt[1] + 0.08, basePt[2], 0.22, 0.18, null, 7);
  k.rod(steel, basePt, midPt, 0.098, 6, 0.88);
  k.rod(steel, midPt, tipPt, 0.082, 6, 0.85);
  k.cylinder(0x9b6946, midPt[0], midPt[1], midPt[2], 0.128, 0.16, [0.45, 0, 0.5], 6);
  const dx = tipPt[0] - midPt[0], dy = tipPt[1] - midPt[1], dz = tipPt[2] - midPt[2];
  const yaw = Math.atan2(dx, dz);
  k.box(ink, tipPt[0], tipPt[1], tipPt[2], 0.52, 0.2, 0.74, [0.38, yaw, 0.24]);
  k.box(0xb27943, tipPt[0], tipPt[1] - 0.08, tipPt[2], 0.46, 0.06, 0.66, [0.38, yaw, 0.24]);
  if (litFlicker) {
    lit.box(0xff9b3f, tipPt[0], tipPt[1] - 0.12, tipPt[2], 0.34, 0.045, 0.32, [0.38, yaw, 0.24]);
  }
}

function tiltedAC(k, x, y, z, yaw = 0, tx = 0.08, tz = -0.13) {
  k.box(ink, x, y + 0.52, z, 1.56, 0.96, 1.18, [tx, yaw, tz]);
  k.box(0x525e6b, x, y + 0.54, z, 1.46, 0.84, 1.10, [tx, yaw, tz]);
  k.cylinder(ink, x - 0.22, y + 0.98, z, 0.34, 0.12, [tx, yaw, tz], 7);
  // Popped side service panel leaning askew
  k.box(0x6d7d8c, x + 0.66, y + 0.48, z + 0.18, 0.09, 0.72, 0.82, [tx, yaw + 0.22, tz - 0.35]);
}

function snappedAntenna(k, x, y, z, yaw = 0, lean = 0.82) {
  const dirX = Math.cos(yaw), dirZ = Math.sin(yaw);
  const mid = [x, y + 1.9, z];
  const tip = [x + dirX * Math.sin(lean) * 2.5, y + 1.9 + Math.cos(lean) * 2.5, z + dirZ * Math.sin(lean) * 2.5];
  k.rod(ink, [x, y, z], mid, 0.08, 5);
  k.rod(steel, mid, tip, 0.058, 5);
  k.rod(ink, [mid[0] + (tip[0] - mid[0]) * 0.45 - dirZ * 0.6, mid[1] + (tip[1] - mid[1]) * 0.45, mid[2] + (tip[2] - mid[2]) * 0.45 + dirX * 0.6],
    [mid[0] + (tip[0] - mid[0]) * 0.45 + dirZ * 0.6, mid[1] + (tip[1] - mid[1]) * 0.45 - 0.22, mid[2] + (tip[2] - mid[2]) * 0.45 - dirX * 0.6],
    0.032, 4);
  k.rod(ink, [tip[0] - dirZ * 0.42, tip[1] + 0.08, tip[2] + dirX * 0.42],
    [tip[0] + dirZ * 0.42, tip[1] - 0.14, tip[2] - dirX * 0.42],
    0.028, 4);
}

function tippedDumpster(k, x, y, z, yaw = 0, rand) {
  // Knocked-over dumpster resting on its side with popped lid + spilled garbage bags
  const rot = [Math.PI * 0.47, yaw, 0.08];
  k.box(ink, x, y + 0.56, z, 2.08, 1.12, 1.18, rot);
  k.box(0x375d5c, x, y + 0.58, z, 1.98, 0.96, 1.24, rot);
  // Crooked lid propped against ground in front
  const ox = Math.sin(yaw) * 0.95, oz = Math.cos(yaw) * 0.95;
  k.box(ink, x + ox, y + 0.34, z + oz, 2.12, 0.11, 1.26, [0.58, yaw + 0.18, 0.12]);
  // Spilled dark trash bags & cardboard box
  for (let i = 0; i < 3; i++) {
    const bx = x + ox * (1.1 + rand() * 0.55) + (rand() - 0.5) * 1.1;
    const bz = z + oz * (1.1 + rand() * 0.55) + (rand() - 0.5) * 0.85;
    const r = 0.24 + rand() * 0.16;
    k.oval(0x212838, bx, y + r * 0.65, bz, r * 1.15, r * 0.72, r * 0.92, null, 6);
  }
  k.box(0x8e6b46, x + ox * 0.9 - oz * 0.65, y + 0.16, z + oz * 0.9 + ox * 0.65, 0.54, 0.28, 0.44, [0.1, yaw + 0.65, 0.08]);
}

function bustedKiosk(k, lit, x, y, z, yaw = 0, flicker = false) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  k.box(ink, x, y + 0.96, z, 1.56, 1.92, 0.92, [0.05, yaw, -0.07]);
  k.box(0x4c5864, x, y + 0.94, z, 1.44, 1.74, 0.84, [0.05, yaw, -0.07]);
  // Smashed dark display window + crooked awning cap
  k.box(0x131724, x + s * 0.39, y + 1.14, z + c * 0.39, 1.16, 0.92, 0.14, [0.05, yaw, -0.07]);
  k.box(0x7c3e32, x, y + 1.98, z + c * 0.16, 1.82, 0.14, 1.18, [0.22, yaw, -0.14]);
  if (flicker) {
    lit.box(0xff9f45, x + s * 0.48, y + 1.72, z + c * 0.48, 0.92, 0.08, 0.05, [0.05, yaw, -0.07]);
  }
  // Spilled magazine/newspaper stacks on pavement
  k.box(0xc9bda1, x + s * 0.72 + c * 0.3, y + 0.09, z + c * 0.72 - s * 0.3, 0.42, 0.18, 0.32, [0, yaw + 0.45, 0]);
  k.box(0x887e6c, x + s * 0.86 - c * 0.22, y + 0.05, z + c * 0.86 + s * 0.22, 0.38, 0.1, 0.28, [0.08, yaw - 0.55, 0]);
}

function tippedBarrier(k, lit, x, y, z, yaw = 0, smallLit = true) {
  // Knocked-over sawhorse / curb barricade remnant lying obliquely
  const r = [0.68, yaw, 0.14];
  k.box(ink, x, y + 0.34, z, 1.76, 0.28, 0.14, r);
  k.box(0xd97334, x, y + 0.35, z, 1.66, 0.20, 0.16, r);
  k.box(0xe6dfd0, x - Math.cos(yaw) * 0.42, y + 0.35, z + Math.sin(yaw) * 0.42, 0.28, 0.21, 0.17, r);
  k.box(0xe6dfd0, x + Math.cos(yaw) * 0.38, y + 0.35, z - Math.sin(yaw) * 0.38, 0.28, 0.21, 0.17, r);
  for (const s of [-0.62, 0.62]) {
    const ox = Math.cos(yaw) * s, oz = -Math.sin(yaw) * s;
    k.box(0x3a404d, x + ox, y + 0.18, z + oz, 0.12, 0.62, 0.34, [0.85, yaw, 0.08]);
  }
  if (smallLit) {
    lit.box(0xff9b38, x + Math.cos(yaw) * 0.68, y + 0.46, z - Math.sin(yaw) * 0.68, 0.14, 0.12, 0.14, r);
  }
}

function leaningPlywood(k, x, y, z, w, h, yaw = 0, lean = 0.24) {
  k.box(ink, x, y + h * 0.48, z, w + 0.08, h + 0.06, 0.07, [-lean, yaw, 0.06]);
  k.box(0x7c5a3b, x, y + h * 0.48, z, w, h, 0.08, [-lean, yaw, 0.06]);
  k.box(0x5e452b, x, y + h * 0.50, z, w * 0.94, 0.14, 0.10, [-lean, yaw, 0.06]);
}

function hangingBladeSign(k, lit, x, y, z, dirZ, color, tilt = 0.25) {
  // Crooked projecting vertical shop sign hung off one surviving bracket
  k.rod(ink, [x, y + 0.52, z], [x, y + 0.52, z + dirZ * 0.95], 0.036, 5);
  k.rod(ink, [x, y - 0.38, z], [x, y - 0.52, z + dirZ * 0.46], 0.028, 5);
  k.box(ink, x, y, z + dirZ * 0.85, 0.16, 1.38, 0.72, [dirZ * tilt, 0, 0.11]);
  lit.box(color, x + 0.085, y + 0.08, z + dirZ * 0.85, 0.03, 0.58, 0.44, [dirZ * tilt, 0, 0.11]);
  lit.box(color, x - 0.085, y + 0.08, z + dirZ * 0.85, 0.03, 0.58, 0.44, [dirZ * tilt, 0, 0.11]);
}

function scatteredCurbPlanks(k, quad, x, z, spread, count, rand) {
  const plankCols = [0x7a5c3c, 0x5e452b, 0x9b7953];
  const sheetCols = [0xc8be9e, 0xa8926d, 0x8b7e68];
  for (let i = 0; i < count; i++) {
    const px = x + (rand() - 0.5) * spread * 2;
    const pz = z + (rand() - 0.5) * spread * 1.4;
    if (i % 3 === 0) {
      k.box(plankCols[i % plankCols.length], px, 0.04, pz, 0.78 + rand() * 0.65, 0.05, 0.14 + rand() * 0.08, [0, rand() * tau, (rand() - 0.5) * 0.14]);
    } else {
      const w = 0.28 + rand() * 0.34;
      k.add(quad, sheetCols[i % sheetCols.length], px, 0.032, pz, w, w * 0.72, 1, [-Math.PI * 0.5, 0, rand() * tau]);
    }
  }
}

function architecture(view,k,lit) {
  const {scene, world}=view;
  for(const b of world.buildings) {
    if(b.model)continue;
    const {cx:x,cz:z,w,h,d}=b;
    const dx=-Math.sign(x), dz=-Math.sign(z);
    const fx=x+dx*w/2, fz=z+dz*d/2;
    const tone=b.style==='brick'?0xb0a09b:b.style==='office'?0x727d93:0x89797b;
    // Raised roof parapets, gutter, corner piers, the shadow under the sill.
    for(const s of [-1,1]) {
      k.box(steel,x+s*w/2,h+.79,z,.26,.56,d);
      k.box(edge,x+s*w/2,h+1.08,z,.35,.095,d+.25);
      k.box(steel,x,h+.79,z+s*d/2,w,.56,.26);
      k.box(edge,x,h+1.08,z+s*d/2,w,.095,.35);
      k.box(tone,x+s*(w/2-.16),h/2,fz,.41,h,.37);
      k.box(tone,fx,h/2,z+s*(d/2-.16),.37,h,.41);
    }
    for(const [y,c,depth] of [[h-.21,ink,.33],[h-.085,tone,.51],[h*.28,steel,.31]]) {
      k.box(c,x,y,fz,w,.125,depth); k.box(c,fx,y,z,depth,.125,d);
    }
    if(!b.sign) continue;
    // A projecting fire escape faces each avenue. The ladder runs across the
    // side wall so it never collides visually with the main shop sign.
    const levels=Math.floor((h-4.9)/3.1);
    const cx=fx+dx*.78, cz=z-dz*.19*d;
    for(let j=0;j<levels;j++) {
      const y=4.8+j*3.1;
      k.box(ink,cx,y,cz,1.55,.18,4.7);
      k.box(steel,cx,y+.09,cz,1.56,.055,4.7);
      for(const sy of [.54,1.1]) k.box(ink,cx+.69*dx,y+sy,cz,.06,.067,4.7);
      for(let r=-5;r<=5;r++) k.box(ink,cx+dx*.69,y+.59,cz+r*.46,.046,1.06,.049);
      for(const s of [-1,1]) {
        k.rod(ink,[fx,y-1.11,cz+s*1.72],[cx+dx*.69,y,cz+s*1.72],.072,5);
        k.box(ink,cx,y+1.1,cz+s*2.3,1.42,.061,.079);
        k.box(ink,cx+dx*.68,y-1.47,cz+1.12+s*.31,.083,3.06,.069);
      }
      for(let t=0;t<7;t++) k.box(steel,cx+dx*.68,y-.38-t*.4,cz+1.12,.071,.056,.69);
    }
    const px=x-dx*w*.415, pz=fz+dz*.23;
    k.cylinder(steel,px,h*.5,pz,.106,h,null,8);
    for(let py=1;py<h;py+=2.6) k.cylinder(ink,px,py,pz,.135,.137,null,8);
    k.box(ink,px-dx*.6,1.5,pz,.93,1.36,.3);
    k.box(edge,px-dx*.6,1.5,pz+dz*.132,.84,1.22,.12);
    for(let j=0;j<6;j++) k.box(ink,px-dx*.6,1.8-j*.071,pz+dz*.206,.53,.031,.034);
    if(b.id==='b-nw') {
      pharmacy(k,lit); ivy(k,fx-1.63,8.79,fz+.39,1234); ivy(k,x-3,h+.8,fz+.38,1448);
      const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:view.glowGreen,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.46}));
      halo.position.set(-17.91,3.97,-13.02); halo.scale.setScalar(3.41); scene.add(halo);
      let haloOnline=null;
      halo.onBeforeRender=()=>{
        const online=view.world.power.online;
        if(online===haloOnline) return;
        haloOnline=online;
        halo.material.opacity=online ? .39 : .015;
      };
    } else {
      const color=b.id==='b-ne'?0xb05f37:b.id==='b-se'?0x30657b:0x83484a;
      const sx=x+dx*3.5;
      // Skew awnings at jaunty post-apocalyptic angles with flickering broken light strips
      const skewRoll=b.id==='b-sw'?0.085:b.id==='b-se'?-0.06:0.032;
      const sagY=b.id==='b-sw'?-0.16:b.id==='b-se'?-0.11:0;
      k.box(color,sx,3.1+sagY,fz+dz*.77,8.31,.16,1.6,[dz*.2,0,skewRoll]);
      k.box(ink,sx,2.91+sagY,fz+dz*1.54,8.41,.2,.13,[0,0,skewRoll]);
      const stripCol=b.id==='b-se'?0x86dfff:warm;
      if(b.id==='b-sw' || b.id==='b-se') {
        // Cracked awning light strip broken into flickering segments
        lit.box(stripCol,sx-2.4,2.89+sagY-skewRoll*2.4,fz+dz*1.617,2.4,.052,.035,[0,0,skewRoll]);
        lit.box(stripCol,sx+1.8,2.89+sagY+skewRoll*1.8,fz+dz*1.617,1.9,.052,.035,[0,0,skewRoll]);
      } else {
        lit.box(stripCol,sx,2.89,fz+dz*1.617,8.14,.051,.035,[0,0,skewRoll]);
      }
      // Left brace intact; right brace snapped & dangling on b-sw
      k.rod(ink,[sx-3.8,2.41,fz],[sx-3.8,2.9+sagY-skewRoll*3.8,fz+dz*1.5],.059);
      if(b.id==='b-sw') {
        k.rod(ink,[sx+3.8,2.9+sagY+skewRoll*3.8,fz+dz*1.5],[sx+3.55,1.95,fz+dz*1.32],.056);
      } else {
        k.rod(ink,[sx+3.8,2.41,fz],[sx+3.8,2.9+sagY+skewRoll*3.8,fz+dz*1.5],.059);
      }
      if(b.id==='b-sw') ivy(k,x+dx*5.96,9.1,fz-.44,359);
      if(b.id==='b-ne') hangingBladeSign(k,lit,17.8,4.7,fz,dz,0xffb148,0.28);
      if(b.id==='b-sw') hangingBladeSign(k,lit,-22.4,4.6,fz,dz,0xff6c4f,0.32);
    }
    // Leaning plywood boards against storefronts & doorways
    if(b.id==='b-nw') {
      leaningPlywood(k,-18.2,0,fz+0.32,1.15,1.85,0.08,0.24);
      rubblePile(k,-18.5,h+0.02,-14.8,1.15,7101);
      rubblePile(k,-33.5,h+0.02,-15.0,0.95,7102);
      tiltedAC(k,-21.2,h+0.02,-16.1,0.32,0.09,-0.12);
      snappedAntenna(k,-24.2,h+0.02,-15.4,0.6,0.92);
      // Draped broken streetlamp hanging across the SE roof parapet rim
      fallenLamp(k,lit,[-18.4,h+0.12,-16.6],[-18.0,h+1.08,-13.95],[-17.5,h-1.15,-12.75],true);
    } else if(b.id==='b-ne') {
      leaningPlywood(k,20.4,0,fz+0.32,1.25,1.95,-0.1,0.22);
      leaningPlywood(k,25.8,0,fz+0.34,1.05,1.72,0.14,0.27);
      rubblePile(k,19.0,h+0.02,-14.8,1.2,7103);
      rubblePile(k,32.5,h+0.02,-15.1,1.05,7104);
      tiltedAC(k,22.5,h+0.02,-16.2,-0.25,0.07,0.14);
      snappedAntenna(k,32.8,h+0.02,-16.0,2.4,0.88);
      fallenLamp(k,lit,[17.4,h+0.12,-16.2],[16.3,h+1.08,-14.0],[15.4,h-1.05,-13.0],false);
    } else if(b.id==='b-sw') {
      leaningPlywood(k,-24.2,0,fz-0.32,1.2,1.9,Math.PI+0.12,0.24);
      leaningPlywood(k,-27.6,0,fz-0.32,1.05,1.65,Math.PI-0.08,0.28);
      rubblePile(k,-23.2,h+0.02,12.4,1.15,7105);
      rubblePile(k,-34.8,h+0.02,12.8,0.95,7106);
      tiltedAC(k,-26.8,h+0.02,14.0,0.48,-0.11,0.09);
      snappedAntenna(k,-32.2,h+0.02,14.2,-0.7,0.95);
      // Collapsed streetlamp leaning onto the skewed awning edge
      fallenLamp(k,lit,[-20.5,0.08,9.15],[-22.4,2.86,10.45],[-24.1,3.04,11.12],true);
    } else if(b.id==='b-se') {
      leaningPlywood(k,24.6,0,fz-0.32,1.18,1.82,Math.PI-0.1,0.25);
      leaningPlywood(k,28.0,0,fz-0.32,1.0,1.6,Math.PI+0.16,0.22);
      rubblePile(k,24.0,h+0.02,13.4,1.1,7107);
      tiltedAC(k,27.5,h+0.02,14.6,-0.38,0.1,-0.08);
      snappedAntenna(k,33.2,h+0.02,15.0,-2.1,0.8);
    }
    // A water tower and utility lines break up the roof silhouette.
    if(x<0) {
      const tx=x-w*.27,tz=z-d*.28;
      for(const i of [-1,1]) for(const j of [-1,1]) k.box(ink,tx+i*.87,h+1.46,tz+j*.87,.17,2.02,.17);
      k.cylinder(0x855b49,tx,h+3.68,tz,1.6,2.93,null,14);
      for(const y of [2.28,3.13,4.35,5.11]) k.cylinder(ink,tx,h+y,tz,1.63,.092,null,14);
      k.cylinder(steel,tx,h+5.67,tz,1.86,1.02,null,14,.08);
    }
  }
}

function street(view,k,lit) {
  const rand=seeded(9012);
  for(const s of [-1,1]) {
    for(const dir of [-1,1]) {
      // Short curb cuts at crossings, blocks with a real riser along the gutter.
      for(let j=0;j<32;j++) {
        const color=j%4?0x9d8c83:0x807680;
        if(dir<0 || j<18) k.box(color,s*10.1,.048,dir*(8.5+j),.27,j>0&&j<5?.07:.18,.978);
        k.box(color,dir*(10.5+j),.048,s*8.1,.978,j>0&&j<4?.07:.18,.27);
      }
      for(const x of [15.15,17.4,20.8,24.3,27.8,31.3]) {
        const z=dir*8.63;
        const hash=Math.abs(Math.sin(s*19.3+dir*7.1+x*3.7));
        if(hash<0.12) {
          // Snapped bollard stub with fallen top beside curb
          k.cylinder(steel,s*x,.07,z,.154,.14,null,8);
          k.cylinder(ink,s*x,.18,z,.096,.24,[0.18,0,s*0.22],8);
          k.cylinder(ink,s*x+0.34,.09,z+dir*0.18,.094,.52,[0,0.4,Math.PI*0.48],7);
          k.cylinder(0xd29951,s*x+0.52,.09,z+dir*0.24,.098,.11,[0,0.4,Math.PI*0.48],7);
        } else if(hash<0.28) {
          // Bent/leaning bollard
          const lean=(hash-0.12)*3.1;
          k.cylinder(steel,s*x,.07,z,.154,.14,null,8);
          k.cylinder(ink,s*x+Math.sin(lean)*0.22,.36,z+dir*0.06,.096,.78,[dir*0.16,0,-s*lean],8);
          k.cylinder(0xd29951,s*x+Math.sin(lean)*0.36,.58,z+dir*0.1,.102,.107,[dir*0.16,0,-s*lean],8);
          k.oval(steel,s*x+Math.sin(lean)*0.45,.73,z+dir*0.12,.117,.091,.117,null,8);
        } else {
          k.cylinder(ink,s*x,.39,z,.096,.78,null,8);
          k.cylinder(steel,s*x,.07,z,.154,.14,null,8);
          k.cylinder(0xd29951,s*x,.62,z,.102,.107,null,8);
          k.oval(steel,s*x,.789,z,.117,.091,.117,null,8);
        }
      }
    }
  }
  for(const bulb of view.lampBulbs) {
    const {x:lx,z}=bulb.position, d=-Math.sign(lx);
    const x=lx-d*1.35;
    if(!view.dynamicLamps) {
      k.cylinder(steel,x,2.77,z,.123,5.54,null,8,.74);
      k.cylinder(ink,x,.115,z,.286,.23,null,8);
      k.cylinder(steel,x,.51,z,.219,.87,null,8,.7);
      for(const y of [.98,4.59,5.54]) k.cylinder(0x9b6946,x,y,z,y<1?.191:.137,.14,null,8);
      const arc=[[x,5.48,z],[x,5.89,z],[x+d*.16,6.21,z],[x+d*.35,6.37,z],[x+d*.65,6.44,z],[lx-d*.24,6.44,z],[lx,6.28,z],[lx,6.08,z]];
      for(let i=1;i<arc.length;i++) k.rod(steel,arc[i-1],arc[i],.096,8);
      k.cylinder(ink,lx,6,z,.47,.302,null,12,.42);
      k.cylinder(0xb27943,lx,5.87,z,.459,.067,null,12);
    }
    const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:view.glowSodium,opacity:.76,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
    halo.scale.set(2.62,4.52,1); halo.position.y=-.09;
    let haloOnline=null;
    halo.onBeforeRender=()=>{
      const online=view.world.power.online;
      if(online===haloOnline) return;
      haloOnline=online;
      halo.material.opacity=online ? .75 : .016;
    };
    bulb.add(halo);
  }

  for(const [idx,[x,z]] of [[-8.5,-13.1],[-6.5,-12.1],[9,-18.3],[13.2,5.25],[16.36,5.48],[9.2,20.8],[-9.3,22.2],[-21,1],[-22,1.3]].entries()) {
    if(idx===0 || idx===4 || idx===7) {
      // Knocked-over traffic cones rolling along pavement
      const ang=x*0.9;
      k.box(ink,x,.21,z,.46,.08,.46,[Math.PI*0.48,ang,0.1]);
      k.cylinder(0xe86a2f,x+Math.sin(ang)*0.26,.16,z+Math.cos(ang)*0.26,.19,.62,[Math.PI*0.46,ang,0],8,.14);
      k.cylinder(0xffefd0,x+Math.sin(ang)*0.28,.16,z+Math.cos(ang)*0.28,.127,.106,[Math.PI*0.46,ang,0],8,.8);
    } else {
      k.box(ink,x,.045,z,.48,.083,.46,[0,x,0]);
      k.cylinder(0xe86a2f,x,.37,z,.196,.62,null,8,.14);
      k.cylinder(0xffefd0,x,.388,z,.127,.106,null,8,.8);
    }
  }
  for(const [idx,[x,z]] of [[-28.66,-13.1],[30.9,-12.9],[31,11.38],[-32,10.38]].entries()) {
    if(idx===1 || idx===3) {
      tippedDumpster(k,x,0,z,idx===1?-0.35:Math.PI+0.42,rand);
    } else {
      k.box(ink,x,.67,z,2.18,1.15,1.21);
      k.box(0x3c6564,x,.69,z,2.09,1,1.27);
      for(const dx of [-.78,-.31,.31,.78]) k.box(0x24414b,x+dx,.65,z,.07,.87,1.31);
      // Popped-open crooked dumpster lid
      k.box(ink,x,1.36,z-.16,2.25,.17,1.38,[0.24,0.06,-0.08]);
      for(let i=0;i<5;i++) {
        const px=x+rand()*.83+1.29,pz=z+(rand()-.5)*1.12,r=.28+rand()*.25;
        k.oval(0x222a3c,px,r*.68,pz,r,r*.79,r*.89,null,7);
        k.cylinder(0x303849,px,r*1.43,pz,.074,.15,null,6,1.72);
      }
    }
  }
  // Busted newspaper kiosks & tipped curb barricades (outside road centerlines & spawns)
  bustedKiosk(k,lit,-33.6,0,-12.2,0.28,true);
  bustedKiosk(k,lit,33.8,0,-10.8,-0.42,false);
  bustedKiosk(k,lit,-28.8,0,9.6,2.82,true);
  for(const [bx,bz,yaw,hasLit] of [
    [-12.2,-22.2,0.55,true],
    [12.0,-18.5,-0.68,false],
    [26.2,-9.6,0.34,true],
    [-24.8,-9.5,-0.48,false],
    [-21.8,9.4,0.72,true],
    [24.5,9.8,-0.52,false],
  ]) tippedBarrier(k,lit,bx,0,bz,yaw,hasLit);

  // Fallen masonry & sidewalk rubble piles tucked along building walls
  for(const [idx,[rx,rz,sc]] of [
    [-33.8,-13.1,1.05],[-16.6,-13.4,0.92],[28.2,-13.1,1.0],[16.8,-13.4,0.88],
    [-22.2,10.6,0.95],[-35.2,10.8,1.0],[22.8,11.6,0.9],[35.2,11.2,0.85],
    [-11.8,-18.5,0.72],[11.8,-17.8,0.68],
  ].entries()) rubblePile(k,rx,0,rz,sc,8200+idx);

  // Torn paper and leaves cluster near curbs. Flat splinters use one packed mesh.
  const quad=new THREE.PlaneGeometry(1,1);
  const debris=[0x9f6b3e,0xc78042,0x646946,0xb39971,0xffdb9f];
  for(let i=0;i<280;i++) {
    const x=(10+rand()*19)*(i%2?1:-1), z=(7.1+rand()*1.93)*(i%3?1:-1);
    const w=rand()*.2+.061,d=w*.74, a=rand()*6.28;
    const c=debris[Math.floor(rand()*debris.length)];
    k.add(quad,c,x,.027,z,w,d,1,[-Math.PI*.5,0,a]);
    if(i%4) k.add(quad,c,x+.04,.031,z,w*.45,d*1.74,1,[-Math.PI*.5,0,a+.55]);
  }
  // Clustered wood planks & cardboard sheets around tipped dumpsters and kiosks
  for(const [sx,sz,sp,n] of [
    [-32.5,-11.2,2.2,10],[32.2,-11.4,2.4,10],[-30.4,9.8,2.4,11],[29.5,10.2,2.0,9],[-22.5,9.6,1.8,8],[16.8,-11.8,1.6,7],
  ]) scatteredCurbPlanks(k,quad,sx,sz,sp,n,rand);
  quad.dispose();

  for(const s of [-1,1]) {
    for(let i=0;i<110;i++) {
      const x=s*(12+rand()*31),z=28+rand()*12;
      lit.box(i%8===0?0xc58552:0x234661,x,.153,z,rand()*1.6+.23,.008,rand()*.115+.04);
    }
    for(let i=0;i<5;i++) {
      const z=28+i*3;
      k.box(ink,10.8*s,1.43,z,.47,.25,1.07);
      lit.box(warm,10.55*s,1.43,z,.043,.15,.78);
    }
  }
}

function avenueEnds(k,lit) {
  // Lead the roads beyond the playable limits to a second cordon, leaving a lane
  // open for the truck. Everything here is outside all playable collision areas.
  for(const s of [-1,1]) {
    const z=s*62;
    k.box(0x424657,0,-.076,z,20,.143,40);
    for(const dir of [-1,1]) {
      k.box(0x88868b,dir*11,.038,z,2,.21,40);
      k.box(0xe4ac50,dir*.21,.032,z,.13,.028,40);
      for(let j=0;j<9;j++) k.box(0x87919b,dir*5,.031,s*(43+j*4.2),.14,.028,2.1);
      const x=dir*10.56;
      k.box(ink,x,3.8,s*48,.39,7.6,.41);
      for(let i=0;i<5;i++) {
        const height=i%2?7.2:7.95;
        k.rod(steel,[x-i*dir*2.08,height,s*48],[x-(i+1)*dir*2.08,15.15-height,s*48],.098,5);
      }
      for(let j=0;j<3;j++) {
        const y=s*(45+j*6.6);
        k.box(ink,x,1.98,y,.21,4,.21);
        k.box(steel,x-dir*.46,3.91,y,1.11,.22,.29);
        lit.box(warm,x-dir*.78,3.74,y,.45,.16,.28);
      }
      for(let j=0;j<4;j++) {
        const px=dir*(2.27+j*2.71),pz=s*(54+(j%2)*2.1);
        if(s===1 && dir===1 && j>0) continue;
        k.box(0x525568,px,.54,pz,2.55,1.08,.87);
        k.box(ink,px,.79,pz,2.58,.39,.91);
        for(let i=-2;i<=2;i++) k.box(0xe28942,px+i*.48,.79,pz,.21,.4,.93,[0,0,-.32]);
        lit.box(0xf66b45,px,1.18,pz,.31,.2,.26);
      }
    }
    for(const y of [7.2,7.96]) k.box(steel,0,y,s*48,21.5,.16,.39);
    k.box(ink,0,7.49,s*48,6.52,1.42,.51);
    // Illuminated chevrons facing traffic, repeated in reverse across the bridge.
    for(const d of [-1,1]) for(let i=0;i<3;i++) for(const dy of [-1,1]) {
      lit.box(s<0?0xff653e:0x57f9bb,d*(1+i*.7),7.49+dy*.19,s*48,.19,.61,.54,[0,0,d*dy*-.72]);
    }
  }
}

function outpost(k,lit) {
  const x=15.6,z=19.7;
  // Ridged command tent, reinforced ribs, marked medical entrance and rolled flaps.
  for(const d of [-1,1]) {
    k.box(0x69754b,x+d*1.52,3.15,z,3.22,.13,4.91,[0,0,-d*.301]);
    for(let i=-2;i<=2;i++) {
      k.box(0x303935,x+d*1.52,3.23,z+i*1.15,3.23,.078,.099,[0,0,-d*.301]);
      k.box(0x313935,x+d*2.84,1.38,z+i*1.07,.126,2.77,.111);
    }
    k.box(ink,x,1.22,z+d*2.23,1.91,2.41,.14);
    for(let i=0;i<4;i++) k.box(0x4c5844,x,2.84+i*.191,z+d*2.16,5.55-i*1.37,.23,.09);
    k.box(0x8c8854,x,2.47,z+d*2.33,2.18,.27,.25);
    for(const side of [-1,1]) {
      k.box(0x535f43,x+side*.88,1.13,z+d*2.351,.31,2.23,.166,[0,0,side*.084]);
      k.box(ink,x+side*2.09,1.46,z+d*2.24,1.03,.82,.16);
      lit.box(0xf7b557,x+side*2.09,1.46,z+d*2.33,.84,.59,.049);
      k.box(ink,x+side*2.09,1.46,z+d*2.369,.077,.69,.041);
    }
    k.box(0xe9d9ad,x+d*2.824,1.56,z, .11,1.91,1.92);
    for(const [w,h] of [[.45,1.46],[1.46,.45]]) lit.box(0xcf4034,x+d*2.896,1.56,z,.077,h,w);
  }
  k.rod(ink,[x,3.684,z-2.51],[x,3.684,z+2.51],.077);
  // Diesel unit with a protected radiator bank, exhausts and live capacitor bands.
  const gx=-16.5,gz=16.5;
  k.box(ink,gx,.131,gz,4.13,.263,3.31);
  k.box(steel,gx,1.89,gz,4,.157,3.18);
  for(const s of [-1,1]) {
    k.box(ink,gx+1.94*s,1.08,gz,.141,1.29,2.21);
    for(let j=0;j<8;j++) k.box(edge,gx+2.027*s,.526+j*.153,gz,.087,.047,2.056);
    k.box(ink,gx,1.06,gz+1.54*s,3.31,1.23,.13);
    for(let i=-3;i<=3;i++) k.box(0x5c7383,gx+i*.433,1.061,gz+1.62*s,.36,1.06,.079);
    for(const side of [-1,1]) {
      k.box(0xe89c38,gx+side*1.811,1.06,gz+1.46*s,.245,1.73,.27);
      k.cylinder(steel,gx+side*1.81,2.15,gz+s*.921,.126,.72,null,8);
      k.cylinder(ink,gx+side*1.81,2.52,gz+s*.921,.154,.101,null,8);
    }
  }
  for(let i=-1;i<=1;i++) {
    for(const y of [1.997,2.24,2.51,2.709]) k.cylinder(ink,gx+i,y,gz,.366,.113,null,12);
    k.cylinder(edge,gx+i,2.798,gz,.239,.116,null,8);
    k.rod(warm,[gx+i,2.845,gz],[gx+i,2.01,gz+.963],.045,6);
  }
}

function metro(view,k) {
  for(const g of view.world.grates) {
    const {x,z}=g;
    for(const s of [-1,1]) {
      k.box(steel,x+s*1.87,.184,z,.26,.38,3);
      k.box(steel,x,.184,z+1.387*s,3.67,.38,.236);
      k.box(ink,x,.39,z+1.387*s,3.63,.045,.243);
      for(let j=-4;j<=4;j++) k.box(0xe1a441,x+j*.4,.419,z+1.387*s,.17,.029,.209,[0,.36,0]);
      for(let i=0;i<5;i++) k.box(0x374360,x, .127+i*.057,z+s*(.114+i*.198),3.38,.043,.151);
      for(const d of [-1,1]) k.cylinder(edge,x+d*1.87,.396,z+s*1.34,.067,.052,null,6);
    }
    // One articulated draw for the sliding hatch instead of a draw per rail.
    const hatch=new MeshKit();
    for(let i=-5;i<=5;i++) hatch.box(edge,i*.316,.463,0,.088,.099,2.49);
    for(const j of [-1,0,1]) hatch.box(steel,0,.468,j*1.13,3.42,.112,.114);
    view.grateMeshes.get(g.id).bars.add(hatch.mesh(new THREE.MeshLambertMaterial({vertexColors:true}),false));
  }
}

function hotel(k,lit) {
  const x=23,z=-14;
  k.box(ink,x,1.52,z+.101,7.64,3.04,.2);
  lit.box(0xf5a559,x,1.45,z+.21,7.41,2.76,.049);
  k.box(0x873230,x,.039,z+1.511,2.41,.072,3.03);
  for(const s of [-1,1]) {
    k.box(warm,x+s*1.06,.079,z+1.53,.036,.014,2.94);
    k.box(ink,x+s*1.17,1.44,z+.415,.103,2.88,.373);
    k.box(ink,x+s*2.48,1.44,z+.253,.088,2.89,.116);
    k.box(ink,x+s*2.43,.56,z+.31,2.42,1.12,.16);
    k.box(0x76513a,x+s*2.43,.59,z+.4,2.24,.879,.059);
    k.box(ink,x+s*.55,1.19,z+.27,1.052,2.312,.17);
    lit.box(0xc87d36,x+s*.55,1.18,z+.379,.942,2.156,.067);
    k.box(ink,x+s*.171,1.11,z+.45,.053,.5,.067);
    k.cylinder(ink,x+s*3.86,1.49,z+1.334,.136,2.96,null,8);
    k.cylinder(warm,x+s*3.86,.24,z+1.334,.245,.47,null,8);
    k.cylinder(warm,x+s*3.86,2.73,z+1.334,.238,.163,null,8);
  }
  k.box(ink,x,2.43,z+.29,7.48,.126,.2);
  for(let i=-7;i<=7;i++) lit.oval(0xffde81,x+i*.50,2.83,z+1.581,.064,.061,.061,null,6);
}

function corridorArchitecture(view, k, lit) {
  const { world } = view;
  const rand = seeded(6114);
  const plankCols = [0x8b603c, 0x6f4b2e, 0x9c724b, 0x593a24];
  const awningCols = [0x8f4338, 0x2d5e66, 0x3b4e68, 0x7b5e36];

  for (const b of world.buildings) {
    const { cx: x, cz: z, w, h, d } = b;
    const dx = -Math.sign(x || 1);
    const fx = x + dx * w * 0.5;
    const tone = b.style === 'brick' ? 0x9c8b86 : b.style === 'office' ? 0x697890 : 0x82767c;
    // Parapet lips & corner pilasters framing the canyon silhouette.
    for (const s of [-1, 1]) {
      k.box(steel, x + s * w * 0.5, h + 0.78, z, 0.28, 0.56, d);
      k.box(edge, x + s * w * 0.5, h + 1.09, z, 0.36, 0.10, d + 0.25);
      k.box(steel, x, h + 0.78, z + s * d * 0.5, w, 0.56, 0.28);
      k.box(edge, x, h + 1.09, z + s * d * 0.5, w, 0.10, 0.36);
      k.box(tone, fx, h * 0.5, z + s * (d * 0.5 - 0.18), 0.38, h, 0.42);
    }
    for (const [y, c, depth] of [[h - 0.2, ink, 0.34], [h - 0.08, tone, 0.52], [3.6, steel, 0.38]]) {
      k.box(c, fx, y, z, depth, 0.14, d);
    }

    // Boarded storefronts & rolled metal shutters running along the canyon face.
    const bays = Math.max(2, Math.floor(d / 4.2));
    const step = d / bays;
    for (let i = 0; i < bays; i++) {
      const bz = z - d * 0.5 + (i + 0.5) * step;
      const bw = step * 0.74;
      k.box(ink, fx + dx * 0.09, 1.55, bz, 0.18, 2.9, bw + 0.18);
      if ((i + Math.round(z)) % 3 === 0) {
        // Rolled steel security shutter
        k.box(0x3a4352, fx + dx * 0.16, 1.55, bz, 0.09, 2.65, bw);
        for (let sy = 0.55; sy < 2.75; sy += 0.35) {
          k.box(ink, fx + dx * 0.21, sy, bz, 0.03, 0.05, bw);
        }
      } else {
        // Dark interior recess + diagonal timber boarding planks
        k.box(0x1f1924, fx + dx * 0.12, 1.55, bz, 0.08, 2.62, bw);
        for (let p = 0; p < 4; p++) {
          const py = 0.65 + p * 0.58 + (rand() - 0.5) * 0.1;
          k.box(plankCols[(p + i) % plankCols.length], fx + dx * 0.20, py, bz, 0.06, 0.22, bw + 0.14, [(rand() - 0.5) * 0.22, 0, 0]);
        }
      }
      // Projecting storefront awning (some sagging/skewed with cracked hazard strip)
      if (i % 2 === 0) {
        const damagedAwning = (i + Math.abs(Math.round(z))) % 3 === 0;
        const skew = damagedAwning ? (x < 0 ? 0.14 : -0.14) : 0;
        const sag = damagedAwning ? -0.18 : 0;
        k.box(awningCols[(i + (x > 0 ? 1 : 0)) % awningCols.length], fx + dx * 0.72, 3.12 + sag, bz, 1.38, 0.14, bw + 0.22, [skew, 0, -dx * 0.22]);
        k.box(ink, fx + dx * 1.38, 2.96 + sag, bz, 0.12, 0.18, bw + 0.28, [skew, 0, 0]);
        const stripCol = x < 0 ? 0xffae4a : 0x6ecbff;
        if (damagedAwning) {
          lit.box(stripCol, fx + dx * 1.45, 2.95 + sag + 0.05, bz - bw * 0.24, 0.04, 0.06, bw * 0.34, [skew, 0, 0]);
          lit.box(0xff6a42, fx + dx * 1.45, 2.95 + sag - 0.06, bz + bw * 0.28, 0.04, 0.06, bw * 0.22, [skew, 0, 0]);
        } else {
          lit.box(stripCol, fx + dx * 1.45, 2.95, bz, 0.04, 0.06, bw * 0.85);
        }
      } else if (rand() < 0.55) {
        // Leaning plywood boards tucked tightly against storefront shutters
        leaningPlywood(k, fx + dx * 0.34, 0, bz + (rand() - 0.5) * 0.6, 1.15, 1.85, dx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, 0.22);
      }
    }

    // Crooked hanging blade signs projecting off main corridor canyon walls
    if (b.id === 'c-w-2' || b.id === 'c-e-2' || b.id === 'c-w-3' || b.id === 'c-e-3') {
      const sz = z + (dx > 0 ? -5.5 : 5.2);
      k.rod(ink, [fx, 5.15, sz], [fx + dx * 1.05, 5.15, sz], 0.038, 5);
      k.rod(ink, [fx, 4.25, sz], [fx + dx * 0.48, 4.10, sz], 0.028, 5);
      k.box(ink, fx + dx * 0.92, 4.65, sz, 0.78, 1.38, 0.16, [0.12, 0, -dx * 0.26]);
      lit.box(dx > 0 ? 0xffa84c : 0x62d9ff, fx + dx * 0.92, 4.72, sz + 0.088, 0.48, 0.58, 0.03, [0.12, 0, -dx * 0.26]);
      lit.box(dx > 0 ? 0xffa84c : 0x62d9ff, fx + dx * 0.92, 4.72, sz - 0.088, 0.48, 0.58, 0.03, [0.12, 0, -dx * 0.26]);
    }

    // Fire escape balconies facing the long avenue.
    if (h >= 12) {
      const levels = Math.min(3, Math.floor((h - 5.2) / 3.2));
      const ex = fx + dx * 0.72;
      for (let j = 0; j < levels; j++) {
        const ey = 5.0 + j * 3.2;
        k.box(ink, ex, ey, z, 1.42, 0.16, 4.2);
        k.box(steel, ex, ey + 0.08, z, 1.44, 0.05, 4.2);
        k.box(ink, ex + dx * 0.65, ey + 0.55, z, 0.06, 0.06, 4.2);
        k.box(ink, ex + dx * 0.65, ey + 1.05, z, 0.06, 0.06, 4.2);
        for (let r = -4; r <= 4; r++) k.box(ink, ex + dx * 0.65, ey + 0.56, z + r * 0.48, 0.04, 1.0, 0.04);
      }
    }

    // Rooftop chaos along canyon parapet rim (away from AC slots & water towers)
    if (!b.id.startsWith('c-bg-')) {
      const rimX = fx - dx * 1.45;
      rubblePile(k, rimX, h + 0.02, z - d * 0.34, 1.15, 7300 + Math.abs(Math.round(z)) + (x > 0 ? 10 : 0));
      rubblePile(k, rimX, h + 0.02, z + d * 0.31, 0.92, 7400 + Math.abs(Math.round(z)) + (x > 0 ? 20 : 0));
      tiltedAC(k, rimX - dx * 0.85, h + 0.02, z + (x < 0 ? 8.2 : -8.0), rand() * 0.6 - 0.3, 0.09, -dx * 0.11);
      snappedAntenna(k, rimX - dx * 0.35, h + 0.02, z + (x < 0 ? -9.0 : 8.8), dx > 0 ? 0.18 : Math.PI - 0.18, 0.92);
      // Draped bent streetlamp over c-w-2 roof edge + collapsed streetlamp on c-e-3 awning
      if (b.id === 'c-w-2') {
        fallenLamp(k, lit, [fx - 2.1, h + 0.12, -19.5], [fx + 0.1, h + 1.08, -19.2], [fx + 0.95, h - 1.12, -18.8], true);
      } else if (b.id === 'c-e-3') {
        fallenLamp(k, lit, [13.85, 0.08, 10.9], [13.5, 2.92, 12.3], [14.25, 3.08, 13.1], true);
      }
    }

    // Occasional rooftop water tower framing the canyon roofline.
    if (h >= 15 && rand() < 0.45) {
      const tx = x - dx * w * 0.18, tz = z;
      for (const i of [-1, 1]) for (const j of [-1, 1]) k.box(ink, tx + i * 0.8, h + 1.4, tz + j * 0.8, 0.16, 1.9, 0.16);
      k.cylinder(0x7c5444, tx, h + 3.55, tz, 1.48, 2.75, null, 12);
      k.cylinder(steel, tx, h + 5.4, tz, 1.72, 0.96, null, 12, 0.08);
    }
  }

  // Tall silhouette canyon backdrop walls framing the full corridor length (outside playable bounds).
  for (const s of [-1, 1]) {
    for (let z = -52; z <= 36; z += 14) {
      const h = 21 + rand() * 14;
      const bw = 10;
      const bd = 12.6;
      const bx = s * 28.5;
      k.box(s > 0 ? 0x263246 : 0x2c374c, bx, h * 0.5, z, bw, h, bd);
      k.box(ink, bx, h + 0.25, z, bw + 0.4, 0.5, bd + 0.4);
      for (let row = 0; row < 4; row++) {
        if (rand() < 0.55) continue;
        lit.box(rand() < 0.35 ? 0x86cce3 : 0xffbe6b, bx - s * (bw * 0.5 + 0.06), 6 + row * 4.2, z + (rand() - 0.5) * 6, 0.06, 1.1, 1.8);
      }
    }
  }
  // Distant monumental towers framing the north horizon vanish point behind the spawn cordon.
  for (const [bx, bz, bw, bh, bd] of [[-18, -72, 16, 38, 12], [0, -78, 18, 44, 10], [18, -71, 16, 35, 12]]) {
    k.box(0x1f2b3f, bx, bh * 0.5, bz, bw, bh, bd);
    k.box(ink, bx, bh + 0.3, bz, bw + 0.4, 0.6, bd + 0.4);
    for (let r = 0; r < 5; r++) {
      lit.box(r % 2 ? 0xff7b4e : 0x7ebde0, bx + (r - 2) * 2.6, 10 + r * 5.2, bz + bd * 0.5 + 0.08, 1.6, 0.9, 0.08);
    }
  }
}

function buildTacticalArch(scene, k, lit, { z, code, caption, color, hex }) {
  const halfSpan = 14.9;
  const h = 7.7;
  // Steel lattice side pillars seated cleanly on the sidewalk curbs outside the 14.2m road.
  for (const s of [-1, 1]) {
    const px = s * halfSpan;
    k.box(ink, px, 0.45, z, 1.05, 0.9, 1.05);
    k.box(steel, px, 0.45, z, 0.88, 0.82, 0.88);
    k.box(ink, px, h * 0.5, z, 0.56, h, 0.56);
    for (const dx of [-0.22, 0.22]) k.box(edge, px + dx, h * 0.5, z + 0.22, 0.09, h, 0.09);
    // Hazard warning sleeve near street level
    for (let i = 0; i < 4; i++) {
      lit.box(i % 2 ? 0x1a1e26 : color, px - s * 0.3, 1.3 + i * 0.42, z, 0.06, 0.32, 0.62);
    }
  }
  // Overhead steel gantry truss beams spanning the avenue.
  for (const y of [h - 0.35, h + 0.55]) {
    k.box(ink, 0, y, z, halfSpan * 2 + 0.7, 0.24, 0.64);
    k.box(steel, 0, y, z, halfSpan * 2 + 0.5, 0.16, 0.54);
  }
  const bays = 12;
  const bw = (halfSpan * 2) / bays;
  for (let i = 0; i < bays; i++) {
    const x0 = -halfSpan + i * bw;
    const x1 = x0 + bw;
    const y0 = i % 2 ? h - 0.32 : h + 0.52;
    const y1 = i % 2 ? h + 0.52 : h - 0.32;
    k.rod(steel, [x0, y0, z], [x1, y1, z], 0.085, 5);
  }
  // Glowing tactical strip & directional hazard chevrons on both north/south faces.
  lit.box(color, 0, h - 0.49, z, halfSpan * 1.9, 0.08, 0.38);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const cx = side * (6.2 + i * 1.45);
      for (const dy of [-1, 1]) {
        lit.box(color, cx, h + 0.1 + dy * 0.16, z + 0.36, 0.22, 0.48, 0.08, [0, 0, -side * dy * 0.65]);
        lit.box(color, cx, h + 0.1 + dy * 0.16, z - 0.36, 0.22, 0.48, 0.08, [0, 0, side * dy * 0.65]);
      }
    }
  }
  // Backing housing + crisp double-sided stencil sign plaque.
  k.box(ink, 0, h + 0.1, z, 7.6, 1.56, 0.68);
  const plaqueMat = stencil(code, caption, 4.4, hex);
  for (const side of [1, -1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.38), plaqueMat);
    sign.position.set(0, h + 0.1, z + side * 0.36);
    if (side < 0) sign.rotation.y = Math.PI;
    scene.add(sign);
  }
}

function corridorStreet(view, k, lit) {
  const rand = seeded(4882);
  // Sidewalk curbs running down both sides of the canyon (break cleanly around bridge z = 27.5..40.5).
  for (const s of [-1, 1]) {
    for (let z = -56; z < 44; z += 2) {
      if (z >= 27 && z < 40.5) continue;
      const color = Math.floor((z + 56) / 2) % 3 ? 0x9b8e86 : 0x7e7682;
      k.box(color, s * 14.32, 0.09, z + 1, 0.38, 0.19, 1.94);
    }
    // Curb bollards along the long avenue (some bent or snapped)
    for (let z = -50; z <= 26; z += 6.5) {
      const h = Math.abs(Math.sin(s * 11.7 + z * 2.13));
      if (h < 0.13) {
        k.cylinder(steel, s * 14.65, 0.07, z, 0.16, 0.14, null, 8);
        k.cylinder(ink, s * 14.65, 0.18, z, 0.10, 0.24, [0.16, 0, s * 0.24], 7);
        k.cylinder(ink, s * 14.22, 0.09, z + 0.28, 0.095, 0.54, [0.42, 0.2, Math.PI * 0.48], 7);
      } else if (h < 0.30) {
        const lean = (h - 0.13) * 2.9;
        k.cylinder(steel, s * 14.65, 0.07, z, 0.16, 0.14, null, 8);
        k.cylinder(ink, s * 14.65 - s * Math.sin(lean) * 0.22, 0.38, z + 0.06, 0.10, 0.80, [0.12, 0, s * lean], 8);
        k.cylinder(0xd99b44, s * 14.65 - s * Math.sin(lean) * 0.36, 0.59, z + 0.1, 0.105, 0.11, [0.12, 0, s * lean], 8);
      } else {
        k.cylinder(ink, s * 14.65, 0.4, z, 0.10, 0.80, null, 8);
        k.cylinder(steel, s * 14.65, 0.07, z, 0.16, 0.14, null, 8);
        k.cylinder(0xd99b44, s * 14.65, 0.63, z, 0.105, 0.11, null, 8);
      }
    }
    // Alley dumpsters tucked strictly against flanking curb edges (two knocked over)
    for (const z of [-38, -24, -4, 14]) {
      const dx = s * 15.65;
      if ((s < 0 && z === -24) || (s > 0 && z === 14)) {
        tippedDumpster(k, dx - s * 0.55, 0, z, s > 0 ? Math.PI * 0.52 : -Math.PI * 0.48, rand);
      } else {
        if (rand() < 0.25) continue;
        k.box(ink, dx, 0.66, z, 1.25, 1.14, 2.24);
        k.box(0x3a6261, dx, 0.68, z, 1.30, 1.0, 2.12);
        k.box(ink, dx + s * 0.12, 1.34, z, 1.38, 0.16, 2.30, [0.06, 0, -s * 0.22]);
      }
    }
  }

  // Streetlamps wired to view.lampBulbs so blackout/power reacts identically.
  for (const bulb of view.lampBulbs) {
    const { x: lx, z } = bulb.position, d = -Math.sign(lx || 1);
    const x = lx - d * 1.35;
    if (!view.dynamicLamps) {
      k.cylinder(steel, x, 2.77, z, 0.123, 5.54, null, 8, 0.74);
      k.cylinder(ink, x, 0.115, z, 0.286, 0.23, null, 8);
      k.cylinder(steel, x, 0.51, z, 0.219, 0.87, null, 8, 0.7);
      const arc = [[x, 5.48, z], [x, 5.9, z], [x + d * 0.2, 6.24, z], [x + d * 0.65, 6.44, z], [lx - d * 0.2, 6.42, z], [lx, 6.1, z]];
      for (let i = 1; i < arc.length; i++) k.rod(steel, arc[i - 1], arc[i], 0.095, 8);
      k.cylinder(ink, lx, 6, z, 0.47, 0.30, null, 12, 0.42);
      k.cylinder(0xb27943, lx, 5.87, z, 0.455, 0.068, null, 12);
    }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: view.glowSodium, opacity: 0.76, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.set(2.62, 4.52, 1); halo.position.y = -0.09;
    let haloOnline = null;
    halo.onBeforeRender = () => {
      const online = view.world.power.online;
      if (online === haloOnline) return;
      haloOnline = online;
      halo.material.opacity = online ? 0.75 : 0.016;
    };
    bulb.add(halo);
  }

  // Busted newspaper kiosks tucked into canyon wall edges
  bustedKiosk(k, lit, -14.65, 0, -33.0, Math.PI * 0.46, true);
  bustedKiosk(k, lit, 14.65, 0, -10.8, -Math.PI * 0.44, false);
  bustedKiosk(k, lit, -14.65, 0, 10.2, Math.PI * 0.54, true);

  // Tipped curb barricade remnants & rubble piles strictly outside traffic centerline / spawns
  for (const [bx, bz, yaw, hasLit] of [
    [-13.2, -34.8, 1.38, true],
    [13.2, -22.8, -1.25, false],
    [-13.1, -1.5, 1.18, true],
    [13.2, 19.6, -1.42, true],
    [-13.3, 20.4, 1.62, false],
  ]) tippedBarrier(k, lit, bx, 0, bz, yaw, hasLit);

  for (const [idx, [rx, rz, sc]] of [
    [-14.1, -45.5, 0.85], [14.0, -31.5, 0.9], [-14.0, -21.2, 0.82],
    [14.1, -8.5, 0.88], [-14.0, 2.2, 0.78], [14.0, 18.2, 0.86],
  ].entries()) rubblePile(k, rx, 0, rz, sc, 8600 + idx);

  // Hazard cones & gutter leaf/paper debris down both flanks (some cones knocked over).
  for (const s of [-1, 1]) {
    for (const [ci, z] of [-15.2, -16.8, 5.2, 6.8, 23.2, 24.8].entries()) {
      const cx = s * 12.8;
      if ((ci + (s > 0 ? 1 : 0)) % 3 === 0) {
        k.box(ink, cx, 0.21, z, 0.46, 0.08, 0.46, [Math.PI * 0.48, z * 0.7, 0.08]);
        k.cylinder(0xe86a2f, cx - s * 0.24, 0.16, z + 0.18, 0.19, 0.62, [Math.PI * 0.46, -s * 0.65, 0], 8, 0.14);
        k.cylinder(0xffefd0, cx - s * 0.26, 0.16, z + 0.19, 0.125, 0.105, [Math.PI * 0.46, -s * 0.65, 0], 8, 0.8);
      } else {
        k.box(ink, cx, 0.045, z, 0.46, 0.08, 0.46);
        k.cylinder(0xe86a2f, cx, 0.37, z, 0.19, 0.62, null, 8, 0.14);
        k.cylinder(0xffefd0, cx, 0.39, z, 0.125, 0.105, null, 8, 0.8);
      }
    }
  }
  const quad = new THREE.PlaneGeometry(1, 1);
  const debris = [0x9f6b3e, 0xc78042, 0x646946, 0xb39971, 0xffdb9f];
  for (let i = 0; i < 240; i++) {
    const s = i % 2 ? 1 : -1;
    const x = s * (12.4 + rand() * 1.9);
    const z = -54 + rand() * 94;
    if (z > 27 && z < 40.5) continue;
    const w = rand() * 0.22 + 0.06, d = w * 0.74;
    k.add(quad, debris[Math.floor(rand() * debris.length)], x, 0.027, z, w, d, 1, [-Math.PI * 0.5, 0, rand() * 6.28]);
  }
  for (const [sx, sz, sp, n] of [
    [-13.5, -33.2, 1.4, 9], [13.5, -11.0, 1.4, 9], [-13.4, 10.6, 1.4, 9],
    [-13.4, -24.0, 1.6, 10], [13.5, 14.0, 1.5, 10],
  ]) scatteredCurbPlanks(k, quad, sx, sz, sp, n, rand);
  quad.dispose();

  // Overhead Tactical Arches at LÍNEA A (-16), LÍNEA B (+6), and LÍNEA C (+24).
  const srcLines = view.world.defenseLines?.length ? view.world.defenseLines : null;
  const defaults = [
    { z: -16, code: 'LÍNEA A', caption: 'VANGUARDIA', color: 0xff6a42, hex: '#ff6a42' },
    { z: 6, code: 'LÍNEA B', caption: 'CONTENCIÓN', color: 0xffbe42, hex: '#ffbe42' },
    { z: 24, code: 'LÍNEA C', caption: 'BASTIÓN SUR', color: 0x52e89c, hex: '#52e89c' },
  ];
  const arches = defaults.map((def, idx) => ({
    z: srcLines?.[idx]?.z ?? def.z,
    code: def.code,
    caption: def.caption,
    color: def.color,
    hex: def.hex,
  }));
  for (const arch of arches) buildTacticalArch(view.scene, k, lit, arch);

  // North Quarantine Cordon arch at z = -52 framing the horde approach.
  buildTacticalArch(view.scene, k, lit, { z: -52, code: 'CORDÓN 00', caption: 'ZONA ROJA', color: 0xff3b2f, hex: '#ff4b3a' });

  // Asphalt continuation north & south beyond playable bounds.
  for (const z of [-68, 60]) {
    k.box(0x3a3f50, 0, -0.075, z, 28.4, 0.14, 24);
    for (const s of [-1, 1]) {
      k.box(0x88868b, s * 15.2, 0.04, z, 2.0, 0.2, 24);
      k.box(0xe4ac50, s * 0.22, 0.032, z, 0.16, 0.028, 24);
    }
  }
}

export function buildDistrict(view) {
  if(view.world.mapId!=='metro'){
    const hour=view.world.op?.hour;
    const light=hour>5&&hour<20?(hour<8||hour>=17?'sunrise':'day'):null;
    districtSky(view.scene,light);
    skyline(view.scene,light,view.world.mapId);
  }
  const solid = new MeshKit(), lit = new MeshKit();
  const isCorridor = view.world.mapId === 'corredor';
  if (isCorridor) {
    corridorArchitecture(view, solid, lit);
    corridorStreet(view, solid, lit);
    metro(view, solid);
  } else if(view.world.mapDef.theme) {
    architecture(view,solid,lit);
    landmarks(view,solid,lit);
    metro(view,solid);
  } else {
    architecture(view, solid, lit);
    street(view, solid, lit);
    avenueEnds(solid, lit);
    outpost(solid, lit);
    metro(view, solid);
    hotel(solid, lit);
  }
  const surfaces = solid.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }), false);
  surfaces.name = isCorridor ? 'Arquitectura y mobiliario · corredor largo' : 'Arquitectura y mobiliario · sector 04';
  view.scene.add(surfaces);
  const signs = lit.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), false);
  signs.name = 'Escaparates y reflejos';
  let signsOnline = null;
  signs.onBeforeRender = () => {
    const online = view.world.power.online;
    if (online === signsOnline) return;
    signsOnline = online;
    signs.material.color.setScalar(online ? 1 : .24);
  };
  view.scene.add(signs);
}
