/** B031 cross-version regression and host-selected package extension. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {cases} from '../tests/support/graph-conformance.mjs';
import {OperatorPackageSession,CpuFrameSession,REFERENCE_PACKAGES,EXTENDED_PACKAGES} from '@graphics/headless';
const read=n=>readFileSync(new URL(`../fixtures/${n}.json`,import.meta.url),'utf8'),hash=b=>createHash('sha256').update(b).digest('hex');
export async function runDemo(){
  const baseline=JSON.parse(read('operator-package-baseline-v1')),reference=new OperatorPackageSession(REFERENCE_PACKAGES),extended=new OperatorPackageSession(EXTENDED_PACKAGES);
  const matrix=cases().map((c,i)=>{const q=JSON.parse(read('cpu-request-v1'));q.request.region=c.roi;q.request.time.seconds=c.time;const r=reference.render(JSON.stringify(c.g),JSON.stringify(q)),digest=hash(r.root);assert.equal(c.id,baseline.matrix[i].id);assert.equal(digest,baseline.matrix[i].sha256,c.id);return {id:c.id,sha256:digest};});
  const g=read('full-frame-graph-v1'),q=read('full-frame-sequence-v1'),frames=await new CpuFrameSession().renderCached(g,q,{async read(){return null},async write(){return true}});
  for(const [i,f] of frames.frames.entries()){assert.equal(hash(f.root),baseline.frames[i].sha256);assert.equal(f.key,baseline.frames[i].cacheKey);}
  const graph=read('operator-package-graph-v1'),request=read('operator-package-request-v1');
  assert.throws(()=>reference.render(graph,request),/unknown|missing/i);
  const cold=extended.render(graph,request),warm=extended.render(graph,request),source=reference.render(read('cpu-graph-v1'),read('cpu-request-v1'));
  assert.equal(cold.statistics.evaluated,7);assert.equal(warm.statistics.evaluated,0);assert.equal(warm.statistics.reused,7);assert.deepEqual(cold.root,warm.root);
  const a=new DataView(source.root.buffer,source.root.byteOffset,source.root.byteLength),b=new DataView(cold.root.buffer,cold.root.byteOffset,cold.root.byteLength);
  let maxError=0;for(let i=0;i<source.root.length;i+=16){const alpha=a.getFloat32(i+12,true);assert.equal(b.getFloat32(i+12,true),alpha);for(let c=0;c<3;c++){const e=Math.abs(b.getFloat32(i+c*4,true)-Math.fround(alpha-a.getFloat32(i+c*4,true)));maxError=Math.max(maxError,e);assert.equal(e,0);}}
  return {build:'B031',status:'pass',scope:'typescript-static-cpu-library',referencePackages:reference.library.packages,extendedPackages:extended.library.packages,baseline:'B030',matrixMatches:matrix.length,frameMatches:frames.frames.length,cacheKeyMatches:frames.frames.length,extension:{operator:'color.invert@1',region:cold.region,pixels:cold.region.width*cold.region.height,coldTasks:cold.statistics.evaluated,warmReused:warm.statistics.reused,maxChannelError:maxError,sha256:hash(cold.root)},gpuValidated:false,nativeValidated:false,uiValidated:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(await runDemo(),null,2));
