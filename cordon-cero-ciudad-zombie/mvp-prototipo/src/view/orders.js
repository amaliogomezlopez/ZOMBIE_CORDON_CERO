import { MISSIONS } from '../operations.js';
import { challenges } from '../career.js';
import { COLORS,TEAMS,COMMANDS,command,teamOf,selectTeam } from '../sim/commands.js';
import { isAvailable, missionStatus } from '../sim/operation.js';
import { SUPPORT, CIRCUITS, costOf, grid, supportLock } from '../sim/support.js';
import { icon } from './toolIcons.js';
import { frontReport,onRadar } from './alerts.js';

const byId=id=>document.getElementById(id);
const set=(el,text)=>{if(el.textContent!==text)el.textContent=text};
const teamSummary=w=>{
  const selected=w.soldiers.filter(s=>s.alive&&s.selected);
  return selected.length===0?'Todos':selected.length===1?selected[0].name.split(' "')[0]:
    selected.every(s=>teamOf(s)===teamOf(selected[0]))?TEAMS[teamOf(selected[0])]:selected.length+' unidades';
};
const flag=(ctx,x,z,r,c)=>{
  ctx.fillStyle=c;
  ctx.beginPath();ctx.arc(x,z,r,0,Math.PI*2);ctx.fill();
};

function radar(canvas,w,view,report) {
  const b=w.mapDef.bounds,g=canvas.getContext('2d'),width=b.maxX-b.minX,height=b.maxZ-b.minZ;
  g.setTransform(canvas.width/width,0,0,canvas.height/height,-b.minX*canvas.width/width,-b.minZ*canvas.height/height);
  g.fillStyle='#0a1a2c';g.fillRect(b.minX,b.minZ,width,height);
  g.fillStyle='#394c60';
  for(const a of w.buildings)g.fillRect(a.cx-a.w*.5,a.cz-a.d*.5,a.w,a.d);
  g.fillStyle='#13718a';
  g.fillRect(b.minX,b.canalZ,-b.minX-b.bridgeHalfW,14);g.fillRect(b.bridgeHalfW,b.canalZ,b.maxX,14);
  g.fillStyle='#90b2c7';
  for(const a of w.vehicles)g.fillRect(a.x-1,a.z-1,2.1,2.1);
  g.fillStyle='#d2bd85';
  for(const a of w.barricades)g.fillRect(a.x-1,a.z-.5,2,.8);
  const o=w.op;
  if(o){
    for(const [i,f] of o.fronts.entries()){
      const late=w.phase==='prep'||o.elapsed<f.at;
      g.strokeStyle=report.counts[i]?'#ff6458':late?'#ffa142':'#7b9da7';g.lineWidth=.85;
      g.beginPath();g.arc(f.x,f.z,2.8+Math.sin(w.time*5)*.4,0,Math.PI*2);g.stroke();
    }
    for(const n of o.nodes)if(!n.done){
      g.fillStyle=isAvailable(w,n)?'#ffef64':'#8992a2';
      g.fillRect(n.x-1.6,n.z-1.6,3.2,3.2);
    }
    if(o.aid)flag(g,o.aid.x,o.aid.z,2,'#fe94ed');
    for(const a of o.assets)flag(g,a.x,a.z,1.35,'#c6f4ff');
  }
  g.fillStyle='#ff5943';
  for(const z of w.zombies)if(onRadar(z))g.fillRect(z.x-.58,z.z-.58,1.16,1.16);
  for(const s of w.soldiers){
    if(!s.alive)continue;
    if(s.selected)flag(g,s.x,s.z,1.52,'white');
    flag(g,s.x,s.z,1.05,s.downed?'#fc3665':COLORS[teamOf(s)]);
    if(s.directive){
      g.strokeStyle=COLORS[teamOf(s)];g.lineWidth=.38;
      g.beginPath();g.moveTo(s.x,s.z);g.lineTo(s.intentGoalX??s.directive.x,s.intentGoalZ??s.directive.z);g.stroke();
    }
  }
  for(const c of w.civilians)if(c.alive&&!c.saved)flag(g,c.x,c.z,.68,'#ffeeb9');
  for(const [i,p] of report.points.entries()){
    g.strokeStyle=i?'#ffa844':'#fff3ac';g.lineWidth=i?.64:.91;
    g.beginPath();g.moveTo(p.x,p.z-3.8);g.lineTo(p.x+3.8,p.z);g.lineTo(p.x,p.z+3.8);
    g.lineTo(p.x-3.8,p.z);g.closePath();g.stroke();
  }
  g.strokeStyle='#e5fffcaa';g.lineWidth=.58;g.beginPath();g.arc(view.camTarget.x,view.camTarget.z,view.camDist*.16,0,Math.PI*2);g.stroke();
}
export function orderPanel(api) {
  const root=document.createElement('div');
  root.id='operations-hud';root.hidden=true;
  root.innerHTML=`
    <div id="mission-watch">
      <button id="objective" aria-expanded="false" aria-controls="mission-recap" title="Ver objetivos y progreso">${icon('map')}<span></span></button>
      <div id="objective-list"></div>
      <button id="help-call" hidden></button>
      <button id="field-signal" hidden></button>
      <div id="mission-recap" hidden>
        <div></div>
        <p><span></span><b></b></p><p><span></span><b></b></p>
      </div>
    </div>
    <div id="minimap">
      <button id="minimap-title">${icon('radar')}<span></span></button>
      <button id="hotspot" hidden title="Ir a la alerta prioritaria. Pulsa 8 para recorrer las demás.">${icon('alert')}<span></span><kbd>8</kbd></button>
      <canvas width="288" height="250" aria-label="Plano del sector. Pulsa para centrar la cámara."></canvas>
      <div id="front-list"></div>
    </div>
    <button id="boss-alert" hidden><span></span><i></i></button>
    <div id="orders-bar">
      ${TEAMS.map((t,i)=>`<button data-team="${i}" style="--squad:${COLORS[i]}" title="${t} · ${i+5} · Mayús para asignar la selección · Doble clic para localizar">${t}<small></small></button>`).join('')}
      <button id="group-orders">${icon('focus')} Órdenes</button>
      <button id="field-support">${icon('supply')} Apoyo</button>
      <button id="field-power">${icon('power')}<small></small></button>
    </div>
    <div id="command-popup" hidden></div>`;
  document.body.append(root);
  const get=sel=>root.querySelector(sel);
  const chart=get('canvas'),popup=get('#command-popup');
  const warning=get('#hotspot');
  const teams=Array.from(root.querySelectorAll('[data-team]'));
  let open='',lastWorld=null,lastObjective='',lastMap='',lastTime=-1;
  let lastJump=-Infinity,jump=0;
  function nextAlert(cycle=true){
    const w=api.world();
    if(!w.op)return;
    const {points,counts}=frontReport(w);
    const targets=points.length?points:w.op.fronts.map((f,i)=>({...f,count:counts[i]}))
      .sort((a,b)=>b.count-a.count);
    if(!targets.length)return;
    const now=performance.now();
    jump=cycle&&now-lastJump<2000?(jump+1)%targets.length:0;
    lastJump=now;
    const target=targets[jump];
    api.locate(target);
    api.banner(target.label||target.name,740);
  }
  warning.onclick=()=>nextAlert(false);
  function close(){
    popup.hidden=true;open='';
    for(const b of root.querySelectorAll('#orders-bar button:not([data-team])'))b.setAttribute('aria-expanded','false');
  }
  function team(i,assign=false) {
    close();api.tool('select');
    const w=api.world();
    selectTeam(w,i,assign);
    api.banner((assign?'Reasignados · ':'')+TEAMS[i],850);
  }
  for(const [i,b] of teams.entries()){
    b.onclick=e=>team(i,e.shiftKey);
    b.ondblclick=()=>{
      const s=api.world().soldiers.find(s=>s.alive&&teamOf(s)===i&&!s.isElevated);
      if(s)api.locate(s);
    };
  }
  function doOrder(id) {
    close();
    if(['save','suppress','hold','clear'].includes(id)){
      const message=command(api.world(),id);
      api.banner(message||COMMANDS[id][0]+' · '+teamSummary(api.world()),1250);
      api.tool('select');
    }else api.tool(id);
  }
  function toggle(kind,button) {
    if(open===kind){close();return}
    close();
    open=kind;popup.hidden=false;button.setAttribute('aria-expanded','true');
    const w=api.world();
    let list='';
    if(kind==='grid'){
      list=Object.entries(CIRCUITS).map(([id,name])=>`<button data-power="${id}"><span></span> ${name} <small></small></button>`).join('');
    }else if(kind==='orders'){
      list=Object.entries(COMMANDS).map(([id,[label,hint,sym]])=>`<button data-cmd="${id}" title="${hint}">${icon(sym)} ${label}</button>`).join('');
    }else{
      list=Object.entries(SUPPORT).map(([id,[label,,hint,sym]])=>`<button data-asset="${id}" title="${hint}">${icon(sym)} ${label} <small></small></button>`).join('')+
        '<button data-tank="hold">Tanque · Fijar</button><button data-tank="patrol">Tanque · Patrulla</button><button data-tank="advance">Tanque · Abrir paso</button>';
    }
    popup.innerHTML='<header><span></span><button aria-label="Cerrar">'+icon('close')+'</button></header><div>'+list+'</div><p></p>';
    popup.querySelector('header button').onclick=close;
    const hint=popup.querySelector('p');
    hint.textContent=kind==='orders'?'Mayús + escuadra para reasignar la selección.':'Elige un apoyo y marca su destino en la calle.';
    for(const b of popup.querySelectorAll('div button')){
      const {cmd,asset,power,tank}=b.dataset;
      const desc=()=>{if(b.title)hint.textContent=b.title};
      b.onmouseenter=b.onfocus=desc;
      b.onclick=()=>{
        if(cmd)doOrder(cmd);
        if(asset){
          const msg=supportLock(w,asset);
          if(msg){hint.textContent=msg;return}
          close();api.tool(asset);
        }
        if(power){w.op.grid[power]=!w.op.grid[power];refreshPopup(w)}
        if(tank){
          if(!w.tank.active){hint.textContent='Solicita el tanque con U.';return}
          w.tank.command=tank;
          w.tank.patrolX=w.tank.x;w.tank.patrolZ=w.tank.z;
          close();api.banner(b.textContent,1000);
        }
      };
    }
    refreshPopup(w);
  }
  function refreshPopup(w){
    if(!open)return;
    const title=popup.querySelector('header span');
    if(open==='grid'){
      const energy=grid(w);
      set(title,'Red · '+energy.load+' / '+energy.cap);
      set(popup.querySelector('p'),!w.power.online?'Sin corriente. Repara el generador con R.':
        energy.load>energy.cap?'Sobrecarga. Desconecta otro circuito para recuperar los marcados en rojo.':
        'Si superas el límite, la red da prioridad a torretas, luces, hospital y vallas, por ese orden.');
      for(const b of popup.querySelectorAll('[data-power]')){
        const k=b.dataset.power,on=w.op.grid[k],lost=on&&!energy[k];
        set(b.querySelector('span'),lost?'!':on?'●':'○');
        set(b.querySelector('small'),energy.loads[k]+' ⚡');
        b.setAttribute('aria-pressed',String(on));
        b.classList.toggle('over',lost);
        b.setAttribute('aria-label',CIRCUITS[k]+' · '+(lost?'sin corriente':on?'activo':'apagado')+' · '+energy.loads[k]);
      }
      return;
    }
    if(open==='orders'){
      set(title,'Órdenes · '+teamSummary(w));
      const alive=w.soldiers.filter(s=>s.alive);
      const chosen=alive.filter(s=>s.selected);
      const units=chosen.length?chosen:alive;
      for(const b of popup.querySelectorAll('[data-cmd]')){
        const k=b.dataset.cmd;
        const active=units.some(s=>s.firePolicy===k||s.directive?.kind===k||
          (k==='focus'&&s.mark&&w.zombies.some(z=>z.alive&&z.id===s.mark))||
          (k==='hold'&&s.stance==='hold'&&!s.directive));
        b.classList.toggle('in-field',active);
        if(k==='save'||k==='suppress')b.setAttribute('aria-pressed',String(active));
      }
      return;
    }
    set(title,'Apoyo de campo');
    for(const b of popup.querySelectorAll('[data-asset]')){
      const id=b.dataset.asset,lock=supportLock(w,id);
      const active=w.op.assets.some(a=>a.type===id)||w.op.forts.some(f=>f.type===id);
      b.classList.toggle('in-field',active);
      b.setAttribute('aria-disabled',String(Boolean(lock)));
      b.title=(active?'Desplegado · ':'')+(lock||SUPPORT[id][2]);
      set(b.querySelector('small'),String(costOf(w,id)||'↗'));
    }
    for(const b of popup.querySelectorAll('[data-tank]')){
      b.setAttribute('aria-disabled',String(!w.tank.active));
      b.setAttribute('aria-pressed',String(w.tank.active&&(w.tank.command||'advance')===b.dataset.tank));
      b.title=w.tank.active?b.textContent:'Solicita el tanque con U.';
    }
  }
  for(const [id,kind] of [['group-orders','orders'],['field-support','support'],['field-power','grid']]){
    byId(id).onclick=e=>toggle(kind,e.currentTarget);
  }
  window.addEventListener('pointerdown',e=>{if(!root.contains(e.target))close()});
  chart.onclick=e=>{
    const b=api.world().mapDef.bounds,r=chart.getBoundingClientRect();
    api.locate({x:b.minX+(b.maxX-b.minX)*(e.clientX-r.left)/r.width,z:b.minZ+(b.maxZ-b.minZ)*(e.clientY-r.top)/r.height});
  };
  get('#minimap-title').onclick=()=>get('#minimap').classList.toggle('fold');
  const recap=get('#mission-recap'),goals=[...recap.querySelectorAll('p')];
  function refreshRecap(w){
    const o=w.op,m=MISSIONS[o.index];
    set(recap.firstElementChild,o.mode==='survival'?'Resiste todas las oleadas que puedas.':m.objective+' Pulsa el destino para enviar ayuda.');
    const progress=o.mode==='story'?challenges(w):[];
    for(const [i,row] of goals.entries()){
      const c=progress[i];
      row.hidden=!c;
      if(!c)continue;
      row.dataset.state=c.met?'met':c.failed?'failed':'pending';
      set(row.firstElementChild,(i?'★ ':'◆ ')+c.label);
      set(row.lastElementChild,(c.met?'✓ ':'')+c.mark);
    }
  }
  function showRecap(open){
    if(open)refreshRecap(api.world());
    recap.hidden=!open;
    get('#objective').setAttribute('aria-expanded',String(open));
  }
  get('#objective').onclick=()=>showRecap(recap.hidden);
  function lockedReason(w,n){
    if(n.done)return 'Objetivo cumplido';
    if(w.waveIndex<n.ready)return 'Disponible en la oleada '+(n.ready+1);
    if(n.kind==='exit')return 'Primero derriba al Coronel';
    const previous=w.op.nodes.find(a=>!a.done);
    return previous?'Completa primero '+previous.label:'Objetivo aún bloqueado';
  }
  function send(n) {
    if(!n)return;
    const w=api.world();
    api.locate(n);
    if(!isAvailable(w,n)){
      api.banner(lockedReason(w,n),1500);
      return;
    }
    const sel=w.soldiers.filter(s=>s.alive&&s.selected&&!s.isElevated&&!s.downed);
    const nearest=w.soldiers.filter(s=>s.alive&&!s.downed&&!s.isElevated&&!s.pinnedBy&&!s.passenger&&!s.draggingId)
      .sort((a,b)=>Math.hypot(n.x-a.x,n.z-a.z)-Math.hypot(n.x-b.x,n.z-b.z));
    const msg=command(w,'escort',n,n,n,sel.length?sel:nearest.slice(0,n.kind==='exit'?4:2));
    api.banner(msg||'En camino · '+n.label,1000);
  }
  get('#help-call').onclick=()=>send(api.world().op?.aid);
  get('#field-signal').onclick=()=>api.locate(api.world().op?.signal);
  get('#boss-alert').onclick=()=>{
    const w=api.world(),boss=w.zombies.find(z=>z.alive&&z.boss);
    if(boss){api.locate(boss);command(w,'focus',boss)}
  };
  function update(w,view){
    const o=w.op;
    root.hidden=!w.started||w.ended||view.cameraMode==='fpv'||!!o?.outro||!!o?.intro;
    if(root.hidden){close();return}
    if(w!==lastWorld){
      close();lastMap='';lastObjective='';lastWorld=w;lastJump=-Infinity;
      showRecap(false);
      for(const id of ['field-support','field-power','mission-watch','minimap'])byId(id).hidden=!o;
    }
    for(const [i,b] of teams.entries()){
      const units=w.soldiers.filter(s=>s.alive&&teamOf(s)===i);
      set(b.querySelector('small'),String(units.length));
      b.setAttribute('aria-pressed',String(units.some(s=>s.selected)));
    }
    refreshPopup(w);
    if(!o){get('#boss-alert').hidden=true;return}
    const power=grid(w);
    set(get('#field-power small'),power.load+'/'+power.cap);
    get('#field-power').classList.toggle('over',power.load>power.cap||!w.power.online);
    set(get('#objective span'),missionStatus(w));
    if(!recap.hidden)refreshRecap(w);
    const objective=o.nodes.map(n=>n.id).join()+w.mapId;
    if(lastObjective!==objective){
      lastObjective=objective;
      get('#objective-list').innerHTML=o.nodes.map((n,i)=>'<button data-goal="'+i+'"></button>').join('');
      for(const b of root.querySelectorAll('[data-goal]'))b.onclick=()=>send(api.world().op.nodes[+b.dataset.goal]);
    }
    for(const [i,n] of o.nodes.entries()){
      const b=get('[data-goal="'+i+'"]');
      const usable=isAvailable(w,n);
      const crew=usable&&w.soldiers.some(s=>s.alive&&!s.downed&&s.assignment===n.id);
      b.dataset.state=n.done?'ok':crew?'working':usable?'ready':'wait';
      b.title=usable?(crew?'Equipo asignado · ':'Enviar al equipo · ')+n.label:lockedReason(w,n);
      const progress=n.kind==='dock'||n.kind==='escort'?' '+Math.ceil(n.hp)+'%':n.progress?' '+Math.floor(n.progress*100)+'%':crew?'':' ↗';
      set(b,n.done?'✓ '+n.label:usable?(crew?'➜ ':'')+n.label+progress:n.label+(w.waveIndex<n.ready?' · Ol. '+(n.ready+1):''));
      b.setAttribute('aria-label',n.label+' · '+b.title);
    }
    const aid=get('#help-call');
    aid.hidden=!o.aid;
    if(o.aid)set(aid,'✚ '+o.aid.label+' · '+(o.aid.progress?Math.floor(o.aid.progress*100)+'% · ':'')+Math.ceil(o.aid.left)+' s');
    const alert=get('#field-signal');
    alert.hidden=!o.signal;
    if(o.signal)set(alert,o.signal.label+' ↗');
    const boss=w.zombies.find(z=>z.alive&&z.boss),bossBtn=get('#boss-alert');
    bossBtn.hidden=!boss;
    if(boss){
      set(bossBtn.querySelector('span'),boss.boss+' · '+(boss.shield?'Escudo':'Fase '+boss.stage)+' · '+Math.ceil(boss.hp)+' ♥');
      bossBtn.querySelector('i').style.width=100*boss.hp/boss.maxHp+'%';
    }
    const report=frontReport(w);
    warning.hidden=!report.points.length;
    if(!warning.hidden)set(warning.querySelector('span'),report.points[0].label);
    if(lastTime!==w.time||!w.speed||w.tacView)radar(chart,w,view,report);
    lastTime=w.time;
    set(get('#minimap-title span'),o.pattern);
    const map=o.fronts.map(f=>f.id).join(',')+w.mapId;
    if(map!==lastMap){
      lastMap=map;
      get('#front-list').innerHTML=o.fronts.map((f,i)=>'<button data-side="'+i+'"></button>').join('');
      for(const b of root.querySelectorAll('[data-side]'))b.onclick=()=>api.locate(api.world().op.fronts[+b.dataset.side]);
    }
    for(const [i,f] of o.fronts.entries()){
      const b=get('[data-side="'+i+'"]'),left=Math.ceil(f.at-o.elapsed);
      const count=report.counts[i];
      b.classList.toggle('hot',count>0);
      b.classList.toggle('quiet',!count&&left<=0&&w.phase!=='prep');
      set(b,f.name+(count?' · '+count:left>0?' '+left+'s':''));
      b.title='Ir a '+f.name+' · '+count+' contactos visibles en 15 m';
    }
  }
  return {update,team,close,send,nextAlert};
}
