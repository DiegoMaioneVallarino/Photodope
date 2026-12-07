/** B058: versioned, stateless random-access modulation of geometric deposits.
 * No ambient randomness, device state or render-order dependency. */
export type ScatterProfile=Readonly<{version:1;seed:number;offset:number;sizeJitter:number;angleJitter:number;opacityJitter:number}>;
export const SCATTER_LIMITS=Object.freeze({seed:0xffffffff,offset:256,sizeJitter:1,angleJitter:180,opacityJitter:1});
function number(value:unknown,max:number):number{
 if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>max)throw new RangeError('Invalid scatter number');
 return value===0?0:value;
}
export function validateScatter(raw:unknown):ScatterProfile{
 const keys=['version','seed','offset','sizeJitter','angleJitter','opacityJitter'];
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==keys.length||keys.some(k=>!Object.hasOwn(raw,k)))throw new RangeError('Invalid scatter fields');
 const p=raw as Record<string,unknown>,seed=number(p.seed,SCATTER_LIMITS.seed);
 if(p.version!==1||!Number.isInteger(seed))throw new RangeError('Invalid scatter version or seed');
 return Object.freeze({version:1,seed,offset:number(p.offset,SCATTER_LIMITS.offset),sizeJitter:number(p.sizeJitter,1),angleJitter:number(p.angleJitter,180),opacityJitter:number(p.opacityJitter,1)});
}
/** 32-bit integer avalanche; channels 0..4 are fixed by v1. Not cryptographic. */
function unit(seed:number,index:number,channel:number):number{
 let h=(seed+Math.imul(index,0x9e3779b9)+Math.imul(channel+1,0x85ebca6b))>>>0;
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);h=(h^(h>>>16))>>>0;
 return h/0x100000000;
}
export function scatterSample(raw:unknown,index:number){
 const p=validateScatter(raw);
 if(!Number.isSafeInteger(index)||index<0||index>0xffffffff)throw new RangeError('Invalid scatter index');
 const radius=p.offset*Math.sqrt(unit(p.seed,index,0)),theta=2*Math.PI*unit(p.seed,index,1);
 return Object.freeze({dx:p.offset===0?0:radius*Math.cos(theta),dy:p.offset===0?0:radius*Math.sin(theta),sizeScale:1+p.sizeJitter*(2*unit(p.seed,index,2)-1),angleOffset:p.angleJitter*(2*unit(p.seed,index,3)-1),opacityScale:1-p.opacityJitter*unit(p.seed,index,4)});
}
