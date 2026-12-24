// Browser adapter for games that want the calibrated axes without any recipe,
// scoring, sound, rendering or Morning Mixer controller dependency.
import { Grip } from './grip.js';
import { browserSensorEnvironment, SensorSource } from './sensorSource.js';
import { createOrientationGuard } from '../platform/orientationGuard.js';
import { observeVisibility } from '../platform/visibility.js';
import { ACTIVE_STATES } from '../domain/motionRules.js';

export { Grip } from './grip.js';
export { phones, responseForMass } from '../domain/handling.js';
export { MOTION_RULES, flowForPitch } from '../domain/motionRules.js';

export function createMotionInput({ onInput, onState, toolWeight = () => null,
  win = window, doc = document, env = browserSensorEnvironment(win) }) {
  const grip = new Grip();
  let stage = 'off', since = 0, disposed = false;
  const report = next => {
    if (stage !== next) { stage=next; since=env.now(); onState(next,grip.profile); }
  };
  const guard = createOrientationGuard(reason => source.stop(reason),win);
  const source = new SensorSource(env,{
    canRead: () => !disposed && doc.visibilityState === 'visible' && guard.check(),
    onState(state) {
      if (!ACTIVE_STATES.includes(state)) { guard.disarm(); grip.reset(); onInput(null); }
      report(state);
    },
    onSample(sample) {
      const r = grip.sample(sample,toolWeight());
      if (r.error) return source.stop(r.error);
      if (r.calibrating || r.fitting) {
        if (env.now()-since >= 15000) return source.stop(r.fitting ? 'fit_timeout' : 'unstable');
        return report(r.fitting || 'calibrating');
      }
      if (r.calibrated) return report('active');
      onInput(Object.freeze({...r.control,responseMs:r.responseMs}));
    }
  });
  const unobserve = observeVisibility(reason => {
    if (ACTIVE_STATES.includes(stage)) source.stop(reason);
  },doc,win);
  return Object.freeze({
    enable(options) {
      if (disposed || ACTIVE_STATES.includes(stage)) return;
      if (doc.visibilityState !== 'visible') return report('background');
      if (!guard.arm()) return report('portrait_required');
      grip.reset(options);
      return source.start();
    },
    stop() { if (!disposed) source.stop(); },
    dispose() {
      if (disposed) return;
      disposed=true; source.stop(); guard.dispose(); unobserve();
    }
  });
}
