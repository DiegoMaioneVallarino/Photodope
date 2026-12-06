/** B022: simulate a trusted source pixel edit at a single time interval. */
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {IncrementalEngine} from '@graphics/incremental-engine';
import {Rational} from '@graphics/kernel-time';
import {planGraphTileEvaluations} from '@graphics/graph-compiler';
import {CPU_SIGNATURES_JSON,CPU_CONTRACTS_JSON,evaluateCpu} from '@graphics/cpu-reference';
const read=n=>JSON.parse(readFileSync(new URL(`../fixtures/cpu-${n}-v1.json`,import.meta.url),'utf8'));
const g=read('graph'),q=read('request'),bounds={x:0,y:0,width:64,height:64};Object.assign(g.spatial,bounds);q.request.region=bounds;
g.parameters.find(p=>p.id==='radius').source.value=3;
const wire=n=>Rational.of(BigInt(n)).toWire();
const frames=[0,1,2,3].map(n=>{q.request.time.seconds=wire(n);return {frame:n,...planGraphTileEvaluations(JSON.stringify(g),CPU_SIGNATURES_JSON,CPU_CONTRACTS_JSON,JSON.stringify(q),32)};});
const dirty={document:g.id,node:'checker',port:'image',clock:g.temporal.clock,start:wire(1),end:wire(2),region:{x:30,y:10,width:4,height:4}};
let edited=false;
const evaluator=t=>{const bytes=evaluateCpu(t),time=Rational.fromWire(t.plan.request.time.seconds);if(edited&&t.node==='checker'&&time.compare(Rational.of(1n))>=0&&time.compare(Rational.of(2n))<0){const r=t.plan.request.region,d=dirty.region,v=new DataView(bytes.buffer);for(let y=Math.max(r.y,d.y);y<Math.min(r.y+r.height,d.y+d.height);y++)for(let x=Math.max(r.x,d.x);x<Math.min(r.x+r.width,d.x+d.width);x++){const i=((y-r.y)*r.width+x-r.x)*16;[1,.2,.05,1].forEach((c,k)=>v.setFloat32(i+k*4,c,true));}}return bytes;};
const engine=()=>new IncrementalEngine(evaluator,{retention:'spatial'}),e=engine();
function render(e){return frames.map(f=>{let evaluated=0,reused=0;const tiles=f.plans.map(p=>{const r=e.run(p);evaluated+=r.statistics.evaluated;reused+=r.statistics.reused;return r.root;});return {frame:f.frame,evaluated,reused,tiles};});}
const before=render(e),same=render(e),invalidated=e.invalidateTimeRange(dirty);edited=true;
const after=render(e),cold=render(engine());
for(let i=0;i<after.length;i++)assert.deepEqual(after[i].tiles,cold[i].tiles);
const summary=run=>run.map(({tiles,...f},i)=>({...f,changedTiles:tiles.filter((t,j)=>!Buffer.from(t).equals(before[i].tiles[j])).length}));
console.log(JSON.stringify({rendering:true,edit:'trusted-host source pixel patch',dirty,invalidated,coldEquivalent:true,runs:[summary(before),summary(same),summary(after)],cache:e.cache},null,2));
