/** B017: sequential incremental evaluation of opaque byte artifacts.
 * The trusted host owns the evaluator and guarantees pure, deterministic semantics.
 * No executable code is loaded from a document or a serialized plan. */
import {planContext} from '@graphics/dependency-planner';
import type {DependencyPlan,PlanTask} from '@graphics/dependency-planner';
import type {Domain,Request,OperatorContract} from '@graphics/operator-contracts';
import type {OperatorSignature} from '@graphics/graph-ir';
export const INCREMENTAL_LIMITS=Object.freeze({resultBytes:8*1024*1024,cacheBytes:64*1024*1024,metadataBytes:16*1024*1024,inputBytes:64*1024*1024});
export type EvaluationInput=Readonly<{port:string;requested:Request;produced:Request;bytes:Uint8Array}>;
export type EvaluationTask=Readonly<{document:string;domain:Domain;node:string;port:string;plan:PlanTask['plan'];contract:OperatorContract;signature:OperatorSignature;inputs:readonly EvaluationInput[]}>;
export type ArtifactEvaluator=(task:EvaluationTask)=>Uint8Array;
export type TaskTrace=Readonly<{task:number;node:string;port:string;status:'evaluated'|'reused';reason:'new-request'|'local-change'|'dependency-change'|'unchanged';bytes:number}>;
export type EvaluationResult=Readonly<{generation:number;root:Uint8Array;produced:Request;requested:Request;trace:readonly TaskTrace[];statistics:Readonly<{evaluated:number;reused:number;retainedBytes:number;estimatedKeyBytes:number}>}>;
export class EvaluationError extends Error {
  readonly code:'UNSUPPORTED'|'LIMIT'|'INVALID_RESULT'|'BUSY';
  constructor(code:EvaluationError['code'],message:string){super(message);this.name='EvaluationError';this.code=code;}
}
type Entry=Readonly<{token:bigint;local:string;definition:string;dependencies:readonly bigint[];bytes:Uint8Array}>;
const identity=(t:PlanTask)=>JSON.stringify([t.node,t.port,t.plan.request]);
const same=(a:readonly bigint[],b:readonly bigint[])=>a.length===b.length&&a.every((v,i)=>v===b[i]);
/** Retains only the most recent successful request DAG. A failed run leaves that
 * generation intact. Buffers are copied at the host boundary, not shared mutably.
 * Limits cover retained artifacts, input copies and estimated key text separately,
 * not total process memory or allocations inside trusted evaluators. */
export class IncrementalEngine {
  readonly #evaluate:ArtifactEvaluator;
  #entries=new Map<string,Entry>();
  #scope='';#token=0n;#generation=0;#busy=false;
  constructor(evaluate:ArtifactEvaluator){if(typeof evaluate!=='function')throw new TypeError('trusted evaluator required');this.#evaluate=evaluate;}
  get generation(){return this.#generation;}
  reset(){if(this.#busy)throw new EvaluationError('BUSY','evaluation in progress');this.#entries.clear();this.#scope='';}
  run(plan:DependencyPlan):EvaluationResult {
    if(this.#busy)throw new EvaluationError('BUSY','evaluation in progress');
    const {domain,catalog}=planContext(plan);
    // Do not execute any task when the plan contains effects or stateful operators.
    if(plan.tasks.some(t=>t.plan.determinism!=='pure'))throw new EvaluationError('UNSUPPORTED','only pure operators are supported');
    if(this.#generation>=Number.MAX_SAFE_INTEGER)throw new EvaluationError('LIMIT','generation limit');
    this.#busy=true;
    try {
      const scope=JSON.stringify([plan.document,domain]),previous=scope===this.#scope?this.#entries:new Map<string,Entry>();
      const next=new Map<string,Entry>(),ordered:Entry[]=[],trace:TaskTrace[]=[];
      const definitions=new Map<string,{key:string;contract:OperatorContract;signature:OperatorSignature}>();
      let token=this.#token,retainedBytes=0,estimatedKeyBytes=scope.length*2,evaluated=0,reused=0;
      for(const t of plan.tasks){
        const key=identity(t),local=JSON.stringify(t.plan),opKey=JSON.stringify(t.plan.operator);
        let def=definitions.get(opKey);
        if(!def){const {id,version}=t.plan.operator,contract=catalog.get(id,version),signature=catalog.signature(id,version);def={key:JSON.stringify([contract,signature]),contract,signature};definitions.set(opKey,def);}
        const dependencies=t.dependencies.map(d=>ordered[d.sourceTask].token);
        // Conservative accounting: repeated definition strings are charged per task.
        estimatedKeyBytes+=2*(key.length+local.length+def.key.length)+32*dependencies.length;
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
          const result=this.#evaluate(Object.freeze({document:plan.document,domain,node:t.node,port:t.port,plan:t.plan,contract:def.contract,signature:def.signature,inputs}));
          if(!(result instanceof Uint8Array))throw new EvaluationError('INVALID_RESULT','evaluator must return Uint8Array');
          if(result.byteLength>INCREMENTAL_LIMITS.resultBytes||retainedBytes+result.byteLength>INCREMENTAL_LIMITS.cacheBytes)throw new EvaluationError('LIMIT','artifact budget exceeded');
          // Uint8Array.from also detaches Node Buffer views from host memory.
          entry=Object.freeze({token:++token,local,definition:def.key,dependencies:Object.freeze(dependencies),bytes:Uint8Array.from(result)});evaluated++;
        }
        retainedBytes+=entry.bytes.byteLength;
        if(retainedBytes>INCREMENTAL_LIMITS.cacheBytes)throw new EvaluationError('LIMIT','retained artifact budget exceeded');
        next.set(key,entry);ordered.push(entry);
        trace.push(Object.freeze({task:t.id,node:t.node,port:t.port,status:reason==='unchanged'?'reused':'evaluated',reason,bytes:entry.bytes.byteLength}));
      }
      const root=ordered[plan.rootTask].bytes.slice(),generation=this.#generation+1;
      const result=Object.freeze({generation,root,produced:plan.tasks[plan.rootTask].plan.request,requested:plan.requested,trace:Object.freeze(trace),statistics:Object.freeze({evaluated,reused,retainedBytes,estimatedKeyBytes})});
      this.#entries=next;this.#scope=scope;this.#token=token;this.#generation=generation;
      return result;
    }finally{this.#busy=false;}
  }
}
