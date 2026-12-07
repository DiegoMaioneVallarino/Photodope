import {Slider} from '@graphics/flowfeel';
import {orientationFootprint} from '@graphics/physical-input/orientation';
import type {PenOrientation} from '@graphics/physical-input/orientation';
const degrees=(n:number|null|undefined)=>n==null?'—':`${n.toFixed(1)}°`;
export function TiltResponse({orientation,preview,onPreview}:{orientation:PenOrientation|null;preview:number;onPreview:(n:number)=>void}){
  const d=orientation?.direction,footprint=orientation?orientationFootprint(orientation,12):null;
  const a=preview*.9*Math.PI/180;
  return <><svg viewBox="0 0 200 105" className="curve" role="img" aria-label="Reported pen orientation and diagnostic footprint" data-orientation-status={orientation?.status??'idle'} data-orientation-inclination={orientation?.inclination??''} data-orientation-altitude={orientation?.altitude??''} data-orientation-azimuth={orientation?.azimuth??''} data-orientation-twist={orientation?.twist??''} data-orientation-aspect={footprint?.aspect??''}>
    <circle cx="50" cy="52" r="42" fill="#397fd922" stroke="#62d6ef" opacity=".7"/>
    <circle cx="50" cy="52" r="21" fill="none" stroke="#728cf7" opacity=".45"/>
    <path d="M8 52H92M50 10V94" stroke="#728cf7" opacity=".5"/>
    <text x="94" y="55" fontSize="8" fill="#c0d6f0">+X</text><text x="53" y="102" fontSize="8" fill="#c0d6f0">+Y</text>
    {footprint&&<ellipse cx="50" cy="52" rx={footprint.major} ry={footprint.minor} transform={`rotate(${footprint.angle??0} 50 52)`} fill="#398de8" fillOpacity=".5" stroke="#80bfff"/>}
    {d&&<><path d={`M50 52L${50+42*d[0]} ${52+42*d[1]}`} stroke="#c0e0ff" strokeWidth="2"/><circle cx={50+42*d[0]} cy={52+42*d[1]} r="3" fill="#dceeff"/></>}
    <path d="M117 85H193M125 85V13" stroke="#728cf7" opacity=".5"/>
    <path d={`M125 85L${125+65*Math.sin(a)} ${85-65*Math.cos(a)}`} stroke="#9aacc4" strokeDasharray="3 3"/>
    {d&&<path d={`M125 85L${125+65*Math.hypot(d[0],d[1])} ${85-65*d[2]}`} stroke="#c0e0ff" strokeWidth="3"/>}
    <circle cx="125" cy="85" r="3" fill="#dceeff"/><text x="155" y="102" textAnchor="middle" fontSize="8" fill="#c0d6f0">Side view</text>
  </svg><Slider label="Tilt preview" value={preview} onChange={onPreview}/><small>Dashed line: synthetic preview only.</small><small>{orientation?.source==='browser-reported'?`Reported · ${orientation.status}`:'No pen orientation report'} · inclination {degrees(orientation?.inclination)} · azimuth {degrees(orientation?.azimuth)}</small><small>Altitude {degrees(orientation?.altitude)} · twist {degrees(orientation?.twist)} · footprint {footprint?`${footprint.aspect.toFixed(2)}:1`:'—'}</small></>;
}
