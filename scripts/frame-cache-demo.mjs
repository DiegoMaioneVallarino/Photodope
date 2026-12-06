import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {CpuFrameSession,reduceFrame} from '@graphics/headless';
import {DiskFrameCache} from './disk-frame-cache.mjs';
const graph=readFileSync(new URL('../fixtures/full-frame-graph-v1.json',import.meta.url),'utf8'),sequence=readFileSync(new URL('../fixtures/full-frame-sequence-v1.json',import.meta.url),'utf8');
const dir=mkdtempSync(join(tmpdir(),'graphics-frame-cache-'));
async function render(factor){const cache=new DiskFrameCache(dir);try{const result=await new CpuFrameSession().renderCached(graph,sequence,cache,factor);return {result,disk:cache.statistics};}finally{cache.close();}}
try{
  const cold=await render(1),warm=await render(1),half=await render(2),quarter=await render(4),warmHalf=await render(2);
  assert.deepEqual(cold.result.frames.map(f=>f.root),warm.result.frames.map(f=>f.root));
  assert.deepEqual(half.result.frames.map(f=>f.root),cold.result.frames.map(f=>reduceFrame(f.root,cold.result.region,2)));
  assert.deepEqual(half.result.frames.map(f=>f.root),warmHalf.result.frames.map(f=>f.root));
  const path=join(dir,cold.result.frames[1].key.slice(7)+'.frame'),b=readFileSync(path);b[b.length-1]^=1;writeFileSync(path,b);
  const repaired=await render(1);assert.deepEqual(repaired.result.frames.map(f=>f.root),cold.result.frames.map(f=>f.root));
  const report=x=>({region:x.result.region,previewOnly:x.result.previewOnly,...x.result.statistics,disk:x.disk});
  console.log(JSON.stringify({build:'B030',backend:'cpu-reference',gpuExecuted:false,frames:4,cold:report(cold),reopened:report(warm),half:report(half),quarter:report(quarter),reopenedHalf:report(warmHalf),corruptionRepair:report(repaired),byteEqual:true},null,2));
}finally{rmSync(dir,{recursive:true,force:true});}
