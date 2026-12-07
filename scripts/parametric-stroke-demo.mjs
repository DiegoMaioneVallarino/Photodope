import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {InputCapture} from '@graphics/physical-input';
import {DEFAULT_PIPELINE_SETTINGS as defaults} from '@graphics/physical-input/pipeline';
import {compileParametricStroke,SharedRenderSession,STROKE_SOURCE_KEY} from '@graphics/headless';
const read=name=>JSON.parse(readFileSync(new URL('../fixtures/'+name,import.meta.url),'utf8'));
const f=read('physical-input-pen-v1.json'),brush=read('parametric-brush-v1.json');
const c=new InputCapture(f.events[0],f.surface);for(const e of f.events.slice(1))c.append(e,e.phase);
const source={format:STROKE_SOURCE_KEY,version:1,id:'parametric-stroke-demo',trace:c.snapshot(),brush,settings:{...defaults,spacing:8,pressure:{version:1,low:.1,high:.9,gamma:1.5}},style:{color:[.12,.45,.95,.9],background:[.025,.032,.05,1],hardness:.65},region:{x:0,y:0,width:320,height:192}};
const a=compileParametricStroke(source),s=new SharedRenderSession(),r=s.render(a.graph,a.request),warm=s.render(a.graph,a.request);
assert.deepEqual(r.root,warm.root);assert.equal(warm.statistics.evaluated,0);
const recovered=JSON.parse(a.graph).extensions[STROKE_SOURCE_KEY];assert.equal(compileParametricStroke(recovered).graph,a.graph);
const b=compileParametricStroke({...recovered,brush:{...recovered.brush,size:{...recovered.brush.size,output:[3,32],gamma:.6},aspect:3,angle:-35}}),changed=s.render(b.graph,b.request);
assert.notDeepEqual(r.root,changed.root);assert.deepEqual(a.source.trace,b.source.trace);
const exchange=(x,id)=>({version:1,id,method:'render',params:{graph:JSON.parse(x.graph),request:JSON.parse(x.request)}});
if(process.argv[2]){writeFileSync(process.argv[2]+'-original.json',JSON.stringify(exchange(a,'stroke-original'),null,2),{flag:'wx'});writeFileSync(process.argv[2]+'-edited.json',JSON.stringify(exchange(b,'stroke-edited'),null,2),{flag:'wx'});}
const hash=x=>createHash('sha256').update(x.root).digest('hex');
console.log(JSON.stringify({build:'B056',synthetic:true,rawSamples:a.source.trace.samples.length,deposits:a.plan.deposits.length,nodes:JSON.parse(a.graph).nodes.length,region:r.region,bytes:r.root.byteLength,originalHash:hash(r),editedHash:hash(changed),exactSourceReplay:true,rawGesturePreserved:true,cold:r.statistics,warm:warm.statistics,edited:changed.statistics},null,2));
