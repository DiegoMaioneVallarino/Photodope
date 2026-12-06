/** B011: portable, product-neutral journal and content-addressed resource primitives. */
import { snapshotJson } from '@graphics/graph-document';
import type { Json, Resource } from '@graphics/graph-document';

export const JOURNAL_VERSION=1;
export const JOURNAL_LIMITS=Object.freeze({recordBytes:8*1024*1024,totalBytes:32*1024*1024,records:4096});
const encoder=new TextEncoder();
const bytes=(s:string)=>encoder.encode(s).byteLength;
export function canonicalJson(value:unknown):string {return JSON.stringify(snapshotJson(value));}
export async function sha256(data:Uint8Array):Promise<string>{
  // Copy before awaiting; callers cannot mutate bytes during digest.
  const copy=new Uint8Array(data);
  const hash=await globalThis.crypto.subtle.digest('SHA-256',copy);
  return 'sha256:'+Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
}
const digestJson=(value:unknown)=>sha256(encoder.encode(canonicalJson(value)));
const validHash=(v:unknown):v is string=>typeof v==='string'&&/^sha256:[0-9a-f]{64}(?![\s\S])/.test(v);
const exact=(v:unknown,keys:readonly string[]):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export interface JournalAdapter<S>{
  /** Stable, trusted initial state; may close over a separately validated base document. */
  initial():S;
  /** Pure deterministic transition. Throw to reject an invalid event. */
  apply(state:S,event:Json):S;
}
type Base={version:1;sequence:number;previous:string|null;stateHash:string};
type Body=Base&({kind:'checkpoint';state:Json}|{kind:'event';event:Json});
export type Recovery<S>={status:'complete'|'truncated'|'corrupt';journal:Journal<S>|null;validRecords:number;validBytes:number;reason?:string};
function fail(message:string):never{throw new Error(message);}
/** Immutable journal value: append returns a new branch; host must serialize commits. */
export class Journal<S>{
  readonly #adapter:JournalAdapter<S>;
  readonly #current:S;
  readonly #log:string;
  readonly count:number;
  readonly byteLength:number;
  readonly tail:string|null;
  private constructor(adapter:JournalAdapter<S>,current:S,log:string,count:number,byteLength:number,tail:string|null){
    this.#adapter=adapter;this.#current=current;this.#log=log;this.count=count;this.byteLength=byteLength;this.tail=tail;Object.freeze(this);
  }
  get state():S{return structuredClone(this.#current);}
  get text():string{return this.#log;}
  static async create<S>(adapter:JournalAdapter<S>):Promise<Journal<S>>{
    const state=structuredClone(adapter.initial());
    return new Journal(adapter,state,'',0,0,null).checkpoint();
  }
  private async extend(body:Body,next:S):Promise<Journal<S>>{
    if(this.count>=JOURNAL_LIMITS.records)fail('journal record limit');
    const hash=await digestJson(body),line=canonicalJson({body,hash})+'\n',length=bytes(line);
    if(length>JOURNAL_LIMITS.recordBytes||this.byteLength+length>JOURNAL_LIMITS.totalBytes)fail('journal byte limit');
    return new Journal(this.#adapter,structuredClone(next),this.#log+line,this.count+1,this.byteLength+length,hash);
  }
  async append(event:unknown):Promise<Journal<S>>{
    const normalized=snapshotJson(event),next=structuredClone(this.#adapter.apply(this.state,normalized));
    return this.extend({version:1,sequence:this.count+1,previous:this.tail,kind:'event',event:normalized,stateHash:await digestJson(next)},next);
  }
  async checkpoint():Promise<Journal<S>>{
    const state=snapshotJson(this.#current);
    return this.extend({version:1,sequence:this.count+1,previous:this.tail,kind:'checkpoint',state,stateHash:await digestJson(state)},this.#current);
  }
  /** Recover exact UTF-8 bytes, including a final record cut inside a multibyte character. */
  static async recoverBytes<S>(adapter:JournalAdapter<S>,data:Uint8Array):Promise<Recovery<S>>{
    if(data.byteLength>JOURNAL_LIMITS.totalBytes)fail('journal byte limit');
    const copy=new Uint8Array(data),decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
    let offset=0;const parts:string[]=[];
    while(offset<copy.length){
      const end=copy.indexOf(10,offset);
      if(end<0)return Journal.recover(adapter,parts.join('')+'!');
      if(parts.length>=JOURNAL_LIMITS.records||end-offset+1>JOURNAL_LIMITS.recordBytes){
        const prefix=await Journal.recover(adapter,parts.join(''));
        return {...prefix,status:'corrupt',reason:prefix.validRecords<parts.length?prefix.reason:'record limit'};
      }
      try{parts.push(decoder.decode(copy.subarray(offset,end+1)));}
      catch{
        const prefix=await Journal.recover(adapter,parts.join(''));
        return {...prefix,status:'corrupt',reason:prefix.validRecords<parts.length?prefix.reason:'invalid UTF-8 record'};
      }
      offset=end+1;
    }
    return Journal.recover(adapter,parts.join(''));
  }
  /** Verify from the trusted genesis. Never skip damaged records or accept an unverified checkpoint. */
  static async recover<S>(adapter:JournalAdapter<S>,text:string):Promise<Recovery<S>>{
    if(typeof text!=='string'||text.length>JOURNAL_LIMITS.totalBytes||bytes(text)>JOURNAL_LIMITS.totalBytes)fail('journal byte limit');
    let journal:Journal<S>|null=null,offset=0,validBytes=0,count=0,tail:string|null=null;
    let current=structuredClone(adapter.initial());
    const stop=(status:'complete'|'truncated'|'corrupt',reason?:string):Recovery<S>=>({status,journal,validRecords:journal?.count??0,validBytes:journal?.byteLength??0,...(reason?{reason}:{})});
    while(offset<text.length){
      const end=text.indexOf('\n',offset);
      if(end<0)return stop('truncated','unterminated final record');
      const line=text.slice(offset,end),length=bytes(line)+1;
      if(length>JOURNAL_LIMITS.recordBytes||count>=JOURNAL_LIMITS.records)return stop('corrupt','record limit');
      try{
        const parsed:unknown=JSON.parse(line);
        if(!exact(parsed,['body','hash'])||!validHash(parsed.hash))fail('invalid envelope');
        const raw=parsed.body;
        if(!raw||typeof raw!=='object'||!('kind' in raw))fail('invalid body');
        const kind=raw.kind;
        if(kind!=='checkpoint'&&kind!=='event')fail('unknown record kind');
        if(!exact(raw,['version','sequence','previous','stateHash','kind',kind==='checkpoint'?'state':'event']))fail('invalid body fields');
        const body=raw as Record<string,unknown>;
        if(body.version!==1||body.sequence!==count+1||body.previous!==tail||!validHash(body.stateHash))fail('invalid sequence, version or chain');
        if(canonicalJson(parsed)!==line||await digestJson(body)!==parsed.hash)fail('record integrity mismatch');
        let state:S;
        if(kind==='checkpoint'){
          state=structuredClone(current);
          if(canonicalJson(state)!==canonicalJson(body.state))fail('checkpoint differs from replay');
        }else{
          if(count===0)fail('missing genesis checkpoint');
          state=structuredClone(adapter.apply(structuredClone(current),snapshotJson(body.event)));
        }
        if(await digestJson(state)!==body.stateHash)fail('state hash mismatch');
        validBytes+=length;count++;tail=parsed.hash;current=state;
        journal=new Journal(adapter,state,text.slice(0,end+1),count,validBytes,tail);
        offset=end+1;
      }catch(e){return stop('corrupt',e instanceof Error?e.message:'invalid record');}
    }
    return journal?stop('complete'):stop('corrupt','missing genesis checkpoint');
  }
}

export const RESOURCE_LIMITS=Object.freeze({blobBytes:32*1024*1024,totalBytes:64*1024*1024,entries:4096});
function validMediaType(value:unknown):value is string{return typeof value==='string'&&value.length<=127&&/^[-+.a-z0-9]+\/[-+.a-z0-9]+(?![\s\S])/.test(value);}
export async function verifyResource(resource:Resource,data:Uint8Array):Promise<boolean>{
  return validHash(resource.hash)&&Number.isSafeInteger(resource.bytes)&&resource.bytes>=0&&data.byteLength===resource.bytes&&await sha256(data)===resource.hash;
}
/** Bounded in-memory content store. MIME metadata is declared, not inferred from bytes. */
export class MemoryResourceStore{
  private readonly blobs=new Map<string,Uint8Array>();
  private used=0;
  get size():number{return this.blobs.size;}
  get byteLength():number{return this.used;}
  async put(data:Uint8Array,mediaType:string):Promise<Resource>{
    if(!(data instanceof Uint8Array)||data.byteLength>RESOURCE_LIMITS.blobBytes||!validMediaType(mediaType))fail('invalid resource or blob limit');
    const copy=new Uint8Array(data),hash=await sha256(copy);
    if(!this.blobs.has(hash)){
      if(this.blobs.size>=RESOURCE_LIMITS.entries||this.used+copy.byteLength>RESOURCE_LIMITS.totalBytes)fail('resource store limit');
      this.blobs.set(hash,copy);this.used+=copy.byteLength;
    }
    return Object.freeze({hash,bytes:copy.byteLength,mediaType});
  }
  get(hash:string):Uint8Array|undefined{const data=this.blobs.get(hash);return data?new Uint8Array(data):undefined;}
  async verifyManifest(resources:readonly Resource[]):Promise<readonly {hash:string;status:'ok'|'missing'|'mismatch'}[]>{
    return Promise.all(resources.map(async resource=>{const data=this.get(resource.hash);return {hash:resource.hash,status:!data?'missing':await verifyResource(resource,data)?'ok':'mismatch'};}));
  }
}
