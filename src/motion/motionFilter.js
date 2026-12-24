import { MOTION_RULES } from '../domain/motionRules.js';
import { FIT } from './calibration.js';

const limit = x => Math.max(-MOTION_RULES.gripLimit,Math.min(MOTION_RULES.gripLimit,x));
export class MotionFilter {
  constructor() { this.reset(); }
  reset() { this.tipped = false; this.pitch = 0; this.roll = 0; this.lastAt = null; }
  sample(pitch, roll, at, profile = {}, responseMs = 100) {
    if (![pitch,roll,at].every(Number.isFinite)) { this.reset(); return null; }
    const elapsed = this.lastAt === null ? 0 : at - this.lastAt;
    if (elapsed < 0 || elapsed > MOTION_RULES.staleMs) { this.reset(); this.lastAt = at; return { pitch: 0, roll: 0, stopFlow: true, at }; }
    this.lastAt = at;
    const { deadband, maxTilt } = MOTION_RULES;
    const { fullTilt = maxTilt, rollReach = FIT.referenceRoll, noiseDeg = 0 } = profile;
    // Hysteresis applies only to starting. The stop is always the first raw
    // reading at or inside 10°, regardless of smoothing, weight or sensitivity.
    if (Math.abs(pitch) <= deadband) this.tipped = false;
    else if (Math.abs(pitch) >= MOTION_RULES.startTilt) this.tipped = true;
    const neutral = !this.tipped;
    // Preserve the physical stop zone even when the player's comfortable range is short.
    const target = neutral ? pitch : Math.sign(pitch) * (deadband +
      (Math.abs(pitch) - deadband) * (maxTilt - deadband) / (fullTilt - deadband));
    const previousRoll = this.roll, gain = FIT.referenceRoll / rollReach;
    const rollMs = 100 + Math.min(50,noiseDeg * 25);
    this.roll += (1 - Math.exp(-elapsed / rollMs)) * (limit(roll * gain) - this.roll);
    const speed = elapsed > 0 ? (this.roll - previousRoll) * 1000 / elapsed : 0;
    const noiseFloor = Math.max(5,Math.min(45,noiseDeg * gain * 2000 / rollMs));
    // A return to rest cancels inertia as well as any fractional portion.
    if (neutral) this.pitch = pitch;
    else this.pitch += (1 - Math.exp(-elapsed / responseMs)) * (limit(target) - this.pitch);
    return { pitch: Math.abs(this.pitch) < 2 ? 0 : this.pitch,
      roll: Math.abs(this.roll) < 2 ? 0 : this.roll,
      rollSpeed: Math.abs(speed) <= noiseFloor ? 0 : Math.max(-240,Math.min(240,speed)),
      stopFlow: neutral, at };
  }
}
