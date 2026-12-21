import * as THREE from '../../vendor/three.module.js';
import { createCanvasTexture } from './textures.js';
import { seeded } from './meshKit.js';

export const ink = 0x101827, rim = 0x9caeb3, steel = 0x455b67, dark = 0x243444;
export const paint = 0x557c78, yellow = 0xffb33e, signal = 0xff5d32;
export const H = Math.PI / 2;
export const alongX = [0,0,-H], alongZ = [H,0,0];

// Tres tonos planos para el atrezo de combate. El alfa .75 lo identifica en el
// pase de contornos y le da una línea más firme que a la calle.
export function celProp(material) {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float light=dot(normal,normalize(vec3(-.3,.82,.4)));
      vec3 tone=mix(vec3(.17,.19,.3),vec3(.58,.56,.58),smoothstep(-.05,.03,light));
      tone=mix(tone,vec3(.92,.84,.7),smoothstep(.66,.72,light));
      outgoingLight=min(outgoingLight,vec3(1.1))*.52+diffuseColor.rgb*tone*.55;
      #include <opaque_fragment>
      gl_FragColor.a=max(diffuseColor.r,diffuseColor.b)>1.8 ? .05 : .75;
    `);
  };
  return material;
}

const surfaces = new THREE.MeshLambertMaterial({vertexColors:true});
// Retain the painted colours in the unlit faces and let local lamps, flares and muzzle flashes hit the rest.
surfaces.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
    'outgoingLight = outgoingLight * 0.94 + diffuseColor.rgb * vec3(0.19, 0.22, 0.29);\n#include <opaque_fragment>\ngl_FragColor.a=max(diffuseColor.r,diffuseColor.b)>1.8 ? .05 : .75;');
};
const lamps = new Map();
export function unlit(color) {
  if (!lamps.has(color)) lamps.set(color, new THREE.MeshBasicMaterial({color,toneMapped:false}));
  return lamps.get(color);
}
export function assembly(kit, cast = true) {
  return kit.mesh(surfaces,cast);
}

// Long pill-shaped, chamfered and bevelled panels. Dimensions are local x, y, z.
export function plate(k,col,x,y,z,w,h,d,b=.025,rot=null) {
  const B = Math.min(b,w*.35,h*.35,d*.35);
  k.loft(col,[
    [-h/2, w*.5-B, d*.5-B, 0,0,.62],
    [-h/2+B, w*.5, d*.5,0,0,.86],
    [h/2-B, w*.5, d*.5],
    [h/2,w*.5-B,d*.5-B,0,0,1.35]
  ],8,rot,[x,y,z], (p,j,i) => {
    if (i%2===1) {
      p.x=Math.sign(p.x)*(w*.5-B*(j===0||j===3?1.6:1));
      p.z=Math.sign(p.z)*(d*.5-B*(j===0||j===3?1.6:1));
    }
  });
}

const labels = new Map();
export function stencil(title, caption, aspect=3.25, tone='#ffbf4a') {
  const key = title+caption+aspect+tone;
  if (!labels.has(key)) {
    const map = createCanvasTexture(512,Math.round(512/aspect),(c,w,h)=>{
      c.fillStyle='#192432';
      c.fillRect(0,0,w,h);
      c.fillStyle=tone;
      c.beginPath();
      c.moveTo(0,0); c.lineTo(h*.85,0); c.lineTo(h*.5,h); c.lineTo(0,h); c.fill();
      c.fillStyle='#fff0c8';
      c.font='900 '+Math.floor(h*.72)+'px Arial';
      c.textBaseline='top';
      c.fillText(title,h*.88,h*.01,w-h*.98);
      c.fillStyle=tone;
      c.font='bold '+Math.floor(h*.25)+'px Consolas, monospace';
      c.fillText(caption,h*.87,h*.718,w-h*.95);
      c.lineWidth=5;
      c.strokeStyle='#829ba0';
      c.strokeRect(2,2,w-4,h-4);
      const random=seeded(71);
      c.fillStyle='rgba(8,18,30,.5)';
      for(let j=0;j<175;j++) c.fillRect(random()*w,random()*h,random()*18,random()*3);
    },{anisotropy:4});
    labels.set(key,new THREE.MeshBasicMaterial({map,toneMapped:false,color:0xdfede8}));
  }
  return labels.get(key);
}
export function badge(parent,material,width,height,x,y,z,rotationY=0) {
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(width,height),material);
  mark.position.set(x,y,z);
  mark.rotation.y=rotationY;
  parent.add(mark);
  return mark;
}

let burst;
export function flashMaterial() {
  if(!burst) burst = createCanvasTexture(256,256,(c,w,h)=>{
    const rand = seeded(5516);
    c.translate(w*.5,h*.5);
    const haze=c.createRadialGradient(0,0,6,0,0,w*.5);
    haze.addColorStop(0,'rgba(255,235,88,.87)');
    haze.addColorStop(.38,'rgba(255,116,15,.47)');
    haze.addColorStop(1,'rgba(255,66,8,0)');
    c.fillStyle=haze;
    c.fillRect(-w*.5,-h*.5,w,h);
    for(const [color,r] of [['#f65a18',118],['#ffb428',98],['#fffbd1',62]]) {
      c.beginPath();
      for(let i=0;i<30;i++) {
        const a=i/30*2*Math.PI;
        const rad=r*((i%2===1) ? .135+rand()*.1 : (i%3===0? .9:.34)+rand()*.16);
        c.lineTo(Math.cos(a)*rad,Math.sin(a)*rad);
      }
      c.closePath();
      c.fillStyle=color;
      c.fill();
    }
    for(let i=0;i<18;i++) {
      c.rotate(rand()*1.1);
      const r=rand()*65+38;
      c.fillStyle=i%2?'#ff8b23':'#fff79e';
      c.beginPath();
      c.moveTo(r,0); c.lineTo(r-3,1.8); c.lineTo(r+rand()*22,0); c.fill();
    }
  });
  return new THREE.SpriteMaterial({map:burst,toneMapped:false,transparent:true,depthWrite:false});
}
