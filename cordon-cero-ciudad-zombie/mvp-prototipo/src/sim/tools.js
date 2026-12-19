import { COSTS, TOOL_PHASE } from '../config.js';

// One rule for the dock, keyboard shortcuts and release of a placement drag.
const price = {
  ...COSTS, barricade:COSTS.barricadeSegment,
  recruitSniper:COSTS.recruitSnp, recruitRifle:COSTS.recruitFus,
};
const PREP = {lock:'PREP', reason:'Solo durante la preparación'};
const ASSAULT = {lock:'ASALTO', reason:'Solo durante el asalto o la extracción'};
const MAX = {lock:'MÁX', reason:'Se ha alcanzado el límite de unidades'};
const EN_ROUTE = {lock:'EN RUTA', reason:'El convoy ya está en camino'};
const ARMED = {lock:'LISTO',reason:'El Centauro está intacto y con los dos depósitos de munición llenos'};
export function tankFull(t) {
  return t?.active&&t.hp>=t.maxHp&&t.ammo>=t.maxAmmo&&t.mgAmmo>=t.maxMgAmmo;
}
function reachedLimit(list,max) {
  let count=0;
  for (const unit of list) {
    if (unit.alive!==false && ++count>=max) return true;
  }
  return false;
}
export function toolLock(w, tool) {
  const phase=TOOL_PHASE[tool];
  if (tool==='flare' && w.flares.length) return {lock:Math.ceil(w.flares[0].life)+'s', reason:'Ya hay una bengala encendida'};
  if (phase==='prep' && w.phase!=='prep') return PREP;
  if (phase==='active' && w.phase!=='active' && w.phase!=='extraction') return ASSAULT;
  if (tool==='turret' && reachedLimit(w.turrets,COSTS.maxTurrets)) return MAX;
  if (tool==='drone' && reachedLimit(w.drones,COSTS.maxDrones)) return MAX;
  if (tool==='medbay' && reachedLimit(w.medbays,COSTS.maxMedbays)) return MAX;
  if ((tool==='recruitSniper'||tool==='recruitRifle') && reachedLimit(w.soldiers,COSTS.maxSoldiers)) return MAX;
  const wait=Math.ceil(tool==='supply' ? w.supplyCooldown : tool==='tank' && !w.tank.active ? w.tank.cooldown||0 : 0);
  if (wait>0) return {lock:wait+'s',reason:'En espera · '+wait+' s'};
  if (tool==='supply' && w.truck.active) return EN_ROUTE;
  const cost=price[tool]||0;
  if (w.supplies<cost) return {lock:'$',reason:'Faltan suministros ('+Math.floor(w.supplies)+'/'+cost+')'};
  if (tool==='tank'&&tankFull(w.tank))return ARMED;
  return null;
}
