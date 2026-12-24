import { ACTIVE_STATES, MOTION_MESSAGES } from '../motion/motionErrors.js';
const labels = { off: 'Motion off', pause: 'Pause motion', enable: 'Enable motion', retry: 'Retry motion' };
export function renderMotionStatus(root, state) {
  const button = root.querySelector('#motionButton'), message = root.querySelector('#motionStatus');
  if (!button || !message) return;
  const busy = ACTIVE_STATES.includes(state.motion);
  const disabled = !state.round || state.round.finished;
  const action = disabled ? 'off' : busy ? 'pause' :
    ['off','calibration_required','paused','background'].includes(state.motion) ? 'enable' : 'retry';
  button.dataset.action = action;
  button.textContent = labels[action];
  button.disabled = disabled;
  button.setAttribute('aria-pressed',String(busy));
  const text = MOTION_MESSAGES[state.motion] || MOTION_MESSAGES.error;
  if (message.textContent !== text) message.textContent = text;
  message.dataset.state = state.motion;
}
