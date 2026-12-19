// El radar lee la misma instantánea que el resto del HUD. No revela acechadores
// ocultos ni cuenta dos veces un contacto entre dos entradas contiguas.
export const onRadar=z=>z.alive&&!z.hidden&&!z.under;
const distance2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
export function frontReport(w) {
  const {fronts,nodes,hazards}=w.op;
  const counts=fronts.map(()=>0),alarms=[];
  const {canalZ,bridgeHalfW}=w.mapDef.bounds;
  const urgent=(pt,label,rank)=>alarms.push({x:pt.x,z:pt.z,label,rank});
  for(const s of w.soldiers){
    if(!s.alive||s.passenger)continue;
    if(s.pinnedBy)urgent(s,'Placaje',95);
    else if(s.downed&&!s.draggedBy)urgent(s,'Herido',75);
  }
  for(const h of hazards){
    if(h.type==='tunnel')urgent(h,'Túnel',60);
    else if(['car','shock','hook','collapse','breach'].includes(h.type))urgent(h,h.title||'Impacto',85);
  }
  const sites=nodes.filter(n=>!n.done&&(n.kind==='dock'||(n.kind==='escort'&&w.waveIndex>=n.ready)));
  const civilians=w.civilians.filter(c=>c.alive&&!c.saved);
  let nearest=null;
  for(const z of w.zombies){
    if(!onRadar(z))continue;
    let d=15*15,lane=-1;
    for(let i=0;i<fronts.length;i++){
      const r=distance2(z,fronts[i]);
      if(r<d){lane=i;d=r}
    }
    if(lane>=0)counts[lane]++;
    if(z.z>canalZ-8&&Math.abs(z.x)<bridgeHalfW+3&&(!nearest||z.z>nearest.z))nearest=z;
    for(let i=sites.length-1;i>=0;i--)if(distance2(z,sites[i])<25){
      urgent(sites[i],sites[i].label,90);sites.splice(i,1);
    }
    for(let i=civilians.length-1;i>=0;i--)if(distance2(z,civilians[i])<12.25){
      urgent(civilians[i],'Civiles',80);civilians.splice(i,1);
    }
  }
  if(nearest)urgent(nearest,'Paso sur',100);
  const points=[];
  for(const a of alarms.sort((a,b)=>b.rank-a.rank)){
    if(!points.some(p=>distance2(a,p)<9*9))points.push(a);
  }
  return {counts,points};
}
