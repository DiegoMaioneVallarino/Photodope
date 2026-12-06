import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileLayerGraph} from '@photodope/desktop/canvas-layers';
import {SharedRenderSession} from '@graphics/headless';
const cases={initial:'ribbon,swirl,strokes,base',reordered:'swirl,strokes,ribbon,base',restored:'ribbon,swirl,strokes,base',duplicated:'layer-1:ribbon:100,ribbon,swirl,strokes,base',opacity40:'layer-1:ribbon:40,ribbon,swirl,strokes,base',opacity70:'layer-1:ribbon:70,ribbon,swirl,strokes,base',deleted:'ribbon,swirl,strokes,base'},results={},s=new SharedRenderSession();
for(const [id,key] of Object.entries(cases)){const c=compileLayerGraph(key),r=s.render(c.graph,c.request),api=new SharedRenderSession().exchange(JSON.stringify({version:1,id,method:'render',params:{graph:JSON.parse(c.graph),request:JSON.parse(c.request)}}));assert.deepEqual(r.root,api.pixels);results[id]={key,sha256:createHash('sha256').update(r.root).digest('hex'),statistics:r.statistics,headlessEqual:true};}
assert.equal(results.initial.sha256,results.restored.sha256);assert.equal(results.initial.sha256,results.deleted.sha256);assert.notEqual(results.initial.sha256,results.reordered.sha256);assert.notEqual(results.opacity40.sha256,results.opacity70.sha256);
console.log(JSON.stringify({build:'B040',status:'pass',pixelsPerFrame:320*192,results},null,2));
