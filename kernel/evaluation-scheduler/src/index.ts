/** B023: deterministic, sequential dispatch plan for trusted host backends.
 * Estimates are declarative, not reservations or measured process memory. */
import {planContext} from '@graphics/dependency-planner';
import type {DependencyPlan} from '@graphics/dependency-planner';
export type BackendKind='cpu'|'gpu';
export type BackendDescriptor=Readonly<{id:string;revision:string;kind:BackendKind;operators:readonly string[];modes:readonly ('tile'|'frame')[];maxTaskBytes:number}>;
export type BackendRoute=Readonly<{id:string;revision:string;kind:BackendKind}>;
export type ScheduleOptions=Readonly<{prefer?:BackendKind;maxDeclaredBytes?:number}>;
export type ScheduledTask=Readonly<{task:number;backend:BackendRoute;criticalDepth:number;reason:'preferred'|'fallback';declaredTaskBytes:string}>;
export type ExecutionSchedule=Readonly<{version:1;order:readonly ScheduledTask[];preferred:BackendKind;statistics:Readonly<{tasks:number;cpu:number;gpu:number;fallbacks:number;retainedOutputBytes:string;peakDeclaredBytes:string;budgetBytes:number}>;parallelism:1}>;
export const SCHEDULER_LIMITS=Object.freeze({backends:32,operatorsPerBackend:4096,defaultDeclaredBytes:128*1024*1024});
export class ScheduleError extends Error {
  readonly code:'INVALID_BACKEND'|'INVALID_OPTIONS'|'UNSUPPORTED'|'NO_BACKEND'|'BUDGET'|'INVALID_SCHEDULE';
  constructor(code:ScheduleError['code'],message:string){super(message);this.name='ScheduleError';this.code=code;}
}
const fail=(code:ScheduleError['code'],message:string):never=>{throw new ScheduleError(code,message);};
const name=(x:unknown):x is string=>typeof x==='string'&&x.length>0&&x.length<=128&&/^[A-Za-z0-9_.-]+(?![\s\S])/.test(x);
const positive=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;
const kind=(x:unknown):x is BackendKind=>x==='cpu'||x==='gpu';
const contexts=new WeakMap<ExecutionSchedule,DependencyPlan>();
export function assertSchedule(plan:DependencyPlan,schedule:ExecutionSchedule):void {
  if(contexts.get(schedule)!==plan)fail('INVALID_SCHEDULE','schedule must originate from this exact dependency plan');
}
/** Metadata comes from the trusted host, never from the graph document. No backend is installed by this class. */
export class BackendCatalog {
  readonly descriptors:readonly BackendDescriptor[];
  constructor(raw:readonly BackendDescriptor[]){
    if(!Array.isArray(raw)||raw.length<1||raw.length>SCHEDULER_LIMITS.backends)fail('INVALID_BACKEND','invalid backend count');
    const ids=new Set<string>();
    this.descriptors=Object.freeze(Array.from(raw,(b:BackendDescriptor)=>{
      if(!b||!name(b.id)||!name(b.revision)||!kind(b.kind)||!positive(b.maxTaskBytes)||ids.has(b.id))fail('INVALID_BACKEND','invalid or duplicate backend identity');
      if(!Array.isArray(b.operators)||!b.operators.length||b.operators.length>SCHEDULER_LIMITS.operatorsPerBackend||Array.from(b.operators).some(x=>typeof x!=='string'||x.length>160||!/^[-A-Za-z0-9_.]+@[1-9][0-9]*(?![\s\S])/.test(x))||new Set(b.operators).size!==b.operators.length)fail('INVALID_BACKEND','invalid operator support');
      if(!Array.isArray(b.modes)||!b.modes.length||b.modes.length>2||Array.from(b.modes).some(x=>x!=='tile'&&x!=='frame')||new Set(b.modes).size!==b.modes.length)fail('INVALID_BACKEND','invalid mode support');
      ids.add(b.id);
      return Object.freeze({id:b.id,revision:b.revision,kind:b.kind,operators:Object.freeze([...b.operators].sort()),modes:Object.freeze([...b.modes].sort()),maxTaskBytes:b.maxTaskBytes});
    }).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0));
    Object.freeze(this);
  }
}
/** Critical-depth priority among ready tasks, stable task-ID tie break. All tasks
 * are preflighted before execution; fallback is selection-time only. */
export function scheduleEvaluation(plan:DependencyPlan,catalog:BackendCatalog,options:ScheduleOptions={}):ExecutionSchedule {
  planContext(plan);
  if(!(catalog instanceof BackendCatalog))fail('INVALID_BACKEND','trusted backend catalog required');
  const preferred=options.prefer??'gpu',budget=options.maxDeclaredBytes??SCHEDULER_LIMITS.defaultDeclaredBytes;
  if(!kind(preferred)||!positive(budget))fail('INVALID_OPTIONS','invalid preference or budget');
  if(plan.tasks.some(t=>t.plan.determinism!=='pure'))fail('UNSUPPORTED','only pure tasks can be scheduled');
  const n=plan.tasks.length,depth=Array<number>(n).fill(1),remaining=Array<number>(n).fill(0),consumers=Array.from({length:n},()=>[] as number[]);
  const output=plan.tasks.map(t=>BigInt(t.plan.memory.outputBytes));
  const retained=output.reduce((a,b)=>a+b,0n);
  let peak=retained,cpu=0,gpu=0,fallbacks=0;
  const routes=plan.tasks.map(t=>{
    const inputs=t.dependencies.reduce((a,d)=>a+output[d.sourceTask],0n),scratch=BigInt(t.plan.memory.scratchBytes);
    const taskBytes=output[t.id]+inputs+scratch;
    // Retained artifacts plus one active task's returned buffer, input copies and scratch.
    const bound=retained+taskBytes;if(bound>peak)peak=bound;
    const op=`${t.plan.operator.id}@${t.plan.operator.version}`;
    const candidates=catalog.descriptors.filter(b=>t.plan.declaredBackends.includes(b.kind)&&b.operators.includes(op)&&b.modes.includes(t.plan.mode)&&BigInt(b.maxTaskBytes)>=taskBytes);
    const chosen=candidates.find(b=>b.kind===preferred)??candidates[0];
    if(!chosen)return fail('NO_BACKEND',`no eligible backend for task ${t.id} (${op})`);
    if(chosen.kind==='cpu')cpu++;else gpu++;
    const reason=chosen.kind===preferred?'preferred':'fallback';if(reason==='fallback')fallbacks++;
    for(const d of t.dependencies){remaining[t.id]++;consumers[d.sourceTask].push(t.id);}
    return {task:t.id,backend:Object.freeze({id:chosen.id,revision:chosen.revision,kind:chosen.kind}),reason,declaredTaskBytes:String(taskBytes)} as const;
  });
  if(peak>BigInt(budget))fail('BUDGET',`declared peak ${peak} exceeds budget ${budget}`);
  for(let i=n-1;i>=0;i--)for(const c of consumers[i])depth[i]=Math.max(depth[i],depth[c]+1);
  const ready=remaining.flatMap((v,i)=>v===0?[i]:[]),order:ScheduledTask[]=[];
  while(ready.length){
    // Bounded plan (4096 tasks); scan ready set rather than adding a heap dependency.
    let best=0;for(let i=1;i<ready.length;i++)if(depth[ready[i]]>depth[ready[best]]||(depth[ready[i]]===depth[ready[best]]&&ready[i]<ready[best]))best=i;
    const [id]=ready.splice(best,1);order.push(Object.freeze({...routes[id],criticalDepth:depth[id]}));
    for(const c of consumers[id])if(--remaining[c]===0)ready.push(c);
  }
  if(order.length!==n)fail('INVALID_SCHEDULE','incomplete task order');
  const schedule:ExecutionSchedule=Object.freeze({version:1,order:Object.freeze(order),preferred,statistics:Object.freeze({tasks:n,cpu,gpu,fallbacks,retainedOutputBytes:String(retained),peakDeclaredBytes:String(peak),budgetBytes:budget}),parallelism:1});
  contexts.set(schedule,plan);return schedule;
}
