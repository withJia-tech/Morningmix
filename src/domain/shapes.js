// Pure scoring for the optional shape bonus. No link to colour, volume or tries.
// Points are {x,y}: x grows to the right, y grows toward the player.
// resolution allows for the small distance that resampling alone can add.
export const SHAPE_RULES = Object.freeze({ points: 64, phases: 8, falloff: 3, resolution: .004,
  stepRatio: .02, minSpan: 10, nearRatio: .08, maxLengthRatio: 1.25 });
const curve = (n,fn) => Object.freeze(Array.from({length:n+1},(_,i) => Object.freeze(fn(i/n))));
const turn = 2*Math.PI;
export const shapes = Object.freeze({
  heart: Object.freeze({ closed: true, path: curve(256,t => { const a=t*turn;
    return { x: 16*Math.sin(a)**3, y: -(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)) }; }) }),
  leaf: Object.freeze({ closed: true, path: curve(256,t => { const a=t*turn;
    return { x: 7*Math.sin(a)*Math.abs(Math.sin(a/2)), y: -16*Math.cos(a) }; }) }),
  spiral: Object.freeze({ closed: false, path: curve(256,t => { const a=t*2.25*turn, r=2+14*t;
    return { x: r*Math.cos(a), y: r*Math.sin(a) }; }) })
});

const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const mean = (list,fn) => list.reduce((sum,p) => sum+fn(p),0)/list.length;
function span(path) {
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  for (const {x,y} of path) { x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y); }
  return Math.hypot(x1-x0,y1-y0);
}
const pathLength = path => path.reduce((sum,p,i) => i ? sum+dist(path[i-1],p) : 0,0);
// Keep points a fixed fraction of the drawing apart, so sensor rate, a still
// hand and small jitter do not add length.
function thin(path) {
  const step = span(path)*SHAPE_RULES.stepRatio, kept = [path[0]];
  for (const p of path) if (dist(p,kept.at(-1)) >= step) kept.push(p);
  if (kept.at(-1) !== path.at(-1)) kept.push(path.at(-1));
  return kept;
}
// Closed paths omit the repeated end point. Open paths include both ends.
function resample(path,n,closed) {
  const gap = pathLength(path)/(closed ? n : n-1), out = [];
  let i = 1, walked = 0;
  for (let k = 0; k < n; k++) {
    const want = k*gap;
    while (i < path.length-1 && walked+dist(path[i-1],path[i]) < want) { walked += dist(path[i-1],path[i]); i++; }
    const a = path[i-1], b = path[i], d = dist(a,b), t = d ? Math.min(1,(want-walked)/d) : 0;
    out.push({ x: a.x+(b.x-a.x)*t, y: a.y+(b.y-a.y)*t });
  }
  return out;
}
// Centre and scale uniformly. Proportions and orientation are kept.
function frame(points) {
  const x = mean(points,p => p.x), y = mean(points,p => p.y);
  const size = Math.sqrt(mean(points,p => (p.x-x)**2+(p.y-y)**2));
  return { size, points: points.map(p => ({ x:(p.x-x)/size, y:(p.y-y)/size })) };
}
const targets = new Map();
function target(id) {
  if (!targets.has(id)) {
    const { path, closed } = shapes[id], { points:n, phases } = SHAPE_RULES;
    // Finer starting offsets stop a different starting point from costing score.
    const fine = frame(resample(path,closed ? n*phases : n,closed));
    targets.set(id,{ closed, fine:fine.points, diagonal:span(fine.points), length:pathLength(path)/fine.size });
  }
  return targets.get(id);
}

const reject = reason => Object.freeze({ score:0, distance:null, reason,
  cue: reason === 'too_small' ? 'Draw a little bigger.' : 'Trace the outline to get a score.' });
// minSpan uses the same units as the trace (degrees of tilt for phone input).
export function scoreShape(id,trace,{ minSpan = SHAPE_RULES.minSpan } = {}) {
  if (!Object.hasOwn(shapes,id)) throw new Error('Unknown shape');
  if (!Array.isArray(trace) || trace.length < 3 || !trace.every(p => Number.isFinite(p?.x) && Number.isFinite(p?.y))) return reject('no_trace');
  const drawn = span(trace);
  if (drawn < minSpan) return reject('too_small');
  const { points:n, phases, falloff, resolution, nearRatio, maxLengthRatio } = SHAPE_RULES;
  const goal = target(id), path = thin(trace), gap = dist(path[0],path.at(-1))/drawn;
  if (goal.closed) path.push(path[0]);
  const { size, points } = frame(resample(path,n,goal.closed));
  const stride = goal.closed ? phases : 1, total = goal.fine.length;
  let best = Infinity;
  for (const way of [1,-1]) for (let offset = 0; offset < (goal.closed ? total : 1); offset++) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const at = way === 1 ? offset+i*stride : offset+(goal.closed ? total-i*stride : n-1-i);
      sum += dist(points[i],goal.fine[at%total]);
    }
    best = Math.min(best,sum/n);
  }
  const distance = best/goal.diagonal;
  const missed = goal.fine.filter(g => points.every(p => dist(p,g) > nearRatio*goal.diagonal));
  const coverage = 1-missed.length/total;
  const lengthRatio = pathLength(path)/size/goal.length;
  const repeat = Math.min(1,maxLengthRatio/lengthRatio);
  const score = Math.round(100*Math.max(0,Math.min(1,1-falloff*Math.max(0,distance-resolution)))*coverage*repeat);
  return Object.freeze({ score, distance, coverage, lengthRatio, reason:null, cue:cue(id,goal,score,gap,repeat,missed) });
}
function cue(id,goal,score,gap,repeat,missed) {
  if (repeat < 1) return `Draw the ${id} once, in one smooth line.`;
  if (goal.closed && gap > .15) return `Join the ends of the ${id}.`;
  if (missed.length) {
    const x = mean(missed,p => p.x), y = mean(missed,p => p.y);
    const side = Math.abs(y) >= Math.abs(x) ? (y < 0 ? 'top' : 'bottom') : (x < 0 ? 'left side' : 'right side');
    return `Follow the ${side} of the ${id} more closely.`;
  }
  return score >= 90 ? `Lovely ${id}!` : `Good shape. Smooth out the ${id}.`;
}
