// Footprints are expressed in the XZ plane. Positive Three.js yaw turns the
// local X axis towards -Z, whereas barricade angles are measured towards +Z.
const vehicleBoxes = new WeakMap();
const layouts = new WeakMap();
const routes = new WeakMap();
const EPS = 1e-6;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

function box(x, z, hw, hd, angle = 0) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x, z, hw, hd, c, s, angle };
}

export function vehicleFootprint(v) {
  let shape = vehicleBoxes.get(v);
  const angle = -(v.rot || 0);
  const hw = (v.w || 2.2) * .5, hd = (v.d || 4.4) * .5;
  if (!shape || shape.x !== v.x || shape.z !== v.z || shape.angle !== angle || shape.hw !== hw || shape.hd !== hd) {
    shape = box(v.x, v.z, hw, hd, angle);
    vehicleBoxes.set(v, shape);
  }
  return shape;
}

export function pointInFootprint(b, x, z, pad = 0) {
  x -= b.x; z -= b.z;
  return Math.abs(x * b.c + z * b.s) < b.hw + pad - EPS &&
    Math.abs(z * b.c - x * b.s) < b.hd + pad - EPS;
}

// Separating axes for a segment and an oriented rectangle. Open boundaries
// allow an actor already touching a wall to move along it or away from it.
export function segmentInFootprint(b, x1, z1, x2, z2, pad = 0) {
  const x = (x1 + x2) * .5 - b.x, z = (z1 + z2) * .5 - b.z;
  const dx = (x2 - x1) * .5, dz = (z2 - z1) * .5;
  const hw = b.hw + pad - EPS, hd = b.hd + pad - EPS;
  const u = dx * b.c + dz * b.s, v = dz * b.c - dx * b.s;
  return Math.abs(x * b.c + z * b.s) < hw + Math.abs(u) &&
    Math.abs(z * b.c - x * b.s) < hd + Math.abs(v) &&
    Math.abs(x * dz - z * dx) <= hw * Math.abs(v) + hd * Math.abs(u);
}

export function pushOutside(shape, actor, pad) {
  const x = actor.x - shape.x, z = actor.z - shape.z;
  const lx = x * shape.c + z * shape.s, lz = z * shape.c - x * shape.s;
  const px = shape.hw + pad - Math.abs(lx), pz = shape.hd + pad - Math.abs(lz);
  if (px <= EPS || pz <= EPS) return false;
  const ox = px < pz ? (lx >= 0 ? px : -px) : 0;
  const oz = px < pz ? 0 : (lz >= 0 ? pz : -pz);
  actor.x += ox * shape.c - oz * shape.s;
  actor.z += ox * shape.s + oz * shape.c;
  return true;
}

export function barricadeThickness(b) {
  return b.kind === 'bunker' ? .56 : b.kind === 'concrete' ? .52 : .44;
}

function sameObstacles(nav, world, infected) {
  if (nav.map !== world.mapDef || nav.buildings !== world.buildings ||
      nav.cars.length !== world.vehicles.length) return false;
  for (let i = 0; i < nav.cars.length; i++) {
    if (nav.cars[i] !== vehicleFootprint(world.vehicles[i])) return false;
  }
  if (infected) return true;
  // Invalidates even when a destroyed barricade is replaced in the same tick.
  let j = 0;
  for (const b of world.barricades) {
    if (b.hp <= 0) continue;
    if (nav.bars[j++] !== b) return false;
  }
  return j === nav.bars.length;
}

// Graphs are shared by all agents on one map, kept out of saved game state.
// Infected can climb vehicles. Keep a second graph for unsafe landings.
export function navigatorFor(world, profile = 'soldier') {
  let cache = layouts.get(world);
  if (!cache) { cache = {}; layouts.set(world, cache); }
  const infected = profile === 'infected' || profile === 'heavy' || profile === 'bypass';
  const old = cache[profile];
  if (old && sameObstacles(old, world, infected)) return old;
  const map = world.mapDef, bounds = map.bounds;
  const pad = profile === 'civilian' ? .4 : profile === 'heavy' ? .87 : .45;
  const cars = world.vehicles.map(vehicleFootprint);
  const bars = infected ? [] : world.barricades.filter(b => b.hp > 0);
  const obstacles = world.buildings.map(b => box(b.cx, b.cz, b.w / 2, b.d / 2));
  if (!infected || profile === 'bypass') obstacles.push(...cars);
  for (const b of bars) obstacles.push(box(b.x, b.z, (b.length || 2.2) / 2, barricadeThickness(b), b.angle));
  for (const side of [-1, 1]) {
    obstacles.push(box(side * (bounds.bridgeHalfW + 50), bounds.canalZ + 50, 50, 50));
  }
  if (profile === 'civilian') {
    const f = map.fobDepot, g = map.generator;
    if (f) obstacles.push(box(f.x + 1.1, f.z + 1.2, 2.8, 2.2));
    if (g) obstacles.push(box(g.x, g.z, 2.05, 1.66));
  }
  return cache[profile] = { map, bounds, cars, bars, buildings: world.buildings, obstacles, pad, graph: null };
}

function insideMap(nav, x, z) {
  const b = nav.bounds;
  return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
}

export function clearPath(nav, x, z, tx, tz) {
  if (!insideMap(nav, tx, tz)) return false;
  for (const b of nav.obstacles) if (segmentInFootprint(b, x, z, tx, tz, nav.pad)) return false;
  return true;
}

// A vault is an intentional crossing, never an animation on proximity alone.
export function sandbagCrossing(world, s, tx, tz) {
  if (!Number.isFinite(tx) || !Number.isFinite(tz)) return null;
  const nav = navigatorFor(world);
  const dx = tx - s.x, dz = tz - s.z;
  const length = Math.hypot(dx, dz);
  if (length < 1.8) return null;
  for (const b of nav.bars) {
    if (b.kind !== 'sandbag' || b.built < .4) continue;
    const c = Math.cos(b.angle), sn = Math.sin(b.angle);
    const side = (s.z-b.z)*c - (s.x-b.x)*sn;
    const normal = (dz*c - dx*sn) / length;
    if (Math.abs(side) > 1.3 || Math.abs(normal) < .75 || side*normal >= 0) continue;
    const along = (s.x-b.x)*c + (s.z-b.z)*sn;
    if (Math.abs(along) > b.length*.5) continue;
    const distance = (Math.abs(side)+1.08) / Math.abs(normal);
    if (distance > length) continue;
    const x = s.x + dx*distance/length, z = s.z + dz*distance/length;
    if (!clearPath(nav,x,z,x,z) || !clearPath(navigatorFor(world,'bypass'),s.x,s.z,x,z)) continue;
    const blocked = nav.bars.some(other => other.kind !== 'sandbag' && segmentInFootprint(
      box(other.x,other.z,other.length*.5,barricadeThickness(other),other.angle), s.x,s.z,x,z,.45));
    if (!blocked) return { x:s.x, z:s.z, dx:x-s.x, dz:z-s.z, t:0, dur:distance/s.speed };
  }
  return null;
}

// Only needed when a spawn or a new player-placed wall overlaps an actor.
export function placeOnStreet(nav, actor) {
  const b = nav.bounds;
  for (let pass = 0; pass < 4; pass++) {
    actor.x = clamp(actor.x, b.minX, b.maxX);
    actor.z = clamp(actor.z, b.minZ, b.maxZ);
    let changed = false;
    for (const obstacle of nav.obstacles) if (pushOutside(obstacle, actor, nav.pad + .025)) changed = true;
    if (!changed) return;
  }
  // A corner shared by multiple barriers can push in opposite directions.
  for (let r = .1; r <= 6; r += .2) {
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12;
      const x = actor.x + r * Math.cos(a), z = actor.z + r * Math.sin(a);
      if (clearPath(nav, x, z, x, z)) { actor.x = x; actor.z = z; return; }
    }
  }
}

function buildGraph(nav) {
  const nodes = [];
  for (const b of nav.obstacles) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const dx = sx * (b.hw + nav.pad + .115), dz = sz * (b.hd + nav.pad + .115);
      const x = b.x + dx * b.c - dz * b.s, z = b.z + dx * b.s + dz * b.c;
      if (clearPath(nav, x, z, x, z)) nodes.push({ x, z, edges: [] });
    }
  }
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    for (let j = 0; j < i; j++) {
      const b = nodes[j];
      if (!clearPath(nav, a.x, a.z, b.x, b.z)) continue;
      const cost = Math.hypot(a.x - b.x, a.z - b.z);
      a.edges.push({ index: j, cost });
      b.edges.push({ index: i, cost });
    }
  }
  return { nodes, distances: new Float64Array(nodes.length), previous: new Int32Array(nodes.length), closed: new Uint8Array(nodes.length) };
}

function route(nav, actor, tx, tz) {
  const { nodes, distances, previous, closed } = nav.graph ??= buildGraph(nav);
  const goal = { x: tx, z: tz };
  if (!clearPath(nav, tx, tz, tx, tz)) placeOnStreet(nav, goal);
  if (clearPath(nav, actor.x, actor.z, goal.x, goal.z)) return [goal];
  previous.fill(-1); closed.fill(0);
  for (let i = 0; i < nodes.length; i++) {
    const p = nodes[i];
    distances[i] = clearPath(nav, actor.x, actor.z, p.x, p.z) ? Math.hypot(actor.x - p.x, actor.z - p.z) : Infinity;
    p.estimate = Math.hypot(p.x - goal.x, p.z - goal.z);
  }
  for (;;) {
    let index = -1, best = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      if (closed[i]) continue;
      const estimate = distances[i] + nodes[i].estimate;
      if (estimate < best) { best = estimate; index = i; }
    }
    if (index < 0) return [];
    const p = nodes[index];
    if (clearPath(nav, p.x, p.z, goal.x, goal.z)) {
      const path = [goal];
      for (let i = index; i >= 0; i = previous[i]) path.push(nodes[i]);
      return path;
    }
    closed[index] = 1;
    for (const e of p.edges) {
      const d = distances[index] + e.cost;
      if (d < distances[e.index]) { distances[e.index] = d; previous[e.index] = index; }
    }
  }
}

// Return the next visible bend, null for a straight line, or the actor itself
// when there is no way through. Never treat a sealed path as arrival.
export function nextBend(nav, actor, tx, tz) {
  const x = actor.x, z = actor.z;
  if (clearPath(nav, x, z, tx, tz)) return null;
  let plan = routes.get(actor);
  const last = plan?.path.at(-1);
  if (plan?.nav !== nav || Math.abs(tx - plan.tx) + Math.abs(tz - plan.tz) > 1 ||
      (last && !clearPath(nav, x, z, last.x, last.z))) {
    const path = route(nav, actor, tx, tz);
    plan = { nav, tx, tz, path };
    routes.set(actor, plan);
  }
  const path = plan.path;
  while (path.length > 1) {
    const p = path[path.length - 2];
    if (!clearPath(nav, x, z, p.x, p.z)) break;
    path.pop();
  }
  return path.at(-1) || actor;
}
