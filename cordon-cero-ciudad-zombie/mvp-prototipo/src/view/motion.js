// The simulation is fixed at 20 Hz. Keep adjacent poses on the view side so
// animation can run at the monitor's refresh rate without touching hit tests.
export class Motion {
  constructor() {
    this.history = new WeakMap();
    this.alpha = 1;
  }
  capture(actors) {
    for (const actor of actors) {
      let old = this.history.get(actor);
      if (!old) {
        old = { pose:{} };
        this.history.set(actor,old);
      }
      old.x=actor.x;
      old.y=actor.y || 0;
      old.z=actor.z;
      old.angle=actor.angle || 0;
      old.walkPhase=actor.walkPhase || 0;
    }
  }
  sample(actor) {
    const old = this.history.get(actor), t = this.alpha;
    if (!old || t>=1) return actor;
    const pose = old.pose;
    const dx = actor.x-old.x, dz = actor.z-old.z;
    if (dx*dx+dz*dz>4) return actor;
    const dy = (actor.y || 0)-old.y;
    pose.x = old.x + dx*t;
    pose.y = Math.abs(dy)>2.5 ? (actor.y || 0) : old.y + dy*t;
    pose.z = old.z + dz*t;
    const delta = (actor.angle || 0)-old.angle;
    const arc = delta - Math.round(delta/(Math.PI*2))*(Math.PI*2);
    pose.angle = actor.muzzleTimer>0 ? actor.angle : old.angle+arc*t;
    pose.walkPhase = old.walkPhase+((actor.walkPhase || 0)-old.walkPhase)*t;
    return pose;
  }
}
