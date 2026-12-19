import * as THREE from '../../vendor/three.module.js';
import { MeshKit, seeded } from './meshKit.js';
import { ink, steel, rim, yellow, assembly } from './arsenalStyle.js';
import { createCanvasTexture } from './textures.js';

const canvasTints = [0xddbd85, 0xaca56f, 0xc3ac77, 0xe7d29a, 0xc3b27e];
let cloth, intactMat, damagedMat;
let concreteTex, concreteIntactMat, concreteDamagedMat;

function barricadeMats() {
  if (!intactMat) {
    const map = canvasMap();
    intactMat = new THREE.MeshLambertMaterial({vertexColors:true, map, color:0xffffff});
    damagedMat = new THREE.MeshLambertMaterial({vertexColors:true, map, color:0x9c6044});
  }
  return { intactMat, damagedMat };
}

function concreteMap() {
  if (concreteTex) return concreteTex;
  concreteTex = createCanvasTexture(512, 512, (c, w, h) => {
    const rand = seeded(809);
    // Top half (UV v: 0.5..1.0): weathered reinforced concrete with comic formwork seams & chips.
    c.fillStyle = '#c8cdd1';
    c.fillRect(0, 0, w, 256);
    for (let i = 0; i < 2400; i++) {
      c.fillStyle = i % 3 ? '#3b424c1d' : '#f4f7fa28';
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
    // Middle band (UV v: 0.25..0.5): bold yellow/black diagonal hazard chevron stripe.
    c.save();
    c.beginPath(); c.rect(0, 256, w, 128); c.clip();
    c.fillStyle = '#181c24'; c.fillRect(0, 256, w, 128);
    c.fillStyle = '#ffbe32';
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
    concreteIntactMat = new THREE.MeshLambertMaterial({ vertexColors: true, map, color: 0xffffff });
    concreteDamagedMat = new THREE.MeshLambertMaterial({ vertexColors: true, map, color: 0x8d6e66 });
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

function concreteRebarTop(length) {
  const k = new MeshKit();
  const end = length * 0.5 - 0.14;
  // Steel top tie-bar anchored across concrete ridge with exposed lifting loops & comic rebar studs.
  k.box(ink, 0, 0.02, 0, length - 0.18, 0.045, 0.18);
  k.box(steel, 0, 0.048, 0, length - 0.24, 0.036, 0.12);
  const loops = Math.max(2, Math.round(length / 1.45));
  for (let i = 0; i < loops; i++) {
    const lx = loops === 1 ? 0 : -end + 0.35 + (i / (loops - 1)) * (length - 0.98);
    k.rod(ink, [lx - 0.11, 0.02, 0], [lx - 0.08, 0.17, 0], 0.022, 5);
    k.rod(ink, [lx + 0.11, 0.02, 0], [lx + 0.08, 0.17, 0], 0.022, 5);
    k.rod(rim, [lx - 0.085, 0.17, 0], [lx + 0.085, 0.17, 0], 0.022, 5);
  }
  for (const s of [-1, 1]) {
    k.box(yellow, s * (end - 0.04), 0.068, 0, 0.12, 0.06, 0.16);
    k.rod(ink, [s * end, 0.02, 0], [s * end, 0.23, 0], 0.024, 5);
  }
  return assembly(k, false);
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
  k.add(extrude, 0xd8dce0);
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

function buildConcreteBarricade(b) {
  const grp = new THREE.Group();
  const k = new MeshKit();
  const width = b.length;
  addJerseyBlock(k, width);
  const { concreteIntactMat: cIntact, concreteDamagedMat: cDamaged } = concreteMats();
  let damaged = false;
  const bags = k.mesh(cIntact, false);
  const wire = concreteRebarTop(width);
  bags.position.y = 0.46;
  wire.position.y = 0.92;
  grp.add(bags, wire);
  grp.position.set(b.x, 0, b.z);
  grp.rotation.y = -b.angle;
  return {
    grp, bags, wire,
    setDamaged(isDamaged) {
      const flag = Boolean(isDamaged);
      if (flag === damaged) return;
      damaged = flag;
      bags.material = flag ? cDamaged : cIntact;
    },
    dispose() {
      bags.geometry.dispose();
      wire.geometry.dispose();
    }
  };
}

function addConcreteBox(k, color, x, y, z, w, h, d, uvScaleX = 1.6, uvScaleY = 0.9) {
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
  k.add(geo, color, x, y, z);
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

function bunkerRebarTop(width, mat) {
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
    const h = 0.20 + ((i * 37) % 10) * 0.014;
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
  for (let i = 0; i < k.uv.length; i += 2) {
    k.uv[i] = 0.25;
    k.uv[i + 1] = 0.12;
  }
  return k.mesh(mat, false);
}

function buildBunkerWall(b) {
  // Authored with base at local y = -0.46 and top lintel at local y = +1.26 (total 1.72m),
  // so cityScene.js's bags.scale.y = hScale & bags.position.y = 0.46 * hScale keeps the base planted at y = 0.
  const grp = new THREE.Group();
  const k = new MeshKit();
  const width = b.length || 3.4;
  const half = width * 0.5;
  const concMain = 0xd2d7dc;
  const concDark = 0xabb3bc;

  // Heavy stepped base plinth (world 0.00..0.16 -> local -0.46..-0.30).
  addConcreteBox(k, concDark, 0, -0.37, 0, width + 0.08, 0.18, 1.04, 2.2, 0.45);
  // Thick solid lower parapet (world 0.16..0.92 -> local -0.30..+0.46).
  addConcreteBox(k, concMain, 0, 0.08, 0, width, 0.76, 0.76, 2.0, 0.9);
  // Firing sill ledge crowning the lower parapet (world 0.86..0.92 -> local +0.40..+0.46).
  addConcreteBox(k, concDark, 0, 0.43, 0, width + 0.06, 0.06, 0.88, 2.0, 0.35);

  // Open horizontal embrasure firing window (world 0.92..1.34 -> local +0.46..+0.88).
  const pillarW = Math.min(0.48, Math.max(0.32, width * 0.13));
  for (const s of [-1, 1]) {
    addConcreteBox(k, concMain, s * (half - pillarW * 0.5), 0.67, 0, pillarW, 0.42, 0.80, 0.9, 0.5);
  }
  const midPiers = width >= 3.0 ? Math.max(1, Math.floor((width - 1.2) / 2.2)) : 0;
  for (let i = 1; i <= midPiers; i++) {
    const px = -half + (i / (midPiers + 1)) * width;
    addConcreteBox(k, concDark, px, 0.67, 0, 0.26, 0.42, 0.76, 0.8, 0.5);
  }

  // Reinforced overhanging top lintel beam (world 1.34..1.72 -> local +0.88..+1.26).
  addConcreteBox(k, concMain, 0, 1.05, 0, width + 0.14, 0.34, 0.90, 2.0, 0.55);
  addConcreteBox(k, concDark, 0, 1.23, 0, width + 0.20, 0.06, 0.96, 2.0, 0.35);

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
    k.box(ink, 0, 0.885, s * 0.43, width + 0.12, 0.05, 0.08);
    k.box(rim, 0, 1.205, s * 0.47, width + 0.16, 0.022, 0.03);
  }
  // Roof tie-bar seated flush atop lintel.
  k.box(ink, 0, 1.268, 0, width - 0.24, 0.038, 0.20);
  k.box(steel, 0, 1.288, 0, width - 0.32, 0.026, 0.13);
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

  const { concreteIntactMat: cIntact, concreteDamagedMat: cDamaged } = concreteMats();
  let damaged = false;
  const bags = k.mesh(cIntact, false);
  const wire = bunkerRebarTop(width, cIntact);
  bags.position.y = 0.46;
  wire.position.y = 0.92;
  grp.add(bags, wire);
  grp.position.set(b.x, 0, b.z);
  grp.rotation.y = -b.angle;
  return {
    grp, bags, wire,
    setDamaged(isDamaged) {
      const flag = Boolean(isDamaged);
      if (flag === damaged) return;
      damaged = flag;
      bags.material = flag ? cDamaged : cIntact;
      wire.material = flag ? cDamaged : cIntact;
    },
    dispose() {
      bags.geometry.dispose();
      wire.geometry.dispose();
    }
  };
}

export function buildBarricade(b) {
  if (b.kind === 'bunker') return buildBunkerWall(b);
  if (b.kind === 'concrete') return buildConcreteBarricade(b);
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
