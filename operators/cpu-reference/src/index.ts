/** B020: trusted, deterministic CPU image operators. Pixel artifacts are packed
 * little-endian Float32 RGBA, premultiplied linear sRGB, normalized SDR [0,1]. */
import {OperatorCatalog} from '@graphics/graph-ir';
import {ContractCatalog,rect,requiredInputs} from '@graphics/operator-contracts';
import type {Rect} from '@graphics/operator-contracts';
import type {EvaluationTask,EvaluationInput} from '@graphics/incremental-engine';
export const PIXEL_FORMAT='rgba32f-le-premultiplied-linear-srgb' as const;
export const CPU_LIMITS=Object.freeze({pixels:524288,scratchBytes:32*1024*1024,radius:64});
export class CpuError extends Error {readonly code='CPU_REFERENCE';constructor(message:string){super(message);this.name='CpuError';}}
const fail=(message:string):never=>{throw new CpuError(message);};
const vec=(id:string)=>({id,kind:'vector',size:4});
const num=(id:string,min:number,max:number)=>({id,kind:'number',min,max});
const image=(id:string)=>({id,type:{kind:'image'}});
const definitions=[
  {id:'cpu.solid',inputs:[],parameters:[vec('color')]},
  {id:'cpu.gradient',inputs:[],parameters:[vec('start'),vec('end'),{id:'vertical',kind:'boolean'}]},
  {id:'cpu.checker',inputs:[],parameters:[vec('a'),vec('b'),num('size',1,1024)]},
  {id:'cpu.box-blur',inputs:['input'],parameters:[num('radius',0,CPU_LIMITS.radius)]},
  {id:'cpu.over',inputs:['background','foreground'],parameters:[]},
  {id:'cpu.global-mean',inputs:['input'],parameters:[]},
];
const signatures=definitions.map(d=>({id:d.id,version:1,inputs:d.inputs.map(image),outputs:[image('image')]}));
const contracts={version:1,operators:definitions.map(d=>({id:d.id,version:1,mode:d.id==='cpu.global-mean'?'frame':'tile',determinism:'pure',backends:['cpu'],parameters:d.parameters,resources:[],outputs:[{port:'image',inputs:d.inputs.map(port=>({port,spatial:d.id==='cpu.box-blur'?{kind:'halo',radius:{kind:'parameter',id:'radius'}}:d.id==='cpu.global-mean'?{kind:'full'}:{kind:'same'},offsets:[{numerator:'0',denominator:'1'}]})),outputBytesPerPixel:16}],fixedScratchBytes:0,scratchBytesPerPixel:d.id==='cpu.box-blur'?32:0}))};
const catalog=new ContractCatalog(contracts,new OperatorCatalog(signatures));
// Only the host-owned catalog can select executable implementations.
export const CPU_SIGNATURES_JSON=JSON.stringify(signatures);
export const CPU_CONTRACTS_JSON=JSON.stringify(contracts);
export const CPU_OPERATORS=Object.freeze(definitions.map(d=>d.id+'@1'));
const clamp=(n:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
function count(r:Rect){const n=r.width*r.height;if(!Number.isSafeInteger(n)||n>CPU_LIMITS.pixels)fail('pixel budget exceeded');return n;}
const contains=(a:Rect,b:Rect)=>a.x<=b.x&&a.y<=b.y&&a.x+a.width>=b.x+b.width&&a.y+a.height>=b.y+b.height;
const index=(r:Rect,x:number,y:number)=>((y-r.y)*r.width+x-r.x)*16;
function view(bytes:Uint8Array){return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);}
function checkPixels(bytes:Uint8Array,r:Rect){if(bytes.byteLength!==count(r)*16)fail('invalid pixel artifact length');const v=view(bytes);for(let i=0;i<bytes.byteLength;i+=16){const a=v.getFloat32(i+12,true);if(!Number.isFinite(a)||a<0||a>1)fail('invalid alpha');for(let c=0;c<3;c++){const x=v.getFloat32(i+c*4,true);if(!Number.isFinite(x)||x<0||x>a)fail('invalid premultiplied channel');}}return v;}
function color(v:unknown):number[]{if(!Array.isArray(v)||v.length!==4||v.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>1))return fail('color requires straight linear RGBA in [0,1]');return [v[0]*v[3],v[1]*v[3],v[2]*v[3],v[3]];}
function write(v:DataView,i:number,p:readonly number[]){const a=clamp(p[3]);for(let c=0;c<3;c++)v.setFloat32(i+c*4,clamp(p[c],0,a),true);v.setFloat32(i+12,a,true);}
function input(task:EvaluationTask,port:string){const a=task.inputs.filter(i=>i.port===port);if(a.length!==1)return fail('expected one input '+port);const i=a[0],r=rect(i.produced.region);if(!contains(r,i.requested.region))fail('producer does not cover required input');return {r,v:checkPixels(i.bytes,r)};}
function pixel(a:ReturnType<typeof input>,x:number,y:number,c:number){return a.v.getFloat32(index(a.r,x,y)+c*4,true);}
function verifyTask(task:EvaluationTask){const {id,version}=task.plan.operator;if(!CPU_OPERATORS.includes(id+'@'+version))fail('unsupported CPU operator');if(JSON.stringify(task.contract)!==JSON.stringify(catalog.get(id,version))||JSON.stringify(task.signature)!==JSON.stringify(catalog.signature(id,version)))fail('CPU catalog mismatch');const expected=requiredInputs(catalog,task.plan.operator,task.port,task.plan.request,task.domain,task.plan.parameters,Object.fromEntries(task.plan.resources.map(r=>[r.slot,r.hash])));if(JSON.stringify(expected)!==JSON.stringify(task.plan))fail('CPU plan mismatch');if(task.inputs.length!==expected.inputs.length)fail('input count mismatch');for(const [n,e] of expected.inputs.entries()){const i:EvaluationInput=task.inputs[n];if(i.port!==e.port||JSON.stringify(i.requested)!==JSON.stringify(e.request)||JSON.stringify({...i.produced,region:e.request.region})!==JSON.stringify(e.request))fail('input request mismatch');}return id;}
/** Box average of in-domain pixels, not edge replication or Gaussian blur.
 * Integral image uses Float64 accumulation; actual scratch is bounded separately. */
function blur(task:EvaluationTask,out:DataView,r:Rect){const a=input(task,'input'),needed=task.inputs[0].requested.region,rad=Math.ceil(task.plan.parameters.radius as number),stride=(needed.width+1)*4,entries=stride*(needed.height+1);if(entries*8>CPU_LIMITS.scratchBytes)fail('blur scratch budget exceeded');const sum=new Float64Array(entries);
  for(let y=0;y<needed.height;y++){const row=[0,0,0,0];for(let x=0;x<needed.width;x++){const i=(y+1)*stride+(x+1)*4;for(let c=0;c<4;c++){row[c]+=pixel(a,needed.x+x,needed.y+y,c);sum[i+c]=sum[i-stride+c]+row[c];}}}
  for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){const l=Math.max(needed.x,x-rad)-needed.x,t=Math.max(needed.y,y-rad)-needed.y,h=Math.min(needed.x+needed.width,x+rad+1)-needed.x,b=Math.min(needed.y+needed.height,y+rad+1)-needed.y,n=(h-l)*(b-t),p=[0,0,0,0];for(let c=0;c<4;c++)p[c]=(sum[b*stride+h*4+c]-sum[t*stride+h*4+c]-sum[b*stride+l*4+c]+sum[t*stride+l*4+c])/n;write(out,index(r,x,y),p);}}
export function evaluateCpu(task:EvaluationTask):Uint8Array{
  const id=verifyTask(task),r=task.plan.request.region,p=task.plan.parameters,b=task.domain.bounds,bytes=new Uint8Array(count(r)*16),out=view(bytes);
  if(id==='cpu.box-blur'){blur(task,out,r);return bytes;}
  // Full-frame reduction: average premultiplied channels, including alpha.
  // Output is an image so it can feed existing tile operators without a new port type.
  if(id==='cpu.global-mean'){
    const a=input(task,'input'),sum=[0,0,0,0],n=count(b);
    for(let y=b.y;y<b.y+b.height;y++)for(let x=b.x;x<b.x+b.width;x++)for(let c=0;c<4;c++)sum[c]+=pixel(a,x,y,c);
    const mean=sum.map(v=>v/n);for(let i=0;i<bytes.length;i+=16)write(out,i,mean);
    return bytes;
  }
  if(id==='cpu.over'){const bg=input(task,'background'),fg=input(task,'foreground');for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){const k=1-pixel(fg,x,y,3);write(out,index(r,x,y),[0,1,2,3].map(c=>pixel(fg,x,y,c)+pixel(bg,x,y,c)*k));}return bytes;}
  const a=color(id==='cpu.solid'?p.color:id==='cpu.gradient'?p.start:p.a),z=id==='cpu.solid'?a:color(id==='cpu.gradient'?p.end:p.b);
  for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){let v=a;if(id==='cpu.gradient'){const t=p.vertical?(y-b.y)/Math.max(1,b.height-1):(x-b.x)/Math.max(1,b.width-1);v=a.map((n,c)=>n+(z[c]-n)*t);}else if(id==='cpu.checker'){const size=Math.ceil(p.size as number);v=(Math.floor((x-b.x)/size)+Math.floor((y-b.y)/size))%2===0?a:z;}write(out,index(r,x,y),v);}
  return bytes;
}
/** Presentation conversion only: unpremultiply, apply sRGB transfer, quantize. */
export function toSrgb8(bytes:Uint8Array,region:Rect):Uint8Array{const r=rect(region),v=checkPixels(bytes,r),out=new Uint8Array(count(r)*4);for(let i=0,j=0;i<bytes.length;i+=16,j+=4){const a=v.getFloat32(i+12,true);for(let c=0;c<3;c++){const l=a===0?0:clamp(v.getFloat32(i+c*4,true)/a);out[j+c]=Math.round(255*(l<=0.0031308?12.92*l:1.055*l**(1/2.4)-0.055));}out[j+3]=Math.round(255*a);}return out;}
