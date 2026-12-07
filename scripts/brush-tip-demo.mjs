import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {SharedRenderSession} from '@graphics/headless';
const exchange=JSON.parse(readFileSync(new URL('../fixtures/brush-tip-exchange-v1.json',import.meta.url),'utf8'));
const session=new SharedRenderSession(),text=JSON.stringify(exchange),a=session.exchange(text),b=session.exchange(text);
assert.deepEqual(a.pixels,b.pixels);assert.equal(b.response.statistics.evaluated,0);
const report={build:'B055',scope:'hand-authored elliptical tip graph, not physical-input lowering',region:a.response.region,tipCount:exchange.params.graph.nodes.length-1,pixelFormat:a.response.pixelFormat,sha256:createHash('sha256').update(a.pixels).digest('hex'),cold:a.response.statistics,warm:b.response.statistics,byteEqual:true};
console.log(JSON.stringify(report,null,2));
