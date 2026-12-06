/** Trusted host bridge for diagnostic jobs. Documents cannot submit shaders. */
import {planGraphDependencies} from '@graphics/graph-compiler';
import {IncrementalEngine} from '@graphics/incremental-engine';
import {CPU_SIGNATURES_JSON,CPU_CONTRACTS_JSON,evaluateCpu} from '@graphics/cpu-reference';
import {normalizeJob,comparePixels,modelTile,dispatchShape} from '@graphics/gpu-tile';
import {cases,floats} from '../tests/support/graph-conformance.mjs';
import {readFileSync} from 'node:fs';
const request=JSON.parse(readFileSync(new URL('../fixtures/cpu-request-v1.json',import.meta.url),'utf8'));
const ops=['cpu.solid','cpu.gradient','cpu.checker','cpu.box-blur','cpu.over'];
const zero=[0,0,0,0];const premul=c=>[c[0]*c[3],c[1]*c[3],c[2]*c[3],c[3]].map(Math.fround);
function crop(i){const p=i.produced.region,r=i.requested.region,out=[];const v=new DataView(i.bytes.buffer,i.bytes.byteOffset,i.bytes.byteLength);for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++)for(let c=0;c<4;c++)out.push(v.getFloat32(((y-p.y)*p.width+x-p.x)*16+c*4,true));return out;}
export function jobFromTask(task){const id=task.plan.operator.id,op=ops.indexOf(id);if(op<0||task.plan.operator.version!==1)throw new Error('unsupported GPU diagnostic operator');const p=task.plan.parameters,r=task.plan.request.region,b=task.domain.bounds,first=task.inputs[0],input=first?.requested.region;
 return normalizeJob({op,width:r.width,height:r.height,offsetX:r.x-b.x,offsetY:r.y-b.y,docWidth:b.width,docHeight:b.height,size:op===2?Math.ceil(p.size):op===3?Math.ceil(p.radius):0,vertical:op===1&&p.vertical,inputX:input?input.x-b.x:0,inputY:input?input.y-b.y:0,inputWidth:input?.width??0,inputHeight:input?.height??0,a:op===0?premul(p.color):op===1?premul(p.start):op===2?premul(p.a):zero,b:op===1?premul(p.end):op===2?premul(p.b):zero,inputA:first?crop(first):[],inputB:task.inputs[1]?crop(task.inputs[1]):[]});}
export function collectCase(c){const q=structuredClone(request);q.request.region=c.roi;q.request.time.seconds=c.time;const jobs=[];const engine=new IncrementalEngine(task=>{const expected=evaluateCpu(task),job=jobFromTask(task);jobs.push({id:c.id+'/'+task.node,job,expected:floats(expected)});return expected;});engine.run(planGraphDependencies(JSON.stringify(c.g),CPU_SIGNATURES_JSON,CPU_CONTRACTS_JSON,JSON.stringify(q)));return jobs;}
export function diagnosticCases(){return cases();}
export function summarize(records,outputs,mode){if(records.length!==outputs.length)throw new Error('output job count');const comparisons=records.map((r,i)=>({id:r.id,operator:ops[r.job.op],dispatch:dispatchShape(r.job),...comparePixels(outputs[i],r.expected)}));return {mode,gpuExecuted:mode==='native-wgpu',jobs:comparisons.length,channels:comparisons.reduce((s,r)=>s+r.channels,0),maxError:Math.max(0,...comparisons.map(r=>r.maxError)),passed:comparisons.every(r=>r.passed),comparisons};}
export function modelReport(records){return summarize(records,records.map(r=>modelTile(r.job)),'typescript-abi-model');}
