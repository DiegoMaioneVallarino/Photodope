import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ActionRegistry, objectSchema } from '../shared/action-registry/src/index.ts';
import { registry, action, commands, invoke, shortcut } from '../products/photodope/desktop/src/core/actions.ts';
import { initialState } from '../products/photodope/desktop/src/core/preview-state.ts';
const start=()=>structuredClone(initialState);
const run=(s,a)=>{const r=registry.execute(s,a);assert.equal(r.ok,true);return r.value;};
const descriptor={id:'test.increment',version:1,label:'Increment',scope:'document',undoable:true,input:objectSchema({value:{type:'number',minimum:0,maximum:10}})};
test('registration rejects duplicate IDs, invalid IDs, invalid presets and sealed registration',()=>{
 const r=new ActionRegistry();r.register(descriptor,(s,p)=>s+p.value);
 assert.throws(()=>r.register(descriptor,s=>s),/Duplicate/);
 assert.throws(()=>r.register({...descriptor,id:'BAD'},s=>s),/Invalid action ID/);
 assert.throws(()=>r.register({...descriptor,id:'test.other',commands:[{label:'bad',icon:'x',payload:{value:11}}]},s=>s),/Invalid command preset/);
 r.seal();assert.throws(()=>r.register({...descriptor,id:'test.other'},s=>s),/sealed/);
});
test('descriptors are immutable copies and serializable',()=>{
 const r=new ActionRegistry();const d=structuredClone(descriptor);r.register(d,(s,p)=>s+p.value);d.input.properties.value.maximum=999;
 assert.equal(r.list()[0].input.properties.value.maximum,10);assert.throws(()=>{r.list()[0].label='bad';},TypeError);
 assert.deepEqual(JSON.parse(JSON.stringify(r.list())),r.list());
});
test('invalid payloads do not invoke handler',()=>{
 const r=new ActionRegistry();let count=0;r.register(descriptor,(s,p)=>{count++;return s+p.value;});
 for(const payload of [null,[],{}, {value:'2'}, {value:NaN},{value:Infinity},{value:11},{value:-1},{value:2,extra:true},Object.create({value:2}),{get value(){throw new Error('getter invoked')}}]) assert.deepEqual(r.execute(0,{id:descriptor.id,source:'ui',payload}),{ok:false,code:'invalid-payload'});
 assert.equal(count,0);assert.deepEqual(r.execute(1,{id:descriptor.id,source:'ui',payload:{value:2}}),{ok:true,value:3});
});
test('unknown action and source rejected',()=>{
 assert.equal(registry.execute(start(),invoke('unknown.action')).code,'unknown-action');
 assert.equal(registry.execute(start(),{...action.undo(),source:'bogus'}).code,'unsupported-source');
});
test('all 17 descriptors unique; ten palette presets valid',()=>{
 const ds=registry.list();assert.equal(ds.length,17);assert.equal(new Set(ds.map(d=>d.id)).size,17);assert.equal(commands('').length,10);
 for(const c of commands('')) assert.equal(registry.execute(start(),invoke(c.id,c.payload,'palette')).ok,true);
 assert.equal(commands('COMPONENTS')[0].label,'Open Components');
});
test('different sources share same semantic transition',()=>{
 const s=start(), a=action.parameter('flow',35);for(const source of ['ui','keyboard','palette','gesture','macro','api']) {const n=run(s,{...a,source});assert.deepEqual(n.doc,run(s,a).doc);assert.equal(n.past[0].source,source);}assert.equal(s.doc.flow,72);
});
test('parameter constraints, no-op history, undo and redo',()=>{
 let s=start();s=run(s,action.parameter('flow',35));assert.equal(s.doc.flow,35);assert.equal(s.past.length,1);assert.equal(run(s,action.parameter('flow',35)),s);
 assert.equal(registry.execute(s,action.parameter('flow',101)).ok,false);assert.equal(registry.execute(s,action.blend('invalid')).ok,false);
 s=run(s,shortcut(false));assert.equal(s.doc.flow,72);s=run(s,shortcut(true));assert.equal(s.doc.flow,35);s=run(s,action.undo());s=run(s,action.shader(false));assert.equal(s.future.length,0);
});
test('layer operations deterministic, undoable, IDs not reused after undo',()=>{
 let s=start();const a=action.addLayer();assert.deepEqual(run(s,a),run(s,a));s=run(s,a);assert.equal(s.doc.selected,'layer-1');s=run(s,action.toggleLayer('layer-1'));assert.equal(s.doc.layers[0].visible,false);s=run(s,action.selectLayer('base'));assert.equal(s.doc.selected,'base');assert.equal(run(s,action.selectLayer('missing')),s);
 s=run(s,action.undo());s=run(s,action.undo());s=run(s,action.undo());assert.equal(s.doc.layers.length,4);s=run(s,a);assert.equal(s.doc.selected,'layer-2');
});
test('workspace and viewport changes do not enter document history',()=>{
 let s=start();s=run(s,action.tool('Components'));assert.equal(s.workspace,'components');s=run(s,action.workspace('dojo'));s=run(s,action.zoom(999));s=run(s,action.hints());assert.equal(s.workspace,'dojo');assert.equal(s.zoom,200);assert.equal(s.hints,false);assert.equal(s.past.length,0);
});
test('history bounded to 80 preview snapshots',()=>{
 let s=start();for(let i=0;i<100;i++)s=run(s,action.parameter('flow',i));assert.equal(s.past.length,80);
});
