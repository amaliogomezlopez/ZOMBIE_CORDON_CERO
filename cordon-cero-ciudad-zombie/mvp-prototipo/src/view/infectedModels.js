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
};

const black=0x171821, blood=0x72151b, scab=0x40161a, bone=0xe6dbad, rubber=0x292831;
export function infectedGeometry(type,close) {
  const {skin,coat,leg,eye,width:w}=strains[type];
  const brute=type==='brute', runner=type==='runner', suit=type==='hazmat', acid=type==='spitter';
  const howl=type==='screamer', crawl=type==='crawler';
  const k=new MeshKit(), rand=seeded(1914+type.length);
  const N=close?12:6, A=close?9:5;
  const stain = (p,j,i) => {
    if(j===0) p.y-=.036*(i%3);
    return .67+rand()*.45;
  };
  const bicep=brute?1.57:suit?1.24:1;
  const luminous=(color,x,y,z,rx,ry,rz,gain=2)=>{
    k.glow=gain; k.oval(color,x,y,z,rx,ry,rz,null,close?8:5); k.glow=0;
  };

  // Waist, ragged clothes, shoulders, neck.
  k.bone=0;
  k.loft(leg,[[-.105,.105,.142*w],[.04,.13,.171*w],[.135,.112,.14*w]],N);
  k.bone=1;
  k.fabric=1;
  const top = brute ? skin : coat;
  k.loft(top,[
    [.025,.139,.174*w,0,0,.7],[.17,.116,.147*w],[.32,.14,.181*w,.003],
    [.46,brute?.198:.153,.218*w,.01],[.553,.121,.22*w,0,0,1.18],[.612,.083,.089,.024,0,.7],
  ],N,null,[0,0,0],stain);
  k.fabric=0;
  k.loft(skin,[[.54,.087,.084],[.69,.073,.069,.069],[.74,.07,.07,.074]],A);
  if(close) {
    k.loft(suit?rubber:0x393334,[[-.001,.139,.177*w],[.049,.14,.178*w]],N);
    k.box(0x88785e,.141,.02,0,.021,.048,.077);
    if(!brute && !suit) {
      // Split collar, torn opening and dried blood at the sternum.
      for(const s of [-1,1]) {
        k.rod(coat,[.103,.595,.091*s],[.159,.402,.022*s],.041,5,.25);
        k.rod(scab,[.142,.497,.046*s],[.147,.336,.068*s],.028,6,.22);
      }
      k.oval(blood,.15,.45,.001,.02,.081,.034,[0,0,.04],7);
      k.rod(blood,[.151,.427,0],[.12,.191,.049],.019,5,.31);
    }
    for(let i=0;i<15;i++) {
      const t=rand()*6.28, y=.225+rand()*.304;
      k.oval(i%3?scab:blood,.01+.144*Math.cos(t),y,.192*w*Math.sin(t),.007+rand()*.015,.005+rand()*.029,.018,null,5);
    }
  }

  if(brute) {
    // Broken riot armour with a single massive pauldron and a torn webbing strap.
    for(const s of [-1,1]) {
      k.oval(skin,.127,.455,s*.137,.099,.111,.169,[.11*s,0,0],A);
      k.oval(skin,-.058,.539,s*.18,.122,.111,.18,[.31*s,0,0],A);
    }
    k.rod(rubber,[.115,.607,-.196],[.152,.035,.16],.055,6);
    k.rod(0x544943,[-.14,.596,-.213],[-.141,.053,.166],.061,6);
    k.oval(0x475568,.002,.541,-.334,.183,.148,.154,[.32,0,0],A);
    k.rod(0xd68424,[.137,.612,-.394],[.157,.517,-.419],.029,6);
    if(close) {
      for(let i=0;i<4;i++) {
        k.rod(0xa73529,[.22,.49,.038+i*.031],[.198,.404,.119+i*.026],.009,5,.35);
        k.rod(bone,[-.06,.632,-.37+i*.08],[-.1,.765+rand()*.09,-.4+i*.08],.04,6,.04);
      }
      for(let i=0;i<3;i++) k.box(0x5d5e51,.118,.074,.054+i*.067,.085,.131,.058);
    }
  } else if(suit) {
    k.box(black,-.163,.347,0,.134,.4,.325);
    for(const s of [-1,1]) {
      k.cylinder(0x818b80,-.223,.365,.083*s,.069,.385,null,A);
      k.cylinder(black,-.223,.358,.083*s,.073,.07,null,A);
      k.rod(black,[-.074,.566,.15*s],[.097,.534,.142*s],.031,6);
      if(close) {
        k.rod(black,[.097,.534,.142*s],[.12,.13,.08*s],.031,6);
        k.rod(0xe4dd9e,[.134,.436,.116*s],[.125,.32,.101*s],.022,5);
        k.oval(rubber,-.223,.551,.083*s,.069,.064,.069,null,8);
      }
    }
    k.rod(rubber,[.126,.559,0],[.13,.061,0],.011,5);
    k.box(rubber,.155,.413,-.07,.022,.101,.092);
    if(close) k.box(0xffcc37,.169,.413,-.07,.011,.052,.052,[.785,0,0]);
  } else if(acid) {
    k.oval(0x747840,-.116,.47,0,.224,.252,.24,null,N);
    const bulbs=[[-.273,.54,.093,.132],[-.218,.61,-.105,.117],[-.238,.346,-.065,.104],[-.086,.558,.193,.097],[-.11,.428,-.22,.09],[.127,.562,.117,.086]];
    for(const [x,y,z,r] of bulbs) {
      k.oval(0x5c792c,x,y,z,r*1.07,r*1.15,r*1.07,null,A);
      luminous(eye,x*1.17,y+.019,z*1.19,r*.92,r,r*.91,.72);
      if(close) for(let j=0;j<3;j++) luminous(0xdfff72,x-.06,y+rand()*.074,z+rand()*.075,.024,.021,.023,.55);
    }
    k.oval(0x9fc843,.117,.59,0,.126,.136,.128,null,N);
  } else if(howl) {
    // Flared, ruptured vocal folds open on either side of the neck.
    for(const s of [-1,1]) for(let i=0;i<4;i++) {
      const z=s*(.12+i*.036);
      k.rod(blood,[.051,.503,.046*s],[.044-i*.046,.836-.05*i,z],.05,6,.04);
      k.rod(eye,[.091,.506,.053*s],[.076-i*.046,.786-.05*i,z],.018,5,.07);
    }
    luminous(eye,.143,.574,0,.048,.109,.071,1.3);
    for(let i=-2;i<3;i++) k.rod(coat,[-.124,.137,i*.056],[-.209,-.164-rand()*.171,i*.077],.055,5,.3);
  } else if(runner) {
    k.rod(0xe7d2a7,[.162,.446,-.075],[.158,.464,.089],.024,5);
    k.rod(0xe7d2a7,[-.127,.486,-.129],[-.128,.49,.129],.029,5);
  } else if(close) {
    k.rod(0x353c3b,[.162,.495,.033],[.133,.118,-.048],.027,5,.78);
    k.box(0xb7b298,.152,.396,-.071,.019,.082,.064,[-.18,0,0]);
  }

  // Distinct faces, rather than a marker floating above each enemy.
  k.bone=2;
  if(suit) {
    k.oval(coat,-.029,.006,0,.168,.192,.153,null,N);
    k.oval(black,.074,.006,0,.113,.155,.145,null,N);
    k.oval(0x243e46,.124,.038,0,.078,.084,.126,null,N);
    k.rod(0x899c91,[.177,.079,-.078],[.198,.077,.034],.009,5,.24);
    for(const s of [-1,1]) {
      luminous(eye,.198,.022,.046*s,.009,.011,.022);
      k.cylinder(0x333434,.163,-.081,.068*s,.052,.087,[0,-.55*s,-1.57],8);
      if(close) k.cylinder(0x9a4a25,.192,-.081,.085*s,.054,.021,[0,-.55*s,-1.57],8);
    }
    if(close) {
      k.rod(rubber,[.148,-.105,-.069],[.205,-.239,-.169],.022);
      k.rod(rubber,[.205,-.239,-.169],[-.138,-.203,-.189],.021);
    }
  } else {
    k.loft(skin,[
      [-.113,.069,.068,.017,0,.55],[-.045,.111,.092,.008],
      [.014,.113,.102,0,0,.71],[.069,.121,.106,-.011],[.121,.089,.081,-.022],[.145,.04,.044,-.023],
    ],N);
    const jaw=howl?.169:acid?.133:.113;
    k.oval(scab,.109,-jaw*.67,0,.032,jaw*.56,.058,null,A);
    k.oval(black,.136,-jaw*.7,0,.013,jaw*.43,.043,null,A);
    k.oval(blood,.092,-jaw,0,.054,.031,.064,null,A);
    for(const s of [-1,1]) {
      k.oval(0x392729,.098,.012,s*.049,.026,.032,.043,[-s*.22,0,0],A);
      luminous(eye,.122,.007,s*.047,.01,.011,.021,3);
      if(close) {
        k.rod(skin,[.113,.033,.019*s],[.077,.058,.094*s],.019,6,.83);
        k.oval(skin,.08,-.028,.069*s,.032,.029,.036,[.45*s,0,0],8);
        k.oval(skin,-.018,-.012,.102*s,.022,.039,.019,null,7);
        k.rod(0x794740,[.092,-.041,.066*s],[.091,-jaw,.045*s],.015,5,.5);
        for(let i=0;i<3;i++) {
          const z=s*(.007+i*.014);
          k.box(bone,.144,-.044,z,.009,.013+rand()*.012,.011);
          if(howl || i!==1) k.box(0xc9b891,.141,-jaw+.025,z,.009,.013+rand()*.009,.011);
        }
      }
    }
    if(close) {
      k.rod(skin,[.117,-.027,0],[.107,.023,0],.019,6,.5);
      k.rod(blood,[.102,.088,-.049],[.071,.016,-.087],.012,6,.37);
      k.rod(blood,[.114,-.065,.046],[.077,-jaw-.062,.033],.014,6,.18);
    }
    if(runner || howl || type==='walker') {
      const hair=runner?0x622816:howl?0x30202c:0x474037;
      k.oval(hair,-.056,.086,0,.105,.082,.103,null,A);
      for(let i=0;i<(close?11:4);i++) {
        const s=(i%2?-1:1)*rand()*.101;
        k.rod(hair,[.027,.1,s*.75],[-.166-rand()*.045,runner?.17+rand()*.09:howl?-.228+rand()*.12:.024,s],.029,5,.09);
      }
    } else if(brute) {
      k.oval(0x374151,-.015,.082,0,.15,.113,.139,null,A);
      k.box(0x171e29,.116,.066,0,.097,.022,.223);
    } else if(acid) luminous(eye,.151,-.099,0,.018,.032,.036,1);
  }

  for(const s of [-1,1]) {
    const side=s===1?0:1;
    const glove=suit?rubber:skin;
    k.bone=3+side*2;
    k.fabric=1;
    k.loft(leg,[[-.445,.072,.076,0,0,.6],[-.331,.092,.087],[ -.14,.113,.096],[.049,.105,.096]],A);
    k.fabric=0;
    k.bone++;
    k.loft(leg,[[-.397,.062,.059],[-.28,.074,.072],[-.118,.083,.084,-.014],[.037,.075,.075]],A);
    k.oval(suit?black:brute?rubber:scab,.062,-.01,0,.033,.075,.062,null,A);
    const boot=runner?0x853028:rubber;
    k.loft(boot,[[-.46,.144,.069,.054],[-.39,.135,.071,.05],[-.342,.081,.069],[ -.282,.079,.075]],A);
    if(close) {
      k.box(black,.051,-.463,0,.255,.022,.13);
      k.rod(leg,[.037,-.245,.048*s],[.062,-.214,-.054*s],.018,5);
      if(suit || runner) k.cylinder(suit?0xf9df81:0xd9d8bd,0,-.227,0,.081,.038,null,A);
    }

    k.bone=7+side*2;
    const cloth=suit || (!brute && !acid && (s===1 || runner || howl));
    const armColor=cloth?coat:skin;
    k.fabric=cloth?1:0;
    k.loft(armColor,[
      [-.319,.061*bicep,.055*bicep,0,0,.68],[-.166,.081*bicep,.072*bicep],
      [-.031,.094*bicep,.086*bicep],[.061,.059*bicep,.059*bicep],
    ],A,null,[0,0,0],(p,j,i)=>{ if(!j && !suit) p.y+=i%2*.039; return .73+rand()*.46; });
    k.fabric=0;
    if(cloth && !suit) k.cylinder(0xa95a44,0,-.273,0,.067,.053,null,A);
    if(suit || runner) k.cylinder(suit?rubber:0xf3d7ab,0,-.157,0,.085*bicep,.047,null,A);
    k.bone++;
    k.loft(suit?coat:skin,[
      [-.309,.045*bicep,.04*bicep,0,0,.65],[-.17,.063*bicep,.055*bicep],
      [-.078,.073*bicep,.068*bicep],[.057,.05*bicep,.054*bicep],
    ],A);
    if(brute || suit || close) {
      k.cylinder(brute || suit ? rubber : blood,0,-.241,0,.059*bicep,brute?.126:.043,null,A);
    }
    k.oval(glove,.006,-.332,0,.046*bicep,.086*bicep,.056*bicep,null,A);
    if(close) {
      k.rod(glove,[.024,-.319,0],[.078,-.368,-.047*s],.023,5,.53);
      for(let f=-1;f<=2;f++) {
        const z=(f-.5)*.025*bicep, end=-.435-rand()*.041;
        k.rod(glove,[0,-.376,z],[.003,end,z*1.34],.014*bicep,5,.76);
        k.rod(suit?black:blood,[.003,end,z*1.34],[.042,end-.028,z*1.28],.011*bicep,5,.29);
      }
    }
  }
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
