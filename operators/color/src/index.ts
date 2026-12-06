/** Color analysis and optional color transformation. */
import {allocate,input,pixel,write,index,count,imageOperator} from '@graphics/pixel-core';
import type {OperatorPackage} from '@graphics/operator-library';
const mean=imageOperator('cpu.global-mean',['input'],[],task=>{const {bytes,out,b}=allocate(task),a=input(task,'input'),sum=[0,0,0,0],n=count(b);for(let y=b.y;y<b.y+b.height;y++)for(let x=b.x;x<b.x+b.width;x++)for(let c=0;c<4;c++)sum[c]+=pixel(a,x,y,c);const m=sum.map(v=>v/n);for(let i=0;i<bytes.length;i+=16)write(out,i,m);return bytes;},{mode:'frame',spatial:{kind:'full'}});
export const COLOR_ANALYSIS:OperatorPackage=Object.freeze({id:'graphics.color-analysis',revision:'1.0.0',operators:Object.freeze([mean])});
// Invert straight linear RGB while preserving alpha: premultiplied result is a-rgb.
const invert=imageOperator('color.invert',['input'],[],task=>{const {r,bytes,out}=allocate(task),a=input(task,'input');for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){const alpha=pixel(a,x,y,3);write(out,index(r,x,y),[alpha-pixel(a,x,y,0),alpha-pixel(a,x,y,1),alpha-pixel(a,x,y,2),alpha]);}return bytes;});
export const COLOR_TRANSFORMS:OperatorPackage=Object.freeze({id:'graphics.color-transforms',revision:'1.0.0',operators:Object.freeze([invert])});
