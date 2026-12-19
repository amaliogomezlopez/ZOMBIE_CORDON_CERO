import { COLORS } from '../sim/commands.js';
import { icon } from './toolIcons.js';

// Los metros de la calle conservan la misma escala en ambos ejes, también
// en los planos estrechos. El tiempo del informe nunca avanza la simulación.
function painter(canvas,map) {
  const ctx=canvas.getContext('2d');
  const {minX:x0,minZ:z0,maxX:x1,maxZ:z1,canalZ:water,bridgeHalfW:bridge}=map.bounds;
  const scale=Math.min(394/(x1-x0),340/(z1-z0));
  const midX=(x0+x1)/2,midZ=(z0+z1)/2;
  const sx=x=>210+(x-midX)*scale,sz=z=>185+(z-midZ)*scale;
  const k=canvas.width/420;
  const disk=(x,y,r,fill,line=null)=>{
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fillStyle=fill;
    ctx.fill();
    if(line){ctx.strokeStyle=line;ctx.stroke()}
  };
  function rect(x,z,a,w,d){
    ctx.save();ctx.translate(sx(x),sz(z));ctx.rotate(a||0);
    ctx.fillRect(-w*scale/2,-d*scale/2,w*scale,d*scale);
    ctx.restore();
  }
  function tag(x,z,label,ink){
    const w=ctx.measureText(label).width+10;
    const px=Math.min(418-w/2,Math.max(w/2+2,sx(x)));
    const py=Math.min(359,Math.max(11,sz(z)));
    ctx.fillStyle='#061322ee';
    ctx.fillRect(px-w/2,py-8,w,16);
    ctx.fillStyle=ink;
    ctx.fillText(label,px,py);
  }
  // Fondo fijo con edificios, bocas y posición del paso sur.
  ctx.setTransform(k,0,0,k,0,0);
  ctx.fillStyle='#14263d';ctx.fillRect(0,0,420,370);
  ctx.fillStyle='#203651';
  for(let n=-60;n<=60;n+=5){
    ctx.fillRect(sx(n),0,.55,370);ctx.fillRect(0,sz(n),420,.55);
  }
  for(const a of map.buildings){
    if(['colom','fountain','silo','column'].includes(a.model)){
      const radius=scale*a.w/2;
      disk(sx(a.cx),sz(a.cz),radius,'#324967','#637b91');
      disk(sx(a.cx),sz(a.cz),radius*.69,a.model==='fountain'?'#20769b':'#1f354e');
      disk(sx(a.cx),sz(a.cz),radius*.33,'#a5bacd');
    }else{
      const px=sx(a.cx-a.w*.5),py=sz(a.cz-a.d*.5);
      ctx.fillStyle='#0a1a2e';ctx.fillRect(px+3,py+4,a.w*scale,a.d*scale);
      ctx.fillStyle='#2c405b';ctx.fillRect(px,py,a.w*scale,a.d*scale);
      ctx.strokeStyle='#4f6580';ctx.strokeRect(px,py,a.w*scale,a.d*scale);
      ctx.strokeStyle='#354f69';ctx.strokeRect(px+4,py+4,a.w*scale-8,a.d*scale-8);
    }
  }
  ctx.fillStyle='#10597a';ctx.fillRect(0,sz(water),420,370);
  ctx.fillStyle='#27809b';
  for(let y=sz(water)+6;y<370;y+=9)for(let x=(y*5)%47;x<420;x+=49)ctx.fillRect(x,y,19,1);
  ctx.fillStyle='#283c51';ctx.fillRect(sx(-bridge),sz(water),bridge*scale*2,370);
  ctx.fillStyle='#94b3c5';
  for(const sign of [-1,1])ctx.fillRect(sx(sign*bridge)-1,sz(water),2,370);
  ctx.strokeStyle='#8da6ba44';ctx.setLineDash([4,3]);
  ctx.strokeRect(sx(x0),sz(z0),(x1-x0)*scale,(z1-z0)*scale);ctx.setLineDash([]);
  const bg=document.createElement('canvas');
  bg.width=canvas.width;bg.height=canvas.height;
  bg.getContext('2d').drawImage(canvas,0,0);
  ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  return f=>{
    ctx.drawImage(bg,0,0,420,370);
    ctx.fillStyle='#71859c';
    for(const v of f.vehicles)rect(...v);
    ctx.fillStyle='#dbc183';
    for(const [x,z,a,w] of f.barricades)rect(x,z,a,w||2,.8);
    for(const [x,z] of f.flares)disk(sx(x),sz(z),scale*10,'#ff55352b','#ff6544');
    for(const [x,z] of f.grates)disk(sx(x),sz(z),6,'#501b30','#ff8051');
    for(const [x,z,done] of f.goals){
      ctx.strokeStyle=done?'#62e8bd':'#ffe66e';ctx.lineWidth=2;
      ctx.strokeRect(sx(x)-6,sz(z)-6,12,12);
    }
    ctx.lineWidth=1;
    if(f.aid)disk(sx(f.aid[0]),sz(f.aid[1]),7,'#fe94ed','#ffc8f4');
    for(const [x,z] of f.armor)disk(sx(x),sz(z),6,'#dbf7ff','#132435');
    ctx.fillStyle='#8cddff';
    for(const [x,z] of f.turrets)ctx.fillRect(sx(x)-3,sz(z)-3,6,6);
    let chief=null;
    for(let i=0;i<f.zombies.length;i+=3){
      const x=sx(f.zombies[i]/4),y=sz(f.zombies[i+1]/4),kind=f.zombies[i+2];
      if(kind===2)chief=[x,y];
      ctx.fillStyle=kind?'#ff8c43':'#ff5849';
      ctx.fillRect(x-2,y-2,4,4);
    }
    if(chief)disk(...chief,7,'#cb3c45','#ffdf89');
    for(const [x,z] of f.civilians)disk(sx(x),sz(z),2.6,'#ffedbc');
    for(const [x,z,t] of f.soldiers){
      disk(sx(x),sz(z),4.4,t<0?'#ec305d':COLORS[t],'#061428');
      if(t<0){ctx.fillStyle='white';ctx.fillText('+',sx(x),sz(z))}
    }
    for(const [x,z,name,open] of f.lanes){
      const dx=Math.abs(x)>Math.abs(z)?Math.sign(x)*5:0;
      tag(x+dx,z+(dx?0:-4),name,open?'#ff9b72':'#bbc8dd');
    }
    if(!f.power)tag(x1,water+5,'Sin red','#ff987e');
    tag(0,water+6,'Paso sur · '+f.bridge+' %',f.bridge<50?'#ff9779':'#8bf4d1');
  };
}

export function startReplay(world){
  const frames=world.aarFrames;
  if(!frames.length)return;
  const get=id=>document.getElementById(id);
  const draw=painter(get('aar-canvas'),world.mapDef);
  const bar=get('aar-seek'),play=get('aar-play'),chapters=get('aar-chapters');
  const times=get('aar-time-label'),note=get('aar-snapshot'),restart=get('btn-aar-replay');
  bar.max=frames.length-1;
  let index=0,timer;
  const buttons=new Map();
  function show(n){
    index=n;
    const f=frames[n],t=Math.floor(f.t);
    bar.value=n;
    times.textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
    bar.setAttribute('aria-valuetext','Oleada '+f.wave+' · '+times.textContent);
    note.textContent=f.kills+' abatidos   /   '+f.saved+' a salvo   /   '+f.soldiers.length+' soldados';
    for(const [wave,b] of buttons)b.setAttribute('aria-pressed',String(f.wave===wave));
    draw(f);
  }
  function run(playing){
    clearInterval(timer);timer=null;
    play.innerHTML=icon(playing?'pause':'play');
    play.title=playing?'Pausar repetición':'Reproducir';
    play.setAttribute('aria-label',play.title);
    if(!playing)return;
    if(index>=frames.length-1)show(0);
    timer=setInterval(()=>{
      if(document.hidden||document.querySelector('dialog[open]'))return;
      if(index+1<frames.length)show(index+1);
      if(index>=frames.length-1)run(false);
    },190);
  }
  chapters.replaceChildren();
  for(const [i,f] of frames.entries()){
    if(buttons.has(f.wave))continue;
    const b=document.createElement('button');
    b.type='button';b.textContent=f.wave+'.ª';
    b.setAttribute('aria-label','Ver oleada '+f.wave);
    b.onclick=()=>{run(false);show(i)};
    chapters.append(b);buttons.set(f.wave,b);
  }
  play.onclick=()=>run(!timer);
  restart.onclick=()=>{show(0);run(true)};
  bar.oninput=()=>{run(false);show(+bar.value)};
  show(0);
  run(frames.length>1&&!matchMedia('(prefers-reduced-motion: reduce)').matches);
  return ()=>{
    clearInterval(timer);
    bar.oninput=play.onclick=restart.onclick=null;
    chapters.replaceChildren();
  };
}
