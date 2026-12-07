import type {InputSample,InputTrace} from './index.ts';
import {INPUT_LIMITS} from './index.ts';

/** Pressure response is a derived signal, never a modification of the input trace. */
export type PressureProfile=Readonly<{version:1;low:number;high:number;gamma:number}>;
export type PressureResponse=Readonly<{raw:number|null;normalized:number|null;response:number|null;mode:'calibrated-pen'|'pass-through'|'unavailable';source:InputSample['pressureSource']}>;
export type PressureRange=Readonly<{low:number;high:number;samples:number}>;
export const PRESSURE_LIMITS=Object.freeze({minSpan:.05,minSamples:3,minGamma:.5,maxGamma:2.5});
function bounded(value:unknown,min:number,max:number,name:string):number{
  if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)throw new RangeError(`Invalid ${name}`);
  return Object.is(value,-0)?0:value;
}
export function pressureProfile(raw:PressureProfile):PressureProfile{
  if(!raw||raw.version!==1)throw new RangeError('Unsupported pressure profile');
  const low=bounded(raw.low,0,1,'pressure low'),high=bounded(raw.high,0,1,'pressure high'),gamma=bounded(raw.gamma,PRESSURE_LIMITS.minGamma,PRESSURE_LIMITS.maxGamma,'pressure gamma');
  if(high-low<PRESSURE_LIMITS.minSpan-1e-12)throw new RangeError('Pressure range too narrow');
  return Object.freeze({version:1,low,high,gamma});
}
export const DEFAULT_PRESSURE_PROFILE=pressureProfile({version:1,low:0,high:1,gamma:1});
function map(raw:number,p:PressureProfile){const normalized=Math.max(0,Math.min(1,(raw-p.low)/(p.high-p.low)));return {normalized,response:Math.pow(normalized,p.gamma)};}
export function pressureAt(raw:number,profile:PressureProfile):Readonly<{normalized:number;response:number}>{return Object.freeze(map(bounded(raw,0,1,'raw pressure'),pressureProfile(profile)));}
/** Slider midpoint is neutral; low values are softer, high values firmer. */
export function gammaFromControl(value:number):number{const v=bounded(value,0,100,'response control');return v<=50?.5+v/100:1+(v-50)*.03;}
function derive(sample:InputSample,p:PressureProfile):PressureResponse{
  const source=sample.pressureSource;
  if(!['mouse','pen','touch'].includes(sample.device))throw new RangeError('Invalid pressure device');
  if(sample.pressure===null){if(source!=='unavailable')throw new RangeError('Invalid missing pressure provenance');return Object.freeze({raw:null,normalized:null,response:null,mode:'unavailable',source});}
  const raw=bounded(sample.pressure,0,1,'raw pressure');
  if(source!==(sample.device==='mouse'?'mouse-convention':'browser-reported'))throw new RangeError('Invalid pressure provenance');
  const calibrated=sample.device==='pen';
  return Object.freeze({raw,...(calibrated?map(raw,p):{normalized:raw,response:raw}),mode:calibrated?'calibrated-pen':'pass-through',source});
}
export function respondPressure(sample:InputSample,profile:PressureProfile=DEFAULT_PRESSURE_PROFILE):PressureResponse{return derive(sample,pressureProfile(profile));}
export function respondTrace(trace:InputTrace,profile:PressureProfile=DEFAULT_PRESSURE_PROFILE):readonly PressureResponse[]{
  const p=pressureProfile(profile);if(trace.version!==1||!Array.isArray(trace.samples)||trace.samples.length>INPUT_LIMITS.samples)throw new RangeError('Invalid pressure trace');
  return Object.freeze(trace.samples.map(s=>derive(s,p)));
}
/** A candidate from a deliberate completed pen sweep, never automatically applied. */
export function observedPressureRange(trace:InputTrace):PressureRange|null{
  if(trace.version!==1||!Array.isArray(trace.samples)||trace.samples.length>INPUT_LIMITS.samples)throw new RangeError('Invalid pressure trace');
  if(trace.state!=='ended'||trace.reason!==null||trace.samples[0]?.phase!=='begin'||trace.samples.at(-1)?.phase!=='end')return null;
  let low=1,high=0,samples=0;
  for(const [i,s] of trace.samples.entries()){
    if(s.device!=='pen'||s.pointerId!==trace.samples[0]!.pointerId||s.sequence!==i)return null;
    if(i===trace.samples.length-1)break;
    if(s.phase!==(i===0?'begin':'move'))return null;
    const r=derive(s,DEFAULT_PRESSURE_PROFILE);if(r.raw===null)continue;
    low=Math.min(low,r.raw);high=Math.max(high,r.raw);samples++;
  }
  return samples>=PRESSURE_LIMITS.minSamples&&high-low>=PRESSURE_LIMITS.minSpan-1e-12?Object.freeze({low,high,samples}):null;
}
