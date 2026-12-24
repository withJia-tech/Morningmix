import { SwerveGuard } from './safety.js';
import { MOTION_RULES } from '../domain/motionRules.js';
export const angleDelta = (a,b) => ((a - b + 540) % 360) - 180;
const rad = Math.PI / 180;
// Project gravity onto the screen's lateral axis. Gamma alone can flip by
// almost 180° as the phone passes through upright, even on a tiny wrist twist.
function orientation(beta, gamma) {
  const c = Math.cos(beta*rad);
  const x = c*Math.sin(gamma*rad), y = Math.sin(beta*rad), z = c*Math.cos(gamma*rad);
  // At vertical, use the gravity projection in the pitch plane. Ease back
  // into beta farther away so a sideways rock alone cannot trigger pouring.
  const blend = Math.max(0,Math.min(1,(20-Math.abs(Math.abs(beta)-90))/10));
  const pitch = beta + blend*angleDelta(Math.atan2(y,z)/rad,beta);
  // Drawing uses the projection everywhere, so one stroke keeps its shape at any grip.
  return { pitch, roll: Math.asin(x)/rad, x, y, z, level: Math.atan2(y,z)/rad };
}
export const FIT = Object.freeze({ minPitch: 20, minRoll: 10, returnAngle: 5, referenceRoll: 25 });
const resting = (p,r) => Math.max(Math.abs(p),Math.abs(r)) <= FIT.returnAngle;

export class Calibration {
  constructor() { this.reset(); }
  reset(fit = false) {
    this.samples = []; this.neutral = null; this.lastAt = null; this.profile = null;
    this.swerve = new SwerveGuard();
    this.stage = fit ? 'fit_tilt' : null; this.peak = 0;
  }
  sample(sample) {
    if (!sample || ![sample.pitch,sample.roll,sample.at].every(Number.isFinite)) return { error: 'invalid_readings' };
    const { pitch, roll, x, y, z, level } = orientation(sample.pitch,sample.roll), at = sample.at;
    if (this.lastAt !== null && (at <= this.lastAt || at - this.lastAt > MOTION_RULES.staleMs)) {
      this.reset();
      return { error: 'stream_lost' };
    }
    this.lastAt = at;
    if (!this.neutral) {
      const first = this.samples[0];
      if (first && (Math.abs(angleDelta(pitch,first.pitch)) > 4 || Math.abs(roll-first.roll) > 4)) this.samples = [];
      this.samples.push({pitch,roll,at});
      const n = this.samples.length, start = this.samples[0], span = at - start.at;
      if (n >= 5 && span >= 400) {
        const mean = fn => this.samples.reduce((sum,s) => sum + fn(s),0) / n;
        const p = start.pitch + mean(s => angleDelta(s.pitch,start.pitch)), r = mean(s => s.roll);
        this.neutral = { pitch:p, roll:r };
        this.profile = { hz: (n - 1) * 1000 / span,
          noiseDeg: Math.sqrt(mean(s => angleDelta(s.pitch,p)**2 + (s.roll-r)**2)),
          fullTilt: MOTION_RULES.maxTilt, rollReach: FIT.referenceRoll };
        this.samples = [];
        return this.stage ? { fitting:this.stage } : { calibrated:true };
      }
      if (n > 256) this.samples.splice(1,1);
      return { calibrating:true };
    }
    const p = angleDelta(pitch,this.neutral.pitch), r = roll - this.neutral.roll;
    if (!this.stage) {
      const error=this.swerve.sample({x,y,z,at});
      if (error) return {error};
    }
    if (Math.abs(p) > MOTION_RULES.gripLimit || Math.abs(r) > MOTION_RULES.gripLimit) return { error:'reposition' };
    if (this.stage) {
      const tilt = this.stage === 'fit_tilt';
      this.peak = Math.max(this.peak,Math.abs(tilt ? p : r));
      if (this.peak >= (tilt ? FIT.minPitch : FIT.minRoll) && resting(p,r)) {
        if (tilt) {
          this.profile.fullTilt = Math.min(MOTION_RULES.maxTilt,this.peak);
          this.stage = 'fit_roll'; this.peak = 0;
        } else {
          this.profile.rollReach = this.peak;
          this.stage = null;
          return { calibrated:true };
        }
      }
      return { fitting:this.stage };
    }
    return { pitch:p, roll:r, at, aim:{ x:r, y:angleDelta(level,this.neutral.pitch) } };
  }
}
