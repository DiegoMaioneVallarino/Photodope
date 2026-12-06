/** Deterministic machine-readable CPU reference gate report; no native/GPU claim. */
import {cases,checkCase,knownAnswer,checkTemporal,checkFailure,spec} from '../tests/support/graph-conformance.mjs';
try{
  const results=cases().map(checkCase),known=knownAnswer(),temporal=checkTemporal(),failure=checkFailure();
  console.log(JSON.stringify({gate:'B024',status:'pass',scope:'typescript-cpu-reference',seed:spec.seed,cases:results.length,absoluteChannelTolerance:spec.absoluteChannelTolerance,maxAbsoluteChannelError:Math.max(...results.map(r=>r.maxAbsoluteError)),fullPixels:results.reduce((a,r)=>a+r.pixels,0),roiPixels:results.reduce((a,r)=>a+r.roiPixels,0),tiles:results.reduce((a,r)=>a+r.tiles,0),scheduledByteEqual:results.every(r=>r.scheduledByteEqual),incrementalByteEqual:results.every(r=>r.incrementalByteEqual),knownAnswer:known,temporal,failure,nativeValidated:false,gpuValidated:false,uiValidated:false,results},null,2));
}catch(error){console.error(JSON.stringify({gate:'B024',status:'fail',message:String(error?.message??error)}));process.exitCode=1;}
