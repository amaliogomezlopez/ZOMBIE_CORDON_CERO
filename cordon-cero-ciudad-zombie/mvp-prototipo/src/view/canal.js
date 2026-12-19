import * as THREE from '../../vendor/three.module.js';
import { MeshKit, seeded } from './meshKit.js';
import { createCanvasTexture } from './textures.js';
import { ink, dark, steel, rim, yellow, assembly, alongX } from './arsenalStyle.js';

// Each bank uses the same strip, mirrored around the deck. Painted reflections
// stay underneath the beacons while the little crests move through them.
function tide(view) {
  const port=view.world.mapId==='puerto';
  const map = createCanvasTexture(1024, 384, (c,w,h) => {
    const rand = seeded(730);
    const gradient = c.createLinearGradient(0,0,0,h);
    for (const [t,color] of [[0,'#0e2031'],[.17,'#193d52'],[.52,'#24556a'],[1,'#102637']])
      gradient.addColorStop(t,color);
    c.fillStyle = gradient;
    c.fillRect(0,0,w,h);
    const ripple = (x,y,r,d,color) => {
      c.fillStyle = color;
      c.beginPath(); c.moveTo(x-r,y); c.lineTo(x-r*.28,y-d*.48);
      c.lineTo(x+r*.75,y-d); c.lineTo(x+r,y);
      c.lineTo(x+r*.14,y+d*.37); c.closePath(); c.fill();
    };
    const colors = ['#19334899','#69cce84d','#0d192e88','#3181a366','#99eade88'];
    for(let i=0;i<1790;i++) {
      const x=rand()*w,y=rand()*h;
      ripple(x,y,rand()*24+3,rand()*3+1,colors[i%5]);
    }
    // Warm light from the bridge and cool reflections from the harbour edge.
    for(const z of [0,.5,1]) for(let i=0;i<66;i++) {
      const t=rand();
      c.globalAlpha=.87-t*.72;
      ripple(5+t*146,z*h+(rand()-.5)*(39+51*t),rand()*19+4,rand()*4+1,i%3?'#ec8939':'#ffdc76');
    }
    for(const x of [6,14,22,30]) for(let i=0;i<66;i++) {
      const t=rand();
      c.globalAlpha=.89-t*.73;
      ripple(x*w/36+(rand()-.5)*(21+t*56),h-t*184,rand()*15+2,rand()*3+2,i%4?'#5ad6cf':'#f6fff8');
    }
  },{anisotropy:2});
  if(port)map.wrapS=map.wrapT=THREE.MirroredRepeatWrapping;
  const material = new THREE.MeshBasicMaterial({map,toneMapped:false});
  const tick = {value:0};
  material.onBeforeCompile = shader => {
    shader.uniforms.tideTime = tick;
    shader.vertexShader = 'uniform float tideTime;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>',`#include <uv_vertex>
        vMapUv.x += .005*sin(uv.y*57.0+tideTime*1.9)+.003*cos(uv.x*32.0-uv.y*25.0+tideTime);
        vMapUv.y += .004*sin(uv.x*48.0+tideTime*1.4);
      `);
  };
  const k = new MeshKit();
  const plane = new THREE.PlaneGeometry(36,13,22,42);
  k.add(plane,0xffffff,29,.145,34,1,1,1,[-Math.PI/2,0,0]);
  const uv=plane.attributes.uv;
  for(let i=0;i<uv.count;i++) uv.setX(i,1-uv.getX(i));
  // El ferri necesita salida al mar por el lado oeste del Port Vell.
  if(port){
    // Mar hasta el horizonte. Las coordenadas repetidas mantienen la escala de la espuma.
    const sea=new THREE.PlaneGeometry(330,330,92,88);
    const attr=sea.attributes.uv;
    for(let i=0;i<attr.count;i++)attr.setXY(i,7*(1-attr.getX(i)),10*attr.getY(i));
    k.add(sea,0xffffff,-176,.145,192.5,1,1,1,[-Math.PI/2,0,0]);
    k.add(sea,0xffffff,154,.086,206.2,1,1,1,[-Math.PI/2,0,0]);
    sea.dispose();
  }else k.add(plane,0xffffff,-29,.145,34,1,1,1,[-Math.PI/2,0,0]);
  plane.dispose();
  const water = k.mesh(material,false);
  water.receiveShadow=false;
  water.onBeforeRender = () => { tick.value=view.world.op?.intro?.time??view.world.time; };
  water.name='Canal · reflejos del puente';
  return water;
}

function quay(k,lit,s) {
  k.box(dark,29*s,.28,40.79,36,.88,.72);
  k.box(rim,29*s,.77,40.79,36,.13,.79);
  k.box(steel,29*s,.245,27.61,36,.41,.19);
  for(let j=0;j<9;j++) {
    const x=(13+j*4)*s;
    k.cylinder(ink,x,.59,40.23,.193,1.14,null,8);
    k.cylinder(yellow,x,1.019,40.23,.199,.132,null,8);
    k.cylinder(steel,x,1.17,40.23,.23,.093,null,8);
    if(j%2) {
      k.box(ink,x,1.73,40.78,.145,1.94,.145);
      k.box(dark,x,2.61,40.61,.71,.253,.54);
      lit.box(0x7affea,x,2.57,40.33,.566,.151,.07);
    }
  }
  // Impact panels on the existing concrete parapets. Keep the amber lamps clear.
  for(let j=0;j<4;j++) {
    const z=28+j*4;
    k.box(ink,10.38*s,.66,z,.087,.519,3.54);
    k.box(rim,10.31*s,.993,z,.14,.11,3.74);
    k.box(steel,10.8*s,.72,z-1.875,.957,1.365,.197);
    for(let i=-3;i<=3;i++)
      k.box(yellow,10.324*s,.66,z+i*.45,.041,.508,.206,[s*.482,0,0]);
    k.cylinder(ink,11.31*s,.578,z,.23,.88,null,8);
    k.cylinder(yellow,11.31*s,.795,z,.239,.213,null,8);
  }
  // A low dock behind the playable area, with painted corrugated freight boxes.
  const x=s*32;
  k.box(dark,x,.369,38.39,12.41,.63,4.31);
  for(let i=-7;i<=7;i++) k.box(i%2?0x81624c:0x9c7658,x+i*.81,.744,38.39,.783,.13,4.29);
  for(const d of [-1,1]) {
    const px=x+d*2.85, col=d*s===1 ? 0xb54b35 : 0x327678;
    k.box(ink,px,1.955,38.443,5.26,2.292,2.588);
    k.box(col,px,1.955,38.443,5.31,2.163,2.594);
    for(let j=-7;j<=7;j++)
      k.box(col,px+j*.329,1.996,38.443,.181,2.079,2.711);
    for(const side of [-1,1]) {
      k.box(steel,px+side*2.546,1.973,38.443,.174,2.333,2.747);
      k.box(0xffdb91,px+side*2.546,2.926,38.443,.196,.152,2.769);
    }
    k.box(ink,px,2.435,37.054,1.18,.456,.067);
    for(let j=-1;j<=1;j++) k.box(yellow,px+j*.298,2.435,37.009,.153,.369,.03,[0,0,-.416]);
  }
}

function launch() {
  const k=new MeshKit();
  // Blunt stern to pointed prow. The hull stripes follow the flare of the bow.
  const hull=(color,y0,y1,r0,r1)=>k.loft(color,[
    [y0,3.44*r0,1.21*r0,0,0,.79],[y1,3.44*r1,1.21*r1]
  ],14,null,[0,0,0],(p,j,i,a)=>{
    if(p.x<0) p.x*=1+.59*(1-Math.abs(Math.cos(a)));
    p.z*=1+.36*(1-Math.abs(Math.sin(a)));
    p.y+=.255*Math.max(0,Math.cos(a))**3;
  });
  hull(ink,-.31,.27,.79,.937);
  hull(0xe34c27,.27,.59,.937,1);
  hull(ink,.59,.726,1,1.013);
  hull(0xd0c8aa,.726,.779,.985,.973);
  k.box(dark,-.389,.859,0,2.57,.289,1.83);
  k.box(0xdec89e,-.369,1.212,0,2.363,.588,1.696);
  k.box(ink,-.381,1.946,0,2.317,.922,1.666);
  for(const s of [-1,1]) {
    for(let j=-1;j<=1;j++) {
      k.box(0x418190,-.39+j*.743,1.944,s*.844,.625,.716,.036);
      k.box(0xa6e3db,-.478+j*.743,2.151,s*.869,.416,.058,.021,[0,0,-.271]);
    }
    k.box(0x51969c,.787,1.938,s*.384,.043,.697,.668);
    k.rod(ink,[1.09,.77,s*.798],[1.09,1.29,s*.798],.043);
    k.rod(ink,[1.09,1.29,s*.798],[3.16,1.39,0],.041);
    for(const x of [-2.27,1.27]) k.cylinder(ink,x,.589,s*1.083,.169,.714,[.21*s,0,0],7);
    k.box(s>0?0xf6422a:0x3dffb1,-.068,2.603,.812*s,.239,.137,.157);
  }
  k.box(ink,-.39,2.395,0,2.774,.147,1.984);
  k.box(0xf96531,-.39,2.487,0,2.694,.113,1.958);
  k.cylinder(steel,-1.03,3.19,0,.076,1.43,null,6);
  k.box(rim,-1.03,3.607,0,.974,.14,.134);
  k.cylinder(yellow,-1.03,3.933,0,.107,.232);
  k.cylinder(dark,-2.496,1.234,0,.238,.987,null,8);
  k.cylinder(0xd44c2d,-2.496,1.554,0,.247,.131,null,8);
  k.cylinder(steel,-2.479,1.731,0,.177,.341,alongX,8);
  return assembly(k,false);
}

function corridorTide(view) {
  const map = createCanvasTexture(1024, 384, (c, w, h) => {
    const rand = seeded(917);
    const gradient = c.createLinearGradient(0, 0, 0, h);
    for (const [t, color] of [[0, '#0e2031'], [.2, '#193d52'], [.55, '#24556a'], [1, '#102637']])
      gradient.addColorStop(t, color);
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
    const colors = ['#19334899', '#69cce84d', '#0d192e88', '#3181a366', '#99eade88'];
    for (let i = 0; i < 1200; i++) {
      const x = rand() * w, y = rand() * h, r = rand() * 20 + 3, d = rand() * 3 + 1;
      c.fillStyle = colors[i % 5];
      c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r * 0.7, y - d); c.lineTo(x + r, y); c.lineTo(x, y + d * 0.5); c.closePath(); c.fill();
    }
    for (const z of [0, .5, 1]) for (let i = 0; i < 42; i++) {
      const t = rand();
      c.globalAlpha = .82 - t * .68;
      c.fillStyle = i % 3 ? '#5ad6cf' : '#ffdc76';
      c.fillRect(6 + t * 140, z * h + (rand() - .5) * 44, rand() * 22 + 4, 2.5);
    }
  }, { anisotropy: 2 });
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const tick = { value: 0 };
  material.onBeforeCompile = shader => {
    shader.uniforms.tideTime = tick;
    shader.vertexShader = 'uniform float tideTime;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>', `#include <uv_vertex>
        vMapUv.x += .005*sin(uv.y*57.0+tideTime*1.9)+.003*cos(uv.x*32.0-uv.y*25.0+tideTime);
        vMapUv.y += .004*sin(uv.x*48.0+tideTime*1.4);
      `);
  };
  const k = new MeshKit();
  // Corridor road spans x = [-14.2, +14.2]; bridge sits centered around z = 32 (27.5..40.5).
  const plane = new THREE.PlaneGeometry(20, 13, 14, 28);
  k.add(plane, 0xffffff, 24.5, 0.145, 34, 1, 1, 1, [-Math.PI / 2, 0, 0]);
  const uv = plane.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  k.add(plane, 0xffffff, -24.5, 0.145, 34, 1, 1, 1, [-Math.PI / 2, 0, 0]);
  plane.dispose();
  const water = k.mesh(material, false);
  water.receiveShadow = false;
  water.onBeforeRender = () => { tick.value = view.world.time; };
  water.name = 'Canal · corredor puente sur';
  return water;
}

function detailCorridorBridge(view) {
  const solid = new MeshKit(), lit = new MeshKit();
  for (const s of [-1, 1]) {
    // Seawall lips & bollards flanking the corridor canal
    solid.box(dark, 24.5 * s, 0.28, 40.8, 20, 0.88, 0.72);
    solid.box(rim, 24.5 * s, 0.77, 40.8, 20, 0.13, 0.79);
    solid.box(steel, 24.5 * s, 0.24, 27.6, 20, 0.42, 0.22);
    for (let j = 0; j < 5; j++) {
      const x = (16.5 + j * 3.8) * s;
      solid.cylinder(ink, x, 0.59, 40.25, 0.19, 1.14, null, 8);
      solid.cylinder(yellow, x, 1.02, 40.25, 0.20, 0.13, null, 8);
      solid.cylinder(steel, x, 1.17, 40.25, 0.23, 0.09, null, 8);
      if (j % 2 === 1) {
        solid.box(ink, x, 1.72, 40.78, 0.15, 1.9, 0.15);
        solid.box(dark, x, 2.6, 40.6, 0.7, 0.25, 0.52);
        lit.box(0x7affea, x, 2.56, 40.32, 0.56, 0.15, 0.07);
      }
    }
    // Corridor bridge concrete parapets, impact stripes & steel truss railing at x = ±14.6, z = 27.5..40.5
    const px = 14.6 * s;
    solid.box(ink, px, 0.7, 34, 0.92, 1.4, 13.4);
    solid.box(steel, px, 0.74, 34, 0.76, 1.24, 13.1);
    solid.box(rim, px, 1.42, 34, 0.98, 0.14, 13.5);
    for (let j = 0; j < 4; j++) {
      const z = 28.4 + j * 3.75;
      for (let i = -2; i <= 2; i++) {
        solid.box(yellow, px - s * 0.41, 0.72, z + i * 0.5, 0.05, 0.52, 0.22, [s * 0.48, 0, 0]);
      }
      solid.box(ink, px, 2.15, z, 0.28, 1.6, 0.28);
      lit.box(0x52f9bb, px - s * 0.18, 2.55, z, 0.08, 0.28, 0.48);
    }
    // Steel side truss framing anchoring the bridge at z = 32
    solid.box(steel, px, 3.05, 34, 0.26, 0.26, 13.6);
    solid.rod(steel, [px, 1.45, 27.6], [px, 3.05, 32.0], 0.12, 6);
    solid.rod(steel, [px, 1.45, 40.4], [px, 3.05, 36.0], 0.12, 6);
    lit.box(0x52e89c, px - s * 0.18, 3.05, 34, 0.08, 0.10, 12.6);
  }
  const dock = assembly(solid, false);
  const signals = lit.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), false);
  const boat = launch();
  boat.name = 'Canal · lancha de rescate';
  boat.position.set(-22.5, 0.156, 34.5);
  boat.rotation.y = 0.08;
  let lastBoatTime = NaN;
  boat.onBeforeRender = () => {
    const t = view.world.time;
    if (t === lastBoatTime) return;
    lastBoatTime = t;
    boat.position.y = 0.156 + 0.047 * Math.sin(1.7 * t);
    boat.rotation.x = 0.037 * Math.sin(t * 1.35);
    boat.rotation.z = 0.019 * Math.cos(t * 1.71);
    boat.updateMatrixWorld();
  };
  view.scene.add(corridorTide(view), dock, signals, boat);
}

export function detailBridge(view) {
  if (view.world.mapId === 'corredor') {
    detailCorridorBridge(view);
    return;
  }
  const solid=new MeshKit(),lit=new MeshKit();
  const port=view.world.mapId==='puerto';
  for(const s of [-1,1])if(!port||s>0)quay(solid,lit,s);
  const dock=assembly(solid,false);
  const signals=lit.mesh(new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false);
  const boat=launch();
  boat.name='Canal · lancha de rescate';
  boat.position.set(port?18:-18,.156,38.127);
  boat.rotation.y=.076;
  let lastBoatTime=NaN;
  boat.onBeforeRender=()=>{
    const t=view.world.time;
    if(t===lastBoatTime) return;
    lastBoatTime=t;
    boat.position.y=.156+.047*Math.sin(1.7*t);
    boat.rotation.x=.037*Math.sin(t*1.35);
    boat.rotation.z=.019*Math.cos(t*1.71);
    boat.updateMatrixWorld();
  };
  view.scene.add(tide(view),dock,signals,boat);
}
