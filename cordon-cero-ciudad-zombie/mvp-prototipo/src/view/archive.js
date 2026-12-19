import { badges, exportCareer, freshCareer, importCareer } from '../career.js';
import { MISSIONS } from '../operations.js';
import { icon } from './toolIcons.js';

const summary=p=>p.medals.filter(Boolean).length+' / '+MISSIONS.length+' misiones · '+
  badges(p)+' ★ · '+p.saved+' evacuados · '+p.secrets.length+' / 2 postales';

export function openArchive(profile,hardcore,replace){
  const box=document.createElement('dialog');
  const mode=hardcore?'extrema':'normal';
  box.id='career-archive';
  box.setAttribute('aria-labelledby','archive-title');
  box.innerHTML=`
    <div class="ops-head"><button id="archive-close" aria-label="Volver al cuartel">${icon('close')}</button>
      <h2 id="archive-title">Campaña ${mode}</h2></div>
    <div class="archive-body">
      <strong class="file-kicker">${summary(profile)}</strong>
      <p>La copia incluye el pelotón, la armería, las medallas, las postales y los récords de este expediente. Las oleadas en curso quedan fuera.</p>
      <div class="archive-controls">
        <button id="archive-export">Descargar copia</button>
        <button id="archive-import">Cargar copia</button>
        <button id="archive-new">Empezar de cero</button>
        <input type="file" id="archive-file" accept=".json,application/json" hidden>
      </div>
      <div id="archive-preview" role="status" hidden></div>
      <div id="archive-actions" class="archive-controls" hidden>
        <button id="archive-back">Cancelar</button>
        <button id="archive-confirm"></button>
      </div>
    </div>`;
  document.body.append(box);
  const el=id=>box.querySelector('#archive-'+id);
  const input=el('file'), preview=el('preview'), actions=el('actions');
  let draft=null;
  function show(message='',next=null,reset=false){
    draft=next;
    preview.textContent=message;
    preview.hidden=!message;
    actions.hidden=!draft;
    el('confirm').textContent=reset?'Reiniciar campaña '+mode:'Sustituir expediente';
    if(draft)el('back').focus();
  }
  el('export').onclick=()=>{
    const blob=new Blob([exportCareer(profile,hardcore)],{type:'application/json'});
    const link=document.createElement('a');
    link.download='Cordon-Cero-'+mode+'-'+new Date().toISOString().slice(0,10)+'.json';
    link.href=URL.createObjectURL(blob);
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  };
  el('import').onclick=()=>{show();input.value='';input.click()};
  input.onchange=async()=>{
    const file=input.files[0];
    if(!file)return;
    if(file.size>65536){show('El archivo es demasiado grande para ser un expediente.');return}
    try{
      const data=await file.text();
      if(!box.open||file!==input.files[0])return;
      const next=importCareer(data,hardcore);
      show('La copia sustituirá tu campaña '+mode+'.\n'+summary(next),next);
    }catch(error){show(error.message)}
  };
  el('new').onclick=()=>{
    input.value='';
    show('Se perderá todo el progreso de la campaña '+mode+', incluidos los récords y las postales. Puedes descargar una copia antes de reiniciar.',freshCareer(),true);
  };
  el('back').onclick=()=>{show();el('close').focus()};
  el('confirm').onclick=()=>{
    if(!draft)return;
    box.close();
    replace(draft);
  };
  el('close').onclick=()=>box.close();
  box.onclose=()=>box.remove();
  box.showModal();
}
