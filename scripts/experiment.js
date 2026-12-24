import { rigs, trial } from './trial.js';
import { createReplay, calibrate, hold } from '../tests/motionReplay.js';
import { recipes } from '../src/domain/recipes.js';
import { phones, handling } from '../src/domain/handling.js';

const mean = values => values.length ? Number((values.reduce((n,x) => n+x,0)/values.length).toFixed(2)) : null;
const results = [], volumes = [], response = [];
for (const rig of rigs) {
  for (const mode of Object.keys(recipes)) {
    const rounds = [];
    for (let d = 1; d <= 30; d++) {
      rounds.push(await trial(mode,'2026-11-' + String(d).padStart(2,'0'),rig));
    }
    const first = rounds.map(r => r.attempts[0]).filter(Boolean);
    const last = rounds.map(r => r.attempts.at(-1)).filter(Boolean);
    results.push({ rig:rig.name,mode,rounds:rounds.length,firstWins:first.filter(a => a.won).length,
      wins:rounds.filter(r => r.reason === 'match').length,
      exhausted:rounds.filter(r => r.reason === 'exhausted').length,
      interrupted:rounds.filter(r => !['match','exhausted'].includes(r.reason)).length,
      exactLast:last.filter(a => a.error === 0).length, firstScore:mean(first.map(a => a.score)),
      firstAbsError:mean(first.map(a => Math.abs(a.error))), unit:recipes[mode].unit,
      attempts:mean(rounds.map(r => r.attempts.length)), seconds:mean(rounds.map(r => r.elapsedMs/1000)) });
  }
}
for (const massG of [null,phones['iPhone 17'],235,405]) {
  const r = createReplay();
  await r.run([{enable:true,options:{massG}},...calibrate(0,30)]);
  const trace = await r.run(hold(650,2600,75));
  response.push({ phoneG:massG ?? 'unknown', responseMs:+handling(recipes.coffee,0,massG).responseMs.toFixed(1),
    flowAt200ms:+trace[3].flow.toFixed(3), firstMilkMs:50*(1+trace.findIndex(d => d.amount > 0)) });
}
for (const mode of Object.keys(recipes)) {
  for (const tilt of [10,20,27.5,45]) {
    const r = createReplay({mode});
    await r.run([{enable:true,options:{massG:phones['iPhone 17']}},...calibrate(0,30)]);
    const trace = await r.run(hold(650,4600,30+tilt));
    volumes.push({ mode,tilt,unit:recipes[mode].unit,after1s:trace[19].amount,after2s:trace[39].amount,after4s:trace[79].amount });
  }
}
if (process.argv.includes('--json')) console.log(JSON.stringify({ rigs,results,response,volumes },null,2));
else {
  console.log('Synthetic replay · 1–30 November 2026 · colour feedback before surface effects');
  console.table(results);
  console.log('Coffee onset · 45° tilt · 50 ms samples');
  console.table(response);
  console.log('Added by tilt and duration · 177 g · 50 ms samples');
  console.table(volumes);
}
