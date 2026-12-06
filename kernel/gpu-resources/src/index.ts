/** B027 reference resource accounting model. No native handles or GPU calls. */
import {GPU_BASELINE} from '@graphics/gpu-device';
export const RESOURCE_DEFAULTS=Object.freeze({budgetBytes:64*1024*1024,maxEntries:1024,maxTextureDimension2d:GPU_BASELINE.maxTextureDimension2d,maxBufferSize:GPU_BASELINE.maxBufferSize,maxStorageBufferBindingSize:GPU_BASELINE.maxStorageBufferBindingSize});
export type PoolLimits=Readonly<typeof RESOURCE_DEFAULTS extends Readonly<infer T> ? {[K in keyof T]:number}:never>;
export type Descriptor=Readonly<{kind:'texture';width:number;height:number;format:'rgba32float'|'rgba8unorm'}|{kind:'buffer';size:number;role:'storage'|'upload'|'readback'}>;
export type Lease=Readonly<{id:number;generation:number;descriptor:Descriptor;bytes:number;initialization:'required'}>;
export class ResourceError extends Error {readonly code:'INVALID_INPUT'|'LIMIT'|'BUDGET'|'STALE_LEASE'|'INVALID_STATE';constructor(code:ResourceError['code'],message:string){super(message);this.name='ResourceError';this.code=code;}}
const fail=(code:ResourceError['code'],m:string):never=>{throw new ResourceError(code,m);};
function integer(v:unknown,min:number,max:number,name:string):number{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)return fail('INVALID_INPUT',name);return v;}
function fields(v:unknown,keys:readonly string[]):Record<string,unknown>{if(!v||typeof v!=='object'||Object.getPrototypeOf(v)!==Object.prototype)return fail('INVALID_INPUT','plain object required');const own=Reflect.ownKeys(v);if(own.length!==keys.length||own.some(k=>typeof k!=='string'||!keys.includes(k)))return fail('INVALID_INPUT','unexpected fields');return Object.fromEntries(keys.map(k=>{const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!('value'in d))return fail('INVALID_INPUT','accessor not allowed');return [k,d.value];}));}
function kind(v:unknown):unknown{if(!v||typeof v!=='object')return fail('INVALID_INPUT','descriptor required');return Object.getOwnPropertyDescriptor(v,'kind')?.value;}
export function normalizeDescriptor(raw:unknown,limits:PoolLimits=RESOURCE_DEFAULTS):Descriptor{
 if(kind(raw)==='texture'){const r=fields(raw,['kind','width','height','format']);const width=integer(r.width,1,0xffffffff,'width'),height=integer(r.height,1,0xffffffff,'height');if(width>limits.maxTextureDimension2d||height>limits.maxTextureDimension2d)return fail('LIMIT','texture dimensions exceed device limit');if(r.format!=='rgba32float'&&r.format!=='rgba8unorm')return fail('INVALID_INPUT','unsupported texture format');return Object.freeze({kind:'texture',width,height,format:r.format});}
 if(kind(raw)==='buffer'){const r=fields(raw,['kind','size','role']);const size=integer(r.size,4,Number.MAX_SAFE_INTEGER,'size');if(size%4)return fail('INVALID_INPUT','buffer size must be aligned to four bytes');if(r.role!=='storage'&&r.role!=='upload'&&r.role!=='readback')return fail('INVALID_INPUT','unsupported buffer role');if(size>limits.maxBufferSize||(r.role==='storage'&&size>limits.maxStorageBufferBindingSize))return fail('LIMIT','buffer exceeds device limit');return Object.freeze({kind:'buffer',size,role:r.role});}
 return fail('INVALID_INPUT','unsupported resource kind');
}
function checked(n:bigint):number{if(n>BigInt(Number.MAX_SAFE_INTEGER))return fail('LIMIT','byte count overflow');return Number(n);}
function bytes(d:Descriptor):number{return d.kind==='buffer'?d.size:checked(BigInt(d.width)*BigInt(d.height)*BigInt(d.format==='rgba32float'?16:4));}
export function textureCopyLayout(raw:unknown,limits:PoolLimits=RESOURCE_DEFAULTS){const d=normalizeDescriptor(raw,limits);if(d.kind!=='texture')return fail('INVALID_INPUT','texture required');const rowBytes=checked(BigInt(d.width)*BigInt(d.format==='rgba32float'?16:4));const bytesPerRow=checked((BigInt(rowBytes)+255n)/256n*256n);return Object.freeze({rowBytes,bytesPerRow,rows:d.height,stagingBytes:checked(BigInt(bytesPerRow)*BigInt(d.height))});}
type Entry={id:number;descriptor:Descriptor;key:string;bytes:number;lease:Lease|null;after:number|null;idleOrder:number};
export class ResourcePool {
 readonly limits:PoolLimits; #entries=new Map<number,Entry>();#nextId=1;#generation=0;#order=0;#submitted=0;#completed=0;#terminal=false;#allocations=0;#reuses=0;#evictions=0;#peak=0;
 constructor(raw:unknown=RESOURCE_DEFAULTS){const r=fields(raw,Object.keys(RESOURCE_DEFAULTS));this.limits=Object.freeze({budgetBytes:integer(r.budgetBytes,4,2**40,'budgetBytes'),maxEntries:integer(r.maxEntries,1,65536,'maxEntries'),maxTextureDimension2d:integer(r.maxTextureDimension2d,1,0xffffffff,'maxTextureDimension2d'),maxBufferSize:integer(r.maxBufferSize,4,Number.MAX_SAFE_INTEGER,'maxBufferSize'),maxStorageBufferBindingSize:integer(r.maxStorageBufferBindingSize,4,Number.MAX_SAFE_INTEGER,'maxStorageBufferBindingSize')});}
 #live(){if(this.#terminal)fail('INVALID_STATE','device session terminated');}
 #idle(){return [...this.#entries.values()].filter(e=>e.lease===null&&e.after===null).sort((a,b)=>a.idleOrder-b.idleOrder||a.id-b.id);}
 #total(){return [...this.#entries.values()].reduce((s,e)=>s+e.bytes,0);}
 #remove(e:Entry){this.#entries.delete(e.id);this.#evictions++;}
 acquire(raw:unknown):Lease{this.#live();const descriptor=normalizeDescriptor(raw,this.limits),size=bytes(descriptor),key=JSON.stringify(descriptor);if(size>this.limits.budgetBytes)return fail('BUDGET','resource exceeds pool budget');const idle=this.#idle();let e=idle.find(e=>e.key===key);if(e){this.#reuses++;}else{let total=this.#total(),count=this.#entries.size;const victims:Entry[]=[];for(const v of idle){if(total+size<=this.limits.budgetBytes&&count<this.limits.maxEntries)break;victims.push(v);total-=v.bytes;count--;}if(total+size>this.limits.budgetBytes||count>=this.limits.maxEntries)return fail('BUDGET','active or pending resources prevent allocation');for(const v of victims)this.#remove(v);e={id:this.#nextId++,descriptor,key,bytes:size,lease:null,after:null,idleOrder:0};this.#entries.set(e.id,e);this.#allocations++;this.#peak=Math.max(this.#peak,total+size);}
 const lease:Lease=Object.freeze({id:e.id,generation:++this.#generation,descriptor:e.descriptor,bytes:e.bytes,initialization:'required'});e.lease=lease;return lease;}
 #entry(lease:Lease):Entry{const e=this.#entries.get(lease?.id);if(!e||e.lease!==lease)return fail('STALE_LEASE','foreign, copied or released lease');return e;}
 /** Trusted host calls after actual submission; model serial is not a GPU fence. */
 submit():number{this.#live();if(this.#submitted===Number.MAX_SAFE_INTEGER)return fail('LIMIT','submission serial exhausted');return ++this.#submitted;}
 /** Host must submit all commands referencing the lease before releasing it. */
 release(lease:Lease):void{this.#live();const e=this.#entry(lease);e.lease=null;if(this.#submitted>this.#completed)e.after=this.#submitted;else e.idleOrder=++this.#order;}
 /** Trusted completion evidence only; never call from an untrusted UI. */
 complete(serial:number):void{this.#live();integer(serial,this.#completed,this.#submitted,'invalid completion serial');this.#completed=serial;for(const e of this.#entries.values())if(e.after!==null&&e.after<=serial){e.after=null;e.idleOrder=++this.#order;}}
 trimIdle():number{this.#live();let freed=0;for(const e of this.#idle()){freed+=e.bytes;this.#remove(e);}return freed;}
 terminate():void{this.#entries.clear();this.#terminal=true;}
 snapshot(){let activeBytes=0,pendingBytes=0,idleBytes=0,active=0,pending=0,idle=0;for(const e of this.#entries.values()){if(e.lease){active++;activeBytes+=e.bytes;}else if(e.after!==null){pending++;pendingBytes+=e.bytes;}else{idle++;idleBytes+=e.bytes;}}return Object.freeze({evidence:'reference-model' as const,terminal:this.#terminal,budgetBytes:this.limits.budgetBytes,allocatedBytes:activeBytes+pendingBytes+idleBytes,activeBytes,pendingBytes,idleBytes,active,pending,idle,allocations:this.#allocations,reuses:this.#reuses,evictions:this.#evictions,peakBytes:this.#peak,submitted:this.#submitted,completed:this.#completed});}
}
