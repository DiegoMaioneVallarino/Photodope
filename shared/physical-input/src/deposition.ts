import {validateBrush,evaluateBrush} from './brush.ts';
import {processInput,DEFAULT_PIPELINE_SETTINGS} from './pipeline.ts';
import type {PipelineSettings} from './pipeline.ts';
import type {InputTrace} from './index.ts';
/** B054: immutable geometric deposits in surface-local CSS pixels. Size is radius. */
export function planDeposits(trace:InputTrace,definition:unknown,settings:PipelineSettings=DEFAULT_PIPELINE_SETTINGS){
 const brush=validateBrush(definition),input=processInput(trace,settings);
 const points=input.points;
 const deposits=input.committable?points.map((p,index)=>{
  const inclination=p.direction===null?null:Math.acos(Math.max(0,Math.min(1,p.direction[2])))*180/Math.PI;
  const signals=Object.freeze({pressure:p.response,speed:p.motion?.speed??null,inclination,twist:p.twist});
  const value=evaluateBrush(brush,signals),root=Math.sqrt(value.aspect);
  return Object.freeze({index,x:p.x,y:p.y,distance:p.distance,elapsedMs:p.elapsedMs,rx:value.size*root,ry:value.size/root,angle:value.angle,opacity:value.opacity,signals,fromSequence:p.fromSequence,toSequence:p.toSequence,fraction:p.fraction});
 }):[];
 return Object.freeze({version:1 as const,brush,settings:input.settings,committable:input.committable,pathLength:input.resampled.pathLength,tailDistance:input.resampled.tailDistance,terminal:input.terminal,deposits:Object.freeze(deposits)});
}
