import test from 'node:test';
import assert from 'node:assert/strict';
import { createMotionInput, phones } from '../src/motion/portable.js';
import { fakeSensorEnv } from './helpers.js';

function setup(permission) {
  const fake=fakeSensorEnv(permission), win=new EventTarget(), doc=new EventTarget();
  Object.assign(win,{innerWidth:390,innerHeight:844,screen:{},navigator:{maxTouchPoints:1}});
  doc.visibilityState='visible';
  const states=[],controls=[];
  const input=createMotionInput({win,doc,env:fake.env,onState:s=>states.push(s),
    onInput:s=>controls.push(s),toolWeight:()=>320});
  return {input,win,doc,states,controls,...fake};
}
test('portable tray control needs calibration, releases on hide and removes listeners',async()=>{
  const r=setup();
  await r.input.enable({massG:phones['iPhone 17']});
  for(let t=0;t<=400;t+=50)r.sample(t,40);
  assert.equal(r.controls.length,0);
  assert.equal(r.states.at(-1),'active');
  for(let t=450;t<=800;t+=50)r.sample(t,60,-15);
  const axes=r.controls.at(-1);
  assert.ok(axes.pitch>10&&axes.roll<0&&axes.responseMs>130);
  assert.equal('amount' in axes,false);
  r.doc.visibilityState='hidden';r.doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(r.controls.at(-1),null);assert.equal(r.states.at(-1),'background');
  r.input.dispose();await r.input.enable();
  assert.equal(r.listeners.size,0);assert.equal(r.timers.size,0);
});
test('portable input never restarts after permission arrives during disposal',async()=>{
  let resolve;
  const r=setup(()=>new Promise(fn=>{resolve=fn;}));
  const permission=r.input.enable();r.input.dispose();resolve('granted');await permission;
  assert.equal(r.listeners.size,0);assert.equal(r.timers.size,0);
  assert.equal(r.controls.at(-1),null);
});
