import {validateBrush,evaluateBrush} from './brush.ts';
import {processInput,DEFAULT_PIPELINE_SETTINGS} from './pipeline.ts';
import type {PipelineSettings} from './pipeline.ts';
import {validateScatter,scatterSample} from './scatter.ts';
import type {InputTrace} from './index.ts';
/** B054: immutable geometric deposits in surface-local CSS pixels. Size is radius. */
export function planDeposits(trace:InputTrace,definition:unknown,settings:PipelineSettings=DEFAULT_PIPELINE_SETTINGS,scatter?:unknown){
 const brush=validateBrush(definition),input=processInput(trace,settings);
 const profile=scatter===undefined?undefined:validateScatter(scatter);
 const points=input.points;
 const deposits=input.committable?points.map((p,index)=>{
  const inclination=p.direction===null?null:Math.acos(Math.max(0,Math.min(1,p.direction[2])))*180/Math.PI;
  const signals=Object.freeze({pressure:p.response,speed:p.motion?.speed??null,inclination,twist:p.twist});
  const value=evaluateBrush(brush,signals),root=Math.sqrt(value.aspect);
  const jitter=profile?scatterSample(profile,index):undefined;
  // Clamp the scalar radius before applying aspect, preserving the ellipse ratio and rasterizer bounds.
  const size=jitter?Math.max(.1,Math.min(256,value.size*jitter.sizeScale)):value.size;
  let angle=value.angle+(jitter?.angleOffset??0);
  if(angle>360||angle< -360)angle%=360;
  return Object.freeze({index,x:p.x+(jitter?.dx??0),y:p.y+(jitter?.dy??0),distance:p.distance,elapsedMs:p.elapsedMs,rx:size*root,ry:size/root,angle,opacity:value.opacity*(jitter?.opacityScale??1),signals,fromSequence:p.fromSequence,toSequence:p.toSequence,fraction:p.fraction});
 }):[];
 return Object.freeze({version:1 as const,brush,settings:input.settings,...(profile?{scatter:profile}:{}),committable:input.committable,pathLength:input.resampled.pathLength,tailDistance:input.resampled.tailDistance,terminal:input.terminal,deposits:Object.freeze(deposits)});
}
