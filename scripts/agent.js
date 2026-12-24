// Policy receives only simulated base colours and player-facing feedback.
// No engine, rules, target amount, intents, clock or recipe table are available.
export function createAgent(order) {
  let pace = 1;
  return {
    steer({ liquid, swatch }) {
      const gap = (order === 'coffee' ? 1 : -1) *
        swatch.reduce((sum,v,i) => sum + v - liquid[i],0) / 3;
      if (gap <= .7) return { tilt:0, stop:true };
      // Lay down a base, then work more gently near the target.
      const tilt = gap > 12 ? 43 : gap > 4 ? 32 : 24;
      return { tilt:10 + (tilt - 10)*pace, stop:false };
    },
    feedback(direction) {
      if (direction === 'less') pace = Math.max(.38,pace * .72);
      if (direction === 'more') pace = Math.min(1,pace + .15);
    }
  };
}
