import {InputCapture} from '@graphics/physical-input';
import {MotionTracker,deriveMotionTrace} from '@graphics/physical-input/motion';
const points=[[0,0,0],[100,10,0],[200,30,0],[300,30,20],[400,30,20]];
const raw=([timeStamp,clientX,clientY],end=false)=>({pointerId:1,pointerType:'pen',timeStamp,clientX,clientY,buttons:end?0:1,pressure:end?0:.5});
const c=new InputCapture(raw(points[0]),{left:0,top:0,width:320,height:192});const tracker=new MotionTracker();const live=[tracker.append(c.last)];
for(let i=1;i<points.length;i++){const end=i===points.length-1;live.push(tracker.append(c.append(raw(points[i],end),end?'end':'move')));}
const trace=c.snapshot(),before=JSON.stringify(trace),motion=deriveMotionTrace(trace);
console.log(JSON.stringify({version:1,synthetic:true,units:{position:'CSS px',velocity:'CSS px/s',acceleration:'CSS px/s²'},trace,motion,rawUnchanged:before===JSON.stringify(trace),streamEqualsReplay:JSON.stringify(live)===JSON.stringify(motion)},null,2));
