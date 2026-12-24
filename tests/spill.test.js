import test from 'node:test';
import assert from 'node:assert/strict';
import { createReplay, calibrate, hold } from './motionReplay.js';

async function cup() {
  const r=createReplay();
  await r.run([{enable:true},...calibrate(0,30),...hold(650,1750,70)]);
  assert.ok(r.engine.snapshot().round.amount>0);
  return r;
}
function detached(r) {
  assert.equal(r.fake.listeners.size,0);
  assert.equal(r.fake.motionListeners.size,0);
  assert.equal(r.fake.timers.size,0);
  assert.equal(r.engine.snapshot().control.flow,0);
}
test('confirmed swerve ends this order immediately, with no score or way to refill it',async()=>{
  const r=await cup(), queued=[...r.fake.listeners][0];
  const before=r.engine.snapshot().round;
  await r.step({at:1800,beta:30});
  const end=await r.step({at:1850,beta:-10});
  assert.equal(end.motion,'crashed');detached(r);
  const state=r.engine.snapshot();
  assert.equal(state.round.finished,true);
  assert.equal(state.round.amount,before.amount);
  assert.deepEqual(state.round.attempts,[]);
  assert.equal(state.history[0].crashed,true);
  assert.equal(r.engine.submit(),false);
  await r.step({enable:true});
  queued({beta:60,gamma:0});
  assert.deepEqual(r.engine.snapshot(),state);
  r.engine.startRound('eggs',before.date);assert.equal(r.engine.snapshot().round.finished,false);
  r.engine.startRound('coffee',before.date);assert.equal(r.engine.snapshot().motion,'crashed');
  assert.equal(r.engine.beginMotion(),null);
});
test('one anomalous jump pauses without ending a game, slower movement is allowed',async()=>{
  const r=await cup();
  assert.equal((await r.step({at:1800,beta:-10})).motion,'jolt');
  detached(r);assert.equal(r.engine.snapshot().round.finished,false);
  const slow=await cup();
  await slow.step({at:1850,beta:30});
  assert.equal((await slow.step({at:1950,beta:-10})).motion,'active');
});
test('impact and sustained low acceleration both pause, preserving amount and attempts',async()=>{
  for(const readings of [[[1770,40]],[[1760,9.81],[1780,.2],[1820,.1],[1860,.4]]]){
    const r=await cup(), before=r.engine.snapshot().round;
    for(const [at,value] of readings)r.fake.acceleration(at,value);
    assert.equal(r.engine.snapshot().motion,'jolt');detached(r);
    assert.deepEqual(r.engine.snapshot().round,before);
    await r.run([{enable:true},...calibrate(1900,30)]);
    assert.equal(r.engine.snapshot().motion,'active');
    assert.deepEqual(r.engine.snapshot().round,before);
  }
});
test('zero-only or missing optional sensors and one short dip are harmless',async()=>{
  const r=await cup();
  for(const [t,z] of [[1760,0],[1850,0],[1860,null],[1870,9.8],[1880,.1],[1920,9.8]])r.fake.acceleration(t,z);
  assert.equal(r.engine.snapshot().motion,'active');
});
test('locking during a pour detaches both inputs, queued motion and visibility cannot resume',async()=>{
  const r=await cup(), before=r.engine.snapshot().round, late=[...r.fake.motionListeners][0];
  await r.step({hide:true});detached(r);
  late({accelerationIncludingGravity:{x:0,y:0,z:70}});
  await r.step({enable:true});detached(r);
  assert.equal(r.engine.snapshot().motion,'background');
  assert.deepEqual(r.engine.snapshot().round,before);
});
