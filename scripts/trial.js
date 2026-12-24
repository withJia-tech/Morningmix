import { createReplay } from '../tests/motionReplay.js';
import { mix, displayedColour } from '../src/domain/mixture.js';
import { createAgent } from './agent.js';

// Synthetic rigs, not observations of any particular phone's sensor or an actual player.
export const rigs = [
  { name:'Reference', massG:177, grip:30, periods:[50], reactionMs:150, noise:0, reach:45 },
  { name:'Short reach', massG:235, grip:45, periods:[65,80,100,85], reactionMs:270, noise:.65, reach:30 },
  { name:'Slow stream', massG:145, grip:32, periods:[200], reactionMs:500, noise:1.2, reach:45 }
];

// Observer reconstructs only the colour that the scene interpolates. The agent
// receives rounded channels, with a reaction delay. Only the evaluator scores.
function observe(engine, clock) {
  let from, to, changedAt = null, swatch;
  const current = () => displayedColour(from,to,changedAt,clock());
  engine.subscribe(({round},event) => {
    if (event.type === 'INITIAL' || event.type === 'SERVED') {
      from = to = mix(round.mode,round.amount); changedAt = null;
      swatch = mix(round.mode,round.target);
    } else if (event.type === 'POUR_ACCEPTED') {
      from = current(); to = mix(round.mode,round.amount); changedAt = clock();
    }
  });
  return () => ({ liquid:current().map(Math.round), swatch:[...swatch] });
}

export async function trial(mode,date,rig,permission) {
  const replay = createReplay({mode,date,permission}), agent = createAgent(mode);
  let time = 0, index = 0, pitch = 0;
  const read = observe(replay.engine,() => time);
  const report = reason => {
    const { attempts, target } = replay.engine.snapshot().round;
    return { mode,date,reason, elapsedMs:time, attempts:attempts.map(a =>
      ({ amount:a.amount, error:a.amount-target, score:a.score, won:a.won })) };
  };
  const send = async (tilt,roll=0) => {
    const dt = rig.periods[index++ % rig.periods.length];
    time += dt;
    // Bound the simulated wrist to 100 degrees/s on both approach and return.
    pitch += Math.max(-dt/10,Math.min(dt/10,tilt-pitch));
    return replay.step({ at:time, beta:rig.grip + pitch + rig.noise*Math.sin(time*.041),
      gamma:roll + rig.noise*Math.cos(time*.027) });
  };
  const fit = rig.reach < 45;
  const playing = ['waiting','calibrating','fit_tilt','fit_roll','active'];
  while (true) {
    let d = await replay.step({enable:true,options:{massG:rig.massG,fit}});
    while (d.motion === 'waiting' || d.motion === 'calibrating') d = await send(0);
    if (d.motion === 'fit_tilt') {
      while (pitch < rig.reach) d = await send(rig.reach);
      while (pitch > 0) d = await send(0);
    }
    if (d.motion === 'fit_roll') {
      for (const roll of [8,16,22,15,7,0]) d = await send(0,roll);
    }
    if (d.motion !== 'active') return report(d.motion);
    const start = time, queue = [];
    let action = { tilt:0 }, stopping = false;
    // Bounded even if perception never converges. A timeout is not a serve.
    while (time-start < 60000) {
      queue.push({ at:time+rig.reactionMs, frame:read() });
      while (queue.length && queue[0].at <= time && !stopping) {
        action = agent.steer(queue.shift().frame);
        stopping = action.stop;
      }
      const turn = stopping ? 0 : 11*Math.sin((time-start)*.008);
      d = await send(Math.min(rig.reach,action.tilt),turn);
      if (!playing.includes(d.motion)) return report(d.motion);
      if (stopping && pitch === 0) break;
    }
    if (!stopping || pitch !== 0) { replay.session.stop(); return report('timeout'); }
    await replay.step({serve:true});
    const { finished, attempts } = replay.engine.snapshot().round, last = attempts.at(-1);
    if (finished) return report(last.won ? 'match' : 'exhausted');
    agent.feedback(last.direction);
  }
}
