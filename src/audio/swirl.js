import { MOTION_RULES, signedSwirl } from '../domain/motionRules.js';
import { swish } from '../../assets/swish.js';

// A single looping liquid recording follows the same signed control as the
// surface and yolks. It never depends on or emits a portion event.
export class SwirlAudio {
  constructor(ctx, master) {
    this.ctx = ctx;
    this.master = master;
    if (ctx.decodeAudioData) {
      const encoded = Uint8Array.from(atob(swish),c => c.charCodeAt(0));
      ctx.decodeAudioData(encoded.buffer,buffer => { this.buffer = buffer; },() => {});
    }
  }
  stop() {
    if (!this.voice) return;
    const { source, release } = this.voice;
    source.stop();
    release();
  }
  start() {
    const c = this.ctx, source = c.createBufferSource(), level = c.createGain();
    const pan = c.createStereoPanner?.();
    source.buffer = this.buffer;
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
  update(control, now) {
    if (!control || !Number.isFinite(control.timestamp)) return this.stop();
    if (!this.buffer) return;
    const turn = signedSwirl(control,now), speed = Math.abs(turn);
    const remaining = (MOTION_RULES.staleMs - (now - control.timestamp)) / 1000;
    if (!(remaining > 0 && remaining <= MOTION_RULES.staleMs / 1000)) return this.stop();
    const t = this.ctx.currentTime;
    if (this.voice && t >= this.voice.until) this.stop();
    if (!this.voice && speed === 0) return;
    if (!this.voice) this.start();
    const { source, level, pan } = this.voice;
    level.gain.cancelScheduledValues(t);
    level.gain.setTargetAtTime(.42 * speed,t,.022);
    if (!speed) return; // let the current voice settle and expire
    source.playbackRate.setTargetAtTime(.78 + .57 * speed,t,.035);
    pan?.pan.setTargetAtTime(.45 * turn,t,.03);
    // The audio clock also expires control if the main thread stalls.
    this.voice.until = t + remaining;
    level.gain.setTargetAtTime(0,Math.max(t,this.voice.until - .035),.006);
    source.stop(this.voice.until);
  }
}
