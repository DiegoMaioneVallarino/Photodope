import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {deflateSync} from 'node:zlib';
import {PaintHost} from '@photodope/desktop/paint-host';
import {OperatorPackageSession,REFERENCE_PACKAGES} from '@graphics/headless';
import {STROKES} from '@graphics/strokes';
const hash=b=>createHash('sha256').update(b).digest('hex');
const h=new PaintHost(),blank=h.render(),steps=[];
const strokes=[{brush:{size:22,color:[.46,.32,.86,1]},points:[[20,115,.35],[45,65,.6],[78,38,.9],[112,50,1],[145,90,.8],[178,120,.65],[214,110,.5],[248,65,.3],[290,45,.2]]},{brush:{size:14,color:[.19,.69,.74,1]},points:[[24,145,.2],[65,130,.6],[104,95,1],[145,70,.8],[190,78,.8],[232,116,.5],[276,135,.2]]},{brush:{size:8,color:[.85,.46,.15,1]},points:[[35,165,.3],[80,156,.7],[135,148,1],[190,152,.6],[265,167,.2]]}];
let frame=blank;
for(const s of strokes){const points=s.points.map(([x,y,pressure])=>({x,y,pressure}));h.begin(points[0],s.brush);for(const p of points.slice(1))h.append(p);frame=h.commit();steps.push({segments:h.segments,evaluated:frame.statistics.evaluated,reused:frame.statistics.reused,sha256:hash(frame.root)});}
const original=frame,undo=h.undo(),redo=h.redo();assert.notEqual(hash(undo.root),hash(original.root));assert.deepEqual(redo.root,original.root);const cold=new OperatorPackageSession([...REFERENCE_PACKAGES,STROKES]).render(original.graph,original.request);assert.deepEqual(cold.root,original.root);assert.equal(h.render().statistics.evaluated,0);
const report={build:'B034',status:'pass',scope:'cpu-paint-host',region:frame.region,strokes:h.document.strokes.length,segments:h.segments,steps,undoRedoByteEqual:true,coldReplayByteEqual:true,sha256:hash(frame.root),nativeValidated:false,gpuValidated:false};
function png(width,height,rgba){const chunk=(name,data)=>{const body=Buffer.concat([Buffer.from(name),data]),out=Buffer.alloc(body.length+8);out.writeUInt32BE(data.length);body.copy(out,4);let crc=0xffffffff;for(const b of body){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}out.writeUInt32BE((crc^0xffffffff)>>>0,out.length-4);return out;};const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;const rows=Buffer.alloc((width*4+1)*height);for(let y=0;y<height;y++)rows.set(rgba.subarray(y*width*4,(y+1)*width*4),y*(width*4+1)+1);return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('sRGB',Buffer.from([0])),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);}
if(process.argv[2])writeFileSync(process.argv[2],png(frame.region.width,frame.region.height,frame.rgba),{flag:'wx'});
console.log(JSON.stringify(report,null,2));
