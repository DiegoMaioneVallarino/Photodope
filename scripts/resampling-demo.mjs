import {InputCapture} from '@graphics/physical-input';
import {StrokeResampler,resampleTrace} from '@graphics/physical-input/resampling';
const rect={left:0,top:0,width:320,height:192};
const make=(points)=>{const raw=([x,y,t,p],end=false)=>({pointerId:1,pointerType:'pen',clientX:x,clientY:y,timeStamp:t,buttons:end?0:1,pressure:p,tiltX:30,tiltY:-20,twist:350});const c=new InputCapture(raw(points[0]),rect);for(let i=1;i<points.length;i++)c.append(raw(points[i],i===points.length-1),i===points.length-1?'end':'move');return c.snapshot();};
const sparse=make([[0,0,0,.2],[24,0,30,.8],[24,24,60,0]]),dense=make([[0,0,0,.2],[1,0,3,.225],[7,0,7,.375],[24,0,30,.8],[24,1,31,.7666666667],[24,10,45,.4666666667],[24,24,60,0]]);
const a=resampleTrace(sparse),b=resampleTrace(dense);const r=new StrokeResampler();for(const s of dense.samples)r.append(s);const positions=x=>x.points.map(p=>[p.x,p.y,p.distance]);
console.log(JSON.stringify({version:1,synthetic:true,units:'surface-local CSS px',sparse:{trace:sparse,resampled:a},dense:{trace:dense,resampled:b},samePositions:JSON.stringify(positions(a))===JSON.stringify(positions(b)),streamEqualsReplay:JSON.stringify(r.snapshot())===JSON.stringify(b)},null,2));
