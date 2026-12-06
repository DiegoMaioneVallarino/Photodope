/** B016: bounded, non-executing expansion of a compatible graph into request tasks.
 * The caller supplies a trusted binding sampler for the compiled document. */
import type {CompatibleGraphIR,NodeIR,PortAddress} from '@graphics/graph-ir';
import {normalizeRequest,requiredInputs,rect} from '@graphics/operator-contracts';
import type {ContractCatalog,Domain,Request} from '@graphics/operator-contracts';
export const PLAN_VERSION=1;
export const PLAN_LIMITS=Object.freeze({tasks:4096,dependencies:32768,bindingEntries:262144,roots:256});
export class DependencyError extends Error {
  readonly code:'PLAN_LIMIT'|'INVALID_TARGET'|'INVALID_IR';
  constructor(code:DependencyError['code'],message:string){super(message);this.name='DependencyError';this.code=code;}
}
export type BindingSampler=(node:NodeIR,request:Request)=>Readonly<{parameters:unknown;resources:unknown}>;
type OperatorPlan=ReturnType<typeof requiredInputs>;
export type TaskDependency=Readonly<{input:string;sourceTask:number;requested:Request}>;
export type PlanTask=Readonly<{id:number;node:string;nodeIndex:number;port:string;plan:OperatorPlan;dependencies:readonly TaskDependency[]}>;
export type DependencyPlan=Readonly<{
  version:typeof PLAN_VERSION;document:string;requested:Request;rootTask:number;tasks:readonly PlanTask[];
  statistics:Readonly<{tasks:number;dependencies:number;sharedRequests:number;frameTasks:number;nonPureTasks:number;declaredOutputBytes:string;declaredScratchBytes:string;declaredTotalBytes:string}>;
  executable:false;
}>;
/** In-process provenance only. A serialized plan is for inspection, not execution. */
export type PlanContext=Readonly<{domain:Domain;catalog:ContractCatalog}>;
const contexts=new WeakMap<DependencyPlan,PlanContext>();
export function planContext(plan:DependencyPlan):PlanContext {
  const context=contexts.get(plan);
  if(!context)throw new DependencyError('INVALID_IR','plan must originate from this planner instance');
  return context;
}
/** Inspection-only multi-root request DAG. It deliberately has no single-root provenance. */
export type DependencyBatch=Readonly<Omit<DependencyPlan,'requested'|'rootTask'> & {requests:readonly Request[];rootTasks:readonly number[]}>;
type Pending={address:PortAddress;request:Request;plan?:OperatorPlan;dependencies?:TaskDependency[]};
const key=(address:PortAddress,q:Request)=>JSON.stringify([address.node,address.port,q.region.x,q.region.y,q.region.width,q.region.height,q.time.clock.kind,q.time.clock.id,q.time.seconds.numerator,q.time.seconds.denominator,q.scale.numerator,q.scale.denominator,q.quality,q.workingColor]);
function nodeAt(ir:CompatibleGraphIR,address:PortAddress):NodeIR {
  const node=ir.nodes[address.node];
  if(!Number.isInteger(address.node)||!Number.isInteger(address.port)||!node||node.index!==address.node||!node.outputs[address.port])throw new DependencyError('INVALID_TARGET','unknown node or output port index');
  return node;
}
/** Exact normalized requests share a planning task. No overlapping-region union, execution,
 * cache reuse, or ordering guarantee for stateful/external effects is implied. */
function buildBatch(ir:CompatibleGraphIR,catalog:ContractCatalog,domain:Domain,target:PortAddress,rawRequests:readonly unknown[],sample:BindingSampler):DependencyBatch {
  if(ir.validation!=='compatible-ports'||ir.compatibilityChecked!==true)throw new DependencyError('INVALID_IR','compatible IR required');
  if(!Array.isArray(rawRequests)||rawRequests.length<1||rawRequests.length>PLAN_LIMITS.roots)throw new DependencyError('PLAN_LIMIT','root request budget exceeded');
  const requests=Object.freeze(Array.from(rawRequests,q=>normalizeRequest(q,domain)));
  const pending:Pending[]=[],seen=new Map<string,number>();
  let dependencies=0,bindings=0,sharedRequests=0;
  function enqueue(address:PortAddress,request:Request):number {
    const node=nodeAt(ir,address),contract=catalog.get(node.operator.id,node.operator.version);
    // A frame producer must calculate its entire extent, even if a consumer needs only a crop.
    const actual=contract.mode==='frame'?normalizeRequest({...request,region:domain.bounds},domain):request;
    const k=key(address,actual),previous=seen.get(k);
    if(previous!==undefined){sharedRequests++;return previous;}
    if(pending.length>=PLAN_LIMITS.tasks)throw new DependencyError('PLAN_LIMIT','task budget exceeded');
    const id=pending.length;
    pending.push({address:Object.freeze({...address}),request:actual});seen.set(k,id);return id;
  }
  const roots=requests.map(request=>enqueue(target,request));
  // Iterative worklist, not recursive JS calls: graph depth does not consume call stack.
  for(let cursor=0;cursor<pending.length;cursor++){
    const task=pending[cursor],node=nodeAt(ir,task.address);
    bindings+=node.parameters.length+node.resources.length;
    if(bindings>PLAN_LIMITS.bindingEntries)throw new DependencyError('PLAN_LIMIT','binding budget exceeded');
    const bound=sample(node,task.request),active=node.inputs.filter((_,i)=>node.incoming[i]!==null).map(p=>p.id);
    const plan=requiredInputs(catalog,node.operator,node.outputs[task.address.port].id,task.request,domain,bound.parameters,bound.resources,active);
    dependencies+=plan.inputs.length;
    if(dependencies>PLAN_LIMITS.dependencies)throw new DependencyError('PLAN_LIMIT','dependency budget exceeded');
    task.plan=plan;
    task.dependencies=plan.inputs.map(input=>{
      const source=node.incoming[node.inputs.findIndex(p=>p.id===input.port)];
      if(!source||source.node>=node.index)throw new DependencyError('INVALID_IR','dependency must point to an earlier node');
      return {input:input.port,sourceTask:enqueue(source,input.request),requested:input.request};
    });
  }
  // IR indices are topological. Preserve discovery order within each node; remap all edges.
  const order=pending.map((_,i)=>i).sort((a,b)=>pending[a].address.node-pending[b].address.node||a-b);
  const ids=new Map(order.map((old,id)=>[old,id]));
  let output=0n,scratch=0n,frameTasks=0,nonPureTasks=0;
  const tasks=Object.freeze(order.map((old,id)=>{
    const t=pending[old],node=nodeAt(ir,t.address),plan=t.plan!;
    output+=BigInt(plan.memory.outputBytes);scratch+=BigInt(plan.memory.scratchBytes);
    if(plan.mode==='frame')frameTasks++;
    if(plan.determinism!=='pure')nonPureTasks++;
    return Object.freeze({id,node:node.id,nodeIndex:node.index,port:node.outputs[t.address.port].id,plan,
      dependencies:Object.freeze(t.dependencies!.map(d=>Object.freeze({...d,sourceTask:ids.get(d.sourceTask)!})))});
  }));
  return Object.freeze({version:PLAN_VERSION,document:ir.documentId,requests,rootTasks:Object.freeze(roots.map(root=>ids.get(root)!)),tasks,
    statistics:Object.freeze({tasks:tasks.length,dependencies,sharedRequests,frameTasks,nonPureTasks,declaredOutputBytes:String(output),declaredScratchBytes:String(scratch),declaredTotalBytes:String(output+scratch)}),executable:false});
}
/** All roots share the same exact-request deduplication table and global plan budgets.
 * Batch plans are not accepted by the B017 single-root incremental engine. */
export function resolveDependencyBatch(ir:CompatibleGraphIR,catalog:ContractCatalog,domain:Domain,target:PortAddress,rawRequests:readonly unknown[],sample:BindingSampler):DependencyBatch {
  return buildBatch(ir,catalog,domain,target,rawRequests,sample);
}
export function resolveDependencies(ir:CompatibleGraphIR,catalog:ContractCatalog,domain:Domain,target:PortAddress,rawRequest:unknown,sample:BindingSampler):DependencyPlan {
  const batch=buildBatch(ir,catalog,domain,target,[rawRequest],sample);
  const requested=batch.requests[0];
  const result:DependencyPlan=Object.freeze({version:batch.version,document:batch.document,requested,rootTask:batch.rootTasks[0],tasks:batch.tasks,statistics:batch.statistics,executable:false});
  contexts.set(result,Object.freeze({catalog,domain:Object.freeze({bounds:rect(domain.bounds),clock:requested.time.clock,start:Object.freeze({...domain.start}),end:Object.freeze({...domain.end})})}));
  return result;
}
