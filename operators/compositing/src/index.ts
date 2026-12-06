/** Porter-Duff source-over in premultiplied linear light. */
import {allocate,input,pixel,write,index,imageOperator} from '@graphics/pixel-core';
import type {OperatorPackage} from '@graphics/operator-library';
const over=imageOperator('cpu.over',['background','foreground'],[],task=>{const {r,bytes,out}=allocate(task),bg=input(task,'background'),fg=input(task,'foreground');for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){const k=1-pixel(fg,x,y,3);write(out,index(r,x,y),[0,1,2,3].map(c=>pixel(fg,x,y,c)+pixel(bg,x,y,c)*k));}return bytes;});
export const COMPOSITING:OperatorPackage=Object.freeze({id:'graphics.compositing',revision:'1.0.0',operators:Object.freeze([over])});
