/** Product-neutral, synchronous semantic history. Documents must be plain cloneable data;
 * registered transitions are trusted pure functions. No I/O, clocks or global counters. */
import type { ActionRegistry, Descriptor, Invocation, Payload, Result } from '@graphics/action-registry';

export interface Operation<D> {
  readonly sequence: number;
  readonly actionId: string;
  readonly actionVersion: number;
  readonly payload: Payload;
  readonly before: Readonly<D>;
  readonly after: Readonly<D>;
}
export interface OperationState<D> {
  doc: D;
  past: readonly Operation<D>[];
  future: readonly Operation<D>[];
  nextOperation: number;
}
function freezeTree<T>(value:T):T {
  if(value!==null && typeof value==='object' && !Object.isFrozen(value)) {
    for(const child of Object.values(value)) freezeTree(child);
    Object.freeze(value);
  }
  return value;
}
function snapshot<T>(value:T):T {return freezeTree(structuredClone(value));}
export function initialHistory<D>():Pick<OperationState<D>,'past'|'future'|'nextOperation'> {
  return {past:[],future:[],nextOperation:1};
}
export class OperationEngine<D,S extends OperationState<D>> {
  readonly limit:number;
  constructor(limit=80) {
    if(!Number.isSafeInteger(limit)||limit<1) throw new Error('Invalid history limit');
    this.limit=limit;
  }
  /** Called only after the registry has validated the invocation. */
  apply(state:S, descriptor:Descriptor, payload:Payload, transition:(s:S,p:Payload)=>S):S {
    const next=transition(state,payload);
    if(descriptor.scope==='history') return next; // undo/redo use methods below
    if(descriptor.scope!=='document') {
      if(next.doc!==state.doc) throw new Error('Workspace action changed document');
      return next;
    }
    if(!descriptor.undoable) throw new Error('Non-reversible document action is not supported in B005');
    if(next.doc===state.doc) return next;
    if(!Number.isSafeInteger(state.nextOperation)||state.nextOperation<1||state.nextOperation>=Number.MAX_SAFE_INTEGER) throw new Error('Operation sequence exhausted');
    const operation:Operation<D>=Object.freeze({sequence:state.nextOperation,actionId:descriptor.id,actionVersion:descriptor.version,payload:snapshot(payload),before:snapshot(state.doc),after:snapshot(next.doc)});
    return {...next,past:Object.freeze([...state.past,operation].slice(-this.limit)),future:[],nextOperation:state.nextOperation+1};
  }
  undo(state:S):S {
    const op=state.past.at(-1);
    if(!op) return state;
    return {...state,doc:structuredClone(op.before) as D,past:Object.freeze(state.past.slice(0,-1)),future:Object.freeze([op,...state.future])};
  }
  redo(state:S):S {
    const op=state.future[0];
    if(!op) return state;
    return {...state,doc:structuredClone(op.after) as D,past:Object.freeze([...state.past,op].slice(-this.limit)),future:Object.freeze(state.future.slice(1))};
  }
}
export type ReplayResult<S> = {ok:true;value:S;applied:number} | {ok:false;value:S;index:number;code:Extract<Result<S>,{ok:false}>['code']};
/** Re-execute a complete ordered invocation sequence against an explicit starting state.
 * Include undo/redo and workspace actions when relevant. A bounded history is not a replay log.
 * On validation failure, return the original state, not a partially applied result. */
export function replayInvocations<S>(registry:ActionRegistry<S>,initial:S,invocations:readonly Invocation[]):ReplayResult<S> {
  let state=initial;
  for(let i=0;i<invocations.length;i++) {
    const result=registry.execute(state,invocations[i]);
    if(!result.ok) return {ok:false,value:initial,index:i,code:result.code};
    state=result.value;
  }
  return {ok:true,value:state,applied:invocations.length};
}
