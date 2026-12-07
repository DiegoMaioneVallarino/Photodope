import {readFileSync} from 'node:fs';
import {InputCapture} from '@graphics/physical-input';
import {deriveOrientation,orientTrace,orientationFootprint} from '@graphics/physical-input/orientation';
const f=JSON.parse(readFileSync(new URL('../fixtures/physical-input-pen-v1.json',import.meta.url),'utf8'));
const [first,...rest]=f.events,c=new InputCapture(first,f.surface);for(const e of rest)c.append(e,e.phase);
const trace=c.snapshot(),before=JSON.stringify(trace),orientations=orientTrace(trace);
const examples=[[0,0,0],[45,45,30],[90,0,90],[90,90,90],[null,20,180]].map(([tiltX,tiltY,twist])=>{const orientation=deriveOrientation({device:'pen',tiltX,tiltY,twist});return {tiltX,tiltY,twist,orientation,footprint:orientationFootprint(orientation)};});
console.log(JSON.stringify({version:1,synthetic:true,coordinateConvention:'x right, y down, z away from surface; clockwise azimuth from +x',trace,orientations,footprints:orientations.map(o=>orientationFootprint(o)),examples,rawUnchanged:before===JSON.stringify(trace)},null,2));
