/** B017: sequential incremental evaluation of opaque byte artifacts.
 * The trusted host owns the evaluator and guarantees pure, deterministic semantics.
 * No executable code is loaded from a document or a serialized plan. */
import {planContext} from '@graphics/dependency-planner';
import type {DependencyPlan,PlanTask} from '@graphics/dependency-planner';
import {rect} from '@graphics/operator-contracts';
import type {Rect,Domain,Request,OperatorContract,Sample} from '@graphics/operator-contracts';
import type {OperatorSignature} from '@graphics/graph-ir';
import {Rational,domain,sameDomain} from '@graphics/kernel-time';
import type {TimeDomain,RationalWire} from '@graphics/kernel-time';
import {assertSchedule} from '@graphics/evaluation-scheduler';
import type {ExecutionSchedule,BackendRoute} from '@graphics/evaluation-scheduler';
export const INCREMENTAL_LIMITS=Object.freeze({resultBytes:8*1024*1024,cacheBytes:64*1024*1024,metadataBytes:16*1024*1024,inputBytes:64*1024*1024});
export type EvaluationInput=Readonly<{port:string;requested:Request;produced:Request;bytes:Uint8Array}>;
export type EvaluationTask=Readonly<{document:string;domain:Domain;node:string;port:string;plan:PlanTask['plan'];contract:OperatorContract;signature:OperatorSignature;inputs:readonly EvaluationInput[];backend?:BackendRoute}>;
export type ArtifactEvaluator=(task:EvaluationTask)=>Uint8Array;
export type TaskTrace=Readonly<{task:number;node:string;port:string;status:'evaluated'|'reused';reason:'new-request'|'local-change'|'dependency-change'|'unchanged';bytes:number;backend?:BackendRoute}>;
export type EvaluationResult=Readonly<{generation:number;root:Uint8Array;produced:Request;requested:Request;trace:readonly TaskTrace[];statistics:Readonly<{evaluated:number;reused:number;retainedBytes:number;estimatedKeyBytes:number;evicted?:number}>}>;
export class EvaluationError extends Error {
  readonly code:'UNSUPPORTED'|'LIMIT'|'INVALID_RESULT'|'BUSY';
  constructor(code:EvaluationError['code'],message:string){super(message);this.name='EvaluationError';this.code=code;}
}
export type CacheOptions=Readonly<{retention?:'latest'|'spatial';cacheBytes?:number}>;
type DirtyTarget=Readonly<{document:string;node:string;port?:string}>;
export type DirtyRegion=DirtyTarget & Readonly<{region:Rect}>;
/** Half-open rational interval in the producer's clock. Omit region for all pixels. */
export type DirtyTimeRange=DirtyTarget & Readonly<{clock:TimeDomain;start:RationalWire;end:RationalWire;region?:Rect}>;
export type DirtyReport=Readonly<{direct:number;transitive:number;removed:number;releasedBytes:number}>;
type Entry=Readonly<{token:bigint;local:string;definition:string;dependencies:readonly bigint[];bytes:Uint8Array;node:string;port:string;region:Rect;time:Sample;keyBytes:number}>;
const overlaps=(a:Rect,b:Rect)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
const MAX_ENTRIES=4096;
const identity=(t:PlanTask)=>JSON.stringify([t.node,t.port,t.plan.request]);
const same=(a:readonly bigint[],b:readonly bigint[])=>a.length===b.length&&a.every((v,i)=>v===b[i]);
/** Default retains only the most recent successful request DAG. Spatial mode retains older exact requests within budgets. A failed run leaves that
 * generation intact. Buffers are copied at the host boundary, not shared mutably.
 * Limits cover retained artifacts, input copies and estimated key text separately,
 * not total process memory or allocations inside trusted evaluators. */
export class IncrementalEngine {
  readonly #evaluate:ArtifactEvaluator;
  #entries=new Map<string,Entry>();
  #scope='';#document='';#token=0n;#generation=0;#busy=false;
  readonly #retention:'latest'|'spatial';readonly #budget:number;
  constructor(evaluate:ArtifactEvaluator,options:CacheOptions={}){
    if(typeof evaluate!=='function')throw new TypeError('trusted evaluator required');
    this.#evaluate=evaluate;this.#retention=options.retention??'latest';this.#budget=options.cacheBytes??INCREMENTAL_LIMITS.cacheBytes;
    if(!['latest','spatial'].includes(this.#retention)||!Number.isSafeInteger(this.#budget)||this.#budget<1||this.#budget>INCREMENTAL_LIMITS.cacheBytes)throw new RangeError('invalid cache options');
  }
  get cache(){let bytes=0,keyBytes=2*this.#scope.length;for(const e of this.#entries.values()){bytes+=e.bytes.byteLength;keyBytes+=e.keyBytes;}return Object.freeze({entries:this.#entries.size,bytes,estimatedKeyBytes:keyBytes,retention:this.#retention});}
  /** Legacy spatial invalidation covers all times and qualities. */
  invalidateRegion(change:DirtyRegion):DirtyReport {
    if(this.#busy)throw new EvaluationError('BUSY','evaluation in progress');
    const region=rect(change.region);
    return this.#invalidate(change,e=>overlaps(e.region,region));
  }
  /** Trusted host must notify before rendering mutable source edits. Match the
   * producer's actual sample time, then follow cached consumer tokens (which may
   * belong to other times or regions). No inferred clock conversion. */
  invalidateTimeRange(change:DirtyTimeRange):DirtyReport {
    if(this.#busy)throw new EvaluationError('BUSY','evaluation in progress');
    const clock=domain(change.clock.kind,change.clock.id),start=Rational.fromWire(change.start),end=Rational.fromWire(change.end);
    if(start.compare(end)>0)throw new RangeError('reversed dirty time range');
    const region=change.region===undefined?undefined:rect(change.region);
    return this.#invalidate(change,e=>{
      if(!sameDomain(e.time.clock,clock)||(region&&!overlaps(e.region,region)))return false;
      const t=Rational.fromWire(e.time.seconds);
      return start.compare(t)<=0&&t.compare(end)<0;
    });
  }
  #invalidate(change:DirtyTarget,match:(entry:Entry)=>boolean):DirtyReport {
    if(typeof change.document!=='string'||!change.document||typeof change.node!=='string'||!change.node||(change.port!==undefined&&(typeof change.port!=='string'||!change.port)))throw new TypeError('invalid dirty target');
    const dirty=new Set<bigint>(),reverse=new Map<bigint,bigint[]>(),queue:bigint[]=[];
    if(change.document===this.#document)for(const e of this.#entries.values()){
      if(e.node===change.node&&(change.port===undefined||e.port===change.port)&&match(e)){dirty.add(e.token);queue.push(e.token);}
      for(const d of e.dependencies){let list=reverse.get(d);if(!list){list=[];reverse.set(d,list);}list.push(e.token);}
    }
    const direct=dirty.size;for(let i=0;i<queue.length;i++)for(const t of reverse.get(queue[i])??[]){if(!dirty.has(t)){dirty.add(t);queue.push(t);}}
    let releasedBytes=0;for(const [key,e] of this.#entries)if(dirty.has(e.token)){releasedBytes+=e.bytes.byteLength;this.#entries.delete(key);}
    return Object.freeze({direct,transitive:dirty.size-direct,removed:dirty.size,releasedBytes});
  }
  get generation(){return this.#generation;}
  reset(){if(this.#busy)throw new EvaluationError('BUSY','evaluation in progress');this.#entries.clear();this.#scope='';this.#document='';}
  run(plan:DependencyPlan,schedule?:ExecutionSchedule):EvaluationResult {
    if(this.#busy)throw new EvaluationError('BUSY','evaluation in progress');
    const {domain,catalog}=planContext(plan);
    if(schedule)assertSchedule(plan,schedule);
    // Do not execute any task when the plan contains effects or stateful operators.
    if(plan.tasks.some(t=>t.plan.determinism!=='pure'))throw new EvaluationError('UNSUPPORTED','only pure operators are supported');
    if(this.#generation>=Number.MAX_SAFE_INTEGER)throw new EvaluationError('LIMIT','generation limit');
    this.#busy=true;
    try {
      const scope=JSON.stringify([plan.document,domain]),previous=scope===this.#scope?this.#entries:new Map<string,Entry>();
      const next=new Map<string,Entry>(),ordered:Entry[]=[],trace:TaskTrace[]=[];
      const definitions=new Map<string,{key:string;contract:OperatorContract;signature:OperatorSignature}>();
      let token=this.#token,retainedBytes=0,estimatedKeyBytes=scope.length*2,evaluated=0,reused=0;
      for(const step of schedule?.order??plan.tasks.map(t=>({task:t.id,backend:undefined}))){
        const t=plan.tasks[step.task],backend=step.backend;
        const key=identity(t),local=backend?JSON.stringify([t.plan,backend]):JSON.stringify(t.plan),opKey=JSON.stringify(t.plan.operator);
        let def=definitions.get(opKey);
        if(!def){const {id,version}=t.plan.operator,contract=catalog.get(id,version),signature=catalog.signature(id,version);def={key:JSON.stringify([contract,signature]),contract,signature};definitions.set(opKey,def);}
        const dependencies=t.dependencies.map(d=>ordered[d.sourceTask].token);
        // Conservative accounting: repeated definition strings are charged per task.
        const keyBytes=2*(key.length+local.length+def.key.length)+32*dependencies.length;
        estimatedKeyBytes+=keyBytes;
        if(estimatedKeyBytes>INCREMENTAL_LIMITS.metadataBytes)throw new EvaluationError('LIMIT','key metadata budget exceeded');
        const old=previous.get(key);
        let entry:Entry,reason:TaskTrace['reason'];
        if(old&&old.local===local&&old.definition===def.key&&same(old.dependencies,dependencies)){
          entry=old;reason='unchanged';reused++;
        }else{
          reason=!old?'new-request':old.local!==local||old.definition!==def.key?'local-change':'dependency-change';
          const inputBytes=t.dependencies.reduce((sum,d)=>sum+ordered[d.sourceTask].bytes.byteLength,0);
          if(inputBytes>INCREMENTAL_LIMITS.inputBytes)throw new EvaluationError('LIMIT','input copy budget exceeded');
          const inputs=Object.freeze(t.dependencies.map(d=>Object.freeze({port:d.input,requested:d.requested,produced:plan.tasks[d.sourceTask].plan.request,bytes:ordered[d.sourceTask].bytes.slice()})));
          const result=this.#evaluate(Object.freeze({document:plan.document,domain,node:t.node,port:t.port,plan:t.plan,contract:def.contract,signature:def.signature,inputs,...(backend?{backend}: {})}));
          if(!(result instanceof Uint8Array))throw new EvaluationError('INVALID_RESULT','evaluator must return Uint8Array');
          if(result.byteLength>INCREMENTAL_LIMITS.resultBytes||retainedBytes+result.byteLength>this.#budget)throw new EvaluationError('LIMIT','artifact budget exceeded');
          // Uint8Array.from also detaches Node Buffer views from host memory.
          entry=Object.freeze({token:++token,local,definition:def.key,dependencies:Object.freeze(dependencies),bytes:Uint8Array.from(result),node:t.node,port:t.port,region:t.plan.request.region,time:t.plan.request.time,keyBytes});evaluated++;
        }
        retainedBytes+=entry.bytes.byteLength;
        if(retainedBytes>this.#budget)throw new EvaluationError('LIMIT','retained artifact budget exceeded');
        next.set(key,entry);ordered[t.id]=entry;
        trace.push(Object.freeze({task:t.id,node:t.node,port:t.port,status:reason==='unchanged'?'reused':'evaluated',reason,bytes:entry.bytes.byteLength,...(backend?{backend}: {})}));
      }
      // Current DAG must fit in full. Keep newest older requests only within remaining budgets.
      // Old entries with evicted dependencies cannot falsely hit: recomputed tokens never repeat.
      let evicted=0;
      if(this.#retention==='spatial'){
        const older=[...previous].filter(([key])=>!next.has(key));const kept:[string,Entry][]=[];
        for(let i=older.length-1;i>=0;i--){const [key,e]=older[i];if(next.size+kept.length>=MAX_ENTRIES||retainedBytes+e.bytes.byteLength>this.#budget||estimatedKeyBytes+e.keyBytes>INCREMENTAL_LIMITS.metadataBytes){evicted++;continue;}kept.push([key,e]);retainedBytes+=e.bytes.byteLength;estimatedKeyBytes+=e.keyBytes;}
        // Map order is oldest to newest; current tasks are the newest cohort.
        const current=[...next];next.clear();for(const [key,e] of kept.reverse())next.set(key,e);for(const [key,e] of current)next.set(key,e);
      }
      const root=ordered[plan.rootTask].bytes.slice(),generation=this.#generation+1;
      const result=Object.freeze({generation,root,produced:plan.tasks[plan.rootTask].plan.request,requested:plan.requested,trace:Object.freeze(trace),statistics:Object.freeze({evaluated,reused,retainedBytes,estimatedKeyBytes,...(this.#retention==='spatial'?{evicted}: {})})});
      this.#entries=next;this.#scope=scope;this.#document=plan.document;this.#token=token;this.#generation=generation;
      return result;
    }finally{this.#busy=false;}
  }
}
