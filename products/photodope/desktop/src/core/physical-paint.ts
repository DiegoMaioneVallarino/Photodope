import {processInput,DEFAULT_PIPELINE_SETTINGS} from '@graphics/physical-input/pipeline';
import type {PipelineSettings} from '@graphics/physical-input/pipeline';
import type {InputTrace} from '@graphics/physical-input';
import {PAINT_LIMITS,PaintHost} from './paint-host.ts';
import type {Brush,Point} from './paint-host.ts';

/** Explicit product policy, not a physical measurement: missing pressure=.5,
 * mouse contact=1; preserve pen/touch release taper when endpoint moves. */
export function physicalPaintPoints(trace:InputTrace,settings:PipelineSettings=DEFAULT_PIPELINE_SETTINGS){
  const result=processInput(trace,settings);
  if(!result.committable)throw new Error('Only completed physical gestures may paint');
  const {surface,samples}=result.record.trace,device=samples[0]!.device;
  const points:Point[]=[];
  const add=(p:typeof result.points[number])=>{
    const next=Object.freeze({x:Math.max(0,Math.min(PAINT_LIMITS.width,p.x/surface.width*PAINT_LIMITS.width)),y:Math.max(0,Math.min(PAINT_LIMITS.height,p.y/surface.height*PAINT_LIMITS.height)),pressure:device==='mouse'?1:p.response??.5});
    const last=points.at(-1);if(last&&last.x===next.x&&last.y===next.y)return;
    points.push(next);
  };
  for(const p of result.points)add(p);
  if(result.terminal)add(result.terminal);
  return Object.freeze({result,points:Object.freeze(points),segments:Math.max(1,points.length-1)});
}
/** Validate and preflight before opening a draft; cancel only our own draft on failure. */
export function commitPhysicalPaint(host:PaintHost,trace:InputTrace,brush:Brush,settings:PipelineSettings=DEFAULT_PIPELINE_SETTINGS){
  if(host.draft)throw new Error('Paint draft already active');
  const prepared=physicalPaintPoints(trace,settings);
  if(host.segments+prepared.segments>PAINT_LIMITS.segments)throw new RangeError('Physical stroke exceeds paint segment budget');
  try{host.begin(prepared.points[0]!,brush);for(const p of prepared.points.slice(1))host.append(p);const frame=host.commit();return Object.freeze({...prepared,frame});}catch(e){host.cancel();throw e;}
}
