/** B055: elliptical tip, deterministic 4x4 subpixel coverage in linear SDR. */
import {allocate,input,pixel,write,index,imageOperator,vec,num,color,clamp,fail} from '@graphics/pixel-core';
export const tip=imageOperator('stroke.tip',['background'],[vec('geometry'),num('angle',-360,360),num('hardness',0,1),vec('color')],task=>{
 const {r,bytes,out,p}=allocate(task),bg=input(task,'background'),ink=color(p.color);
 const [cx,cy,rx,ry]=p.geometry as readonly number[],angle=p.angle as number,h=p.hardness as number;
 if(![cx,cy,rx,ry,angle,h].every(Number.isFinite)||Math.abs(cx)>1e7||Math.abs(cy)>1e7||rx<.03||ry<.03||rx>725||ry>725||Math.abs(angle)>360||h<0||h>1)fail('invalid tip geometry');
 const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180);
 const ex=Math.hypot(rx*c,ry*s),ey=Math.hypot(rx*s,ry*c);
 for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){
  let coverage=0;
  if(x+1>cx-ex&&x<cx+ex&&y+1>cy-ey&&y<cy+ey){
   for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    const dx=x+(i+.5)/4-cx,dy=y+(j+.5)/4-cy,d=Math.hypot((c*dx+s*dy)/rx,(-s*dx+c*dy)/ry);
    coverage+=d<=h?1:d>=1?0:clamp((1-d)/(1-h));
   }
   coverage/=16;
  }
  const k=1-ink[3]*coverage;write(out,index(r,x,y),[0,1,2,3].map(ch=>ink[ch]*coverage+pixel(bg,x,y,ch)*k));
 }
 return bytes;
});
