import {INPUT_LIMITS} from './index.ts';
import type {InputSample,InputTrace,CaptureState} from './index.ts';
import {deriveOrientation} from './orientation.ts';
import type {Direction} from './orientation.ts';
import {respondPressure} from './pressure.ts';

/** B049: uniform arc-length lattice over the observed piecewise-linear path.
 * Derived points are not hardware samples or brush deposits. */
export const RESAMPLING_LIMITS=Object.freeze({minSpacing:.25,maxSpacing:256,maxPoints:16384,defaultSpacing:8});
export type ResampledPoint=Readonly<{
  distance:number;x:number;y:number;elapsedMs:number;
  pressure:number|null;pressureSource:InputSample['pressureSource'];
  direction:Direction|null;twist:number|null;
  fromSequence:number;toSequence:number;fraction:number;
}>;
export type ResampledStroke=Readonly<{version:1;spacing:number;state:CaptureState;pathLength:number;points:readonly ResampledPoint[];terminal:ResampledPoint|null;tailDistance:number}>;
type Knot=Readonly<{sequence:number;phase:InputSample['phase'];pointerId:number;device:InputSample['device'];x:number;y:number;elapsedMs:number;pressure:number|null;pressureSource:InputSample['pressureSource'];direction:Direction|null;twist:number|null}>;
function knot(s:InputSample):Knot{
  if(s.version!==1||!Number.isInteger(s.sequence)||s.sequence<0||s.sequence>=INPUT_LIMITS.samples||!Number.isInteger(s.pointerId)||s.pointerId<0||s.pointerId>2147483647||!['begin','move','end','cancel'].includes(s.phase)||!Number.isFinite(s.elapsedMs)||s.elapsedMs<0||s.elapsedMs>INPUT_LIMITS.durationMs||![s.x,s.y].every(x=>Number.isFinite(x)&&Math.abs(x)<=2*INPUT_LIMITS.coordinate))throw new RangeError('Invalid resampling sample');
  const o=deriveOrientation(s);respondPressure(s); // validate provenance, retain raw pressure
  return Object.freeze({sequence:s.sequence,phase:s.phase,pointerId:s.pointerId,device:s.device,x:s.x,y:s.y,elapsedMs:s.elapsedMs,pressure:s.pressure,pressureSource:s.pressureSource,direction:o.direction,twist:o.twist});
}
function lerp(a:number,b:number,t:number){return a+(b-a)*t;}
function nullable(a:number|null,b:number|null,t:number):number|null{return t===0?a:t===1?b:a===null||b===null?null:lerp(a,b,t);}
function orientation(a:Direction|null,b:Direction|null,t:number):Direction|null{
  if(t===0)return a;if(t===1)return b;if(!a||!b)return null;
  // Normalized linear interpolation. Opposite horizontal axes have no unique path.
  if(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]<=-1+1e-12)return null;
  const x=lerp(a[0],b[0],t),y=lerp(a[1],b[1],t),z=lerp(a[2],b[2],t),n=Math.hypot(x,y,z);
  return n>1e-12?Object.freeze([x/n,y/n,z/n]):null;
}
function twist(a:number|null,b:number|null,t:number):number|null{
  if(t===0)return a;if(t===1)return b;if(a===null||b===null)return null;
  const delta=((b-a+540)%360)-180; // exact half-turn: negative direction
  return ((a+delta*t)%360+360)%360;
}
function point(a:Knot,b:Knot,t:number,distance:number):ResampledPoint{
  const pressure=nullable(a.pressure,b.pressure,t);
  return Object.freeze({distance,x:t===1?b.x:lerp(a.x,b.x,t),y:t===1?b.y:lerp(a.y,b.y,t),elapsedMs:t===1?b.elapsedMs:lerp(a.elapsedMs,b.elapsedMs,t),pressure,pressureSource:pressure===null?'unavailable':t===1?b.pressureSource:a.pressureSource,direction:orientation(a.direction,b.direction,t),twist:twist(a.twist,b.twist,t),fromSequence:a.sequence,toSequence:b.sequence,fraction:t});
}
/** O(new points) append; capacity checked before committing. Snapshot copies only the array. */
export class StrokeResampler{
  readonly spacing:number;
  #previous:Knot|null=null;
  #points:ResampledPoint[]=[];
  #length=0;
  #state:CaptureState='active';
  #terminal:ResampledPoint|null=null;
  constructor(spacing:number=RESAMPLING_LIMITS.defaultSpacing){
    if(!Number.isFinite(spacing)||spacing<RESAMPLING_LIMITS.minSpacing||spacing>RESAMPLING_LIMITS.maxSpacing)throw new RangeError('Invalid resampling spacing');
    this.spacing=spacing;Object.freeze(this);
  }
  get state(){return this.#state;}
  get count(){return this.#points.length;}
  get pathLength(){return this.#length;}
  get last(){return this.#points.at(-1)??null;}
  get terminal(){return this.#terminal;}
  get tailDistance(){return this.last?Math.max(0,this.#length-this.last.distance):0;}
  append(sample:InputSample):readonly ResampledPoint[]{
    if(this.#state!=='active')throw new Error('Resampler closed');
    const b=knot(sample),a=this.#previous;
    if(!a){
      if(b.sequence!==0||b.phase!=='begin'||b.elapsedMs!==0)throw new RangeError('Expected initial resampling sample');
      const p=point(b,b,0,0);this.#points.push(p);this.#previous=b;return Object.freeze([p]);
    }
    if(b.sequence!==a.sequence+1||b.phase==='begin'||b.pointerId!==a.pointerId||b.device!==a.device||b.elapsedMs<a.elapsedMs)throw new RangeError('Invalid resampling continuation');
    if(b.phase==='cancel'){this.#state='cancelled';this.#previous=b;return Object.freeze([]);}
    const segment=Math.hypot(b.x-a.x,b.y-a.y),end=this.#length+segment;
    // Integer lattice indices avoid cumulative drift from repeatedly adding spacing.
    const lastIndex=Math.floor(end/this.spacing);
    if(lastIndex>=RESAMPLING_LIMITS.maxPoints)throw new RangeError('Resampling capacity exceeded');
    const next:ResampledPoint[]=[];
    if(segment>0)for(let i=this.count;i<=lastIndex;i++){
      const d=i*this.spacing,t=Math.max(0,Math.min(1,(d-this.#length)/segment));next.push(point(a,b,t,d));
    }
    const terminal=b.phase==='end'?point(b,b,0,end):null;
    this.#points.push(...next);this.#length=end;this.#previous=b;
    if(terminal){this.#terminal=terminal;this.#state='ended';}
    return Object.freeze(next);
  }
  abort():void{if(this.#state==='active')this.#state='cancelled';}
  snapshot():ResampledStroke{return Object.freeze({version:1,spacing:this.spacing,state:this.#state,pathLength:this.#length,points:Object.freeze([...this.#points]),terminal:this.#terminal,tailDistance:this.tailDistance});}
}
/** Replays the same streaming algorithm. Cancelled prefixes are diagnostic only. */
export function resampleTrace(trace:InputTrace,spacing:number=RESAMPLING_LIMITS.defaultSpacing):ResampledStroke{
  if(trace.version!==1||!Array.isArray(trace.samples)||trace.samples.length<1||trace.samples.length>INPUT_LIMITS.samples||!['active','ended','cancelled'].includes(trace.state))throw new RangeError('Invalid resampling trace');
  const phase=trace.samples.at(-1)!.phase;
  if((trace.state==='ended')!==(phase==='end')||(phase==='cancel'&&trace.state!=='cancelled')||(trace.state==='cancelled')!==(trace.reason!==null))throw new RangeError('Inconsistent resampling trace state');
  const r=new StrokeResampler(spacing);for(const s of trace.samples)r.append(s);if(trace.state==='cancelled')r.abort();return r.snapshot();
}
