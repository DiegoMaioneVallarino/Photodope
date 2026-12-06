import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
import {MotionHost,MOTION_LIMITS} from '@graphics/motion-host/core';
import {OperatorPackageSession,REFERENCE_PACKAGES} from '@graphics/headless';
import {STROKES} from '@graphics/strokes';
const hash=b=>createHash('sha256').update(b).digest('hex');
function png(width,height,rgba){const chunk=(name,data)=>{const body=Buffer.concat([Buffer.from(name),data]),out=Buffer.alloc(body.length+8);out.writeUInt32BE(data.length);body.copy(out,4);let crc=0xffffffff;for(const b of body){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}out.writeUInt32BE((crc^0xffffffff)>>>0,out.length-4);return out;};const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;const rows=Buffer.alloc((width*4+1)*height);for(let y=0;y<height;y++)rows.set(rgba.subarray(y*width*4,(y+1)*width*4),y*(width*4+1)+1);return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('sRGB',Buffer.from([0])),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);}
const host=new MotionHost(),cold=new OperatorPackageSession([...REFERENCE_PACKAGES,STROKES]),frames=[];
const dir=process.argv[2];if(dir)mkdirSync(dir,{recursive:false});
for(let i=0;i<MOTION_LIMITS.frames;i++){
  const r=host.seek(i),reference=cold.render(r.graph,r.request);assert.deepEqual(r.root,reference.root);
  const repeat=host.render();assert.equal(repeat.statistics.evaluated,0);assert.equal(repeat.statistics.reused,3);assert.deepEqual(repeat.root,r.root);
  frames.push({frame:i,time:r.time,sha256:hash(r.root),evaluated:r.statistics.evaluated,reused:r.statistics.reused,repeatReused:repeat.statistics.reused});
  if(dir)writeFileSync(join(dir,`frame-${String(i).padStart(4,'0')}.png`),png(r.region.width,r.region.height,r.rgba),{flag:'wx'});
}
const a=host.seek(6),b=host.setPosition(80,30);assert.equal(b.statistics.evaluated,1);assert.equal(b.statistics.reused,2);assert.notDeepEqual(a.root,b.root);assert.deepEqual(host.undo().root,a.root);assert.deepEqual(host.redo().root,b.root);
const report={build:'B035',status:'pass',scope:'CPU motion host',width:MOTION_LIMITS.width,height:MOTION_LIMITS.height,fps:MOTION_LIMITS.fps,frames:frames.length,uniqueFrames:new Set(frames.map(f=>f.sha256)).size,pixelsCompared:frames.length*MOTION_LIMITS.width*MOTION_LIMITS.height,headlessByteEqual:frames.length,repeatTasksReused:frames.reduce((n,f)=>n+f.repeatReused,0),edit:{evaluated:b.statistics.evaluated,reused:b.statistics.reused,undoRedoByteEqual:true},frameRecords:frames,nativeValidated:false,gpuValidated:false};
console.log(JSON.stringify(report,null,2));
