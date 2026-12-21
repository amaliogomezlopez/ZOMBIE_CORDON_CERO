import * as THREE from '../../vendor/three.module.js';
import { MAX_ZOMBIES } from '../config.js';
import { infectedGeometry, strains } from './infectedModels.js';
import { createCanvasTexture } from './textures.js';
import { seeded } from './meshKit.js';

const frames = 32, stride = frames+1, bones = 11;
const types = Object.keys(strains);
const TAU=Math.PI*2;
const MAX_NEAR=24;

// Bake each joint's local-to-model transform once. One row per pose, three RGBA
// texels per bone. The extra row makes interpolation across the loop seamless.
function poseAtlas() {
  // A second bank of poses for climbing uses the same lookup and draw calls.
  const values = new Float32Array(2*types.length*stride*bones*12);
  const transforms=Array.from({length:bones},()=>new THREE.Matrix4());
  const euler=new THREE.Euler();
  for (const [index,type] of types.concat(types).entries()) {
    const climb = index>=types.length;
    const {width,lean,reach,gait}=strains[type];
    const crawl=type==='crawler', sprint=type==='runner', howl=type==='screamer';
    const charge=type==='charger', hurl=type==='hurler', amalgam=type==='amalgam', rat=type==='rat';
    for(let i=0;i<=frames;i++) {
      const phase=i/frames*TAU, sw=Math.sin(phase), c=Math.cos(phase);
      function joint(id,parent,x,y,z,rx,ry,rz) {
        const mat=transforms[id];
        mat.makeRotationFromEuler(euler.set(rx,ry,rz,'YXZ')).setPosition(x,y,z);
        if(parent!==null) mat.premultiply(transforms[parent]);
        const pos=((index*stride+i)*bones+id)*12;
        for(let r=0;r<3;r++) for(let col=0;col<4;col++) values[pos+r*4+col]=mat.elements[col*4+r];
      }
      if(type==='hound'){
        const bound=Math.max(0,sw);
        joint(0,null,-.12,.54+.14*bound,.032*c,0,.08*c,.15*c);
        joint(1,0,.23,0,0,.04*sw,-.09*sw,.16*c);
        joint(2,1,.43,.13,0,0,.1*c,-.13-.19*bound);
        for(const s of [-1,1]){
          const a=s===1?3:5;
          joint(a,0,-.23,-.04,.135*s,0,0,-.25+.88*Math.sin(phase+.19*s));
          joint(a+1,a,0,-.225,0,0,0,-.56-.55*sw);
          joint(a+4,1,.205,-.05,.136*s,0,0,.24-.91*Math.sin(phase+.76+.21*s));
          joint(a+5,a+4,0,-.23,0,0,0,.2+.43*bound);
        }
        continue;
      }
      if (rat) {
        // Fast quadrupedal bounding gallop with tail whip, arched spine, and lunging head.
        const bound = Math.max(0, Math.sin(phase));
        const lift = 0.145 + 0.115 * bound * bound;
        const spinePitch = 0.18 * c;
        joint(0, null, 0, lift, 0.022 * c, 0.05 * sw, 0.14 * sw, spinePitch * 0.4);
        joint(1, 0, 0, 0, 0, -0.04 * sw, -0.10 * sw, spinePitch * 0.65);
        joint(2, 1, 0.22, 0.045, 0, 0.08 * sw, 0.08 * c, -0.12 - 0.18 * bound);
        for (const s of [-1, 1]) {
          const side = s === 1 ? 0 : 1;
          const hindKick = -0.65 + 0.95 * Math.sin(phase - 0.35 + s * 0.18);
          joint(3 + side * 2, 0, -0.14, -0.01, s * 0.092, -s * 0.08, 0, hindKick);
          joint(4 + side * 2, 3 + side * 2, 0, -0.09, 0, 0, 0, 0.35 - 0.55 * bound);
          const foreReach = 0.55 - 0.92 * Math.sin(phase + 1.1 + s * 0.18);
          joint(7 + side * 2, 1, 0.16, -0.005, s * 0.082, -s * 0.06, 0, foreReach);
          joint(8 + side * 2, 7 + side * 2, 0, -0.075, 0, 0, 0, 0.28 + 0.42 * bound);
        }
        continue;
      }
      if (climb) {
        // Alternate a high reaching hand with the opposite knee. The torso
        // rolls towards the supporting arm while the free foot pushes off.
        joint(0,null,-.12,.73+.065*c*c,.043*sw,.055*sw,-.09*sw,.05);
        joint(1,0,0,0,0,.11*sw,.19*sw,-.37+.08*c);
        joint(2,1,.081,.728,0,.085*sw,-.06*c,.53-.08*c);
        for (const side of [0,1]) {
          const s=1-side*2, step=s*sw;
          const hip=3+side*2, arm=7+side*2;
          joint(hip,0,0,.014,.11*width*s,-s*.16,.07*s,.94-.79*step);
          joint(hip+1,hip,0,-.415,0,0,0,-1.16+.58*step);
          joint(arm,1,0,.499,.213*width*s,-s*.22,-s*.14,2.12+.69*step);
          joint(arm+1,arm,0,-.311,0,.06*s,.1*s,.68-.47*step);
        }
        continue;
      }
      const lift=crawl?.201+.036*c*c:amalgam?.815+.055*c*c:.853+(.046+(sprint||charge?.045:0))*c*c;
      joint(0,null,crawl?-.25:0,lift,.038*c,(amalgam?.052:.026)*c,(amalgam?.09:.065)*sw,0);
      joint(1,0,0,0,0,(amalgam?.11:charge?.045:.061)*c,(charge?-.12:amalgam?-.24:-.19)*sw,-lean+.044*Math.sin(2*phase));
      joint(2,1,.081,.728,0,(howl||charge?.05:.24)+(amalgam?.09:.085)*sw,.095*c,lean-(howl?-.18:charge?.24:.103)+.072*Math.cos(phase*2));
      for(const s of [-1,1]) {
        const side=s===1?0:1, step=sw*s, swing=Math.max(0,c*s);
        const hip=crawl?-1.42+.1*step:.125+step*gait+swing*(amalgam?.12:.18);
        joint(3+side*2,0,0,.003,.097*s*width,-s*(crawl?.26:.058),.045*s,hip);
        joint(4+side*2,3+side*2,0,-.415,0,0,0,crawl?-.17+.16*swing:-.2-swing*(sprint||charge?1.09:amalgam?.48:.67));
        let forward=crawl?.94+step*.42:reach-step*(sprint?.96:amalgam?.22:.31)+.145*s;
        let armRx=-s*(crawl?.53:howl?.49:.195);
        let elbowZ=crawl?.59-.13*step:(sprint?1.06:.45)+.18*step;
        if(type==='walker'||type==='plague'||type==='armored') {
          forward=s===1?reach+.86-step*.16:reach-.5-step*.38;
          armRx=s===1?-.1:.24;
          elbowZ=s===1?.2+.1*step:.36;
        }
        if(charge) {
          forward=reach+.36-step*.22;
          armRx=-s*.42;
          elbowZ=.96+.12*step;
        } else if(hurl) {
          if(s===1) {
            // Cock oversized right throwing arm up & back.
            forward=-.38+step*.26;
            armRx=-.62;
            elbowZ=1.18+.18*sw;
          } else {
            forward=reach+.54-step*.28;
            armRx=.28;
            elbowZ=.42;
          }
        } else if(amalgam) {
          forward=s===1?reach+.08-step*.25:reach+.26+step*.22;
          armRx=-s*.36;
          elbowZ=s===1?.62+.12*step:.38-.1*step;
        }
        joint(7+side*2,1,0,.499,.213*width*s,armRx,-.083*s,forward+lean);
        joint(8+side*2,7+side*2,0,-.311,0,.071*s,.104*s,elbowZ);
      }
    }
  }
  const tex=new THREE.DataTexture(values,bones*3,2*types.length*stride,THREE.RGBAFormat,THREE.FloatType);
  tex.needsUpdate=true;
  return tex;
}

// Prendas de los caminantes. Evitan el rojo del corredor, el amarillo del
// hazmat y los colores de las unidades propias.
const glsl=list=>list.map(hex=>{
  const {r,g,b}=new THREE.Color(hex);
  return `vec3(${r.toFixed(4)},${g.toFixed(4)},${b.toFixed(4)})`;
}).join(',');
const tops=[0x3c4656,0x8d8876,0x4a2f36,0x55402c,0x2c4240,0x25222b], trousers=[0x23242f,0x2f2522,0x2a2a2d,0x37301f];

function infectedMaterial() {
  const rand=seeded(2545);
  // Pinceladas anchas y pocas manchas. El grano fino se perdía en ruido a distancia.
  const cloth=createCanvasTexture(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,w,h);
    for(let i=0;i<46;i++) {
      const x=rand()*w,y=rand()*h,a=14+rand()*38;
      ctx.fillStyle=i%2?'#3b2a5512':'#fff2c41c';
      ctx.beginPath(); ctx.ellipse(x,y,a,a*.34,rand()*3,0,TAU); ctx.fill();
    }
    ctx.lineCap='round';
    for(let i=0;i<34;i++) {
      const x=rand()*w,y=rand()*h;
      ctx.strokeStyle='#2d1d3d38'; ctx.lineWidth=2+rand()*2;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+(rand()-.5)*30,y+12+rand()*24); ctx.stroke();
    }
    for(let j=0;j<9;j++) {
      const x=rand()*w,y=rand()*h;
      ctx.fillStyle='#4a0f1690';
      for(let i=0;i<7;i++) { ctx.beginPath(); ctx.arc(x+(rand()-.5)*22,y+(rand()-.5)*18,1.5+rand()*5,0,TAU); ctx.fill(); }
    }
  },{wrap:true,anisotropy:1});
  const material = new THREE.MeshLambertMaterial({vertexColors:true,map:cloth});
  const atlas=poseAtlas();
  material.onBeforeCompile=shader=>{
    shader.uniforms.poseAtlas={value:atlas};
    shader.vertexShader=`
      attribute vec3 part;
      attribute vec4 anim;
      uniform highp sampler2D poseAtlas;
      varying vec3 vLit;
      varying float vGlow;
      const vec3 TOPS[${tops.length}]=vec3[${tops.length}](${glsl(tops)});
      const vec3 LEGS[${trousers.length}]=vec3[${trousers.length}](${glsl(trousers)});
      vec4 posed(int x) {
        ivec2 coord=ivec2(int(part.x)*3+x,int(anim.x));
        return mix(texelFetch(poseAtlas,coord,0),texelFetch(poseAtlas,coord+ivec2(0,1),0),fract(anim.x));
      }
    `+shader.vertexShader.replace('#include <beginnormal_vertex>',`
      mat4 rig=transpose(mat4(posed(0),posed(1),posed(2),vec4(0.,0.,0.,1.)));
      vec3 objectNormal=mat3(rig)*normal;
      vLit=color*part.y+vec3(.3,.035,.0)*anim.y;
      vGlow=part.y;
      float who=anim.z;
      if(part.z>1.5 && part.z<2.5) vColor.rgb*=TOPS[int(fract(who*7.31)*${tops.length}.)];
      else if(part.z>2.5 && part.z<3.5) vColor.rgb*=LEGS[int(fract(who*13.7)*${trousers.length}.)];
      else if(part.z>.5 && part.z<1.5) vColor.rgb*=mix(vec3(.84,.92,1.05),vec3(1.1,1.02,.9),who);
      else if(part.z<.5) vColor.rgb*=mix(vec3(.86,1.03,1.06),vec3(1.1,1.,.88),fract(who*3.7));
      vMapUv+=vec2(who,who*.482);
    `).replace('#include <begin_vertex>',`
      vec3 local=position;
      // Constitución distinta por individuo: cabeza, anchura y pecho.
      if(part.x==2.) local*=.92+.17*fract(who*5.3);
      else if(part.x<=1.) local.xz*=.93+.17*fract(who*9.1);
      vec3 transformed=(rig*vec4(local,1.)).xyz;
      float upper=smoothstep(.72,1.58,transformed.y);
      transformed.x+=upper*(anim.w*.23-anim.y*.15);
      if(part.x>=7.) transformed.x+=anim.w*.2;
      transformed.y=max(.018,transformed.y);
      // Las piezas de otros individuos se pliegan en un punto y no se rasterizan.
      if(part.z>3.5 && int(who*4.)!=int(part.z)-4) transformed=vec3(0.);
    `);
    shader.fragmentShader='varying vec3 vLit;\nvarying float vGlow;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      float sunlight=dot(normal,normalize(vec3(-.44,.78,.28)));
      // Tres tonos planos: sombra violeta, base y luz cálida.
      vec3 tone=mix(vec3(.17,.19,.29),vec3(.66,.64,.64),smoothstep(-.02,.06,sunlight));
      tone=mix(tone,vec3(1.2,1.12,.95),smoothstep(.5,.57,sunlight));
      outgoingLight=min(outgoingLight,vec3(1.15))*.34+diffuseColor.rgb*tone*.86;
      // Filo de luna a contraluz. Las unidades propias lo llevan cálido.
      float back=smoothstep(.6,.68,rim)*smoothstep(-.1,.5,normal.y+normal.x*.7);
      outgoingLight+=back*(diffuseColor.rgb*.55+vec3(.13,.17,.22));
      outgoingLight+=vLit;
      #include <opaque_fragment>
      gl_FragColor.a=vGlow>.4 ? .05 : .25;
    `);
  };
  material.addEventListener('dispose',()=>{atlas.dispose();cloth.dispose();});
  return material;
}

function instances(geometry,material) {
  const mesh = new THREE.InstancedMesh(geometry,material,MAX_ZOMBIES);
  mesh.count=0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled=false;
  return mesh;
}

export class Horde {
  constructor(scene) {
    this.matrix=new THREE.Matrix4();
    this.tmpMat=new THREE.Matrix4();
    this.frustum=new THREE.Frustum();
    this.bodyScale=new THREE.Vector3();
    this.shadowScale=new THREE.Vector3();
    this.bounds=new THREE.Sphere(new THREE.Vector3(),1.7);
    this.byType={};
    this.material=infectedMaterial();
    this.batches=[];
    for (const [index,type] of types.entries()) {
      this.byType[type]=[false,true].map(close=>{
        const geo=infectedGeometry(type,close);
        const anim=new THREE.InstancedBufferAttribute(new Float32Array(MAX_ZOMBIES*4),4).setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute('anim',anim);
        const mesh=instances(geo,this.material);
        scene.add(mesh);
        this.batches.push(mesh);
        return {mesh,anim,base:index*stride};
      });
    }
    const contact=createCanvasTexture(64,64,ctx=>{
      const g=ctx.createRadialGradient(32,32,1,32,32,32);
      g.addColorStop(0,'#030612ef');g.addColorStop(.52,'#030612a8');g.addColorStop(1,'#03061200');
      ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
    });
    this.shadow=instances(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:contact,transparent:true,opacity:.83,depthWrite:false}));
    scene.add(this.shadow);
    this.batches.push(this.shadow);
    this.visZ=new Array(MAX_ZOMBIES);
    this.visX=new Float32Array(MAX_ZOMBIES);
    this.visY=new Float32Array(MAX_ZOMBIES);
    this.visZCoord=new Float32Array(MAX_ZOMBIES);
    this.visAngle=new Float32Array(MAX_ZOMBIES);
    this.visPhase=new Float32Array(MAX_ZOMBIES);
    this.nearFlag=new Uint8Array(MAX_ZOMBIES);
    this.topDist=new Float32Array(MAX_NEAR);
    this.topSlot=new Int32Array(MAX_NEAR);
  }

  update(list,camera,motion) {
    const m=this.matrix;
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for (const mesh of this.batches) mesh.count=0;
    const threshold=15*camera.projectionMatrix.elements[5]/2.45;
    const threshSq=threshold*threshold;
    let visCount=0, topCount=0, maxIdx=0, maxDist=-1;
    for(const z of list) {
      if(!z.alive||z.hidden) continue;
      if(visCount>=MAX_ZOMBIES) break;
      const pose=motion ? motion.sample(z) : z;
      const y=pose.y!==undefined ? pose.y : (z.y||0);
      const isRat=z.type==='rat';
      const pos=this.bounds.center.set(pose.x,y+(isRat?.34:.94),pose.z);
      if(!this.frustum.intersectsSphere(this.bounds)) continue;
      const s=visCount++;
      this.visZ[s]=z;
      this.visX[s]=pose.x;
      this.visY[s]=y;
      this.visZCoord[s]=pose.z;
      this.visAngle[s]=pose.angle;
      this.visPhase[s]=pose.walkPhase;
      this.nearFlag[s]=0;
      const distSq=camera.position.distanceToSquared(pos);
      if(distSq<threshSq) {
        if(topCount<MAX_NEAR) {
          this.topDist[topCount]=distSq;
          this.topSlot[topCount]=s;
          if(distSq>maxDist) { maxDist=distSq; maxIdx=topCount; }
          topCount++;
        } else if(distSq<maxDist) {
          this.topDist[maxIdx]=distSq;
          this.topSlot[maxIdx]=s;
          maxDist=this.topDist[0];
          maxIdx=0;
          for(let k=1;k<MAX_NEAR;k++) {
            if(this.topDist[k]>maxDist) { maxDist=this.topDist[k]; maxIdx=k; }
          }
        }
      }
    }
    for(let k=0;k<topCount;k++) this.nearFlag[this.topSlot[k]]=1;
    for(let s=0;s<visCount;s++) {
      const z=this.visZ[s];
      this.visZ[s]=null;
      const x=this.visX[s], y=this.visY[s], zz=this.visZCoord[s], angle=this.visAngle[s];
      const {mesh,anim,base} = (this.byType[z.type] || this.byType.walker)[this.nearFlag[s]];
      const id=z.numId!==undefined ? z.numId : (parseInt(z.id.slice(2),10)||0);
      const v=(id*.61803398875)%1;
      const sc=z.scale*(.94+.115*v);
      const index=mesh.count++;
      const walkPhase=this.visPhase[s];
      const phase=((walkPhase/TAU)%1+1)%1;
      const isPouncing=Boolean(z.pouncing);
      const isPinned=Boolean(z.pinningSoldierId);
      const isSlowed=(z.slowTimer||0)>0;
      const bitePhase=isPinned ? (z.biteAnimPhase!==undefined ? z.biteAnimPhase : walkPhase*2.2) : 0;
      const posePhase=isPinned ? ((bitePhase*1.45/TAU)%1+1)%1 : phase;
      const chargeState=z.chargeState;
      const chargeGlow=chargeState==='windup'?.45:chargeState==='charging'?.62:0;
      const flash=Math.min(1,Math.max(z.hitFlash*8,chargeGlow,z.raider ? .55 : 0));
      const baseLunge=Math.max(Math.min(1,z.attackTimer*1.35),chargeState==='charging'?.85:0);
      const lunge=isPinned ? Math.max(baseLunge,.82+.18*Math.sin(bitePhase*1.5)) : isPouncing ? Math.max(baseLunge,.75) : baseLunge;
      const isRat=z.type==='rat';
      const crossing=z.crossingVehicle;
      const climbing=!!crossing && crossing.travelled<crossing.ascent;
      const onRoof=crossing && !climbing && crossing.travelled<=crossing.ascent+crossing.leave-crossing.enter;
      const climbPose=!isRat && z.type!=='hound' && (climbing || z.climbing);
      const row=climbPose ? base+types.length*stride : base;
      anim.setXYZW(index,row+posePhase*frames,flash,v,climbPose?0:lunge);
      let drawY=y, pitchZ=0, rollX=0, sx=sc, sy=sc, sz=sc;
      if(isPinned) {
        drawY-=0.34*sc;
        pitchZ=-0.95-Math.sin(bitePhase)*0.28;
        rollX=Math.sin(bitePhase*1.7)*0.16;
      } else if(isPouncing) {
        pitchZ=-0.92;
        sx=sc*1.18;
        sy=sc*0.90;
      } else if(crossing && !onRoof) {
        const fall=crossing.travelled-crossing.ascent-crossing.leave+crossing.enter;
        if(!climbing) pitchZ=-.38*Math.sin(Math.PI*fall/(crossing.end-crossing.leave));
        else if(isRat) pitchZ=.78;
      } else if(isSlowed) {
        drawY-=0.08*sc;
        rollX=Math.sin(walkPhase)*0.10;
      }
      m.makeRotationY(-angle);
      if(isPouncing) {
        m.scale(this.bodyScale.set(sx,sy,sz));
        m.multiply(this.tmpMat.makeRotationZ(pitchZ));
      } else {
        if(pitchZ!==0) m.multiply(this.tmpMat.makeRotationZ(pitchZ));
        if(rollX!==0) m.multiply(this.tmpMat.makeRotationX(rollX));
        m.scale(this.bodyScale.set(sx,sy,sz));
      }
      m.elements[15]=1;
      m.setPosition(x,drawY,zz);
      mesh.setMatrixAt(index,m);
      const shadowY=onRoof ? y+.024 : (isRat||z.vaulting||z.leaping||isPouncing||z.state==='vault') ? .024 : (y<1.8?y+.024:.024);
      const shadowFade=y<1.8?Math.max(.55,1-y*.14):Math.max(.32,1-y*.14);
      const shadowW=(isRat?1.18:z.lowProfile?2.6:isPouncing?1.88:1.55)*sc*shadowFade;
      m.makeRotationY(-angle);
      m.scale(this.shadowScale.set(shadowW,1,(isRat?.62:1)*sc*shadowFade));
      m.setPosition(x+.08,shadowY,zz-.07);
      this.shadow.setMatrixAt(this.shadow.count++,m);
    }
    for(const mesh of this.batches) {
      mesh.visible=mesh.count>0;
      if(!mesh.visible) continue;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
      mesh.instanceMatrix.needsUpdate=true;
      const attr=mesh.geometry.attributes.anim;
      if(attr) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0,mesh.count*4);
        attr.needsUpdate=true;
      }
    }
  }

  dispose() {
    this.visZ.fill(null);
    this.material.dispose();
    this.shadow.material.map.dispose();
    this.shadow.material.dispose();
    for(const mesh of this.batches) {
      mesh.removeFromParent(); mesh.dispose(); mesh.geometry.dispose();
    }
  }
}
