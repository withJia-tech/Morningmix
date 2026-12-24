import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMotionStatus } from '../src/ui/motionStatus.js';

test('only a playable recovery action gets the retry label and colour',()=>{
  const button = { dataset:{}, setAttribute(name,value){ this[name] = value; } };
  const message = { dataset:{} };
  const root = { querySelector: id => id === '#motionButton' ? button : message };
  const render = (motion,finished=false) => renderMotionStatus(root,{ motion,round:{finished} });

  for (const state of ['denied','stream_lost','rotated','jolt','unstable','permission_blocked']) {
    render(state);
    assert.equal(button.dataset.action,'retry');
    assert.equal(button.textContent,'Retry motion');
    assert.equal(button.disabled,false);
    assert.equal(button['aria-pressed'],'false');
    assert.equal(message.dataset.state,state);
    render('requesting');
    assert.equal(button.dataset.action,'pause');
    assert.equal(button.textContent,'Pause motion');
    assert.equal(button['aria-pressed'],'true');
  }
  for (const state of ['calibration_required','paused','background']) {
    render(state);
    assert.equal(button.dataset.action,'enable');
    assert.equal(button.textContent,'Enable motion');
  }
  render('crashed',true);
  assert.equal(button.dataset.action,'off');
  assert.equal(button.textContent,'Motion off');
  assert.equal(button.disabled,true);
});
