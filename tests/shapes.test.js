import test from 'node:test';
import assert from 'node:assert/strict';
import { shapes, scoreShape } from '../src/domain/shapes.js';
import { Grip } from '../src/motion/grip.js';

const heart=shapes.heart, score=(id,path,options)=>scoreShape(id,path,options).score;
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1)));
const line=many(50,t=>({x:30*t,y:0})), dot=many(50,()=>({x:3,y:3}));
const spiral=many(257,t=>{const a=4.5*Math.PI*t,r=2+14*t;return {x:r*Math.cos(a),y:r*Math.sin(a)};});
const wobble=k=>heart.map((p,i)=>({x:p.x+k*Math.sin(i/9),y:p.y+k*Math.cos(i/13)}));

test('a matching trace earns 100 at any speed, size, place, direction or closed starting point',()=>{
  for(const [id,path] of Object.entries(shapes)) {
    const same=[path,path.map(p=>({x:p.x*3+40,y:p.y*3-9})),[...path].reverse(),
      path.flatMap((p,i)=>i%5?[p]:[p,p,p]),path.filter((_,i)=>i<128||i%2===0)];
    for(const k of [1,37,100,201])same.push([...path.slice(k),...path.slice(1,k+1)]);
    same.forEach((trace,i)=>assert.equal(score(id,trace),100,`${id} variant ${i}`));
  }
});
test('imperfect hearts beat unrelated shapes, and shortcuts cannot score high',()=>{
  const shortcuts={line,spiral,partSpiral:spiral.slice(0,128),half:heart.slice(0,128),
    twice:[...heart,...heart],upsideDown:heart.map(p=>({x:p.x,y:-p.y})),leaf:shapes.leaf,
    scribble:many(60,t=>({x:Math.round(t*59)%2?20:-20,y:20*t-10}))};
  for(const [name,path] of Object.entries(shortcuts)) {
    assert.ok(score('heart',path)<50,`${name}: ${score('heart',path)}`);
    assert.ok(score('heart',wobble(2))>score('heart',path)+30,name);
  }
  assert.ok(score('heart',wobble(1))>score('heart',wobble(2)));
});
test('dots, tiny marks and invalid traces are rejected with a cue',()=>{
  const tiny=heart.map(p=>({x:p.x*.1,y:p.y*.1}));
  for(const [trace,reason] of [[dot,'too_small'],[tiny,'too_small'],[[],'no_trace'],[null,'no_trace'],[[...heart,{x:NaN,y:0}],'no_trace']]) {
    const r=scoreShape('heart',trace);
    assert.equal(r.score,0);assert.equal(r.reason,reason);assert.ok(r.cue);
  }
  assert.throws(()=>scoreShape('toString',heart),/Unknown shape/);
});
test('each result gives one cue about its main problem',()=>{
  assert.match(scoreShape('heart',heart).cue,/Lovely/);
  assert.match(scoreShape('heart',[...heart,...heart]).cue,/once/);
  assert.match(scoreShape('heart',heart.slice(0,150)).cue,/Join the ends/);
  assert.match(scoreShape('heart',many(65,t=>({x:20*Math.cos(t*2*Math.PI),y:20*Math.sin(t*2*Math.PI)}))).cue,/top of the heart/);
});

// The beta/gamma a phone reports for a lateral roll and pitch, through upright.
const rad=Math.PI/180;
function reading(pitch,roll) {
  const x=Math.sin(roll*rad), y=Math.cos(roll*rad)*Math.sin(pitch*rad), z=Math.cos(roll*rad)*Math.cos(pitch*rad);
  return {pitch:Math.atan2(y,(z<0?-1:1)*Math.hypot(x,z))/rad, roll:Math.atan(x/z)/rad};
}
function traceByPhone(neutral,dt,noise) {
  let seed=7;const jitter=()=>noise*(((seed=seed*16807%2147483647)/2147483647)*2-1);
  const grip=new Grip(), out=[];
  for(let at=0;at<4600;at+=dt) {
    const t=Math.max(0,Math.min(1,(at-600)/3900)), p=heart[Math.round(t*(heart.length-1))];
    // The heart starts at its dip, held as the resting grip.
    const r=grip.sample({...reading(neutral+p.y-heart[0].y+jitter(),p.x+jitter()),at});
    assert.equal(r.error,undefined,`${neutral}° ${dt} ms`);
    if(r.control)out.push(r.aim);
  }
  return out;
}
test('one phone stroke scores within three points across rates, through upright and with mild noise',()=>{
  const scores=[];
  for(const neutral of [30,60,85])for(const dt of [8,1000/60,1000/30,50,100])for(const noise of [0,.3])
    scores.push(score('heart',traceByPhone(neutral,dt,noise)));
  // Same stroke at every grip, rate and noise level.
  assert.ok(Math.max(...scores)-Math.min(...scores)<=3,scores.join(' '));
  assert.ok(Math.min(...scores)>=90,scores.join(' '));
});
