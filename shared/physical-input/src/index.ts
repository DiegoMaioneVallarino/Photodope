/** B045: device-neutral contact samples. No DOM, painting, calibration or prediction. */
export const INPUT_LIMITS = Object.freeze({samples:4096,coordinate:1e7,durationMs:3600000});
export type DeviceKind = 'mouse'|'pen'|'touch';
export type InputPhase = 'begin'|'move'|'end'|'cancel';
export type SurfaceRect = Readonly<{left:number;top:number;width:number;height:number}>;
export type RawPointer = Readonly<{
  pointerId:number; pointerType:string; timeStamp:number; clientX:number; clientY:number;
  buttons:number; pressure?:number|null; tiltX?:number|null; tiltY?:number|null;
  twist?:number|null; tangentialPressure?:number|null; width?:number|null; height?:number|null;
}>;
export type InputSample = Readonly<{
  version:1; sequence:number; pointerId:number; device:DeviceKind; phase:InputPhase;
  elapsedMs:number; x:number; y:number; u:number; v:number; buttons:number;
  pressure:number|null; pressureSource:'unavailable'|'mouse-convention'|'browser-reported';
  tiltX:number|null; tiltY:number|null; twist:number|null; tangentialPressure:number|null;
  width:number|null; height:number|null;
}>;
export type CaptureState = 'active'|'ended'|'cancelled';
export type CancelReason = 'pointercancel'|'lost-capture'|'blur'|'unmount'|'invalid-sample'|'capacity'|'capture-failed';
export type InputTrace = Readonly<{version:1;surface:SurfaceRect;state:CaptureState;reason:CancelReason|null;samples:readonly InputSample[]}>;
function number(v:unknown,min:number,max:number,name:string):number {
  if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw new RangeError(`Invalid ${name}`);
  return Object.is(v,-0)?0:v;
}
function integer(v:unknown,min:number,max:number,name:string):number {
  const n=number(v,min,max,name);if(!Number.isInteger(n))throw new RangeError(`Invalid ${name}`);return n;
}
function optional(v:unknown,min:number,max:number,name:string):number|null{return v==null?null:number(v,min,max,name);}
export function validateSurface(rect:SurfaceRect):SurfaceRect {
  const m=INPUT_LIMITS.coordinate;
  return Object.freeze({left:number(rect.left,-m,m,'left'),top:number(rect.top,-m,m,'top'),width:number(rect.width,1e-3,m,'width'),height:number(rect.height,1e-3,m,'height')});
}
export function normalizeSample(raw:RawPointer,phase:InputPhase,rect:SurfaceRect,startMs:number,sequence:number):InputSample {
  const surface=validateSurface(rect),m=INPUT_LIMITS.coordinate;
  if(!['begin','move','end','cancel'].includes(phase))throw new RangeError('Invalid phase');
  const device=raw.pointerType;if(device!=='mouse'&&device!=='pen'&&device!=='touch')throw new RangeError('Unsupported pointer type');
  const t=number(raw.timeStamp,0,Number.MAX_SAFE_INTEGER,'timestamp'),start=number(startMs,0,Number.MAX_SAFE_INTEGER,'start timestamp');
  const elapsedMs=number(t-start,0,INPUT_LIMITS.durationMs,'elapsed time');
  const x=number(raw.clientX,-m,m,'clientX')-surface.left,y=number(raw.clientY,-m,m,'clientY')-surface.top;
  const pressure=optional(raw.pressure,0,1,'pressure');
  // Pointer Events may report fallback values (e.g. 0.5). Never infer sensor capability.
  const tiltX=optional(raw.tiltX,-90,90,'tiltX'),tiltY=optional(raw.tiltY,-90,90,'tiltY');
  const twist=optional(raw.twist,0,359,'twist'),tangentialPressure=optional(raw.tangentialPressure,-1,1,'tangential pressure');
  return Object.freeze({version:1,sequence:integer(sequence,0,INPUT_LIMITS.samples-1,'sequence'),pointerId:integer(raw.pointerId,0,2147483647,'pointer id'),device,phase,elapsedMs,x,y,u:x/surface.width,v:y/surface.height,buttons:integer(raw.buttons,0,65535,'buttons'),pressure,pressureSource:pressure===null?'unavailable':device==='mouse'?'mouse-convention':'browser-reported',tiltX:device==='pen'?tiltX:null,tiltY:device==='pen'?tiltY:null,twist:device==='pen'?twist:null,tangentialPressure:device==='pen'?tangentialPressure:null,width:optional(raw.width,0,m,'contact width'),height:optional(raw.height,0,m,'contact height')});
}
/** One gesture, one pointer. No silent truncation or invented terminal sample. */
export class InputCapture {
  readonly surface:SurfaceRect;
  readonly #startMs:number;
  readonly #samples:InputSample[];
  #state:CaptureState='active';
  #reason:CancelReason|null=null;
  constructor(raw:RawPointer,rect:SurfaceRect){
    this.surface=validateSurface(rect);this.#startMs=raw.timeStamp;
    this.#samples=[normalizeSample(raw,'begin',this.surface,this.#startMs,0)];Object.freeze(this);
  }
  get state(){return this.#state;}
  get reason(){return this.#reason;}
  get count(){return this.#samples.length;}
  get last(){return this.#samples[this.#samples.length-1]!;}
  append(raw:RawPointer,phase:Exclude<InputPhase,'begin'>):InputSample {
    if(this.#state!=='active')throw new Error('Capture already closed');
    if(phase!=='move'&&phase!=='end'&&phase!=='cancel')throw new RangeError('Invalid continuation phase');
    if(raw.pointerId!==this.last.pointerId||raw.pointerType!==this.last.device)throw new Error('Pointer identity changed');
    if(this.count>=INPUT_LIMITS.samples){this.abort('capacity');throw new RangeError('Input sample capacity exceeded');}
    const sample=normalizeSample(raw,phase,this.surface,this.#startMs,this.count);
    if(sample.elapsedMs<this.last.elapsedMs)throw new RangeError('Non-monotonic input timestamp');
    this.#samples.push(sample);
    if(phase==='end')this.#state='ended';
    if(phase==='cancel'){this.#state='cancelled';this.#reason='pointercancel';}
    return sample;
  }
  abort(reason:CancelReason):void {
    if(this.#state!=='active')return;
    if(!['pointercancel','lost-capture','blur','unmount','invalid-sample','capacity','capture-failed'].includes(reason))throw new RangeError('Invalid cancellation reason');
    this.#state='cancelled';this.#reason=reason;
  }
  snapshot():InputTrace{return Object.freeze({version:1,surface:this.surface,state:this.#state,reason:this.#reason,samples:Object.freeze([...this.#samples])});}
}
