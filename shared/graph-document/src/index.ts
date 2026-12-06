import { Rational, domain } from '@graphics/temporal';
import type { RationalWire, TimeDomain, DomainKind } from '@graphics/temporal';
import { ParameterGraph } from '@graphics/parameters';
import type { ParameterDefinition } from '@graphics/parameters';

export const FORMAT = 'graphics.graph';
export const FORMAT_VERSION = 1;
export const LIMITS = Object.freeze({bytes:8*1024*1024,depth:64,values:250000,nodes:4096,edges:16384,resources:4096,outputs:256});
export type Json = null | boolean | number | string | readonly Json[] | {readonly [key:string]:Json};
export type PortRef = Readonly<{node:string;port:string}>;
export type Node = Readonly<{id:string;operator:string;version:number;parameters:Readonly<Record<string,string>>;resources:Readonly<Record<string,string>>}>;
export type Edge = Readonly<{from:PortRef;to:PortRef}>;
export type Resource = Readonly<{hash:string;mediaType:string;bytes:number}>;
export type GraphDocument = Readonly<{
  format:typeof FORMAT; version:typeof FORMAT_VERSION; id:string;
  spatial:Readonly<{x:number;y:number;width:number;height:number;unit:'pixel'}>;
  temporal:Readonly<{clock:TimeDomain;start:RationalWire;end:RationalWire}>;
  parameters:readonly ParameterDefinition[]; nodes:readonly Node[]; edges:readonly Edge[];
  resources:readonly Resource[]; outputs:Readonly<Record<string,PortRef>>;
  metadata:Readonly<Record<string,Json>>; extensions:Readonly<Record<string,Json>>;
}>;
export type ErrorCode='INVALID'|'VERSION'|'LIMIT'|'REFERENCE'|'CYCLE';
export class DocumentError extends Error {
  readonly code:ErrorCode;
  constructor(code:ErrorCode,message:string){super(message);this.name='DocumentError';this.code=code;}
}
function fail(code:ErrorCode,message:string):never{throw new DocumentError(code,message);}
function obj(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v)||![Object.prototype,null].includes(Object.getPrototypeOf(v)))return fail('INVALID','expected plain object');return v as Record<string,unknown>;}
function fields(v:Record<string,unknown>,...keys:string[]):void{if(Object.keys(v).length!==keys.length||keys.some(k=>!Object.hasOwn(v,k)))fail('INVALID',`expected fields ${keys.join(', ')}`);}
function id(v:unknown):string{if(typeof v!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$(?![\s\S])/.test(v))return fail('INVALID','invalid identifier');return v;}
function integer(v:unknown,min:number,max=Number.MAX_SAFE_INTEGER):number{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)return fail('INVALID','integer out of range');return v;}
function array(v:unknown,max:number):unknown[]{if(!Array.isArray(v))return fail('INVALID','expected array');if(v.length>max)return fail('LIMIT','array too large');return v;}
function hash(v:unknown):string{if(typeof v!=='string'||!/^sha256:[0-9a-f]{64}$(?![\s\S])/.test(v))return fail('INVALID','invalid SHA-256 resource identifier');return v;}
function dictionary<T>(v:unknown,fn:(v:unknown)=>T,max=4096):Readonly<Record<string,T>>{const r=obj(v),keys=Object.keys(r);if(keys.length>max)fail('LIMIT','dictionary too large');return Object.freeze(Object.fromEntries(keys.sort().map(k=>[id(k),fn(r[k])])));}
// Copy JSON data without invoking getters/toJSON. Reject cycles, non-JSON values and oversized trees.
function copyJson(v:unknown,depth=0,budget={count:0,chars:0}):Json{
  if(depth>LIMITS.depth||++budget.count>LIMITS.values) return fail('LIMIT','JSON complexity exceeded');
  if(v===null||typeof v==='boolean')return v;
  if(typeof v==='string'){budget.chars+=v.length;if(budget.chars>LIMITS.bytes)fail('LIMIT','JSON string budget exceeded');return v;}
  if(typeof v==='number'&&Number.isFinite(v))return Object.is(v,-0)?0:v;
  if(Array.isArray(v)){if(v.length>LIMITS.values)fail('LIMIT','array too large');const a:Json[]=[];for(let i=0;i<v.length;i++){const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!('value'in d))fail('INVALID','non-JSON array');a.push(copyJson(d.value,depth+1,budget));}return Object.freeze(a);}
  const r=obj(v),out:Record<string,Json>=Object.create(null);
  for(const k of Object.keys(r).sort()){budget.chars+=k.length;if(budget.chars>LIMITS.bytes)fail('LIMIT','JSON key budget exceeded');const d=Object.getOwnPropertyDescriptor(r,k)!;if(!('value'in d))fail('INVALID','accessor not allowed');out[k]=copyJson(d.value,depth+1,budget);}
  return Object.freeze(out);
}
function unique<T>(items:readonly T[],key:(v:T)=>string):Set<string>{const s=new Set<string>();for(const v of items){const k=key(v);if(s.has(k))fail('INVALID',`duplicate ${k}`);s.add(k);}return s;}
function port(v:unknown):PortRef{const r=obj(v);fields(r,'node','port');return Object.freeze({node:id(r.node),port:id(r.port)});}
function validate(raw:Json):GraphDocument{
  const r=obj(raw);if(r.format!==FORMAT||r.version!==FORMAT_VERSION)fail('VERSION','unsupported graph document format/version');
  fields(r,'format','version','id','spatial','temporal','parameters','nodes','edges','resources','outputs','metadata','extensions');
  const docId=id(r.id),s=obj(r.spatial);fields(s,'x','y','width','height','unit');if(s.unit!=='pixel')fail('INVALID','unsupported spatial unit');
  const spatial=Object.freeze({x:integer(s.x,-2147483648,2147483647),y:integer(s.y,-2147483648,2147483647),width:integer(s.width,1,2147483647),height:integer(s.height,1,2147483647),unit:'pixel' as const});
  const t=obj(r.temporal),c=obj(t.clock);fields(t,'clock','start','end');fields(c,'kind','id');
  const clock=domain(c.kind as DomainKind,id(c.id));if(clock.kind!=='document'||clock.id!==docId)fail('INVALID','document clock must match document id');
  const start=Rational.fromWire(t.start),end=Rational.fromWire(t.end);if(start.compare(end)>0)fail('INVALID','reversed temporal range');
  const temporal=Object.freeze({clock,start:Object.freeze(start.toWire()),end:Object.freeze(end.toWire())});
  const parameters=new ParameterGraph(clock,r.parameters).definitions;const paramIds=new Set(parameters.map(p=>p.id));
  const resources=Object.freeze(array(r.resources,LIMITS.resources).map(v=>{const a=obj(v);fields(a,'hash','mediaType','bytes');if(typeof a.mediaType!=='string'||!/^[-+.a-z0-9]+\/[-+.a-z0-9]+$(?![\s\S])/.test(a.mediaType)||a.mediaType.length>127)fail('INVALID','invalid media type');return Object.freeze({hash:hash(a.hash),mediaType:a.mediaType,bytes:integer(a.bytes,0)});}));
  const resourceIds=unique(resources,v=>v.hash);
  const nodes=Object.freeze(array(r.nodes,LIMITS.nodes).map(v=>{const n=obj(v);fields(n,'id','operator','version','parameters','resources');const parameters=dictionary(n.parameters,id),resources=dictionary(n.resources,hash);for(const p of Object.values(parameters))if(!paramIds.has(p))fail('REFERENCE',`missing parameter ${p}`);for(const h of Object.values(resources))if(!resourceIds.has(h))fail('REFERENCE',`missing resource ${h}`);return Object.freeze({id:id(n.id),operator:id(n.operator),version:integer(n.version,1,2147483647),parameters,resources});}));
  const nodeIds=unique(nodes,n=>n.id);
  function checkedPort(v:unknown):PortRef{const p=port(v);if(!nodeIds.has(p.node))fail('REFERENCE',`missing node ${p.node}`);return p;}
  const edges=Object.freeze(array(r.edges,LIMITS.edges).map(v=>{const e=obj(v);fields(e,'from','to');return Object.freeze({from:checkedPort(e.from),to:checkedPort(e.to)});}));
  unique(edges,e=>JSON.stringify([e.to.node,e.to.port]));
  const degree=new Map(nodes.map(n=>[n.id,0])),adj=new Map(nodes.map(n=>[n.id,[] as string[]]));
  for(const e of edges){adj.get(e.from.node)!.push(e.to.node);degree.set(e.to.node,degree.get(e.to.node)!+1);}
  const queue=nodes.filter(n=>degree.get(n.id)===0).map(n=>n.id);for(let i=0;i<queue.length;i++)for(const target of adj.get(queue[i])!){const d=degree.get(target)!-1;degree.set(target,d);if(d===0)queue.push(target);}if(queue.length!==nodes.length)fail('CYCLE','instantaneous graph cycle');
  const outputs=dictionary(r.outputs,checkedPort,LIMITS.outputs);
  const metadata=obj(r.metadata) as Readonly<Record<string,Json>>,extensions=obj(r.extensions) as Readonly<Record<string,Json>>;
  for(const k of Object.keys(extensions))if(!/^[a-z0-9]+(?:[.-][a-z0-9]+)+$(?![\s\S])/.test(k))fail('INVALID','extension key must be namespaced');
  return Object.freeze({format:FORMAT,version:FORMAT_VERSION,id:docId,spatial,temporal,parameters,nodes,edges,resources,outputs,metadata,extensions});
}
function boundedText(text:string):void{if(text.length>LIMITS.bytes||new TextEncoder().encode(text).length>LIMITS.bytes)fail('LIMIT','document byte limit exceeded');}
export function validateDocument(value:unknown):GraphDocument{try{return validate(copyJson(value));}catch(e){if(e instanceof DocumentError)throw e;throw new DocumentError('INVALID',e instanceof Error?e.message:'invalid document');}}
/** Stable ECMAScript JSON encoding: sorted object keys, preserved array order. Not RFC 8785. */
export function encodeDocument(value:unknown):string{const text=JSON.stringify(copyJson(validateDocument(value)));boundedText(text);return text;}
export function decodeDocument(text:string):GraphDocument{if(typeof text!=='string')fail('INVALID','expected JSON text');boundedText(text);try{return validateDocument(JSON.parse(text));}catch(e){if(e instanceof DocumentError)throw e;return fail('INVALID','malformed JSON');}}

/** Detached immutable JSON snapshot using the document complexity budget. */
export function snapshotJson(value:unknown):Json{return copyJson(value);}
