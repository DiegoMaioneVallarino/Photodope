/** B044: cross-subsystem acceptance scenarios, executable without DOM or native GPU. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {initialState,operationEngine} from '../products/photodope/desktop/src/core/preview-state.ts';
import {action,registry,invoke} from '../products/photodope/desktop/src/core/actions.ts';
import {gestureTransform,IDENTITY_TRANSFORM} from '../products/photodope/desktop/src/core/layer-transform.ts';
import {camera,documentToView,viewToDocument,navigateCamera,panCamera,resizeCamera,viewTransform} from '@photodope/desktop/viewport';
import {assistMove} from '@photodope/desktop/spatial-assistance';
import {compileCanvasLayers,layerRenderKey,MAX_LAYERS} from '@photodope/desktop/canvas-layers';
import {encodeCanvasDocument,decodeCanvasDocument,decodeCanvasBytes,replaceCanvasDocument,newCanvasDocument} from '@photodope/desktop/canvas-document';
import {CanvasSurfaceSession,presentCanvasFrame} from '@photodope/desktop/canvas-surface';
import {SharedRenderSession} from '@graphics/headless';
import {toSrgb8} from '@graphics/pixel-core';
import {validateRequest} from '@graphics/api-contracts';
export const start=()=>structuredClone(initialState);
export function run(s,a){const r=registry.execute(s,a);assert.equal(r.ok,true);return r.value;}
const hash=b=>createHash('sha256').update(b).digest('hex');
const geometry={document:{x:0,y:0,width:320,height:192},viewport:{width:800,height:600},fit:'contain'};
const pivot={x:160,y:96};
const near=(a,b)=>{assert.ok(Math.abs(a.x-b.x)<1e-8);assert.ok(Math.abs(a.y-b.y)<1e-8);};
export function render(s,session=new SharedRenderSession()) {const c=compileCanvasLayers(s.doc.layers);return session.render(c.graph,c.request);}
export function creativeCycle(){
 const warm=new SharedRenderSession(),base=start(),first=render(base,warm);let s=base;
 const original=structuredClone(base),anchor={x:274,y:201};let cam=navigateCamera(geometry,camera(),153,anchor);near(viewToDocument(geometry,cam,anchor),viewToDocument(geometry,camera(),anchor));cam=panCamera(cam,{x:32,y:-18});s=run(s,action.zoom(cam.zoom));assert.equal(s.revision,base.revision);assert.equal(s.doc,base.doc);
 s=run(s,action.duplicateLayer('ribbon'));const id=s.doc.selected;assert.equal(id,'layer-1');
 const p=documentToView(geometry,cam,pivot),q=documentToView(geometry,cam,{x:177,y:127});const scale=viewTransform(geometry,cam).scale;
 const moved=assistMove(IDENTITY_TRANSFORM,viewToDocument(geometry,cam,p),viewToDocument(geometry,cam,q),pivot,{width:320,height:192,scale,grid:true,enabled:true});assert.deepEqual(moved.transform,{x:16,y:32,rotation:0,scale:100});assert.equal(moved.locks.x.position,176);assert.equal(moved.locks.y.position,128);
 const center={x:176,y:128};const rotated=gestureTransform(moved.transform,'rotate',{x:196,y:128},{x:176,y:148},pivot);const transformed=gestureTransform(rotated,'scale',{x:196,y:128},{x:201,y:128},pivot);assert.deepEqual(transformed,{x:16,y:32,rotation:90,scale:125});
 s=run(s,action.layerTransform(id,transformed));s=run(s,action.layerOpacity(id,63));s=run(s,action.moveLayer(id,2));s=run(s,action.toggleLayer('swirl'));s=run(s,action.addLayer());
 const edited=render(s,warm);assert.notEqual(hash(edited.root),hash(first.root));assert.deepEqual(edited.root,render(s).root);
 const history=s.past.length;assert.equal(history,6);const key=layerRenderKey(s.doc.layers);const snapshot=encodeCanvasDocument(s);
 // Selection is editable metadata, not a render dependency.
 const selected=run(s,action.selectLayer(id));assert.equal(layerRenderKey(selected.doc.layers),key);assert.deepEqual(render(selected,warm).root,edited.root);
 const reused=render(s,warm);assert.equal(reused.statistics.evaluated,0);
 let undo=s;for(let i=0;i<history;i++)undo=run(undo,action.undo());assert.deepEqual(undo.doc,base.doc);assert.deepEqual(render(undo,warm).root,first.root);for(let i=0;i<history;i++)undo=run(undo,action.redo());assert.deepEqual(undo.doc,s.doc);assert.deepEqual(render(undo,warm).root,edited.root);
 const reopened=replaceCanvasDocument(undo,decodeCanvasBytes(new TextEncoder().encode(snapshot)),undo.revision);assert.equal(reopened.zoom,100);assert.equal(reopened.past.length,0);assert.equal(reopened.future.length,0);assert.equal(encodeCanvasDocument(reopened),snapshot);assert.deepEqual(render(reopened).root,edited.root);
 const next=run(reopened,action.addLayer());assert.equal(next.doc.selected,'layer-3');assert.deepEqual(render(next).root,edited.root);assert.deepEqual(run(next,action.undo()).doc,reopened.doc);
 assert.deepEqual(base,original);
 return {history,documentBytes:Buffer.byteLength(snapshot),layers:s.doc.layers.length,pixels:320*192,initialSha256:hash(first.root),editedSha256:hash(edited.root),warmReused:reused.statistics.reused,restoredExact:true,undoRedoExact:true,viewportAnchorExact:true,gridSnap:true,allocatorPreserved:true};
}
export function presentationCycle(){
 const s=start(),surface=new CanvasSurfaceSession(),c=compileCanvasLayers(s.doc.layers),f=surface.render(c.graph,c.request),r=render(s);assert.deepEqual(f.rgba,toSrgb8(r.root,r.region));let writes=0,bytes;const canvas={width:1,height:1,getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:image=>{writes++;bytes=image.data;}})};presentCanvasFrame(canvas,f);assert.equal(canvas.width,320);assert.equal(canvas.height,192);assert.deepEqual(bytes,new Uint8ClampedArray(f.rgba));
 const a={x:73,y:51},c1=navigateCamera(geometry,camera(),200,documentToView(geometry,camera(),a));const next={...geometry,viewport:{width:550,height:720}},c2=resizeCamera(geometry,next,c1);near(viewToDocument(geometry,c1,{x:400,y:300}),viewToDocument(next,c2,{x:275,y:360}));assert.equal(writes,1);assert.deepEqual(bytes,new Uint8ClampedArray(f.rgba));return {displaySha256:hash(f.rgba),backingWrites: writes,pixels:320*192};
}
export function transactionCycle(){
 const s=start(),steps=[action.duplicateLayer('swirl'),action.layerTransform('layer-1',{x:-16,y:32,rotation:-45,scale:75}),action.layerOpacity('layer-1',35),action.moveLayer('layer-1',0)];let manual=s;const apiSteps=steps.map((a,i)=>{const v=validateRequest(registry.list(),{protocolVersion:1,requestId:`gate-${i}`,action:a.id,actionVersion:1,payload:a.payload});assert.ok(v.ok);return invoke(v.request.action,v.request.payload,'api');});for(const a of steps)manual=run(manual,a);
 const r=operationEngine.transact(registry,s,apiSteps,s.revision,{actorId:'api:workspace-gate'});assert.ok(r.ok);assert.equal(r.value.past.length,1);assert.deepEqual(r.value.doc,manual.doc);assert.deepEqual(render(r.value).root,render(manual).root);assert.deepEqual(run(r.value,action.undo()).doc,s.doc);assert.deepEqual(run(run(r.value,action.undo()),action.redo()).doc,manual.doc);const failed=operationEngine.transact(registry,s,[steps[0],action.layerOpacity('layer-1',101)],s.revision);assert.equal(failed.ok,false);assert.equal(failed.value,s);return {steps:steps.length,manualHistory:manual.past.length,apiHistory:r.value.past.length,rollback:true,renderExact:true};
}
export function maxStackCycle(){
 let s=start();for(let i=4;i<MAX_LAYERS;i++)s=run(s,action.duplicateLayer('ribbon'));for(const [i,l] of s.doc.layers.entries()){s=run(s,action.layerOpacity(l.id,50+i%40));if(l.id!=='base')s=run(s,action.layerTransform(l.id,{x:i-9,y:16-i,rotation:i*7-45,scale:75+i}));}
 assert.equal(s.doc.layers.length,20);assert.equal(run(s,action.addLayer()),s);const a=render(s),file=encodeCanvasDocument(s),restored=replaceCanvasDocument(s,decodeCanvasDocument(file),s.revision),b=render(restored);assert.deepEqual(a.root,b.root);return {layers:20,tasks:a.statistics.evaluated,documentBytes:Buffer.byteLength(file),sha256:hash(a.root),restoredExact:true};
}
export function lifecycleCycle(){
 let s=run(start(),action.toggleLayer('swirl'));const before=structuredClone(s),file=decodeCanvasDocument(encodeCanvasDocument(s));assert.throws(()=>replaceCanvasDocument(s,{...file,version:99},s.revision));assert.throws(()=>replaceCanvasDocument(s,file,s.revision-1));assert.deepEqual(s,before);const blank=replaceCanvasDocument(s,newCanvasDocument(),s.revision);assert.ok(render(blank).root.every(x=>x===0));assert.equal(run(blank,action.undo()),blank);const back=replaceCanvasDocument(blank,file,blank.revision);assert.deepEqual(render(back).root,render(s).root);return {invalidRejected:true,staleRejected:true,transparentNew:true,restoredExact:true};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify({build:'B044',status:'pass',creative:creativeCycle(),presentation:presentationCycle(),api:transactionCycle(),maxStack:maxStackCycle(),lifecycle:lifecycleCycle()},null,2));
