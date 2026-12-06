/** Product-neutral synchronous registry. Descriptors are JSON data, handlers stay local. */
export type Source = 'ui' | 'keyboard' | 'palette' | 'gesture' | 'macro' | 'api';
export type ScalarSchema =
  | {type:'string'; enum?:readonly string[]; minLength?:number; maxLength?:number}
  | {type:'number'; minimum?:number; maximum?:number}
  | {type:'boolean'};
export interface PayloadSchema {
  type:'object'; properties:Readonly<Record<string,ScalarSchema>>;
  required:readonly string[]; additionalProperties:false;
}
export type Payload = Readonly<Record<string,string|number|boolean>>;
export interface CommandPreset {label:string; icon:string; payload:Payload}
export interface Descriptor {
  id:string; version:1; label:string; scope:'workspace'|'document'|'history';
  undoable:boolean; input:PayloadSchema; commands?:readonly CommandPreset[];
  shortcut?:'Mod+Z'|'Mod+Shift+Z';
}
export interface Invocation {id:string; payload:unknown; source:Source}
/** Supplied by the trusted local host, never by the public request envelope. */
export interface ExecutionContext {readonly actorId:string}
export interface Provenance extends ExecutionContext {readonly source:Source}
export const LOCAL_ACTOR:ExecutionContext=Object.freeze({actorId:'local:artist'});
export function validActor(actorId:unknown):actorId is string {
  return typeof actorId==='string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}(?![\s\S])/.test(actorId);
}
export type Result<C> = {ok:true;value:C} | {ok:false;code:'unknown-action'|'invalid-payload'|'unsupported-source'};
const sources = new Set<Source>(['ui','keyboard','palette','gesture','macro','api']);
const own = (o:object,k:string)=>Object.hasOwn(o,k);
export function validatePayload(schema:PayloadSchema, value:unknown):value is Payload {
  if (value===null || typeof value!=='object' || Array.isArray(value)) return false;
  const proto=Object.getPrototypeOf(value);
  if(proto!==Object.prototype && proto!==null) return false;
  const record=value as Record<string,unknown>;
  if (schema.required.some(k=>!own(record,k))) return false;
  return Reflect.ownKeys(record).every(k=>{
    if(typeof k!=='string'||!own(schema.properties,k)) return false;
    const field=Object.getOwnPropertyDescriptor(record,k);
    if(!field || !('value' in field)) return false;
    const v=field.value, p=schema.properties[k];
    if(p.type==='boolean') return typeof v==='boolean';
    if(p.type==='string') return typeof v==='string' && (!p.enum||p.enum.includes(v)) && [...v].length>=(p.minLength??0) && [...v].length<=(p.maxLength??Infinity);
    return typeof v==='number' && Number.isFinite(v) && v>=(p.minimum??-Infinity) && v<=(p.maximum??Infinity);
  });
}
function freeze<T>(value:T):T {
  if(value && typeof value==='object') {for(const child of Object.values(value)) freeze(child); Object.freeze(value);}
  return value;
}
export function objectSchema(properties:Record<string,ScalarSchema>={}):PayloadSchema {
  return {type:'object',properties,required:Object.keys(properties),additionalProperties:false};
}
export class ActionRegistry<C> {
  private readonly entries = new Map<string,{descriptor:Descriptor;run:(context:C,payload:Payload,provenance:Provenance)=>C}>();
  private sealed=false;
  register(descriptor:Descriptor,run:(context:C,payload:Payload,provenance:Provenance)=>C):void {
    if(this.sealed) throw new Error('Registry sealed');
    if(!/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/.test(descriptor.id)) throw new Error('Invalid action ID');
    if(this.entries.has(descriptor.id)) throw new Error(`Duplicate action: ${descriptor.id}`);
    const copy=freeze(structuredClone(descriptor));
    if(copy.commands?.some(c=>!validatePayload(copy.input,c.payload))) throw new Error(`Invalid command preset: ${copy.id}`);
    if(copy.shortcut && !validatePayload(copy.input,{})) throw new Error(`Shortcut requires payload: ${copy.id}`);
    if(copy.shortcut && this.list().some(d=>d.shortcut===copy.shortcut)) throw new Error(`Duplicate shortcut: ${copy.shortcut}`);
    this.entries.set(copy.id,{descriptor:copy,run});
  }
  seal():void {this.sealed=true;}
  list():readonly Descriptor[] {return [...this.entries.values()].map(e=>e.descriptor);}
  execute(context:C,invocation:Invocation,host:ExecutionContext=LOCAL_ACTOR):Result<C> {
    const entry=this.entries.get(invocation.id);
    if(!entry) return {ok:false,code:'unknown-action'};
    if(!sources.has(invocation.source)) return {ok:false,code:'unsupported-source'};
    if(!validatePayload(entry.descriptor.input,invocation.payload)) return {ok:false,code:'invalid-payload'};
    if(!validActor(host.actorId)) throw new Error('Invalid host actor ID');
    return {ok:true,value:entry.run(context,invocation.payload,Object.freeze({actorId:host.actorId,source:invocation.source}))};
  }
}
