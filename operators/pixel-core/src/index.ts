/** Shared bounded SDR pixel ABI and operator definition helper. */
import {rect} from '@graphics/operator-contracts';
import type {Rect,ParameterSpec,SpatialRule} from '@graphics/operator-contracts';
import type {EvaluationTask,ArtifactEvaluator} from '@graphics/incremental-engine';
import type {OperatorEntry} from '@graphics/operator-library';
export const PIXEL_FORMAT='rgba32f-le-premultiplied-linear-srgb' as const;
export const CPU_LIMITS=Object.freeze({pixels:524288,scratchBytes:32*1024*1024,radius:64});
export class CpuError extends Error {readonly code='CPU_REFERENCE';constructor(message:string){super(message);this.name='CpuError';}}
export const fail=(message:string):never=>{throw new CpuError(message);};
export const clamp=(n:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
export function count(r:Rect){const n=r.width*r.height;if(!Number.isSafeInteger(n)||n>CPU_LIMITS.pixels)fail('pixel budget exceeded');return n;}
export const contains=(a:Rect,b:Rect)=>a.x<=b.x&&a.y<=b.y&&a.x+a.width>=b.x+b.width&&a.y+a.height>=b.y+b.height;
export const index=(r:Rect,x:number,y:number)=>((y-r.y)*r.width+x-r.x)*16;
export function view(bytes:Uint8Array){return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);}
export function checkPixels(bytes:Uint8Array,r:Rect){if(bytes.byteLength!==count(r)*16)fail('invalid pixel artifact length');const v=view(bytes);for(let i=0;i<bytes.byteLength;i+=16){const a=v.getFloat32(i+12,true);if(!Number.isFinite(a)||a<0||a>1)fail('invalid alpha');for(let c=0;c<3;c++){const x=v.getFloat32(i+c*4,true);if(!Number.isFinite(x)||x<0||x>a)fail('invalid premultiplied channel');}}return v;}
export function color(v:unknown):number[]{if(!Array.isArray(v)||v.length!==4||v.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>1))return fail('color requires straight linear RGBA in [0,1]');return [v[0]*v[3],v[1]*v[3],v[2]*v[3],v[3]];}
export function write(v:DataView,i:number,p:readonly number[]){const a=clamp(p[3]);for(let c=0;c<3;c++)v.setFloat32(i+c*4,clamp(p[c],0,a),true);v.setFloat32(i+12,a,true);}
export function input(task:EvaluationTask,port:string){const a=task.inputs.filter(i=>i.port===port);if(a.length!==1)return fail('expected one input '+port);const i=a[0],r=rect(i.produced.region);if(!contains(r,i.requested.region))fail('producer does not cover required input');return {r,v:checkPixels(i.bytes,r)};}
export function pixel(a:ReturnType<typeof input>,x:number,y:number,c:number){return a.v.getFloat32(index(a.r,x,y)+c*4,true);}
/** Presentation conversion only: unpremultiply, apply sRGB transfer, quantize. */
export function toSrgb8(bytes:Uint8Array,region:Rect):Uint8Array{const r=rect(region),v=checkPixels(bytes,r),out=new Uint8Array(count(r)*4);for(let i=0,j=0;i<bytes.length;i+=16,j+=4){const a=v.getFloat32(i+12,true);for(let c=0;c<3;c++){const l=a===0?0:clamp(v.getFloat32(i+c*4,true)/a);out[j+c]=Math.round(255*(l<=0.0031308?12.92*l:1.055*l**(1/2.4)-0.055));}out[j+3]=Math.round(255*a);}return out;}

export const vec=(id:string):ParameterSpec=>({id,kind:'vector',size:4});
export const num=(id:string,min:number,max:number):ParameterSpec=>({id,kind:'number',min,max});
const image=(id:string)=>({id,type:{kind:'image'}});
function freezeData<T>(value:T):T{if(value&&typeof value==='object'){for(const child of Object.values(value))freezeData(child);Object.freeze(value);}return value;}
export function imageOperator(id:string,inputs:readonly string[],parameters:readonly ParameterSpec[],evaluate:ArtifactEvaluator,options:Readonly<{mode?:'tile'|'frame';spatial?:SpatialRule;scratchBytesPerPixel?:number}>={}):OperatorEntry{
  const signature={id,version:1,inputs:inputs.map(image),outputs:[image('image')]};
  const contract={id,version:1,mode:options.mode??'tile',determinism:'pure',backends:['cpu'],parameters,resources:[],outputs:[{port:'image',inputs:inputs.map(port=>({port,spatial:options.spatial??{kind:'same'},offsets:[{numerator:'0',denominator:'1'}]})),outputBytesPerPixel:16}],fixedScratchBytes:0,scratchBytesPerPixel:options.scratchBytesPerPixel??0};
  return Object.freeze({signature:freezeData(structuredClone(signature)),contract:freezeData(structuredClone(contract)),evaluate});
}
export function allocate(task:EvaluationTask){const r=task.plan.request.region,bytes=new Uint8Array(count(r)*16);return {r,bytes,out:view(bytes),p:task.plan.parameters,b:task.domain.bounds};}
