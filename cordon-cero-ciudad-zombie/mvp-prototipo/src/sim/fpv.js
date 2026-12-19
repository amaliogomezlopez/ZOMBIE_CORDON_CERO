// Shared by the camera, trigger and simulation. The observer never owns a weapon.
export function handsOccupied(s) {
  if (!s?.alive || s.downed || s.pinnedBy || s.draggedBy || s.passenger) return 'down';
  if (s.stunTimer > 0) return 'stun';
  if (s.draggingId) return 'rescue';
  if (s.airstrikeCallTimer > 0) return 'radio';
  if (s.reloadTimer > 0) return 'reload';
  if (s.handsBusy) return 'work';
  if (s.grenadeCooldown > 3.65) return 'grenade';
  return '';
}

// Match the squad rig's stride, crouch and crawl. Elevation already includes a vault.
export function eyeHeight(s, phase = s.walkPhase || 0) {
  if (s.downed || s.pinnedBy || s.draggedBy) return 0.39;
  const speed = Math.hypot(s.vx || 0, s.vz || 0);
  const moving = speed > 0.2;
  const swing = moving ? Math.min(0.63, speed * 0.145) : 0;
  const bob = swing * 0.072 * Math.cos(phase * 2);
  if (s.posture === 'prone' || s.stunTimer > 0) return 0.56 + (moving ? Math.cos(phase * 2) * 0.015 : 0);
  if (s.posture === 'crouch') return swing > 0.05 ? 1.36 + bob * 0.95 : 1.27;
  return 1.62 + bob;
}

export function fpvHitHeight(z, eyeY, slope, forward) {
  const relativeY = eyeY + slope * forward - (z.y || 0);
  const height = z.type === 'rat' ? 0.43 : z.lowProfile ? 0.76 : 1.88 * (z.scale || 1);
  return relativeY >= -0.02 && relativeY <= height + 0.04;
}
