/** Preview host adapter. UI session actions deliberately do not enter the document journal. */
import type { Invocation, Source } from '@graphics/action-registry';
import { validActor } from '@graphics/action-registry';
import type { JournalAdapter } from '@graphics/recovery';
import { registry } from './actions.ts';
import { initialState, operationEngine } from './preview-state.ts';
import type { State } from './preview-state.ts';
export type JournalStep={actionId:string;actionVersion:number;payload:unknown;source:Source};
export type PreviewEvent={kind:'action'|'transaction';actorId:string;expectedRevision:number;steps:readonly JournalStep[]};
const descriptors=new Map(registry.list().map(d=>[d.id,d]));
const sources=new Set(['ui','keyboard','palette','gesture','macro','api']);
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export const previewJournalAdapter:JournalAdapter<State>={
  initial:()=>structuredClone(initialState),
  apply(state,event){
    if(!exact(event,['kind','actorId','expectedRevision','steps'])||!validActor(event.actorId)||event.expectedRevision!==state.revision||!Array.isArray(event.steps)||event.steps.length<1||event.steps.length>256||(event.kind!=='action'&&event.kind!=='transaction')||(event.kind==='action'&&event.steps.length!==1))throw new Error('invalid preview event or revision conflict');
    const invocations:Invocation[]=event.steps.map(step=>{
      if(!exact(step,['actionId','actionVersion','payload','source'])||typeof step.actionId!=='string'||typeof step.source!=='string'||!sources.has(step.source))throw new Error('invalid journal step');
      const d=descriptors.get(step.actionId);
      if(!d||d.version!==step.actionVersion||d.scope==='workspace'||(event.kind==='transaction'&&d.scope!=='document'))throw new Error('unsupported journal action/version/scope');
      return {id:step.actionId,payload:step.payload,source:step.source as Source};
    });
    const actor={actorId:event.actorId};
    const result=event.kind==='transaction'?operationEngine.transact(registry,state,invocations,state.revision,actor):registry.execute(state,invocations[0],actor);
    if(!result.ok||result.value.revision!==state.revision+1)throw new Error('journal event rejected or no-op');
    return result.value;
  }
};
