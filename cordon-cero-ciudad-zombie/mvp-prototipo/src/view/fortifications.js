import * as THREE from '../../vendor/three.module.js';
import { MeshKit, seeded } from './meshKit.js';
import { ink, steel, rim, yellow, celProp } from './arsenalStyle.js';
import { createCanvasTexture } from './textures.js';
import { candle, skull } from './omens.js';

const canvasTints = [0xa08a62, 0x7f7350, 0x94805a, 0xb09a70, 0x86774f];
const wood = 0x6b4a30, darkWood = 0x35261f, sand = 0xa88f62, orange = 0xff6a26;

// Las piezas sin tejido leen la muestra blanca de cada atlas.
const clothSwatch = [.009,.98], concreteSwatch = [.25,.12];
function swatch(k, [u,v], draw) {
  const from = k.uv.length;
  draw();
  for (let i=from; i<k.uv.length; i+=2) { k.uv[i]=u; k.uv[i+1]=v; }
}
// Color por encima de uno para que el pase de imagen lo haga resplandecer.
function bright(k, gain, draw) {
  const from = k.rgb.length;
  draw();
  for (let i=from; i<k.rgb.length; i++) k.rgb[i]*=gain;
}
function lamp(k, x, y, z) {
  k.cylinder(ink, x,y,z, .075,.06, null, 10);
  bright(k, 3.4, () => k.oval(0xffa21f, x,y+.075,z, .066,.085,.066, null, 10));
  k.box(ink, x,y+.165,z, .09,.02,.09);
}
function stake(k, a, b, r, color = wood) {
  // Tronco con punta afilada y corteza oscura en la base.
  const tip = a.map((v,i) => a[i]+(b[i]-a[i])*.8);
  k.rod(color, a, tip, r, 8, .92);
  k.rod(0xb8946a, tip, b, r*.92, 8, .06);
}
function rubble(k, rand, width, count, colors, spread = .62) {
  for (let i=0; i<count; i++) {
    const s = .05+rand()*.12, x=(rand()-.5)*width*1.04, z=(rand()-.5)*2*spread;
    k.box(colors[i%colors.length], x,-.46+s*.42,z, s*1.5,s,s*1.2, [rand()*.9,rand()*3,rand()*.9]);
  }
}
// Intercambia la geometría entera al ceder. El hierro y la arena quedan a la vista.
function assembled(b, material, broken, bodyOf, topOf) {
  const grp = new THREE.Group();
  const made = new Map();
  const pair = flag => {
    if (!made.has(flag)) made.set(flag, [bodyOf(flag).geometry(), topOf(flag).geometry()]);
    return made.get(flag);
  };
  const [body, top] = pair(false);
  const bags = new THREE.Mesh(body, material), wire = new THREE.Mesh(top, material);
  bags.receiveShadow = wire.receiveShadow = true;
  bags.position.y = .46;
  wire.position.y = .92;
  grp.add(bags, wire);
  grp.position.set(b.x, 0, b.z);
  grp.rotation.y = -b.angle;
  let damaged = false;
  return {
    grp, bags, wire,
    setDamaged(value) {
      const flag = Boolean(value);
      if (flag === damaged) return;
      damaged = flag;
      [bags.geometry, wire.geometry] = pair(flag);
      bags.material = wire.material = flag ? broken : material;
    },
    dispose() {
      for (const parts of made.values()) for (const geo of parts) geo.dispose();
      made.clear();
    }
  };
}
let cloth, intactMat, damagedMat;
let concreteTex, concreteIntactMat, concreteDamagedMat;

function barricadeMats() {
  if (!intactMat) {
    const map = canvasMap();
    intactMat = celProp(new THREE.MeshLambertMaterial({vertexColors:true, map, color:0xffffff}));
    damagedMat = celProp(new THREE.MeshLambertMaterial({vertexColors:true, map, color:0xd9b8a4}));
  }
  return { intactMat, damagedMat };
}

function concreteMap() {
  if (concreteTex) return concreteTex;
  concreteTex = createCanvasTexture(512, 512, (c, w, h) => {
    const rand = seeded(809);
    // Top half (UV v: 0.5..1.0): weathered reinforced concrete with comic formwork seams & chips.
    c.fillStyle = '#e4e2dc';
    c.fillRect(0, 0, w, 256);
    for (let i = 0; i < 700; i++) {
      c.fillStyle = i % 3 ? '#3b424c18' : '#ffffff30';
      c.fillRect(rand() * w, rand() * 256, 2 + rand() * 10, 1 + rand() * 3);
    }
    // Formwork panel seams & bolt dimples
    c.fillStyle = '#5f6770';
    for (const y of [4, 128, 248]) c.fillRect(0, y, w, 4);
    for (let x = 0; x < w; x += 128) {
      c.fillRect(x, 0, 3, 256);
      for (const dy of [36, 212]) {
        c.fillStyle = '#2b323b';
        c.beginPath(); c.arc(x + 22, dy, 4, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(x + 106, dy, 4, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = '#5f6770';
    }
    // Rain streaks & hairline comic cracks
    c.strokeStyle = '#282d38aa';
    c.lineWidth = 2.5;
    for (let i = 0; i < 7; i++) {
      let cx = 36 + rand() * (w - 72), cy = rand() * 120;
      c.beginPath(); c.moveTo(cx, cy);
      for (let s = 0; s < 4; s++) {
        cx += (rand() - 0.5) * 26; cy += 18 + rand() * 22;
        c.lineTo(cx, cy);
      }
      c.stroke();
    }
    // Manos ensangrentadas, cruces y días contados. Se leen igual por ambas caras.
    const hand = (x, y, a, r) => {
      c.save(); c.translate(x,y); c.rotate(a); c.fillStyle = '#6a0f14d8'; c.strokeStyle = '#6a0f14d8'; c.lineCap = 'round';
      c.beginPath(); c.ellipse(0,0,r*.6,r*.7,0,0,7); c.fill();
      for (let i=0; i<5; i++) { const t=-1.05+i*.42; c.lineWidth=r*.28; c.beginPath(); c.moveTo(Math.sin(t)*r*.5,-Math.cos(t)*r*.5); c.lineTo(Math.sin(t)*r*1.5,-Math.cos(t)*r*(i?1.6:1.1)); c.stroke(); }
      c.lineWidth=r*.16; for (const d of [-.3,.1,.4]) { c.beginPath(); c.moveTo(d*r,r*.4); c.lineTo(d*r,r*(1.4+rand())); c.stroke(); }
      c.restore();
    };
    hand(96,150,-.3,24); hand(170,176,.35,20); hand(420,140,.1,26);
    c.strokeStyle = '#17141cdd'; c.lineWidth = 6;
    for (let i=0; i<5; i++) { c.beginPath(); if (i<4) { c.moveTo(262+i*18,92); c.lineTo(258+i*18,158); } else { c.moveTo(246,146); c.lineTo(334,104); } c.stroke(); }
    // Middle band (UV v: 0.25..0.5): bold yellow/black diagonal hazard chevron stripe.
    c.save();
    c.beginPath(); c.rect(0, 256, w, 128); c.clip();
    c.fillStyle = '#181c24'; c.fillRect(0, 256, w, 128);
    c.fillStyle = '#b8861c';
    for (let x = -128; x < w + 128; x += 64) {
      c.beginPath();
      c.moveTo(x, 384); c.lineTo(x + 32, 384);
      c.lineTo(x + 84, 256); c.lineTo(x + 52, 256);
      c.closePath(); c.fill();
    }
    c.strokeStyle = '#10141c'; c.lineWidth = 10;
    c.strokeRect(0, 260, w, 120);
    c.restore();
    // Bottom quarter (UV v: 0.0..0.25): pure white swatch for vertex-coloured steel/ink/base trim.
    c.fillStyle = '#ffffff';
    c.fillRect(0, 384, w, 128);
  }, { wrap: true, anisotropy: 2 });
  return concreteTex;
}

function concreteMats() {
  if (!concreteIntactMat) {
    const map = concreteMap();
    concreteIntactMat = celProp(new THREE.MeshLambertMaterial({ vertexColors: true, map, color: 0xffffff }));
    concreteDamagedMat = celProp(new THREE.MeshLambertMaterial({ vertexColors: true, map, color: 0xd2bcb6 }));
  }
  return { concreteIntactMat, concreteDamagedMat };
}

// Two continuous strips wrap the sacks. The darkest marks are kept chunky
// enough to survive the mip levels used by the overhead camera.
function canvasMap() {
  if (cloth) return cloth;
  cloth = createCanvasTexture(1024, 512, (c, w, h) => {
    const rand = seeded(411);
    c.fillStyle = '#fff8ec';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1100; i++) {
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
        c.fillStyle = '#4f7fb0'; c.fillRect(-50,-37,100,72);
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

function razorWire(length, damaged) {
  const k = new MeshKit(), rand = seeded(1207);
  const end = length*.5-.091;
  swatch(k, clothSwatch, () => {
    for (const s of [-1, 1]) {
      const x = s*end, lean = damaged ? s*.32 : 0;
      k.rod(ink, [x,-.16,0], [x+lean,.4,0], .046, 7);
      k.rod(orange, [x+lean*.55,.15,0], [x+lean*.9,.35,0], .052, 7);
    }
    // Estacas en aspa: la silueta que se reconoce desde la vista táctica.
    const pairs = Math.max(2, Math.round(length/.95));
    for (let i=0; i<pairs; i++) {
      const x = -length*.5+(i+.5)*length/pairs;
      for (const s of [-1,1]) {
        const base = [x+s*.05,-.86,-s*.3], tip = [x-s*.05,.16+rand()*.08,s*.66];
        if (damaged && (i+(s>0?1:0))%2) {
          const mid = base.map((v,j) => v+(tip[j]-v)*(.42+rand()*.2));
          k.rod(wood, base, mid, .058, 8, .9);
          for (let j=0; j<3; j++) k.rod(0xb8946a, mid, [mid[0]+(rand()-.5)*.12,mid[1]+.1+rand()*.08,mid[2]+(rand()-.5)*.1], .022, 4, .1);
        } else stake(k, base, tip, .058, i%2 ? darkWood : wood);
      }
      k.cylinder(0xe8d2a0, x,-.36,0, .1,.085, [1.57,0,0], 9);
    }
    // Tablón señalizador, partido cuando cede.
    const half = Math.min(.92,length*.31);
    for (const s of damaged ? [-1,1] : [0]) {
      const tilt = damaged ? s*.34 : -.045, cx = s*half*.56, cy = damaged ? -.34 : -.2;
      const n = damaged ? 3 : 6, w = 2*half/6;
      for (let i=0; i<n; i++) {
        const u = (i-(n-1)/2)*w;
        for (const f of [-1,1]) k.box((i+(s>0?1:0))%2 ? 0xc9c0a8 : 0x8c1f1c, cx+u*Math.cos(tilt),cy+u*Math.sin(tilt),f*.42, w,.17,.035, [0,0,tilt]);
      }
    }
    if (!damaged) for (const s of [-1,1]) lamp(k, s*(half-.06),-.08,s*.41);
    // Advertencia y ofrenda: calaveras en las estacas y velas sobre los sacos.
    for (const s of [-1,1]) {
      const x = s*(length*.5-.24);
      if (!damaged || s>0) {
        k.rod(darkWood, [x,-.3,s*.3], [x,.38,s*.36], .035, 6);
        skull(k, x,.46,s*.37, 1.15, s*Math.PI/2);
      }
    }
    if (!damaged) for (let i=0; i<5; i++) candle(k, -.26+i*.12+rand()*.04, .015, -.12+rand()*.24, .06+rand()*.14, .032);
    if (damaged) for (let i=0; i<4; i++) k.oval(0x5a1016, (rand()-.5)*length*.7,-.9,(rand()<.5?-1:1)*(.45+rand()*.3), .2+rand()*.16,.02,.14+rand()*.1, null, 9);
    const turns = Math.max(3, Math.round(length/.45));
    const coil = new THREE.Curve();
    coil.getPoint = (t, p = new THREE.Vector3()) => {
      const a = turns*2*Math.PI*t, x = (2*t-1)*end;
      const slack = damaged ? .22*Math.sin(t*Math.PI) : 0;
      return p.set(x, .167-slack+.2*Math.cos(a)*(1-slack), .22*Math.sin(a)*(1+slack*2));
    };
    const spiral = new THREE.TubeGeometry(coil, turns*12, .015, 5, false);
    k.add(spiral, 0xc9d8e2);
    spiral.dispose();
    for (let j=0; j<turns*2; j++) {
      const {x,y,z} = coil.getPoint((j*.5+.17)/turns), a = j%2 ? -.065 : .065;
      k.rod(0xf4fbff, [x-.055,y-a,z], [x+.055,y+a,z], .017, 4, .08);
      k.rod(0xf4fbff, [x+.045,y-a,z], [x-.045,y+a,z], .018, 4, .08);
    }
  });
  return k;
}

function concreteTop(length, damaged) {
  const k = new MeshKit(), rand = seeded(311);
  swatch(k, concreteSwatch, () => {
    // Erizos de viga soldados al pie y corona de pinchos.
    for (const s of [-1,1]) {
      const x = s*(length*.5-.3), z = s*.5;
      const c = [x,-.6,z];
      for (const d of [[.3,.32,.26],[-.32,.32,.2],[.02,.34,-.36]]) {
        k.rod(0x8c3b26, c.map((v,i)=>v-d[i]), c.map((v,i)=>v+d[i]), .055, 4);
        k.rod(orange, c.map((v,i)=>v+d[i]*.72), c.map((v,i)=>v+d[i]*1.02), .058, 4);
      }
    }
    const count = Math.max(3, Math.round(length/.42));
    if (!damaged) k.box(steel, 0,.03,0, length-.16,.05,.17);
    for (let i=0; i<count; i++) {
      const x = -length*.5+.2+i*(length-.4)/(count-1), side = i%2 ? 1 : -1;
      if (damaged) {
        const y = -.16-rand()*.32;
        k.rod(0x9a4a2e, [x,y-.2,side*.05], [x+.03,y+.22,side*.06], .017, 5);
        k.rod(0x9a4a2e, [x+.03,y+.22,side*.06], [x+(rand()-.5)*.3,y+.34,side*.2], .016, 5);
      } else k.rod(0xdce6ea, [x,.03,side*.03], [x+side*.02,.33,side*.17], .042, 5, .05);
    }
    if (!damaged) for (const s of [-1,1]) lamp(k, s*(length*.5-.1),.06,0);
    if (!damaged) for (let i=0; i<2; i++) skull(k, (i-.5)*length*.42,.4,0, 1.1, (i?1:-1)*Math.PI/2);
  });
  return k;
}

function addJerseyBlock(k, width) {
  // Trapezoidal Jersey barrier cross-section spanning y = [-0.46, +0.46] along X.
  const shape = new THREE.Shape();
  shape.moveTo(-0.38, -0.46);
  shape.lineTo(0.38, -0.46);
  shape.lineTo(0.38, -0.34);
  shape.lineTo(0.21, -0.14);
  shape.lineTo(0.12, 0.46);
  shape.lineTo(-0.12, 0.46);
  shape.lineTo(-0.21, -0.14);
  shape.lineTo(-0.38, -0.34);
  shape.closePath();

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 1,
    curveSegments: 1,
  });
  extrude.translate(0, 0, -width * 0.5);
  extrude.rotateY(Math.PI * 0.5);
  // Map body UVs strictly to the top concrete half (v: 0.52..0.98).
  const pos = extrude.attributes.position;
  const uv = extrude.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i);
    uv.setXY(i, (px / Math.max(1, width)) + 0.5, 0.52 + ((py + 0.46) / 0.92) * 0.46);
  }
  k.add(extrude, 0xaaa69a);
  extrude.dispose();

  // Hazard diagonal yellow/black stripe panels along both sloped faces (UV v: 0.26..0.49).
  const stripLen = Math.max(0.4, width - 0.14);
  for (const s of [-1, 1]) {
    const plane = new THREE.PlaneGeometry(stripLen, 0.24);
    const puv = plane.attributes.uv;
    for (let i = 0; i < puv.count; i++) {
      puv.setXY(i, puv.getX(i) * (stripLen * 0.65), 0.26 + puv.getY(i) * 0.23);
    }
    const ry = s > 0 ? 0 : Math.PI;
    // Beveled outer sloped face sits at z ~ ±0.171 at y = 0.22 with slope atan2(0.09, 0.60) ≈ 0.149 rad.
    k.add(plane, 0xffffff, 0, 0.22, s * 0.19, 1, 1, 1, [-0.149, ry, 0]);
    plane.dispose();
  }

  // Steel base plates, bolt studs, expansion seams & dark contact shadow (white swatch v: 0.05..0.20).
  const trimStart = k.uv.length;
  k.box(ink, 0, -0.451, 0, width + 0.06, 0.018, 0.84);
  for (const s of [-1, 1]) {
    const px = s * (width * 0.5 - 0.22);
    k.box(ink, px, -0.425, 0, 0.34, 0.065, 0.90);
    k.box(steel, px, -0.40, 0, 0.28, 0.036, 0.84);
    for (const sz of [-0.34, 0.34]) {
      k.cylinder(rim, px, -0.372, sz, 0.025, 0.032, null, 6);
    }
    // End steel cap bevel
    k.box(ink, s * (width * 0.5 - 0.02), -0.02, 0, 0.05, 0.88, 0.42);
  }
  // Vertical expansion seam grooves on long faces
  const seams = Math.max(1, Math.floor(width / 1.8));
  for (let i = 1; i <= seams; i++) {
    const sx = -width * 0.5 + (i / (seams + 1)) * width;
    k.box(ink, sx, -0.06, 0, 0.038, 0.78, 0.44);
  }
  for (let i = trimStart; i < k.uv.length; i += 2) {
    k.uv[i] = 0.25;
    k.uv[i + 1] = 0.12;
  }
}

function concreteBody(b, damaged) {
  const k = new MeshKit(), rand = seeded(Math.floor(b.x*911+b.z*577));
  const count = Math.max(1, Math.round(b.length/1.2)), w = b.length/count;
  const unit = new MeshKit();
  addJerseyBlock(unit, w-.035);
  const block = unit.geometry();
  for (let i=0; i<count; i++) {
    const x = (i-(count-1)/2)*w;
    if (!damaged) { k.add(block, 0xffffff, x,0,0); continue; }
    // Un bloque aguanta, otro se vence y otro queda en el zócalo.
    const kind = (i+Math.floor(rand()*2))%3, h = [.9,.72,.42][kind];
    k.add(block, kind===2 ? 0xc9b6ae : 0xb5aaa4, x,-.46*(1-h),(rand()-.5)*.16, .97,h,1, [(rand()-.5)*.26,(rand()-.5)*.2,(rand()-.5)*.12]);
  }
  block.dispose();
  if (damaged) swatch(k, concreteSwatch, () => rubble(k, rand, b.length, Math.round(b.length*9), [0x9a958a,0x7a7678,0x8d877e,0x5c5960], .72));
  return k;
}
function buildConcreteBarricade(b) {
  const { concreteIntactMat, concreteDamagedMat } = concreteMats();
  return assembled(b, concreteIntactMat, concreteDamagedMat, d => concreteBody(b,d), d => concreteTop(b.length,d));
}

function addConcreteBox(k, color, x, y, z, w, h, d, uvScaleX = 1.6, uvScaleY = 0.9, rot = null) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    let u, v;
    if (ny > 0.7) {
      u = px / Math.max(0.8, uvScaleX) + 0.5;
      v = 0.56 + ((pz / Math.max(0.8, d)) + 0.5) * 0.36;
    } else if (nx > 0.7) {
      u = pz / Math.max(0.8, uvScaleX) + 0.5;
      v = 0.54 + ((py / Math.max(0.4, h)) + 0.5) * Math.min(0.42, (h / uvScaleY) * 0.36);
    } else {
      u = px / Math.max(0.8, uvScaleX) + 0.5;
      v = 0.54 + ((py / Math.max(0.4, h)) + 0.5) * Math.min(0.42, (h / uvScaleY) * 0.36);
    }
    uv.setXY(i, u, Math.max(0.52, Math.min(0.98, v)));
  }
  k.add(geo, color, x, y, z, 1, 1, 1, rot);
  geo.dispose();
}

function addHazardStrip(k, x, y, z, w, h, ry) {
  const plane = new THREE.PlaneGeometry(w, h);
  const puv = plane.attributes.uv;
  for (let i = 0; i < puv.count; i++) {
    puv.setXY(i, puv.getX(i) * (w * 0.65), 0.26 + puv.getY(i) * 0.23);
  }
  k.add(plane, 0xffffff, x, y, z, 1, 1, 1, [0, ry, 0]);
  plane.dispose();
}

function bunkerTop(width, damaged) {
  // Anchored in local wire space where y = 0.80 aligns with the 1.72m lintel top at hScale = 1.0.
  // Vertical rods extend down to y = 0.56 so they stay embedded in the lintel even while building (b.built >= 0.7).
  const k = new MeshKit();
  const half = width * 0.5;
  const end = Math.max(0.3, half - 0.18);
  const stubCount = Math.max(4, Math.round(width / 0.72));
  for (let i = 0; i < stubCount; i++) {
    const t = stubCount === 1 ? 0.5 : i / (stubCount - 1);
    const rx = -end + t * (end * 2);
    const rz = (i % 2 ? 1 : -1) * 0.16;
    const h = (damaged ? .34 : 0.20) + ((i * 37) % 10) * (damaged ? .03 : 0.014);
    const bend = (i % 3 === 0 ? 1 : -1) * 0.045;
    k.rod(ink, [rx, 0.56, rz], [rx, 0.80 + h * 0.65, rz], 0.022, 5);
    k.rod(steel, [rx, 0.80 + h * 0.62, rz], [rx + bend, 0.80 + h, rz * 1.1], 0.02, 5);
  }
  const loops = Math.max(2, Math.round(width / 1.7));
  for (let i = 0; i < loops; i++) {
    const lx = loops === 1 ? 0 : -end + 0.36 + (i / (loops - 1)) * Math.max(0.2, width - 1.08);
    k.rod(ink, [lx - 0.11, 0.56, 0], [lx - 0.09, 0.96, 0], 0.024, 5);
    k.rod(ink, [lx + 0.11, 0.56, 0], [lx + 0.09, 0.96, 0], 0.024, 5);
    k.rod(rim, [lx - 0.095, 0.96, 0], [lx + 0.095, 0.96, 0], 0.024, 5);
  }
  if (!damaged) {
    for (const s of [-1,1]) lamp(k, s*(half-.2),.84,.3);
    // Red de camuflaje con jirones sobre el dintel.
    for (let i=0; i<Math.round(width*3.2); i++) {
      const x = -half+.1+(i+.5)*(width-.2)/Math.round(width*3.2), f = i%2 ? 1 : -1;
      k.rod([0x3a4a30,0x27382f,0x525a38][i%3], [x,.82,f*.46], [x+(i%3-1)*.07,.5-(i*37%10)*.018,f*.52], .085, 5, .25);
      k.box([0x3a4a30,0x27382f,0x525a38][i%3], x,.835,f*.24, .24,.035,.4, [0,(i%5-2)*.2,0]);
    }
  }
  for (let i = 0; i < k.uv.length; i += 2) {
    k.uv[i] = 0.25;
    k.uv[i + 1] = 0.12;
  }
  return k;
}

function bunkerBody(b, damaged) {
  // Authored with base at local y = -0.46 and top lintel at local y = +1.26 (total 1.72m),
  // so cityScene.js's bags.scale.y = hScale & bags.position.y = 0.46 * hScale keeps the base planted at y = 0.
  const k = new MeshKit(), rand = seeded(Math.floor(b.x*733+b.z*419));
  const width = b.length || 3.4;
  const half = width * 0.5;
  const concMain = damaged ? 0x9a8f88 : 0xaaa69a;
  const concDark = damaged ? 0x75696a : 0x7f7c7e;

  // Heavy stepped base plinth (world 0.00..0.16 -> local -0.46..-0.30).
  addConcreteBox(k, concDark, 0, -0.37, 0, width + 0.08, 0.18, 1.04, 2.2, 0.45);
  // Thick solid lower parapet (world 0.16..0.92 -> local -0.30..+0.46).
  addConcreteBox(k, concMain, 0, 0.08, 0, width, 0.76, 0.76, 2.0, 0.9);
  // Firing sill ledge crowning the lower parapet (world 0.86..0.92 -> local +0.40..+0.46).
  addConcreteBox(k, concDark, 0, 0.43, 0, width + 0.06, 0.06, 0.88, 2.0, 0.35);

  // Open horizontal embrasure firing window (world 0.92..1.34 -> local +0.46..+0.88).
  const pillarW = Math.min(0.48, Math.max(0.32, width * 0.13));
  for (const s of [-1, 1]) {
    if (damaged && s > 0) { addConcreteBox(k, concDark, s * (half - pillarW * 0.5), 0.55, 0, pillarW, 0.2, 0.74, 0.9, 0.5, [.1,0,.14]); continue; }
    addConcreteBox(k, concMain, s * (half - pillarW * 0.5), 0.67, 0, pillarW, 0.42, 0.80, 0.9, 0.5);
  }
  const midPiers = width >= 3.0 ? Math.max(1, Math.floor((width - 1.2) / 2.2)) : 0;
  for (let i = 1; i <= midPiers; i++) {
    const px = -half + (i / (midPiers + 1)) * width;
    addConcreteBox(k, concDark, px, 0.67, 0, 0.26, 0.42, 0.76, 0.8, 0.5);
  }

  // Reinforced overhanging top lintel beam (world 1.34..1.72 -> local +0.88..+1.26).
  if (damaged) {
    // El dintel se parte y media losa descansa en el parapeto.
    addConcreteBox(k, concMain, -half * .5, 1.02, 0, width * .5, 0.34, 0.90, 2.0, 0.55, [0,0,-.07]);
    addConcreteBox(k, concMain, half * .5, .76, .06, width * .52, 0.34, 0.90, 2.0, 0.55, [.12,.05,-.2]);
  } else {
    addConcreteBox(k, concMain, 0, 1.05, 0, width + 0.14, 0.34, 0.90, 2.0, 0.55);
    addConcreteBox(k, concDark, 0, 1.23, 0, width + 0.20, 0.06, 0.96, 2.0, 0.35);
  }

  // Hazard chevron strips along both lower parapet faces (UV band v: 0.26..0.49).
  const stripLen = Math.max(0.5, width - 0.22);
  for (const s of [-1, 1]) {
    addHazardStrip(k, 0, 0.04, s * 0.386, stripLen, 0.24, s > 0 ? 0 : Math.PI);
  }

  // Comic-ink trim, buttresses, steel window guards, top tie-bar & bolts (white swatch v: 0.05..0.20).
  const trimStart = k.uv.length;
  k.box(ink, 0, -0.451, 0, width + 0.18, 0.018, 1.18);
  // Lower buttress ribs giving strong pillbox silhouette.
  const ribCount = Math.max(2, Math.round(width / 1.45));
  for (let i = 0; i < ribCount; i++) {
    const rx = ribCount === 1 ? 0 : -half + 0.24 + (i / (ribCount - 1)) * Math.max(0.2, width - 0.48);
    for (const s of [-1, 1]) {
      k.box(ink, rx, -0.04, s * 0.42, 0.22, 0.72, 0.16);
      k.box(steel, rx, -0.34, s * 0.49, 0.26, 0.10, 0.12);
    }
  }
  // End anchor plates, hex bolts & vertical steel pillar edge frames around firing slit.
  for (const s of [-1, 1]) {
    const px = s * (half - 0.22);
    k.box(ink, px, -0.31, 0, 0.36, 0.06, 1.09);
    k.box(steel, px, -0.28, 0, 0.30, 0.036, 1.02);
    for (const sz of [-0.42, 0.42]) {
      k.cylinder(rim, px, -0.255, sz, 0.028, 0.034, null, 6);
    }
    if (damaged) continue;
    const edgeX = s * (half - pillarW);
    k.box(ink, edgeX, 0.67, 0, 0.048, 0.44, 0.83);
    // Steel corner caps at roof ends (kept on bags so they never float while building).
    k.box(yellow, s * (half - 0.16), 1.275, 0, 0.16, 0.045, 0.84);
    k.box(ink, s * (half + 0.05), 1.05, 0, 0.06, 0.38, 0.93);
  }
  // Steel blast trim framing top and bottom lips of the open horizontal embrasure slit.
  for (const s of [-1, 1]) {
    k.box(ink, 0, 0.458, s * 0.42, width + 0.04, 0.044, 0.08);
    k.box(steel, 0, 0.466, s * 0.45, width - 0.08, 0.026, 0.032);
    if (damaged) continue;
    k.box(ink, 0, 0.885, s * 0.43, width + 0.12, 0.05, 0.08);
    k.box(rim, 0, 1.205, s * 0.47, width + 0.16, 0.022, 0.03);
  }
  // Roof tie-bar seated flush atop lintel.
  if (damaged) rubble(k, rand, width, Math.round(width*10), [0x9a958a,0x7a7678,0x8d877e,0x5c5960], .85);
  else {
    k.box(ink, 0, 1.268, 0, width - 0.24, 0.038, 0.20);
    k.box(steel, 0, 1.288, 0, width - 0.32, 0.026, 0.13);
  }
  // Steel vertical guards on intermediate divider piers.
  for (let i = 1; i <= midPiers; i++) {
    const px = -half + (i / (midPiers + 1)) * width;
    for (const ps of [-1, 1]) {
      k.box(ink, px + ps * 0.13, 0.67, 0, 0.04, 0.44, 0.79);
    }
  }
  for (let i = trimStart; i < k.uv.length; i += 2) {
    k.uv[i] = 0.25;
    k.uv[i + 1] = 0.12;
  }

  return k;
}
function buildBunkerWall(b) {
  const { concreteIntactMat, concreteDamagedMat } = concreteMats();
  return assembled(b, concreteIntactMat, concreteDamagedMat, d => bunkerBody(b,d), d => bunkerTop(b.length||3.4,d));
}

function sandbagBody(b, damaged) {
  const k = new MeshKit();
  const rand = seeded(Math.floor(b.x*7381+b.z*3217));
  const width = b.length;
  const across = Math.max(2, Math.round(width/.786));
  const stride = width/across;
  const breach = across*(.35+rand()*.3);
  for (let row=0; row<3; row++) {
    const offset = row === 1 ? .5 : 0;
    for (let i=0; i<across+offset; i++) {
      const left = Math.max(i-offset,0), right = Math.min(i+1-offset,across);
      // La brecha se abre de arriba abajo, en forma de uve.
      const gap = Math.abs((left+right)/2-breach);
      if (damaged && row && gap < row*.55) continue;
      const x = (left+right-across)*stride*.5;
      const slump = damaged && gap < 1.5 ? -.05*row : 0;
      sandbag(k, rand, x, (row-1)*.299+slump, (right-left)*stride+.024,
        .417-row*.028, row === 1 && i === 1);
    }
  }
  swatch(k, clothSwatch, () => {
    k.box(ink,0,-.446,0, width-.04,.022,.79);
    if (!damaged) return;
    // Arena derramada, sacos vacíos y astillas a ambos lados de la brecha.
    const bx = (breach-across/2)*stride;
    for (const s of [-1,1]) {
      k.oval(sand, bx+s*.1,-.45,s*.42, .52,.2,.34, null, 12);
      k.oval(0xd6a95c, bx-s*.34,-.45,s*.56, .3,.1,.2, null, 10);
      k.oval(0xb99058, bx+s*.42,-.41,s*.62, .27,.06,.17, [0,s*.6,.06], 10);
    }
    k.oval(sand, bx,-.2,0, .34,.16,.3, null, 12);
    rubble(k, rand, width, Math.round(width*3), [darkWood,wood,0x6b5138], .7);
  });
  return k;
}

export function buildBarricade(b) {
  if (b.kind === 'bunker') return buildBunkerWall(b);
  if (b.kind === 'concrete') return buildConcreteBarricade(b);
  const { intactMat, damagedMat } = barricadeMats();
  return assembled(b, intactMat, damagedMat, d => sandbagBody(b,d), d => razorWire(b.length,d));
}
