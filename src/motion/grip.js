import { Calibration } from './calibration.js';
import { MotionFilter } from './motionFilter.js';
import { responseForMass } from '../domain/handling.js';

// Portable input stage. Feed receipt times in monotonic milliseconds.
// Hosts own their game clocks, world, rules and authoritative actions.
export class Grip {
  constructor(options) {
    this.calibration = new Calibration();
    this.filter = new MotionFilter();
    this.reset(options);
  }
  reset({fit=false,massG=null}={}) {
    this.calibration.reset(fit);
    this.filter.reset();
    this.massG = massG;
  }
  get profile() {
    const profile = this.calibration.profile;
    return profile ? Object.freeze({...profile}) : null;
  }
  sample(input,toolG) {
    const result = this.calibration.sample(input);
    if (result.error) { this.reset(); return result; }
    if (result.at === undefined) return result;
    const responseMs = responseForMass(toolG,this.massG);
    const control = this.filter.sample(result.pitch,result.roll,result.at,this.calibration.profile,responseMs);
    if (!control) { this.reset(); return {error:'invalid_readings'}; }
    return { ...result, control, responseMs };
  }
}
