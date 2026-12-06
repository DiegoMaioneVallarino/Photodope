/** B032: isolated, deterministic graph specialization. No media loading or text rendering. */
import {validateComponent,validateInstance,resolveSlots,ComponentError} from '@graphics/component-contracts';
import type {ResolvedSlot,MediaLayout,SlotValue} from '@graphics/component-contracts';
import {validateDocument,encodeDocument} from '@graphics/graph-document';
import type {GraphDocument,Resource,PortRef} from '@graphics/graph-document';
import type {OperatorCatalog} from '@graphics/graph-ir';
export type TextBinding=Readonly<{slot:string;port:PortRef;value:string;source:ResolvedSlot['source'];portValidation:'checked'|'unverified'}>;
export type MediaBinding=Readonly<{slot:string;node:string;key:string;resource:Resource;layout:MediaLayout;source:ResolvedSlot['source']}>;
export type MaterializedComponent=Readonly<{
  version:1;component:string;revision:number;instance:string;policy:'pinned'|'follow';graph:GraphDocument;
  slots:readonly ResolvedSlot[];unsetSlots:readonly string[];textBindings:readonly TextBinding[];mediaBindings:readonly MediaBinding[];
  requiresExternalInputs:boolean;materialized:true;rendering:false;
}>;
function fail(code:'TYPE'|'CONFLICT'|'REFERENCE',message:string):never{throw new ComponentError(code,message);}
/** Preserve template graph/clock identity so the same session can reuse unaffected tasks.
 * This is not a merge into a parent graph; each returned graph is a standalone specialization. */
export function materializeComponent(rawDefinition:unknown,rawInstance:unknown,catalog?:OperatorCatalog):MaterializedComponent{
  const d=validateComponent(rawDefinition),i=validateInstance(rawInstance,d),slots=resolveSlots(i,d);
  const bySlot=new Map(d.slots.map(s=>[s.id,s])),resolved=new Set(slots.map(s=>s.slot));
  const parameterValues=new Map<string,number|readonly number[]>(),resources=new Map(d.graph.resources.map(r=>[r.hash,r]));
  const resourceUpdates=new Map<string,Map<string,string>>(),textBindings:TextBinding[]=[],mediaBindings:MediaBinding[]=[];
  // Check even optional, unset text slots when the host provides its catalog.
  if(catalog)for(const s of d.slots){if(s.target.kind!=='input')continue;
    const target=s.target.port,n=d.graph.nodes.find(n=>n.id===target.node)!;
    const signature=catalog.get(n.operator,n.version),port=signature?.inputs.find(p=>p.id===target.port);
    if(!port)fail('REFERENCE',`slot ${s.id}: missing declared input port`);
    if(port.type.kind!=='text')fail('TYPE',`slot ${s.id}: input must be text`);
  }
  for(const s of slots){const target=s.target,spec=bySlot.get(s.slot)!.spec;
    switch(target.kind){
      case 'parameter': {
        // The validated slot contract guarantees a number or RGBA vector.
        const v:SlotValue=s.value;if(typeof v!=='number'&&!Array.isArray(v))fail('TYPE','invalid parameter slot value');
        parameterValues.set(target.id,v as number|readonly number[]);break;
      }
      case 'resource': {
        if(spec.kind!=='image'&&spec.kind!=='clip')fail('TYPE','invalid media slot');
        const r=s.value as Resource,existing=resources.get(r.hash);
        if(existing&&(existing.bytes!==r.bytes||existing.mediaType!==r.mediaType))fail('CONFLICT',`conflicting metadata for ${r.hash}`);
        resources.set(r.hash,r);let updates=resourceUpdates.get(target.node);if(!updates){updates=new Map();resourceUpdates.set(target.node,updates);}updates.set(target.key,r.hash);
        mediaBindings.push(Object.freeze({slot:s.slot,node:target.node,key:target.key,resource:r,layout:spec.layout,source:s.source}));break;
      }
      case 'input': {
        if(typeof s.value!=='string')fail('TYPE','invalid text slot');
        textBindings.push(Object.freeze({slot:s.slot,port:target.port,value:s.value,source:s.source,portValidation:catalog?'checked':'unverified'}));break;
      }
    }
  }
  const graph=validateDocument({...d.graph,
    parameters:d.graph.parameters.map(p=>parameterValues.has(p.id)?{...p,source:{kind:'constant',value:parameterValues.get(p.id)}}:p),
    nodes:d.graph.nodes.map(n=>resourceUpdates.has(n.id)?{...n,resources:{...n.resources,...Object.fromEntries(resourceUpdates.get(n.id)!)}}:n),
    resources:[...resources.values()].sort((a,b)=>a.hash<b.hash?-1:a.hash>b.hash?1:0),
  });
  // Enforce the canonical serialized graph budget, not just the structural budget.
  encodeDocument(graph);
  return Object.freeze({version:1,component:d.id,revision:d.revision,instance:i.id,policy:i.component.policy,graph,slots,
    unsetSlots:Object.freeze(d.slots.filter(s=>!resolved.has(s.id)).map(s=>s.id)),textBindings:Object.freeze(textBindings),mediaBindings:Object.freeze(mediaBindings),
    requiresExternalInputs:textBindings.length>0||graph.resources.length>0,materialized:true,rendering:false});
}
export {ComponentLibrary,solvePlacement,frameRect,instanceLayout,INSTANCE_LIMITS} from './instances.ts';
export type {FrameRect,Placement} from './instances.ts';
