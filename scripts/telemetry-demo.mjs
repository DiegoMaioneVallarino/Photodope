import {readFileSync} from 'node:fs';
import {InputCapture} from '@graphics/physical-input';
import {createTelemetry,encodeTelemetry,decodeTelemetry,replayTelemetry} from '@graphics/physical-input/telemetry';
const f=JSON.parse(readFileSync(new URL('../fixtures/physical-input-pen-v1.json',import.meta.url),'utf8'));
const c=new InputCapture(f.events[0],f.surface);for(const e of f.events.slice(1))c.append(e,e.phase);
const record=createTelemetry(c.snapshot(),{version:1,low:.1,high:.9,gamma:1.5});
const encoded=encodeTelemetry(record),decoded=decodeTelemetry(encoded);
console.log(JSON.stringify({synthetic:true,record:decoded,replay:replayTelemetry(decoded),roundTrip:encoded===encodeTelemetry(decoded)},null,2));
