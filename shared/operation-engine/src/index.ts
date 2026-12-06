/** Product-neutral synchronous history. Plain cloneable data and trusted pure handlers only. */
import { LOCAL_ACTOR, validActor } from '@graphics/action-registry';
import type { ActionRegistry, Descriptor, ExecutionContext, Invocation, Payload, Provenance, Result, Source } from '@graphics/action-registry';

export interface ActionStep {
  readonly actionId:string;
  readonly actionVersion:number;
  readonly payload:Payload;
  readonly source:Source;
}
interface Commit<D> {
  readonly sequence:number;
  readonly parentSequence:number|null;
  readonly actorId:string;
  readonly before:Readonly<D>;
  readonly after:Readonly<D>;
}
export type Operation<D> = (Commit<D>&ActionStep&{readonly kind:'action'}) |
  (Commit<D>&{readonly kind:'transaction';readonly steps:readonly ActionStep[]});
export interface OperationState<D> {
  doc:D;
  past:readonly Operation<D>[];
  future:readonly Operation<D>[];
  nextOperation:number;
  /** Active document head, including an evicted history baseline. */
  headOperation:number|null;
  /** Monotonic local document revision, including undo/redo. Not a distributed clock. */
  revision:number;
}
function freezeTree<T>(value:T):T {
  if(value!==null && typeof value==='object' && !Object.isFrozen(value)) {
    for(const child of Object.values(value)) freezeTree(child);
    Object.freeze(value);
  }
  return value;
}
function snapshot<T>(value:T):T {return freezeTree(structuredClone(value));}
export function initialHistory<D>():Omit<OperationState<D>,'doc'> {
  return {past:[],future:[],nextOperation:1,headOperation:null,revision:0};
}
function advance(value:number):number {
  if(!Number.isSafeInteger(value)||value<0||value>=Number.MAX_SAFE_INTEGER) throw new Error('Revision exhausted');
  return value+1;
}
export const MAX_TRANSACTION_STEPS=256;
type RegistryError=Extract<Result<unknown>,{ok:false}>['code'];
export type TransactionResult<S> = {ok:true;value:S;changed:boolean} |
  {ok:false;value:S;code:RegistryError|'conflict'|'invalid-transaction'|'invalid-actor'|'unsupported-scope'|'internal-error';index?:number};
export class OperationEngine<D,S extends OperationState<D>> {
  readonly limit:number;
  constructor(limit=80) {
    if(!Number.isSafeInteger(limit)||limit<1) throw new Error('Invalid history limit');
    this.limit=limit;
  }
  private commit(state:S,next:S,record:Operation<D>):S {
    if(state.nextOperation<1) throw new Error('Invalid operation sequence');
    return {...next,past:Object.freeze([...state.past,record].slice(-this.limit)),future:[],nextOperation:advance(state.nextOperation),headOperation:record.sequence,revision:advance(state.revision)};
  }
  /** Called only after registry validation. */
  apply(state:S,descriptor:Descriptor,payload:Payload,transition:(s:S,p:Payload)=>S,provenance:Provenance={...LOCAL_ACTOR,source:'ui'}):S {
    if(!validActor(provenance.actorId)) throw new Error('Invalid host actor ID');
    const next=transition(state,payload);
    if(descriptor.scope==='history') return next;
    if(descriptor.scope!=='document') {
      if(next.doc!==state.doc) throw new Error('Workspace action changed document');
      return next;
    }
    if(!descriptor.undoable) throw new Error('Non-reversible document action is not supported');
    if(next.doc===state.doc) return next;
    const operation:Operation<D>=Object.freeze({kind:'action',sequence:state.nextOperation,parentSequence:state.headOperation,actorId:provenance.actorId,source:provenance.source,actionId:descriptor.id,actionVersion:descriptor.version,payload:snapshot(payload),before:snapshot(state.doc),after:snapshot(next.doc)});
    return this.commit(state,next,operation);
  }
  /** One actor, one atomic commit, ordered document actions. No external side effects.
   * Stage on a detached state; publish only after all steps succeed. */
  transact(registry:ActionRegistry<S>,state:S,invocations:readonly Invocation[],expectedRevision:number,host:ExecutionContext=LOCAL_ACTOR):TransactionResult<S> {
    if(expectedRevision!==state.revision) return {ok:false,value:state,code:'conflict'};
    if(!validActor(host.actorId)) return {ok:false,value:state,code:'invalid-actor'};
    if(!Array.isArray(invocations)||invocations.length<1||invocations.length>MAX_TRANSACTION_STEPS) return {ok:false,value:state,code:'invalid-transaction'};
    const descriptors=new Map(registry.list().map(d=>[d.id,d]));
    let index=0;
    try {
      let staged=structuredClone(state);
      const stagedPast=staged.past, stagedFuture=staged.future;
      const steps:ActionStep[]=[];
      for(;index<invocations.length;index++) {
        const invocation=invocations[index];
        const descriptor=descriptors.get(invocation.id);
        if(!descriptor) return {ok:false,value:state,code:'unknown-action',index};
        if(descriptor.scope!=='document'||!descriptor.undoable) return {ok:false,value:state,code:'unsupported-scope',index};
        const result=registry.execute(staged,invocation,host);
        if(!result.ok) return {ok:false,value:state,code:result.code,index};
        if(result.value===staged) continue;
        const op=result.value.past.at(-1);
        if(!op||op.kind!=='action'||op.sequence!==state.nextOperation||op.actionId!==descriptor.id||result.value.revision!==state.revision+1) throw new Error('Handler bypassed operation engine');
        steps.push({actionId:op.actionId,actionVersion:op.actionVersion,payload:op.payload,source:op.source});
        // Keep staged document and allocation counters, but reserve one history ID for the group.
        staged={...result.value,past:stagedPast,future:stagedFuture,nextOperation:state.nextOperation,headOperation:state.headOperation,revision:state.revision};
      }
      if(!steps.length) return {ok:true,value:state,changed:false};
      const record:Operation<D>=Object.freeze({kind:'transaction',sequence:state.nextOperation,parentSequence:state.headOperation,actorId:host.actorId,steps:snapshot(steps),before:snapshot(state.doc),after:snapshot(staged.doc)});
      return {ok:true,value:this.commit(state,staged,record),changed:true};
    } catch {return {ok:false,value:state,code:'internal-error',index:Math.min(index,invocations.length-1)};}
  }
  undo(state:S):S {
    const op=state.past.at(-1);
    if(!op) return state;
    return {...state,doc:structuredClone(op.before) as D,past:Object.freeze(state.past.slice(0,-1)),future:Object.freeze([op,...state.future]),headOperation:op.parentSequence,revision:advance(state.revision)};
  }
  redo(state:S):S {
    const op=state.future[0];
    if(!op) return state;
    return {...state,doc:structuredClone(op.after) as D,past:Object.freeze([...state.past,op].slice(-this.limit)),future:Object.freeze(state.future.slice(1)),headOperation:op.sequence,revision:advance(state.revision)};
  }
}
export type ReplayResult<S> = {ok:true;value:S;applied:number} | {ok:false;value:S;index:number;code:RegistryError};
/** Replay a complete ordered sequence of single invocations with a host-supplied actor.
 * A bounded history is not a durable replay log; grouped transactions use transact(). */
export function replayInvocations<S>(registry:ActionRegistry<S>,initial:S,invocations:readonly Invocation[],host:ExecutionContext=LOCAL_ACTOR):ReplayResult<S> {
  let state=initial;
  for(let i=0;i<invocations.length;i++) {
    const result=registry.execute(state,invocations[i],host);
    if(!result.ok) return {ok:false,value:initial,index:i,code:result.code};
    state=result.value;
  }
  return {ok:true,value:state,applied:invocations.length};
}
