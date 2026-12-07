import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
import {InputCapture} from '@graphics/physical-input';import {DEFAULT_PIPELINE_SETTINGS as defaults} from '@graphics/physical-input/pipeline';import {TEXTURE_KINDS} from '@graphics/strokes';import {compileParametricStroke,SharedRenderSession,STROKE_SOURCE_KEY} from '@graphics/headless';
const read=n=>JSON.parse(readFileSync(new URL('../fixtures/'+n,import.meta.url),'utf8'));
const f=read('physical-input-pen-v1.json'),c=new InputCapture(f.events[0],f.surface);for(const e of f.events.slice(1))c.append(e,e.phase);
const raw={format:STROKE_SOURCE_KEY,version:1,id:'texture-demo',trace:c.snapshot(),brush:{version:1,size:{signal:'pressure',input:[0,1],output:[9,38],gamma:1,fallback:20},opacity:.9,aspect:1.4,angle:25},settings:{...defaults,spacing:8},style:{color:[.32,.65,.95,1],background:[.025,.032,.05,1],hardness:.8,flow:.45,strokeOpacity:1},region:{x:0,y:0,width:320,height:192}};
const profile=read('brush-texture-v1.json'),s=new SharedRenderSession(),results={};
for(const kind of ['plain',...TEXTURE_KINDS]){
 const a=compileParametricStroke(kind==='plain'?raw:{...raw,texture:{...profile,kind,frequency:kind==='pores'?8:kind==='bristles'?16:24,amount:1}}),r=s.render(a.graph,a.request),warm=s.render(a.graph,a.request);
 assert.deepEqual(r.root,warm.root);assert.equal(warm.statistics.evaluated,0);assert.equal(compileParametricStroke(JSON.parse(a.graph).extensions[STROKE_SOURCE_KEY]).graph,a.graph);
 results[kind]={hash:createHash('sha256').update(r.root).digest('hex'),nodes:JSON.parse(a.graph).nodes.length,deposits:a.plan.deposits.length,warm:warm.statistics};
 if(process.argv[2])writeFileSync(`${process.argv[2]}-${kind}.json`,JSON.stringify({version:1,id:kind,method:'render',params:{graph:JSON.parse(a.graph),request:JSON.parse(a.request)}},null,2),{flag:'wx'});
}
assert.equal(new Set(Object.values(results).map(r=>r.hash)).size,5);console.log(JSON.stringify({build:'B059',synthetic:true,samples:c.snapshot().samples.length,region:raw.region,exactSourceReplay:true,exactWarmPixels:true,results},null,2));
