import { MeshKit, seeded } from './meshKit.js';
import { assembly } from './arsenalStyle.js';

// Señales de la plaga pegadas a las fachadas: zarzas con brasas, cuervos en las
// cornisas y altares de velas. No ocupan calzada ni alteran las rutas.
const thorn=0x3a2f38, wax=0xd8cba4, feather=0x101018, bone=0xd8cfa4;

export function candle(k,x,y,z,h,r=.035) {
  k.cylinder(wax,x,y+h/2,z,r,h,null,7,.85);
  const from=k.rgb.length;
  k.oval(0xff9a2a,x,y+h+r*1.3,z,r*.62,r*1.7,r*.62,null,6);
  for(let i=from;i<k.rgb.length;i++) k.rgb[i]*=3.4;
}
export function skull(k,x,y,z,size=1,turn=0) {
  const c=Math.cos(turn), s=Math.sin(turn);
  const at=(u,v,w)=>[x+(u*c-w*s)*size,y+v*size,z+(u*s+w*c)*size];
  k.oval(bone,...at(0,.0,0),.1*size,.095*size,.092*size,null,9);
  k.box(bone,...at(.05,-.08,0),.09*size,.07*size,.1*size,[0,-turn,0]);
  for(const d of [-1,1]) k.oval(0x0c0a10,...at(.082,.0,.037*d),.03*size,.029*size,.029*size,null,7);
  k.oval(0x0c0a10,...at(.1,-.045,0),.014*size,.018*size,.014*size,null,5);
}
function root(k,rand,place,height) {
  // Paseo ascendente por el plano del muro. u recorre la fachada y v la altura.
  let u=0,v=-.1,r=.17,lean=(rand()-.5)*.7;
  const steps=9+Math.floor(rand()*4);
  for(let i=0;i<steps;i++) {
    lean+=(rand()-.5)*1.1; lean*=.82;
    const nu=u+lean*.75, nv=v+height/steps*(.75+rand()*.5);
    k.rod(thorn,place(u,v,.08),place(nu,nv,.08),r,6,.84);
    for(let j=0;j<2;j++) {
      const t=rand(), pu=u+(nu-u)*t, pv=v+(nv-v)*t, side=rand()<.5?-1:1;
      k.rod(thorn,place(pu,pv,.1),place(pu+side*(.22+rand()*.3),pv+.15+rand()*.3,.32+rand()*.25),r*.4,4,.05);
    }
    if(i>1 && rand()<.62) {
      const side=rand()<.5?-1:1, tu=nu+side*(.6+rand()*1.1), tv=nv+(rand()-.2)*.9;
      k.rod(thorn,place(nu,nv,.08),place(tu,tv,.12),r*.55,5,.25);
      if(rand()<.7) {
        const from=k.rgb.length, p=place(tu,tv,.16), q=.09+rand()*.09;
        k.oval(0xd8301a,...p,q,q*1.25,q,null,7);
        for(let n=from;n<k.rgb.length;n++) k.rgb[n]*=2.6;
      }
    }
    u=nu;v=nv;r*=.86;
  }
}
function crow(k,x,y,z,a) {
  const c=Math.cos(a), s=Math.sin(a), at=(u,v)=>[x+u*c,y+v,z+u*s];
  k.oval(feather,...at(0,.19),.17,.11,.1,[0,-a,.35],8);
  k.oval(feather,...at(.15,.32),.075,.07,.065,null,7);
  k.rod(0x3a352c,at(.2,.32),at(.33,.29),.026,5,.05);
  k.rod(feather,at(-.1,.17),at(-.36,.06),.06,5,.4);
  k.rod(0x3a352c,at(.0,.1),at(.02,0),.012,4);
}

export function buildOmens(view) {
  const k=new MeshKit(), rand=seeded(1819+view.world.buildings.length*7);
  for(const b of view.world.buildings) {
    if(b.model || !(b.h>2.5)) continue;
    const faces=[
      [b.w,(u,v,o)=>[b.cx+u,v,b.cz+b.d/2+o]],
      [b.w,(u,v,o)=>[b.cx+u,v,b.cz-b.d/2-o]],
      [b.d,(u,v,o)=>[b.cx+b.w/2+o,v,b.cz+u]],
      [b.d,(u,v,o)=>[b.cx-b.w/2-o,v,b.cz+u]],
    ];
    for(const [i,[span,place]] of faces.entries()) {
      // La esquina queda libre de escaparates y portales.
      const u=(rand()<.5?-1:1)*(span/2-.7-rand()*.8);
      root(k,rand,(x,y,o)=>place(Math.max(-span/2+.1,Math.min(span/2-.1,u+x)),y,o),Math.min(b.h*.85,5+rand()*6));
      if(i%2===Math.floor(rand()*2)) {
        const at=u>0?u-2:u+2;
        for(let j=0;j<7;j++) candle(k,...place(at+(j-3)*.13+(rand()-.5)*.05,0,.28+rand()*.22),.1+rand()*.28);
        k.rod(0x3a2a20,place(at,0,.16),place(at,.95,.16),.035,5);
        k.rod(0x3a2a20,place(at-.24,.68,.16),place(at+.24,.68,.16),.032,5);
        const [sx,,sz]=place(at+.36,0,.36), [ox,,oz]=place(at+.36,0,1.36);
        skull(k,sx,.12,sz,1,Math.atan2(oz-sz,ox-sx));
      }
      for(let j=0;j<2;j++) if(rand()<.75) {
        const [x,,z]=place((rand()-.5)*span*.85,0,.12);
        crow(k,x,b.h+.54,z,rand()*6.28);
      }
    }
  }
  if(!k.indices.length) return;
  const mesh=assembly(k,false);
  mesh.name='Señales de la plaga';
  view.scene.add(mesh);
}
