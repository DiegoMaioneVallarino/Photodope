import {INPUT_LIMITS} from './index.ts';
import type {InputSample,InputTrace} from './index.ts';

/** B048: causal finite differences in frozen surface-local CSS pixels and seconds.
 * Interval velocities are centered at interval midpoints, not instantaneous sensor readings. */
export const MOTION_LIMITS=Object.freeze({minIntervalMs:1});
export type Vector2=readonly [number,number];
export type MotionSample=Readonly<{
  sequence:number;elapsedMs:number;status:'initial'|'measured'|'short-interval'|'cancelled';
  intervalMs:number|null;distance:number;pathLength:number;
  velocity:Vector2|null;speed:number|null;heading:number|null;
  acceleration:Vector2|null;accelerationMagnitude:number|null;speedRate:number|null;
}>;
type Position=Readonly<Pick<InputSample,'sequence'|'elapsedMs'|'x'|'y'|'phase'|'pointerId'|'device'>>;
type Interval=Readonly<{velocity:Vector2;speed:number;midpointMs:number}>;
function vec(x:number,y:number):Vector2{return Object.freeze([x===0?0:x,y===0?0:y]);}
function position(s:InputSample):Position{
  if(s.version!==1||!Number.isInteger(s.sequence)||s.sequence<0||s.sequence>=INPUT_LIMITS.samples||!Number.isFinite(s.elapsedMs)||s.elapsedMs<0||s.elapsedMs>INPUT_LIMITS.durationMs||![s.x,s.y].every(x=>Number.isFinite(x)&&Math.abs(x)<=2*INPUT_LIMITS.coordinate)||!Number.isInteger(s.pointerId)||s.pointerId<0||s.pointerId>2147483647||!['mouse','pen','touch'].includes(s.device)||!['begin','move','end','cancel'].includes(s.phase))throw new RangeError('Invalid motion sample');
  return Object.freeze({sequence:s.sequence,elapsedMs:s.elapsedMs,x:s.x,y:s.y,phase:s.phase,pointerId:s.pointerId,device:s.device});
}
/** Constant memory per contact. Invalid input leaves the estimator unchanged. */
export class MotionTracker{
  #previous:Position|null=null;
  #interval:Interval|null=null;
  #pathLength=0;
  #last:MotionSample|null=null;
  get last(){return this.#last;}
  append(sample:InputSample):MotionSample{
    const p=position(sample),prev=this.#previous;
    if(!prev){if(p.sequence!==0||p.phase!=='begin'||p.elapsedMs!==0)throw new RangeError('Expected initial motion sample');}
    else if(prev.phase==='end'||prev.phase==='cancel'||p.phase==='begin'||p.sequence!==prev.sequence+1||p.pointerId!==prev.pointerId||p.device!==prev.device||p.elapsedMs<prev.elapsedMs)throw new RangeError('Invalid motion continuation');
    const dt=prev?p.elapsedMs-prev.elapsedMs:null;
    const distance=prev&&p.phase!=='cancel'?Math.hypot(p.x-prev.x,p.y-prev.y):0;
    const pathLength=this.#pathLength+distance;
    let status:MotionSample['status']=!prev?'initial':p.phase==='cancel'?'cancelled':'short-interval';
    let interval:Interval|null=null,heading:number|null=null,acceleration:Vector2|null=null,speedRate:number|null=null;
    if(prev&&p.phase!=='cancel'&&dt!==null&&dt>=MOTION_LIMITS.minIntervalMs){
      status='measured';const seconds=dt/1000;
      const velocity=vec((p.x-prev.x)/seconds,(p.y-prev.y)/seconds),speed=Math.hypot(...velocity);
      interval={velocity,speed,midpointMs:prev.elapsedMs+dt/2};
      if(speed!==0)heading=(Math.atan2(velocity[1],velocity[0])*180/Math.PI+360)%360;
      if(this.#interval){const delta=(interval.midpointMs-this.#interval.midpointMs)/1000;
        acceleration=vec((velocity[0]-this.#interval.velocity[0])/delta,(velocity[1]-this.#interval.velocity[1])/delta);
        speedRate=(speed-this.#interval.speed)/delta;
      }
    }
    const result:MotionSample=Object.freeze({sequence:p.sequence,elapsedMs:p.elapsedMs,status,intervalMs:dt,distance,pathLength,velocity:interval?.velocity??null,speed:interval?.speed??null,heading,acceleration,accelerationMagnitude:acceleration?Math.hypot(...acceleration):null,speedRate});
    this.#previous=p;this.#interval=interval;this.#pathLength=pathLength;this.#last=result;return result;
  }
}
/** Replay motion fields from a v1 trace. Aborted traces retain their measured prefix.
 * This is not a general InputTrace schema validator. */
export function deriveMotionTrace(trace:InputTrace):readonly MotionSample[]{
  if(trace.version!==1||!Array.isArray(trace.samples)||trace.samples.length<1||trace.samples.length>INPUT_LIMITS.samples||!['active','ended','cancelled'].includes(trace.state))throw new RangeError('Invalid motion trace');
  const terminal=trace.samples[trace.samples.length-1]!.phase;
  if((trace.state==='ended')!==(terminal==='end')||(terminal==='cancel'&&trace.state!=='cancelled'))throw new RangeError('Inconsistent motion trace state');
  const tracker=new MotionTracker();return Object.freeze(trace.samples.map(s=>tracker.append(s)));
}
