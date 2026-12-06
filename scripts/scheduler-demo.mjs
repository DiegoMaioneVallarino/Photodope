/** B023: compare real scheduled CPU pixels to the existing reference path. */
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {CpuReferenceSession,CpuScheduledSession} from '@graphics/headless';
const read=n=>readFileSync(new URL(`../fixtures/cpu-${n}-v1.json`,import.meta.url),'utf8');
const graph=read('graph'),request=read('request'),session=new CpuScheduledSession();
const first=session.render(graph,request),repeat=session.render(graph,request),cold=new CpuReferenceSession().render(graph,request);
assert.deepEqual(first.root,cold.root);assert.deepEqual(repeat.root,cold.root);
const edited=JSON.parse(graph);edited.parameters.find(p=>p.id==='radius').source.value=3;
const changed=session.render(JSON.stringify(edited),request),fresh=new CpuReferenceSession().render(JSON.stringify(edited),request);assert.deepEqual(changed.root,fresh.root);
console.log(JSON.stringify({rendering:true,gpuRendering:false,region:first.region,schedule:first.schedule,coldEquivalent:true,runs:[first,repeat,changed].map(r=>({evaluated:r.statistics.evaluated,reused:r.statistics.reused,trace:r.trace.map(t=>({node:t.node,task:t.task,status:t.status,backend:t.backend}))}))},null,2));
