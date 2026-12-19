import { barricadeThickness, clearPath, nextBend, segmentInFootprint, vehicleFootprint } from './navigation.js';

const roof = { bus: 3.03, firetruck: 2.67, ambulance: 2.52, van: 2.02, suv: 1.78, taxi: 1.45, police: 1.46, sedan: 1.5 };

// A glancing path can miss the roof but still catch the shoulders on a
// bumper. Share one visibility graph per actual collision radius and layout.
const detours = new WeakMap();
export function vehicleDetour(nav, z, tx, tz) {
  const radius = .42 * z.scale;
  let profiles = detours.get(nav);
  if (!profiles) { profiles = new Map(); detours.set(nav, profiles); }
  if (!profiles.has(radius)) profiles.set(radius, { ...nav, pad:radius, graph:null });
  return nextBend(profiles.get(radius), z, tx, tz);
}

// Intersect the actual path with the four sides, not a circle around the
// vehicle centre. A diagonal crossing of a bus can be several metres longer.
export function tryVehicleClimb(world, nav, z, v, mx, mz) {
  const b = vehicleFootprint(v);
  const dx = z.x - b.x, dz = z.z - b.z;
  const x = dx * b.c + dz * b.s, y = dz * b.c - dx * b.s;
  const u = mx * b.c + mz * b.s || 1e-10, w = mz * b.c - mx * b.s || 1e-10;
  const x0 = (-b.hw - x) / u, x1 = (b.hw - x) / u;
  const z0 = (-b.hd - y) / w, z1 = (b.hd - y) / w;
  const enter = Math.max(Math.min(x0, x1), Math.min(z0, z1));
  const leave = Math.min(Math.max(x0, x1), Math.max(z0, z1));
  const radius = z.scale * .42;
  if (enter > radius + .86 || leave < Math.max(enter, 0) + .25) return false;
  const end = leave + .88 + radius;
  const tx = z.x + mx * end, tz = z.z + mz * end;
  if (!clearPath(nav, z.x, z.z, tx, tz)) return false;
  for (const other of world.vehicles) {
    if (other !== v && segmentInFootprint(vehicleFootprint(other),z.x,z.z,tx,tz,radius)) return false;
  }
  for (const wall of world.barricades) {
    if (wall.hp <= 0) continue;
    const angle = wall.angle || 0;
    const bounds = { x:wall.x, z:wall.z, c:Math.cos(angle), s:Math.sin(angle), hw:(wall.length || 2.2)/2, hd:barricadeThickness(wall) };
    if (segmentInFootprint(bounds,z.x,z.z,tx,tz,radius)) return false;
  }
  const height = roof[v.type] || 1.65;
  const agile = z.type === 'rat' || z.type === 'runner' || z.type === 'crawler';
  const rise = Math.max(.25, Math.min(enter, leave - .13));
  // Measure progress in metres so slow effects and each archetype's actual
  // walking speed still apply, including while scrambling up the side.
  z.crossingVehicle = {
    id: v.id, x: z.x, z: z.z, mx, mz, enter: rise, leave, end, height, travelled: 0,
    ascent: Math.max(rise, height * (agile ? .58 : .87)), startY: z.y || 0,
  };
  z.angle = Math.atan2(mz, mx);
  z.leaping = true;
  return true;
}

export function advanceVehicleClimb(z, step, vehicle) {
  const p = z.crossingVehicle;
  const tilt = Math.abs(vehicle?.flipAngle || 0);
  const height = tilt ? p.height * Math.cos(tilt) + (vehicleFootprint(vehicle).hw + .48) * Math.sin(tilt) : p.height;
  p.travelled += step;
  const run = p.travelled - p.ascent;
  let distance;
  if (run < 0) {
    const t = p.travelled / p.ascent;
    distance = p.enter * t;
    z.y = p.startY + (height - p.startY) * t * (2 - t);
  } else {
    distance = Math.min(p.end, p.enter + run);
    const fall = Math.max(0, (distance - p.leave) / (p.end - p.leave));
    z.y = height * (1 - fall * fall);
  }
  z.x = p.x + p.mx * distance;
  z.z = p.z + p.mz * distance;
  if (distance >= p.end) {
    z.y = 0;
    z.crossingVehicle = null;
    z.leaping = false;
  }
}
