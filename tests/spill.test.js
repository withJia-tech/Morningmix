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
  await r.step({at:1800,beta:20});
  const end=await r.step({at:1850,beta:-35});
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

// Fast but deliberate play. Paths are {beta,gamma} at t ms after calibration.
const ease=u=>{u=Math.max(0,Math.min(1,u));return u**3*(10-15*u+6*u*u);};
const wave=(hz,t)=>2*Math.PI*hz*t/1000;
async function follow(path,ms,dt,neutral=30) {
  const r=createReplay(), seen=new Set();
  await r.run([{enable:true},...calibrate(0,neutral)]);
  for(let t=dt;t<=ms;t+=dt)seen.add((await r.step({at:600+t,...path(t)})).motion);
  return {r,seen:[...seen]};
}
test('a hard side-to-side or circular swirl within full reach stays active at every rate',async()=>{
  for(const dt of [1000/60,1000/30,50])for(const hz of [1,2,3]) {
    const rock=await follow(t=>({beta:30,gamma:45*Math.sin(wave(hz,t))}),2000,dt);
    assert.deepEqual(rock.seen,['active'],`rock ${hz} Hz, ${dt} ms`);
    assert.equal(rock.r.engine.snapshot().round.amount,0);
    const circle=await follow(t=>({beta:30+45*ease(t/500)*Math.cos(wave(hz,t)),gamma:45*ease(t/500)*Math.sin(wave(hz,t))}),2000,dt);
    assert.deepEqual(circle.seen,['active'],`circle ${hz} Hz, ${dt} ms`);
  }
});
test('a quick change of grip pauses at most and never ends the order',async()=>{
  for(const dt of [8,1000/60,1000/30,50])for(const from of [0,40,-40])for(const [turn,ms] of [[90,200],[120,250]])for(const sign of [-1,1]) {
    const {r}=await follow(t=>({beta:30+from*ease(t/300)+sign*turn*ease((t-400)/ms),gamma:0}),800,dt);
    assert.notEqual(r.engine.snapshot().motion,'crashed',`${from}° then ${sign*turn}° in ${ms} ms, ${dt} ms`);
    assert.equal(r.engine.snapshot().round.finished,false);
  }
});
test('a violent swing past full reach ends the order, or at least pauses on sparse readings',async()=>{
  // At 20 Hz the same swing can look like a single jump, which only pauses.
  for(const [dt,end] of [[8,'crashed'],[1000/60,'crashed'],[1000/30,'crashed'],[50,'jolt']]) {
    const {r}=await follow(t=>({beta:30+40*ease(t/300)-130*ease((t-400)/160),gamma:0}),800,dt);
    assert.equal(r.engine.snapshot().motion,end,`${dt} ms`);
  }
});
// The bad reading continues the direction of travel, the hardest case to reject.
test('one implausible reading during an ordinary tilt pauses instead of ending the order',async()=>{
  for(const dt of [8,1000/60,1000/30,50]) {
    const {r}=await follow(t=>({beta:t>=380?170:30+t*.1,gamma:0}),400,dt);
    assert.equal(r.engine.snapshot().motion,'jolt',`${dt} ms`);
    assert.equal(r.engine.snapshot().round.finished,false);
  }
});
test('unlocking or turning back upright waits for the player, then a fresh calibration resumes the cup',async()=>{
  for(const [away,back,state] of [['hide','show','background'],['rotate','upright','rotated']]) {
    const r=await cup(), before=r.engine.snapshot().round;
    await r.step({[away]:true});
    assert.equal((await r.step({[back]:true})).motion,state);detached(r);
    await r.step({enable:true});
    // Pouring angle first: the new grip must become neutral, not a pour.
    const resumed=await r.run(calibrate(3000,70));
    assert.ok(resumed.slice(0,-5).some(d=>d.motion==='calibrating'));
    assert.equal(resumed.at(-1).motion,'active');
    assert.deepEqual(r.engine.snapshot().round,before);
    await r.run(hold(3650,4600,100));
    assert.ok(r.engine.snapshot().round.amount>before.amount);
  }
});
