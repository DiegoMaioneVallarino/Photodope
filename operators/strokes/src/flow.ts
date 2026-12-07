/** B056: accumulate a transparent stroke separately, then apply stroke opacity once. */
import {allocate,input,pixel,write,index,imageOperator,num} from '@graphics/pixel-core';
export const strokeFinish=imageOperator('stroke.finish',['background','stroke'],[num('opacity',0,1)],task=>{
 const {r,bytes,out,p}=allocate(task),bg=input(task,'background'),stroke=input(task,'stroke'),opacity=p.opacity as number;
 for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){
  const k=1-pixel(stroke,x,y,3)*opacity;
  write(out,index(r,x,y),[0,1,2,3].map(c=>pixel(stroke,x,y,c)*opacity+pixel(bg,x,y,c)*k));
 }
 return bytes;
});
