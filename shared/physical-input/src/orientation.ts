import {INPUT_LIMITS} from './index.ts';
import type {InputSample,InputTrace} from './index.ts';

/** Screen x right, y down, z away from the surface. Angles in degrees.
 * Tilt channels describe projected slopes, not Euler rotations. */
export type Direction=readonly [number,number,number];
export type PenOrientation=Readonly<{
  source:'browser-reported'|'unavailable';
  status:'resolved'|'vertical'|'ambiguous-horizontal'|'missing'|'non-pen';
  direction:Direction|null; inclination:number|null; altitude:number|null;
  azimuth:number|null; twist:number|null;
}>;
export type OrientationFootprint=Readonly<{major:number;minor:number;angle:number|null;aspect:number}>;
const DEG=Math.PI/180;
function channel(v:unknown,min:number,max:number,name:string):number|null{
  if(v===null)return null;
  if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw new RangeError(`Invalid ${name}`);
  return Object.is(v,-0)?0:v;
}
function azimuthOf(x:number,y:number):number{
  const a=Math.atan2(y,x)/DEG;return (a+360)%360;
}
function vector(x:number,y:number,z:number):Direction{return Object.freeze([x===0?0:x,y===0?0:y,z===0?0:z]);}
export function deriveOrientation(sample:Pick<InputSample,'device'|'tiltX'|'tiltY'|'twist'>):PenOrientation{
  if(!['pen','mouse','touch'].includes(sample.device))throw new RangeError('Invalid orientation device');
  const tx=channel(sample.tiltX,-90,90,'tiltX'),ty=channel(sample.tiltY,-90,90,'tiltY'),twist=channel(sample.twist,0,359,'twist');
  if(sample.device!=='pen')return Object.freeze({source:'unavailable',status:'non-pen',direction:null,inclination:null,altitude:null,azimuth:null,twist:null});
  const source=tx!==null||ty!==null||twist!==null?'browser-reported':'unavailable';
  if(tx===null||ty===null)return Object.freeze({source,status:'missing',direction:null,inclination:null,altitude:null,azimuth:null,twist});
  // At the horizontal singularity, both saturated projections do not encode their ratio.
  const sx=Math.abs(tx)===90,sy=Math.abs(ty)===90;
  if(sx&&sy)return Object.freeze({source,status:'ambiguous-horizontal',direction:null,inclination:90,altitude:0,azimuth:null,twist});
  let direction:Direction;
  if(sx)direction=vector(Math.sign(tx),0,0);
  else if(sy)direction=vector(0,Math.sign(ty),0);
  else {
    const x=Math.tan(tx*DEG),y=Math.tan(ty*DEG),length=Math.hypot(x,y,1);
    direction=vector(x/length,y/length,1/length);
  }
  const [x,y,z]=direction,h=Math.hypot(x,y),vertical=h===0;
  return Object.freeze({source,status:vertical?'vertical':'resolved',direction,inclination:Math.atan2(h,z)/DEG,altitude:Math.atan2(z,h)/DEG,azimuth:vertical?null:azimuthOf(x,y),twist});
}
export function orientTrace(trace:InputTrace):readonly PenOrientation[]{
  if(trace.version!==1||!Array.isArray(trace.samples)||trace.samples.length>INPUT_LIMITS.samples)throw new RangeError('Invalid orientation trace');
  return Object.freeze(trace.samples.map(deriveOrientation));
}
/** Diagnostic ellipse, not a physical brush model. Constant area, aspect 1..3.
 * Twist is independent of the direction of the projected pen axis. */
export function orientationFootprint(o:PenOrientation,radius=1):OrientationFootprint|null{
  if(!Number.isFinite(radius)||radius<=0||radius>1024)throw new RangeError('Invalid footprint radius');
  if(o.direction===null)return null;
  const [x,y,z]=o.direction;
  if(![x,y,z].every(Number.isFinite)||z<0||z>1||Math.abs(Math.hypot(x,y,z)-1)>1e-10)throw new RangeError('Invalid orientation direction');
  const aspect=1+2*(1-z),factor=Math.sqrt(aspect);
  return Object.freeze({major:radius*factor,minor:radius/factor,angle:x===0&&y===0?null:azimuthOf(x,y),aspect});
}
