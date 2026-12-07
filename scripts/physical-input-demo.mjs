import {readFileSync} from 'node:fs';
import {InputCapture} from '@graphics/physical-input';
const fixture=JSON.parse(readFileSync(new URL('../fixtures/physical-input-pen-v1.json',import.meta.url),'utf8'));
const [first,...rest]=fixture.events;
const capture=new InputCapture(first,fixture.surface);
for(const e of rest)capture.append(e,e.phase);
console.log(JSON.stringify(capture.snapshot(),null,2));
