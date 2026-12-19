import { clearPath, nextBend, placeOnStreet } from './navigation.js';

export const CIVILIAN_PACE = 1.55;
const exits = new WeakMap();

// The exit is a zone. Try another lane when a player cuts the bridge in half.
// If the entire bridge is sealed, retain the failed plan until the layout changes.
function chooseExit(nav, c) {
  const b = nav.map.bridgeZone;
  const left = b.minX + .65, right = b.maxX - .65;
  const z = Math.min(b.minZ + 1.35, nav.bounds.maxZ);
  const preferred = Math.max(left, Math.min(right, c.x * .63));
  const result = { nav, x: preferred, z, closed: true };
  for (let i = 0; i <= 20; i++) {
    const x = i === 0 ? preferred : left + (i - 1) * (right - left) / 19;
    if (!clearPath(nav, x, z, x, z) || nextBend(nav, c, x, z) === c) continue;
    result.x = x;
    result.closed = false;
    break;
  }
  exits.set(c, result);
  return result;
}

export function advanceCivilian(nav, c, dt, threat) {
  let goal = exits.get(c);
  if (goal?.nav !== nav) {
    if (!clearPath(nav, c.x, c.z, c.x, c.z)) placeOnStreet(nav, c);
    goal = chooseExit(nav, c);
  }
  c.vx = c.vz = 0;
  if (goal.closed || dt <= 0) return;
  const bend = nextBend(nav, c, goal.x, goal.z) || goal;
  const dx = bend.x - c.x, dz = bend.z - c.z;
  const distance = Math.hypot(dx, dz);
  if (distance < .00001) return;
  let mx = dx / distance, mz = dz / distance;
  // Dodge sideways only when there is room to rejoin the path. Panic must
  // never turn a civilian back into a wall or change the walking cadence.
  if (threat?.found && threat.dist2 < 36 && distance > 2.5) {
    const ex = threat.x - c.x, ez = threat.z - c.z;
    const side = mx * ez - mz * ex;
    if (mx * ex + mz * ez > 0 && Math.abs(side) < 2.2) {
      const shift = (side < 0 ? 1 : -1) * (.8 - Math.abs(side) * .32);
      const scale = 1 / Math.sqrt(1 + shift * shift);
      const ux = (mx - mz * shift) * scale, uz = (mz + mx * shift) * scale;
      const x = c.x + ux * 1.4, z = c.z + uz * 1.4;
      if (clearPath(nav, c.x, c.z, x, z) && clearPath(nav, x, z, bend.x, bend.z)) {
        mx = ux; mz = uz;
      }
    }
  }
  const stride = CIVILIAN_PACE * dt;
  let step = Math.min(distance, stride);
  if (distance < stride && bend !== goal) {
    // At a turn, intersect the next leg with this tick's stride circle so a
    // waypoint lying between ticks does not cause a momentary slowdown.
    const ox = c.x, oz = c.z;
    c.x = bend.x; c.z = bend.z;
    const after = nextBend(nav, c, goal.x, goal.z) || goal;
    const ax = after.x - c.x, az = after.z - c.z;
    c.x = ox; c.z = oz;
    const length = Math.hypot(ax, az);
    if (length > .0001) {
      const projection = (dx * ax + dz * az) / length;
      const extra = Math.sqrt(projection * projection + stride * stride - distance * distance) - projection;
      const x = bend.x + ax * extra / length, z = bend.z + az * extra / length;
      if (extra <= length && clearPath(nav, ox, oz, x, z)) {
        mx = (x - ox) / stride;
        mz = (z - oz) / stride;
        step = stride;
      }
    }
  }
  c.x += mx * step;
  c.z += mz * step;
  c.angle = Math.atan2(mz, mx);
  c.vx = mx * step / dt;
  c.vz = mz * step / dt;
  c.walkPhase += step * 3.2;
}
