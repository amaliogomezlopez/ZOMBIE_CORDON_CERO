import { SQUAD_ROSTER } from '../config.js';
import { ACTS, MISSIONS, EXTRA, canReadExtra, chapter, pageArt, POSTCARDS, postcardArt } from '../operations.js';
import { loadCareer, saveCareer, badges, unlocked, rankOf, KITS, SKILLS, RANKS, defaultTeam, settle, rating, challenges } from '../career.js';
import { DIFFICULTIES } from '../sim/difficulty.js';
import { playComic } from './cinema.js';
import { icon } from './toolIcons.js';
import { openArchive } from './archive.js';

const byId=id=>document.getElementById(id);
const labels={story:'Historia',free:'Partida libre',barracks:'Cuartel',survival:'Supervivencia'};
const coords=[[20,75],[22,57],[24,37],[11,28],[16,10],[40,11],[61,25],[86,12],[84,66],[53,87]];
const medals=['','Bronce','Plata','Oro'];
const teamNames=['Alfa','Bravo','Charlie'];
const stations=['Fuente','Líneas A → C','Triaje','Subsuelo','Depósitos','Dársenas','Portales','Arsenal','Pista','Viaducto'];
const aidLabels=['Mecánico del autobús','Apoyo en la siguiente misión'];
const advice=[
  'Pulsa 5 y después Refugio. Mientras Alfa abre la puerta, cubre Recoletos con una torreta.',
  'Deja un carril libre en el centro. En la quinta oleada envía una escuadra al blindado.',
  'Asigna un equipo a cada triaje y reserva munición perforante para el escudo del Celador.',
  'Envía una patrulla a cada cuadro. Mantén un ingeniero cerca del generador para repararlo con R.',
  'Manda equipos distintos a las válvulas. Retira a los heridos antes de que los alcance el fuego.',
  'Reparte las escuadras entre Babor y Estribor. Las tropas junto a un muelle lo reparan.',
  'Divide la patrulla entre portales. Un foco junto al refugio delata a los acechadores.',
  'Toma primero el Archivo. Envía otra escuadra a la Antena y deja a la tercera en Reserva.',
  'En Apoyo, envía un Humvee al lado izquierdo del cruce para cubrir la pista mientras enciendes las balizas.',
  'Deja una reserva atrás. Cuando caiga el Coronel, envía al menos tres soldados de tierra a la salida.'
];
function debrief(w){
  if(w.bridgeHp<=0)return 'Pulsa 8 para localizar la brecha e I para dar prioridad al paso sur. Una bengala puede desviar a los corredores.';
  if(w.op.index===0&&w.op.nodes[0].done)return 'Llama al convoy con Mayús + S y coloca minas en las bocas del metro antes del asalto.';
  return advice[w.op.index];
}
export function campaignMenu(engine,callbacks) {
  const panel=byId('operations');
  const careers=[loadCareer(false),loadCareer(true)];
  let hard=false;
  try{hard=localStorage.getItem('cc_career_slot')==='1'}catch{}
  let profile=careers[Number(hard)],mode='story',current=0,member=0,difficulty,previous=null;
  const get=sel=>panel.querySelector(sel);
  function extraButton(container){
    if(!canReadExtra(profile))return;
    const btn=document.createElement('button');
    btn.className='extra-scene';
    btn.textContent='▶ '+EXTRA.name;
    btn.onclick=()=>playComic(MISSIONS.length,engine,()=>{});
    container.append(btn);
  }
  function postcard(id,found=false){
    const item=POSTCARDS[id],box=byId('postcard');
    box.querySelector('img').src=postcardArt(item.city);
    box.querySelector('img').alt=item.name+' antes del brote';
    byId('postcard-place').textContent=item.name;
    box.querySelector('p').textContent=item.note;
    const btn=box.querySelector('button');
    btn.textContent=found&&canReadExtra(profile)?'Guardar · Nueva escena en el cuartel':found?'Guardar en el cuartel':'Volver';
    btn.onclick=()=>box.close();
    callbacks.pause(box);
    box.showModal();
  }
  function discover(pt,pointer,view) {
    const w=callbacks.world(),p=POSTCARDS[w.mapId];
    if(!p||!w.op)return false;
    const a=view.projectToScreen(p.x,.2,p.z);
    const b=view.projectToScreen(p.x,p.top,p.z);
    const close=Math.hypot(pt.x-p.x,pt.z-p.z)<4.8;
    if(!close&&!(a&&b&&Math.abs(pointer.clientX-a.x)<19&&pointer.clientY>=b.y&&pointer.clientY<=a.y))return false;
    const o=w.op;
    const points=o.knocks=(o.knocks||0)+1;
    engine.handleEvent({type:'ping',x:p.x,z:p.z,count:1});
    if(points<4)callbacks.banner('● '.repeat(points)+'○ '.repeat(4-points),1100);
    else {
      o.knocks=0;
      hard=!!o.slot;
      profile=careers[Number(hard)];
      const found=!profile.secrets.includes(w.mapId);
      if(found){profile.secrets.push(w.mapId);remember()}
      postcard(w.mapId,found);
    }
    return true;
  }
  function remember(){
    if(!saveCareer(profile,hard)) {
      panel.dataset.volatile='true';
      byId('story-count').textContent='Sin guardado local';
    } else {
      delete panel.dataset.volatile;
      byId('story-count').textContent=profile.medals.filter(Boolean).length+' / 10';
    }
  }
  byId('story-count').textContent=profile.medals.filter(Boolean).length+' / 10';
  function nextChapter(){
    const next=profile.medals.findIndex(n=>!n);
    return next<0?9:next;
  }
  function open(which,index=null){
    if(!panel.open) {
      difficulty=callbacks.world().difficulty;
      panel.showModal();
    }
    mode=which;
    current=index??(mode==='story'?nextChapter():Math.max(0,MISSIONS.findIndex(m=>m.id===callbacks.world().mapId)));
    if(mode==='story'&&!unlocked(profile,current))current=nextChapter();
    render();
  }
  function render(){
    panel.scrollTop=0;
    panel.innerHTML=`
      <div class="ops-head"><button class="ops-back" aria-label="Volver">${icon('close')}</button>
      <h2>${labels[mode]}</h2><span class="ops-badges">★ ${badges(profile)} / 30</span>
      ${['story','barracks'].includes(mode)?'<button id="iron" aria-pressed="'+hard+'">'+(hard?'Extrema · Bajas permanentes':'Campaña normal')+'</button>':''}
      ${mode==='barracks'?'<button id="ops-archive">'+icon('archive')+' Expediente</button>':'<button id="ops-gear">'+icon('people')+' Cuartel</button>'}</div>
      <div class="ops-main"></div>
      ${panel.dataset.volatile?'<p role="status">Guardado en memoria. Habilita el almacenamiento local para conservar los avances al cerrar.</p>':''}`;
    get('.ops-back').onclick=back;
    if(get('#iron')){
      get('#iron').title='Alternar dos expedientes separados. En extrema, los caídos no vuelven.';
      get('#iron').onclick=()=>{
        hard=!hard;
        profile=careers[Number(hard)];
        try{localStorage.setItem('cc_career_slot',String(Number(hard)))}catch{}
        byId('story-count').textContent=profile.medals.filter(Boolean).length+' / 10';
        current=nextChapter();
        render();
      };
    }
    if(mode==='barracks'){
      get('#ops-archive').onclick=()=>openArchive(profile,hard,next=>{
        profile=careers[Number(hard)]=next;
        remember();
        member=0;
        if(previous?.[0]==='story')previous[1]=nextChapter();
        render();
      });
      barracks();
    }
    else {
      get('#ops-gear').onclick=()=>{previous=[mode,current];mode='barracks';render()};
      map();
    }
  }
  function back(){
    if(mode==='barracks'&&previous){
      const [m,i]=previous; previous=null;open(m,i);
    }else panel.close();
  }
  function map(){
    const story=mode==='story',survival=mode==='survival';
    const main=get('.ops-main');
    const can=i=>!story||unlocked(profile,i);
    main.innerHTML=`
      <div class="ops-board"><div class="ops-chart">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points="${coords.map(p=>p.join(',')).join(' ')}"/>
          <polyline class="cleared" points="${coords.filter((_,i)=>can(i)).map(p=>p.join(',')).join(' ')}"/>
        </svg>
        ${coords.map(([x,y],i)=>`<button style="left:${x}%;top:${y}%" class="pin ${profile.medals[i]?'done':''}" aria-label="${chapter(i)} ${MISSIONS[i].name}" title="${MISSIONS[i].name}" ${can(i)?'':'disabled'}>${can(i)?chapter(i):'<svg viewBox="0 0 24 24"><path d="M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3"/></svg>'}</button>`).join('')}
      </div></div>
      <div class="ops-file"></div>`;
    get('.ops-chart').style.backgroundImage='url("'+pageArt(-1)+'")';
    const pins=Array.from(panel.querySelectorAll('.pin'));
    const select=i=>{
      current=i;
      const m=MISSIONS[i];
      pins.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
      const d=get('.ops-file');
      d.innerHTML=`
        <div class="file-photo"></div>
        <div class="file-kicker">${story?'ACTO '+['I','II','III'][m.act]+' · '+ACTS[m.act]:stations[i]} &nbsp; / &nbsp; ${m.hour}</div>
        <h3>${chapter(i)} · ${m.name}</h3>
        <p class="primary-task">${survival?'Resiste tantas oleadas como puedas. Cada ronda aumenta la presión.':m.objective}</p>
        ${survival?'<p id="record"></p>':story?`<div class="file-goals"><span>◆ ${m.secondary}</span><span>★ ${m.gold}</span></div>`:''}
        <div class="file-award">${story?(medals[profile.medals[i]]||'Sin completar')+' · '+(hard?'Extrema':'Normal'):m.place}</div>
        <div class="modes ops-modes">${Object.entries(DIFFICULTIES).map(([id,opt])=>`<button data-id="${id}">${opt.name}</button>`).join('')}</div>
        <div class="file-actions">
          ${story?'<button id="replay-page" aria-label="Ver cómic" title="Ver cómic">'+icon('book')+'</button>':''}
          <button class="btn-primary" id="deploy-story">${icon('play')} ${story?'Iniciar misión':'Desplegar'}</button>
        </div>
        ${story&&profile.medals[i]?'<button class="see-end">Repetir desenlace</button>':''}
        ${story&&i<9&&!can(i+1)?'<small>Supera esta misión para desbloquear '+MISSIONS[i+1].name+'.</small>':''}`;
      get('.file-photo').style.backgroundImage='url("'+pageArt(i)+'")';
      if(story&&profile.history[i]){
        const h=profile.history[i];
        get('.file-award').title='Última victoria en '+DIFFICULTIES[h.difficulty].name+' · '+h.saved+' evacuados · '+h.kills+' bajas enemigas · '+h.aid+' avisos resueltos';
      }
      function showMode(){
        for(const b of d.querySelectorAll('[data-id]')){
          b.setAttribute('aria-pressed',b.dataset.id===difficulty);
          b.onclick=()=>{difficulty=b.dataset.id;showMode()};
        }
        if(survival)get('#record').textContent='Récord · '+(profile.best[m.id+'-'+difficulty]||0)+' oleadas completas';
      }
      showMode();
      function play(skipped=false){
        panel.close();
        const flyover=story&&!skipped&&!!POSTCARDS[m.id]&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
        callbacks.launch(m.id,difficulty,{index:i,mode,hardcore:hard&&story,slot:Number(hard),profile,flyover});
      }
      get('#deploy-story').onclick=()=>story?playComic(i,engine,play):play();
      if(story)get('#replay-page').onclick=()=>playComic(i,engine,()=>{});
      if(get('.see-end'))get('.see-end').onclick=()=>playComic(i,engine,()=>{},true);
    };
    pins.forEach((b,i)=>b.onclick=()=>select(i));
    select(current);
  }
  function barracks(){
    const s=SQUAD_ROSTER[member], rank=profile.roster[s.id]||{}, xp=rank.xp||0;
    const team=profile.squads[s.id]??defaultTeam(s),kit=profile.gear[s.id]||'standard';
    const main=get('.ops-main');
    const scroll=get('.ops-file')?.scrollTop||0;
    main.innerHTML=`
      <div class="ops-roster">
        <div class="file-kicker">${profile.wins} victorias · ${profile.saved} evacuados · ${profile.kills} bajas enemigas</div>
        <div class="ops-soldiers">${SQUAD_ROSTER.map((a,i)=>`<button data-member="${i}" aria-pressed="${member===i}">
          <span class="ops-face portrait role-${a.role.toLowerCase()}" data-role="${a.role}"></span>
          <b>${a.name.includes('"')?a.name.split('"')[1]:a.name.split(' ').pop()}</b>
          <small>${a.role} · ${profile.roster[a.id]?.lost?'Caído':profile.roster[a.id]?.wounded?'Herido':teamNames[profile.squads[a.id]??defaultTeam(a)]}</small>
        </button>`).join('')}</div>
        <div class="ops-legacy">${profile.mechanic?aidLabels[0]+' · Vehículos con descuento':''} ${profile.bonus?aidLabels[1]+' +'+profile.bonus:''}</div>
        <div class="ops-postcards">${Object.entries(POSTCARDS).map(([id,p])=>profile.secrets.includes(id)?
          '<button data-card="'+id+'" title="'+p.name+'"><img alt="">'+p.name.split(' · ')[0]+'</button>':'<small>◇ '+p.name.split(' · ')[0]+' · ¿Cuatro golpes?</small>').join('')}</div>
      </div>
      <div class="ops-file">
        <div class="file-kicker">${RANKS[rankOf(xp)]} · ${xp} EXP · ${rank.kills||0} bajas</div>
        <h3>${s.name}</h3>
        ${rank.lost||rank.wounded?'<p class="primary-task">'+(rank.lost?'Caído en combate. Un reservista ocupa su plaza.':'Herido. Descansa durante una misión ganada.')+'</p>':''}
        <label>Escuadra</label>
        <div class="modes">${teamNames.map((name,i)=>`<button data-team="${i}" aria-pressed="${team===i}">${name}</button>`).join('')}</div>
        <label for="ops-kit">Armamento</label>
        <select id="ops-kit">${Object.entries(KITS).map(([id,[label,,need]])=>`<option value="${id}" ${kit===id?'selected':''} ${need>badges(profile)?'disabled':''}>${label} ${need>badges(profile)?'· '+need+' ★':''}</option>`).join('')}</select>
        <p>${KITS[kit][1]}</p>
        <label>Especialidad ${xp<50?'· Desde 50 EXP':''}</label>
        ${SKILLS[s.role].map(([label,descr],i)=>`<button class="ops-skill" data-skill="${i}" aria-pressed="${profile.branch[s.id]===i}" ${xp<50?'disabled':''}><b>${label}</b> · ${descr}</button>`).join('')}
        <button id="ops-ready" class="btn-primary">Listo</button>
      </div>`;
    const strip=get('.ops-soldiers'),selected=get('[data-member="'+member+'"]');
    if(strip.scrollWidth>strip.clientWidth)strip.scrollLeft=selected.offsetLeft-strip.offsetLeft-(strip.clientWidth-selected.offsetWidth)/2;
    get('.ops-file').scrollTop=scroll;
    function change(target,v){
      target[s.id]=v;
      remember();
      barracks();
    }
    for(const b of main.querySelectorAll('[data-member]'))b.onclick=()=>{member=+b.dataset.member;barracks()};
    for(const b of main.querySelectorAll('[data-team]'))b.onclick=()=>change(profile.squads,+b.dataset.team);
    for(const b of main.querySelectorAll('[data-skill]'))b.onclick=()=>change(profile.branch,+b.dataset.skill);
    get('#ops-kit').onchange=e=>change(profile.gear,e.target.value);
    get('#ops-ready').onclick=back;
    for(const b of main.querySelectorAll('[data-card]')){
      b.querySelector('img').src=postcardArt(POSTCARDS[b.dataset.card].city);
      b.onclick=()=>postcard(b.dataset.card);
    }
    extraButton(get('.ops-postcards'));
  }
  panel.oncancel=e=>{e.preventDefault();back()};
  panel.onkeydown=e=>e.stopPropagation();
  for(const key of Object.keys(labels))byId('open-'+key).onclick=()=>{previous=null;open(key)};
  function reportCareer(w,profile){
    const rewards=w.op.awards,box=byId('career-report');
    if(!rewards)return;
    function row(label,detail,names){
      const line=document.createElement('span');
      const b=document.createElement('b');
      b.textContent=label;
      line.append(b,document.createTextNode(' '+detail));
      if(names)line.title=names.join(' · ');
      box.append(line);
    }
    const stars=rating(w);
    if(stars<3){
      const gap=challenges(w)[stars-1];
      row('Para '+medals[stars+1].toLowerCase(),gap.label+' · '+gap.mark);
    }
    if(rewards.kits.length)row('Armería',rewards.kits.join(' · '));
    if(rewards.promoted.length)row('Ascensos',rewards.promoted.length,rewards.promoted);
    if(rewards.lost.length)row('Caídos',rewards.lost.length,rewards.lost);
    if(rewards.wounded.length)row('Enfermería',rewards.wounded.length,rewards.wounded);
    if(rewards.mechanic)row('Vehículos','−25 %');
    if(profile.bonus)row('Reserva','+'+profile.bonus);
    if(w.op.index===MISSIONS.length-1){
      row('Campaña completa',badges(profile)+' / 30 ★');
      extraButton(box);
    }
    if(!box.childElementCount)return;
    const inspect=document.createElement('button');
    inspect.textContent='Ver cuartel ↗';
    inspect.onclick=()=>{previous=null;open('barracks')};
    box.append(inspect);
  }
  function finish(w,report){
    const o=w.op;
    byId('mission-award').textContent='';
    byId('career-report').replaceChildren();
    byId('after-mission').hidden=!o;
    byId('btn-aar-switch-map').hidden=!!o;
    if(!o){report();return}
    const m=MISSIONS[o.index], story=o.mode==='story', survival=o.mode==='survival';
    hard=!!o.slot;
    profile=careers[Number(hard)];
    settle(w,profile);
    remember();
    function summary(){
      report();
      const btn=byId('after-mission');
      if(story&&w.victory)reportCareer(w,profile);
      byId('btn-restart').textContent='Menú';
      byId('aar-title').textContent=survival?'Resistencia · '+(o.round-1)+' oleadas':w.victory?m.end:'Misión fallida';
      byId('mission-award').textContent=survival?(o.record?'Nuevo récord · ':'')+m.name:
        w.victory?(story?'★'.repeat(rating(w))+' '+medals[rating(w)]+' · ':'')+m.name+(o.aids?' · '+o.aids+(o.aids===1?' aviso resuelto':' avisos resueltos'):''):
        o.failure||(w.bridgeHp<=0?'Paso sur perdido':'Pelotón eliminado');
      if(!w.victory&&!survival){
        const note=document.createElement('span');
        note.className='aar-advice';
        note.textContent=debrief(w);
        byId('career-report').append(note);
      }
      btn.textContent=story&&w.victory&&o.index<9?'Siguiente misión':'Mapa';
      btn.onclick=()=>{previous=null;open(o.mode,Math.min(9,o.index+Number(story&&w.victory)))};
      if(survival)byId('btn-retry-level').classList.add('hidden');
      if(panel.dataset.volatile)byId('mission-award').textContent+=' · Sin guardado local';
    }
    if(!story||!w.victory){summary();return}
    playComic(o.index,engine,skipped=>{
      if(!skipped&&o.index===MISSIONS.length-1&&canReadExtra(profile)){
        playComic(MISSIONS.length,engine,summary);
      }else summary();
    },true);
  }
  return {finish,open,discover};
}
