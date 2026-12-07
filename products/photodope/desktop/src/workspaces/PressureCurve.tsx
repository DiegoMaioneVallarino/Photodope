import {useId} from 'react';
import {GlassButton,Slider} from '@graphics/flowfeel';
import {pressureAt} from '@graphics/physical-input/pressure';
import type {PressureProfile,PressureRange,PressureResponse} from '@graphics/physical-input/pressure';
export function PressureCurve({profile,control,onControl,range,onApply,onReset,response,active}:{profile:PressureProfile;control:number;onControl:(n:number)=>void;range:PressureRange|null;onApply:()=>void;onReset:()=>void;response:PressureResponse|null;active:boolean}){
  const fill=useId();
  const path=Array.from({length:101},(_,i)=>`${i===0?'M':'L'}${10+2.8*i} ${95-85*pressureAt(i/100,profile).response}`).join(' ');
  const marker=response?.mode==='calibrated-pen'&&response.raw!==null&&response.response!==null?{x:10+280*response.raw,y:95-85*response.response}:null;
  return <><svg className="curve" viewBox="0 0 300 105" role="img" aria-label="Calibrated pen pressure response curve" data-pressure-gamma={profile.gamma} data-pressure-low={profile.low} data-pressure-high={profile.high}>
    <defs><linearGradient id={fill} x2="0" y2="1"><stop stopColor="#6aaaff" stopOpacity=".6"/><stop offset="1" stopColor="#6aaaff" stopOpacity="0"/></linearGradient></defs>
    {[10,31.25,52.5,73.75,95].map(y=><path key={y} d={`M10 ${y}H290`} stroke="#9aacc4" opacity=".15"/>)}
    {[10,80,150,220,290].map(x=><path key={x} d={`M${x} 10V95`} stroke="#9aacc4" opacity=".15"/>)}
    <path d="M10 95L290 10" stroke="#9aacc4" strokeDasharray="4 4" opacity=".6"/>
    <path d={`${path} L290 95Z`} fill={`url(#${fill})`}/><path d={path} fill="none" stroke="#80bfff" strokeWidth="2"/>
    {marker&&<><path d={`M${marker.x} 95V${marker.y}H10`} stroke="#b8dcff" fill="none" strokeDasharray="3 3"/><circle cx={marker.x} cy={marker.y} r="4" fill="#dceeff" stroke="#398de8"/></>}
  </svg><Slider label="Pressure response" value={control} onChange={onControl}/><small>γ {profile.gamma.toFixed(2)} · range {profile.low.toFixed(3)}–{profile.high.toFixed(3)} · pen only</small>
  <small>{range?`Last sweep: ${range.low.toFixed(3)}–${range.high.toFixed(3)} (${range.samples} reports)`:'Draw a light-to-firm pen sweep, then release.'}</small>
  <div style={{display:'flex',gap:6,flexWrap:'wrap'}}><GlassButton disabled={!range||active} onClick={onApply}>Use sweep</GlassButton><GlassButton disabled={active||(profile.low===0&&profile.high===1&&control===50)} onClick={onReset}>Reset</GlassButton></div></>;
}
