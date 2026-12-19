// Dialogue uses simulation time. It never advances the random stream used for aim and damage.
import { BARKS } from '../config.js';

const exchanges = {
  weld: ['welding', 'watchDoor'],
  power: ['fixingPower', 'watchDoor'],
  reloadTurret: ['feedingTurret', 'watchDoor'],
  rescueCiv: ['rescueCiv', 'clearRoute'],
  escortCiv: ['escortCiv', 'clearRoute'],
  revive: ['goingForAlly', 'watchDoor'],
  repairTank: ['tankTools', 'watchDoor'],
  repairTower: ['towerTools', 'watchDoor'],
  resupplyAlly: ['takeAmmo', 'watchDoor'],
  healMedbay: ['goingToMedic', 'watchDoor'],
  protectVip: ['protectVip', 'watchDoor'],
  resupplySelf: ['fetchAmmo', 'watchDoor'],
  barricade: ['building', 'watchDoor'],
};
const radio = new WeakMap();

// The array is recreated by restartCurrentLevel and switchMap. Pending replies and
// old cooldowns cannot leak into a new attempt, even if the world object is reused.
function channel(w) {
  let r = radio.get(w.bubbles);
  if (!r) {
    r = { rotation:new Map(), last:new Map(), next:0.9, reply:null, index:0, prep:-1 };
    radio.set(w.bubbles,r);
  }
  return r;
}

function lineFor(r, lines, soldier, time) {
  const offset = r.rotation.get(lines) ?? (String(soldier.id).length + (soldier.name?.length || 0) + Math.floor(time*7));
  r.rotation.set(lines,offset+1);
  return lines[offset % lines.length];
}

export function speak(w,s,lines,tone='white',ttl=2.9,priority=1) {
  if (!s || s.alive===false || !lines?.length) return false;
  const r = channel(w);
  const isSet = Array.isArray(lines);
  const existing = w.bubbles.find(b => b.entityId===s.id);
  if (existing && existing.ttl>0 && (existing.priority>priority ||
      (existing.priority===priority && priority<4 && w.time-existing.at<1.15))) return false;
  // A second soldier reporting the same ordinary event shouldn't fill the screen.
  if (priority<4 && isSet && w.time-(r.last.get(lines) ?? -100)<(priority===3 ? 2 : 4)) return false;
  if (!existing && w.bubbles.length>=3) {
    let candidate = 0;
    for (let i=1;i<w.bubbles.length;i++) {
      const a=w.bubbles[i], b=w.bubbles[candidate];
      if (a.priority<b.priority || (a.priority===b.priority && a.ttl<b.ttl)) candidate=i;
    }
    const lowest=w.bubbles[candidate];
    if (priority<lowest.priority || (priority===lowest.priority && priority<4 && w.time-lowest.at<1)) return false;
    w.bubbles.splice(candidate,1);
  }
  const text = isSet ? lineFor(r,lines,s,w.time) : lines;
  if (isSet) r.last.set(lines,w.time);
  const b = existing || {id:w.nextId++, entityId:s.id};
  Object.assign(b,{text,tone,ttl,priority,at:w.time,x:s.x,z:s.z,y:(s.y||0)+(s.isVehicle?2.8:2.35)});
  if (!existing) w.bubbles.push(b);
  s.lastSpeech={text,tone,until:w.time+ttl};
  s.lastSpokeAt=w.time;
  if (priority>=3) r.reply=null;
  r.next=Math.max(r.next,w.time+(priority>=3?2.4:1.55));
  return true;
}

// An intervention can end a pin or avert a last stand before the text expires.
// Keep the tactical bubble and the first-person fallback in sync.
export function clearDistress(w,s,revived=false) {
  const b=s.lastSpeech;
  s.lastStandWarned=false;
  if (!b || !(BARKS.lastStand.includes(b.text) || BARKS.pounced.includes(b.text) ||
      (revived && BARKS.downed.includes(b.text)))) return;
  const i=w.bubbles.findIndex(item=>item.entityId===s.id);
  if (i>=0) w.bubbles.splice(i,1);
  s.lastSpeech=null;
}

const available = (w,s) => s.alive && !s.downed && !s.pinnedBy && !s.panic && !s.stunTimer
  && !s.airstrikeCallTimer && w.time-(s.lastSpokeAt ?? -20)>6 && !(s.barkCooldown>0);
const freeToCover = s => !s.draggingId && !s.carryingCrate && s.ammo>0 && !s.lowHpRetreat &&
  (!s.order || ['move','cover','escortAlly','escortCiv','protectVip'].includes(s.order.type));

export function updateDialogue(w,bb) {
  const r=channel(w);
  if (w.time<r.next || w.ended) return;
  r.next=w.time+.35;
  if (w.bubbles.length>=2 || w.bubbles.some(b=>b.priority>=3)) return;
  const squad=w.soldiers;
  if (r.reply) {
    const {lead,action,answer,until,phase,opener} = r.reply;
    r.reply=null;
    if (until>=w.time && phase===w.phase && lead.alive && !lead.downed && !lead.pinnedBy &&
        lead.lastSpeech?.text===opener && (action ? lead.order?.type===action : !bb.totalThreats)) {
      let closest=null, best=15*15;
      for (const other of squad) {
        if (other===lead || !available(w,other) || !freeToCover(other)) continue;
        const d=(other.x-lead.x)**2+(other.z-lead.z)**2;
        if (d<best) {closest=other;best=d;}
      }
      const lines=answer==='standByReply' ? BARKS.standByReply[BARKS.standBy.indexOf(opener)] : BARKS[answer];
      if (closest && speak(w,closest,lines,'cyan',2.45,1)) {
        r.next=w.time+4.4;
        bb.lastGlobalBark=w.time;
        return;
      }
    }
  }
  for (let j=0; j<squad.length; j++) {
    const i=(r.index+j)%squad.length;
    const s=squad[i];
    if (!available(w,s)) continue;
    const action=s.order?.type;
    let pair=exchanges[action];
    if (pair && s.lastCallOrder===s.order) continue;
    if (!pair && w.phase==='prep' && !bb.totalThreats && r.prep!==w.waveIndex && freeToCover(s)) {
      pair=['standBy','standByReply'];
    }
    if (!pair || w.time-(r.last.get(BARKS[pair[0]]) ?? -100)<11) continue;
    if (!speak(w,s,BARKS[pair[0]],'white',2.7,1)) continue;
    if (pair[0]==='standBy') r.prep=w.waveIndex;
    else s.lastCallOrder=s.order;
    s.barkCooldown=6;
    bb.lastGlobalBark=w.time;
    r.index=(i+1)%squad.length;
    r.reply={lead:s,action:pair[0]==='standBy'?null:action,answer:pair[1],opener:s.lastSpeech.text,until:w.time+3.4,phase:w.phase};
    r.next=w.time+1.85;
    return;
  }
}
