/** Porter-Duff source-over in premultiplied linear light. */
import {allocate,input,pixel,write,index,imageOperator,num,vec,fail} from '@graphics/pixel-core';
import type {OperatorPackage} from '@graphics/operator-library';
const over=imageOperator('cpu.over',['background','foreground'],[],task=>{const {r,bytes,out}=allocate(task),bg=input(task,'background'),fg=input(task,'foreground');for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){const k=1-pixel(fg,x,y,3);write(out,index(r,x,y),[0,1,2,3].map(c=>pixel(fg,x,y,c)+pixel(bg,x,y,c)*k));}return bytes;});
export const COMPOSITING:OperatorPackage=Object.freeze({id:'graphics.compositing',revision:'1.0.0',operators:Object.freeze([over])});

/** Optional studio operator: scale premultiplied RGB and alpha together. */
const opacity=imageOperator('composite.opacity',['image'],[num('opacity',0,1)],task=>{const {r,bytes,out,p}=allocate(task),src=input(task,'image'),k=p.opacity as number;for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++)write(out,index(r,x,y),[0,1,2,3].map(c=>pixel(src,x,y,c)*k));return bytes;});
export const OPACITY:OperatorPackage=Object.freeze({id:'graphics.opacity',revision:'1.0.0',operators:Object.freeze([opacity])});

/** Inverse mapped bilinear sampling of premultiplied linear RGBA. Full input
 * dependency is conservative; output remains tile-addressable. */
const affine=imageOperator('composite.affine',['image'],[vec('transform'),num('opacity',0,1)],task=>{
 const {r,bytes,out,p,b}=allocate(task),src=input(task,'image');
 const [tx,ty,deg,scale]=p.transform as readonly number[],opacity=p.opacity as number;
 if(![tx,ty,deg,scale].every(Number.isFinite)||Math.abs(tx)>640||Math.abs(ty)>640||Math.abs(deg)>180||scale<.25||scale>2)fail('invalid affine transform');
 const angle=deg*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle),cx=b.x+b.width/2,cy=b.y+b.height/2;
 const sample=(x:number,y:number,c:number)=>x<src.r.x||y<src.r.y||x>=src.r.x+src.r.width||y>=src.r.y+src.r.height?0:pixel(src,x,y,c);
 for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){
  const dx=x+.5-cx-tx,dy=y+.5-cy-ty,sx=(cos*dx+sin*dy)/scale+cx-.5,sy=(-sin*dx+cos*dy)/scale+cy-.5;
  const ix=Math.floor(sx),iy=Math.floor(sy),u=sx-ix,v=sy-iy;
  write(out,index(r,x,y),[0,1,2,3].map(c=>opacity*((sample(ix,iy,c)*(1-u)+sample(ix+1,iy,c)*u)*(1-v)+(sample(ix,iy+1,c)*(1-u)+sample(ix+1,iy+1,c)*u)*v)));
 }
 return bytes;
},{spatial:{kind:'full'}});
export const AFFINE:OperatorPackage=Object.freeze({id:'graphics.affine',revision:'1.0.0',operators:Object.freeze([affine])});
