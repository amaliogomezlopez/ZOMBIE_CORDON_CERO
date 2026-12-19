import { eyeHeight, handsOccupied } from '../sim/fpv.js';
import { updateFpvProps } from './viewmodel.js';

// One pose sample for the first-person camera and the overhead character.
// Never steer the soldier while observing, even on a frame with no simulation tick.
export function updateFpvCamera(view, s, shake) {
  const { world, camera } = view;
  const pose = view.motion.sample(s);
  const phase = pose.walkPhase || 0;
  const action = handsOccupied(s);
  const down = action === 'down';
  const stunned = action === 'stun';
  const manual = !action && world.fpvAim?.id === s.id;
  const scoped = !action && (s.kit==='marksman'||s.role==='SNP'&&!['shotgun','launcher','heavy'].includes(s.kit));
  const now = world.time;
  const struggle = s.pinnedBy ? Math.sin(now * 11.5 + phase * 0.35) : 0;
  const dropping = down || stunned;
  view.fpvAction = action;
  view.fpvScoped = scoped;
  view.fpvPostId = scoped ? s.postId : null;
  view._setFov(scoped ? 18 : (down ? 76 : 64));

  const eyeY = (pose.y || 0) + eyeHeight(s, phase);
  const fall = view.fpvFall;
  if (fall.down !== dropping) {
    // Smooth only the fall and recovery. Position, stride and aim have no second
    // interpolation or camera lag. Changing soldier must always cut immediately.
    fall.down = dropping;
    fall.start = fall.ready && world.speed > 0 ? now : -1;
    fall.fromY = camera.position.y;
    fall.fromRoll = fall.roll;
    fall.fromPitch = view.fpvPitch;
  }
  fall.ready = true;
  const t = Math.min(1, Math.max(0, (now - fall.start) / (dropping ? 0.29 : 0.23)));
  const u = t * t * (3 - 2 * t);
  const y = t === 1 ? eyeY : fall.fromY + (eyeY - fall.fromY) * u;

  // A pounce can come from behind. Once on the ground the soldier is lying
  // on their back looking up at the attacker, no longer aiming their weapon.
  if (!s.pinnedBy) fall.attacker = null;
  else if (fall.attacker?.id !== s.pinnedBy) {
    fall.attacker = world.zombies.find(z => z.id === s.pinnedBy && z.alive);
  }
  const attacker = fall.attacker;
  const yaw = manual ? world.fpvAim.yaw : attacker ? attacker.angle + Math.PI : pose.angle;
  const cx = Math.cos(yaw), cz = Math.sin(yaw);
  // A supine soldier's head lies behind their centre, clear of the attacker.
  const back = down ? (attacker ? 1.47 * attacker.scale + 0.25 : 1.18) * u : 0;
  const x = pose.x - cx * back;
  const z = pose.z - cz * back;
  let pitch = 0;
  view.fpvTargetDistance = null;
  if (manual) {
    pitch = world.fpvAim.pitch;
  } else if (down) {
    pitch = s.pinnedBy ? -0.22 + 0.045 * struggle : s.draggedBy ? 0.35 : 0.21;
  } else if (stunned) {
    pitch = -0.07;
  } else if (action === 'radio') {
    if (Number.isFinite(s.airstrikeTargetX) && Number.isFinite(s.airstrikeTargetZ)) {
      pitch = Math.atan2(-y, Math.hypot(s.airstrikeTargetX - x, s.airstrikeTargetZ - z));
    }
  } else if (action === 'rescue' || action === 'work' || action === 'reload') {
    pitch = action === 'rescue' ? -0.20 : -0.32;
  } else if (Number.isFinite(s.aimTargetX) && Number.isFinite(s.aimTargetY) && Number.isFinite(s.aimTargetZ)) {
    const horizontal = Math.hypot(s.aimTargetX - x, s.aimTargetZ - z);
    pitch = Math.atan2(s.aimTargetY - y, Math.max(0.001, horizontal));
    view.fpvTargetDistance = Math.hypot(horizontal, s.aimTargetY - y);
  } else if (s.isElevated) {
    pitch = Math.atan2(1 - y, 24);
  }

  const roll = down ? -0.43 + struggle * 0.07 : stunned ? -0.2 * Math.min(1, s.stunTimer) : 0;
  fall.roll = fall.fromRoll + (roll - fall.fromRoll) * u;
  view.fpvYaw = yaw;
  view.fpvPitch = manual ? pitch : fall.fromPitch + (pitch - fall.fromPitch) * u;
  camera.position.set(x, y, z);
  // Local -Z forward, roll around the line of sight. Keep the centre of the
  // reticle on the same angle as the tactical rig, including during recoil.
  camera.rotation.set(view.fpvPitch, -yaw - Math.PI / 2,
    fall.roll + Math.sin(now * 38) * Math.min(0.022, shake * 0.023), 'YXZ');

  const flash = !action && s.muzzleTimer > 0;
  updateFpvProps(view, s, action, phase, struggle);
  view.fpvViewGroup.visible = !scoped && !dropping;
  view.fpvFlashSprite.visible = view.fpvViewGroup.visible && flash;
  if (!view.fpvViewGroup.visible) return;
  const recoil = action ? 0 : (s.recoil || 0);
  const moving = Math.hypot(s.vx || 0, s.vz || 0) > 0.2;
  const bobX = moving ? Math.sin(phase) * 0.009 : Math.sin(now * 1.8) * 0.002;
  const bobY = moving ? Math.abs(Math.cos(phase)) * 0.012 : Math.cos(now * 1.6) * 0.002;
  const lowered = action || (!flash && s.ammo <= 0);
  const tilt = lowered ? (action === 'reload' ? 0.42 : -0.3) : 0;
  view.fpvGunPivot.position.set(0.24 + bobX, -0.22 - bobY + recoil * 0.014 - (lowered ? 0.088 : 0), -0.44 + recoil * 0.065);
  view.fpvGunPivot.rotation.set(recoil * 0.094 - (lowered ? 0.16 : 0), -0.025, bobX * 0.6 + tilt);
  if (flash) view.fpvFlashSprite.material.rotation = s.ammo * 2.14;
}
