import * as THREE from '../../vendor/three.module.js';
import { MeshKit, seeded } from './meshKit.js';
import { ink, steel, rim, yellow, assembly } from './arsenalStyle.js';
import { createCanvasTexture } from './textures.js';

const canvasTints = [0xddbd85, 0xaca56f, 0xc3ac77, 0xe7d29a, 0xc3b27e];
let cloth, intactMat, damagedMat;

function barricadeMats() {
  if (!intactMat) {
    const map = canvasMap();
    intactMat = new THREE.MeshLambertMaterial({vertexColors:true, map, color:0xffffff});
    damagedMat = new THREE.MeshLambertMaterial({vertexColors:true, map, color:0x9c6044});
  }
  return { intactMat, damagedMat };
}

// Two continuous strips wrap the sacks. The darkest marks are kept chunky
// enough to survive the mip levels used by the overhead camera.
function canvasMap() {
  if (cloth) return cloth;
  cloth = createCanvasTexture(1024, 512, (c, w, h) => {
    const rand = seeded(411);
    c.fillStyle = '#fff8ec';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4300; i++) {
      c.fillStyle = i % 3 ? '#4935382a' : '#53322014';
      c.fillRect(rand()*w, rand()*h, 2+rand()*9, 1+rand()*2);
    }
    for (let row = 0; row < 2; row++) {
      c.save();
      c.translate(0, row*256);
      c.fillStyle = '#654733';
      c.fillRect(0, 147, w, 9);
      c.fillStyle = '#beaa8a';
      c.fillRect(0, 156, w, 4);
      for (let j = 0; j < w; j += 19) {
        c.fillStyle = '#422e22';
        c.fillRect(j, 141, 9, 21);
        c.fillStyle = '#ffefbe';
        c.fillRect(j+1, 142, 5, 16);
      }
      for (const x of [256, 768]) {
        for (const s of [-1, 1]) {
          for (let i = 0; i < 4; i++) {
            const dx = x+s*(130+rand()*59), y = 55+i*40;
            c.fillStyle = '#5c4337aa';
            c.beginPath();
            c.moveTo(dx, y); c.lineTo(dx-s*(33+rand()*57), y+25*rand()-11);
            c.lineTo(dx+s*16, y+10); c.closePath(); c.fill();
          }
        }
        if (row === 0) continue;
        c.save();
        c.translate(x, 100);
        c.rotate(x === 256 ? -.088 : .095);
        c.fillStyle = '#3e3930'; c.fillRect(-53,-39,106,78);
        c.fillStyle = '#778266'; c.fillRect(-50,-37,100,72);
        c.setLineDash([6, 5]); c.lineWidth = 2; c.strokeStyle = '#e8d4a0';
        c.strokeRect(-46,-32,92,62);
        c.strokeStyle = '#fff3c3'; c.lineWidth = 9; c.setLineDash([]);
        for (const y of [-16, 3]) {
          c.beginPath(); c.moveTo(-26,y+12); c.lineTo(0,y);
          c.lineTo(26,y+12); c.stroke();
        }
        c.restore();
      }
      c.restore();
    }
    c.fillStyle = '#fff';
    c.fillRect(0,0,20,20);
  }, { anisotropy: 2 });
  return cloth;
}

function sandbag(k, rand, x, y, w, depth, patch) {
  const start = k.uv.length;
  const skew = rand()*.038-.019;
  const half = w*.5;
  k.loft(canvasTints[Math.floor(rand()*canvasTints.length)], [
    [-.166, .78*half, .71*depth, 0, 0, .32],
    [-.111, .94*half, .94*depth, 0, 0, .62],
    [-.036, half, depth, 0, 0, .92],
    [ .034, half, .982*depth, 0, 0, 1],
    [ .121, .94*half, .91*depth, skew, 0, 1.18],
    [ .166, .73*half, .7*depth, skew, 0, 1.34]
  ], 12, [rand()*.05-.025, rand()*.098-.049, rand()*.04-.02],
  [x,y,rand()*.046-.023], (v,j,i,a) => {
    // Puffed cloth with tucked corners and an uneven fold near the tied ends.
    const cx = Math.cos(a), sz = Math.sin(a);
    v.x *= 1 + .41*(1-Math.abs(cx));
    v.z *= 1 + .46*(1-Math.abs(sz));
    v.y += skew*cx + .011*Math.sin(a*3+skew*130);
    if (i%6 === 0 && (j === 2 || j === 3)) {
      v.x *= .966;
      return .56;
    }
    return 1;
  });
  for (let i=start; i<k.uv.length; i+=2) {
    k.uv[i] = 1-k.uv[i];
    k.uv[i+1] = (patch ? .01 : .51) + .48*k.uv[i+1];
  }
}

function razorWire(length) {
  const k = new MeshKit();
  const end = length*.5-.091;
  for (const s of [-1, 1]) {
    const x = s*end;
    k.box(ink, x,.16,0, .061,.53,.069);
    k.box(steel, x,.196,0, .067,.393,.072);
    k.box(yellow, x,.346,0, .07,.073,.077);
    k.box(ink, x,.393,0, .079,.028,.08);
  }
  k.rod(steel, [-end,.251,0], [end,.251,0], .015, 5);
  const turns = Math.max(3, Math.round(length/.421));
  const coil = new THREE.Curve();
  coil.getPoint = (t, p = new THREE.Vector3()) => {
    const a = turns*2*Math.PI*t;
    return p.set((2*t-1)*end, .167+.214*Math.cos(a), .231*Math.sin(a));
  };
  const spiral = new THREE.TubeGeometry(coil, turns*12, .017, 5, false);
  k.add(spiral, rim);
  spiral.dispose();
  for (let j=0; j<turns*2; j++) {
    const t = (j*.5+.17)/turns;
    const {x,y,z} = coil.getPoint(t);
    const a = j%2 ? -.065 : .065;
    k.rod(ink, [x-.055,y-a,z], [x+.055,y+a,z], .017, 4, .08);
    k.rod(rim, [x+.045,y-a,z], [x-.045,y+a,z], .018, 4, .08);
  }
  return assembly(k, false);
}

export function buildBarricade(b) {
  const grp = new THREE.Group();
  const k = new MeshKit();
  const rand = seeded(Math.floor(b.x*7381+b.z*3217));
  const width = b.length;
  const across = Math.max(2, Math.round(width/.786));
  const stride = width/across;
  for (let row=0; row<3; row++) {
    const offset = row === 1 ? .5 : 0;
    for (let i=0; i<across+offset; i++) {
      const left = Math.max(i-offset,0), right = Math.min(i+1-offset,across);
      const x = (left+right-across)*stride*.5;
      sandbag(k, rand, x, (row-1)*.299, (right-left)*stride+.024,
        .417-row*.028, row === 1 && i === 1);
    }
  }
  const seam = k.uv.length;
  // Contact shade and short, striped steel braces share the sack mesh.
  k.box(ink,0,-.446,0, width-.04,.022,.79);
  for (const s of [-1,1]) {
    const x = s*(width*.5-.101);
    k.box(ink,x,-.195,s*.394, .107,.527,.103);
    k.box(steel,x,-.171,s*.396, .094,.401,.109);
    k.box(yellow,x,-.061,s*.396, .107,.105,.113);
    k.box(ink,x,.055,s*.394, .125,.034,.122);
  }
  for (let i=seam; i<k.uv.length; i+=2) {
    k.uv[i] = .009; k.uv[i+1] = .98;
  }
  const { intactMat, damagedMat } = barricadeMats();
  let damaged = false;
  const bags = k.mesh(intactMat, false);
  const wire = razorWire(width);
  bags.position.y = .46;
  wire.position.y = .92;
  grp.add(bags, wire);
  grp.position.set(b.x, 0, b.z);
  grp.rotation.y = -b.angle;
  return {
    grp, bags, wire,
    setDamaged(isDamaged) {
      const flag = Boolean(isDamaged);
      if (flag === damaged) return;
      damaged = flag;
      bags.material = flag ? damagedMat : intactMat;
    },
    dispose() {
      bags.geometry.dispose();
      wire.geometry.dispose();
    }
  };
}
