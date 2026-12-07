import {INPUT_LIMITS,validateSurface} from './index.ts';
import type {InputSample,InputTrace,CaptureState,SurfaceRect} from './index.ts';

/** B050: causal adaptive exponential position filter. No prediction or pressure modification. */
export type StabilizationProfile=Readonly<{version:1;enabled:boolean;slowMs:number;fastMs:number;speedReference:number}>;
export const STABILIZATION_LIMITS=Object.freeze({minTimeMs:1,maxTimeMs:250,minSpeed:1,maxSpeed:100000});
export function stabilizationProfile(raw:StabilizationProfile):StabilizationProfile{
  if(!raw||raw.version!==1||typeof raw.enabled!=='boolean'||!Number.isFinite(raw.slowMs)||!Number.isFinite(raw.fastMs)||raw.fastMs<1||raw.slowMs>250||raw.fastMs>raw.slowMs||!Number.isFinite(raw.speedReference)||raw.speedReference<1||raw.speedReference>100000)throw new RangeError('Invalid stabilization profile');
  return Object.freeze({version:1,enabled:raw.enabled,slowMs:raw.slowMs,fastMs:raw.fastMs,speedReference:raw.speedReference});
}
export const DEFAULT_STABILIZATION_PROFILE=stabilizationProfile({version:1,enabled:true,slowMs:24,fastMs:4,speedReference:800});
export type StabilizedPoint=Readonly<{sequence:number;elapsedMs:number;rawX:number;rawY:number;x:number;y:number;offset:number;alpha:number|null;timeConstantMs:number|null;status:'initial'|'filtered'|'same-time'|'bypass'|'terminal'}>;
export type StabilizedTrace=Readonly<{version:1;profile:StabilizationProfile;state:CaptureState;surface:SurfaceRect;points:readonly StabilizedPoint[];maxOffset:number}>;
type Position=Readonly<Pick<InputSample,'sequence'|'elapsedMs'|'x'|'y'|'phase'|'pointerId'|'device'>>;
function position(s:InputSample):Position{
  if(!s||s.version!==1||!Number.isInteger(s.sequence)||s.sequence<0||s.sequence>=INPUT_LIMITS.samples||!Number.isFinite(s.elapsedMs)||s.elapsedMs<0||s.elapsedMs>INPUT_LIMITS.durationMs||![s.x,s.y].every(x=>Number.isFinite(x)&&Math.abs(x)<=2*INPUT_LIMITS.coordinate)||!Number.isInteger(s.pointerId)||s.pointerId<0||s.pointerId>2147483647||!['mouse','pen','touch'].includes(s.device)||!['begin','move','end','cancel'].includes(s.phase))throw new RangeError('Invalid stabilization sample');
  return Object.freeze({sequence:s.sequence,elapsedMs:s.elapsedMs,x:s.x,y:s.y,phase:s.phase,pointerId:s.pointerId,device:s.device});
}
/** Constant work per event, bounded diagnostic history. Invalid continuation is atomic. */
export class StrokeStabilizer{
  readonly profile:StabilizationProfile;
  readonly surface:SurfaceRect;
  #previous:Position|null=null;
  #points:StabilizedPoint[]=[];
  #state:CaptureState='active';
  #maxOffset=0;
  constructor(surface:SurfaceRect,profile:StabilizationProfile=DEFAULT_STABILIZATION_PROFILE){this.surface=validateSurface(surface);this.profile=stabilizationProfile(profile);Object.freeze(this);}
  get state(){return this.#state;}
  get last(){return this.#points.at(-1)??null;}
  get count(){return this.#points.length;}
  get maxOffset(){return this.#maxOffset;}
  append(sample:InputSample):StabilizedPoint|null{
    if(this.#state!=='active')throw new Error('Stabilizer closed');
    const p=position(sample),prev=this.#previous,last=this.last;
    if(!prev){if(p.sequence!==0||p.phase!=='begin'||p.elapsedMs!==0)throw new RangeError('Expected initial stabilization sample');}
    else if(p.sequence!==prev.sequence+1||p.phase==='begin'||p.pointerId!==prev.pointerId||p.device!==prev.device||p.elapsedMs<prev.elapsedMs)throw new RangeError('Invalid stabilization continuation');
    if(p.phase==='cancel'){this.#state='cancelled';return null;}
    let x=p.x,y=p.y,alpha:number|null=null,timeConstantMs:number|null=null,status:StabilizedPoint['status']='initial';
    if(prev&&last){
      if(p.phase==='end')status='terminal'; // preserve the observed endpoint; may introduce a final jump
      else if(!this.profile.enabled)status='bypass';
      else{
        const dt=p.elapsedMs-prev.elapsedMs;
        if(dt===0){status='same-time';x=last.x;y=last.y;alpha=0;}
        else{
          const distance=Math.hypot(p.x-prev.x,p.y-prev.y);
          const ratio=distance===0?0:Math.min(1,distance/(dt*(this.profile.speedReference/1000)));
          timeConstantMs=this.profile.slowMs+(this.profile.fastMs-this.profile.slowMs)*ratio;
          alpha=-Math.expm1(-dt/timeConstantMs);
          x=last.x+(p.x-last.x)*alpha;y=last.y+(p.y-last.y)*alpha;status='filtered';
        }
      }
    }
    const offset=Math.hypot(p.x-x,p.y-y);
    const result:StabilizedPoint=Object.freeze({sequence:p.sequence,elapsedMs:p.elapsedMs,rawX:p.x,rawY:p.y,x,y,offset,alpha,timeConstantMs,status});
    this.#points.push(result);this.#previous=p;this.#maxOffset=Math.max(this.#maxOffset,offset);
    if(p.phase==='end')this.#state='ended';return result;
  }
  abort():void{if(this.#state==='active')this.#state='cancelled';}
  snapshot():StabilizedTrace{return Object.freeze({version:1,profile:this.profile,state:this.#state,surface:this.surface,points:Object.freeze([...this.#points]),maxOffset:this.#maxOffset});}
}
/** Replay the same causal filter; cancelled prefixes are diagnostic, not paint commits. */
export function stabilizeTrace(trace:InputTrace,profile:StabilizationProfile=DEFAULT_STABILIZATION_PROFILE):StabilizedTrace{
  if(!trace||trace.version!==1||!Array.isArray(trace.samples)||trace.samples.length<1||trace.samples.length>INPUT_LIMITS.samples||!['active','ended','cancelled'].includes(trace.state))throw new RangeError('Invalid stabilization trace');
  const phase=trace.samples.at(-1)!.phase;
  if((trace.state==='ended')!==(phase==='end')||(phase==='cancel'&&trace.state!=='cancelled')||(trace.state==='cancelled')!==(trace.reason!==null))throw new RangeError('Inconsistent stabilization trace state');
  const filter=new StrokeStabilizer(trace.surface,profile);for(const s of trace.samples)filter.append(s);if(trace.state==='cancelled')filter.abort();return filter.snapshot();
}
