import {INPUT_LIMITS,validateSurface} from './index.ts';
import type {InputTrace,InputSample,SurfaceRect} from './index.ts';
import {pressureProfile,respondTrace,DEFAULT_PRESSURE_PROFILE} from './pressure.ts';
import type {PressureProfile} from './pressure.ts';
import {orientTrace} from './orientation.ts';
import {deriveMotionTrace} from './motion.ts';
import {stabilizeTrace,stabilizationProfile,DEFAULT_STABILIZATION_PROFILE} from './stabilization.ts';
import type {StabilizationProfile} from './stabilization.ts';

/** B051: portable, inert diagnostic record; settings are analysis-time, not historical sensor data. */
export const TELEMETRY_LIMITS=Object.freeze({bytes:4*1024*1024});
export type TelemetryRecord=Readonly<{format:'graphics.input-telemetry';version:1;trace:InputTrace;analysis:Readonly<{pressure:PressureProfile;stabilization:StabilizationProfile}>}>;
const reasons=['pointercancel','lost-capture','blur','unmount','invalid-sample','capacity','capture-failed'];
function object(raw:unknown,keys:string):Record<string,unknown>{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new RangeError('Expected telemetry object');
  const expected=keys.split(' '),actual=Object.keys(raw);if(actual.length!==expected.length||expected.some(k=>!Object.hasOwn(raw,k)))throw new RangeError('Unexpected telemetry fields');
  return raw as Record<string,unknown>;
}
function num(v:unknown,min:number,max:number,integer=false):number{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v)))throw new RangeError('Invalid telemetry number');return v===0?0:v;}
function optional(v:unknown,min:number,max:number){return v===null?null:num(v,min,max);}
export function validateInputTrace(raw:unknown):InputTrace{
  const t=object(raw,'version surface state reason samples');
  if(t.version!==1||!['active','ended','cancelled'].includes(t.state as string)||!Array.isArray(t.samples)||t.samples.length<1||t.samples.length>INPUT_LIMITS.samples)throw new RangeError('Invalid trace envelope');
  if(t.state==='cancelled'? !reasons.includes(t.reason as string):t.reason!==null)throw new RangeError('Invalid trace reason');
  const surface=validateSurface(object(t.surface,'left top width height') as unknown as SurfaceRect),m=INPUT_LIMITS.coordinate;
  const samples:InputSample[]=[];
  for(const rawSample of t.samples){
    const s=object(rawSample,'version sequence pointerId device phase elapsedMs x y u v buttons pressure pressureSource tiltX tiltY twist tangentialPressure width height');
    const i=samples.length,prev=samples.at(-1),last=i===t.samples.length-1;
    if(s.version!==1||s.sequence!==i||!['mouse','pen','touch'].includes(s.device as string)||!['begin','move','end','cancel'].includes(s.phase as string)||(i===0?s.phase!=='begin':s.phase==='begin')||(!last&&(s.phase==='end'||s.phase==='cancel')))throw new RangeError('Invalid sample sequence');
    const pointerId=num(s.pointerId,0,2147483647,true),elapsedMs=num(s.elapsedMs,0,INPUT_LIMITS.durationMs);
    if(prev?(pointerId!==prev.pointerId||s.device!==prev.device||elapsedMs<prev.elapsedMs):elapsedMs!==0)throw new RangeError('Invalid sample continuity');
    const x=num(s.x,-2*m,2*m),y=num(s.y,-2*m,2*m),u=num(s.u,-2*m/.001,2*m/.001),v=num(s.v,-2*m/.001,2*m/.001);
    if(u!==x/surface.width||v!==y/surface.height||Math.abs(x+surface.left)>m+1e-8||Math.abs(y+surface.top)>m+1e-8)throw new RangeError('Inconsistent sample coordinates');
    const pressure=optional(s.pressure,0,1),source=pressure===null?'unavailable':s.device==='mouse'?'mouse-convention':'browser-reported';
    if(s.pressureSource!==source)throw new RangeError('Invalid pressure provenance');
    const tiltX=optional(s.tiltX,-90,90),tiltY=optional(s.tiltY,-90,90),twist=optional(s.twist,0,359),tangentialPressure=optional(s.tangentialPressure,-1,1);
    if(s.device!=='pen'&&[tiltX,tiltY,twist,tangentialPressure].some(n=>n!==null))throw new RangeError('Unexpected non-pen orientation');
    samples.push(Object.freeze({version:1,sequence:i,pointerId,device:s.device as InputSample['device'],phase:s.phase as InputSample['phase'],elapsedMs,x,y,u,v,buttons:num(s.buttons,0,65535,true),pressure,pressureSource:source,tiltX,tiltY,twist,tangentialPressure,width:optional(s.width,0,m),height:optional(s.height,0,m)}));
  }
  const terminal=samples.at(-1)!.phase;
  if((t.state==='ended')!==(terminal==='end')||(terminal==='cancel'&&(t.state!=='cancelled'||t.reason!=='pointercancel')))throw new RangeError('Inconsistent terminal state');
  return Object.freeze({version:1,surface,state:t.state as InputTrace['state'],reason:t.reason as InputTrace['reason'],samples:Object.freeze(samples)});
}
export function createTelemetry(trace:InputTrace,pressure:PressureProfile=DEFAULT_PRESSURE_PROFILE,stabilization:StabilizationProfile=DEFAULT_STABILIZATION_PROFILE):TelemetryRecord{
  return Object.freeze({format:'graphics.input-telemetry',version:1,trace:validateInputTrace(trace),analysis:Object.freeze({pressure:pressureProfile(pressure),stabilization:stabilizationProfile(stabilization)})});
}
export function encodeTelemetry(record:TelemetryRecord):string{
  const checked=validateRecord(record);if(checked.trace.state==='active')throw new RangeError('Finish or cancel capture before export');
  const text=JSON.stringify(checked);if(new TextEncoder().encode(text).length>TELEMETRY_LIMITS.bytes)throw new RangeError('Telemetry byte limit');return text;
}
function validateRecord(raw:unknown):TelemetryRecord{
  const r=object(raw,'format version trace analysis');if(r.format!=='graphics.input-telemetry'||r.version!==1)throw new RangeError('Unsupported telemetry format');
  const a=object(r.analysis,'pressure stabilization');
  return createTelemetry(r.trace as InputTrace,object(a.pressure,'version low high gamma') as unknown as PressureProfile,object(a.stabilization,'version enabled slowMs fastMs speedReference') as unknown as StabilizationProfile);
}
export function decodeTelemetry(text:string):TelemetryRecord{
  if(typeof text!=='string'||text.length>TELEMETRY_LIMITS.bytes||new TextEncoder().encode(text).length>TELEMETRY_LIMITS.bytes)throw new RangeError('Telemetry byte limit');
  const r=validateRecord(JSON.parse(text));if(r.trace.state==='active')throw new RangeError('Incomplete telemetry record');return r;
}
/** Deterministic sample-index replay, not wall-clock playback. Missing channels remain null. */
export function replayTelemetry(record:TelemetryRecord){
  const r=validateRecord(record),t=r.trace,pressure=respondTrace(t,r.analysis.pressure),orientation=orientTrace(t),motion=deriveMotionTrace(t),stabilized=stabilizeTrace(t,r.analysis.stabilization);
  return Object.freeze(t.samples.map((sample,i)=>Object.freeze({sample,pressure:pressure[i]!,orientation:orientation[i]!,motion:motion[i]!,stabilized:stabilized.points[i]??null})));
}
