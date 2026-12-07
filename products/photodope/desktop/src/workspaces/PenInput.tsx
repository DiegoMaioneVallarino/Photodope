import {useEffect,useRef,useState} from 'react';
import type {PointerEvent as ReactPointerEvent} from 'react';
import {InputCapture} from '@graphics/physical-input';
import type {CancelReason,InputSample,CaptureState} from '@graphics/physical-input';
import {observedPressureRange,respondPressure} from '@graphics/physical-input/pressure';
import type {PressureProfile,PressureRange} from '@graphics/physical-input/pressure';
import {MotionTracker} from '@graphics/physical-input/motion';
import type {MotionSample} from '@graphics/physical-input/motion';
import {deriveOrientation} from '@graphics/physical-input/orientation';
import {browserPointer} from '../core/browser-input';
type Summary={sample:InputSample;count:number;state:CaptureState;reason:CancelReason|null;motion:MotionSample|null};
/** One transient diagnostic gesture; never changes the canvas document. */
export function usePenInput(profile:PressureProfile){
  const tracker=useRef<MotionTracker|null>(null);
  const capture=useRef<InputCapture|null>(null),surface=useRef<HTMLDivElement>(null);
  const [summary,setSummary]=useState<Summary|null>(null),[error,setError]=useState(''),[range,setRange]=useState<PressureRange|null>(null);
  const publish=(c:InputCapture)=>setSummary({sample:c.last,count:c.count,state:c.state,reason:c.reason,motion:tracker.current?.last??null});
  const release=(id:number)=>{const el=surface.current;if(el?.hasPointerCapture(id))el.releasePointerCapture(id);};
  const abort=(reason:CancelReason)=>{const c=capture.current;if(!c||c.state!=='active')return;c.abort(reason);publish(c);release(c.last.pointerId);};
  useEffect(()=>{const blur=()=>abort('blur');window.addEventListener('blur',blur);return()=>{window.removeEventListener('blur',blur);capture.current?.abort('unmount');};},[]);
  const down=(e:ReactPointerEvent<HTMLDivElement>)=>{
    if(capture.current?.state==='active'||e.button!==0||!e.isPrimary)return;
    setError('');setRange(null);
    try{const r=e.currentTarget.getBoundingClientRect();const c=new InputCapture(browserPointer(e.nativeEvent),r);capture.current=c;tracker.current=new MotionTracker();tracker.current.append(c.last);
      try{e.currentTarget.setPointerCapture(e.pointerId);}catch{c.abort('capture-failed');}
      publish(c);
    }catch(err){setError(err instanceof Error?err.message:String(err));}
  };
  const next=(e:ReactPointerEvent<HTMLDivElement>,phase:'move'|'end'|'cancel')=>{
    const c=capture.current;if(!c||c.state!=='active'||c.last.pointerId!==e.pointerId)return;
    try{const sample=c.append(browserPointer(e.nativeEvent),phase);tracker.current?.append(sample);publish(c);if(phase==='end')setRange(observedPressureRange(c.snapshot()));if(phase!=='move')release(e.pointerId);}
    catch(err){c.abort('invalid-sample');publish(c);release(e.pointerId);setError(err instanceof Error?err.message:String(err));}
  };
  const target=<div ref={surface} role="region" aria-label="Physical input capture surface" style={{position:'absolute',inset:0,touchAction:'none',cursor:'crosshair'}} onPointerDown={down} onPointerMove={e=>next(e,'move')} onPointerUp={e=>next(e,'end')} onPointerCancel={e=>next(e,'cancel')} onLostPointerCapture={e=>{if(capture.current?.last.pointerId===e.pointerId)abort('lost-capture');}}/>;
  const sample=summary?.sample;const response=sample?respondPressure(sample,profile):null;
  const orientation=sample?deriveOrientation(sample):null;
  const motion=summary?.motion;
  const fmt=(v:number|null|undefined)=>v==null?'—':v.toFixed(1);
  const monitor=<><small>{error||(!summary?'Draw a gesture in Stroke Playground · browser input':`${summary.state.toUpperCase()} · ${summary.count} samples · ${sample!.device}${summary.reason?' · '+summary.reason:''}`)}</small><div className="monitor" style={{height:'auto',minHeight:42}} data-input-state={summary?.state??'idle'} data-input-count={summary?.count??0} data-input-device={sample?.device??''} data-input-pressure={sample?.pressure??''} data-input-tilt-x={sample?.tiltX??''} data-input-tilt-y={sample?.tiltY??''} data-input-pressure-source={sample?.pressureSource??''} data-input-normalized={response?.normalized??''} data-input-response={response?.response??''} data-input-response-mode={response?.mode??''} data-motion-status={motion?.status??'idle'} data-motion-interval={motion?.intervalMs??''} data-motion-speed={motion?.speed??''} data-motion-vx={motion?.velocity?.[0]??''} data-motion-vy={motion?.velocity?.[1]??''} data-motion-acceleration={motion?.accelerationMagnitude??''} data-motion-speed-rate={motion?.speedRate??''} data-motion-heading={motion?.heading??''} data-motion-path={motion?.pathLength??''}>{sample&&<small style={{display:'block',padding:'4px 6px',lineHeight:1.3}}>X {sample.x.toFixed(1)} · Y {sample.y.toFixed(1)} CSS px · {sample.elapsedMs.toFixed(1)} ms<br/>Pressure {sample.pressure===null?'—':sample.pressure.toFixed(3)} ({sample.pressureSource}) · Tilt {sample.tiltX??'—'}/{sample.tiltY??'—'}<br/>Normalized {response?.normalized?.toFixed(3)??'—'} · Response {response?.response?.toFixed(3)??'—'} ({response?.mode})<br/>Speed {fmt(motion?.speed)} CSS px/s · Heading {fmt(motion?.heading)}° · Path {fmt(motion?.pathLength)} px<br/>Acceleration {fmt(motion?.accelerationMagnitude)} px/s² · Speed rate {fmt(motion?.speedRate)} px/s² ({motion?.status??'idle'})</small>}</div></>;
  return {target,monitor,range,response,orientation,active:summary?.state==='active'};
}
