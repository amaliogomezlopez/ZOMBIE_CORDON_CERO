import { MeshKit, seeded } from './meshKit.js';

// Local forward +X. The same landmarks, colours and rig drive both detail levels.
export const strains = {
  walker:   {skin:0xbfbe81, coat:0x779dcc, leg:0x534450, eye:0xffce34, lean:.49, reach:.48, width:1.09, gait:.51},
  runner:   {skin:0xcb9081, coat:0xb33423, leg:0x392c34, eye:0xff6935, lean:.60, reach:.41, width:.91, gait:.85},
  brute:    {skin:0x89949a, coat:0x443d36, leg:0x343b47, eye:0xffb32a, lean:.39, reach:.34, width:1.52, gait:.38},
  hazmat:   {skin:0x393834, coat:0xf3ae22, leg:0xe79814, eye:0xffef99, lean:.22, reach:.73, width:1.08, gait:.43},
  spitter:  {skin:0xa6b573, coat:0x4d6350, leg:0x343e38, eye:0xb8ff33, lean:.57, reach:.57, width:1.08, gait:.46},
  crawler:  {skin:0xb29283, coat:0x9a6547, leg:0x463d3c, eye:0xff9858, lean:1.31, reach:.63, width:1.04, gait:.22},
  screamer: {skin:0xc2a2a4, coat:0x86263e, leg:0x332732, eye:0xff2657, lean:.09, reach:.12, width:.9, gait:.52},
  charger:  {skin:0x8f5b4e, coat:0x5c2b22, leg:0x2f252b, eye:0xff5a26, lean:.72, reach:.56, width:1.56, gait:.62},
  hurler:   {skin:0x8c9e5c, coat:0x4b5732, leg:0x2f3629, eye:0xd9ff66, lean:.44, reach:.25, width:1.18, gait:.42},
  amalgam:  {skin:0x8c5674, coat:0x4d1d3c, leg:0x2c1b29, eye:0xff2f6d, lean:.28, reach:.42, width:1.72, gait:.30},
  rat:      {skin:0x4a3529, coat:0x36241b, leg:0x7e544f, eye:0xff3b2f, lean:1.38, reach:.35, width:.48, gait:.95},
  armored:  {skin:0x9ca6a8, coat:0x304776, leg:0x202c44, eye:0x83f6ff, lean:.2, reach:.31, width:1.26, gait:.36},
  climber:  {skin:0xafb281, coat:0xe37b30, leg:0x5c4235, eye:0xffed63, lean:.63, reach:.77, width:.87, gait:.82},
  bloated:  {skin:0xc2bf69, coat:0x8b9b42, leg:0x574732, eye:0xceff55, lean:.25, reach:.25, width:1.52, gait:.37},
  digger:   {skin:0xab9577, coat:0x925432, leg:0x413b32, eye:0xffcc34, lean:.61, reach:.47, width:1.12, gait:.64},
  hound:    {skin:0x925138, coat:0x4f3125, leg:0x815042, eye:0xff4764, lean:1.45, reach:.34, width:.77, gait:.96},
  stalker:  {skin:0x9086be, coat:0x3e4263, leg:0x211d37, eye:0xdd85ff, lean:.54, reach:.7, width:.85, gait:.7},
  plague:   {skin:0x598968, coat:0x208b80, leg:0x2d595b, eye:0x6fff73, lean:.46, reach:.39, width:1.05, gait:.43},
  demolisher:{skin:0x829397, coat:0xdc6022, leg:0x483a3a, eye:0xffb837, lean:.32, reach:.48, width:1.41, gait:.42},
  carrier:  {skin:0xc79ab0, coat:0x944c78, leg:0x542744, eye:0xff6fa9, lean:.56, reach:.45, width:1.25, gait:.54},
  warden:   {skin:0x8bb7b4, coat:0xd9e6d1, leg:0x287a7b, eye:0x21fbff, lean:.17, reach:.49, width:1.62, gait:.38},
  docker:   {skin:0xc29067, coat:0xf39624, leg:0x243b57, eye:0xffdc4f, lean:.43, reach:.52, width:1.74, gait:.36},
  colonel:  {skin:0xb7837b, coat:0x465736, leg:0x222b2c, eye:0xff2f3c, lean:.3, reach:.47, width:1.8, gait:.43},
};

const black=0x171821, blood=0x72151b, scab=0x40161a, bone=0xe6dbad, rubber=0x292831;

function ratGeometry(close) {
  const { skin, coat, leg, eye } = strains.rat;
  const k = new MeshKit(), rand = seeded(2099);
  const tailCol = 0x8a5b58, earIn = 0x995854, furDark = 0x261a14, fang = 0xd92626;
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

export function infectedGeometry(type,close) {
  if (type === 'rat') return ratGeometry(close);
  if (type === 'hound') return houndGeometry(close);
  const {skin,coat,leg,eye,width:w}=strains[type];
  const brute=type==='brute', runner=type==='runner', suit=type==='hazmat', acid=type==='spitter';
  const howl=type==='screamer', crawl=type==='crawler';
  const charger=type==='charger', hurler=type==='hurler', amalgam=type==='amalgam';
  const k=new MeshKit(), rand=seeded(1914+type.length);
  const N=close?8:5, A=close?6:4;
  const R=close?5:3, S=close?4:3;
  const stain = (p,j,i) => {
    if(j===0) p.y-=.036*(i%3);
    return .67+rand()*.45;
  };
  const bicep=amalgam?1.62:charger?1.52:brute?1.57:suit?1.24:w>1.3?1.42:1;
  const luminous=(color,x,y,z,rx,ry,rz,gain=2)=>{
    k.glow=gain; k.oval(color,x,y,z,rx,ry,rz,null,close?6:4); k.glow=0;
  };

  // Waist, ragged clothes, shoulders, neck.
  k.bone=0;
  k.loft(leg,close?[[-.105,.105,.142*w],[.04,.13,.171*w],[.135,.112,.14*w]]:[[-.105,.105,.142*w],[.135,.124,.158*w]],N);
  k.bone=1;
  k.fabric=1;
  const top = (brute || amalgam) ? skin : coat;
  k.loft(top,close?[
    [.025,.139,.174*w,0,0,.7],[.17,.116,.147*w],[.32,.14,.181*w,.003],
    [.46,(brute||charger||amalgam)?.202:.153,.222*w,.01],[.553,.121,.22*w,0,0,1.18],[.612,.083,.089,.024,0,.7],
  ]:[
    [.025,.139,.174*w,0,0,.7],[.24,.128,.164*w,.002],
    [.46,(brute||charger||amalgam)?.202:.153,.222*w,.01],[.612,.083,.089,.024,0,.7],
  ],N,null,[0,0,0],stain);
  k.fabric=0;
  k.loft(skin,close?[[.54,.087,.084],[.69,.073,.069,.069],[.74,.07,.07,.074]]:[[.54,.087,.084],[.74,.07,.07,.074]],A);
  if(close) {
    k.loft(suit?rubber:0x393334,[[-.001,.139,.177*w],[.049,.14,.178*w]],N);
    k.box(0x88785e,.141,.02,0,.021,.048,.077);
    if(!brute && !suit && !charger && !amalgam) {
      // Split collar, torn opening and dried blood at the sternum.
      for(const s of [-1,1]) {
        k.rod(coat,[.103,.595,.091*s],[.159,.402,.022*s],.041,4,.25);
        k.rod(scab,[.142,.497,.046*s],[.147,.336,.068*s],.028,4,.22);
      }
      k.oval(blood,.15,.45,.001,.02,.081,.034,[0,0,.04],5);
      k.rod(blood,[.151,.427,0],[.12,.191,.049],.019,4,.31);
    }
    for(let i=0;i<8;i++) {
      const t=rand()*6.28, y=.225+rand()*.304;
      k.oval(i%3?scab:blood,.01+.144*Math.cos(t),y,.192*w*Math.sin(t),.007+rand()*.015,.005+rand()*.029,.018,null,4);
    }
  }

  if(brute) {
    // Broken riot armour with a single massive pauldron and a torn webbing strap.
    for(const s of [-1,1]) {
      if(close) k.oval(skin,.127,.455,s*.137,.099,.111,.169,[.11*s,0,0],A);
      k.oval(skin,-.058,.539,s*.18,.122,.111,.18,[.31*s,0,0],A);
    }
    k.rod(rubber,[.115,.607,-.196],[.152,.035,.16],.055,R);
    k.rod(0x544943,[-.14,.596,-.213],[-.141,.053,.166],.061,R);
    k.oval(0x475568,.002,.541,-.334,.183,.148,.154,[.32,0,0],A);
    k.rod(0xd68424,[.137,.612,-.394],[.157,.517,-.419],.029,R);
    if(close) {
      for(let i=0;i<4;i++) {
        k.rod(0xa73529,[.22,.49,.038+i*.031],[.198,.404,.119+i*.026],.009,4,.35);
        k.rod(bone,[-.06,.632,-.37+i*.08],[-.1,.765+rand()*.09,-.4+i*.08],.04,4,.04);
      }
      for(let i=0;i<3;i++) k.box(0x5d5e51,.118,.074,.054+i*.067,.085,.131,.058);
    }
  } else if(charger) {
    // Wide sloped crimson-brown armoured shoulders and a spiked forward battering hump.
    k.oval(0x4a1f19,-.06,.59,0,.22,.18,.31,[0,0,.38],close?6:4);
    k.box(0x3a1c1a,.12,.49,0,.17,.16,.34,[0,0,.32]);
    for(const s of [-1,1]) {
      k.oval(0x632d22,.02,.54,s*.29,.19,.13,.16,[.22*s,0,-.28],close?6:4);
      k.rod(bone,[.09,.62,s*.26],[.26,.74,s*.31],.044,R,.08);
      if(close) {
        k.oval(skin,.11,.42,s*.16,.09,.095,.15,null,4);
        k.rod(0x2c1c20,[.16,.58,s*.34],[-.08,.56,s*.39],.026,4);
        k.rod(bone,[-.05,.70,s*.14],[.07,.86,s*.18],.034,4,.05);
        k.rod(bone,[-.14,.62,s*.11],[-.16,.79,s*.14],.03,4,.05);
        luminous(eye,.16,.52,s*.14,.02,.018,.045,1.4);
      }
    }
    luminous(eye,.19,.56,0,.028,.025,.09,1.2);
    if(close) {
      k.rod(bone,[-.02,.76,0],[.14,.92,0],.038,4,.04);
      for(let i=-1;i<=1;i++) k.box(0x2c1b1d,.18,.32,i*.1,.04,.16,.06,[0,0,.14]);
    }
  } else if(hurler) {
    // Asymmetric bulky olive mutant with a swollen toxic throwing sac on the right shoulder.
    k.oval(0x6b7c37,.02,.54,.24,.175,.16,.18,null,close?6:4);
    luminous(eye,.05,.62,.29,.088,.078,.092,1.2);
    k.oval(0x55642e,-.14,.44,.14,.16,.17,.17,null,close?6:4);
    luminous(eye,-.19,.49,.21,.068,.062,.07,1.0);
    if(close) {
      k.oval(0x51602a,.08,.48,-.16,.095,.09,.1,null,4);
      k.rod(0x9fc843,[.11,.52,.17],[.16,.34,.04],.024,4,.4);
      k.rod(0x9fc843,[-.06,.59,.22],[.11,.66,.12],.02,4,.5);
      k.oval(0xd9ff66,-.11,.55,.29,.03,.028,.032,null,4);
      k.oval(0xd9ff66,.14,.56,.32,.026,.024,.028,null,4);
    }
  } else if(amalgam) {
    // Towering fused colossus with extra shoulder torsos/heads, rib spikes, and glowing core veins.
    for(const s of [-1,1]) {
      k.oval(0x63284d,-.02,.54,s*.29,.17,.15,.16,[.22*s,0,0],close?6:4);
      // Fused extra head perched on each shoulder.
      k.oval(skin,.08,.71,s*.31,.095,.09,.088,[.18*s,s*.22,0],close?6:4);
      luminous(eye,.16,.72,s*.29,.016,.016,.03,2.2);
      if(close) {
        k.oval(blood,.14,.65,s*.31,.025,.032,.042,null,4);
        luminous(eye,.16,.72,s*.36,.013,.014,.022,2.2);
        k.rod(bone,[.06,.48,s*.16],[.23,.44,s*.28],.028,4,.15);
        k.rod(bone,[.05,.36,s*.15],[.22,.33,s*.26],.026,4,.15);
        k.rod(bone,[-.11,.60,s*.19],[-.21,.81,s*.27],.034,4,.06);
      }
    }
    // Rib-like dorsal spikes & glowing magenta core veins.
    k.rod(bone,[-.12,.58,0],[-.24,.84,0],.038,R,.05);
    luminous(eye,.19,.41,0,.042,.15,.046,1.6);
    if(close) {
      k.rod(eye,[.19,.52,0],[.21,.22,0],.022,4,.5);
      k.rod(eye,[.18,.44,.04],[.19,.31,.16],.017,4,.35);
      k.rod(eye,[.18,.44,-.04],[.19,.31,-.16],.017,4,.35);
      k.oval(0x3a142d,-.14,.42,0,.17,.22,.23,null,5);
    }
  } else if(suit) {
    k.box(black,-.163,.347,0,.134,.4,.325);
    for(const s of [-1,1]) {
      k.cylinder(0x818b80,-.223,.365,.083*s,.069,.385,null,close?A:3);
      k.cylinder(black,-.223,.358,.083*s,.073,.07,null,close?A:3);
      k.rod(black,[-.074,.566,.15*s],[.097,.534,.142*s],.031,R);
      if(close) {
        k.rod(black,[.097,.534,.142*s],[.12,.13,.08*s],.031,4);
        k.rod(0xe4dd9e,[.134,.436,.116*s],[.125,.32,.101*s],.022,4);
        k.oval(rubber,-.223,.551,.083*s,.069,.064,.069,null,5);
      }
    }
    k.rod(rubber,[.126,.559,0],[.13,.061,0],.011,S);
    k.box(rubber,.155,.413,-.07,.022,.101,.092);
    if(close) k.box(0xffcc37,.169,.413,-.07,.011,.052,.052,[.785,0,0]);
  } else if(acid) {
    k.oval(0x747840,-.116,.47,0,.224,.252,.24,null,N);
    const bulbs=[[-.273,.54,.093,.132],[-.218,.61,-.105,.117],[-.238,.346,-.065,.104],[-.086,.558,.193,.097],[-.11,.428,-.22,.09],[.127,.562,.117,.086]];
    for(const [x,y,z,r] of bulbs) {
      if(close) k.oval(0x5c792c,x,y,z,r*1.07,r*1.15,r*1.07,null,A);
      luminous(eye,x*(close?1.17:1.08),y+.019,z*(close?1.19:1.08),r*.95,r*1.05,r*.95,.72);
      if(close) {
        k.glow=.55; k.oval(0xdfff72,x-.06,y+rand()*.074,z+rand()*.075,.024,.021,.023,null,4); k.glow=0;
      }
    }
    k.oval(0x9fc843,.117,.59,0,.126,.136,.128,null,N);
  } else if(howl) {
    // Flared, ruptured vocal folds open on either side of the neck.
    for(const s of [-1,1]) for(let i=0;i<(close?3:2);i++) {
      const z=s*(.12+i*.048);
      k.rod(blood,[.051,.503,.046*s],[.044-i*.052,.836-.058*i,z],.052,R,.04);
      k.rod(eye,[.091,.506,.053*s],[.076-i*.052,.786-.058*i,z],.019,S,.07);
    }
    luminous(eye,.143,.574,0,.048,.109,.071,1.3);
    for(let i=(close?-2:-1);i<(close?3:2);i++) k.rod(coat,[-.124,.137,i*.074],[-.209,-.164-rand()*.171,i*.096],.058,S,.3);
  } else if(runner) {
    k.rod(0xe7d2a7,[.162,.446,-.075],[.158,.464,.089],.024,S);
    k.rod(0xe7d2a7,[-.127,.486,-.129],[-.128,.49,.129],.029,S);
  } else if(close) {
    k.rod(0x353c3b,[.162,.495,.033],[.133,.118,-.048],.027,4,.78);
    k.box(0xb7b298,.152,.396,-.071,.019,.082,.064,[-.18,0,0]);
  }

  // Distinct faces, rather than a marker floating above each enemy.
  k.bone=2;
  if(suit) {
    k.oval(coat,-.029,.006,0,.168,.192,.153,null,N);
    k.oval(black,.074,.006,0,.113,.155,.145,null,N);
    k.oval(0x243e46,.124,.038,0,.078,.084,.126,null,N);
    k.rod(0x899c91,[.177,.079,-.078],[.198,.077,.034],.009,S,.24);
    for(const s of [-1,1]) {
      luminous(eye,.198,.022,.046*s,.009,.011,.022);
      k.cylinder(0x333434,.163,-.081,.068*s,.052,.087,[0,-.55*s,-1.57],close?6:4);
      if(close) k.cylinder(0x9a4a25,.192,-.081,.085*s,.054,.021,[0,-.55*s,-1.57],6);
    }
    if(close) {
      k.rod(rubber,[.148,-.105,-.069],[.205,-.239,-.169],.022,4);
      k.rod(rubber,[.205,-.239,-.169],[-.138,-.203,-.189],.021,4);
    }
  } else {
    k.loft(skin,close?[
      [-.113,.069,.068,.017,0,.55],[-.045,.111,.092,.008],
      [.014,.113,.102,0,0,.71],[.069,.121,.106,-.011],[.121,.089,.081,-.022],[.145,.04,.044,-.023],
    ]:[
      [-.113,.069,.068,.017,0,.55],[.014,.113,.102,0,0,.71],
      [.095,.109,.096,-.015],[.145,.04,.044,-.023],
    ],N);
    const jaw=howl?.169:acid?.133:.113;
    if(close) k.oval(scab,.109,-jaw*.67,0,.032,jaw*.56,.058,null,A);
    k.oval(black,.136,-jaw*.7,0,.013,jaw*.43,.043,null,A);
    k.oval(blood,.092,-jaw,0,.054,.031,.064,null,A);
    for(const s of [-1,1]) {
      k.box(0x392729,.098,.012,s*.049,.052,.064,.086,[-s*.22,0,0]);
      luminous(eye,.122,.007,s*.047,.01,.011,.021,3);
      if(close) {
        k.rod(skin,[.113,.033,.019*s],[.077,.058,.094*s],.019,4,.83);
        k.oval(skin,.08,-.028,.069*s,.032,.029,.036,[.45*s,0,0],5);
        k.oval(skin,-.018,-.012,.102*s,.022,.039,.019,null,5);
        k.rod(0x794740,[.092,-.041,.066*s],[.091,-jaw,.045*s],.015,4,.5);
        for(let i=0;i<3;i++) {
          const z=s*(.007+i*.014);
          k.box(bone,.144,-.044,z,.009,.013+rand()*.012,.011);
          if(howl || i!==1) k.box(0xc9b891,.141,-jaw+.025,z,.009,.013+rand()*.009,.011);
        }
      }
    }
    if(close) {
      k.rod(skin,[.117,-.027,0],[.107,.023,0],.019,4,.5);
      k.rod(blood,[.102,.088,-.049],[.071,.016,-.087],.012,4,.37);
      k.rod(blood,[.114,-.065,.046],[.077,-jaw-.062,.033],.014,4,.18);
    }
    if(runner || howl || type==='walker') {
      const hair=runner?0x622816:howl?0x30202c:0x474037;
      k.oval(hair,-.056,.086,0,.105,.082,.103,null,A);
      for(let i=0;i<(close?8:2);i++) {
        const s=(i%2?-1:1)*rand()*.101;
        k.rod(hair,[.027,.1,s*.75],[-.166-rand()*.045,runner?.17+rand()*.09:howl?-.228+rand()*.12:.024,s],.029,S,.09);
      }
    } else if(brute) {
      k.oval(0x374151,-.015,.082,0,.15,.113,.139,null,A);
      k.box(0x171e29,.116,.066,0,.097,.022,.223);
    } else if(charger) {
      // Sloped horned battering helmet.
      k.oval(0x47231e,.01,.085,0,.148,.112,.146,[0,0,.22],A);
      k.box(0x281414,.13,.042,0,.095,.058,.205,[0,0,.26]);
      for(const s of [-1,1]) k.rod(bone,[.07,.09,s*.11],[.24,.18,s*.17],.032,R,.08);
    } else if(hurler) {
      k.oval(0x52612b,-.03,.085,0,.122,.092,.118,null,A);
      luminous(eye,.12,-.075,.04,.024,.032,.03,1.2);
    } else if(amalgam) {
      // Fused twin crown & jagged bone crest.
      k.oval(0x532240,-.02,.095,0,.14,.105,.155,null,A);
      luminous(eye,.11,.085,0,.028,.02,.042,2.2);
      for(const s of [-1,1]) k.rod(bone,[.02,.13,s*.08],[-.09,.25,s*.13],.026,R,.06);
    } else if(acid) luminous(eye,.151,-.099,0,.018,.032,.036,1);
  }

  for(const s of [-1,1]) {
    const side=s===1?0:1;
    const glove=suit?rubber:skin;
    const armScale=(hurler && s===1)?1.62:(hurler && s===-1)?0.86:(amalgam && s===1)?1.32:(amalgam && s===-1)?1.10:1;
    const ab=bicep*armScale;
    k.bone=3+side*2;
    k.fabric=1;
    k.loft(leg,close?[[-.445,.072,.076,0,0,.6],[-.331,.092,.087],[-.14,.113,.096],[.049,.105,.096]]:[[-.445,.072,.076,0,0,.6],[-.18,.109,.094],[.049,.105,.096]],A);
    k.fabric=0;
    k.bone++;
    k.loft(leg,close?[[-.397,.062,.059],[-.28,.074,.072],[-.118,.083,.084,-.014],[.037,.075,.075]]:[[-.397,.062,.059],[-.15,.081,.081,-.01],[.037,.075,.075]],A);
    k.oval(suit?black:brute||charger?rubber:amalgam?0x3a182e:scab,.062,-.01,0,.033,.075,.062,null,A);
    const boot=runner?0x853028:rubber;
    k.loft(boot,close?[[-.46,.144,.069,.054],[-.39,.135,.071,.05],[-.342,.081,.069],[-.282,.079,.075]]:[[-.46,.144,.069,.054],[-.38,.121,.07,.044],[-.282,.079,.075]],A);
    if(close) {
      k.box(black,.051,-.463,0,.255,.022,.13);
      k.rod(leg,[.037,-.245,.048*s],[.062,-.214,-.054*s],.018,4);
      if(suit || runner) k.cylinder(suit?0xf9df81:0xd9d8bd,0,-.227,0,.081,.038,null,A);
    }

    k.bone=7+side*2;
    const cloth=suit || (!brute && !acid && !charger && !amalgam && !(hurler && s===1) && (s===1 || runner || howl));
    const armColor=cloth?coat:skin;
    k.fabric=cloth?1:0;
    k.loft(armColor,close?[
      [-.319,.061*ab,.055*ab,0,0,.68],[-.166,.081*ab,.072*ab],
      [-.031,.094*ab,.086*ab],[.061,.059*ab,.059*ab],
    ]:[
      [-.319,.061*ab,.055*ab,0,0,.68],[-.11,.089*ab,.08*ab],[.061,.059*ab,.059*ab],
    ],A,null,[0,0,0],(p,j,i)=>{ if(!j && !suit) p.y+=i%2*.039; return .73+rand()*.46; });
    k.fabric=0;
    if(cloth && !suit) k.cylinder(0xa95a44,0,-.273,0,.067,.053,null,close?A:3);
    if(suit || runner) k.cylinder(suit?rubber:0xf3d7ab,0,-.157,0,.085*ab,.047,null,close?A:3);
    k.bone++;
    k.loft(suit?coat:(hurler && s===1)?0x8ba842:skin,close?[
      [-.309,.045*ab,.04*ab,0,0,.65],[-.17,.063*ab,.055*ab],
      [-.078,.073*ab,.068*ab],[.057,.05*ab,.054*ab],
    ]:[
      [-.309,.045*ab,.04*ab,0,0,.65],[-.11,.069*ab,.063*ab],[.057,.05*ab,.054*ab],
    ],A);
    if(brute || charger || amalgam || suit || close) {
      k.cylinder(brute || suit ? rubber : charger ? 0x3b1e1c : amalgam ? 0x3c162e : blood,0,-.241,0,.059*ab,(brute||charger||amalgam)?.135:.043,null,close?A:3);
    }
    if(charger) {
      // Heavy armoured ramming vambrace plate.
      k.box(0x4c241d,.06,-.18,s*.04,.07,.24,.15);
      if(close) {
        k.box(0x281515,.09,-.19,s*.04,.03,.19,.12);
        k.rod(bone,[.08,-.12,s*.05],[.17,-.06,s*.08],.022,4,.08);
      }
    }
    if(hurler && s===1) {
      // Glowing toxic veins + jagged rock/chunk held in right hand.
      luminous(eye,.05,-.17,0,.042,.085,.046,1.3);
      k.oval(0x63665d,.04,-.39,0,.155,.142,.132,[.4,.2,.3],close?6:4);
      k.box(0x4b4f47,.09,-.44,.04,.13,.11,.12,[.3,.6,.2]);
      if(close) luminous(eye,.09,-.37,.08,.045,.04,.042,1.1);
    }
    if(amalgam && s===1) {
      // Massive spiked club fist.
      k.oval(0x521d3d,.02,-.35,0,.115*ab,.13*ab,.105*ab,null,close?6:4);
      if(close) {
        k.rod(bone,[.08,-.31,.04],[.19,-.26,.09],.026,4,.08);
        k.rod(bone,[.08,-.39,-.04],[.19,-.42,-.09],.026,4,.08);
      }
    }
    k.oval(glove,.006,-.332,0,.046*ab,.086*ab,.056*ab,null,A);
    if(close) {
      k.rod(glove,[.024,-.319,0],[.078,-.368,-.047*s],.023,4,.53);
      for(let f=-1;f<=1;f++) {
        const z=f*.033*ab, end=-.435-rand()*.041;
        k.rod(glove,[0,-.376,z],[.003,end,z*1.34],.015*ab,4,.76);
        k.rod(suit?black:blood,[.003,end,z*1.34],[.042,end-.028,z*1.28],.011*ab,4,.29);
      }
    }
  }
  mutantFeatures(k,type,w,eye,close);
  // Enlarge the face and extremities for readable silhouettes in tactical view.
  const geo=k.geometry(true), pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++) {
    const part=geo.attributes.part.getX(i);
    const head=part===2;
    const hand=(part===8 || part===10) && pos.getY(i)<-.31;
    const width=head?(suit?1.27:1.48):hand?1.42:part>=7?1.12:part>=3?1.18:1.04;
    const height=head?width:hand?1.22:1;
    pos.setXYZ(i,pos.getX(i)*width,pos.getY(i)*height+(head?.045:hand?.062:0),pos.getZ(i)*width);
  }
  return geo;
}

// El sabueso usa cuatro cadenas de dos articulaciones y una columna articulada.
function houndGeometry(close){
  const k=new MeshKit(),n=close?8:5;
  const {skin,coat,eye}=strains.hound;
  k.oval(coat,-.065,.01,0,.39,.2,.17,null,n);
  k.rod(skin,[-.396,.01,0],[-.62,.31,.06],.067,n,.2);
  k.bone=1;
  k.oval(skin,.064,.023,0,.36,.225,.21,null,n);
  k.oval(coat,.114,.111,0,.27,.15,.197,null,n);
  k.rod(black,[.232,.105,0],[.365,.143,0],.195,n,.81);
  k.bone=2;
  k.oval(skin,0,0,0,.203,.18,.172,null,n);
  k.box(coat,.151,-.061,0,.25,.13,.184);
  k.box(black,.271,-.018,0,.08,.08,.155);
  k.box(scab,.15,-.15,0,.235,.055,.162,[0,0,-.17]);
  for(const s of [-1,1]){
    k.bone=2;
    k.rod(coat,[-.035,.112,.1*s],[-.12,.315,.135*s],.076,n,.05);
    k.glow=2;k.oval(eye,.143,.05,s*.101,.039,.037,.025,null,n);k.glow=0;
    for(let i=0;i<3;i++)k.rod(bone,[.215-i*.043,-.114,s*.079],[.217-i*.043,-.16,s*.079],.014,4,.07);
    for(const j of [3,7]){
      k.bone=j+(s===1?0:2);
      k.rod(skin,[0,.02,0],[0,-.23,0],.096,n,.66);
      k.bone++;
      k.rod(coat,[0,.02,0],[0,-.236,0],.058,n,.81);
      k.oval(black,.03,-.236,0,.094,.054,.077,null,n);
    }
  }
  return k.geometry(true);
}
function mutantFeatures(k,type,w,eye,close){
  k.bone=1;
  const n=close?8:5;
  const glow=(x,y,z,r)=>{
    k.glow=.83;k.oval(eye,x,y,z,r,r,r,null,n);k.glow=0;
  };
  if(type==='armored'||type==='warden'){
    const armor=type==='warden'?0xe1e7e0:0x394857;
    k.box(armor,.45,.25,.12,.08,.8,.56,[.09,0,.04]);
    for(const y of [.05,.43])k.box(black,.5,y,.12,.044,.048,.55);
    if(type==='warden'){
      k.box(blood,.52,.25,.12,.019,.24,.084);
      k.box(blood,.52,.25,.12,.019,.084,.24);
    }
    for(const s of [-1,1])k.oval(armor,0,.55,s*w*.194,.187,.134,.15,null,n);
    k.bone=2;
    k.oval(armor,-.017,.11,0,.188,.115,.187,null,n);
    k.box(black,.143,.061,0,.07,.092,.331);
    for(const s of [-1,1])glow(.176,.052,s*.054,.024);
  }else if(type==='climber'||type==='stalker'){
    k.rod(black,[.122,.505,-.187],[.122,.146,.175],.045,n);
    k.bone=2;
    if(type==='stalker'){
      k.oval(0x282640,-.054,.031,0,.174,.198,.174,null,n);
      k.box(0x3e4263,.125,-.064,0,.072,.118,.251);
    }else{
      k.rod(0xe8731e,[.144,.088,-.16],[.144,.088,.16],.037,n);
      k.rod(black,[.023,.18,0],[-.132,.18,0],.051,n);
    }
    for(const s of [-1,1]){
      k.bone=s>0?8:10;
      for(let j=-1;j<2;j++)k.rod(type==='stalker'?0xa897e9:bone,[0,-.376,j*.035],[.135,-.54,j*.068],.022,n,.07);
    }
  }else if(['bloated','carrier','plague'].includes(type)){
    const c=type==='carrier'?0x8e3156:type==='plague'?0x237151:0xa8aa36;
    k.oval(c,.016,.28,0,type==='bloated'?.39:.257,.365,.261*w,null,n);
    for(let j=0;j<9;j++){
      const a=j*2.39,y=.22+.049*j;
      const x=Math.cos(a)*.247,z=Math.sin(a)*.245*w;
      k.oval(c,x,y,z,.135,.12,.129,null,n);
      glow(x*1.3,y+.041,z*1.28,.058);
    }
    if(type==='plague')for(const s of [-1,1])k.rod(0x81d95b,[-.08,.49,s*.2],[-.22,.96,s*.39],.103,n,.24);
    k.bone=2;
    if(type==='carrier')k.oval(scab,0,.149,-.089,.134,.11,.105,null,n);
    if(type==='plague')k.box(black,.09,-.057,0,.19,.133,.28);
  }else if(type==='demolisher'||type==='digger'||type==='docker'){
    const color=type==='docker'?0x174985:0xffad31;
    for(const y of [.22,.412])k.box(0xf7de75,.131,y,0,.073,.06,.346*w);
    k.bone=2;
    k.oval(color,-.021,.096,0,.184,.146,.181,null,n);
    k.box(color,.107,.079,0,.257,.029,.357);
    if(type==='digger')glow(.176,.117,0,.053);
    k.bone=8;
    k.rod(black,[-.2,-.33,0],[.27,-.33,0],.044,n);
    if(type==='docker'){
      k.rod(0x696b74,[.27,-.33,0],[.28,-.73,0],.054,n);
      k.rod(0xe4cc85,[.28,-.73,0],[.42,-.57,0],.055,n,.2);
    }else k.box(0x514d43,.22,-.31,0,.224,.38,.16);
    k.bone=10;k.box(0x835336,.012,-.24,0,.188,.38,.196);
  }else if(type==='colonel'){
    for(const s of [-1,1]){
      k.box(0xdfac3d,0,.576,s*.28,.23,.093,.25);
      k.oval(0x80212a,-.138,.513,s*.19,.173,.155,.224,null,n);
    }
    for(let j=0;j<4;j++)k.box(j%2?0xa33035:0xffc442,.158,.381,.043*j,.036,.105,.038);
    k.rod(black,[.13,.575,-.275],[.14,.088,.224],.047,n);
    k.bone=2;
    k.cylinder(0x334632,-.018,.146,0,.179,.127,null,9,1.18);
    k.box(black,.132,.089,0,.242,.043,.31);
    glow(.176,.151,0,.034);
    for(const arm of [8,10]){
      k.bone=arm;k.oval(0x673c39,.02,-.252,0,.155,.246,.151,null,n);
      for(let i=-1;i<=1;i++)k.rod(bone,[.04,-.29,i*.083],[.16,-.52,i*.111],.05,n,.08);
    }
  }
}
