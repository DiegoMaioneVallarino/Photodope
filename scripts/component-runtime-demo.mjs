import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {ComponentRenderSession,CpuReferenceSession,materializeComponentText,sampleParameters} from '@graphics/headless';
const read=n=>readFileSync(new URL(`../fixtures/${n}.json`,import.meta.url),'utf8');
const hash=b=>createHash('sha256').update(b).digest('hex');
export function runDemo(){
  const d=read('component-runtime-definition-v1'),q=read('component-runtime-request-v1'),session=new ComponentRenderSession();
  const variants=[['violet',[.68,.16,.8,.78],6],['amber',[.95,.42,.04,.78],6],['soft',[.95,.42,.04,.78],14]];
  const results=[];
  for(const [name,accent,radius] of variants){
    const i=read(`component-runtime-${name}-v1`),r=session.render(d,i,q),g=JSON.parse(d).graph;
    // Independent manual specialization, not the component materializer.
    for(const p of g.parameters){if(p.id==='a')p.source={kind:'constant',value:accent};if(p.id==='size')p.source={kind:'constant',value:24};if(p.id==='radius')p.source={kind:'constant',value:radius};}
    const expected=new CpuReferenceSession().render(JSON.stringify(g),q);assert.deepEqual(r.root,expected.root);
    const warm=session.render(d,i,q);assert.deepEqual(r.root,warm.root);assert.equal(warm.statistics.evaluated,0);assert.equal(warm.statistics.reused,6);
    results.push({instance:name,pixels:r.region.width*r.region.height,evaluated:r.statistics.evaluated,reused:r.statistics.reused,warmReused:warm.statistics.reused,sha256:hash(r.root),manualByteEqual:true});
  }
  assert.equal(new Set(results.map(r=>r.sha256)).size,3);
  const media=materializeComponentText(read('headless-component'),read('headless-instance'));
  assert.equal(media.requiresExternalInputs,true);assert.equal(media.mediaBindings.length,2);assert.equal(media.textBindings.length,1);
  const sampled=sampleParameters(JSON.stringify(media.graph),{numerator:'1',denominator:'1'},'effectiveSize',{'pen.pressure':.75});assert.equal(sampled.values.effectiveSize,33.75);
  return {build:'B032',status:'pass',scope:'isolated-component-cpu-reference',variants:results,media:{bindings:media.mediaBindings.length,textBindings:media.textBindings.length,textPortValidation:media.textBindings[0].portValidation,requiresExternalInputs:media.requiresExternalInputs,dependentParameter:sampled.values.effectiveSize},nativeValidated:false,gpuValidated:false,uiValidated:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(runDemo(),null,2));
