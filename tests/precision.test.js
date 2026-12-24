import test from 'node:test';
import assert from 'node:assert/strict';
import { createReplay, calibrate, hold } from './motionReplay.js';
import { recipes, filledMl, daily } from '../src/domain/recipes.js';
import { portionRate, flowForPitch } from '../src/domain/motionRules.js';
import { handling, responseForMass } from '../src/domain/handling.js';
import { judge } from '../src/domain/scoring.js';
import { Grip } from '../src/motion/grip.js';
import { aim } from '../src/ui/aim.js';
import { trial, rigs } from '../scripts/trial.js';

async function active(mode='coffee', options={}) {
  const r=createReplay({mode});
  await r.run([{enable:true,options},...calibrate(0,30)]);
  return r;
}
async function measure(tilt,duration,cadence,mode='coffee',options={}) {
  const r=await active(mode,options);
  let elapsed=0, index=0, d;
  while (elapsed<duration) {
    elapsed=Math.min(duration,elapsed+cadence[index++%cadence.length]);
    d=await r.step({at:600+elapsed,beta:30+tilt});
    assert.equal(d.motion,'active');
    assert.notEqual(d.lastAction?.reason,'rate_limit');
  }
  const amount=r.engine.snapshot().round.amount;
  const stop=await r.step({at:650+duration,beta:30});
  assert.equal(stop.amount,amount);
  assert.equal(stop.flow,0);
  assert.equal(stop.triesLeft,5);
  return amount;
}
test('settled milk rates and 1 ml acceptance at gentle tilt, both signs',async()=>{
  assert.equal(recipes.coffee.portion,1);
  for(const [angle,rate] of [[10,0],[15,10/7],[27.5,5],[45,10],[50,10]]) {
    assert.ok(Math.abs(flowForPitch(angle)*portionRate(recipes.coffee)-rate)<1e-9);
  }
  for(const sign of [1,-1]) {
    assert.equal(await measure(15*sign,1100,[50]),1);
    assert.equal(await measure(15*sign,1100,[50],'coffee',{massG:177}),1);
    const amounts=[];
    for(const tilt of [10,15,27.5,45,50]) amounts.push(await measure(sign*tilt,4000,[50]));
    assert.equal(amounts[0],0);
    assert.ok(amounts[0]<amounts[1]&&amounts[1]<amounts[2]&&amounts[2]<amounts[3]);
    assert.ok(amounts[4]-amounts[3]<=1 && amounts[4]<=40);
  }
});
test('10 s committed amounts agree within a millilitre across fast, slow and jittery sensors',async()=>{
  for(const tilt of [15,27.5,45,50]) {
    const amounts=[];
    for(const periods of [[10],[16.67],[20],[33],[50],[80],[100],[120],[125],[150],[200],[250],[17,53,120,210,40]]) {
      amounts.push(await measure(tilt,10000,periods));
    }
    assert.ok(Math.max(...amounts)-Math.min(...amounts)<=1,amounts.join(','));
    assert.ok(Math.min(...amounts)>=10*flowForPitch(tilt)*10-2.1);
  }
});
test('11° starts, 10° immediately stops and boundary tremor cannot restart',async()=>{
  const r=await active();
  for(const step of hold(650,2500,40.9)) assert.equal((await r.step(step)).flow,0);
  await r.run(hold(2550,3700,75));
  assert.ok((await r.step({at:3750,beta:40.5})).flow>0);
  const d=await r.step({at:3800,beta:40});
  assert.equal(d.flow,0);
  for(let at=3850;at<=4800;at+=50) {
    const next=await r.step({at,beta:40+Math.sin(at)*.8});
    assert.equal(next.flow,0);assert.equal(next.amount,d.amount);
  }
});
test('calibration uses the mean and reports local steadiness and sample frequency',()=>{
  const grip=new Grip();
  for(const [i,pitch] of [29,30,30,30,31].entries())grip.sample({pitch,roll:0,at:100*i});
  assert.equal(grip.sample({pitch:30,roll:0,at:500}).pitch,0);
  assert.equal(grip.profile.hz,10);
  assert.ok(grip.profile.noiseDeg>.6&&grip.profile.noiseDeg<.7);
  grip.reset();assert.equal(grip.profile,null);
});
test('upright crossings in either direction suppress gamma flips and do not make false pours',async()=>{
  for(const beta of [90,-90]) {
    const r=createReplay();
    await r.step({enable:true});
    for(let at=0;at<3000;at+=50){
      const d=await r.step({at,beta:beta+Math.sin(at)*.5,gamma:at%100?89:-89});
      assert.equal(d.amount,0);
      if(at>=500){assert.equal(d.motion,'active');assert.ok(Math.abs(d.tiltFromGrip.roll)<1.1);}
    }
  }
});
test('guided reach never pours, changes sensitivity and clears on interruption',async()=>{
  const r=await active('coffee',{fit:true,massG:177});
  assert.equal(r.engine.snapshot().motion,'fit_tilt');
  assert.equal((await r.run(hold(650,2200,60))).at(-1).amount,0);
  assert.equal((await r.step({at:2250,beta:30})).motion,'fit_roll');
  await r.step({at:2300,beta:30,gamma:18});
  const start=await r.step({at:2350,beta:30});
  assert.equal(start.motion,'active');assert.equal(start.amount,0);
  assert.equal(start.profile.fullTilt,30);assert.ok(start.profile.rollReach>15);
  const end=(await r.run(hold(2400,4200,60))).at(-1);
  assert.ok(end.flow>.99&&end.amount>10);
  assert.equal((await r.step({hide:true})).profile,null);
  assert.equal(r.fake.listeners.size,0);
});
test('grip practice times out without using an attempt or adding liquid',async()=>{
  const r=await active('eggs',{fit:true});
  const d=(await r.run(hold(650,16100,30))).at(-1);
  assert.equal(d.motion,'fit_timeout');assert.equal(d.amount,0);assert.equal(d.triesLeft,5);
});
test('a lighter phone eases in more slowly, and each accepted dose lightens the tool',async()=>{
  assert.equal(handling(recipes.coffee,0,177).toolG,404.5);
  assert.equal(responseForMass(404.5,null),100);
  assert.equal(responseForMass(404.5,0),100);
  assert.equal(responseForMass(404.5,50),220);
  const first=handling(recipes.coffee,0,177);
  assert.ok(first.responseMs>150&&first.responseMs<152);
  assert.ok(handling(recipes.coffee,140,177).responseMs<first.responseMs);
  const flow=[];
  for(const massG of [177,235,405]){
    const r=await active('coffee',{massG});
    flow.push((await r.run(hold(650,800,75))).at(-1).flow);
    const end=(await r.run(hold(850,2000,75))).at(-1);
    assert.ok(end.profile.toolG<first.toolG);
    const stopped=await r.step({at:2050,beta:30});
    assert.equal(stopped.amount,end.amount);assert.equal(stopped.flow,0);
  }
  assert.ok(flow[0]<flow[1]&&flow[1]<flow[2]);
});
test('vessel capacity and whole drops bound real pours, 1 ml colours are scored by the engine',async()=>{
  assert.equal(recipes.coffee.max,147);
  assert.equal(recipes.eggs.max,30);
  for(const [mode,r] of Object.entries(recipes)) {
    assert.equal(await measure(45,23000,[200],mode),r.max);
    assert.ok(filledMl(r,r.max)<=r.capacityMl);
    assert.ok(r.max*r.mlPerUnit<=r.loadMl);
    assert.ok(daily(mode,'2026-11-08')<=r.max);
  }
  assert.ok(portionRate(recipes.eggs)<2);
  assert.equal(await measure(45,4000,[50],'eggs'),6);
  const replay=await active();
  await replay.run(hold(650,1700,45));
  const {amount,target}=replay.engine.snapshot().round;
  assert.equal(amount,1);
  await replay.step({serve:true});
  const result=replay.engine.snapshot().round.attempts[0];
  assert.equal(result.score,judge('coffee',1,target).score);
  assert.equal(result.amount,1);
});
test('steering stays inside the rim, preserves both axes, and reduced motion holds steady',()=>{
  for (const pitch of [-55,55]) for (const roll of [-55,55]) {
    const p=aim({pitch,roll});assert.ok(Math.hypot(p.x,p.z)<.9);
    assert.equal(Math.sign(p.x),Math.sign(roll));assert.equal(Math.sign(p.z),-Math.sign(pitch));
    assert.deepEqual(aim({pitch,roll},true),aim({}));
  }
});
test('agent replays repeat exactly and blocked input produces no attempt',async()=>{
  const run=()=>trial('coffee','2026-11-08',rigs[0]);
  const a=await run();
  assert.deepEqual(a,await run());
  assert.ok(a.attempts.length>0&&a.attempts.length<=5);
  assert.ok(a.attempts[0].amount>0);
  const denied=await trial('eggs','2026-11-08',rigs[1],async()=>'denied');
  assert.equal(denied.reason,'denied');assert.deepEqual(denied.attempts,[]);
});
