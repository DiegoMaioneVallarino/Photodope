import test from 'node:test';
import assert from 'node:assert/strict';
import {cases,checkCase,knownAnswer,checkTemporal,checkFailure,compare,spec} from './support/graph-conformance.mjs';
for(const c of cases())test(`B024 ${c.id}: independent oracle, ROI, tiles, scheduler, incremental edit`,()=>checkCase(c));
test('B024 analytically known 2x2 composite',()=>knownAnswer());
test('B024 exact rational seeks and localized temporal invalidation',()=>checkTemporal());
test('B024 failed evaluation and budget rejection preserve cache',()=>checkFailure());
test('B024 comparison detects corrupt channels and NaN',()=>{assert.throws(()=>compare([.1],[.2],'mutated'));assert.throws(()=>compare([NaN],[0],'nan'));assert.throws(()=>compare([0,1],[0],'length'));});
test('B024 deterministic matrix and all configured tile sizes represented',()=>{assert.deepEqual(cases(),cases());assert.equal(cases().length,spec.cases);assert.deepEqual([...new Set(cases().map(c=>c.tileSize))],spec.tileSizes);});
