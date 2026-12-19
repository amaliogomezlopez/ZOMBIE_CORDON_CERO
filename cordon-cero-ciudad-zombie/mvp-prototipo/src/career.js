import { SQUAD_ROSTER } from './config.js';
import { MISSIONS, POSTCARDS } from './operations.js';

export const KITS = {
  standard:['Reglamentario','Versátil, sin penalizaciones.',0],
  shotgun:['Escopeta','Doble daño a corta distancia · alcance de 13 m.',0],
  marksman:['Precisión','+9 m de alcance y +35 % de daño · dispara más despacio.',0],
  silent:['Silenciador','Reduce un 80 % el ruido · −12 % de daño.',0],
  armor:['Perforante','Atraviesa blindajes y un segundo blanco · −20 % de munición.',1],
  fire:['Incendiaria','Prende al blanco · −25 % de munición.',2],
  heavy:['Ametralladora pesada','+60 % de cadencia y munición · marcha más lenta.',4],
  launcher:['Lanzagranadas','Explosión de área · baja cadencia y poca munición.',6],
};
export const SKILLS = {
  ING:[['Zapador','Minas de mayor alcance'],['Fortificador','Defensas un 25 % más resistentes']],
  MED:[['Cirugía','Reanimación acelerada'],['Socorro','Cura a compañeros cercanos']],
  MG:[['Cinta larga','+40 % de munición'],['Fuego de barrera','Ralentiza a sus blancos']],
  SNP:[['Ojo de águila','+8 m de alcance'],['Cazador','+35 % de daño a mutantes']],
  SGT:[['Intendencia','+45 suministros al comenzar'],['Veterano','+20 de salud para la escuadra']],
  TAC:[['Observador','+6 m de alcance'],['Granadero','Dos granadas adicionales']],
  FUS:[['Vanguardia','+35 de salud'],['Asalto','+18 % de cadencia']],
};
export const RANKS=['Recluta','Combatiente','Veterano','Élite'];
export const rankOf=xp=>Number(xp>=50)+Number(xp>=150)+Number(xp>=350);
export const badges=profile=>profile.medals.reduce((sum,n)=>sum+n,0);
export const freshCareer=()=>({
  medals:Array(MISSIONS.length).fill(0), roster:{}, best:{}, wins:0, kills:0, saved:0, mechanic:false,
  gear:{}, squads:{}, branch:{}, bonus:0, secrets:[], history:{}
});
const total=n=>Number.isSafeInteger(n)&&n>=0?n:0;
// Un archivo local parcial puede conservar los capítulos válidos aunque falte
// un equipo o un arma ya no esté en el catálogo.
export function readCareer(data){
  const profile=freshCareer();
  if(!Array.isArray(data?.medals))return profile;
  for(const [i,m] of MISSIONS.entries()){
    if(unlocked(profile,i))profile.medals[i]=Math.min(3,total(data.medals[i]));
    if(POSTCARDS[m.id]&&Array.isArray(data.secrets)&&data.secrets.includes(m.id))profile.secrets.push(m.id);
    for(const mode of ['clasico','tactico','asedio']){
      const key=m.id+'-'+mode;
      if(total(data.best?.[key]))profile.best[key]=data.best[key];
    }
    const h=data.history?.[i];
    if(h&&profile.medals[i])profile.history[i]={kills:total(h.kills),saved:total(h.saved),aid:total(h.aid),
      difficulty:['clasico','tactico','asedio'].includes(h.difficulty)?h.difficulty:'tactico'};
  }
  for(const {id} of SQUAD_ROSTER){
    const s=data.roster?.[id];
    if(s)profile.roster[id]={kills:total(s.kills),xp:total(s.xp),missions:total(s.missions),
      wounded:s.wounded===true,lost:s.lost===true};
    const kit=data.gear?.[id];
    if(typeof kit==='string'&&Object.hasOwn(KITS,kit)&&KITS[kit][2]<=badges(profile))profile.gear[id]=kit;
    if([0,1,2].includes(data.squads?.[id]))profile.squads[id]=data.squads[id];
    if([0,1].includes(data.branch?.[id]))profile.branch[id]=data.branch[id];
  }
  for(const k of ['wins','kills','saved'])profile[k]=total(data[k]);
  profile.mechanic=data.mechanic===true;
  profile.bonus=Math.min(90,total(data.bonus));
  return profile;
}
export function loadCareer(hardcore=false) {
  try {
    const data=JSON.parse(localStorage.getItem('cc_career_1_'+Number(hardcore)));
    return readCareer(data);
  } catch {return freshCareer()}
}
export function saveCareer(profile,hardcore=false) {
  try {
    localStorage.setItem('cc_career_1_'+Number(hardcore),JSON.stringify(profile));
    return true;
  } catch {return false}
}
// El archivo portátil solo incluye el expediente elegido. La lectura aplica
// la misma lista de campos y las mismas condiciones que el guardado local.
export function exportCareer(profile,hardcore=false){
  return JSON.stringify({game:'CordonCero',version:1,hardcore,profile:readCareer(profile)},null,2);
}
export function importCareer(text,hardcore=false){
  const invalid='El archivo no contiene un expediente válido de Cordón Cero.';
  let file;
  try {file=JSON.parse(text)}catch{throw Error(invalid)}
  const p=file?.profile;
  if(file?.game!=='CordonCero'||file.version!==1||typeof file.hardcore!=='boolean'||
     !Array.isArray(p?.medals)||p.medals.length!==MISSIONS.length||
     !p.medals.every(n=>[0,1,2,3].includes(n))||!Array.isArray(p.secrets)||
     !['roster','gear','squads','branch','history','best'].every(k=>p[k]&&typeof p[k]==='object'&&!Array.isArray(p[k]))||
     !['wins','kills','saved','bonus'].every(k=>total(p[k])===p[k])||typeof p.mechanic!=='boolean')throw Error(invalid);
  if(file.hardcore!==hardcore)throw Error('Esta copia pertenece a la campaña '+(file.hardcore?'extrema':'normal')+'. Selecciona ese expediente en el cuartel.');
  const profile=readCareer(p);
  if(profile.medals.some((n,i)=>n!==p.medals[i])||profile.wins<profile.medals.filter(Boolean).length)throw Error(invalid);
  return profile;
}
export function unlocked(profile,i) {
  return i===0 || profile.medals[i-1]>0;
}
export function applyCareer(w,profile) {
  const campaign=w.op.mode==='story';
  if(campaign) w.supplies+=profile.bonus;
  w.op.mechanic=campaign && profile.mechanic;
  w.op.medals=badges(profile);
  for(const s of w.soldiers){
    const reg=profile.roster[s.id];
    const reserve=campaign && (reg?.wounded || reg?.lost);
    if(reserve) {
      s.name='Reserva '+s.id.slice(1);
      s.reserve=true;
      s.accuracy=Math.max(.56,s.accuracy-.07);
    }
    const kit=profile.gear[s.id];
    s.kit=KITS[kit] && KITS[kit][2]<=badges(profile) ? kit : 'standard';
    s.xp=reserve?0:reg?.xp||0;
    s.branch=rankOf(s.xp)?profile.branch[s.id]:undefined;
    s.team=profile.squads[s.id] ?? defaultTeam(s);
    s.careerKills=reg?.kills||0;
    s.accuracy=Math.min(.97,s.accuracy+.013*rankOf(s.xp));
    if(s.kit==='shotgun'){s.range=13;s.damage*=2;s.fireRate*=.81;s.spread*=1.35}
    if(s.kit==='marksman'){s.range+=9;s.damage*=1.35;s.fireRate*=.72;s.spread*=.5}
    if(s.kit==='silent')s.damage*=.88;
    if(s.kit==='armor'){s.maxAmmo*=.8;s.pierceCount=Math.max(2,s.pierceCount)}
    if(s.kit==='fire')s.maxAmmo*=.75;
    if(s.kit==='heavy'){s.maxAmmo*=1.6;s.fireRate*=1.6;s.speed*=.8}
    if(s.kit==='launcher'){s.maxAmmo*=.28;s.fireRate=.72;s.damage=100;s.spread*=.6;s.splash=3.25}
    if(s.branch===0){
      if(s.role==='MG')s.maxAmmo*=1.4;
      if(s.role==='FUS')s.hp=s.maxHp+=35;
      if(s.role==='SNP')s.range+=8;
      if(s.role==='TAC')s.range+=6;
      if(s.role==='SGT')w.supplies+=45;
    }
    if(s.branch===1){
      if(s.role==='FUS')s.fireRate*=1.18;
      if(s.role==='TAC')s.grenades=s.maxGrenades+=2;
    }
    s.ammo=s.maxAmmo=Math.round(s.maxAmmo);
  }
  const officer=w.soldiers.find(s=>s.role==='SGT'&&s.branch===1);
  if(officer)for(const s of w.soldiers)if(s.team===officer.team)s.hp=s.maxHp+=20;
}
export function defaultTeam(s) {
  return [1,2,6,11].includes(+s.id.slice(1))?0:[3,4,7,12].includes(+s.id.slice(1))?1:2;
}
export function experience(s,w) {
  const bonus={MED:s.revives*30+(s.healXP||0),ING:s.welds*20+s.reloadsDone*8+w.barricadesBuilt*2,
    SGT:w.soldiers.filter(a=>a.alive).length*2,SNP:s.headshots*2,MG:Math.floor(s.kills/6),TAC:w.civsSaved};
  return Math.round(20+s.kills*.45+10*s.revives+(bonus[s.role]||0));
}
// Las mismas condiciones alimentan el informe y la ficha desplegable en la calle.
export function challenges(w){
  const o=w.op,i=o.index;
  const rescued=[12,18,14,0,10,16,15,0,15,18];
  const count=(n,max)=>({met:n>=max,mark:n+'/'+max});
  const percent=(hp,min)=>({met:hp>=min,mark:Math.floor(hp)+' %'});
  const silver=i===3?count(w.gratesWelded,2):i===7?count(o.aids,1):count(w.civsSaved,rescued[i]);
  let gold;
  if(i===2||i===6){
    const lost=w.replacements+w.soldiers.filter(s=>!s.alive).length;
    gold={met:lost===0,mark:lost+(lost===1?' baja':' bajas'),failed:lost>0};
  }else if(i===4||i===8){
    const done=o.nodes.filter(n=>n.done).length;
    gold={...count(done,o.nodes.length),met:o.early,failed:!o.early&&w.waveIndex>=4};
    if(gold.failed)gold.mark='Fuera de plazo';
  }else if(i===1||i===5){
    gold=percent(Math.min(...o.nodes.map(n=>n.hp)),i===1?70:60);
  }else if(i===9)gold=count(w.soldiers.filter(s=>s.alive&&!s.downed).length,10);
  else gold=percent(w.bridgeHp,i===0?80:75);
  return [{...silver,label:MISSIONS[i].secondary},{...gold,label:MISSIONS[i].gold}];
}
export function rating(w){
  if(!w.victory)return 0;
  const [silver,gold]=challenges(w);
  return silver.met?gold.met?3:2:1;
}
// Una misión terminada se liquida una vez. Los reintentos nunca gastan la reserva de la campaña.
export function settle(w,profile) {
  const o=w.op;
  if (!o || o.settled) return;
  o.settled=true;
  const key=w.mapId+'-'+w.difficulty;
  if(o.mode==='survival'){
    const best=profile.best[key]||0;
    profile.best[key]=Math.max(best,o.round-1);
    o.record=o.round-1>best;
    return;
  }
  if (!w.victory || o.mode!=='story') return;
  const before=badges(profile);
  const awards=o.awards={kits:[],promoted:[],wounded:[],lost:[],mechanic:!!o.mechanic&&!profile.mechanic};
  profile.wins++;
  profile.kills+=w.kills;
  profile.saved+=w.civsSaved;
  profile.mechanic ||= o.mechanic;
  profile.bonus=Math.min(90,30*o.aids);
  profile.medals[o.index]=Math.max(profile.medals[o.index],rating(w));
  const after=badges(profile);
  for(const [label,,stars] of Object.values(KITS))if(before<stars&&stars<=after)awards.kits.push(label);
  profile.history[o.index]={kills:w.kills,saved:w.civsSaved,aid:o.aids,difficulty:w.difficulty};
  for(const {id} of SQUAD_ROSTER){
    const s=w.soldiers.find(u=>u.id===id)??o.fallen[id];
    const rec=profile.roster[id]??={kills:0,xp:0,missions:0};
    if (!s||s.reserve) {rec.wounded=false;continue}
    const prior=rankOf(rec.xp);
    rec.kills+=s.kills;
    rec.xp+=experience(s,w);
    rec.missions++;
    rec.lost=Boolean(o.hardcore&&!s.alive);
    rec.wounded=!rec.lost&&(!s.alive||s.downed||s.hp<s.maxHp*.25);
    if(rec.lost)awards.lost.push(s.name);
    else {
      if(rec.wounded)awards.wounded.push(s.name);
      if(rankOf(rec.xp)>prior)awards.promoted.push(s.name);
    }
  }
}
