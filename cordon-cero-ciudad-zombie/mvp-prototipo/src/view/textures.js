import * as THREE from '../../vendor/three.module.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  return c;
}

function toTexture(canvas, { colorSpace = THREE.SRGBColorSpace, repeatX = 1, repeatY = 1, wrap = false, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  if (wrap || repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createCanvasTexture(w, h, drawFn, opts = {}) {
  return toTexture(makeCanvas(w, h, drawFn), opts);
}

/**
 * Generates a subtle procedural PMREM twilight environment map so metallic GLB vehicles,
 * glass office windows, and damp asphalt reflect natural steel-blue moon sky & warm sodium bounce
 * instead of collapsing into dark black patches.
 */
export function createTwilightEnvMap(renderer) {
  const c = makeCanvas(512, 256, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0.0, '#1d324d'); // Zenith steel blue
    sky.addColorStop(0.32, '#2d496a'); // Upper twilight
    sky.addColorStop(0.49, '#4c5f72'); // Hazy horizon
    sky.addColorStop(0.54, '#544636'); // Distant warm sodium city glow
    sky.addColorStop(0.70, '#222830'); // Wet urban bounce
    sky.addColorStop(1.0, '#12161c'); // Ground base
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Moon disc & halo
    const moon = ctx.createRadialGradient(130, 56, 4, 130, 56, 68);
    moon.addColorStop(0, 'rgba(214,234,255,0.92)');
    moon.addColorStop(0.25, 'rgba(155,195,240,0.45)');
    moon.addColorStop(1, 'rgba(70,105,150,0)');
    ctx.fillStyle = moon;
    ctx.fillRect(60, 0, 145, 130);

    // Warm city sodium patches along horizon
    for (let i = 0; i < 6; i++) {
      const gx = 40 + i * 82;
      const g = ctx.createRadialGradient(gx, h * 0.54, 4, gx, h * 0.54, 52);
      g.addColorStop(0, 'rgba(255,190,104,0.34)');
      g.addColorStop(1, 'rgba(255,165,70,0)');
      ctx.fillStyle = g;
      ctx.fillRect(gx - 55, h * 0.32, 110, h * 0.44);
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  return envRT.texture;
}

// The road is painted in world metres. Paint chips, rain glints, cracks and contact
// shadows share one mipmapped sheet, so none of them need separate decal draws.
export function createGroundTextures(worldSize, worldHalf, vehicles = []) {
  const rand = mulberry32(40491);
  const W = 2048;
  const surface = makeCanvas(W, W, () => {});
  const rough = makeCanvas(512, 512, () => {});
  const g = surface.getContext('2d'), r = rough.getContext('2d');
  for (const ctx of [g, r]) {
    const s = ctx.canvas.width / worldSize;
    ctx.setTransform(s, 0, 0, s, worldHalf * s, worldHalf * s);
  }
  const rect = (c, x, z, w, h) => { g.fillStyle = c; g.fillRect(x, z, w, h); };
  const path = (pts, ctx = g) => {
    ctx.beginPath();
    for (const [x, z] of pts) ctx.lineTo(x, z);
  };
  const polygon = (c, pts) => { path(pts); g.fillStyle = c; g.fill(); };
  const line = (c, w, pts) => { path(pts); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  const circle = (c, x, z, radius) => {
    g.beginPath(); g.arc(x, z, radius, 0, Math.PI * 2); g.fillStyle = c; g.fill();
  };
  const ink = '#191927', road = '#3e4255', chalk = '#d4c6b8', paint = '#e5af53';
  r.fillStyle = '#d4d4d4'; r.fillRect(-42, -42, 84, 84);
  r.fillStyle = '#999'; r.fillRect(-10, -42, 20, 84); r.fillRect(-42, -8, 84, 16);

  rect(ink, -42, -42, 84, 84);
  const blocks = ['#837780', '#90848a', '#7a717b', '#84787e'];
  for (let x = -42; x < 42; x += 1) for (let z = -42; z < 42; z += 1) {
    if (x >= -10 && x < 10 || z >= -8 && z < 8) continue;
    rect(blocks[Math.floor(rand()*4)], x+.035,z+.035,.93,.93);
    line('#788797',.05,[[x+.08,z+.94],[x+.08,z+.08],[x+.9,z+.08]]);
    if (rand()<.28) polygon('#383e555e', [[x+.04,z+.04],[x+.94,z+.04],[x+.04,z+rand()*.7]]);
  }

  rect(road, -10,-42,20,84);
  rect(road, -42,-8,84,16);
  // Patches of old tar and dry tyre tracks. Leave the centre legible under the horde.
  for(let i=0;i<195;i++) {
    const v=rand()<.5, x=(rand()-.5)*(v?18:82), z=(rand()-.5)*(v?82:14);
    const a=rand()*2.5+.2,b=rand()*1.8+.15;
    polygon(i%2?'#11192f37':'#7b9bbc18', [[x-a,z],[x-a*.6,z-b*.45],[x+.6*a,z-b],[x+a,z],[x+.3*a,z+b*.42],[x-.4*a,z+b*.32]]);
  }
  for(const s of [-1,1]) {
    rect('#10193299',s*10-(s>0?1:.0),-42,1,34);
    rect('#10193299',s*10-(s>0?1:.0),8,1,34);
    rect('#10193299',-42,s*8-(s>0?1:.0),32,1);
    rect('#10193299',10,s*8-(s>0?1:.0),32,1);
    for(const lane of [2.46,7.36]) for(const off of [-.82,.82]) {
      rect('#10172c53',s*lane+off-.16,-42,.32,84);
      rect('#10172c49',-42,s*lane*.78+off-.15,84,.3);
    }
  }
  for(let i=0;i<7500;i++) {
    const x=rand()*84-42,z=rand()*84-42;
    rect(i%3?'#101b2c44':'#93adca40',x,z,.05+rand()*.21,.04+rand()*.06);
  }

  // Draw each approach facing down the page, then rotate back into the map.
  function stripe(c,x,y,w,h) {
    rect(c,x,y,w,h);
    for(let i=0;i<w*h*4;i++) {
      const px=x+rand()*w, py=y+rand()*h;
      const dx=Math.min(.025+rand()*.21,x+w-px);
      polygon(i%2?'#394455':'#667685',[[px,py],[px+dx,py-.028],[px+dx*.5,py+.115]]);
    }
  }
  for(let side=0;side<4;side++) {
    g.save(); g.rotate(side*Math.PI*.5);
    const vertical=side%2===0;
    const edge=vertical?10:8, crossing=vertical?9.4:10.8, end=side===2?22.5:42;
    for(const s of [-1,1]) {
      stripe(paint,s*.206-.072,-end,.144,end-crossing-3.68);
      for(let z=-crossing-5.8;z>-end;z-=4.2) stripe('#9fafa9',s*edge*.5-.065,z,.13,2.1);
      stripe('#829499',s*(edge-.91)-.06,-end,.12,end-crossing-3.54);
      for(let z=-15;z>-end;z-=1.5) {
        rect('#cc904d',s*(edge-.41)-.18,z,.36,.78);
        rect('#142238',s*(edge-.41)-.18,z+.78,.36,.72);
      }
    }
    const count=vertical?13:11, pitch=(edge*2-2)/count;
    for(let i=0;i<count;i++) stripe(chalk, -edge+1+pitch*(i+.22),-crossing-2.8,pitch*.56,2.8);
    stripe(chalk,-edge+.95,-crossing-3.65,edge-1.42,.26);
    for(const dx of [-.72,-.24,.24,.72]) {
      const x=-edge*.25+dx;
      polygon('#1c273f66', [[x,-crossing-4.3],[x+.13,-crossing-4.1],[x-.1,-crossing+1.2],[x-.33,-crossing+.55]]);
    }
    for (const lane of [.25,.75]) {
      const x=-edge*lane, z=-crossing-7.7;
      polygon('#a5b4b1',[[x,z+1.55],[x-.85,z+.16],[x-.22,z+.45],[x-.22,z-1.55],[x+.22,z-1.55],[x+.22,z+.45],[x+.85,z+.16]]);
      rect(road,x-.3,z-.83,.69,.072);
    }
    if(side!==2) {
      g.save(); g.translate(-edge*.5,-crossing-11.2); g.rotate(Math.PI);
      g.scale(1,1.65); g.font='900 1.42px "Arial Black", Arial, sans-serif'; g.textAlign='center';
      g.fillStyle='#b8c2b9'; g.fillText('STOP',0,.47); g.restore();
    }
    g.restore();
  }

  // Circular landing pad with a segmented chevron ring and four aiming ticks.
  g.save(); g.translate(0,29.5);
  circle('#1c2a3c',0,0,6.43); circle('#384c5b',0,0,5.92);
  for(let i=0;i<40;i++) {
    g.rotate(Math.PI/20);
    polygon(i%5?'#ce9650':'#ffe6ad',[[-.44,6.24],[.14,6.24],[.42,5.92],[-.12,5.92]]);
  }
  g.beginPath(); g.arc(0,0,4.92,0,Math.PI*2); g.strokeStyle=paint; g.lineWidth=.32; g.stroke();
  for(let i=0;i<4;i++){g.rotate(Math.PI/2);rect(chalk,-.14,4.05,.28,1.61);}
  for(const s of [-1,1]) stripe('#f4bf55',1.64*s-.48,-2.62,.96,5.24);
  stripe('#f4bf55',-1.28,-.48,2.56,.96); g.restore();

  for(const [x,z] of [[-1.5,-4.5],[3.6,2.2],[-3.8,-16.5],[16.5,.4],[-18.2,-.5],[.8,17.5]]) {
    circle(ink,x,z,.64); circle('#667b8a',x,z,.54); circle(ink,x,z,.47); circle('#394659',x,z,.39);
    for(let i=-2;i<=2;i++) rect(ink,x-.26,z+i*.122,.52,.064);
    for(let i=0;i<6;i++) circle(ink,x+Math.cos(i*Math.PI/3)*.505,z+Math.sin(i*Math.PI/3)*.505,.045);
  }
  for(const x of [-9.46,9.46]) for(const z of [-27,-15,-9,9,15,21]) {
    rect('#687886',x-.39,z-.83,.78,1.66); rect(ink,x-.35,z-.79,.7,1.58);
    for(let i=-4;i<=4;i++) rect('#46586a',x-.32,z+i*.16,.64,.088);
  }

  // Long double skid, with a stuttering edge, painted through two intersections.
  for(const [x,z,a] of [[-4,-10.2,-.51],[3,15.2,2.65],[15,3,1.38]]) {
    g.save(); g.translate(x,z); g.rotate(a);
    for(const d of [-.85,.85]) {
      const points=[];
      for(let i=0;i<24;i++) points.push([d+i*i*.0055,-i*.45]);
      line('#10152794',.25,points); line('#131a30b3',.055,points.map(([u,v])=>[u+.16,v]));
    }
    g.restore();
  }
  for(let i=0;i<175;i++) {
    let x=84*rand()-42,z=84*rand()-42;
    const angle=rand()*6.283, pts=[[x,z]];
    for(let j=0;j<7;j++) {
      const a=angle+(rand()-.5)*1.95;
      x+=Math.cos(a)*rand()*.62; z+=Math.sin(a)*rand()*.58; pts.push([x,z]);
      if(j===3) line('#17233d95',.045,[[x,z],[x+.21,z-.32],[x+.33,z-.35],[x+.5,z-.77]]);
    }
    line('#141933a5',.065,pts);
  }

  // Angular inked puddles with reflected strips of sodium light and wet blue sky.
  const pools=[[-8.3,-7,3.8,1.6,'#ffd680'],[8.1,-6,2.6,.9,'#ffd48a'],[-7.6,5.1,2.74,1.17,'#fac06a'],[8.6,6,2.94,1.01,'#f8b665'],
    [-2.9,-8.7,1.4,.74,'#ff616a'],[13,3,3,1.1,'#67caff'],[18,-6,3,1.4,'#e5bf74'],[-22,-6,3.5,1.33,'#62ffcb'],
    [4,-2.6,2.13,.77,'#8dc6eb'],[-4.7,1.72,1.43,.57,'#9ccdee'],[6.1,15.4,1.91,.56,'#9ccdee']];
  for(let i=0;i<34;i++) pools.push([(rand()-.5)*70,(rand()-.5)*70,.65+rand()*2.21,.25+rand()*.64,'#86b6d6']);
  for(const [x,z,a,b,c] of pools) {
    const pts=[];
    for(let i=0;i<28;i++) {
      const t=i*Math.PI/14, radius=.72+rand()*.44;
      pts.push([x+Math.cos(t)*a*radius,z+Math.sin(t)*b*radius]);
    }
    path(pts,r); r.fillStyle='#555'; r.fill();
    polygon('#101929a6',pts); line('#8db6cd80',.044,pts.slice(1,9));
    g.save(); path(pts); g.clip();
    for(let i=0;i<24;i++) {
      const u=(rand()-.5)*a;
      const y=z+(rand()*2-1)*b;
      rect(i%3?'#6da4c548':c+'88',x+u-a*.18,y,.12+rand()*.66*a,.037+rand()*.08);
    }
    g.restore();
  }
  // Fragmentary hatch marks, glass and paper near the gutters.
  for(let i=0;i<490;i++) {
    const x=(rand()<.5?1:-1)*(8+rand()*4), z=rand()*62-34;
    if(Math.abs(z)<7.9) continue;
    const d=rand()*.16+.055;
    polygon(i%5?'#18243a':'#c6c4ac',[[x,z],[x+d,z+.05],[x+.04,z+d]]);
    if(i%11===0) for(let j=0;j<6;j++) line('#151e34a4',.038,[[x+j*.13,z],[x+j*.13+.4,z-.64]]);
  }
  // The abandoned cars do not move. Bake contact shadows to keep their tyres
  // planted even when live shadows are disabled on a lower performance tier.
  for(const car of vehicles) {
    g.save(); g.translate(car.x,car.z); g.rotate(-car.rot);
    g.scale(car.w*.69,car.d*.61);
    const shadow=g.createRadialGradient(0,0,.37,0,0,1.22);
    shadow.addColorStop(0,'#070d22fa'); shadow.addColorStop(.64,'#111122cc'); shadow.addColorStop(1,'#17233900');
    rect(shadow,-1.23,-1.23,2.46,2.46);
    g.restore();
  }
  // A low-res additive layer follows the electricity state without adding lights.
  const glow = makeCanvas(1024,1024,()=>{});
  const lit = glow.getContext('2d');
  lit.fillStyle='#000'; lit.fillRect(0,0,1024,1024);
  lit.setTransform(1024/worldSize,0,0,1024/worldSize,512,512);
  for(const [x,z,c] of [[-23,-13,'#ff9944'],[-18,-13,'#49ff85'],[23,-13,'#ff9b36'],[-24,11,'#eb6541'],[26,12,'#8bd3ff']]) {
    const pool=lit.createRadialGradient(x,z,0,x,z,4.21);
    pool.addColorStop(0,c+'cd'); pool.addColorStop(.51,c+'6f'); pool.addColorStop(1,c+'00');
    lit.fillStyle=pool; lit.fillRect(x-4.3,z-4.3,8.6,8.6);
  }
  function reflection(x,z,c,angle,length) {
    lit.save(); lit.translate(x,z); lit.rotate(angle);
    const glint=lit.createLinearGradient(0,0,0,length);
    glint.addColorStop(0,c+'26'); glint.addColorStop(.5,c+'18'); glint.addColorStop(1,c+'00');
    lit.fillStyle=glint; lit.fillRect(-.56,0,1.12,length);
    for(let i=0;i<78;i++) {
      const t=rand(), width=(.12+rand()*.8)*(1-t*.58);
      const px=(rand()-.5)*(.24+t*.71)+(i%5===0?rand()*2-1:0);
      lit.globalAlpha=(1-t*.75)*(.43+rand()*.57);
      lit.fillStyle=i%7?c:'#fff1ac';
      lit.fillRect(px-width*.5,t*length,width,.038+.12*rand());
    }
    lit.restore();
  }
  for(const s of [-1,1]) {
    reflection(s*8.94,-8.92,'#ffb653',s*.29,5.9);
    reflection(s*9.22,8.35,'#ffc079',s*2.7,4.1);
    reflection(s*8.54,-24.6,'#ffa842',s*.22,5.5);
    reflection(s*8.35,21,'#fdac56',s*2.85,3.8);
  }
  reflection(-19.1,-7.42,'#50ffb0',-.24,3.9);
  reflection(-23,-7.25,'#ffad50',-.15,4.5);
  reflection(22.27,-7.28,'#ffbd68',.18,4.44);
  reflection(23.4,7.44,'#88cbff',2.92,4.05);
  reflection(-22.8,7.46,'#ff7154',-2.95,4.04);
  // A small repeating microtexture keeps near-camera paint and asphalt crisp.
  const aggregate = createCanvasTexture(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#808080'; ctx.fillRect(0,0,w,h);
    for(let i=0;i<3200;i++) {
      const x=rand()*w,y=rand()*h;
      const rx=rand()**3*5+1;
      ctx.fillStyle=i%4?'#16183080':'#ffffee99';
      ctx.fillRect(x,y,rx,.6+rand()*1.85);
    }
    for(let i=0;i<65;i++) {
      const x=rand()*w,y=rand()*h;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+rand()*9,y+2);
      ctx.lineTo(x+rand()*4,y+rand()*6); ctx.fillStyle='#272839a0';ctx.fill();
    }
  },{colorSpace:THREE.NoColorSpace,wrap:true,anisotropy:4});
  return {
    map:toTexture(surface,{anisotropy:8}),
    emissiveMap:toTexture(glow,{anisotropy:4}),
    aggregate,
    roughnessMap:toTexture(rough,{colorSpace:THREE.NoColorSpace,anisotropy:2}),
  };
}

function buildFacadeSet({seed,style,base,shade,rim,lit,rows,cols}) {
  const rand=mulberry32(seed);
  const W=768,H=768;
  const wall=makeCanvas(W,H,()=>{}), light=makeCanvas(W,H,()=>{});
  const g=wall.getContext('2d'), e=light.getContext('2d');
  const ink='#16192a', stone=style==='brick',office=style==='office',garage=style==='concrete';
  function rect(c,x,y,w,h,glow) {
    g.fillStyle=c; g.fillRect(x,y,w,h);
    if(glow) {e.fillStyle=glow; e.fillRect(x,y,w,h);}
  }
  function poly(c,points) {
    g.fillStyle=c; g.beginPath();
    for(const [x,y] of points) g.lineTo(x,y);
    g.fill();
  }
  rect(base,0,0,W,H,'#000');
  const sillY=H*.72, bay=W/cols, floor=sillY/rows;
  // Staggered masonry with edge highlights and chipped plaster.
  for(let y=0;y<H;y+=36) for(let x=-42+Math.floor(y/36)%2*42;x<W;x+=84) {
    rect(shade,x,y,84,1.8);
    rect(shade,x,y,1.6,36);
    rect(rim,x+2,y+2,82,1.4);
    rect(rand()<.4?'#19223715':'#fbe2a515',x+2,y+4,81,31);
  }
  for(let i=0;i<80;i++) {
    const x=rand()*W,y=rand()*H,r=rand()*23;
    const points=[];
    for(let j=0;j<13;j++) {
      const t=j*Math.PI*2/13, d=r*(.43+.64*rand());
      points.push([x+d*Math.cos(t),y+d*Math.sin(t)]);
    }
    poly(shade,points); poly(garage?'#895449':'#885e57',points.map(([u,v])=>[x+(u-x)*.86,y+(v-y)*.91+1]));
    for(let j=0;j<4;j++) rect(shade,x-r+rand()*r*2,y+rand()*r,rand()*3,rand()*4);
  }
  const ambient=g.createLinearGradient(0,0,0,H);
  ambient.addColorStop(0,'#1c102a52'); ambient.addColorStop(.64,'#14193221'); ambient.addColorStop(1,'#11153180');
  rect(ambient,0,0,W,H);

  function pane(x,y,w,h,on,shop=false) {
    const cool=!shop && rand()<.19;
    const core=cool?'#6cadd0':'#ffb341', low=cool?'#253f66':'#853c20';
    rect(ink,x-5,y-5,w+10,h+10);
    rect(shade,x-3,y-3,w+6,h+6);
    const c=g.createLinearGradient(0,y,0,y+h);
    c.addColorStop(0,on?low:'#111927'); c.addColorStop(.62,on?core:'#273449'); c.addColorStop(1,on?low:'#122137');
    rect(c,x,y,w,h,on?c:'#040612');
    if(on) {
      // Lit rooms have their own blinds, curtain, furniture and broken light.
      rect('#fff4bc',x+w*.21,y+6,w*.55,3,cool?'#dcf8ff':'#fff0ac');
      const cover=rand()*.31;
      for(let j=0;j<h*cover;j+=6) rect('#36273b99',x,y+j,w,3,'#0008');
      if(!shop && rand()<.43) {
        const a=rand()*.22+.14;
        rect('#342638af',x+w*(1-a),y,w*a,h,'#000b');
      }
      for(let j=0;j<4;j++) {
        const dx=rand()*w*.65,dy=(.05+.28*rand())*h;
        rect('#3d3141',x+dx,y+h-dy,w*.23,dy,'#110e18');
      }
    } else {
      poly('#45557783',[[x,y],[x+w*.66,y],[x,y+h*.68]]);
      poly('#47577e73',[[x+w*.76,y],[x+w*.95,y],[x,y+h*.98],[x,y+h*.78]]);
    }
    rect('#10172c89',x,y,w,6,'#0007');
    rect(ink,x+w*.48,y,4,h,'#000');
    rect(ink,x,y+h*.26,w,4,'#000');
    if(shop) rect(ink,x+w*.71,y,4,h,'#000');
    if(!on && !office && rand()<.22) {
      for(const s of [-1,1]) {
        g.save(); g.translate(x+w*.5,y+h*.5); g.rotate(.57*s);
        rect(ink,-w*.62,-6,w*1.24,13); rect('#945b36',-w*.59,-4,w*1.18,9);
        rect('#cf9456',-w*.58,-4,w*1.16,2); g.restore();
      }
    }
    rect(ink,x-8,y+h+3,w+16,7); rect(rim,x-8,y+h+3,w+16,2.4);
    rect('#16172974',x-4,y+h+10,w+10,5);
    for(let d=0;d<4;d++) rect('#191b2e3b',x+rand()*w,y+h+10,rand()*5,rand()*15);
  }

  for(let row=0;row<rows;row++) {
    const y=row*floor;
    rect(shade,0,y,W,11); rect(ink,0,y,W,3); rect(rim,0,y+3,W,2);
    for(let i=0;i<cols;i++) {
      const w=bay*(office ? .85 : garage ? .64 : .58);
      pane((i+.5)*bay-w*.5,y+floor*.155,w,floor*.62,rand()<lit);
    }
  }
  rect(shade,0,sillY,W,13); rect(rim,0,sillY,W,4);
  const stores=stone?3:4;
  for(let i=0;i<stores;i++) {
    const x=i*W/stores+17,w=W/stores-34;
    if(garage) {
      rect(ink,x-6,H-160,w+12,160,'#000');
      for(let y=H-153;y<H;y+=10) {
        rect('#414656',x,y,w,8); rect('#606372',x,y,w,2);
      }
      rect('#ffaf47',x+25,H-174,w-50,5,'#ffb754');
    } else {
      pane(x,H-149,w,122,rand()<.64,true);
      rect(ink,x-8,H-25,w+16,6);
      if(!stone && i%3===0) {
        rect(ink,x+4,H-117,w*.38,117,'#000');
        rect('#384155',x+9,H-110,w*.38-10,101);
        rect('#f6ba65',x+14,H-105,w*.38-20,58,'#b67a23');
        rect('#f3e1b4',x+w*.29,H-49,4,21);
      }
    }
  }
  for(let i=0;i<2;i++) {
    const x=i?W-32:6;
    rect('#eee2bc',x,H-117,23,36); rect('#23283b',x+3,H-113,17,5);
    for(let j=0;j<5;j++) rect('#55556a',x+3,H-105+j*4,11+rand()*6,1.5);
  }
  return {map:toTexture(wall,{anisotropy:4}),emissiveMap:toTexture(light,{anisotropy:2})};
}

export function createFacadeTextures() {
  return {
    brick:buildFacadeSet({seed:101,style:'brick',base:'#a78f81',shade:'#5c505b',rim:'#cbb29d',lit:.35,rows:4,cols:6}),
    office:buildFacadeSet({seed:202,style:'office',base:'#506889',shade:'#273854',rim:'#638aa8',lit:.37,rows:5,cols:7}),
    concrete:buildFacadeSet({seed:303,style:'concrete',base:'#876c71',shade:'#493d51',rim:'#af8883',lit:.24,rows:3,cols:5}),
    commercial:buildFacadeSet({seed:404,style:'commercial',base:'#667387',shade:'#323754',rim:'#adb6be',lit:.37,rows:3,cols:5}),
  };
}

export function createPlatformTexture() {
  const mapC = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#384048';
    ctx.fillRect(0, 0, w, h);
    // Steel diamond deck grid
    ctx.strokeStyle = 'rgba(20,25,30,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < w; i += 24) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(130,145,160,0.28)';
    for (let y = 6; y < h; y += 16) {
      for (let x = 6; x < w; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y - 3);
        ctx.stroke();
      }
    }
    // Yellow/black safety border
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#d4a336';
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.strokeStyle = '#181d22';
    ctx.setLineDash([16, 16]);
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.setLineDash([]);
  });
  return toTexture(mapC, { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
}

export function createGlowSpriteTexture(r, g, b, hardness = 1.0) {
  return createCanvasTexture(64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 0.5, w / 2, h / 2, w / 2);
    grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
    grad.addColorStop(Math.min(0.65, 0.28 * hardness), `rgba(${r},${g},${b},0.75)`);
    grad.addColorStop(0.68, `rgba(${r},${g},${b},0.2)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
}

export function createAcidTexture() {
  return createCanvasTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0.0, 'rgba(225,255,120,1.0)');
    g.addColorStop(0.32, 'rgba(115,245,62,0.85)');
    g.addColorStop(0.7, 'rgba(42,165,30,0.35)');
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

export function createScorchDecalTexture() {
  const rng = mulberry32(552);
  return createCanvasTexture(128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    // Outer soot streaks
    for (let i = 0; i < 24; i++) {
      const ang = rng() * Math.PI * 2;
      const len = 34 + rng() * 28;
      ctx.strokeStyle = `rgba(12,11,10,${0.25 + rng() * 0.35})`;
      ctx.lineWidth = 3 + rng() * 6;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
    g.addColorStop(0.0, 'rgba(8,6,5,0.94)');
    g.addColorStop(0.35, 'rgba(18,14,12,0.84)');
    g.addColorStop(0.68, 'rgba(34,26,20,0.42)');
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();
    // Faint warm ash core rim
    ctx.strokeStyle = 'rgba(110, 62, 28, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();
  });
}

export function createBloodDecalTexture() {
  const rng = mulberry32(661);
  return createCanvasTexture(128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    for (let i = 0; i < 14; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = rng() * 28;
      const rad = 10 + rng() * 18;
      const g = ctx.createRadialGradient(
        cx + Math.cos(ang) * dist,
        cy + Math.sin(ang) * dist,
        1,
        cx + Math.cos(ang) * dist,
        cy + Math.sin(ang) * dist,
        rad
      );
      g.addColorStop(0, 'rgba(102, 12, 14, 0.88)');
      g.addColorStop(0.65, 'rgba(72, 8, 10, 0.62)');
      g.addColorStop(1, 'rgba(42, 4, 6, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    // Outer splatter droplets
    for (let i = 0; i < 18; i++) {
      const ang = rng() * Math.PI * 2;
      const d = 24 + rng() * 34;
      const r = 1.5 + rng() * 4;
      ctx.fillStyle = 'rgba(92, 10, 12, 0.72)';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function createFlashlightBeamTexture() {
  return createCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = x / (w - 1);
        const v = Math.abs(y / (h - 1) - 0.5) * 2;
        const halfWidth = 0.1 + u * 0.84;
        const q = v / halfWidth;
        const across = Math.exp(-q * q * 2.8);
        const along = Math.pow(Math.max(0, 1 - u), 1.65) * Math.min(1, u * 11);
        const a = Math.max(0, Math.min(1, across * along * 0.92));
        const i = (y * w + x) * 4;
        img.data[i] = 255;
        img.data[i + 1] = 242;
        img.data[i + 2] = 205;
        img.data[i + 3] = Math.round(a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  });
}

export function createNeonSignTexture(text,neonColor='#3de0a0') {
  return createCanvasTexture(512,112,(g,w,h)=>{
    const pharmacy=text.startsWith('FARMACIA');
    const ink='#181b2b';
    g.fillStyle=ink; g.fillRect(0,0,w,h);
    g.fillStyle=pharmacy?'#e4c59b':'#111e32'; g.fillRect(5,5,w-10,h-10);
    g.fillStyle=pharmacy?'#a5795e':'#334258'; g.fillRect(6,h-16,w-12,10);
    const rand=mulberry32(742);
    for(let i=0;i<92;i++) {
      g.fillStyle='#1922353d'; g.fillRect(rand()*w,rand()*h,rand()*8,rand()*3);
    }
    if(!pharmacy) {
      g.shadowColor=neonColor; g.shadowBlur=12;
      g.strokeStyle=neonColor; g.lineWidth=3;
      g.strokeRect(12,12,w-24,h-24);
    }
    const label=pharmacy?'FARMACIA':text;
    g.font='900 62px "Arial Black", Arial, sans-serif';
    g.textAlign='center'; g.textBaseline='middle';
    g.fillStyle=pharmacy?'#173935':neonColor;
    g.fillText(label,w/2,h/2+1,w-62);
    if(!pharmacy) {
      g.shadowBlur=0; g.fillStyle='#fff5cebc'; g.fillText(label,w/2,h/2-1,w-62);
    }
    for(const x of [23,w-23]) for(const y of [23,h-23]) {
      g.fillStyle='#36444b'; g.beginPath(); g.arc(x,y,3,0,Math.PI*2); g.fill();
    }
  },{anisotropy:4});
}

export function createMetroSignTexture() {
  return createCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f0be38';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#181c20';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Subway dark emblem arch
    ctx.fillStyle = '#182433';
    ctx.beginPath();
    ctx.arc(w / 2, 108, 66, Math.PI, 0, false);
    ctx.lineTo(w / 2 + 66, 174);
    ctx.lineTo(w / 2 - 66, 174);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffd258';
    ctx.font = 'bold 94px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M', w / 2, 116);

    ctx.fillStyle = '#181c20';
    ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('METRO', w / 2, 206);
  }, { anisotropy: 4 });
}

export function createCorridorGroundTextures(worldWidth = 68, worldDepth = 112, defenseLines = []) {
  const rand = mulberry32(70741);
  const cw = 1024;
  const ch = 1536;
  const halfX = worldWidth * 0.5;
  const halfZ = worldDepth * 0.5;
  const surface = makeCanvas(cw, ch, () => {});
  const rough = makeCanvas(512, 768, () => {});
  const g = surface.getContext('2d');
  const r = rough.getContext('2d');
  for (const ctx of [g, r]) {
    const sx = ctx.canvas.width / worldWidth;
    const sz = ctx.canvas.height / worldDepth;
    ctx.setTransform(sx, 0, 0, sz, halfX * sx, halfZ * sz);
  }

  const roadHalf = 14.2;
  r.fillStyle = '#d4d4d4';
  r.fillRect(-halfX, -halfZ, worldWidth, worldDepth);
  r.fillStyle = '#929292';
  r.fillRect(-roadHalf, -halfZ, roadHalf * 2, worldDepth);

  // Sidewalk tiles flanking the canyon avenue
  g.fillStyle = '#191927';
  g.fillRect(-halfX, -halfZ, worldWidth, worldDepth);
  const blocks = ['#837780', '#90848a', '#7a717b', '#84787e'];
  for (let x = -Math.floor(halfX); x < halfX; x += 2) {
    for (let z = -Math.floor(halfZ); z < halfZ; z += 2) {
      if (x >= -roadHalf && x < roadHalf) continue;
      g.fillStyle = blocks[Math.floor(rand() * 4)];
      g.fillRect(x + 0.06, z + 0.06, 1.88, 1.88);
    }
  }

  // Asphalt avenue
  g.fillStyle = '#3b4052';
  g.fillRect(-roadHalf, -halfZ, roadHalf * 2, worldDepth);

  // Curb bevel strips
  g.fillStyle = '#10193299';
  g.fillRect(-roadHalf, -halfZ, 0.9, worldDepth);
  g.fillRect(roadHalf - 0.9, -halfZ, 0.9, worldDepth);
  g.fillStyle = '#9aa6b4';
  g.fillRect(-roadHalf - 0.3, -halfZ, 0.35, worldDepth);
  g.fillRect(roadHalf - 0.05, -halfZ, 0.35, worldDepth);

  // Tar patches & tyre tracks
  for (let i = 0; i < 240; i++) {
    const x = (rand() - 0.5) * (roadHalf * 1.85);
    const z = (rand() - 0.5) * (worldDepth - 6);
    const a = rand() * 2.8 + 0.4;
    const b = rand() * 2.2 + 0.3;
    g.fillStyle = i % 2 ? '#11192f38' : '#7b9bbc18';
    g.fillRect(x - a * 0.5, z - b * 0.5, a, b);
  }
  for (const lx of [-10.2, -5.0, 5.0, 10.2]) {
    g.fillStyle = '#10172c50';
    g.fillRect(lx - 0.95, -halfZ, 0.38, worldDepth);
    g.fillRect(lx + 0.57, -halfZ, 0.38, worldDepth);
  }

  // Double yellow median line & dashed lane dividers
  g.fillStyle = '#e5af53';
  g.fillRect(-0.34, -halfZ + 2, 0.24, worldDepth - 4);
  g.fillRect(0.10, -halfZ + 2, 0.24, worldDepth - 4);
  g.fillStyle = '#d4c6b8aa';
  for (let z = -halfZ + 3; z < halfZ - 3; z += 5.5) {
    g.fillRect(-7.2, z, 0.22, 2.8);
    g.fillRect(7.0, z, 0.22, 2.8);
  }

  // Grit specks
  for (let i = 0; i < 4500; i++) {
    g.fillStyle = i % 3 ? '#101b2c44' : '#93adca38';
    g.fillRect((rand() - 0.5) * worldWidth, (rand() - 0.5) * worldDepth, 0.08 + rand() * 0.25, 0.08 + rand() * 0.2);
  }

  // Sequential defense line markings (ZONA A / B / C) + crosswalks
  const lines = defenseLines.length > 0 ? defenseLines : [
    { z: -16, label: 'ZONA A · VANGUARDIA' },
    { z: 6, label: 'ZONA B · CONTENCIÓN' },
    { z: 24, label: 'ZONA C · BASTIÓN SUR' },
  ];
  const lineColors = ['#ff6a42', '#ffbe42', '#52e89c'];
  lines.forEach((ln, idx) => {
    const col = lineColors[idx % lineColors.length];
    // Hazard bar
    g.fillStyle = col;
    for (let x = -roadHalf + 0.8; x < roadHalf - 1.2; x += 2.2) {
      g.fillRect(x, ln.z - 0.42, 1.35, 0.84);
    }
    // Crosswalk south of line
    g.fillStyle = '#d4c6b866';
    for (let x = -roadHalf + 1.4; x < roadHalf - 1.4; x += 2.0) {
      g.fillRect(x, ln.z + 1.4, 1.0, 2.4);
    }
    // Bold stencil label on road
    g.save();
    g.fillStyle = col;
    g.font = 'bold 2.1px "Segoe UI", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(idx === 0 ? 'LÍNEA A' : (idx === 1 ? 'LÍNEA B' : 'LÍNEA C'), 0, ln.z + 5.6);
    g.restore();
  });

  // Helipad circle on south bridge
  g.strokeStyle = '#52c8ffaa';
  g.lineWidth = 0.42;
  g.beginPath();
  g.arc(0, 35.5, 5.2, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#52c8ffaa';
  g.font = 'bold 3.6px "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('H', 0, 35.6);

  // Subtle asphalt emissive map (lane markers glow slightly when grid online)
  const em = makeCanvas(512, 768, (ctx) => {
    const sx = 512 / worldWidth;
    const sz = 768 / worldDepth;
    ctx.setTransform(sx, 0, 0, sz, halfX * sx, halfZ * sz);
    ctx.fillStyle = '#080b12';
    ctx.fillRect(-halfX, -halfZ, worldWidth, worldDepth);
    lines.forEach((ln, idx) => {
      ctx.fillStyle = idx === 0 ? '#662818' : (idx === 1 ? '#5c4212' : '#124a32');
      ctx.fillRect(-roadHalf + 1, ln.z - 0.3, roadHalf * 2 - 2, 0.6);
    });
    ctx.fillStyle = '#183a52';
    ctx.beginPath();
    ctx.arc(0, 35.5, 5.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Aggregate noise tile (same shader interface as createGroundTextures)
  const agg = makeCanvas(256, 256, (ctx) => {
    for (let i = 0; i < 6000; i++) {
      const v = 90 + Math.floor(rand() * 140);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
  });

  const map = new THREE.CanvasTexture(surface);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const emissiveMap = new THREE.CanvasTexture(em);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(rough);
  const aggregate = new THREE.CanvasTexture(agg);
  aggregate.wrapS = aggregate.wrapT = THREE.RepeatWrapping;
  return { map, emissiveMap, roughnessMap, aggregate };
}
