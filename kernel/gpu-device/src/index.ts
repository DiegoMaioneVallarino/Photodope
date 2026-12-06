/** B025: validated native probe snapshots, not executable backend registrations. */
export const GPU_REPORT_VERSION=1;
export const GPU_BASELINE=Object.freeze({maxTextureDimension2d:2048,maxBufferSize:8*1024*1024,maxStorageBufferBindingSize:8*1024*1024,maxStorageBuffersPerShaderStage:4,maxComputeInvocationsPerWorkgroup:64,maxComputeWorkgroupSizeX:8,maxComputeWorkgroupSizeY:8,maxComputeWorkgroupsPerDimension:128});
export type CapabilityLimits=Readonly<Record<keyof typeof GPU_BASELINE,number>>;
export type AdapterState='ineligible'|'not-requested'|'request-failed'|'device-created';
export type AdapterReport=Readonly<{index:number;name:string;backend:'dx12'|'vulkan'|'metal'|'other';deviceType:'discrete'|'integrated'|'virtual'|'cpu'|'other';vendorId:number;deviceId:number;limits:CapabilityLimits;compute:boolean;rgba32floatStorage:boolean;baselineLimits:boolean;state:AdapterState;error:string|null}>;
export type ProbeReport=Readonly<{version:1;status:'device-created'|'unavailable';adapters:readonly AdapterReport[];selected:number|null;deviceLimits:CapabilityLimits|null;truncated:boolean}>;
export class GpuReportError extends Error { readonly code='INVALID_GPU_REPORT'; constructor(message:string){super(message);this.name='GpuReportError';} }
const fail=(m:string):never=>{throw new GpuReportError(m);};
function record(v:unknown,keys:readonly string[],where:string):Record<string,unknown>{
  if(!v||typeof v!=='object'||Object.getPrototypeOf(v)!==Object.prototype) return fail(`${where}: expected plain object`);
  const own=Reflect.ownKeys(v);if(own.length!==keys.length||own.some(k=>typeof k!=='string'||!keys.includes(k)))return fail(`${where}: unexpected fields`);
  const result:Record<string,unknown>={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!('value' in d))return fail(`${where}: missing or accessor field ${k}`);result[k]=d.value;}return result;
}
function uint(v:unknown,where:string,max=Number.MAX_SAFE_INTEGER):number{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0||v>max)return fail(`${where}: invalid unsigned integer`);return v;}
function bool(v:unknown,where:string):boolean{if(typeof v!=='boolean')return fail(`${where}: expected boolean`);return v;}
function str(v:unknown,where:string,max:number):string{if(typeof v!=='string'||[...v].length>max)return fail(`${where}: invalid string`);return v;}
function choice<T extends string>(v:unknown,values:readonly T[],where:string):T{if(typeof v!=='string'||!values.includes(v as T))return fail(`${where}: invalid enum`);return v as T;}
const limitKeys=Object.keys(GPU_BASELINE) as (keyof CapabilityLimits)[];
function limits(v:unknown,where:string):CapabilityLimits{const r=record(v,limitKeys,where);return Object.freeze(Object.fromEntries(limitKeys.map(k=>[k,uint(r[k],`${where}.${k}`,k==='maxBufferSize'?Number.MAX_SAFE_INTEGER:0xffffffff)])) as Record<keyof CapabilityLimits,number>);}
export function baselineDeficits(l:CapabilityLimits):readonly (keyof CapabilityLimits)[]{return Object.freeze(limitKeys.filter(k=>l[k]<GPU_BASELINE[k]));}
function adapter(v:unknown,index:number):AdapterReport{
  const r=record(v,['index','name','backend','deviceType','vendorId','deviceId','limits','compute','rgba32floatStorage','baselineLimits','state','error'],`adapter ${index}`);
  if(r.index!==index)return fail('adapter indices must be dense and ordered');
  const a:AdapterReport=Object.freeze({index,name:str(r.name,'name',256),backend:choice(r.backend,['dx12','vulkan','metal','other'],'backend'),deviceType:choice(r.deviceType,['discrete','integrated','virtual','cpu','other'],'deviceType'),vendorId:uint(r.vendorId,'vendorId',0xffffffff),deviceId:uint(r.deviceId,'deviceId',0xffffffff),limits:limits(r.limits,'adapter limits'),compute:bool(r.compute,'compute'),rgba32floatStorage:bool(r.rgba32floatStorage,'rgba32floatStorage'),baselineLimits:bool(r.baselineLimits,'baselineLimits'),state:choice(r.state,['ineligible','not-requested','request-failed','device-created'],'state'),error:r.error===null?null:str(r.error,'error',1024)});
  if(a.baselineLimits&&baselineDeficits(a.limits).length)return fail('adapter baseline claim contradicts reported limits');
  const eligible=a.backend!=='other'&&a.deviceType!=='cpu'&&a.deviceType!=='other'&&a.compute&&a.rgba32floatStorage&&a.baselineLimits;
  if(eligible===(a.state==='ineligible'))return fail('adapter eligibility contradicts state');
  if((a.state==='request-failed')!==(a.error!==null))return fail('adapter error contradicts state');
  return a;
}
export function validateGpuReport(v:unknown):ProbeReport{
  const r=record(v,['version','status','adapters','selected','deviceLimits','truncated'],'report');
  if(r.version!==GPU_REPORT_VERSION)return fail('unsupported report version');
  const status=choice(r.status,['device-created','unavailable'],'status');
  if(!Array.isArray(r.adapters)||r.adapters.length>64)return fail('invalid adapter list');
  const adapters=Object.freeze(Array.from(r.adapters,adapter));
  const selected=r.selected===null?null:uint(r.selected,'selected',63),deviceLimits=r.deviceLimits===null?null:limits(r.deviceLimits,'device limits');
  const created=adapters.filter(a=>a.state==='device-created');
  if(status==='device-created'){
    if(selected===null||!deviceLimits||created.length!==1||created[0].index!==selected)return fail('missing or contradictory selected device');
    if(baselineDeficits(deviceLimits).length||limitKeys.some(k=>deviceLimits[k]>created[0].limits[k]))return fail('negotiated device limits contradict baseline or adapter');
  }else if(selected!==null||deviceLimits!==null||created.length||adapters.some(a=>a.state==='not-requested'))return fail('unavailable report has selected or untried eligible adapter');
  const rank=(a:AdapterReport)=>a.deviceType==='discrete'?0:a.deviceType==='integrated'?1:2;
  const candidates=adapters.filter(a=>a.state!=='ineligible').sort((a,b)=>rank(a)-rank(b)||a.index-b.index);
  let found=false;for(const a of candidates){if(found?a.state!=='not-requested':a.state==='not-requested')return fail('adapter attempts contradict preference order');if(a.state==='device-created')found=true;}
  const truncated=bool(r.truncated,'truncated');if(truncated&&adapters.length!==64)return fail('truncated report must contain 64 adapters');
  return Object.freeze({version:1,status,adapters,selected,deviceLimits,truncated});
}
export function decodeGpuReport(text:string):ProbeReport{
  if(typeof text!=='string'||text.length>1024*1024||new TextEncoder().encode(text).length>1024*1024)return fail('report exceeds byte limit');
  let raw:unknown;try{raw=JSON.parse(text);}catch{return fail('invalid JSON');}return validateGpuReport(raw);
}
/** A probe is evidence of device creation only. GPU operator registration requires a live host and conformance. */
export function summarizeGpuReport(report:ProbeReport){
  const r=validateGpuReport(report);return Object.freeze({evidence:'reported-snapshot' as const,deviceCreated:r.status==='device-created',selectedAdapter:r.selected===null?null:r.adapters[r.selected],activeEvaluationBackend:'cpu' as const,gpuExecutionAvailable:false as const,reason:r.status==='device-created'?'device-probed-no-executor':'no-compatible-device'});
}
