import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compileLayerGraph} from '@photodope/desktop/canvas-layers';
import {CanvasSurfaceSession} from '@photodope/desktop/canvas-surface';
import {SharedRenderSession} from '@graphics/headless';
const s=new CanvasSurfaceSession(),cases={full:'ribbon,swirl,strokes,base',hidden:'ribbon,strokes,base',restored:'ribbon,swirl,strokes,base',base:'base',clear:''},results={};
for(const [id,key] of Object.entries(cases)){const {graph,request}=compileLayerGraph(key),r=s.render(graph,request),api=new SharedRenderSession().exchange(JSON.stringify({version:1,id,method:'render',params:{graph:JSON.parse(graph),request:JSON.parse(request)}}));assert.deepEqual(r.rgba,api.rgba);results[id]={key,sha256:createHash('sha256').update(r.rgba).digest('hex'),statistics:r.statistics,headlessEqual:true};}
assert.equal(results.full.sha256,results.restored.sha256);assert.notEqual(results.full.sha256,results.hidden.sha256);
console.log(JSON.stringify({build:'B039',status:'pass',pixelsPerFrame:320*192,results},null,2));
