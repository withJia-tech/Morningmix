import { SAFETY } from '../src/motion/safety.js';
import { recipes } from '../src/domain/recipes.js';
import { phones, handling } from '../src/domain/handling.js';
import { MOTION_RULES, portionRate } from '../src/domain/motionRules.js';
import { FIT } from '../src/motion/calibration.js';
import { ATTEMPTS, ROUND_RULES } from '../src/domain/round.js';
import { MATCH_DISTANCE } from '../src/domain/scoring.js';

const orders = Object.fromEntries(Object.entries(recipes).map(([mode,r]) => [mode,{
  ...r, unitsPerSecond:portionRate(r)*r.portion, initialToolG:handling(r,0).toolG,
  responseByPhoneMs:Object.fromEntries(Object.entries(phones).map(([name,mass]) =>
    [name,Math.round(handling(r,0,mass).responseMs)]))
}]));
console.log(JSON.stringify({
  skill:'morning-motion', input:'portrait phone on HTTPS, orientation permission after tap',
  tools:['Phone sensor or deterministic replay','Node 20+ for local trials','Optional Web Audio and WebGPU'],
  mass:'Select a bare phone preset or enter measured grams including case. Unknown uses 100 ms.',
  phones, task:['Hold a steady neutral grip','Optionally demonstrate reach and return twice',
    'Tilt in either direction to pour','Roll to aim and swirl','Return to neutral to stop','Serve the colour match'],
  motion:MOTION_RULES, practice:FIT, safety:SAFETY,
  rules:{version:ROUND_RULES,attempts:ATTEMPTS,maximumRgbDistance:MATCH_DISTANCE,
    crash:'Confirmed fast swerve ends this order. Impact, possible drop and screen lock pause.', miss:'Fresh vessel', stop:'No additions, keep mixture and tries', authority:'Game engine only'},
  orders, memory:'Session only, no persisted sensor readings',
  measure:'npm run experiment or node scripts/experiment.js --json'
},null,2));
