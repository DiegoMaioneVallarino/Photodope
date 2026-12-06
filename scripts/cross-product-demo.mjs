import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {inflateSync} from 'node:zlib';
import {PaintHost} from '@photodope/desktop/paint-host';
import {MotionHost} from '@graphics/motion-host/core';
import {SharedRenderSession} from '@graphics/headless';
const hash=b=>createHash('sha256').update(b).digest('hex');
export const exchange=(id,r)=>JSON.stringify({version:1,id,method:'render',params:{graph:JSON.parse(r.graph),request:JSON.parse(r.request)}});
export function paintSample(){const p=new PaintHost();p.begin({x:30,y:40,pressure:.4},{size:22,color:[.2,.5,.9,.85]});p.append({x:110,y:95,pressure:1});p.append({x:250,y:145,pressure:.3});return {p,frame:p.commit()};}
export function pngPixels(b){assert.equal(b.subarray(1,4).toString(),'PNG');const w=b.readUInt32BE(16),h=b.readUInt32BE(20),parts=[];for(let i=8;i<b.length;){const n=b.readUInt32BE(i),name=b.toString('ascii',i+4,i+8);if(name==='IDAT')parts.push(b.subarray(i+8,i+8+n));i+=n+12;}const rows=inflateSync(Buffer.concat(parts)),out=Buffer.alloc(w*h*4);assert.equal(rows.length,h*(w*4+1));for(let y=0;y<h;y++){assert.equal(rows[y*(w*4+1)],0);rows.copy(out,y*w*4,y*(w*4+1)+1,(y+1)*(w*4+1));}return out;}
export function runDemo(){const {p,frame}=paintSample(),m=new MotionHost(),api=new SharedRenderSession(),records=[];const samples=[['paint',frame],...Array.from({length:48},(_,i)=>[`motion-${i}`,m.seek(i)])];const paintState=p.document,motionState=m.document,motionFrame=m.frame;
  const dir=mkdtempSync(join(tmpdir(),'pd36-'));let cliMatches=0;
  try{for(const [id,r] of samples){const text=exchange(id,r),a=p.renderShared(text),b=m.renderShared(text),c=api.exchange(text);for(const x of [a,b,c]){assert.deepEqual(x.pixels,r.root);assert.deepEqual(x.rgba,r.rgba);assert.equal(x.response.id,id);assert.equal(x.response.byteLength,r.root.byteLength);}
    if(['paint','motion-0','motion-24','motion-47'].includes(id)){const input=join(dir,id+'.json'),out=join(dir,id+'.png');writeFileSync(input,text);const cli=spawnSync(process.execPath,['--disable-warning=ExperimentalWarning','--experimental-strip-types','scripts/headless.mjs','render-exchange',input,out],{encoding:'utf8'});assert.equal(cli.status,0,cli.stderr);assert.equal(JSON.parse(cli.stdout).result.id,id);assert.deepEqual(pngPixels(readFileSync(out)),Buffer.from(r.rgba));cliMatches++;}
    records.push({id,region:r.region,sha256:hash(r.root),rgbaSha256:hash(r.rgba),byteLength:r.root.byteLength});}
    assert.equal(p.document,paintState);assert.equal(m.document,motionState);assert.equal(m.frame,motionFrame);assert.deepEqual(p.render().root,frame.root);assert.deepEqual(m.render().root,samples.at(-1)[1].root);
    const previous=JSON.parse(readFileSync('docs/validation/B035-motion-host-report.json','utf8'));assert.deepEqual(records.slice(1).map(x=>x.sha256),previous.frameRecords.map(x=>x.sha256));
    return {build:'B036',status:'pass',scope:'CPU local cross-product exchange',samples:records.length,threeHostByteEqual:records.length,cliPngPixelEqual:cliMatches,previousMotionFrameMatches:48,pixelsPerHost:records.reduce((n,x)=>n+x.region.width*x.region.height,0),productStatePreserved:true,records,nativeValidated:false,gpuValidated:false};
  }finally{rmSync(dir,{recursive:true,force:true});}}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(runDemo(),null,2));
