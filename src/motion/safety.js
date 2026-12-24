// Short-lived gravity directions only. No compass, raw event log or persistence.
// swerveDeg sits above the 90° between full tilt on either side (2 × maxTilt), so
// a swirl or pour within that reach cannot end an order at any speed.
export const SAFETY = Object.freeze({
  swerveDeg: 95, jumpDeg: 70, windowMs: 120, corroborationDeg: 20,
  impactMps2: 35, freeFallMps2: 2, freeFallMs: 75
});
const radians = Math.PI / 180;
const separation = (a,b) => Math.acos(Math.max(-1,Math.min(1,a.x*b.x+a.y*b.y+a.z*b.z))) / radians;

export class SwerveGuard {
  constructor() { this.recent=[]; }
  sample(g) {
    const q=this.recent;
    while (q.length && g.at-q[0].at>SAFETY.windowMs) q.shift();
    // A jump between neighbouring readings pauses. A fast but continuous turn
    // does not, even when it curves.
    let jolt=q.length>0 && separation(q.at(-1),g)>=SAFETY.jumpDeg;
    // Ending an order needs a real intermediate direction, well clear of both
    // ends, so one implausible event cannot do it even during an ordinary tilt.
    // Use net turn, never summed jitter.
    for (let i=0;i<q.length;i++) {
      const angle=separation(q[i],g);
      if (angle<SAFETY.swerveDeg) continue;
      jolt=true;
      for(let j=i+1;j<q.length;j++) {
        const a=separation(q[i],q[j]), b=separation(q[j],g);
        if (Math.min(a,b)>=SAFETY.corroborationDeg && a+b<=angle+8) return 'crashed';
      }
    }
    q.push(g);
    if(q.length>64)q.shift();
    return jolt ? 'jolt' : null;
  }
}

// Optional linear-motion safety cue. Absence of this signal does not prevent
// orientation play. A low reading alone is insufficient evidence of a drop.
export class ImpactGuard {
  constructor() { this.lowSince=null;this.lastAt=null;this.armed=false; }
  sample(a,at) {
    if (!a || ![a.x,a.y,a.z,at].every(Number.isFinite)) {this.lowSince=null;return false;}
    if (this.lastAt!==null && (at<=this.lastAt || at-this.lastAt>SAFETY.windowMs)) this.lowSince=null;
    this.lastAt=at;
    const magnitude=Math.hypot(a.x,a.y,a.z);
    if (magnitude>=SAFETY.impactMps2) return true;
    // Some browsers provide all-zero placeholders. Require a plausible
    // gravity reading before interpreting a low value as possible free fall.
    if (magnitude>5 && magnitude<15) this.armed=true;
    if (!this.armed) return false;
    if (magnitude>=SAFETY.freeFallMps2) this.lowSince=null;
    else if(this.lowSince===null)this.lowSince=at;
    return this.lowSince!==null && at-this.lowSince>=SAFETY.freeFallMs;
  }
}
