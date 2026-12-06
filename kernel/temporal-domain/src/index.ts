/** B019: exact frame sample coverage on an explicit rational time grid.
 * A frame is a sample instant, not a shutter interval or a decoded media frame. */
import {Rational,domain,sameDomain,ZERO} from '@graphics/kernel-time';
import type {RationalWire,TimeDomain,DomainKind} from '@graphics/kernel-time';
export const FRAME_LIMITS=Object.freeze({maxFrames:256,maxRoots:256});
const MIN=-(1n<<63n),MAX=(1n<<63n)-1n;
export class TemporalError extends Error {
  readonly code:'INVALID_WINDOW'|'OUT_OF_DOMAIN'|'FRAME_LIMIT'|'EMPTY_SEQUENCE';
  constructor(code:TemporalError['code'],message:string){super(message);this.name='TemporalError';this.code=code;}
}
export type TemporalBounds=Readonly<{clock:TimeDomain;start:RationalWire;end:RationalWire}>;
export type FrameWindow=Readonly<{clock:TimeDomain;rate:RationalWire;origin:RationalWire;start:RationalWire;end:RationalWire}>;
export type FrameSample=Readonly<{index:string;seconds:RationalWire}>;
export type FrameCoverage=Readonly<{version:1;window:FrameWindow;firstIndex:string;endIndexExclusive:string;frames:readonly FrameSample[]}>;
function fields(v:unknown,keys:readonly string[]):Record<string,unknown>{
  if(!v||typeof v!=='object'||Array.isArray(v)||(Object.getPrototypeOf(v)!==Object.prototype&&Object.getPrototypeOf(v)!==null))throw new TemporalError('INVALID_WINDOW','expected plain object');
  const descriptors=Object.getOwnPropertyDescriptors(v);
  if(Reflect.ownKeys(descriptors).length!==keys.length||keys.some(k=>!Object.hasOwn(descriptors,k)||!('value' in descriptors[k])))throw new TemporalError('INVALID_WINDOW','unexpected or missing fields');
  return Object.fromEntries(keys.map(k=>[k,descriptors[k].value]));
}
function rational(v:unknown):Rational{try{return Rational.fromWire(fields(v,['numerator','denominator']));}catch{throw new TemporalError('INVALID_WINDOW','expected canonical signed 64-bit rational');}}
function clock(v:unknown):TimeDomain{const c=fields(v,['kind','id']);try{return domain(c.kind as DomainKind,c.id as string);}catch{throw new TemporalError('INVALID_WINDOW','invalid clock');}}
const wire=(r:Rational)=>Object.freeze(r.toWire());
function ceilDiv(n:bigint,d:bigint):bigint{return n/d+(n%d>0n?1n:0n);}
function indexAtOrAfter(t:Rational,origin:Rational,rate:Rational):bigint{
  // Wide intermediates prevent rounding and avoid unnecessary i64 overflow before reduction.
  const n=(t.numerator*origin.denominator-origin.numerator*t.denominator)*rate.numerator;
  const d=t.denominator*origin.denominator*rate.denominator;
  const index=ceilDiv(n,d);
  if(index<MIN||index>MAX)throw new TemporalError('FRAME_LIMIT','frame index outside signed 64-bit range');
  return index;
}
function sampleAt(index:bigint,origin:Rational,rate:Rational):Rational{
  try{return Rational.of(origin.numerator*rate.numerator+index*rate.denominator*origin.denominator,origin.denominator*rate.numerator);}catch{throw new TemporalError('FRAME_LIMIT','sample instant outside rational wire range');}
}
/** Select all grid instants t=origin+i/rate in the half-open window [start,end).
 * Bounds and window must use the same clock. Empty coverage is valid for inspection. */
export function coverFrames(bounds:TemporalBounds,raw:unknown):FrameCoverage{
  const w=fields(raw,['clock','rate','origin','start','end']);
  const c=clock(w.clock),bclock=clock(bounds.clock),rate=rational(w.rate),origin=rational(w.origin),start=rational(w.start),end=rational(w.end),lo=rational(bounds.start),hi=rational(bounds.end);
  if(rate.compare(ZERO)<=0||start.compare(end)>0||lo.compare(hi)>0)throw new TemporalError('INVALID_WINDOW','positive rate and ordered intervals required');
  if(!sameDomain(c,bclock)||start.compare(lo)<0||end.compare(hi)>0)throw new TemporalError('OUT_OF_DOMAIN','window outside document time or clock mismatch');
  const first=indexAtOrAfter(start,origin,rate),last=indexAtOrAfter(end,origin,rate),count=last-first;
  if(count>BigInt(FRAME_LIMITS.maxFrames))throw new TemporalError('FRAME_LIMIT','frame budget exceeded');
  const frames:FrameSample[]=[];
  for(let i=first;i<last;i++)frames.push(Object.freeze({index:String(i),seconds:wire(sampleAt(i,origin,rate))}));
  return Object.freeze({version:1,window:Object.freeze({clock:c,rate:wire(rate),origin:wire(origin),start:wire(start),end:wire(end)}),firstIndex:String(first),endIndexExclusive:String(last),frames:Object.freeze(frames)});
}
