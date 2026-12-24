import test from 'node:test';
import assert from 'node:assert/strict';
import { GameAudio } from '../src/audio/sound.js';
import { signedSwirl } from '../src/domain/motionRules.js';
import { seedLayer, latticeDensity } from '../src/fluid/particles.js';
import { tiers } from '../src/fluid/webgpu.js';
import { LiquidField } from '../src/ui/liquid.js';
import { YolkSwirl } from '../src/ui/yolkSwirl.js';

const control=(timestamp,direction=1,vortexRadius=24)=>({timestamp,direction,vortexRadius});
function fixture() {
  const sources=[];
  const param=()=>({value:0,cancelScheduledValues(){},setTargetAtTime(value,time){this.targets??=[];this.targets.push({value,time});}});
  const node=()=>({connect(){},disconnect(){this.released=true;}});
  const ctx={currentTime:0,state:'running',destination:node(),
    createGain:()=>({...node(),gain:param()}),createStereoPanner:()=>({...node(),pan:param()}),
    decodeAudioData(bytes,done){assert.ok(bytes.byteLength>1000);done({});},
    createBufferSource(){
      const s={...node(),playbackRate:param(),start(){},stop(when){this.end=when;}};
      sources.push(s);return s;
    }};
  const audio=new GameAudio({Audio:()=>function(){return ctx;}});
  audio.unlock();
  return {audio,ctx,sources};
}
test('one looping swish follows speed and reverses pan, then expires on the audio clock',()=>{
  const {audio,ctx,sources}=fixture();
  audio.setSwirl(control(0,0,0),0);assert.equal(sources.length,0);
  audio.setSwirl(control(0,1,6),0);
  const {level,source,pan}=audio.swirl.voice;
  const quiet=level.gain.targets[0].value;
  ctx.currentTime=.05;
  audio.setSwirl(control(50,-1),50);
  assert.equal(sources.length,1);
  assert.ok(level.gain.targets.at(-2).value>quiet);
  assert.ok(source.playbackRate.targets[1].value>source.playbackRate.targets[0].value);
  assert.ok(pan.pan.targets[0].value>0&&pan.pan.targets[1].value<0);
  assert.equal(source.end,.3);
  audio.setSwirl(control(50),301);
  assert.ok(source.released);assert.equal(audio.swirl.voice,null);
});
test('silence, mute and background disconnect the swish and never resume it without fresh input',()=>{
  for(const stop of [a=>a.setSwirl(null,10),a=>a.setVisible(false),a=>a.setEnabled(false)]){
    const {audio,sources}=fixture();
    audio.setSwirl(control(0),0);stop(audio);
    assert.equal(audio.swirl.voice,null);
    assert.ok(sources[0].released);
    audio.setVisible(true);audio.setEnabled(true);assert.equal(sources.length,1);
  }
});
test('signed motion controls orbit while blending remains irreversible',()=>{
  const yolks=new YolkSwirl();
  const a=yolks.step(control(0),0,.04),b=yolks.step(control(50,-1),50,.04);
  assert.ok(b.progress>a.progress&&b.phase<a.phase);
  assert.equal(signedSwirl(control(0),251),0);
  assert.equal(signedSwirl(control(0,-1),50),-1);
});
test('each GPU tier starts with finite values inside its container and aligned readback',()=>{
  for(const {size,spacing,layers} of Object.values(tiers)){
    const data=seedLayer(spacing,layers);
    assert.equal((size*4)%256,0);
    assert.ok(data.every(Number.isFinite));
    for(let i=0;i<data.length;i+=8){
      assert.ok(Math.hypot(data[i],data[i+1])<1);
      assert.ok(data[i+2]>0&&data[i+2]<.8);
    }
  }
  assert.ok(latticeDensity(1.95)>1);
});
test('side-only motion makes a visible wave without introducing dye',()=>{
  const f=new LiquidField(48),img=new Uint8ClampedArray(48*48*4);
  const draw=()=>{f.paint(img,[52,24,12],[255,242,214]);return img.slice();};
  const before=draw();
  for(let i=0;i<10;i++)f.step(.033,2);
  assert.notDeepEqual(draw(),before);
  assert.ok(f.dye.every(n=>n===0));
});
