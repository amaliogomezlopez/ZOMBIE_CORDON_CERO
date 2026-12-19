// Paisajes sonoros originales. Una pista mono por escena conserva el límite
// de voces y permite volver al punto exacto tras cambiar de pestaña.
export function sceneSound(ctx,mapId,arrival,seconds){
  const hz=16000,tau=Math.PI*2;
  const buffer=ctx.createBuffer(1,Math.ceil(hz*seconds),hz);
  const out=buffer.getChannelData(0);
  let seed=5013;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1;
  function layer(start,len,amplitude,source,attack=.08,release=.28){
    const from=Math.round(start*hz),count=Math.min(out.length-from,Math.ceil(len*hz));
    for(let i=0;i<count;i++){
      const t=i/hz;
      const edge=Math.min(1,t/attack,(count-i)/(hz*release));
      out[i+from]+=amplitude*edge*source(t,t/len);
    }
  }
  function tone(at,len,freq,vol,to=freq,attack=.045,release=.25){
    layer(at,len,vol,(t,u)=>Math.sin(tau*t*(freq+(to-freq)*.5*u)),attack,release);
  }
  function wind(at,len,vol,filter,release=.64){
    let sample=0;
    layer(at,len,vol,()=>sample+=filter*(random()-sample),.12,release);
  }
  function hit(at,vol,base){
    tone(at,.29,base,vol,base*.42,.004,.27);
    tone(at,.47,base*2.35,vol*.32,base*1.98,.005,.45);
    layer(at,.15,vol*.75,()=>random(),.004,.145);
  }
  function bell(at,vol,base){
    for(const [ratio,strength] of [[1,1],[2.001,.39],[2.76,.17],[4.18,.08]]){
      const f=base*ratio;
      layer(at,3.8,vol*strength,t=>Math.sin(tau*t*f)*Math.exp(-t*(.94+.28*ratio)),.014,.44);
    }
  }
  function engine(frequency,vol){
    layer(0,seconds,vol,(t,u)=>{
      const p=tau*t*frequency*(1+u*.36)+Math.sin(7*t)*.6;
      return Math.sin(p)+.49*Math.sin(2*p)+.33*Math.sin(4*p)+.22*Math.sin(7*p);
    },.46,1.42);
    wind(0,seconds,.32,.14,1.35);
  }
  if(arrival){
    wind(0,seconds,.18,.084);
    if(mapId==='cibeles'){
      wind(0,3.82,.044,.65,2.4);
      bell(.23,.18,220);bell(2.36,.147,164.81);
      for(const at of [3.7,4.12,4.56,5.08])hit(at,.116,415);
    }else{
      tone(.26,2.47,87.31,.153,86.61,.3,.76);
      tone(.26,2.48,130.81,.121,129.85,.3,.76);
      for(const at of [1.73,2.08,4.62])tone(at,.33,1230,.026,681,.058,.22);
    }
  }else switch(mapId){
    case 'cibeles':
      for(let i=0;i<8;i++)hit(.13+i*.31,.076,116+random()*11);
      wind(2,3.14,.24,.31);
      tone(2,3,121,.07,64);
      for(let i=0;i<14;i++)hit(2.06+i*.22,.033,328);
      hit(5.07,.42,94);break;
    case 'corredor':
      engine(53,.13);engine(65,.066);
      tone(1.37,.46,349,.1);tone(1.37,.46,440,.08);break;
    case 'hospital':
      engine(58,.074);
      for(let i=0;i<8;i++){
        const f=i%2?485:645;
        tone(.2+i*.61,.62,f,.074,f-6);
        tone(.2+i*.61,.62,2*f,.034,2*f-8);
      }
      break;
    case 'metro':
      engine(72,.106);
      tone(.15,.43,831,.074);tone(.6,.43,622,.086);
      tone(.38,4.85,138,.064,642,.33,1.42);
      for(let t=1;t<4.96;t+=.67-t*.079){hit(t,.111,125);hit(t+.096,.077,172)}
      break;
    case 'industria':
      wind(0,4,.34,.12,3);
      wind(.91,4.38,.127,.64,2.95);
      for(let j=0;j<4;j++)hit(.15+j*.69,.121,87);
      tone(1.89,3.1,754,.036,213,.62,1.8);
      bell(4,.05,329.63);break;
    case 'puerto':
      engine(47,.072);
      for(const f of [92.5,138.6,185])tone(.43,2.69,f,.107,f-.48,.26,.81);
      wind(1.34,4.16,.135,.52,1.1);break;
    case 'barrio':
      wind(0,1.5,.18,.37);
      hit(.1,.18,164);hit(1.32,.19,122);
      for(let j=0;j<19;j++)hit(.41+j*.246,.048+random()*.009,122+random()*43);
      bell(2.88,.119,261.63);bell(3.47,.081,392);break;
    case 'base':
      for(let i=0;i<3;i++){
        const at=i*1.45+.21;
        wind(at,.86,.084,.7);
        for(let j=0;j<4;j++)tone(at+j*.185,.15,j%2?987:740,.087,undefined,.012,.049);
      }
      bell(4.44,.101,493.88);break;
    case 'aeropuerto':
      engine(76,.084);
      wind(0,5.5,.54,.11,1.31);
      wind(1.45,3.97,.196,.53,1.5);
      tone(0,5.4,465,.062,1176,1.84,1.63);
      tone(.4,4.93,235,.084,568,1.9,1.67);break;
    case 'cordon':
      for(let i=0;i<16;i++)hit(.03+i*.324,.061,103);
      for(let j=0;j<4;j++){
        const at=.66+.99*j;
        hit(at,.145,104);
        wind(at,.98,.14,.4);
        tone(at,.82,535,.034,1214);
        bell(at+.64,.117,[220,329.63,392,440][j]);
      }
      break;
  }
  return buffer;
}
