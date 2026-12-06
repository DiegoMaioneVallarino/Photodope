import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {ComponentLibrary,renderComponentScene,ComponentRenderSession} from '@graphics/headless';
const read=n=>JSON.parse(readFileSync(new URL(`../fixtures/${n}.json`,import.meta.url),'utf8'));
export function runDemo(){
 const defs=read('component-scene-library-v1'),scene=read('component-scene-v1'),lib=new ComponentLibrary(defs),r=renderComponentScene(lib,scene);
 // Independent per-pixel oracle for the three nonoverlapping frames. Derive the
 // transforms from the fixture's known dimensions, not the placement solver.
 const transforms=[{x:-184,y:16,scale:2.25},{x:192,y:16,scale:7/6},{x:432,y:0,scale:1}];
 // fill: width=432, focal .7 aligned to center => x=16+80-302.4=-206.4 (clamped to [-256,16]);
 transforms[0].x=-206.4;
 // crop: height=128, focal .85 aligned center => y=16+56-108.8, clamped to y=0.
 const q=read('component-runtime-request-v1'),sources=scene.instances.map(i=>new ComponentRenderSession().render(JSON.stringify(defs[0]),JSON.stringify(i.instance),JSON.stringify(q)).root);
 const expected=new Uint8Array(r.root.length);let covered=0;
 for(let y=0;y<scene.region.height;y++)for(let x=0;x<scene.region.width;x++)for(const [i,item] of scene.instances.entries()){
   const t=transforms[i],f=item.frame;if(x+.5<f.x||x+.5>=f.x+f.width||y+.5<f.y||y+.5>=f.y+f.height)continue;
   const sx=Math.floor((x+.5-t.x)/t.scale),sy=Math.floor((y+.5-t.y)/t.scale);if(sx<0||sx>=192||sy<0||sy>=128)continue;
   const si=(sy*192+sx)*16,di=(y*640+x)*16;expected.set(sources[i].subarray(si,si+16),di);covered++;
 }
 assert.deepEqual(r.root,expected);
 const follow=structuredClone(scene.instances[0].instance);follow.component.policy='follow';follow.overrides.softness=9;const upgraded=lib.upgrade(follow,2);assert.equal(lib.resolve(follow).definition.revision,1);assert.equal(upgraded.component.revision,2);assert.equal(upgraded.overrides.softness,9);
 return {build:'B033',status:'pass',scope:'flat-component-scene-cpu-reference',statistics:r.statistics,coveredPixels:covered,byteEqualToIndependentPlacement:true,sha256:createHash('sha256').update(r.root).digest('hex'),placements:r.instances.map(x=>({id:x.instance,revision:x.revision,placement:x.placement,statistics:x.statistics})),upgrade:{oldRevision:1,newRevision:2,preservedOverride:9},nativeValidated:false,gpuValidated:false,uiValidated:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(runDemo(),null,2));
