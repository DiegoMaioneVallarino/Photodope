/** Synthetic scalar artifacts only; these are NOT implementations of image operators. */
import {readFileSync} from 'node:fs';
import {IncrementalEngine,inspectDependencyPlan} from '@graphics/headless';
const read=name=>readFileSync(new URL(`../fixtures/${name}.json`,import.meta.url),'utf8');
const graph=JSON.parse(read('dependency-graph-v1'));
const signatures=read('dependency-signatures-v1'),contracts=read('dependency-contracts-v1'),request=read('dependency-request-v1'),data=JSON.parse(read('headless-data'));
const decode=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getFloat64(0,true);
const encode=value=>{const bytes=new Uint8Array(8);new DataView(bytes.buffer).setFloat64(0,value,true);return bytes;};
const engine=new IncrementalEngine(task=>{
  switch(`${task.plan.operator.id}@${task.plan.operator.version}`){
    case 'example.image@1':return encode(task.plan.request.region.width);
    case 'example.blur@2':return encode(decode(task.inputs[0].bytes)+task.plan.parameters.radius);
    case 'example.mix@1':return encode(task.inputs.reduce((sum,i)=>sum+decode(i.bytes),0));
    default:throw new Error('no synthetic evaluator for operator');
  }
});
const plan=()=>inspectDependencyPlan(JSON.stringify(graph),signatures,contracts,request,data);
const summary=(name,r)=>({name,generation:r.generation,syntheticValue:decode(r.root),...r.statistics,trace:r.trace});
const first=summary('initial',engine.run(plan())),same=summary('unchanged',engine.run(plan()));
// Change only left blur; ceil(14.5) equals ceil(15), so its input halo is unchanged.
graph.parameters.push({id:'leftRadius',type:{kind:'number'},source:{kind:'constant',value:14.5}});
graph.nodes.find(n=>n.id==='left').parameters.radius='leftRadius';
const edited=summary('left radius 15 -> 14.5',engine.run(plan()));
console.log(JSON.stringify({rendering:false,artifact:'synthetic-float64',runs:[first,same,edited]},null,2));
