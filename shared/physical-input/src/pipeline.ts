import type {InputTrace} from './index.ts';
import {createTelemetry,replayTelemetry} from './telemetry.ts';
import type {TelemetryRecord} from './telemetry.ts';
import {pressureAt,DEFAULT_PRESSURE_PROFILE} from './pressure.ts';
import type {PressureProfile} from './pressure.ts';
import {DEFAULT_STABILIZATION_PROFILE} from './stabilization.ts';
import type {StabilizationProfile} from './stabilization.ts';
import {resampleTrace,RESAMPLING_LIMITS} from './resampling.ts';
import type {ResampledPoint} from './resampling.ts';

/** B052: bounded deterministic batch composition. All distances are CSS pixels.
 * Raw telemetry remains immutable; no product or renderer dependencies. */
export type PipelineSettings=Readonly<{version:1;pressure:PressureProfile;stabilization:StabilizationProfile;spacing:number}>;
export const DEFAULT_PIPELINE_SETTINGS:PipelineSettings=Object.freeze({version:1,pressure:DEFAULT_PRESSURE_PROFILE,stabilization:DEFAULT_STABILIZATION_PROFILE,spacing:RESAMPLING_LIMITS.defaultSpacing});
export function processInput(trace:InputTrace,settings:PipelineSettings=DEFAULT_PIPELINE_SETTINGS){
  if(!settings||settings.version!==1||!Number.isFinite(settings.spacing)||settings.spacing<RESAMPLING_LIMITS.minSpacing||settings.spacing>RESAMPLING_LIMITS.maxSpacing||!settings.pressure||!settings.stabilization)throw new RangeError('Invalid pipeline settings');
  const record=createTelemetry(trace,settings.pressure,settings.stabilization);
  return processRecord(record,settings.spacing);
}
export function processRecord(record:TelemetryRecord,spacing:number=RESAMPLING_LIMITS.defaultSpacing){
  if(!record||record.format!=='graphics.input-telemetry'||record.version!==1||!record.analysis?.pressure||!record.analysis?.stabilization)throw new RangeError('Invalid pipeline record');
  const checked=createTelemetry(record.trace,record.analysis.pressure,record.analysis.stabilization),rows=replayTelemetry(checked),t=checked.trace;
  // Only spatial channels are replaced. The cancel event is not a path knot.
  const filtered:InputTrace=Object.freeze({...t,samples:Object.freeze(rows.map(({sample,stabilized})=>stabilized?Object.freeze({...sample,x:stabilized.x,y:stabilized.y,u:stabilized.x/t.surface.width,v:stabilized.y/t.surface.height}):sample))});
  const resampled=resampleTrace(filtered,spacing);
  const device=t.samples[0]!.device;
  const enrich=(p:ResampledPoint)=>{
    const response=p.pressure===null?null:device==='pen'?pressureAt(p.pressure,checked.analysis.pressure).response:p.pressure;
    // Motion is the causal interval estimate at the enclosing observed endpoint,
    // not a new instantaneous derivative of an interpolated point.
    return Object.freeze({...p,response,motion:rows[p.toSequence]!.motion});
  };
  return Object.freeze({version:1 as const,record:checked,settings:Object.freeze({version:1 as const,...checked.analysis,spacing}),rows,resampled,points:Object.freeze(resampled.points.map(enrich)),terminal:resampled.terminal?enrich(resampled.terminal):null,committable:t.state==='ended'});
}
export type ProcessedInput=ReturnType<typeof processInput>;
