import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registry,action,invoke} from '../products/photodope/desktop/src/core/actions.ts';
import {initialState,operationEngine as engine} from '../products/photodope/desktop/src/core/preview-state.ts';
import {ActionRegistry,objectSchema} from '../shared/action-registry/src/index.ts';
import {OperationEngine,initialHistory,MAX_TRANSACTION_STEPS} from '../shared/operation-engine/src/index.ts';
const start=()=>structuredClone(initialState);
const run=(s,a,host)=>{const r=registry.execute(s,a,host);assert.equal(r.ok,true);return r.value;};
const batch=(s,actions,rev=s.revision,host={actorId:'local:artist'})=>engine.transact(registry,s,actions,rev,host);
test('atomic multi-action commit with one actor, one sequence, one revision and ordered steps',()=>{
 const s=start(),a=[action.addLayer(),invoke('preview.parameter.flow.set',{value:45},'macro'),action.toggleLayer('layer-1')];
 const r=batch(s,a,0,{actorId:'local:tool'});assert.equal(r.ok,true);assert.equal(r.changed,true);const n=r.value,op=n.past[0];
 assert.equal(n.past.length,1);assert.equal(n.nextOperation,2);assert.equal(n.revision,1);assert.equal(n.headOperation,1);assert.equal(op.kind,'transaction');assert.equal(op.actorId,'local:tool');assert.equal(op.parentSequence,null);
 assert.deepEqual(op.steps.map(x=>[x.actionId,x.source]),a.map(x=>[x.id,x.source]));assert.equal(n.doc.flow,45);assert.equal(n.doc.layers[0].visible,false);assert.equal(s.doc.layers.length,4);assert.equal(s.nextLayer,1);assert.equal(n.nextLayer,2);
 assert.throws(()=>{op.steps[1].payload.value=90},TypeError);assert.deepEqual(op.before,s.doc);assert.deepEqual(op.after,n.doc);
});
test('group undo/redo is atomic and preserves allocation counters and provenance',()=>{
 const s=start(),n=batch(s,[action.addLayer(),action.parameter('flow',30)]).value;const u=run(n,action.undo());assert.deepEqual(u.doc,s.doc);assert.equal(u.headOperation,null);assert.equal(u.revision,2);assert.equal(u.nextLayer,2);assert.equal(u.future[0],n.past[0]);const r=run(u,action.redo());assert.deepEqual(r.doc,n.doc);assert.equal(r.headOperation,1);assert.equal(r.revision,3);assert.equal(r.past[0],n.past[0]);
});
test('validation failure rolls back earlier steps, IDs, history and redo branch',()=>{
 const s=run(run(start(),action.addLayer()),action.undo());const before=structuredClone(s);const r=batch(s,[action.addLayer(),action.parameter('flow',101)]);assert.deepEqual(r,{ok:false,value:s,code:'invalid-payload',index:1});assert.equal(r.value,s);assert.deepEqual(s,before);assert.equal(run(s,action.redo()).doc.selected,'layer-1');
});
test('history/workspace and unknown actions cannot enter a document transaction',()=>{
 const s=start();for(const [a,code] of [[action.undo(),'unsupported-scope'],[action.workspace('dojo'),'unsupported-scope'],[invoke('missing.action'),'unknown-action'],[{...action.addLayer(),source:'bad'},'unsupported-source']]){const r=batch(s,[action.addLayer(),a]);assert.deepEqual(r,{ok:false,value:s,code,index:1});}
});
test('stale revision rejected including undo/redo ABA and no-op navigation',()=>{
 const s=start(),n=run(s,action.addLayer()),u=run(n,action.undo()),r=run(u,action.redo());assert.equal(r.headOperation,n.headOperation);assert.equal(batch(r,[action.addLayer()],n.revision).code,'conflict');assert.equal(batch(u,[action.addLayer()],s.revision).code,'conflict');const w=run(r,action.workspace('pen'));assert.equal(w.revision,r.revision);assert.equal(batch(w,[action.addLayer()],r.revision).ok,true);
});
test('actor comes from host not invocation; malformed actor rejected',()=>{
 const s=start(),n=run(s,{...action.addLayer(),actorId:'spoof'},{actorId:'api:client-1'});assert.equal(n.past[0].actorId,'api:client-1');assert.throws(()=>run(s,action.addLayer(),{actorId:'bad\n'}),/actor ID/);assert.equal(batch(s,[action.addLayer()],0,{actorId:''}).code,'invalid-actor');
});
test('empty, oversized and all-no-op batches do not allocate history',()=>{
 const s=start();assert.equal(batch(s,[]).code,'invalid-transaction');assert.equal(batch(s,Array(MAX_TRANSACTION_STEPS+1).fill(action.addLayer())).code,'invalid-transaction');assert.deepEqual(batch(s,[action.parameter('flow',72),action.selectLayer('ribbon')]),{ok:true,value:s,changed:false});
});
test('no-op steps omitted; net-zero changed steps retained for provenance',()=>{
 const s=start(),r=batch(s,[action.parameter('flow',72),action.parameter('flow',40),action.parameter('flow',72)]);assert.equal(r.changed,true);assert.deepEqual(r.value.doc,s.doc);assert.equal(r.value.past[0].steps.length,2);
});
test('branch parent points to active head not last allocated ID',()=>{
 let s=run(start(),action.addLayer());s=run(s,action.parameter('flow',40));s=run(s,action.undo());s=batch(s,[action.parameter('flow',25),action.shader(false)]).value;assert.equal(s.past.at(-1).sequence,3);assert.equal(s.past.at(-1).parentSequence,1);assert.equal(s.future.length,0);
});
test('evicted baseline retains correct causal parent after undoing all retained commits',()=>{
 let s=start();for(let i=0;i<85;i++)s=run(s,action.parameter('flow',i));for(let i=0;i<80;i++)s=run(s,action.undo());assert.equal(s.past.length,0);assert.equal(s.headOperation,5);const n=batch(s,[action.addLayer()]).value;assert.equal(n.past[0].parentSequence,5);assert.equal(n.past[0].sequence,86);
});
test('same transaction sequence and host produce identical records',()=>{
 const s=start(),a=[action.addLayer(),action.parameter('flow',55)];assert.deepEqual(batch(s,a),batch(s,JSON.parse(JSON.stringify(a))));
});
test('throwing handler on detached state cannot publish partial document',()=>{
 const e=new OperationEngine(),r=new ActionRegistry(),d={id:'test.fail',version:1,label:'Fail',scope:'document',undoable:true,input:objectSchema()};r.register(d,s=>{s.doc.value=999;throw Error('failure')});const s={doc:{value:1},...initialHistory()};const out=e.transact(r,s,[{id:d.id,payload:{},source:'ui'}],0);assert.deepEqual(out,{ok:false,value:s,code:'internal-error',index:0});assert.equal(s.doc.value,1);
});
