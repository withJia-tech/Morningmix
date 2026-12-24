// Shared deterministic control contract; no sensor or browser access.
export const MOTION_RULES = Object.freeze({ deadband: 10, maxTilt: 45,
  startTilt: 11, staleMs: 250, gripLimit: 55 });
export const ACTIVE_STATES = Object.freeze(['requesting','waiting','calibrating','fit_tilt','fit_roll','active']);
export const STOP_STATES = Object.freeze(['paused','jolt','denied','permission_blocked','unsupported',
  'insecure','no_readings','stream_lost','rotated','reposition','invalid_readings',
  'unstable','fit_timeout','background','permission_timeout','security_restriction','error']);
export function flowForPitch(pitch) {
  if (!Number.isFinite(pitch)) return 0;
  return Math.min(1,Math.max(0,(Math.abs(pitch) - MOTION_RULES.deadband) / (MOTION_RULES.maxTilt - MOTION_RULES.deadband)));
}
// A bounded game response, relative to 2 mPa·s whole milk. No fluid simulation.
export const portionRate = recipe => recipe.maxRate / recipe.portion * Math.min(1,Math.sqrt(2 / recipe.viscosityMpaS));

// Trapezoidal integration reduces sample-rate bias during a tilt. Keep the remainder
// across uneven sensor intervals, never unused whole portions or time at rest.
export function integratePour(credit, recipe, flow, elapsedMs, previousFlow) {
  if (!(flow > 0 && flow <= 1 && elapsedMs > 0 && elapsedMs <= MOTION_RULES.staleMs))
    return { credit: 0, due: 0 };
  const total = credit + (previousFlow + flow) * .5 * portionRate(recipe) * elapsedMs / 1000;
  const due = Math.floor(total + 1e-9);
  return { credit: Math.max(0,total - due), due };
}

export function freshControl(control, now) {
  return Number.isFinite(control?.timestamp) && now >= control.timestamp && now - control.timestamp <= MOTION_RULES.staleMs;
}
export function signedSwirl(control, now) {
  if (!freshControl(control,now) || ![-1,1].includes(control.direction) || !Number.isFinite(control.vortexRadius)) return 0;
  return control.direction * Math.max(0,Math.min(1,control.vortexRadius / 24));
}
