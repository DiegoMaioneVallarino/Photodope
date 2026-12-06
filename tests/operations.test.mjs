import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OperationEngine, initialHistory, replayInvocations} from '../shared/operation-engine/src/index.ts';
import {ActionRegistry,objectSchema} from '../shared/action-registry/src/index.ts';
import {registry,action,invoke} from '../products/photodope/desktop/src/core/actions.ts';
import {initialState} from '../products/photodope/desktop/src/core/preview-state.ts';
import {assertEdge} from '../scripts/policy.mjs';
const start=()=>structuredClone(initialState);
const run=(s,a)=>{const r=registry.execute(s,a);assert.equal(r.ok,true);return r.value;};
test('records semantic identity, payload and exact before/after snapshots',()=>{
 const s=start(),n=run(s,action.parameter('flow',42));const op=n.past[0];
 assert.deepEqual(op,{kind:'action',sequence:1,parentSequence:null,actorId:'local:artist',source:'ui',actionId:'preview.parameter.flow.set',actionVersion:1,payload:{value:42},before:s.doc,after:n.doc});
 assert.equal(n.nextOperation,2);assert.equal(s.doc.flow,72);assert.equal(s.past.length,0);
});
test('history snapshots and payloads are isolated and immutable',()=>{
 const s=start(),a=action.parameter('flow',42),n=run(s,a);a.payload.value=12;s.doc.layers[0].name='mutated';n.doc.flow=99;
 const op=n.past[0];assert.equal(op.payload.value,42);assert.equal(op.before.layers[0].name,'Flow Ribbon');assert.equal(op.after.flow,42);
 assert.throws(()=>{op.before.layers[0].name='bad'},TypeError);assert.throws(()=>{op.payload.value=5},TypeError);
 const u=run(n,action.undo());u.doc.flow=2;assert.equal(op.before.flow,72);assert.equal(run(u,action.redo()).doc.flow,42);
});
test('undo/redo preserve operation identity, counters and workspace',()=>{
 let s=run(start(),action.addLayer());const op=s.past[0];s=run(s,action.workspace('dojo'));s=run(s,action.undo());assert.equal(s.future[0],op);assert.equal(s.workspace,'dojo');assert.equal(s.nextLayer,2);assert.equal(s.nextOperation,2);
 s=run(s,action.redo());assert.equal(s.past[0],op);assert.equal(s.doc.selected,'layer-1');assert.equal(s.nextOperation,2);
});
test('branch after undo discards redo without reusing IDs',()=>{
 let s=run(start(),action.addLayer());s=run(s,action.undo());s=run(s,action.addLayer());assert.equal(s.past[0].sequence,2);assert.equal(s.doc.selected,'layer-2');assert.equal(s.future.length,0);
});
test('no-op, rejected and workspace actions do not allocate operation IDs',()=>{
 let s=start();assert.equal(run(s,action.parameter('flow',72)),s);assert.equal(run(s,action.undo()),s);assert.equal(run(s,action.redo()),s);assert.equal(registry.execute(s,action.parameter('flow',101)).ok,false);
 s=run(s,action.workspace('dojo'));assert.equal(s.nextOperation,1);assert.equal(s.past.length,0);
});
test('complete invocation sequence replay is deterministic including branches',()=>{
 const actions=[action.addLayer(),action.undo(),action.addLayer(),action.toggleLayer('layer-2'),action.parameter('flow',44),action.workspace('pen'),action.undo(),action.redo()];
 const s=start(),expected=actions.reduce(run,s),r=replayInvocations(registry,s,JSON.parse(JSON.stringify(actions)));assert.equal(r.ok,true);assert.equal(r.applied,8);assert.deepEqual(r.value,expected);assert.equal(s.past.length,0);
});
test('invalid replay reports exact failure index without returning partial state',()=>{
 const s=start(),r=replayInvocations(registry,s,[action.addLayer(),invoke('missing.action'),action.undo()]);assert.deepEqual(r,{ok:false,value:s,index:1,code:'unknown-action'});assert.equal(r.value,s);assert.equal(s.doc.layers.length,4);
});
test('bounded history retains newest operation IDs and exact reversible states',()=>{
 let s=start();for(let i=0;i<100;i++)s=run(s,action.parameter('flow',i));assert.equal(s.past.length,80);assert.equal(s.past[0].sequence,21);assert.equal(s.past.at(-1).sequence,100);
 for(let i=0;i<80;i++)s=run(s,action.undo());assert.equal(s.doc.flow,19);assert.equal(s.future.length,80);assert.equal(s.nextOperation,101);assert.equal(run(s,action.undo()),s);
 for(let i=0;i<80;i++)s=run(s,action.redo());assert.equal(s.doc.flow,99);assert.equal(s.past.length,80);
});
test('generic engine can run a different product model without Photodope',()=>{
 const e=new OperationEngine(2),r=new ActionRegistry();const d={id:'motion.offset.set',version:1,label:'Offset',scope:'document',undoable:true,input:objectSchema({value:{type:'number'}})};
 r.register(d,(s,p)=>e.apply(s,d,p,(s,p)=>({...s,doc:{offset:p.value}})));r.seal();const s={doc:{offset:0},...initialHistory(),viewport:'timeline'};
 const result=r.execute(s,{id:d.id,payload:{value:12},source:'api'});assert.equal(result.ok,true);assert.equal(result.value.doc.offset,12);assert.equal(e.undo(result.value).doc.offset,0);
});
test('engine rejects invalid limits and accidental workspace document changes',()=>{
 assert.throws(()=>new OperationEngine(0),/limit/);const e=new OperationEngine();const s={doc:{value:0},...initialHistory()};const d={id:'test.workspace',version:1,label:'Workspace',scope:'workspace',undoable:false,input:objectSchema()};
 assert.throws(()=>e.apply(s,d,{},s=>({...s,doc:{value:1}})),/Workspace action/);
 assert.throws(()=>e.apply(s,{...d,scope:'document'}, {},s=>s),/Non-reversible/);
});
test('shared dependency edge is directed and narrowly scoped',()=>{
 assert.doesNotThrow(()=>assertEdge('shared/operation-engine','shared/action-registry'));
 assert.throws(()=>assertEdge('shared/action-registry','shared/operation-engine'),/Forbidden/);
 assert.throws(()=>assertEdge('shared/flowfeel','shared/operation-engine'),/Forbidden/);
});
