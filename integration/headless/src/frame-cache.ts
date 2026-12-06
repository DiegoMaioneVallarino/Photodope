/** B030: portable preview reduction and content identity. No filesystem access. */
import {canonicalJson,sha256} from '@graphics/recovery';
import type {Rect} from '@graphics/operator-contracts';
export type ProxyFactor=1|2|4;
export interface FrameCache {
  /** Trusted storage adapter. Return detached verified bytes or null. */
  read(key:string,expectedBytes:number):Promise<Uint8Array|null>;
  write(key:string,bytes:Uint8Array):Promise<boolean>;
}
// Bump whenever CPU semantics, assembly, pixel format or proxy algorithm changes.
export const FRAME_CACHE_REVISION='cpu-reference-frame-v1';
export function proxyFactor(value:unknown):ProxyFactor{
  if(value!==1&&value!==2&&value!==4)throw new RangeError('proxy factor must be 1, 2 or 4');return value;
}
export async function frameIdentity(value:unknown):Promise<string>{return sha256(new TextEncoder().encode(canonicalJson(value)));}
export function proxyRegion(source:Rect,factor:ProxyFactor):Rect{
  proxyFactor(factor);
  if(!Number.isSafeInteger(source.width)||!Number.isSafeInteger(source.height)||source.width<1||source.height<1||source.width*source.height>524288||!Number.isSafeInteger(source.x)||!Number.isSafeInteger(source.y))throw new RangeError('invalid proxy source extent');
  return Object.freeze(factor===1?{...source}:{x:0,y:0,width:Math.ceil(source.width/factor),height:Math.ceil(source.height/factor)});
}
/** Box average in premultiplied linear light, anchored to requested source ROI.
 * Partial edge blocks use their actual pixel count. No unpremultiply/gamma here. */
export function reduceFrame(bytes:Uint8Array,source:Rect,factor:ProxyFactor):Uint8Array{
  const r=proxyRegion(source,factor);
  if(!(bytes instanceof Uint8Array)||bytes.byteLength!==source.width*source.height*16)throw new RangeError('invalid source pixel bytes');
  if(factor===1)return new Uint8Array(bytes);
  const out=new Uint8Array(r.width*r.height*16),src=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),dst=new DataView(out.buffer);
  for(let y=0;y<r.height;y++)for(let x=0;x<r.width;x++){
    const sums=[0,0,0,0],x1=Math.min(source.width,(x+1)*factor),y1=Math.min(source.height,(y+1)*factor);let count=0;
    for(let sy=y*factor;sy<y1;sy++)for(let sx=x*factor;sx<x1;sx++){
      const offset=(sy*source.width+sx)*16;
      for(let c=0;c<4;c++){const v=src.getFloat32(offset+c*4,true);if(!Number.isFinite(v))throw new Error('non-finite source pixel');sums[c]+=v;}count++;
    }
    for(let c=0;c<4;c++)dst.setFloat32((y*r.width+x)*16+c*4,sums[c]/count,true);
  }
  return out;
}
