import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileLayerGraph} from '@photodope/desktop/canvas-layers';
import {SharedRenderSession} from '@graphics/headless';
const cases={initial:'ribbon,swirl,strokes,base',translated:'ribbon:ribbon:100:24:-12:0:100,swirl,strokes,base',rotated:'ribbon:ribbon:100:24:-12:25:100,swirl,strokes,base',scaled:'ribbon:ribbon:100:24:-12:25:125,swirl,strokes,base',faded:'ribbon:ribbon:65:24:-12:25:125,swirl,strokes,base',restored:'ribbon,swirl,strokes,base'},results={},s=new SharedRenderSession();
for(const [id,key] of Object.entries(cases)){const c=compileLayerGraph(key),r=s.render(c.graph,c.request),api=new SharedRenderSession().exchange(JSON.stringify({version:1,id,method:'render',params:{graph:JSON.parse(c.graph),request:JSON.parse(c.request)}}));assert.deepEqual(r.root,api.pixels);results[id]={key,sha256:createHash('sha256').update(r.root).digest('hex'),statistics:r.statistics,headlessEqual:true};}
assert.equal(results.initial.sha256,results.restored.sha256);assert.equal(new Set(Object.values(results).map(r=>r.sha256)).size,5);
console.log(JSON.stringify({build:'B041',status:'pass',pixelsPerFrame:320*192,results},null,2));
