/** B055: elliptical tip, deterministic 4x4 subpixel coverage in linear SDR. */
import {createTipMask,TEXTURE_KINDS} from './texture.ts';
import {allocate,input,pixel,write,index,imageOperator,vec,num,color,clamp,fail} from '@graphics/pixel-core';
const params=[vec('geometry'),num('angle',-360,360),num('hardness',0,1),vec('color')];
function raster(task:Parameters<Parameters<typeof imageOperator>[3]>[0],mask?:(u:number,v:number)=>number){
 const {r,bytes,out,p}=allocate(task),bg=input(task,'background'),ink=color(p.color);
 const [cx,cy,rx,ry]=p.geometry as readonly number[],angle=p.angle as number,h=p.hardness as number;
 if(![cx,cy,rx,ry,angle,h].every(Number.isFinite)||Math.abs(cx)>1e7||Math.abs(cy)>1e7||rx<.03||ry<.03||rx>725||ry>725||Math.abs(angle)>360||h<0||h>1)fail('invalid tip geometry');
 const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180);
 const ex=Math.hypot(rx*c,ry*s),ey=Math.hypot(rx*s,ry*c);
 for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){
  let coverage=0;
  if(x+1>cx-ex&&x<cx+ex&&y+1>cy-ey&&y<cy+ey){
   for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    const dx=x+(i+.5)/4-cx,dy=y+(j+.5)/4-cy,u=(c*dx+s*dy)/rx,v=(-s*dx+c*dy)/ry,d=Math.hypot(u,v);
    const radial=d<=h?1:d>=1?0:clamp((1-d)/(1-h));
    coverage+=mask&&radial>0?radial*mask(u,v):radial;
   }
   coverage/=16;
  }
  const k=1-ink[3]*coverage;write(out,index(r,x,y),[0,1,2,3].map(ch=>ink[ch]*coverage+pixel(bg,x,y,ch)*k));
 }
 return bytes;
 }
export const tip=imageOperator('stroke.tip',['background'],params,task=>raster(task));
export const texturedTip=imageOperator('stroke.textured-tip',['background'],[...params,vec('texture')],task=>{
 const [kind,frequency,amount,seed]=task.plan.parameters.texture as readonly number[];
 const mask=createTipMask({version:1,kind:TEXTURE_KINDS[kind],frequency,amount,seed});
 return raster(task,mask);
});
