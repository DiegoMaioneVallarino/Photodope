import {readFileSync} from 'node:fs';
import {InputCapture} from '@graphics/physical-input';
import {observedPressureRange,pressureProfile,respondTrace} from '@graphics/physical-input/pressure';
const fixture=JSON.parse(readFileSync(new URL('../fixtures/physical-input-pen-v1.json',import.meta.url),'utf8'));
const [first,...rest]=fixture.events,c=new InputCapture(first,fixture.surface);
for(const e of rest)c.append(e,e.phase);
const trace=c.snapshot(),range=observedPressureRange(trace),before=JSON.stringify(trace);
const profiles=[.5,1,2.5].map(gamma=>{const profile=pressureProfile({version:1,low:range.low,high:range.high,gamma});return {profile,responses:respondTrace(trace,profile)};});
console.log(JSON.stringify({version:1,synthetic:true,range,trace,profiles,rawUnchanged:JSON.stringify(trace)===before},null,2));
