import * as THREE from '../../vendor/three.module.js';
import { createCanvasTexture } from './textures.js';
import { seeded } from './meshKit.js';

// 16 hand-shaped cels. Rows are flame, smoke, burst and secondary effects.
// The atlas is generated once. Particles use one draw for alpha, one for light.
const size=192;
function atlas() {
  const rand=seeded(9128);
  return createCanvasTexture(size*4,size*4,c=>{
    function disk(x,y,r,col) {
      c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle=col; c.fill();
    }
    function star(count,r,inside,color) {
      c.beginPath();
      for(let j=0;j<count*2;j++) {
        const a=Math.PI*j/count, s=(j%2?inside:r)*(.64+.36*rand());
        c.lineTo(s*Math.cos(a),s*Math.sin(a));
      }
      c.closePath();c.fillStyle=color;c.fill();
    }
    function puff(x,y,r,shades) {
      disk(x,y,r,shades[0]);
      disk(x-.018*r,y-.062*r,.922*r,shades[1]);
      disk(x-.12*r,y-.22*r,.716*r,shades[2]);
      disk(x-.26*r,y-.46*r,.414*r,shades[3]);
      disk(x+.073*r,y-.136*r,.524*r,shades[2]);
    }
    const hot=['#b63419','#f7551b','#ff9820','#ffd142'];
    const ash=['#1b1c2b','#373448','#4c4a60','#726775'];
    for(let i=0;i<16;i++) {
      c.save();
      c.translate((i%4+.5)*size,(Math.floor(i/4)+.5)*size);
      c.scale(size/208,size/208);
      if(i<4) {
        const lean=[-27,-5,14,32][i];
        const hook=rand()*32;
        c.transform(1,0,lean*.001,1,0,0);
        for(const [color,s,h] of [['#cf341b',1,0],['#ff6717',.91,5],['#ffbc17',.72,22],['#fff6a2',.46,42]]) {
          c.save();c.translate(0,h);c.scale(s,s);
          c.beginPath();
          c.moveTo(-2,77);
          c.bezierCurveTo(-43,76,-76,53,-53,7);
          c.lineTo(-45,29);
          c.bezierCurveTo(-12,10,-44,-33,-31,-34-hook);
          c.quadraticCurveTo(-25,-26,-13,-23);
          c.bezierCurveTo(8,-48,lean-8,-74,lean,-95);
          c.bezierCurveTo(lean+15,-45,54,-32,37,8);
          c.quadraticCurveTo(64,-3,58,-62+hook);
          c.bezierCurveTo(83,22,47,83,-2,77);
          c.fillStyle=color;c.fill(); c.restore();
        }
        for(let j=0;j<9;j++) disk((rand()-.5)*120,-80+rand()*67,rand()*3+1,'#ffb62c');
      } else if(i<12) {
        const blast=i>=8;
        if(blast) star(19,98,36,'#ff8213');
        const colors=blast?hot:ash;
        for(let j=0;j<9;j++) {
          const a=j*6.283/9;
          puff(Math.cos(a)*51,Math.sin(a)*47,26+rand()*17,colors);
        }
        for(let j=0;j<4;j++) puff((rand()-.5)*67,(rand()-.5)*61,38+rand()*16,colors);
        if(blast) {
          star(12,75,29,'#ffe039');
          star(10,55,22,'#fffbb0');
          disk(2,0,17,'#ffffe4');
        }
      } else if(i===12 || i===13) {
        star(9,99,19,i===12?'#ff8c17':'#36baff');
        star(6,72,16,i===12?'#ffda34':'#81ffff');
        star(5,54,9,'#ffffee');
      } else if(i===14) {
        for(let j=0;j<7;j++) disk((rand()-.5)*101,(rand()-.5)*110,rand()*10+6,'#acff32');
        disk(0,0,42,'#93e822');disk(-7,-8,26,'#edff81');
      } else {
        const g=c.createRadialGradient(0,0,4,0,0,94);
        g.addColorStop(0,'#fff9c9');g.addColorStop(.38,'#ff7728b0');g.addColorStop(1,'#ff1a1500');
        c.fillStyle=g;c.fillRect(-96,-96,192,192);
      }
      c.restore();
    }
  },{anisotropy:1});
}

const cap=384;
function makeBatch(map,light) {
  const geo=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1));
  for (const key of ['centerSize','cel']) geo.setAttribute(key,new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(THREE.DynamicDrawUsage));
  geo.instanceCount=0;
  const mat=new THREE.ShaderMaterial({
    uniforms:{sheet:{value:map}},transparent:true,depthWrite:false,
    blending:light?THREE.AdditiveBlending:THREE.NormalBlending,
    vertexShader:`
      attribute vec4 centerSize,cel;
      varying vec2 vUv;
      varying float vAlpha;
      void main(){
        vec4 mv=modelViewMatrix*vec4(centerSize.xyz,1.);
        float c=cos(cel.z), s=sin(cel.z);
        mv.xy+=mat2(c,s,-s,c)*position.xy*vec2(cel.w,1.)*centerSize.w;
        gl_Position=projectionMatrix*mv;
        vUv=(vec2(mod(cel.x,4.),3.-floor(cel.x/4.))+.015+uv*.97)*.25;
        vAlpha=cel.y;
      }
    `,
    fragmentShader:`
      uniform sampler2D sheet;
      varying vec2 vUv;
      varying float vAlpha;
      void main(){
        vec4 col=texture2D(sheet,vUv);
        gl_FragColor=vec4(col.rgb,col.a*vAlpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh=new THREE.Mesh(geo,mat);
  mesh.frustumCulled=false;
  mesh.renderOrder=light?6:5;
  return mesh;
}

export class Burst {
  constructor(view) {
    this.map=atlas();
    this.batches=[makeBatch(this.map,false),makeBatch(this.map,true)];
    view.scene.add(...this.batches);
    this.pool=Array.from({length:cap},()=>({}));
    this.live=[];
    this.random=seeded(7181);
    this.rows=new Map([[view.fireTex,0],[view.smokeTex,4],[view.glowOrange,12],[view.glowSpark,13],[view.acidTex,14],[view.glowRed,15]]);
  }
  spawn(x,y,z,map,scale,vy,life,opts={}) {
    const p=this.pool.pop();
    if(!p) return;
    const r=this.random, row=this.rows.get(map)??map;
    p.row=row;
    p.id=Math.floor(r()*4);
    p.x=x;p.y=y;p.z=z;
    p.vx=opts.vx??(r()-.5)*.8;
    p.vz=opts.vz??(r()-.5)*.8;
    p.vy=vy; p.gravity=opts.gravity??0;
    p.size=scale;p.width=opts.width??1;
    p.grow=opts.grow??.9;p.life=life;p.age=0;
    p.alpha=opts.opacity??.88;
    p.light=row>=12 && row!==14;
    p.roll=(r()-.5)*(row===0?.34:6.28);
    p.spin=(r()-.5)*(row===0?.63:1.04);
    this.live.push(p);
  }
  explode(e) {
    const r=this.random;
    for(let i=0;i<10;i++) {
      const a=i*2.4+r()*.56, speed=e.radius*(.56+r()*.94), x=Math.cos(a),z=Math.sin(a);
      const size=e.radius*(i===0?.68:.16+r()*.28), spread=e.radius*(i===0?0:.1+r()*.23);
      this.spawn(e.x+x*spread,.09+size*.51+r()*.68,e.z+z*spread,8,size,2.4+r()*5,.31+r()*.41,
        {vx:x*speed*.59,vz:z*speed*.59,grow:.64,opacity:1,width:.78+r()*.45});
      this.spawn(e.x,1.3,e.z,12,.23+r()*.33,3+r()*10,.35+r()*.47,
        {vx:x*speed*1.72,vz:z*speed*1.72,gravity:17,grow:-.37,opacity:1});
      if(i%2===0) this.spawn(e.x+x,1.64,e.z+z,4,e.radius*.36,2.7+r()*2,1.17+r()*.74,
        {vx:x*speed*.36,vz:z*speed*.36,grow:1.18,opacity:.83});
    }
  }
  update(dt,wind) {
    const wx=wind.x*wind.speed*.4,wz=wind.z*wind.speed*.4;
    for(const mesh of this.batches) mesh.geometry.instanceCount=0;
    let write=0;
    for(const p of this.live) {
      p.age+=dt;
      if(p.age>=p.life || p.y<-.3){this.pool.push(p);continue;}
      this.live[write++]=p;
      p.x+=(p.vx+wx)*dt; p.z+=(p.vz+wz)*dt; p.y+=p.vy*dt;
      p.vy-=dt*p.gravity;
      const t=p.age/p.life;
      const g=this.batches[+p.light].geometry;
      const i=g.instanceCount++;
      const cell=p.row+(p.row<12?(p.id+(p.row===0?Math.floor(p.age*12):0))%4:0);
      const fade=p.row===4?Math.min(1,t*5)*(1-t*t):
        p.row===0?Math.min(1,.34+t*5)*(1-t*t):Math.min(1,(1-t)*1.6);
      g.attributes.centerSize.setXYZW(i,p.x,p.y,p.z,p.size*(1+t*p.grow));
      g.attributes.cel.setXYZW(i,cell,p.alpha*fade,p.roll+p.spin*p.age,p.width);
    }
    this.live.length=write;
    for(const m of this.batches) {
      m.visible=m.geometry.instanceCount>0;
      if(m.visible) {
        const count=m.geometry.instanceCount*4;
        const centerSize=m.geometry.attributes.centerSize;
        const cel=m.geometry.attributes.cel;
        centerSize.clearUpdateRanges();
        centerSize.addUpdateRange(0,count);
        centerSize.needsUpdate=true;
        cel.clearUpdateRanges();
        cel.addUpdateRange(0,count);
        cel.needsUpdate=true;
      }
    }
  }
  reset() {
    this.pool.push(...this.live);
    this.live.length=0;
    for(const mesh of this.batches) mesh.visible=false;
  }
  dispose() {
    this.map.dispose();
    for(const m of this.batches){m.removeFromParent();m.geometry.dispose();m.material.dispose();}
  }
}
