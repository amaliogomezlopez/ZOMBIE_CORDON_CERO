import { clearPath, navigatorFor, nextBend, placeOnStreet, segmentInFootprint } from './navigation.js';
import { clamp, dist2, killZombie, pushEvent, spawnDebrisBurst } from './world.js';

const plans = new WeakMap();
const convoyPlans = new WeakMap();
const pad = 1.35;
const box = (x,z,hw,hd) => ({x,z,hw,hd,c:1,s:0});

// Use the same oriented vehicles, walls, banks and buildings as pedestrians,
// with an extra track-width clearance and a lane extending to the spawn point.
function getPlan(world, tank) {
  const base = navigatorFor(world, 'civilian');
  const old = plans.get(tank);
  let towers = 0;
  for (const post of world.sniperPosts) if (!post.collapsed) towers++;
  if (old?.base === base && old.towers === towers &&
      old.turrets.length === world.turrets.length && old.turrets.every((t,i) => t === world.turrets[i]) &&
      old.medbays === world.medbays.length && old.lastTime <= world.time && old.lastX === tank.x && old.lastZ === tank.z) {
    return old;
  }
  const b = base.bounds;
  const obstacles = base.obstacles.slice();
  for (const t of world.turrets) obstacles.push(box(t.x,t.z,.71,.71));
  for (const p of world.sniperPosts) if (!p.collapsed) obstacles.push(box(p.x,p.z,1.66,1.66));
  for (const m of world.medbays) obstacles.push(box(m.x,m.z,1.31,1.31));
  const bounds = { minX:b.minX+pad, maxX:b.maxX-pad, minZ:b.minZ+2.7,
    maxZ:Math.max(world.mapDef.tankSpawn.z, b.maxZ, tank.z) };
  let nav = { bounds, pad, obstacles, graph:null };
  if (!clearPath(nav,tank.x,tank.z,tank.x,tank.z)) placeOnStreet(nav,tank);
  const plan = { nav, base, towers, turrets:world.turrets.slice(), medbays:world.medbays.length,
    goalX:0, goalZ:bounds.minZ, ram:null, scan:0 };
  // Never run over friendly cover when a detour exists. A completely sealed
  // road gets one second route search in which only cloth bags are breakable.
  if (nextBend(nav,tank,plan.goalX,plan.goalZ) === tank) {
    const bags=[];
    const rigid=obstacles.filter(o=>{
      const bag=base.bars.find(b=>b.kind==='sandbag' && b.x===o.x && b.z===o.z);
      if (bag) bags.push({bag, shape:o});
      return !bag;
    });
    if (bags.length) {
      nav={bounds,pad,obstacles:rigid,graph:null};
      plan.nav=nav;
      plan.bags=bags;
    }
    if (!bags.length || nextBend(nav,tank,plan.goalX,plan.goalZ)===tank) {
      plan.goalX=tank.x;
      plan.goalZ=tank.z;
      const g=nav.graph;
      let routeCost=0;
      for (let i=0; i<g.nodes.length; i++) {
        const n=g.nodes[i];
        if (g.closed[i] && (n.z < plan.goalZ || (n.z===plan.goalZ && g.distances[i]<routeCost))) {
          routeCost=g.distances[i];
          plan.goalX=n.x;
          plan.goalZ=n.z;
        }
      }
    }
  }
  plans.set(tank,plan);
  return plan;
}

function ramTarget(world,tank,nav,tx,tz) {
  let best=null, score=Infinity;
  for (const z of world.zombies) {
    if (!z.alive || z.fused || z.hidden || z.climbing || z.y > 1 || z.z > tank.z-1) continue;
    const dx=z.x-tank.x, dz=z.z-tank.z;
    if (dz < -12 || Math.abs(dx) > -dz*.72 || Math.abs(dx)>5) continue;
    const d2=dx*dx+dz*dz;
    if (d2 >= score || !clearPath(nav,tank.x,tank.z,z.x,z.z) || !clearPath(nav,z.x,z.z,tx,tz)) continue;
    best=z;
    score=d2;
  }
  return best;
}

// Keep the full 6.4 m truck footprint clear, including the tail when it
// backs out. Rebuild only after the fixed street geometry has changed.
export function driveConvoy(world,tr,goal,dt) {
  const base=navigatorFor(world);
  let nav=convoyPlans.get(tr);
  if (nav?.base!==base) {
    const b=base.bounds, half=b.bridgeHalfW-1.36;
    const bounds={minX:-half,maxX:half,minZ:world.mapDef.truckStop.z-1,
      maxZ:Math.max(world.mapDef.truckSpawn.z,world.mapDef.truckExit.z)};
    const obstacles=[];
    for (const o of base.obstacles) {
      if (o.z+o.hw+o.hd < bounds.minZ-3.3) continue;
      obstacles.push({...o, hw:o.hw+1.9*Math.abs(o.s),hd:o.hd+1.9*Math.abs(o.c)});
    }
    nav={base,bounds,obstacles,pad:1.32,graph:null};
    convoyPlans.set(tr,nav);
  }
  const p=nextBend(nav,tr,goal.x,goal.z) || goal;
  const dx=p.x-tr.x,dz=p.z-tr.z,d=Math.hypot(dx,dz);
  let blocked=d<.02;
  if (!blocked) {
    const step=Math.min(d,tr.speed*dt)/d;
    const x=tr.x+dx*step,z=tr.z+dz*step;
    const t=world.tank;
    // Let an advancing tank merge ahead of the faster convoy. A moving
    // vehicle is not a permanent road closure, so do not abort the delivery.
    if (tr.phase==='in' && t.active && t.driveSpeed>0 && tr.z>t.z && z<t.z+6 &&
        t.z>goal.z-6 && Math.abs(x-t.x-Math.cos(t.angle)*4)<4) return 'driving';
    if (t.active && Math.abs(t.x-x)<3.15 && Math.abs(t.z-z)<5.75) {
      blocked=true;
    } else {
      tr.x=x;
      tr.z=z;
      tr.steer=clamp(Math.atan2(dx*(tr.phase==='in'?1:-1),Math.abs(dz)),-.43,.43);
    }
  }
  tr.blockedTime=blocked?(tr.blockedTime||0)+dt:0;
  if (dist2(tr.x,tr.z,goal.x,goal.z)<.1) return 'arrived';
  return tr.blockedTime >= 2.5 ? 'blocked' : 'driving';
}

export function advanceTank(world,tank,dt) {
  const plan=getPlan(world,tank);
  const {nav}=plan;
  // Sweep laterally at the street mouth instead of falling back behind the squad.
  if (tank.z < nav.bounds.minZ+1.5 && world.time >= plan.scan) {
    let best=null, d=Infinity;
    for (const z of world.zombies) {
      if (!z.alive || z.fused || z.hidden || z.z > tank.z+3) continue;
      const d2=dist2(z.x,z.z,tank.x,tank.z);
      if (d2 < d && clearPath(nav,tank.x,tank.z,z.x,plan.goalZ)) { best=z; d=d2; }
    }
    if (best) plan.goalX=best.x;
  }
  const patrol=tank.command==='patrol';
  const gx=patrol ? clamp(tank.patrolX+Math.cos(world.time*.31)*7,nav.bounds.minX,nav.bounds.maxX):plan.goalX;
  const gz=patrol ? clamp(tank.patrolZ+Math.sin(world.time*.31)*4,nav.bounds.minZ,nav.bounds.maxZ):plan.goalZ;
  const p=nextBend(nav,tank,gx,gz);
  let tx=p?.x ?? gx, tz=p?.z ?? gz;
  if (world.time >= plan.scan) {
    plan.scan=world.time+.24;
    plan.ram=ramTarget(world,tank,nav,tx,tz);
  }
  const ram=plan.ram;
  if (!patrol && ram && ram.alive && ram.z < tank.z-1 && clearPath(nav,tank.x,tank.z,ram.x,ram.z)
      && clearPath(nav,ram.x,ram.z,tx,tz)) {
    tx=ram.x;
    tz=ram.z;
  }
  tank.goalX=tx;
  tank.goalZ=tz;
  const d=Math.hypot(tx-tank.x,tz-tank.z);
  tank.driveSpeed=0;
  if (d > .015) {
    const turn=Math.atan2(tz-tank.z,tx-tank.x)-tank.angle;
    const diff=Math.atan2(Math.sin(turn),Math.cos(turn));
    tank.angle+=clamp(diff,-dt*2.85,dt*2.85);
    if (Math.abs(diff)<.62) {
      const step=Math.min(d,(tank.speed || 5.8)*dt);
      const x=tank.x+Math.cos(tank.angle)*step, z=tank.z+Math.sin(tank.angle)*step;
      const tr=world.truck;
      const yielding=tr.active && Math.abs(tr.x-x)<3.15 && Math.abs(tr.z-z)<5.75;
      if (!yielding && clearPath(nav,tank.x,tank.z,x,z) && clearPath(nav,x,z,tx,tz)) {
        tank.x=x;
        tank.z=z;
        tank.driveSpeed=step/dt;
      }
    }
  }
  plan.lastTime=world.time;
  plan.lastX=tank.x;
  plan.lastZ=tank.z;
  tank.state=tank.driveSpeed ? (ram?.alive ? 'Arrollando' : 'Avanzando') : d > .015 ? 'Maniobrando' : 'Vanguardia';
  if (!tank.driveSpeed) return;
  const c=Math.cos(tank.angle), s=Math.sin(tank.angle);
  if(plan.bags) for(const {bag,shape} of plan.bags) {
    if (!segmentInFootprint(shape,tank.x,tank.z,tank.x+c,tank.z+s,pad)) continue;
    bag.hp=0;
    world.barricades.splice(world.barricades.indexOf(bag),1);
    world.cameraShake=Math.min(1,world.cameraShake+.19);
    spawnDebrisBurst(world,bag.x,bag.z,10,.88,[0x8c6b43,0xc0ad7b,0x535846]);
    pushEvent(world,'break',{x:bag.x,z:bag.z});
  }
  // A single impact at the leading tread, including deployment. A surviving
  // mutant is knocked aside and cannot take the same hit every simulation tick.
  for (let i=world.zombies.length-1;i>=0;i--) {
    const z=world.zombies[i];
    if (!z.alive || z.fused || z.under || z.climbing || z.y>1.3 || z.nextImpact>world.time) continue;
    const dx=z.x-tank.x, dz=z.z-tank.z;
    const along=dx*c+dz*s, side=dz*c-dx*s;
    if (along<-.72 || along>2.47 || Math.abs(side)>1.48) continue;
    z.nextImpact=world.time+1.25;
    z.hp-=285;
    z.hitFlash=.18;
    if (z.hp<=0) {
      killZombie(world,z);
      tank.runOver=(tank.runOver || 0)+1;
    } else {
      const push=(side<0?-1:1)*(2.06-Math.abs(side));
      z.x-=s*push;
      z.z+=c*push;
      z.slowTimer=.42;
      z.slowMult=.5;
    }
    pushEvent(world,'blood',{x:z.x,z:z.z,y:.42,dx:c,dz:s,count:8,scale:.82});
  }
}
