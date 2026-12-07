import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateContracts,validateRequest,PROTOCOL_VERSION,ERROR_CODES} from '../integration/api-contracts/src/index.ts';
import {registry} from '../products/photodope/desktop/src/core/actions.ts';
import {objectSchema,validatePayload} from '../shared/action-registry/src/index.ts';
const ds=registry.list();
const request=(overrides={})=>({protocolVersion:1,requestId:'demo-1',action:'preview.parameter.flow.set',actionVersion:1,payload:{value:45},...overrides});
const check=r=>validateRequest(ds,r);
test('catalog derives all 22 actions and is independent of registration order',()=>{
 const c=generateContracts('photodope',ds);assert.equal(c.manifest.actions.length,22);assert.equal(c.manifest.transport,'none');assert.equal(c.manifest.protocolVersion,PROTOCOL_VERSION);assert.deepEqual(c,generateContracts('photodope',[...ds].reverse()));assert.equal(c.requestSchema.oneOf.length,22);
 for(const d of ds){const branch=c.requestSchema.oneOf.find(b=>b.properties.action.const===d.id);assert.deepEqual(branch.properties.payload,d.input);}
});
test('manifest excludes handlers, shortcuts and command presentation presets',()=>{
 const c=generateContracts('photodope',ds);for(const a of c.manifest.actions)assert.deepEqual(Object.keys(a).sort(),['id','input','label','scope','undoable','version']);
 assert.throws(()=>generateContracts('photodope',[]));assert.throws(()=>generateContracts('photodope',[ds[0],ds[0]]));assert.throws(()=>generateContracts('Invalid Product',ds));
});
test('valid request normalized without mutating or retaining payload',()=>{
 const input=request();const r=check(input);assert.equal(r.ok,true);assert.deepEqual(r.request,input);assert.notEqual(r.request.payload,input.payload);r.request.payload.value=3;assert.equal(input.payload.value,45);
});
test('all registered actions have a valid request',()=>{
 for(const d of ds){const payload=Object.fromEntries(Object.entries(d.input.properties).map(([k,s])=>[k,s.type==='string'?s.enum?.[0]??'base':s.type==='boolean'?true:s.minimum??0]));assert.equal(check(request({action:d.id,payload})).ok,true,d.id);}
});
test('invalid envelopes reject extra keys, missing keys, invalid IDs, getters and source spoofing',()=>{
 const {payload,...missing}=request();for(const r of [null,[],missing,request({source:'api'}),request({actor:'root'}),request({requestId:''}),request({requestId:'a\n'}),request({requestId:'a b'}),request({requestId:'a'.repeat(129)}),request({protocolVersion:'1'}),request({actionVersion:1.5}),request({action:4}),Object.create(request()),{...request(),get payload(){throw Error('getter');}}, {...request(),[Symbol('extra')]:1}])assert.deepEqual(check(r),{ok:false,code:'invalid-envelope'});
});
test('protocol and action versions independently checked',()=>{
 assert.deepEqual(check(request({protocolVersion:2})),{ok:false,code:'unsupported-protocol'});assert.deepEqual(check(request({actionVersion:2})),{ok:false,code:'unsupported-action-version'});assert.deepEqual(check(request({action:'unknown.action'})),{ok:false,code:'unknown-action'});
});
test('payload validation uses registry rules',()=>{
 for(const p of [null,[],{}, {value:101},{value:-1},{value:NaN},{value:Infinity},{value:'45'},{value:45,extra:1}])assert.deepEqual(check(request({payload:p})),{ok:false,code:'invalid-payload'});
 assert.equal(check(request({payload:{value:0}})).ok,true);assert.equal(check(request({payload:{value:100}})).ok,true);
});
test('Unicode length matches JSON Schema code point semantics',()=>{
 const s=objectSchema({id:{type:'string',minLength:1,maxLength:1}});assert.equal(validatePayload(s,{id:'😀'}),true);assert.equal(validatePayload(s,{id:'😀a'}),false);
});
test('response schema has disjoint success and failure branches',()=>{
 const s=generateContracts('photodope',ds).responseSchema;assert.equal(s.oneOf[0].properties.ok.const,true);assert.equal(s.oneOf[1].properties.ok.const,false);assert.deepEqual(s.oneOf[1].properties.error.properties.code.enum,ERROR_CODES);
});
test('checked-in fixture outcomes agree with runtime validator',async()=>{
 const {readFile}=await import('node:fs/promises');const fixtures=JSON.parse(await readFile(new URL('../fixtures/api-contract-v1.json',import.meta.url),'utf8'));for(const f of fixtures.requests){const result=check(f.value);assert.equal(result.ok,f.valid,f.name);if(!f.valid)assert.equal(result.code,f.code,f.name);}
});
