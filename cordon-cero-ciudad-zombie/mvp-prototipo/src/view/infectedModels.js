import { MeshKit, seeded } from './meshKit.js';

// Dirección de arte: las Pinturas negras. Carne pálida sobre ropa casi negra y una
// brasa dentro del costillar, del mismo color que los ojos, que identifica a cada tipo.
// Local forward +X. The same landmarks, colours and rig drive both detail levels.
export const strains = {
  walker: {skin:0xb9b594, coat:0xffffff, leg:0xffffff, eye:0xffdf8a, lean:.56, reach:.48, width:1.02, gait:.51, head:1.46, hand:1.72, arm:.84},
  runner: {skin:0xa8352c, coat:0x2c1d24, leg:0x241d28, eye:0xfff0c0, lean:.78, reach:.41, width:.88, gait:.85, head:1.40, hand:1.86, arm:.80},
  brute: {skin:0x9a9288, coat:0x3a3436, leg:0x2a2832, eye:0xff7a1f, lean:.50, reach:.34, width:1.62, gait:.38, head:1.34, hand:1.78, arm:1.90},
  hazmat: {skin:0x393834, coat:0xb98f2c, leg:0x9a742a, eye:0xa8ff4a, lean:.30, reach:.73, width:1.12, gait:.43, head:1.46, hand:1.60, arm:1.20},
  spitter: {skin:0x94a272, coat:0x2c352e, leg:0x262b2a, eye:0xb4ff2a, lean:.64, reach:.57, width:1.04, gait:.46, head:1.46, hand:1.66, arm:.84},
  crawler: {skin:0xb39a88, coat:0x4a2b26, leg:0x2c2327, eye:0xffa850, lean:1.31, reach:.63, width:1.0, gait:.22, head:1.50, hand:2.05, arm:.98},
  screamer: {skin:0xe6dfd8, coat:0x1c1622, leg:0x17131c, eye:0xff2a4a, lean:.04, reach:.12, width:.84, gait:.52, head:1.44, hand:1.95, arm:.74},
  charger: {skin:0x54383a, coat:0x2c1d20, leg:0x211a20, eye:0xff4a1a, lean:.78, reach:.56, width:1.66, gait:.62, head:1.62, hand:1.60, arm:1.78},
  hurler: {skin:0x868d6a, coat:0x3a4130, leg:0x262a28, eye:0xc8ff5c, lean:.50, reach:.25, width:1.20, gait:.42, head:1.40, hand:1.62, arm:1.0},
  amalgam: {skin:0xb8949a, coat:0x3a1f2c, leg:0x2a1a26, eye:0xff3a6a, lean:.36, reach:.42, width:1.78, gait:.30, head:1.36, hand:1.66, arm:1.74},
  rat: {skin:0x3d302d, coat:0x241c1e, leg:0x8a6660, eye:0xff3020, lean:1.38, reach:.35, width:.48, gait:.95, head:1, hand:1, arm:1},
  armored: {skin:0x98a299, coat:0x222c42, leg:0x1a2030, eye:0x9ff0ff, lean:.24, reach:.31, width:1.28, gait:.36, head:1.44, hand:1.60, arm:1.28},
  climber: {skin:0xbdb19e, coat:0x3d3432, leg:0x2b2730, eye:0xfff0a0, lean:.72, reach:.77, width:.80, gait:.82, head:1.36, hand:2.20, arm:.78},
  bloated: {skin:0x9aa98e, coat:0x3f493c, leg:0x2c2f2c, eye:0x9dffb0, lean:.24, reach:.25, width:1.50, gait:.37, head:1.32, hand:1.50, arm:1.26},
  digger: {skin:0xa3927a, coat:0x45301f, leg:0x2a2624, eye:0xffc23a, lean:.66, reach:.47, width:1.12, gait:.64, head:1.42, hand:1.74, arm:1.08},
  hound: {skin:0x8c322c, coat:0x241b20, leg:0x5a2a28, eye:0xff3a3a, lean:1.45, reach:.34, width:.77, gait:.96, head:1, hand:1, arm:1},
  stalker: {skin:0x7d769c, coat:0x191627, leg:0x14121f, eye:0xc86aff, lean:.64, reach:.7, width:.82, gait:.7, head:1.42, hand:2.20, arm:.80},
  plague: {skin:0x86987f, coat:0x1d2826, leg:0x182422, eye:0x5cff8a, lean:.50, reach:.39, width:1.06, gait:.43, head:1.44, hand:1.62, arm:.88},
  demolisher: {skin:0x94938c, coat:0x8c3f1c, leg:0x2a262b, eye:0xff9a2a, lean:.40, reach:.48, width:1.46, gait:.42, head:1.40, hand:1.66, arm:1.58},
  carrier: {skin:0xcfaab0, coat:0x4f2239, leg:0x2b1a28, eye:0xff5a9a, lean:.62, reach:.45, width:1.22, gait:.54, head:1.42, hand:1.66, arm:.92},
  warden: {skin:0xc2cec7, coat:0xd2cfba, leg:0x27474a, eye:0x2ff0ff, lean:.20, reach:.49, width:1.66, gait:.38, head:1.36, hand:1.66, arm:1.56},
  docker: {skin:0xa88770, coat:0x8f5e22, leg:0x1f2c3f, eye:0xffc93a, lean:.47, reach:.52, width:1.76, gait:.36, head:1.34, hand:1.66, arm:1.70},
  colonel: {skin:0xcbbfa8, coat:0x313a2a, leg:0x1c2024, eye:0xff1f2c, lean:.34, reach:.47, width:1.84, gait:.43, head:1.40, hand:1.70, arm:1.76},
};

const tau3=Math.PI*2/3;
const black=0x1a1626, blood=0xa81d28, scab=0x40161a, bone=0xf6e6b4, rubber=0x292831;

function ratGeometry(close) {
  const { skin, coat, leg, eye } = strains.rat;
  const k = new MeshKit(), rand = seeded(2099);
  const tailCol = 0xd68a86, earIn = 0xe88f8a, furDark = 0x4a2f28, fang = 0xfff1c4;
  const rotX = [0, 0, -Math.PI / 2];
  const luminous = (color, x, y, z, rx, ry, rz, gain = 2.4) => {
    k.glow = gain;
    if (close) k.oval(color, x, y, z, rx, ry, rz, null, 4);
    else k.box(color, x, y, z, rx * 2, ry * 2, rz * 2);
    k.glow = 0;
  };

  // Bone 0: Pelvis/rump + long curved hairless infected tail.
  // Note: rotX = [0, 0, -Math.PI/2] maps (x, y, z) -> (y, -x, z), so negative section x-offset lifts +Y.
  k.bone = 0;
  k.loft(furDark, close
    ? [[-.28, .062, .072, 0, 0, .65], [-.17, .124, .128, -.01], [-.06, .118, .122, -.015]]
    : [[-.27, .068, .076, 0, 0, .7], [-.09, .122, .124, -.012]], close ? 5 : 4, rotX, [0, .02, 0]);
  const tailPts = close
    ? [[-.25, .01, 0], [-.40, .006, .038], [-.57, .048, .062], [-.75, .125, -.018]]
    : [[-.25, .01, 0], [-.45, .025, .046], [-.67, .095, -.016]];
  for (let i = 1; i < tailPts.length; i++) {
    const r0 = .026 - i * (close ? .0048 : .0058);
    k.rod(i === tailPts.length - 1 ? blood : tailCol, tailPts[i - 1], tailPts[i], Math.max(.008, r0), close ? 4 : 3, .72);
  }

  // Bone 1: Hunched dark fur-brown torso with scabbed dorsal spine ridge.
  k.bone = 1;
  k.fabric = 1;
  k.loft(skin, close
    ? [[-.19, .095, .105, -.006, 0, .7], [-.07, .135, .142, -.032], [.05, .145, .14, -.045], [.16, .112, .108, -.024], [.23, .078, .074, -.01]]
    : [[-.18, .10, .108, -.01, 0, .75], [.03, .145, .142, -.04], [.22, .082, .078, -.012]], close ? 5 : 4, rotX, [0, .02, 0],
  (p) => { p.x += (rand() - .5) * .012; return .84 + rand() * .28; });
  k.fabric = 0;
  // Dorsal fur ridge / infected boils
  k.box(coat, .02, .17, 0, .27, .058, .062, [0, 0, -.08]);
  if (close) {
    for (let i = 0; i < 3; i++) {
      const tx = -.11 + i * .11;
      k.rod(furDark, [tx, .16, 0], [tx - .06, .24 + (i % 2) * .02, 0], .024, 3, .18);
    }
    k.oval(scab, -.04, .15, .085, .052, .036, .038, null, 4);
    k.oval(blood, .09, .13, -.092, .045, .032, .034, null, 4);
  }

  // Bone 2: Pointed skull, snout, red fangs, glowing red eyes & twitching ears.
  k.bone = 2;
  k.loft(skin, close
    ? [[-.05, .068, .074, 0, 0, .78], [.05, .084, .086, .005], [.14, .058, .054, .016], [.24, .028, .024, .026]]
    : [[-.04, .072, .076, 0, 0, .8], [.09, .072, .068, .01], [.23, .028, .024, .024]], close ? 5 : 4, rotX, [0, .02, 0]);
  // Wet red-black snout tip & open snarling mouth
  if (close) k.box(blood, .248, -.006, 0, .05, .04, .042);
  k.box(black, .155, -.05, 0, .14, .028, .055, [0, 0, -.12]);
  for (const s of [-1, 1]) {
    // Glowing red eyes
    luminous(eye, .085, .045, s * .066, .02, .02, .018, 2.8);
    // Twitching rounded ears
    if (close) {
      k.oval(coat, -.005, .096, s * .076, .026, .058, .042, [.22 * s, -.18 * s, -.25], 4);
      k.box(earIn, .011, .096, s * .072, .018, .065, .042, [.22 * s, -.18 * s, -.25]);
      // Red-stained fangs & upper whiskers
      k.rod(fang, [.19, -.03, s * .022], [.215, -.085, s * .025], .012, 3, .1);
      k.rod(fang, [.135, -.034, s * .028], [.155, -.072, s * .03], .009, 3, .1);
      k.rod(bone, [.195, -.01, s * .036], [.19, .014, s * .145], .005, 3, .2);
    } else {
      k.box(coat, -.005, .098, s * .074, .046, .095, .065, [.22 * s, -.18 * s, -.25]);
      k.box(fang, .195, -.054, s * .023, .022, .05, .02);
    }
  }
  if (close) {
    k.box(blood, .16, -.066, 0, .11, .018, .048, [0, 0, -.05]);
  }

  // Four scurrying clawed limbs wired to bones 3..10 for full galloping poseAtlas motion.
  for (const s of [-1, 1]) {
    const side = s === 1 ? 0 : 1;
    // Hind thigh & foot (bones 3/4 left, 5/6 right)
    k.bone = 3 + side * 2;
    k.rod(coat, [0, .01, 0], [-.02, -.095, s * .018], .042, close ? 4 : 3, .62);
    k.bone++;
    k.rod(leg, [0, .01, 0], [.05, -.08, 0], .022, close ? 4 : 3, .68);
    k.box(leg, .062, -.085, 0, .085, .018, .045);

    // Foreleg upper & clawed paw (bones 7/8 left, 9/10 right)
    k.bone = 7 + side * 2;
    k.rod(skin, [0, .01, 0], [.01, -.085, 0], .028, close ? 4 : 3, .66);
    k.bone++;
    k.rod(leg, [0, .01, 0], [.042, -.072, 0], .018, close ? 4 : 3, .64);
    if (close) {
      for (const c of [-1, 1]) {
        k.rod(bone, [.045, -.076, c * .014], [.088, -.084, c * .018], .006, 3, .2);
      }
    } else {
      k.box(leg, .052, -.078, 0, .065, .016, .036);
    }
  }
  return k.geometry(true);
}

// Valores de k.fabric que entiende el sombreador de la horda: 1 tela con matiz leve,
// 2 prenda y 3 pantalón con color por individuo, 4..7 pieza visible solo en un
// cuarto de la población. Un mismo modelo da así cuatro vecinos distintos.
const TOP=2, TROUSER=3, VARIANT=4;

export function infectedGeometry(type,close) {
  if (type === 'rat') return ratGeometry(close);
  if (type === 'hound') return houndGeometry(close);
  const look=strains[type], {skin,coat,leg,eye,width:w}=look;
  const is=(...names)=>names.includes(type);
  const walker=is('walker'), brute=is('brute'), runner=is('runner'), suit=is('hazmat'), acid=is('spitter');
  const howl=is('screamer'), crawl=is('crawler'), charger=is('charger'), hurler=is('hurler'), amalgam=is('amalgam');
  const bulky=is('brute','charger','amalgam','warden','docker','colonel','demolisher');
  const swollen=is('bloated','carrier','plague');
  const k=new MeshKit(), rand=seeded(1914+type.length*31);
  if(!close) {
    // De lejos bastan los anillos que marcan el contorno.
    const loft=k.loft;
    k.loft=(c,rings,...rest)=>loft.call(k,c,rings.length>3?rings.filter((_,i)=>i%2===0||i===rings.length-1):rings,...rest);
  }
  const N=close?14:6, A=close?10:4, R=close?7:3, S=close?5:3, O=close?10:5;
  const glow=(color,x,y,z,rx,ry,rz,gain=2,segments=close?8:4)=>{
    // De lejos la brasa crece para que la horda se lea como un mar de luces.
    const f=close?1:rx<.03?2:1.3;
    k.glow=gain; k.oval(color,x+(f-1)*rx*.6,y,z,rx*f,ry*f,rz*f,null,segments); k.glow=0;
  };
  const cloth=(kind,draw)=>{ const old=k.fabric; k.fabric=kind; draw(); k.fabric=old; };
  const topKind=walker?TOP:1, legKind=walker?TROUSER:1;
  const deep=0x1c0a10, gore=0x8c141c, tooth=0xe9dcae, thorn=0x17131a;
  // Dobladillo en picos y sombra horneada hacia el borde inferior.
  const ragged=(depth,flare=1)=>(p,j,i)=>{
    if(j===0) { p.y-=depth*(i%2?1:.12)*(.7+rand()*.6); p.x*=flare; p.z*=flare; return .72; }
    return .94+rand()*.1;
  };

  // Cadera y cinturón.
  k.bone=0;
  cloth(legKind,()=>k.loft(leg,[[-.12,.112,.15*w,0,0,.72],[.03,.136,.172*w],[.13,.118,.146*w]],N));
  if(!suit) k.cylinder(0x3a2a2c,0,.108,0,.128,.044,null,N);
  if(close && !suit) k.box(0xe0b64a,.128,.108,0,.022,.05,.07);

  // Tórax en V, joroba y cuello adelantado.
  k.bone=1;
  const chest=bulky?.212:.166, bare=is('brute','amalgam','charger');
  const torsoColor=bare?skin:coat;
  k.loft(bare||suit?torsoColor:skin,[
    [.02,.116,.142*w,0,0,.7],[.16,.104,.132*w,.004,0,.86],[.31,chest*.86,.178*w,.008],
    [.455,chest,.226*w,.004,0,1.04],[.555,chest*.72,.2*w,-.01,0,1.1],[.622,.076,.09,.02,0,.8],
  ],N);
  if(!bare && !suit) {
    // La prenda es una segunda capa rota. Deja ver costillas y vientre.
    cloth(topKind,()=>{
      k.loft(coat,[
        [.11,.128,.158*w],[.24,.124,.16*w,.002],[.33,chest*.93,.192*w,.006],
        [.46,chest*1.07,.236*w,.002,0,1.05],[.562,chest*.78,.208*w,-.012,0,1.12],[.61,.094,.112,.012,0,.86],
      ],N,null,[0,0,0],ragged(.12,1.08));
      if(close) for(const s of [-1,1]) k.rod(coat,[.06,.62,.1*s],[.15,.5,.03*s],.03,S,.4);
    });
  }
  k.oval(bare||suit?torsoColor:skin,-.09,.545,0,bulky?.17:.115,.115,.17*w,null,O);
  k.loft(suit?coat:skin,[[.53,.094,.092,-.01,0,.8],[.68,.074,.07,.05],[.76,.068,.066,.076,0,.72]],A);

  if(!bare && !suit && !is('armored','warden','colonel','docker','demolisher')) {
    // La brasa arde tras las costillas. Es la firma de la plaga.
    k.oval(deep,.106,.315,0,.066,.15,.118*w,null,O);
    glow(eye,.139,.32,0,.062,.125,.085*w,1.7);
    for(const s of close?[-1,1]:[1]) for(let i=0;i<(close?4:2);i++) {
      const y=.42-i*(close?.058:.12);
      k.rod(bone,[.208,y,close?.012*s:-.09*w],[.145,y-.028,(close?.128*s:.1)*w],close?.0135:.019,S,.75);
    }
    if(close) k.rod(bone,[.198,.44,0],[.194,.235,0],.014,5);
  }
  if(close) for(let i=0;i<5;i++) {
    const t=2.1+rand()*2.1, y=.2+rand()*.3;
    k.oval(i%2?gore:deep,-.004+chest*Math.cos(t),y,.21*w*Math.sin(t),.012,.018+rand()*.026,.024,null,5);
  }

  // Zarza negra que rompe la espalda. Dibuja la silueta a contraluz.
  const bramble=(x,y,z,count,size)=>{
    for(let i=0;i<(close?count:Math.ceil(count/2));i++) {
      const a=(i/(count-1)-.5)*2.2+(rand()-.5)*.3, r=size*(.7+rand()*.6);
      const mid=[x-r*.5,y+r*.55,z+Math.sin(a)*r*.5], end=[x-r*(.5+rand()*.5),y+r*1.25,z+Math.sin(a)*r*1.1];
      k.rod(thorn,[x,y-.05,z+Math.sin(a)*.05],mid,.03,S,.6);
      k.rod(thorn,mid,end,.019,S,.08);
      if(close) k.rod(thorn,mid,[mid[0]-r*.45,mid[1]+.02,mid[2]+(rand()-.5)*r],.014,4,.08);
    }
  };
  const veil=(color,low)=>cloth(1,()=>k.loft(color,[
    [low,.2,.225,-.05,0,.6],[-.12,.165,.19,-.045,0,.8],[.05,.15,.15,-.036],[.15,.105,.11,-.03,0,1.1],[.19,.03,.035,-.03],
  ],N,null,[0,0,0],(p,j,i,a)=>{
    if(j===0) p.y-=(i%2?.1:0);
    // Abierto por delante para que asome la cara.
    if(p.x>.03 && j<4) p.x=.03-(p.x-.03)*.35;
    return 1;
  }));

  if(walker) {
    // Cuatro difuntos: el del espino, el enfermo, la viuda y la ahogada.
    cloth(VARIANT,()=>bramble(-.1,.55,.02,5,.26));
    cloth(VARIANT+1,()=>{
      for(let i=0;i<(close?4:2);i++) k.cylinder(0xd9cfb4,-.0,.2+i*(close?.09:.2),0,.172,.045,[.16*(i%2?1:-1),0,.12],A);
      k.rod(0xd9cfb4,[.0,.2,-.19],[-.1,-.16,-.26],.03,S,.4);
    });
    cloth(VARIANT+2,()=>k.loft(0x15111b,[[-.42,.2,.24,0,0,.7],[-.1,.17,.2],[.14,.125,.15]],N,null,[0,0,0],ragged(.14,1.1)));
    cloth(VARIANT+3,()=>k.loft(0xcfcab8,[[-.34,.18,.21,0,0,.6],[-.1,.16,.19],[.14,.125,.15]],N,null,[0,0,0],ragged(.2,1.1)));
  } else if(brute) {
    // Verdugo cosido: grilletes, cadenas y ganchos clavados.
    for(const s of [-1,1]) {
      k.oval(skin,.105,.43,s*.15,.115,.12,.175,[.11*s,0,0],O);
      if(close||s>0) k.oval(skin,-.05,.56,s*.24,.15,.14,.19,[.31*s,0,0],O);
    }
    if(close) for(let i=0;i<3;i++) for(const s of [-1,1]) k.oval(skin,.128,.27-i*.078,s*.056,.056,.043,.06,null,7);
    for(let i=0;i<(close?9:4);i++) {
      const t=i/(close?8:3);
      k.oval(0x55524f,.235-.08*Math.abs(t-.5),.6-.52*t,-.26+.5*t,.03,close?.045:.09,.028,[.7+(i%2)*1.1,0,0],close?7:4);
    }
    k.rod(gore,[.222,.52,.2],[.2,.12,.03],close?.017:.026,S);
    if(close) for(let i=0;i<7;i++) k.rod(0x1a1418,[.23,.49-i*.052,.215-i*.024],[.228,.47-i*.052,.12-i*.024],.009,4);
    for(const [x,y,z] of [[-.17,.62,-.3],[-.2,.5,.26],[-.1,.7,.12]]) {
      k.rod(0x77716a,[x,y-.05,z],[x-.13,y+.22,z*1.12],.026,S);
      k.rod(0x77716a,[x-.13,y+.22,z*1.12],[x-.02,y+.33,z*1.12],.026,S,.08);
    }
  } else if(charger) {
    // Toro de lidia que no llegó a caer: morrillo, zarza y banderillas.
    k.oval(skin,-.12,.6,0,.3,.26,.36,[0,0,.38],O);
    for(const s of [-1,1]) k.oval(skin,.0,.52,s*.33,.21,.18,.2,[.22*s,0,-.28],O);
    for(let i=0;i<(close?6:3);i++) {
      const z=(i-(close?2.5:1))*(close?.11:.22), dx=-.24-.06*(i%2), top=[-.16+dx,1.16+.05*(i%3),z*1.7];
      k.rod(0xe8dcc0,[-.14,.74,z],top,.018,S);
      for(let j=0;j<(close?4:1);j++) {
        const t=close?.42+j*.14:.65;
        k.cylinder(j%2?0xe0a92c:0xb51f28,-.14+dx*t,.74+(top[1]-.74)*t,z+(top[2]-z)*t,.044,close?.055:.2,[z*1.4,0,.5],close?7:4);
      }
      if(close) k.rod(gore,[-.13,.74,z],[.02,.52,z*1.2],.017,4,.3);
    }
    glow(eye,.2,.36,0,.034,.12,.05,1.3);
    for(const s of close?[-1,1]:[]) for(let i=0;i<3;i++) k.rod(bone,[.24,.46-i*.075,.012*s],[.17,.43-i*.075,.16*s],.018,5,.6);
  } else if(hurler) {
    k.oval(0x6d7652,.0,.56,.27,.21,.19,.21,null,O);
    k.oval(0x575f42,-.15,.44,.13,.18,.19,.19,null,O);
    glow(eye,.05,.66,.35,.06,.05,.06,1.4);
    glow(eye,-.24,.5,.22,.045,.05,.05,1.3);
    bramble(-.12,.6,-.06,5,.24);
  } else if(amalgam) {
    // Procesión fundida en un solo cuerpo. Los rostros laterales miran hacia fuera.
    for(const s of [-1,1]) {
      k.oval(0x9a7a80,-.02,.56,s*.35,.2,.18,.2,[.22*s,0,0],O);
      for(const [x,y,z,r] of close?[[.06,.8,.42,1],[-.13,.68,.5,.8],[.15,.12,.24,.72]]:[[.06,.8,.42,1]]) {
        k.oval(skin,x,y,s*z,.12*r,.13*r,.11*r,[.18*s,s*.4,0],O);
        k.oval(black,x+.09*r,y-.055*r,s*z,.045*r,.06*r,.045*r,null,close?8:4);
        for(const d of [-.045,.045]) glow(eye,x+.105*r,y+.03*r,s*z+d*r,.016*r,.018*r,.018*r,2.8);
      }
      k.rod(skin,[.1,.38,.16*s],[.3,.46,.3*s],.042,R,.7);
      if(close) for(let f=-1;f<2;f++) k.rod(skin,[.3,.46,.3*s],[.39,.52+f*.03,(.3+f*.03)*s],.015,4,.4);
      for(let i=0;i<(close?4:2);i++) k.rod(bone,[.11,.46-i*.1,s*.18],[.28,.41-i*.1,s*.04],.028,S,.2);
    }
    k.oval(deep,.13,.33,0,.1,.22,.15,null,O);
    glow(eye,.16,.33,0,.07,.17,.09,1.25);
    bramble(-.16,.62,0,7,.42);
  } else if(suit) {
    // Mono podrido desde dentro: rotos, óxido y hongos.
    k.box(0x1d1c20,-.19,.35,0,.12,.4,.33);
    for(const s of [-1,1]) {
      k.cylinder(0x6d2f20,-.27,.36,.09*s,.085,.36,null,A);
      k.oval(0x6d2f20,-.27,.54,.09*s,.085,.06,.085,null,O);
      k.rod(black,[-.09,.6,.15*s],[.15,.5,.14*s],.03,R);
      k.rod(black,[.15,.5,.14*s],[.13,.1,.1*s],.03,R);
    }
    k.cylinder(0xa7a48e,.0,.2,0,.158,.04,null,N);
    k.oval(deep,.13,.36,.02,.05,.12,.08,[.3,0,0],O);
    glow(eye,.155,.36,.02,.03,.085,.045,1.2);
    if(close) for(let i=0;i<6;i++) {
      const t=i*1.7;
      k.cylinder(0xcfc6a4,.08+.05*Math.cos(t),.56+.02*i,.17*Math.sin(t),.035+.012*(i%3),.016,[.3*Math.sin(t),0,-.4],9);
    }
  } else if(acid) {
    // El vientre se abre en una segunda boca.
    glow(eye,-.2,.56,.08,.12,.14,.13,.7);
    glow(eye,-.2,.42,-.11,.1,.12,.11,.7);
    if(close) glow(eye,-.12,.67,-.05,.085,.09,.09,.75);
    k.oval(black,.1,.3,0,.075,.2,.1,null,O);
    glow(eye,.11,.29,0,.055,.15,.065,1.1);
    for(const s of [-1,1]) for(let i=0;i<(close?6:3);i++) {
      const y=.46-i*(close?.062:.13);
      k.rod(tooth,[.14,y,.1*s],[.2,y-.012,.015*s],close?.016:.024,S,.06);
    }
  } else if(howl) {
    // Plañidera: luto hasta el suelo y brasa en la garganta.
    glow(eye,.09,.6,0,.045,.1,.05,1.5);
    cloth(1,()=>k.loft(coat,[[-.66,.3,.33,-.06,0,.55],[-.36,.21,.24,-.03],[-.1,.165,.195],[.14,.12,.145]],N,null,[0,0,0],ragged(.17,1.12)));
    for(let i=0;i<(close?7:3);i++) {
      const z=(i/(close?6:2)-.5)*.5;
      cloth(1,()=>k.rod(coat,[-.12,.56,z*.6],[-.34-rand()*.12,-.3-rand()*.24,z*1.5],.05,S,.1));
    }
  } else if(runner) {
    // Desollado. Músculo, tendón y vértebras.
    for(let i=0;i<(close?6:3);i++) {
      const y=.58-i*(close?.09:.18);
      k.rod(bone,[-.12,y,0],[-.24,y+.05,0],.032,S,.15);
      if(close) for(const s of [-1,1]) k.rod(0xe0b8a0,[.1,y-.02,.16*s],[-.1,y,.05*s],.012,4,.7);
    }
  } else if(crawl) {
    // Partido por la cintura. La columna queda al aire.
    for(let i=0;i<(close?7:3);i++) {
      const t=i/(close?6:2);
      k.oval(bone,-.13,.56-.6*t,0,.05,.042,.055,null,close?7:4);
      k.rod(bone,[-.15,.56-.6*t,0],[-.27,.6-.6*t,0],.026,S,.08);
    }
    for(let i=0;i<(close?5:3);i++) k.rod(i%2?gore:0x7c2430,[-.02,.02,.05*(i-2)],[-.05+.04*(i%2),-.24-.05*(i%3),.075*(i-2)],.032,S,.55);
  }

  // Cabeza de calavera: cuencas hondas, pupilas de brasa y mandíbula desencajada.
  k.bone=2;
  const covered=brute||charger||is('stalker','plague');
  if(suit) {
    k.oval(coat,-.03,.01,0,.172,.19,.166,null,N);
    k.oval(black,.07,.012,0,.114,.15,.145,null,O);
    // Calavera iluminada tras el visor roto.
    k.glow=.32; k.oval(0xa8ff4a,.09,.02,0,.088,.118,.12,null,O); k.glow=0;
    k.oval(0xd8cfa4,.12,.035,0,.07,.075,.075,null,O);
    k.box(0xd8cfa4,.14,-.04,0,.07,.05,.07);
    for(const s of [-1,1]) {
      k.oval(black,.172,.035,.034*s,.024,.027,.023,null,close?8:4);
      glow(eye,.19,.034,.034*s,.009,.011,.01,3.2);
      k.cylinder(0x1d1c20,.13,-.12,.085*s,.05,.08,[0,-.55*s,-1.57],A);
      if(close) k.cylinder(0x7a3420,.172,-.12,.108*s,.044,.02,[0,-.55*s,-1.57],A);
    }
    if(close) {
      for(let i=-2;i<3;i++) k.box(black,.177,-.042,i*.014,.006,.04,.004);
      for(const [y,z] of [[.11,-.09],[.12,.06],[-.05,.11]]) k.rod(0xe8f5e0,[.2,.03,.02],[.165,y,z],.005,4,.5);
    }
  } else if(brute) {
    // Saco de verdugo con una sola abertura.
    k.loft(0x9c8763,[[-.15,.13,.14,.01,0,.6],[-.05,.165,.16,.01],[.07,.158,.155,-.005],[.16,.1,.105,-.02],[.21,.035,.04,-.03,0,1.15]],N,null,[0,0,0],(p,j,i)=>i%3?1:.82);
    k.cylinder(0x4d3a28,.005,-.125,0,.142,.035,[0,0,.08],A);
    k.rod(0x4d3a28,[.13,-.13,.03],[.17,-.32,.05],.018,S,.7);
    k.oval(black,.135,.045,.052,.045,.05,.048,null,O);
    glow(eye,.166,.045,.052,.018,.026,.026,3);
    for(const r of [.8,-.8]) k.rod(black,[.165,.045+.032*r,-.085],[.165,.045-.032*r,-.022],.012,S);
    if(close) {
      k.rod(black,[.17,-.055,-.08],[.172,-.06,.08],.008,4);
      for(let i=-3;i<4;i++) k.rod(black,[.174,-.036,i*.022],[.172,-.082,i*.022+.004],.006,4);
      k.oval(0x5a1a1e,.155,-.07,.01,.02,.04,.06,null,8);
    } else k.box(black,.165,-.06,0,.02,.03,.15);
  } else if(charger) {
    // Calavera de toro, con el hocico adelantado y la cuerna abierta.
    k.oval(bone,-.0,.05,0,.14,.12,.125,null,O);
    k.rod(bone,[.03,.03,0],[.27,-.1,0],.098,close?10:5,.62);
    k.oval(black,.275,-.095,0,.03,.035,.045,null,close?8:4);
    k.rod(0xcbb78c,[.0,-.09,0],[.22,-.18,0],.055,R,.6);
    for(const s of [-1,1]) {
      k.oval(black,.085,.055,.092*s,.05,.045,.036,null,O);
      glow(eye,.1,.056,.112*s,.022,.022,.018,3.2);
      k.rod(0xcbb78c,[.0,.12,.09*s],[.02,.17,.27*s],.05,R,.8);
      k.rod(0x4a4038,[.02,.17,.27*s],[.12,.27,.36*s],.04,R,.72);
      k.rod(0x15131a,[.12,.27,.36*s],[.3,.36,.33*s],.029,R,.05);
      if(close) for(let i=0;i<4;i++) k.box(tooth,.12+i*.034,-.115-i*.018,.045*s,.02,.035,.016);
    }
    if(close) k.rod(0x8b7a5c,[.06,.15,.03],[.2,.0,-.02],.007,4);
  } else if(is('stalker')) {
    // Capuz vacío con un racimo de ojos.
    k.oval(black,.03,.01,0,.115,.14,.115,null,O);
    veil(0x1c182c,-.3);
    k.rod(0x1c182c,[-.09,.14,0],[-.31,.1,0],.09,R,.06);
    for(const [y,z,r] of [[.055,.045,.02],[.05,-.04,.016],[.005,.012,.013],[.095,.0,.011],[-.01,-.055,.009]].slice(0,close?5:2)) glow(eye,.142,y,z,r,r*1.1,r,3);
  } else if(is('plague')) {
    // Médico de la peste: pico de cuero, sombrero y ojos verdes.
    k.oval(0x4a3a2c,-.0,.015,0,.135,.145,.13,null,O);
    k.rod(0x5d4836,[.08,.0,0],[.27,-.05,0],.07,close?9:5,.55);
    k.rod(0x5d4836,[.27,-.05,0],[.43,-.15,0],.0385,close?9:5,.08);
    for(const s of [-1,1]) {
      k.cylinder(0x9a7a3c,.115,.045,.062*s,.044,.03,[0,-.5*s,-1.57],A);
      glow(eye,.133,.045,.072*s,.014,.028,.028,1.9);
      if(close) for(let i=0;i<4;i++) k.oval(0x9a7a3c,.14+i*.045,.02-i*.018,(.058-i*.009)*s,.007,.007,.007,null,5);
    }
    k.cylinder(0x14131a,-.02,.125,0,.255,.022,[0,0,.07],N);
    k.cylinder(0x14131a,-.03,.2,0,.128,.15,[0,0,.07],A,.9);
    k.cylinder(0x5a1a1e,-.025,.15,0,.133,.032,[0,0,.07],A);
  } else {
    const gape=howl?2.7:acid?1.9:runner?1.9:crawl?1.7:1.45;
    const my=-.07-.034*gape, jawY=-.1-.062*gape;
    k.oval(skin,-.014,.05,0,.128,.12,.112,null,N);
    k.oval(skin,.046,-.02,0,.074,.062,.08,null,O);
    k.oval(black,.066,my,0,.056,.03+.042*gape,.06,null,O);
    k.oval(skin,.044,jawY,0,.08,.024,.062,[0,0,-.42],O);
    for(const s of [-1,1]) {
      // Carrillo rasgado: se ven los tendones y las muelas.
      if(close) for(let i=0;i<3;i++) k.rod(i===1?gore:skin,[.0+i*.026,-.04,.084*s],[.012+i*.026,jawY+.006,.06*s],.009,5,.8);
      else k.rod(skin,[.0,-.04,.084*s],[.02,jawY,.06*s],.018,S,.8);
      if(close) k.oval(black,.1,.024,.047*s,.036,.042,.038,null,O);
      else k.box(black,.106,.024,.048*s,.03,.075,.07);
      glow(eye,.133,.02,.046*s,.012,.0155,.0155,3.4,close?8:4);
      if(close) {
        k.rod(skin,[.126,.055,.012*s],[.098,.078,.088*s],.017,6,.75);
        k.oval(skin,.082,-.026,.066*s,.03,.017,.027,[.5*s,0,0],8);
        k.oval(skin,-.03,.012,.112*s,.018,s>0?.036:.02,.012,null,6);
        k.rod(gore,[.128,-.012,.047*s],[.108,-.085,.056*s],.0065,4,.3);
      }
      for(let i=0;i<(close?4:2);i++) {
        const z=s*(close?.009+i*.0155:.016+i*.03), long=.02+rand()*.026*Math.min(gape,2);
        k.rod(tooth,[.117-i*.009,-.046,z],[.121-i*.009,-.052-long,z],close?.0068:.013,4,.18);
        k.rod(tooth,[.108-i*.009,jawY+.012,z],[.118-i*.009,jawY+.024+long,z],close?.0068:.013,4,.18);
      }
    }
    if(close) {
      k.oval(black,.12,-.018,0,.014,.022,.018,null,6);
      k.rod(gore,[.105,jawY,.022],[.09,jawY-.1,.02],.01,5,.15);
      k.rod(thorn,[.1,jawY,-.018],[.09,jawY-.14,-.02],.008,5,.15);
      for(let i=0;i<3;i++) k.rod(deep,[.03+i*.02,.166-i*.012,-.05-i*.01],[.07+i*.018,.13-i*.02,-.075+i*.012],.006,4,.4);
    }
    const strands=(color,count,low,front)=>{
      k.oval(color,-.036,.078,0,.122,.104,.118,null,O);
      for(let i=0;i<(close?count:Math.ceil(count/3));i++) {
        const a=i/(close?count:Math.ceil(count/3))*Math.PI*2, x=-.03+.115*Math.cos(a), z=.118*Math.sin(a);
        if(x>.05 && Math.abs(z)<front) continue;
        k.rod(color,[x*.6,.13,z*.7],[x*1.18,.0,z*1.12],.026,S,.9);
        k.rod(color,[x*1.18,.0,z*1.12],[x*1.2-.02,low-rand()*.09,z*1.25],.024,S,.12);
      }
    };
    if(walker) {
      cloth(VARIANT,()=>{
        // Corona de espino sobre el hueso.
        k.oval(bone,-.02,.085,.03,.112,.09,.09,null,O);
        for(let i=0;i<(close?9:4);i++) {
          const a=i*(close?.7:1.57), x=-.02+.12*Math.cos(a), z=.115*Math.sin(a);
          k.rod(thorn,[x,.1,z],[x*1.75,.21+rand()*.07,z*1.7],.019,S,.06);
        }
        k.cylinder(thorn,-.02,.1,0,.126,.026,[.08,0,.1],A);
      });
      cloth(VARIANT+1,()=>{
        // Vendas de hospital y un ojo tapado.
        for(let i=0;i<(close?3:2);i++) k.cylinder(0xd9cfb4,-.012,.07+i*.036,0,.131-i*.008,.036,[.14*(i-1),0,.1],A);
        k.rod(0xd9cfb4,[.1,.1,-.02],[.09,-.02,-.095],.032,S);
        if(close) k.oval(0x7a1f24,.112,.05,-.055,.022,.026,.026,null,7);
      });
      cloth(VARIANT+2,()=>veil(0x15111b,-.24));
      cloth(VARIANT+3,()=>strands(0x14131b,13,-.3,.03));
    } else if(howl) {
      veil(0x17121d,-.34);
      if(close) for(let i=0;i<5;i++) k.rod(0x9a7a3c,[-.06,.16,(i-2)*.04],[-.09,.27-.02*Math.abs(i-2),(i-2)*.066],.009,4,.5);
    } else if(runner) {
      for(let i=0;i<(close?7:3);i++) k.rod(0xe0b8a0,[.09,.1,(i-3)*.024],[-.1,.12,(i-3)*.03],.008,4);
    } else if(crawl) strands(0x1c1618,9,-.2,.08);
    else if(hurler || amalgam) {
      for(let i=0;i<(close?7:4);i++) {
        const z=(i/(close?6:3)-.5)*.2;
        k.rod(amalgam?bone:thorn,[-.02,.13,z],[-.09-rand()*.05,.27+rand()*.1,z*2.2],.026,S,.06);
      }
    } else if(acid) for(let i=0;i<3;i++) glow(eye,-.06-i*.03,.15-i*.03,(i-1)*.06,.03,.03,.03,1.1);
  }

  for(const s of [-1,1]) {
    const side=s===1?0:1;
    // Una pernera entera con bota y otra rota por la rodilla, con el pie descalzo.
    const torn=s===-1 && is('walker','spitter','screamer','climber','bloated','carrier','stalker','hurler');
    k.bone=3+side*2;
    if(crawl) {
      cloth(1,()=>k.loft(leg,[[-.3,.09,.094],[-.12,.108,.1],[.05,.1,.098]],A,null,[0,0,0],ragged(.09,1.05)));
      k.rod(gore,[0,-.24,0],[.01,-.36,0],.06,R,.6);
      k.rod(bone,[.01,-.3,0],[.02,-.43,.01*s],.03,R,.8);
    } else {
      cloth(legKind,()=>k.loft(leg,[[-.445,.078,.082,0,0,.72],[-.3,.098,.094],[-.12,.121,.106],[.05,.109,.1]],A));
      k.bone++;
      if(torn) {
        cloth(legKind,()=>k.loft(leg,[[-.14,.094,.094],[.04,.082,.084]],A,null,[0,0,0],ragged(.085,1.08)));
        k.loft(skin,[[-.4,.045,.045,0,0,.8],[-.2,.066,.062,-.01],[.0,.066,.066]],A);
        k.oval(skin,.045,-.418,0,.115,.045,.062,null,O);
        if(close) for(let i=-1;i<2;i++) k.oval(skin,.148,-.43,i*.034,.024,.02,.017,null,5);
      } else {
        cloth(suit?1:legKind,()=>k.loft(leg,[[-.34,.082,.08,0,0,.74],[-.15,.09,.087,-.01],[.037,.08,.08]],A));
        const boot=runner?0x7c2622:walker?0x2b211f:0x1d1a21;
        k.loft(boot,[[-.462,.15,.079,.052,0,.62],[-.4,.148,.082,.05],[-.345,.1,.082,.018],[-.27,.088,.086,0,0,1.14]],A);
              }
      if(close && !runner) k.oval(suit?0x23262f:bulky?0x322b3d:gore,.066,-.012,0,.034,.066,.06,null,7);
      if(suit) k.cylinder(0xa7a48e,0,-.2,0,.093,.04,null,A);
    }

    k.bone=7+side*2;
    const big=(hurler&&s===1)?1.75:(hurler)?.9:(amalgam&&s===1)?1.2:1;
    const ab=look.arm*big;
    const sleeve=!bare && !acid && !(hurler&&s===1);
    k.loft(suit||!sleeve&&bare?torsoColor:skin,[
      [-.33,.054*ab,.05*ab,0,0,.78],[-.17,.072*ab,.066*ab],[-.03,.094*ab,.089*ab],[.07,.066*ab,.064*ab,0,0,1.08],
    ],A);
    if(sleeve && !suit) cloth(topKind,()=>k.loft(coat,[
      [s===1&&!runner?-.16:-.27,.093*ab,.088*ab],[-.04,.108*ab,.102*ab],[.085,.076*ab,.078*ab,0,0,1.12],
    ],A,null,[0,0,0],ragged(.07,1.1)));
    if(suit) k.cylinder(0xa7a48e,0,-.17,0,.094*ab+.008,.036,null,A);

    k.bone++;
    const forearm=suit?coat:(hurler&&s===1)?0x6d7652:skin;
    k.loft(forearm,[
      [-.33,.042*ab,.04*ab,0,0,.82],[-.2,.066*ab,.06*ab],[-.085,.082*ab,.074*ab],[.05,.054*ab,.055*ab],
    ],A);
    if(bulky) k.cylinder(charger?0x3a1719:amalgam?0x5a1f49:0x2c2f42,0,-.25,0,.07*ab,.07,null,A);
    if(close && !suit && !bulky && s===-1) {
      k.oval(deep,.05*ab,-.15,.012,.026,.07,.034,null,7);
      k.rod(bone,[.063*ab,-.1,.012],[.056*ab,-.2,.012],.012,5);
    }
    if(charger) {
      k.box(0x3a2a2c,.08,-.17,s*.04,.09,.25,.18);
      k.rod(bone,[.1,-.1,s*.05],[.24,-.02,s*.08],.036,S,.06);
    }
    const fist=glove=>{
      k.oval(glove,.008,-.348,0,.05*ab,.062*ab**.5,.058*ab,null,O);
      const fingers=close?4:3;
      for(let f=0;f<fingers;f++) {
        const z=(f-(fingers-1)/2)*(close?.031:.04)*ab, end=-.435-.02*(f%2);
        k.rod(glove,[.0,-.37,z*.86],close?[.02,end,z*1.35]:[.05,end-.035,z*1.35],(close?.0165:.024)*ab**.7,S,close?.85:.2);
        if(close) k.rod(black,[.02,end,z*1.35],[.085,end-.085,z*1.4],(close?.0145:.02)*ab**.6,S,.08);
      }
      if(close) k.rod(glove,[.02,-.335,-.03*s*ab],[.082,-.385,-.052*s*ab],.018*ab**.7,5,.6);
    };
    if(amalgam && s===1) {
      k.oval(0x9a7a80,.02,-.37,0,.18,.17,.17,null,O);
      for(let i=0;i<(close?6:3);i++) {
        const t=i*tau3*(close?.5:1);
        k.rod(bone,[.02+.1*Math.cos(t),-.4,.1*Math.sin(t)],[.02+.24*Math.cos(t),-.47,.24*Math.sin(t)],.034,S,.05);
      }
    } else fist(suit?0x23262f:forearm);
    if(hurler && s===1) {
      glow(eye,.09,-.16,0,.05,.09,.052,1.2);
      // Arranca lápidas para lanzarlas.
      k.box(0x8b8a80,.08,-.58,.0,.13,.4,.32,[0,0,.12]);
      k.cylinder(0x8b8a80,.055,-.38,0,.16,.13,[0,0,1.69],close?12:6);
      k.box(0x3b3a38,.155,-.52,0,.012,.2,.035,[0,0,.12]);
      k.box(0x3b3a38,.153,-.49,0,.012,.035,.13,[0,0,.12]);
    }
  }
  mutantFeatures(k,type,w,eye,close);

  // Cabezas y manos se leen desde la vista táctica. Cada tipo fija su exageración.
  const geo=k.geometry(true), pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++) {
    const part=geo.attributes.part.getX(i);
    const head=part===2;
    const hand=(part===8 || part===10) && pos.getY(i)<-.33;
    const width=head?look.head:hand?look.hand/(1+.28*(look.arm-1)):part>=7?1.14:part>=3?1.2:1.04;
    const height=head?look.head:hand?1.3:1;
    pos.setXYZ(i,pos.getX(i)*width,pos.getY(i)*height+(head?.07:hand?.099:0),pos.getZ(i)*width);
  }
  return geo;
}

// El sabueso usa cuatro cadenas de dos articulaciones y una columna articulada.
function houndGeometry(close){
  const k=new MeshKit(),n=close?10:5,m=close?7:3;
  const {skin,coat,eye}=strains.hound;
  k.oval(skin,-.08,.0,0,.36,.17,.155,null,n);
  k.oval(coat,-.12,.075,0,.33,.13,.14,null,n);
  k.rod(skin,[-.38,.03,0],[-.62,.24,.04],.05,m,.6);
  k.rod(0x5a1a1e,[-.62,.24,.04],[-.74,.4,.09],.03,m,.1);
  k.bone=1;
  k.oval(skin,.05,.02,0,.35,.25,.225,null,n);
  k.oval(coat,.08,.135,0,.3,.16,.2,null,n);
  // Costillar al aire y crin de púas.
  for(const s of [-1,1]){
    k.oval(0x1c0a10,-.02,-.02,.165*s,.17,.13,.07,null,n);k.glow=1.1;k.oval(eye,-.01,-.01,.182*s,.11,.07,.05,null,n);k.glow=0;
    for(let i=0;i<(close?4:2);i++){
      const x=-.13+i*(close?.075:.14);
      k.rod(bone,[x,.09,.19*s],[x+.03,-.12,.19*s],.018,m,.5);
    }
  }
  for(let i=0;i<(close?5:3);i++){
    const x=-.2+i*(close?.12:.2);
    k.rod(bone,[x,.22,0],[x-.12,.42-.03*Math.abs(i-2),0],.042,m,.05);
  }
  k.rod(skin,[.22,.1,0],[.39,.15,0],.17,n,.85);
  k.bone=2;
  k.oval(bone,.0,.01,0,.2,.18,.175,null,n);
  k.oval(coat,-.06,.09,0,.18,.13,.17,null,n);
  k.oval(bone,.2,-.02,0,.18,.08,.09,null,n);
  k.oval(black,.21,-.095,0,.15,.04,.085,null,n);
  k.oval(skin,.16,-.17,0,.19,.042,.09,[0,0,-.24],n);
  k.oval(black,.365,.015,0,.035,.035,.045,null,m);
  for(const s of [-1,1]){
    k.rod(coat,[-.03,.14,.11*s],[-.13,.38,.17*s],.075,m,.06);
    k.oval(black,.11,.06,s*.115,.07,.062,.055,null,n);
    k.glow=2.6;k.oval(eye,.135,.062,s*.155,.022,.024,.02,null,n);k.glow=0;
    if(close)k.rod(skin,[.21,.115,.06*s],[.1,.15,.14*s],.024,6);
    for(let i=0;i<(close?4:2);i++){
      const x=.33-i*(close?.055:.1);
      k.rod(bone,[x,-.065,s*(.045+i*.012)],[x+.01,-.145,s*(.045+i*.012)],.015,4,.07);
      if(close)k.rod(bone,[x-.03,-.165-.012*(3-i),s*(.045+i*.012)],[x-.02,-.1-.012*(3-i),s*(.045+i*.012)],.013,4,.07);
    }
    for(const j of [3,7]){
      k.bone=j+(s===1?0:2);
      k.oval(skin,0,-.02,0,.12,.14,.085,null,n);
      k.rod(skin,[0,-.06,0],[0,-.24,0],.085,n,.6);
      k.bone++;
      k.rod(coat,[0,.02,0],[0,-.236,0],.052,m,.75);
      k.oval(coat,.035,-.24,0,.095,.045,.075,null,n);
      if(close)for(let c=-1;c<2;c++)k.rod(bone,[.1,-.245,c*.036],[.17,-.265,c*.042],.014,4,.1);
    }
    k.bone=2;
  }
  return k.geometry(true);
}
function mutantFeatures(k,type,w,eye,close){
  k.bone=1;
  const n=close?10:4,m=close?6:3;
  const iron=0x3a3a40,cloth=0xd9cfb4,thorn=0x17131a;
  const glow=(x,y,z,r,gain=1.1)=>{k.glow=gain;k.oval(eye,x,y,z,r,r,r,null,n);k.glow=0};
  if(type==='armored'||type==='warden'){
    const boss=type==='warden';
    // Escudo reglamentario arañado, o la puerta de un quirófano.
    k.box(0x14141a,.44,.25,.12,.05,.9,.64,[.09,0,.04]);
    k.box(boss?0xb9b7a2:0x2c3850,.462,.25,.12,.05,.82,.56,[.09,0,.04]);
    k.box(0x12161c,.497,.5,.14,.02,.15,.38,[.09,0,.04]);
    if(boss){
      k.box(0x8c141c,.515,.17,.11,.02,.36,.1);k.box(0x8c141c,.515,.17,.11,.02,.1,.36);
      if(close)for(let i=0;i<4;i++)k.rod(0x8c141c,[.52,.12-i*.02,-.04+i*.09],[.51,-.12-rand7(i)*.12,-.04+i*.09],.014,4,.3);
    }
    if(close)for(let j=0;j<2;j++)for(let i=0;i<4;i++)k.rod(j?0xc9c4b0:0x8c141c,[.505,.3-j*.24,.0+j*.16+i*.032],[.5,.1-j*.2-i*.02,-.06+j*.2+i*.034],.008,4,.3);
    for(const s of [-1,1])k.oval(boss?0xb9b7a2:0x222c42,0,.57,s*w*.194,.187,.12,.15,null,n);
    k.bone=2;
    if(boss){
      // Jaula de sujeción con la luz del quirófano dentro.
      for(let i=0;i<(close?10:6);i++){
        const a=i*Math.PI*2/(close?10:6),x=.01+.18*Math.cos(a),z=.17*Math.sin(a);
        k.rod(iron,[x,-.21,z],[x,.15,z],.011,m);
        k.rod(iron,[x,.15,z],[.01,.25,0],.011,m);
      }
      for(const y of [-.2,-.03,.15])k.cylinder(iron,.01,y,0,.187,.018,null,close?14:7);
      k.rod(iron,[.01,.25,0],[.01,.33,0],.022,m);
      glow(.01,.2,0,.045,2);
    }else{
      k.oval(0x1a2030,-.017,.085,0,.165,.13,.158,null,n);
      k.oval(0x0f1218,.09,.03,0,.075,.09,.115,null,n);
      for(const s of [-1,1])glow(.162,.03,s*.048,.019,2.8);
      if(close)for(const [y,z]of [[.1,-.06],[-.03,.08],[.08,.07]])k.rod(0xaebfc6,[.167,.03,-.01],[.15,y,z],.0045,4,.4);
    }
  }else if(type==='climber'){
    // Araña de fachada: brazos óseos que nacen de la espalda.
    for(const s of [-1,1])for(let i=0;i<(close?2:1);i++){
      const e=[-.3-.08*i,.78-.34*i,s*(.36+.05*i)];
      k.rod(0xbdb19e,[-.1,.5-.1*i,.08*s],e,.034,m,.7);
      k.rod(0xe9dcae,e,[.1-.12*i,.98-.52*i,s*(.62+.04*i)],.026,m,.05);
    }
    k.bone=2;
    for(let i=0;i<(close?4:2);i++)k.cylinder(cloth,-.012,.02+i*(close?.036:.08),0,.132-.004*i,.04,[.16*(i%2?1:-1),0,.12],n);
    for(const [y,z]of [[.075,.05],[.07,-.045],[.115,.01]])glow(.138,y,z,.013,3);
    talons(k,0xe9dcae,close);
  }else if(type==='stalker'){
    for(let i=0;i<(close?7:4);i++){
      const z=(i/(close?6:3)-.5)*.42;
      k.fabric=1;k.rod(0x1c182c,[-.09,.58,z*.7],[-.4-.07*(i%2),-.38-.12*(i%3),z*1.6],.07,m,.08);k.fabric=0;
    }
    talons(k,0xb9a8e0,close);
  }else if(type==='plague'){
    k.fabric=1;
    k.loft(0x15191a,[[-.6,.3,.33,-.04,0,.6],[-.1,.2,.23],[.3,.19,.24],[.56,.13,.17]],close?12:5,null,[-.03,0,0],(p,j,i)=>{
      if(!j)p.y-=i%2?.12:0;
      if(p.x>.05)p.x=.05;
      return 1;
    });
    k.fabric=0;
    // Incensario que derrama el miasma.
    k.bone=8;
    k.rod(0x9a7a3c,[.03,-.4,0],[.05,-.68,0],.008,3);
    k.oval(0x9a7a3c,.05,-.75,0,.075,.085,.075,null,n);
    glow(.05,.75*-1,0,.066,1.8);
    k.cylinder(0x9a7a3c,.05,-.75,0,.08,.02,null,n);
    k.bone=1;
    for(const [x,z]of [[-.12,.16],[-.16,-.14]])glow(x,.6,z,.07,.9);
  }else if(type==='bloated'){
    // Ahogado: vientre tirante a punto de abrirse.
    k.oval(0x9aa98e,.016,.24,0,.38,.36,.27*w,null,close?16:7);
    k.oval(0x16100f,.31,.25,.02,.09,.25,.035,[.2,0,0],n);
    k.glow=1.3;k.oval(eye,.34,.25,.02,.062,.2,.02,[.2,0,0],n);k.glow=0;
    if(close)for(let i=0;i<6;i++)k.rod(thorn,[.385-.03*Math.abs(i-2.5),.42-i*.066,-.05],[.385-.03*Math.abs(i-2.5),.4-i*.066,.08],.008,4);
    for(let j=0;j<(close?8:4);j++){
      const a=j*2.39+1.2,y=.1+.05*j;
      k.oval(0x7d8c76,Math.cos(a)*.33-.05,y,Math.sin(a)*.3*w,.075,.07,.075,null,close?7:4);
      if(j%2)glow(Math.cos(a)*.37-.05,y+.02,Math.sin(a)*.34*w,.035,.9);
    }
    // Algas.
    k.bone=2;
    for(let i=0;i<(close?7:3);i++)k.rod(0x24402f,[-.04,.15,(i/(close?6:2)-.5)*.16],[-.12+.03*(i%3),-.2-.05*(i%2),(i/(close?6:2)-.5)*.34],.024,m,.2);
  }else if(type==='carrier'){
    // Nido: sacos translúcidos con algo dentro.
    for(let j=0;j<(close?9:5);j++){
      const a=1.5+j*.55*(close?1:1.8),y=.18+.055*(j%4)+.12*(j%2),r=.085+.03*(j%3);
      const x=-.06+Math.cos(a)*.22,z=Math.sin(a)*.25*w;
      k.glow=.42;k.oval(eye,x,y+.1,z,r,r*1.25,r,null,close?9:4);k.glow=0;
      if(close)k.oval(0x24101a,x+r*.72,y+.09,z,r*.4,r*.7,r*.42,[0,0,.4],7);
    }
    k.bone=2;
    k.oval(0x24101a,-.03,.1,0,.12,.09,.115,null,n);
    for(let i=0;i<(close?4:2);i++)glow(-.05-.03*i,.17-.02*i,(i-1.5)*.05,.035,.8);
  }else if(type==='demolisher'||type==='digger'||type==='docker'){
    const boss=type==='docker';
    if(type!=='digger')for(const y of [.22,.42])k.cylinder(0xb8a45a,.0,y,0,.2+.02*w,.04,null,n);
    k.bone=2;
    if(boss){
      // Sueste de marinero cubierto de percebes.
      k.loft(0x5c4a1e,[[.03,.27,.23,-.05,0,.7],[.07,.17,.165,-.01],[.17,.13,.13,-.015],[.21,.04,.04]],close?14:6);
      if(close)for(let i=0;i<9;i++)k.cylinder(0x9a9480,-.02+.12*Math.cos(i*2.1),.13+.015*(i%3),.12*Math.sin(i*2.1),.022,.04,[Math.sin(i*2.1),0,-Math.cos(i*2.1)],6,.5);
    }else{
      k.oval(type==='digger'?0x6b5a3a:0xa8761c,-.02,.1,0,.158,.115,.15,null,n);
      k.cylinder(type==='digger'?0x6b5a3a:0xa8761c,-.0,.085,0,type==='digger'?.24:.19,.02,null,n);
      if(type==='digger')glow(.15,.13,0,.04,2.6);
    }
    k.bone=8;
    if(boss){
      // Gancho de grúa y cadena.
      for(let i=0;i<(close?6:3);i++)k.oval(iron,.03,-.4-i*(close?.07:.14),0,.035,close?.05:.08,.02,[0,i%2*1.57,0],close?7:4);
      const p=[[.03,-.82,0],[.03,-1.0,0],[.16,-1.12,0],[.3,-1.04,0],[.32,-.9,0]];
      for(let i=1;i<p.length;i++)k.rod(0x8a8f96,p[i-1],p[i],.052-(i-1)*.007,m,i===4?.05:.9);
    }else if(type==='digger'){
      k.rod(0x4d3626,[-.3,-.33,0],[.42,-.33,0],.026,m);
      k.rod(iron,[.4,-.33,0],[.34,-.72,0],.04,m,.05);
      k.rod(iron,[.4,-.33,0],[.34,.06,0],.04,m,.05);
      // Farol de sepulturero.
      k.bone=10;
      k.box(iron,.03,-.62,0,.1,.02,.1);k.box(iron,.03,-.44,0,.1,.02,.1);
      glow(.03,-.53,0,.052,2.4);
      if(close)for(const s of [-1,1])for(const t of [-1,1])k.rod(iron,[.03+.045*s,-.62,.045*t],[.03+.045*s,-.44,.045*t],.006,4);
    }else{
      k.rod(0x4d3626,[-.3,-.33,0],[.4,-.33,0],.034,m);
      k.box(0x5f6068,.42,-.33,0,.2,.44,.22);
      k.box(0x6b1a1c,.42,-.53,0,.205,.06,.225);
    }
  }else if(type==='colonel'){
    // Capa, charreteras y una corona de bayonetas.
    k.fabric=1;
    k.loft(0x4a1118,[[-.62,.34,.42,-.1,0,.55],[-.1,.24,.36,-.06],[.4,.2,.36,-.03],[.62,.13,.22]],close?14:6,null,[-.04,0,0],(p,j,i)=>{
      if(!j)p.y-=i%2?.14:0;
      if(p.x>.0)p.x=.0;
      return i%3?1:.8;
    });
    k.fabric=0;
    for(const s of [-1,1]){
      k.oval(0xa07a2c,0,.63,s*.36,.17,.06,.17,null,n);
      if(close)for(let j=-2;j<3;j++)k.rod(0xa07a2c,[j*.05,.61,s*.5],[j*.055,.47,s*.54],.018,4,.6);
      for(let i=0;i<(close?3:1);i++)k.oval(0xd8cfa4,.2,.5-i*.1,s*.15,.03,.04,.035,null,close?7:4);
    }
    for(let j=0;j<4;j++)k.box(j%2?0x8c141c:0xa07a2c,.17,.4,.05+.045*j,.03,.09,.034);
    k.bone=2;
    k.cylinder(0x232a1e,-.018,.15,0,.16,.1,null,close?14:7,1.3);
    k.cylinder(0x0f1014,.02,.105,0,.18,.022,[0,0,-.12],close?14:7);
    glow(.182,.165,0,.026,2.6);
    for(let i=0;i<(close?9:5);i++){
      const a=(i/(close?8:4)-.5)*3.6+Math.PI;
      const x=-.02+.18*Math.cos(a),z=.18*Math.sin(a);
      k.rod(0x9aa0a4,[x,.17,z],[x*1.5,.42+.06*(i%2),z*1.5],.02,4,.05);
    }
    for(const arm of [8,10]){
      k.bone=arm;k.oval(0x8a7a66,.02,-.22,0,.15,.23,.145,null,n);
      for(let i=-1;i<=1;i++)k.rod(0xe9dcae,[.04,-.29,i*.083],[.17,-.58,i*.115],.045,m,.05);
    }
  }
}
const rand7=i=>((i*37)%11)/11;
function talons(k,color,close){
  for(const s of [-1,1]){
    k.bone=s>0?8:10;
    for(let j=-1;j<2;j++)k.rod(color,[.02,-.4,j*.035],[.17,-.62,j*.08],.022,close?6:3,.05);
  }
}
