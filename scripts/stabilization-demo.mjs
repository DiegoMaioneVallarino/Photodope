import {InputCapture} from '@graphics/physical-input';
import {StrokeStabilizer,stabilizeTrace} from '@graphics/physical-input/stabilization';
const rect={left:0,top:0,width:320,height:192};
const raw=i=>({pointerId:1,pointerType:'pen',clientX:20+i*.4,clientY:96+(i%2?2:-2),timeStamp:i*8,buttons:1,pressure:.5,tiltX:30,tiltY:-20});
const c=new InputCapture(raw(0),rect);for(let i=1;i<200;i++)c.append(raw(i),'move');const trace=c.snapshot(),stabilized=stabilizeTrace(trace);const f=new StrokeStabilizer(rect);for(const s of trace.samples)f.append(s);
const rms=values=>Math.sqrt(values.reduce((s,x)=>s+x*x,0)/values.length);const points=stabilized.points.slice(20),rawRms=rms(points.map(p=>p.rawY-96)),filteredRms=rms(points.map(p=>p.y-96));
console.log(JSON.stringify({version:1,synthetic:true,units:'surface-local CSS px',trace,stabilized,metrics:{rawRms,filteredRms,reductionPercent:100*(1-filteredRms/rawRms),warmupExcluded:20,streamEqualsReplay:JSON.stringify(f.snapshot())===JSON.stringify(stabilized)}},null,2));
