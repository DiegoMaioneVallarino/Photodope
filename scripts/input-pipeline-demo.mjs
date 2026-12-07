import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
import {InputCapture} from '@graphics/physical-input';import {processInput,processRecord,DEFAULT_PIPELINE_SETTINGS} from '@graphics/physical-input/pipeline';import {encodeTelemetry,decodeTelemetry} from '@graphics/physical-input/telemetry';import {PaintHost} from '@photodope/desktop/paint-host';import {commitPhysicalPaint} from '@photodope/desktop/physical-paint';
const f=JSON.parse(readFileSync(new URL('../fixtures/physical-input-pen-v1.json',import.meta.url),'utf8'));
const c=new InputCapture(f.events[0],f.surface);for(const e of f.events.slice(1))c.append(e,e.phase);
const settings={...DEFAULT_PIPELINE_SETTINGS,spacing:16,pressure:{version:1,low:.1,high:.9,gamma:1.5}};
const t=c.snapshot(),r=processInput(t,settings);assert.deepEqual(processRecord(decodeTelemetry(encodeTelemetry(r.record)),settings.spacing),r);
const host=new PaintHost(),before=host.render(),p=commitPhysicalPaint(host,t,{size:18,color:[.2,.6,.9,1]},settings);assert.deepEqual(host.undo().rgba,before.rgba);assert.deepEqual(host.redo().rgba,p.frame.rgba);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
console.log(JSON.stringify({synthetic:true,rawSamples:t.samples.length,regularPoints:r.points.length,paintPoints:p.points.length,segments:p.segments,pathLength:r.resampled.pathLength,rawPathLength:r.rows.at(-1).motion.pathLength,tailDistance:r.resampled.tailDistance,rgbaBytes:p.frame.rgba.length,rgbaSha256:digest(p.frame.rgba),undoRedoExact:true,telemetryReplayExact:true,settings,record:r.record,points:r.points,terminal:r.terminal},null,2));
