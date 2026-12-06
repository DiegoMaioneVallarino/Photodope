import { validateDocument, snapshotJson, LIMITS as GRAPH_LIMITS } from '@graphics/graph-document';
import type { GraphDocument, Resource, PortRef } from '@graphics/graph-document';

export const COMPONENT_FORMAT='graphics.component';
export const INSTANCE_FORMAT='graphics.component-instance';
export const CONTRACT_VERSION=1;
export const COMPONENT_LIMITS=Object.freeze({slots:256,text:65536,bytes:GRAPH_LIMITS.bytes});
export type SlotKind='image'|'clip'|'text'|'number'|'color';
export type MediaLayout=Readonly<{fit:'fit'|'fill'|'crop';anchor:readonly [number,number];focal:readonly [number,number]}>;
export type SlotSpec=Readonly<{kind:'image'|'clip';layout:MediaLayout}>|Readonly<{kind:'text';maxLength:number}>|Readonly<{kind:'number';min:number;max:number}>|Readonly<{kind:'color';space:'linear-srgb'}>;
export type SlotTarget=Readonly<{kind:'resource';node:string;key:string}>|Readonly<{kind:'input';port:PortRef}>|Readonly<{kind:'parameter';id:string}>;
export type SlotValue=Resource|string|number|readonly [number,number,number,number];
export type Slot=Readonly<{id:string;label:string;spec:SlotSpec;target:SlotTarget;required:boolean;defaultValue:SlotValue|null}>;
export type ComponentDefinition=Readonly<{format:typeof COMPONENT_FORMAT;version:1;id:string;revision:number;graph:GraphDocument;slots:readonly Slot[]}>;
export type ComponentInstance=Readonly<{format:typeof INSTANCE_FORMAT;version:1;id:string;component:Readonly<{id:string;revision:number;policy:'pinned'|'follow'}>;overrides:Readonly<Record<string,SlotValue>>}>;
export type ResolvedSlot=Readonly<{slot:string;target:SlotTarget;value:SlotValue;source:'override'|'default'}>;
export type ErrorCode='INVALID'|'VERSION'|'LIMIT'|'REFERENCE'|'TYPE'|'CONFLICT'|'REQUIRED';
export class ComponentError extends Error {readonly code:ErrorCode;constructor(code:ErrorCode,message:string){super(message);this.name='ComponentError';this.code=code;}}
function fail(code:ErrorCode,message:string):never{throw new ComponentError(code,message);}
function object(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))return fail('INVALID','expected object');return v as Record<string,unknown>;}
function fields(r:Record<string,unknown>,...keys:string[]):void{if(Object.keys(r).length!==keys.length||keys.some(k=>!Object.hasOwn(r,k)))fail('INVALID',`expected ${keys.join(', ')}`);}
function identifier(v:unknown):string{if(typeof v!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$(?![\s\S])/.test(v))return fail('INVALID','invalid identifier');return v;}
function integer(v:unknown,min:number,max=Number.MAX_SAFE_INTEGER):number{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)return fail('INVALID','integer out of range');return v;}
function finite(v:unknown):number{if(typeof v!=='number'||!Number.isFinite(v))return fail('TYPE','expected finite number');return v;}
function unit(v:unknown):number{const n=finite(v);if(n<0||n>1)fail('TYPE','expected normalized value');return n;}
function pair(v:unknown):readonly [number,number]{if(!Array.isArray(v)||v.length!==2)return fail('TYPE','expected coordinate pair');return Object.freeze([unit(v[0]),unit(v[1])]);}
function text(v:unknown,max:number):string{if(typeof v!=='string'||[...v].length>max)return fail('TYPE','text length or type invalid');return v;}
function snapshot(v:unknown):unknown{try{const s=snapshotJson(v);bounded(JSON.stringify(s));return s;}catch(e){if(e instanceof ComponentError)throw e;const code=(e as {code?:string})?.code;return fail(code==='LIMIT'?'LIMIT':'INVALID',e instanceof Error?e.message:'invalid JSON');}}
function bounded(s:string):void{if(s.length>COMPONENT_LIMITS.bytes||new TextEncoder().encode(s).length>COMPONENT_LIMITS.bytes)fail('LIMIT','component byte budget exceeded');}
function parseSpec(v:unknown):SlotSpec{const r=object(v);switch(r.kind){
  case 'image':case 'clip':{fields(r,'kind','layout');const l=object(r.layout);fields(l,'fit','anchor','focal');if(l.fit!=='fit'&&l.fit!=='fill'&&l.fit!=='crop')return fail('INVALID','unknown fit policy');return Object.freeze({kind:r.kind,layout:Object.freeze({fit:l.fit,anchor:pair(l.anchor),focal:pair(l.focal)})});}
  case 'text':fields(r,'kind','maxLength');return Object.freeze({kind:r.kind,maxLength:integer(r.maxLength,1,COMPONENT_LIMITS.text)});
  case 'number':{fields(r,'kind','min','max');const min=finite(r.min),max=finite(r.max);if(min>max)fail('INVALID','reversed numeric bounds');return Object.freeze({kind:r.kind,min,max});}
  case 'color':fields(r,'kind','space');if(r.space!=='linear-srgb')return fail('TYPE','unsupported color space');return Object.freeze({kind:r.kind,space:r.space});
  default:return fail('TYPE','unknown slot kind');
}}
function media(v:unknown,kind:'image'|'clip'):Resource{const r=object(v);fields(r,'hash','mediaType','bytes');if(typeof r.hash!=='string'||!/^sha256:[0-9a-f]{64}$(?![\s\S])/.test(r.hash))return fail('TYPE','invalid resource hash');const prefix=kind==='image'?'image/':'video/';if(typeof r.mediaType!=='string'||!r.mediaType.startsWith(prefix)||r.mediaType.length>127||!/^[-+.a-z0-9]+\/[-+.a-z0-9]+$(?![\s\S])/.test(r.mediaType))return fail('TYPE','resource media type incompatible');return Object.freeze({hash:r.hash,mediaType:r.mediaType,bytes:integer(r.bytes,0)});}
function value(spec:SlotSpec,v:unknown):SlotValue{switch(spec.kind){
  case 'image':case 'clip':return media(v,spec.kind);
  case 'text':return text(v,spec.maxLength);
  case 'number':{const n=finite(v);if(n<spec.min||n>spec.max)fail('TYPE','number outside slot bounds');return n;}
  case 'color':if(!Array.isArray(v)||v.length!==4)return fail('TYPE','expected RGBA vector');return Object.freeze([unit(v[0]),unit(v[1]),unit(v[2]),unit(v[3])] as const);
}}
function parseTarget(v:unknown,spec:SlotSpec,graph:GraphDocument):SlotTarget{const r=object(v);
  if(spec.kind==='image'||spec.kind==='clip'){
    fields(r,'kind','node','key');if(r.kind!=='resource')return fail('TYPE','media slot requires resource target');const node=identifier(r.node),key=identifier(r.key),n=graph.nodes.find(n=>n.id===node);if(!n||!Object.hasOwn(n.resources,key))return fail('REFERENCE','missing node resource binding');const base=graph.resources.find(x=>x.hash===n.resources[key])!;media(base,spec.kind);return Object.freeze({kind:'resource',node,key});
  }
  if(spec.kind==='text'){
    fields(r,'kind','port');if(r.kind!=='input')return fail('TYPE','text slot requires input port');const p=object(r.port);fields(p,'node','port');const port=Object.freeze({node:identifier(p.node),port:identifier(p.port)});if(!graph.nodes.some(n=>n.id===port.node))return fail('REFERENCE','missing input node');if(graph.edges.some(e=>e.to.node===port.node&&e.to.port===port.port))return fail('CONFLICT','slot input already connected');return Object.freeze({kind:'input',port});
  }
  fields(r,'kind','id');if(r.kind!=='parameter')return fail('TYPE','numeric/color slot requires parameter target');const id=identifier(r.id),p=graph.parameters.find(p=>p.id===id);if(!p)return fail('REFERENCE','missing target parameter');if(spec.kind==='number'?p.type.kind!=='number':p.type.kind!=='vector'||p.type.size!==4)return fail('TYPE','incompatible parameter type');return Object.freeze({kind:'parameter',id});
}
function targetKey(t:SlotTarget):string{switch(t.kind){case 'resource':return JSON.stringify([t.kind,t.node,t.key]);case 'input':return JSON.stringify([t.kind,t.port.node,t.port.port]);case 'parameter':return JSON.stringify([t.kind,t.id]);}}
export function validateComponent(raw:unknown):ComponentDefinition{const r=object(snapshot(raw));if(r.format!==COMPONENT_FORMAT||r.version!==CONTRACT_VERSION)fail('VERSION','unsupported component format/version');fields(r,'format','version','id','revision','graph','slots');const id=identifier(r.id),revision=integer(r.revision,1,2147483647);let graph:GraphDocument;try{graph=validateDocument(r.graph);}catch(e){return fail('INVALID',`invalid component graph: ${e instanceof Error?e.message:'unknown error'}`);}
  if(!Array.isArray(r.slots))return fail('INVALID','expected slot array');if(r.slots.length>COMPONENT_LIMITS.slots)fail('LIMIT','slot limit exceeded');const ids=new Set<string>(),targets=new Set<string>();const slots=Object.freeze(r.slots.map(rawSlot=>{const s=object(rawSlot);fields(s,'id','label','spec','target','required','defaultValue');const id=identifier(s.id),label=text(s.label,128),spec=parseSpec(s.spec),target=parseTarget(s.target,spec,graph);if(!label.trim()||typeof s.required!=='boolean')return fail('INVALID','invalid label or required flag');const key=targetKey(target);if(ids.has(id)||targets.has(key))return fail('CONFLICT','duplicate slot id or target');ids.add(id);targets.add(key);return Object.freeze({id,label,spec,target,required:s.required,defaultValue:s.defaultValue===null?null:value(spec,s.defaultValue)});}));return Object.freeze({format:COMPONENT_FORMAT,version:CONTRACT_VERSION,id,revision,graph,slots});}
function instanceFor(raw:unknown,definition:ComponentDefinition):ComponentInstance{const r=object(snapshot(raw));if(r.format!==INSTANCE_FORMAT||r.version!==CONTRACT_VERSION)fail('VERSION','unsupported instance format/version');fields(r,'format','version','id','component','overrides');const c=object(r.component);fields(c,'id','revision','policy');const id=identifier(c.id),revision=integer(c.revision,1,2147483647);if(id!==definition.id||revision!==definition.revision)fail('VERSION','instance requires exact resolved component revision');if(c.policy!=='pinned'&&c.policy!=='follow')return fail('INVALID','unknown version policy');const o=object(r.overrides),keys=Object.keys(o);if(keys.length>COMPONENT_LIMITS.slots)fail('LIMIT','override limit exceeded');const byId=new Map(definition.slots.map(s=>[s.id,s]));const overrides:Record<string,SlotValue>=Object.create(null);for(const k of keys.sort()){const s=byId.get(k);if(!s)return fail('REFERENCE',`unknown slot ${k}`);overrides[k]=value(s.spec,o[k]);}for(const s of definition.slots)if(s.required&&!Object.hasOwn(overrides,s.id)&&s.defaultValue===null)fail('REQUIRED',`missing required slot ${s.id}`);return Object.freeze({format:INSTANCE_FORMAT,version:CONTRACT_VERSION,id:identifier(r.id),component:Object.freeze({id,revision,policy:c.policy}),overrides:Object.freeze(overrides)});}
export function validateInstance(raw:unknown,definition:unknown):ComponentInstance{return instanceFor(raw,validateComponent(definition));}
/** Resolve values only. No graph rewrite, media loading, or operator execution. */
export function resolveSlots(raw:unknown,definition:unknown):readonly ResolvedSlot[]{const d=validateComponent(definition),i=instanceFor(raw,d);const result:ResolvedSlot[]=[];for(const s of d.slots){if(Object.hasOwn(i.overrides,s.id))result.push(Object.freeze({slot:s.id,target:s.target,value:i.overrides[s.id],source:'override'}));else if(s.defaultValue!==null)result.push(Object.freeze({slot:s.id,target:s.target,value:s.defaultValue,source:'default'}));}return Object.freeze(result);}
function parse(s:string):unknown{if(typeof s!=='string')return fail('INVALID','expected JSON text');bounded(s);try{return JSON.parse(s);}catch{return fail('INVALID','malformed JSON');}}
function encode(v:unknown):string{const s=JSON.stringify(snapshot(v));bounded(s);return s;}
export function encodeComponent(v:unknown):string{return encode(validateComponent(v));}
export function decodeComponent(s:string):ComponentDefinition{return validateComponent(parse(s));}
export function encodeInstance(v:unknown,definition:unknown):string{return encode(validateInstance(v,definition));}
export function decodeInstance(s:string,definition:unknown):ComponentInstance{return validateInstance(parse(s),definition);}
