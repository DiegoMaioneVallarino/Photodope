/** Transport-neutral preview protocol. No server, execution or authorization. */
import { validatePayload } from '@graphics/action-registry';
import type { Descriptor, Payload, ScalarSchema } from '@graphics/action-registry';
export const PROTOCOL_VERSION = 1 as const;
export const ERROR_CODES = ['invalid-envelope','unsupported-protocol','unknown-action','unsupported-action-version','invalid-payload','unavailable','unauthorized','conflict','internal-error'] as const;
export type ErrorCode = typeof ERROR_CODES[number];
export interface ActionRequest { protocolVersion:1; requestId:string; action:string; actionVersion:1; payload:Payload }
export type ActionResponse = {protocolVersion:1;requestId:string;ok:true;result:{changed:boolean}} | {protocolVersion:1;requestId:string|null;ok:false;error:{code:ErrorCode;message:string}};
export type Validation = {ok:true;request:ActionRequest} | {ok:false;code:ErrorCode};
const idPattern='^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$';
// The trailing lookahead makes the pattern strict even on a final newline in JS/Python regexes.
const requestIdPattern=idPattern.slice(0,-1)+'(?![\\s\\S])';
const requestIdSchema={type:'string',pattern:requestIdPattern};
const dialect='https://json-schema.org/draft/2020-12/schema';
const keys=['protocolVersion','requestId','action','actionVersion','payload'];
function plainRecord(input:unknown):Record<string,unknown>|undefined {
  if(!input || typeof input!=='object' || Array.isArray(input)) return;
  const proto=Object.getPrototypeOf(input);
  if(proto!==Object.prototype && proto!==null) return;
  const result:Record<string,unknown>=Object.create(null);
  for(const key of Reflect.ownKeys(input)) {
    if(typeof key!=='string') return;
    const field=Object.getOwnPropertyDescriptor(input,key);
    if(!field || !('value' in field)) return;
    result[key]=field.value;
  }
  return result;
}
function catalog(descriptors:readonly Descriptor[]) {
  const sorted=[...descriptors].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  if(!sorted.length || new Set(sorted.map(d=>d.id)).size!==sorted.length) throw new Error('Empty or duplicate action catalog');
  for(const d of sorted) {
    if(d.version!==1 || !/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/.test(d.id)) throw new Error('Unsupported descriptor');
  }
  return sorted;
}
export function validateRequest(descriptors:readonly Descriptor[],input:unknown):Validation {
  const r=plainRecord(input);
  if(!r || Object.keys(r).length!==keys.length || !keys.every(k=>Object.hasOwn(r,k)) || typeof r.requestId!=='string' || !new RegExp(requestIdPattern).test(r.requestId) || typeof r.action!=='string' || typeof r.protocolVersion!=='number' || !Number.isSafeInteger(r.protocolVersion) || typeof r.actionVersion!=='number' || !Number.isSafeInteger(r.actionVersion)) return {ok:false,code:'invalid-envelope'};
  if(r.protocolVersion!==PROTOCOL_VERSION) return {ok:false,code:'unsupported-protocol'};
  const d=descriptors.find(d=>d.id===r.action);
  if(!d) return {ok:false,code:'unknown-action'};
  if(r.actionVersion!==d.version || r.actionVersion!==1) return {ok:false,code:'unsupported-action-version'};
  if(!validatePayload(d.input,r.payload)) return {ok:false,code:'invalid-payload'};
  return {ok:true,request:{protocolVersion:1,requestId:r.requestId,action:r.action,actionVersion:1,payload:{...r.payload}}};
}
function object(properties:Record<string,unknown>,required=Object.keys(properties)) {return {type:'object',properties,required,additionalProperties:false};}
function scalarType(s:ScalarSchema):string {return s.type==='string'&&s.enum?s.enum.map(v=>JSON.stringify(v)).join(' | '):s.type;}
export function generateContracts(product:string,descriptors:readonly Descriptor[]) {
  if(!/^[a-z][a-z0-9-]*$/.test(product)) throw new Error('Invalid product ID');
  const actions=catalog(descriptors);
  const manifest={protocolVersion:PROTOCOL_VERSION,product,availability:'local-preview',transport:'none',actions:actions.map(({id,version,label,scope,undoable,input})=>({id,version,label,scope,undoable,input}))};
  const requestSchema={$schema:dialect,title:`${product} action request v1`,oneOf:actions.map(d=>object({protocolVersion:{const:PROTOCOL_VERSION},requestId:requestIdSchema,action:{const:d.id},actionVersion:{const:d.version},payload:d.input}))};
  const responseSchema={$schema:dialect,title:`${product} action response v1`,oneOf:[
    object({protocolVersion:{const:PROTOCOL_VERSION},requestId:requestIdSchema,ok:{const:true},result:object({changed:{type:'boolean'}})}),
    object({protocolVersion:{const:PROTOCOL_VERSION},requestId:{anyOf:[requestIdSchema,{type:'null'}]},ok:{const:false},error:object({code:{enum:ERROR_CODES},message:{type:'string'}})})
  ]};
  const variants=actions.map(d=>{
    const fields=Object.entries(d.input.properties).map(([k,s])=>`${JSON.stringify(k)}${d.input.required.includes(k)?'':'?'}: ${scalarType(s)}`).join('; ');
    return `  | { action: ${JSON.stringify(d.id)}; actionVersion: ${d.version}; payload: ${fields?`{ ${fields} }`:'Record<string, never>'} }`;
  });
  const typescript=`// Generated from the action registry. Do not edit.\n// Preview contract only; numeric/string bounds require runtime validation.\nexport type ActionRequest = { protocolVersion: 1; requestId: string } & (\n${variants.join('\n')}\n);\nexport type ActionId = ActionRequest['action'];\nexport type ErrorCode = ${ERROR_CODES.map(c=>JSON.stringify(c)).join(' | ')};\nexport type ActionResponse =\n  | { protocolVersion: 1; requestId: string; ok: true; result: { changed: boolean } }\n  | { protocolVersion: 1; requestId: string | null; ok: false; error: { code: ErrorCode; message: string } };\n`;
  return {manifest,requestSchema,responseSchema,typescript};
}
