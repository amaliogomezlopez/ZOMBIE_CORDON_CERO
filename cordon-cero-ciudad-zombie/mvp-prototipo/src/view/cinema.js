import { MISSIONS, EXTRA, chapter, pageArt, voiceTrack } from '../operations.js';
import { icon } from './toolIcons.js';

// Pequeña partitura original con un pulso de radio. No ocupa voces del mezclador de combate.
let music,voiceOff=false;
function score(index, volume) {
  if (!globalThis.AudioContext) return {stop(){}, set(){}};
  const ctx=music??=new AudioContext();
  ctx.resume().catch(()=>{});
  const bus=ctx.createGain(),filter=ctx.createBiquadFilter();
  bus.gain.value=volume;
  filter.frequency.value=680;
  filter.connect(bus).connect(ctx.destination);
  const extra=index===MISSIONS.length;
  const chords=extra?[65.41,49,55,43.65]:[55,43.65,65.41,49];
  let beat=0;
  function note(hz,when,length,level,type='sine'){
    const wave=ctx.createOscillator(),gain=ctx.createGain();
    wave.type=type;
    wave.frequency.value=hz;
    gain.gain.setValueAtTime(0,when);
    gain.gain.linearRampToValueAtTime(level,when+Math.min(.08,length*.2));
    gain.gain.exponentialRampToValueAtTime(.0001,when+length);
    wave.connect(gain).connect(filter);
    wave.start(when);
    wave.stop(when+length+.04);
  }
  function tick(){
    const at=ctx.currentTime+.01,base=chords[Math.floor(beat/8)%4];
    if(beat%8===0) {
      note(base,at,4.6,extra ? .075 : .15,'triangle');
      note(base*1.5,at,4.2,.06,'triangle');
    }
    if(extra){
      note(base*[4,6,8,6,4,8,12,8][beat%8],at,2.2,beat%2?.015:.038);
    }else{
      note(base*[2,3,4,3,2,3,6,4][beat%8],at,1.3,beat%2?.018:.043);
      if(beat%4===0)note(64,at,.25,.13);
      if(beat%12===2)note(510,at,.13,.025);
    }
    beat++;
  }
  tick();
  const loop=setInterval(tick,extra?620:520-12*index);
  return {
    set(v){bus.gain.setTargetAtTime(v,ctx.currentTime,.03)},
    stop(){clearInterval(loop);bus.gain.setTargetAtTime(0,ctx.currentTime,.05);setTimeout(()=>bus.disconnect(),450)}
  };
}

export function playComic(index,engine,after,ending=false) {
  const extra=index===MISSIONS.length;
  const box=document.getElementById('cinema'), m=extra?EXTRA:MISSIONS[index];
  let step=ending?4:0,timer,speaker,stopped=false,paused=false,elapsed=0,start=0;
  let muted=!engine.enabled||voiceOff;
  const volume=()=>muted?0:Math.min(1,engine.getVolume());
  const musicTrack=score(index,volume());
  box.className=(ending?'closing ':'')+(index===6||index===8?'wet':'dry');
  box.innerHTML=`
    <div class="film-head">
      <strong>${extra?'Extra':chapter(index)} &nbsp; / &nbsp; ${ending?m.end:m.name}</strong>
      <div>
        <button id="cc-sound" aria-label="Silenciar narración"></button>
        <button id="cc-play" aria-label="Pausar">${icon('pause')}</button>
        <button id="cc-skip">${ending?'Informe':'Saltar'} ${icon('skip')}</button>
      </div>
    </div>
    <div class="film-paper">
      <div class="film-page">${[0,1,2,3].map(i=>`<div class="frame-cut panel-${i}"><div></div></div>`).join('')}</div>
      <div class="film-stamp">${m.place} · ${m.hour}</div>
      <div class="film-fx" aria-hidden="true">${Array.from({length:42},(_,i)=>`<i style="left:${(i*41)%100}%;animation-delay:-${(i*11)%23/6}s;animation-duration:${index===6||index===8?.54+i%3*.1:3.1+i%4*.5}s"></i>`).join('')}</div>
    </div>
    <div class="film-foot">
      <button id="cc-prev" aria-label="Viñeta anterior">‹</button>
      <div class="film-sub" aria-live="polite"><b></b><span></span></div>
      <button id="cc-next" aria-label="Siguiente viñeta">›</button>
    </div>
    <div class="film-track"></div>`;
  const get=sel=>box.querySelector(sel);
  const cuts=[...box.querySelectorAll('.frame-cut')];
  for(const [i,c] of cuts.entries()){
    c.firstElementChild.style.backgroundImage='url("'+pageArt(index)+'")';
    c.firstElementChild.style.backgroundPosition=(i%2?'100%':'0%')+' '+(i>1?'100%':'0%');
  }
  function silence(){
    clearTimeout(timer);
    if(speaker){speaker.pause();speaker.onended=null;speaker.onloadedmetadata=null;speaker=null}
  }
  function finish(skipped=false){
    if(stopped)return;
    stopped=true;
    silence();
    musicTrack.stop();
    document.removeEventListener('visibilitychange',hidden);
    box.close();
    box.replaceChildren();
    after(skipped);
  }
  function next(){
    if(step>=3)finish();
    else {step++;show()}
  }
  function schedule(){
    clearTimeout(timer);
    if(paused||stopped)return;
    const duration=Number.isFinite(speaker.duration)?speaker.duration+.75:
      Math.max(5.8,m.story[step][1].length/13);
    timer=setTimeout(next,Math.max(300,duration*1000-(performance.now()-start+elapsed)));
  }
  function show(){
    silence();
    elapsed=0;
    start=performance.now();
    const [who,line,effect]=m.story[step];
    get('.film-sub b').textContent=who;
    get('.film-sub span').textContent=effect?'['+effect+'] '+line:line;
    get('.film-sub').classList.toggle('radio',who==='Central'||who==='Torre');
    get('#cc-prev').disabled=step===0||ending;
    get('.film-track').style.width=((Math.min(step,3)+1)*25)+'%';
    for(const [i,cut] of cuts.entries()){
      cut.classList.toggle('seen',i<=step);
      cut.classList.toggle('current',i===Math.min(step,3));
    }
    get('.film-paper').dataset.panel=step;
    speaker=new Audio(voiceTrack(index,step));
    speaker.volume=volume();
    speaker.onloadedmetadata=schedule;
    speaker.onended=()=>{clearTimeout(timer);if(!paused)timer=setTimeout(next,650)};
    if(!paused)speaker.play().catch(()=>{});
    schedule();
  }
  function pause(){
    paused=!paused;
    box.classList.toggle('stopped',paused);
    get('#cc-play').innerHTML=icon(paused?'play':'pause');
    get('#cc-play').ariaLabel=paused?'Continuar':'Pausar';
    musicTrack.set(paused?0:volume());
    if(paused){
      elapsed+=performance.now()-start;
      clearTimeout(timer);
      speaker.pause();
    }else{
      start=performance.now();
      if(!speaker.ended)speaker.play().catch(()=>{});
      schedule();
    }
  }
  function hidden(){if(document.hidden&&!paused)pause()}
  function sound(){
    const btn=get('#cc-sound');
    btn.innerHTML=icon('radio')+(muted?'Voz apagada':'Voz');
    btn.ariaLabel=muted?'Activar narración':'Silenciar narración';
    if(speaker)speaker.volume=volume();
    musicTrack.set(paused?0:volume());
  }
  document.addEventListener('visibilitychange',hidden);
  get('#cc-sound').onclick=()=>{muted=!muted;voiceOff=muted;sound()};
  get('#cc-play').onclick=pause;
  get('#cc-prev').onclick=()=>{if(step>0&&!ending){step--;show()}};
  get('#cc-skip').onclick=()=>finish(true);
  get('#cc-next').onclick=next;
  box.oncancel=e=>{e.preventDefault();finish(true)};
  box.onkeydown=e=>{
    e.stopPropagation();
    if(e.code==='Space'){e.preventDefault();pause()}
    if(e.code==='ArrowRight')next();
    if(e.code==='ArrowLeft')get('#cc-prev')?.click();
  };
  box.showModal();
  sound();
  show();
}
