/** B034: deterministic pressure-varying capsule segment over an image.
 * Coordinates are document pixels, radii are pixels, color is straight linear SDR.
 * Coverage is a one-pixel analytic ramp, not a physical brush simulation. */
import {allocate,input,pixel,write,index,imageOperator,vec,color,clamp,fail} from '@graphics/pixel-core';
import type {OperatorPackage} from '@graphics/operator-library';
const segment=imageOperator('stroke.segment',['background'],[vec('endpoints'),{id:'radii',kind:'vector',size:2},vec('color')],task=>{
  const {r,bytes,out,p}=allocate(task),bg=input(task,'background'),ink=color(p.color);
  const [ax,ay,bx,by]=p.endpoints as readonly number[],[ra,rb]=p.radii as readonly number[];
  if([ax,ay,bx,by].some(v=>!Number.isFinite(v)||Math.abs(v)>1e6)||[ra,rb].some(v=>!Number.isFinite(v)||v<0.1||v>128))fail('invalid stroke geometry');
  const dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy;
  for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){
    const t=len===0?0:clamp(((x+.5-ax)*dx+(y+.5-ay)*dy)/len),radius=len===0?Math.max(ra,rb):ra+(rb-ra)*t;
    const coverage=clamp(radius+.5-Math.hypot(x+.5-ax-dx*t,y+.5-ay-dy*t)),k=1-ink[3]*coverage;
    write(out,index(r,x,y),[0,1,2,3].map(c=>ink[c]*coverage+pixel(bg,x,y,c)*k));
  }
  return bytes;
});
export const STROKES:OperatorPackage=Object.freeze({id:'graphics.strokes',revision:'1.0.0',operators:Object.freeze([segment])});

import {tip,texturedTip} from './tip.ts';
export const BRUSH_TIPS:OperatorPackage=Object.freeze({id:'graphics.brush-tips',revision:'1.0.0',operators:Object.freeze([tip])});

import {strokeFinish} from './flow.ts';
export const BRUSH_FLOW:OperatorPackage=Object.freeze({id:'graphics.brush-flow',revision:'1.0.0',operators:Object.freeze([strokeFinish])});

export const TEXTURED_TIPS:OperatorPackage=Object.freeze({id:'graphics.textured-tips',revision:'1.0.0',operators:Object.freeze([texturedTip])});
export {validateTipTexture,createTipMask,TEXTURE_KINDS} from './texture.ts';
export type {TipTexture,TextureKind} from './texture.ts';
