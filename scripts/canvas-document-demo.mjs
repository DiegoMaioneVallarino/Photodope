import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {initialState} from '../products/photodope/desktop/src/core/preview-state.ts';
import {action,registry} from '../products/photodope/desktop/src/core/actions.ts';
import {encodeCanvasDocument,decodeCanvasDocument,replaceCanvasDocument,newCanvasDocument} from '@photodope/desktop/canvas-document';
import {compileCanvasLayers} from '@photodope/desktop/canvas-layers';
import {SharedRenderSession} from '@graphics/headless';
let s=structuredClone(initialState);for(const a of [action.duplicateLayer('ribbon'),action.layerTransform('layer-1',{x:24,y:-12,rotation:25,scale:125}),action.layerOpacity('layer-1',65),action.moveLayer('layer-1',2),action.toggleLayer('swirl'),action.addLayer(),action.parameter('flow',42.5)]){const r=registry.execute(s,a);assert.ok(r.ok);s=r.value;}
const text=encodeCanvasDocument(s),restored=replaceCanvasDocument(initialState,decodeCanvasDocument(text),0),render=s=>{const c=compileCanvasLayers(s.doc.layers);return new SharedRenderSession().render(c.graph,c.request).root;};
const a=render(s),b=render(restored),blank=render(replaceCanvasDocument(initialState,newCanvasDocument(),0));assert.deepEqual(a,b);assert.ok(blank.every(x=>x===0));assert.deepEqual(s.doc,restored.doc);assert.equal(encodeCanvasDocument(restored),text);
if(process.argv[2])writeFileSync(process.argv[2],text,{flag:'wx'});
console.log(JSON.stringify({build:'B042',status:'pass',snapshotBytes:Buffer.byteLength(text),layers:s.doc.layers.length,pixels:320*192,rgba32fBytes:a.length,sha256:createHash('sha256').update(a).digest('hex'),restoredByteExact:true,canonicalRoundTrip:true,transparentNew:true,restoredHistory:restored.past.length,nextLayer:restored.nextLayer},null,2));
