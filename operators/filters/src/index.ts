/** Regional filters. */
import {allocate,input,pixel,write,index,fail,CPU_LIMITS,imageOperator,num} from '@graphics/pixel-core';
import type {OperatorPackage} from '@graphics/operator-library';
import type {EvaluationTask} from '@graphics/incremental-engine';
import type {Rect} from '@graphics/operator-contracts';
/** Box average of in-domain pixels, not edge replication or Gaussian blur.
 * Integral image uses Float64 accumulation; actual scratch is bounded separately. */
function blur(task:EvaluationTask,out:DataView,r:Rect){const a=input(task,'input'),needed=task.inputs[0].requested.region,rad=Math.ceil(task.plan.parameters.radius as number),stride=(needed.width+1)*4,entries=stride*(needed.height+1);if(entries*8>CPU_LIMITS.scratchBytes)fail('blur scratch budget exceeded');const sum=new Float64Array(entries);
  for(let y=0;y<needed.height;y++){const row=[0,0,0,0];for(let x=0;x<needed.width;x++){const i=(y+1)*stride+(x+1)*4;for(let c=0;c<4;c++){row[c]+=pixel(a,needed.x+x,needed.y+y,c);sum[i+c]=sum[i-stride+c]+row[c];}}}
  for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){const l=Math.max(needed.x,x-rad)-needed.x,t=Math.max(needed.y,y-rad)-needed.y,h=Math.min(needed.x+needed.width,x+rad+1)-needed.x,b=Math.min(needed.y+needed.height,y+rad+1)-needed.y,n=(h-l)*(b-t),p=[0,0,0,0];for(let c=0;c<4;c++)p[c]=(sum[b*stride+h*4+c]-sum[t*stride+h*4+c]-sum[b*stride+l*4+c]+sum[t*stride+l*4+c])/n;write(out,index(r,x,y),p);}}
const boxBlur=imageOperator('cpu.box-blur',['input'],[num('radius',0,CPU_LIMITS.radius)],task=>{const {r,bytes,out}=allocate(task);blur(task,out,r);return bytes;},{spatial:{kind:'halo',radius:{kind:'parameter',id:'radius'}},scratchBytesPerPixel:32});
export const FILTERS:OperatorPackage=Object.freeze({id:'graphics.filters',revision:'1.0.0',operators:Object.freeze([boxBlur])});
