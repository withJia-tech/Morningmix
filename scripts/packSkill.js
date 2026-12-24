import { mkdir, copyFile, writeFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
const root = 'build/morning-motion';
const files = ['scripts/skill.js','scripts/experiment.js','scripts/agent.js','scripts/trial.js',
  'tests/helpers.js','tests/motionReplay.js','tests/portable.test.js','tests/spill.test.js','tests/precision.test.js','src/ui/aim.js'];
for (const section of ['domain','game','motion','platform','fluid']) {
  const dir='src/'+section;
  for (const name of await readdir(dir)) if (name.endsWith('.js')) files.push(join(dir,name));
}
for (const file of files) {
  await mkdir(join(root,dirname(file)),{recursive:true});
  await copyFile(file,join(root,file));
}
await copyFile('.agents/skills/morning-motion/SKILL.md',join(root,'SKILL.md'));
await writeFile(join(root,'package.json'), JSON.stringify({
  name:'morning-motion', version:'1.0.0', private:true, type:'module', exports:{'.':'./src/motion/portable.js','./fluid':'./src/fluid/webgpu.js'},
  engines:{node:'>=20'},scripts:{ skill:'node scripts/skill.js',experiment:'node scripts/experiment.js',test:'node --test tests/*.test.js' }
},null,2)+'\n');
console.log('Portable skill and JavaScript package in '+root);
