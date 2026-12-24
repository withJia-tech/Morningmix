import { MOTION_RULES, signedSwirl } from '../domain/motionRules.js';
import { swish } from '../../assets/swish.js';
import { milkSwirl } from '../../assets/milkSwirl.js';

// Wrist motion and an accepted milk stream share one continuous voice.
export class SwirlAudio {
  constructor(ctx, master) {
    this.ctx = ctx;
    this.master = master;
    if (!ctx.decodeAudioData) return;
    const decode = (sample, ready) => {
      const encoded = Uint8Array.from(atob(sample),c => c.charCodeAt(0));
      ctx.decodeAudioData(encoded.buffer,ready,() => {});
    };
    decode(swish,buffer => { this.buffer = buffer; });
    decode(milkSwirl,buffer => { this.milkBuffer = buffer; });
  }
  stop() {
    if (!this.voice) return;
    const { source, release } = this.voice;
    source.stop();
    release();
  }
  start(buffer) {
    const c = this.ctx, source = c.createBufferSource(), level = c.createGain();
    const pan = c.createStereoPanner?.();
    source.buffer = buffer;
    source.loop = true;
    level.gain.value = 0;
    source.connect(level);
    if (pan) { level.connect(pan); pan.connect(this.master); }
    else level.connect(this.master);
    const release = () => {
      if (this.voice?.source !== source) return;
      source.disconnect(); level.disconnect(); pan?.disconnect();
      this.voice = null;
    };
    this.voice = { source, level, pan, release };
    source.onended = release;
    source.start();
  }
  update(control, now, mode, accepted = false) {
    if (!control || !Number.isFinite(control.timestamp)) return this.stop();
    const milk = mode === 'coffee';
    const buffer = milk ? this.milkBuffer : this.buffer;
    const remaining = (MOTION_RULES.staleMs - (now - control.timestamp)) / 1000;
    if (!buffer || !(remaining > 0 && remaining <= MOTION_RULES.staleMs / 1000)) return this.stop();
    const t = this.ctx.currentTime;
    if (this.voice && (t >= this.voice.until || this.voice.source.buffer !== buffer)) this.stop();
    // The first earned ml starts the stream. Fresh positive controls sustain it
    // between portions. After neutral, the next tilt must earn its own first ml.
    const pouring = milk && control.flow > 0 && control.flow <= 1 && (accepted || !!this.voice?.pouring);
    const turn = signedSwirl(control,now);
    const strength = Math.max(Math.abs(turn),pouring ? .3 + .7 * control.flow : 0);
    if (!this.voice && !strength) return;
    if (!this.voice) this.start(buffer);
    this.voice.pouring = pouring;
    const { source, level, pan } = this.voice;
    level.gain.cancelScheduledValues(t);
    level.gain.setTargetAtTime((milk ? .32 : .42) * strength,t,.022);
    if (!strength) return; // let the current voice settle and expire
    source.playbackRate.setTargetAtTime(milk ? .86 + .26 * strength : .78 + .57 * strength,t,.035);
    pan?.pan.setTargetAtTime(.45 * turn,t,.03);
    // The audio clock also expires control if the main thread stalls.
    this.voice.until = t + remaining;
    level.gain.setTargetAtTime(0,Math.max(t,this.voice.until - .035),.006);
    source.stop(this.voice.until);
  }
}
