import * as THREE from '../../vendor/three.module.js';

// Author the small parts in local metres. Only the indexed, packed result reaches WebGL.
const cube = new THREE.BoxGeometry();
const shapes = new Map();
function cached(key, make) {
  if (!shapes.has(key)) shapes.set(key, make());
  return shapes.get(key);
}
const up = new THREE.Vector3(0, 1, 0);
const p = new THREE.Vector3(), n = new THREE.Vector3(), size = new THREE.Vector3();
const q = new THREE.Quaternion(), e = new THREE.Euler(), matrix = new THREE.Matrix4();
const normal = new THREE.Matrix3(), tint = new THREE.Color();

export class MeshKit {
  constructor() {
    this.xyz = []; this.normals = []; this.rgb = []; this.uv = []; this.indices = [];
    this.parts = []; this.bone = 0; this.glow = 0; this.fabric = 0;
  }
  add(geo, color, x=0, y=0, z=0, w=1, h=1, d=1, rotation=null) {
    const {position, normal:srcN, uv:srcUV, color:srcC} = geo.attributes;
    if (rotation?.isQuaternion) q.copy(rotation);
    else if (rotation) q.setFromEuler(e.set(...rotation));
    else q.identity();
    matrix.compose(p.set(x,y,z),q,size.set(w,h,d));
    normal.getNormalMatrix(matrix);
    tint.set(color);
    const start = this.xyz.length / 3;
    for (let i=0; i<position.count; i++) {
      p.fromBufferAttribute(position,i).applyMatrix4(matrix);
      n.fromBufferAttribute(srcN,i).applyNormalMatrix(normal);
      this.xyz.push(p.x,p.y,p.z);
      this.normals.push(n.x,n.y,n.z);
      const shade = .91 + .09*n.y;
      this.rgb.push(tint.r*shade*(srcC ? srcC.getX(i) : 1),tint.g*shade*(srcC ? srcC.getY(i) : 1),tint.b*shade*(srcC ? srcC.getZ(i) : 1));
      this.uv.push(srcUV?.getX(i) ?? 0,srcUV?.getY(i) ?? 0);
      this.parts.push(this.bone,this.glow,this.fabric);
    }
    if (geo.index) for (const i of geo.index.array) this.indices.push(start+i);
    else for(let i=0;i<position.count;i++) this.indices.push(start+i);
    return this;
  }
  box(c,x,y,z,w,h,d,rot) { return this.add(cube,c,x,y,z,w,h,d,rot); }
  oval(c,x,y,z,rx,ry,rz,rot=null,segments=10) {
    const geo = cached('o'+segments,()=>new THREE.SphereGeometry(1,segments,Math.max(3,Math.floor(segments*.61))));
    return this.add(geo,c,x,y,z,rx,ry,rz,rot);
  }
  cylinder(c,x,y,z,r,h,rot=null,sides=12,top=1) {
    const geo = cached('c'+sides+':'+top,()=>new THREE.CylinderGeometry(top,1,1,sides));
    return this.add(geo,c,x,y,z,r,h,r,rot);
  }
  rod(c,a,b,r,sides=7,top=1) {
    p.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const len=p.length();
    q.setFromUnitVectors(up,p.normalize());
    return this.cylinder(c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,q,sides,top);
  }
  // Each cross section runs [height, x-radius, z-radius, x-offset, z-offset, shade].
  // Optional per-vertex displacement gives fabric ragged, non-circular hems.
  loft(c,sections,sides=10,rot=null,offset=[0,0,0],deform=null) {
    const pos=[], uv=[], idx=[], rgb=[];
    for (let j=0;j<sections.length;j++) {
      const [y,rx,rz,x=0,z=0,shade=1]=sections[j];
      for (let i=0;i<=sides;i++) {
        const a=i*Math.PI*2/sides;
        p.set(x+rx*Math.cos(a),y,z+rz*Math.sin(a));
        const value = shade*(deform?.(p,j,i%sides,a) ?? 1);
        pos.push(p.x,p.y,p.z);
        rgb.push(value,value,value);
        uv.push(i/sides,j/(sections.length-1));
        if (j && i) {
          const k=j*(sides+1)+i, m=k-sides-1;
          idx.push(m-1,k-1,m,m,k-1,k);
        }
      }
    }
    const last=(sections.length-1)*(sides+1);
    for(let i=1;i<sides-1;i++) idx.push(0,i,i+1,last,last+i+1,last+i);
    const g=new THREE.BufferGeometry();
    g.setIndex(idx);
    for(const [name,data,dim] of [['position',pos,3],['uv',uv,2],['color',rgb,3]]) g.setAttribute(name,new THREE.Float32BufferAttribute(data,dim));
    g.computeVertexNormals();
    this.add(g,c,...offset,1,1,1,rot);
    g.dispose();
    return this;
  }
  geometry(rigged=false) {
    const geo = new THREE.BufferGeometry();
    geo.setIndex(this.indices);
    for (const [key,data,dim] of [['position',this.xyz,3],['normal',this.normals,3],['color',this.rgb,3],['uv',this.uv,2]]) {
      geo.setAttribute(key,new THREE.Float32BufferAttribute(data,dim));
    }
    if (rigged) geo.setAttribute('part',new THREE.Float32BufferAttribute(this.parts,3));
    return geo;
  }
  mesh(material,cast=true) {
    const m=new THREE.Mesh(this.geometry(),material || new THREE.MeshStandardMaterial({vertexColors:true, roughness:.72}));
    m.castShadow=cast; m.receiveShadow=true;
    return m;
  }
}

export function seeded(seed) {
  return () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296;
}
