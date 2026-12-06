/** Trusted host simulation of a local source-pixel edit, not a painting tool or document operator. */
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {IncrementalEngine} from '@graphics/incremental-engine';
import {planGraphTileEvaluations} from '@graphics/graph-compiler';
import {CPU_SIGNATURES_JSON,CPU_CONTRACTS_JSON,evaluateCpu} from '@graphics/cpu-reference';
const read=n=>JSON.parse(readFileSync(new URL(`../fixtures/cpu-${n}-v1.json`,import.meta.url),'utf8'));
const g=read('graph'),q=read('request'),bounds={x:0,y:0,width:128,height:128};Object.assign(g.spatial,bounds);q.request.region=bounds;
g.parameters.find(p=>p.id==='radius').source.value=3;
g.parameters.find(p=>p.id==='size').source.value=16;
const {coverage,plans}=planGraphTileEvaluations(JSON.stringify(g),CPU_SIGNATURES_JSON,CPU_CONTRACTS_JSON,JSON.stringify(q),32);
const dirty={x:30,y:14,width:4,height:4};let edited=false;
const evaluator=t=>{const bytes=evaluateCpu(t);if(edited&&t.node==='checker'){const r=t.plan.request.region,v=new DataView(bytes.buffer);for(let y=Math.max(r.y,dirty.y);y<Math.min(r.y+r.height,dirty.y+dirty.height);y++)for(let x=Math.max(r.x,dirty.x);x<Math.min(r.x+r.width,dirty.x+dirty.width);x++){const i=((y-r.y)*r.width+x-r.x)*16;[1,.2,.05,1].forEach((c,k)=>v.setFloat32(i+k*4,c,true));}}return bytes;};
const engine=new IncrementalEngine(evaluator,{retention:'spatial'});
function render(e){let evaluated=0,reused=0;const tiles=plans.map((p,i)=>{const r=e.run(p);evaluated+=r.statistics.evaluated;reused+=r.statistics.reused;return {column:coverage.tiles[i].column,row:coverage.tiles[i].row,evaluated:r.statistics.evaluated,reused:r.statistics.reused,root:r.root};});return {evaluated,reused,tiles};}
const before=render(engine),same=render(engine),invalidated=engine.invalidateRegion({document:g.id,node:'checker',port:'image',region:dirty});edited=true;
const after=render(engine),cold=render(new IncrementalEngine(evaluator,{retention:'spatial'}));
for(let i=0;i<after.tiles.length;i++)assert.deepEqual(after.tiles[i].root,cold.tiles[i].root);
const changedTiles=after.tiles.filter((t,i)=>!Buffer.from(t.root).equals(before.tiles[i].root)).length;
const summary=r=>({evaluated:r.evaluated,reused:r.reused,tiles:r.tiles.map(({root,...t})=>t)});
console.log(JSON.stringify({rendering:true,edit:'trusted-host source pixel patch',dirty,invalidated,changedTiles,coldEquivalent:true,runs:[summary(before),summary(same),summary(after)],cache:engine.cache},null,2));
