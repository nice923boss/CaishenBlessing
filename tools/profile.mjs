// GPU cost of single parts:  node tools/profile.mjs   (mean ms per frame at 1600x900, two viewpoints)
import { writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const views = ['[0,1.65,29.6],[0,3.4,0]', '[0,2.25,5.2],[0,3.1,-6]'];
const cases = {
  base: '0', fxaa8: 'stage.engine.setQuality({ fine: false, ratio: 0.8 })', fxaa: 'stage.engine.setQuality({ fine: false })', half: 'stage.engine.setQuality({ ratio: 0.5 })',
  noStatue: 'hide(stage.temple.deity)', noDragons: '[...stage.temple.pillar, ...stage.temple.roof].forEach((d) => hide(d.dragon.group))',
  noVotive: 'hide(stage.temple.votive.group)', noLanterns: 'hide(stage.temple.lanterns.group)', noAir: '[stage.temple.smoke.mesh, stage.temple.motes.mesh, stage.temple.beam.mesh, stage.temple.flames.mesh].forEach(hide)',
  noOutside: 'hide(stage.temple.outside.group)', noBaked: 'Object.values(stage.temple.areas).forEach(hide)', noSky: 'hide(stage.sky.mesh)',
};
const list = Object.entries(cases).map(([name, run]) => ({ name, page: `/tools/stage.html?${name}`, width: 1600, height: 900, run: `(${run}, [${views.map((v) => `cost(${v}, 24)`)}])` }));
const file = join(tmpdir(), 'caishen-profile.json');
writeFileSync(file, JSON.stringify(list));
spawnSync(process.execPath, ['tools/shot.mjs', file, join(tmpdir(), 'caishen-profile')], { stdio: 'inherit' });
