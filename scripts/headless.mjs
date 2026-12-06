/** Node CLI composition root. Explicit CPU rendering and file output only on request. */
import { open, stat as statPath, writeFile, mkdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { capabilities, inspectGraph, inspectGraphIR, inspectGraphPorts, inspectCompatibleGraphIR, inspectOperatorPlan, inspectDependencyPlan, inspectTilePlan, inspectFramePlan, sampleParameters, resolveComponent, materializeComponentText, ComponentRenderSession, ComponentLibrary, renderComponentScene, recoverJournal, verifyGraphResource, CpuReferenceSession, CpuSpatialSession, CpuScheduledSession, CpuFrameSession, toSrgb8, CPU_OPERATORS, OperatorPackageSession, operatorPackageProfile, SharedRenderSession } from '@graphics/headless';
import { LIMITS } from '@graphics/graph-document';
import { JOURNAL_LIMITS, RESOURCE_LIMITS } from '@graphics/recovery';
import { Rational } from '@graphics/temporal';
import { previewJournalAdapter } from '../products/photodope/desktop/src/core/recovery.ts';

import { DiskFrameCache } from './disk-frame-cache.mjs';

const usage = `Graphics Platform headless (B036)
  render-cpu-cached-sequence <graph.json> <sequence.json> <cache-directory> <1|2|4> <new-output-directory> [data.json]
  capabilities
  render-exchange <exchange.json> <new-output.png>
  list-operators <reference|extended|studio>
  render-cpu-packages <reference|extended|studio> <graph.json> <request.json> <new-output.png> [data.json]
  render-cpu-sequence <graph.json> <sequence.json> <new-output-directory> [data.json]
  render-cpu-tiles <graph.json> <request.json> <tile-size> <output.png> [data.json]
  render-cpu-scheduled <graph.json> <request.json> <new-output.png> [data.json]
  render-cpu <graph.json> <request.json> <new-output.png> [data.json]
  validate <graph.json>
  compile-ir <graph.json> <signatures.json>
  check-ports <graph.json> <signatures.json>
  compile-compatible <graph.json> <signatures.json>
  plan-operator <graph.json> <signatures.json> <contracts.json> <request.json> [data.json]
  plan-dependencies <graph.json> <signatures.json> <contracts.json> <request.json> [data.json]
  plan-tiles <graph.json> <signatures.json> <contracts.json> <request.json> <tile-size> [data.json]
  plan-frames <graph.json> <signatures.json> <contracts.json> <sequence.json> [data.json]
  sample <graph.json> <seconds or n/d> <parameter or *> [data.json]
  resolve <component.json> <instance.json>
  materialize-component <component.json> <instance.json> [signatures.json]
  render-component-scene <reference|extended|studio> <definitions.json> <scene.json> <new-output.png>
  render-component <reference|extended|studio> <component.json> <instance.json> <request.json> <new-output.png> [data.json]
  recover-preview <journal.jsonl>
  verify-resource <graph.json> <sha256:hash> <blob>
Exit 0: success; 1: invalid input/error; 2: partial recovery, resource mismatch or incompatible ports.
Only render commands write files; existing output files are never overwritten. CPU reference subset only.`;

// Bound reads even if a regular file grows between stat and read.
async function readBounded(path, max) {
  const before = await statPath(path);
  if (!before.isFile() || before.size > max) throw new Error('not a regular file or file size limit exceeded');
  const file = await open(path, constants.O_RDONLY | (process.platform === 'win32' ? 0 : constants.O_NONBLOCK));
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > max) throw new Error('not a regular file or file size limit exceeded');
    const parts = []; let total = 0;
    while (true) {
      const buffer = Buffer.alloc(Math.min(65536, max + 1 - total));
      const {bytesRead} = await file.read(buffer, 0, buffer.length, null);
      if (!bytesRead) break;
      total += bytesRead;
      if (total > max) throw new Error('file size limit exceeded');
      parts.push(buffer.subarray(0, bytesRead));
    }
    return Buffer.concat(parts, total);
  } finally { await file.close(); }
}
const readText = async path => new TextDecoder('utf-8', {fatal: true}).decode(await readBounded(path, LIMITS.bytes));
function timeWire(value) {
  const match = /^(0|-?[1-9][0-9]{0,18})(?:\/([1-9][0-9]{0,18}))?(?![\s\S])/.exec(value);
  if (!match) throw new Error('time must be integer seconds or a rational n/d');
  return Rational.of(BigInt(match[1]), BigInt(match[2] ?? '1')).toWire();
}
function arity(args, min, max = min) { if (args.length < min || args.length > max) throw new Error('incorrect command arguments; use --help'); }
// Minimal PNG RGBA8 encoder: filter 0, zlib, sRGB chunk, CRC32 per chunk.
function png(width,height,rgba){
  const chunk=(name,data)=>{const type=Buffer.from(name),body=Buffer.concat([type,data]),out=Buffer.alloc(body.length+8);out.writeUInt32BE(data.length);body.copy(out,4);let crc=0xffffffff;for(const b of body){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}out.writeUInt32BE((crc^0xffffffff)>>>0,out.length-4);return out;};
  const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
  const rows=Buffer.alloc((width*4+1)*height);for(let y=0;y<height;y++)rows.set(rgba.subarray(y*width*4,(y+1)*width*4),y*(width*4+1)+1);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('sRGB',Buffer.from([0])),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
}
async function run([command, ...args]) {
  switch (command) {
    case 'render-exchange': {
      arity(args,2);const r=new SharedRenderSession().exchange(await readText(args[0]));
      const image=png(r.response.region.width,r.response.region.height,r.rgba);await writeFile(args[1],image,{flag:'wx'});
      return {...r.response,output:args[1],pngBytes:image.length};
    }
    case 'render-cpu-cached-sequence': {
      arity(args,5,6);if(!['1','2','4'].includes(args[3]))throw new Error('proxy factor must be 1, 2 or 4');
      const graph=await readText(args[0]),sequence=await readText(args[1]),data=args[5]?JSON.parse(await readText(args[5])):{};
      // Reserve output before modifying the disposable cache. No overwrite.
      await mkdir(args[4]);
      const cache=new DiskFrameCache(args[2]);
      try{
        const r=await new CpuFrameSession().renderCached(graph,sequence,cache,Number(args[3]),{},data),frames=[];
        for(const [i,f] of r.frames.entries()){
          const file=`frame-${String(i).padStart(4,'0')}.png`,image=png(r.region.width,r.region.height,toSrgb8(f.root,r.region));
          await writeFile(join(args[4],file),image,{flag:'wx'});
          frames.push({index:f.index,seconds:f.seconds,file,pngBytes:image.length,key:f.key,sourceKey:f.sourceKey,cacheStatus:f.cacheStatus});
        }
        const manifest={version:1,document:r.document,mode:r.mode,region:r.region,sourceRegion:r.sourceRegion,proxyFactor:r.proxyFactor,previewOnly:r.previewOnly,pixelFormat:r.pixelFormat,exportFormat:'png-rgba8-srgb',temporal:r.temporal,frames,statistics:r.statistics,disk:cache.statistics};
        await writeFile(join(args[4],'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
        return {rendering:true,backend:'cpu-reference-cached-sequence',output:args[4],...manifest};
      }finally{cache.close();}
    }
    case 'render-cpu-sequence': {
      arity(args,3,4);
      const r=new CpuFrameSession().render(await readText(args[0]),await readText(args[1]),{},args[3]?JSON.parse(await readText(args[3])):{});
      // Exclusive new directory. If I/O fails, partial files remain without a
      // completed manifest; no existing directory or file is overwritten.
      await mkdir(args[2]);
      const frames=[];
      for(const [i,f] of r.frames.entries()){
        const file=`frame-${String(i).padStart(4,'0')}.png`,image=png(r.region.width,r.region.height,toSrgb8(f.root,r.region));
        await writeFile(join(args[2],file),image,{flag:'wx'});
        frames.push({index:f.index,seconds:f.seconds,file,pngBytes:image.length,statistics:f.statistics});
      }
      const manifest={version:1,document:r.document,mode:r.mode,region:r.region,pixelFormat:r.pixelFormat,exportFormat:'png-rgba8-srgb',temporal:r.temporal,frames,statistics:r.statistics};
      await writeFile(join(args[2],'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
      return {rendering:true,backend:'cpu-reference-sequence',output:args[2],...manifest};
    }
    case 'render-cpu-tiles': {
      arity(args,4,5);if(!/^[1-9][0-9]{0,3}$/.test(args[2])||!/\.png$/i.test(args[3]))throw new Error('integer tile size and .png output required');
      const r=new CpuSpatialSession().render(await readText(args[0]),await readText(args[1]),Number(args[2]),args[4]?JSON.parse(await readText(args[4])):{});
      const image=png(r.region.width,r.region.height,toSrgb8(r.root,r.region));await writeFile(args[3],image,{flag:'wx'});
      return {rendering:true,backend:'cpu-reference-tiled',pixelFormat:r.pixelFormat,region:r.region,output:args[3],pngBytes:image.length,statistics:r.statistics,tiles:r.tiles};
    }
    case 'render-cpu-scheduled': {
      arity(args,3,4);if(!/\.png$/i.test(args[2]))throw new Error('output must be a .png file');
      const r=new CpuScheduledSession().render(await readText(args[0]),await readText(args[1]),{},args[3]?JSON.parse(await readText(args[3])):{});
      const image=png(r.region.width,r.region.height,toSrgb8(r.root,r.region));await writeFile(args[2],image,{flag:'wx'});
      return {rendering:true,backend:'cpu-reference-scheduled',pixelFormat:r.pixelFormat,region:r.region,output:args[2],pngBytes:image.length,schedule:r.schedule,statistics:r.statistics,trace:r.trace};
    }
    case 'render-cpu': {
      arity(args,3,4); if(!/\.png$/i.test(args[2]))throw new Error('output must be a .png file');
      const r=new CpuReferenceSession().render(await readText(args[0]),await readText(args[1]),args[3]?JSON.parse(await readText(args[3])):{});
      const image=png(r.region.width,r.region.height,toSrgb8(r.root,r.region));await writeFile(args[2],image,{flag:'wx'});
      return {rendering:true,backend:'cpu-reference',operators:CPU_OPERATORS,pixelFormat:r.pixelFormat,region:r.region,output:args[2],pngBytes:image.length,statistics:r.statistics,trace:r.trace};
    }
    case 'list-operators': {
      arity(args,1);const l=new OperatorPackageSession(operatorPackageProfile(args[0])).library;
      return {profile:args[0],packages:l.packages,operators:l.operators,signatures:JSON.parse(l.signaturesJson),contracts:JSON.parse(l.contractsJson),gpuRendering:false};
    }
    case 'render-cpu-packages': {
      arity(args,4,5);if(!/\.png$/i.test(args[3]))throw new Error('output must be a .png file');
      const s=new OperatorPackageSession(operatorPackageProfile(args[0])),r=s.render(await readText(args[1]),await readText(args[2]),args[4]?JSON.parse(await readText(args[4])):{});
      const image=png(r.region.width,r.region.height,toSrgb8(r.root,r.region));await writeFile(args[3],image,{flag:'wx'});
      return {rendering:true,backend:'cpu-package-library',profile:args[0],packages:s.library.packages,pixelFormat:r.pixelFormat,region:r.region,output:args[3],pngBytes:image.length,statistics:r.statistics,trace:r.trace};
    }
    case 'capabilities': arity(args,0); return capabilities;
    case 'compile-ir': arity(args,2); return inspectGraphIR(await readText(args[0]), new TextDecoder('utf-8', {fatal:true}).decode(await readBounded(args[1], 2*1024*1024)));
    case 'check-ports': {
      arity(args,2); const report=inspectGraphPorts(await readText(args[0]),new TextDecoder('utf-8',{fatal:true}).decode(await readBounded(args[1],2*1024*1024)));
      if(!report.compatible)process.exitCode=2;
      return report;
    }
    case 'compile-compatible': arity(args,2); return inspectCompatibleGraphIR(await readText(args[0]),new TextDecoder('utf-8',{fatal:true}).decode(await readBounded(args[1],2*1024*1024)));
    case 'plan-dependencies': arity(args,4,5); return inspectDependencyPlan(await readText(args[0]),await readText(args[1]),await readText(args[2]),await readText(args[3]),args[4]?JSON.parse(await readText(args[4])):{});
    case 'plan-tiles': arity(args,5,6); if(!/^[1-9][0-9]{0,3}$/.test(args[4]))throw new Error('tile size must be an integer'); return inspectTilePlan(await readText(args[0]),await readText(args[1]),await readText(args[2]),await readText(args[3]),Number(args[4]),args[5]?JSON.parse(await readText(args[5])):{});
    case 'plan-frames': arity(args,4,5); return inspectFramePlan(await readText(args[0]),await readText(args[1]),await readText(args[2]),await readText(args[3]),args[4]?JSON.parse(await readText(args[4])):{});
    case 'plan-operator': arity(args,4,5); return inspectOperatorPlan(await readText(args[0]),await readText(args[1]),await readText(args[2]),await readText(args[3]),args[4]?JSON.parse(await readText(args[4])):{});
    case 'validate': arity(args,1); return inspectGraph(await readText(args[0]));
    case 'sample': arity(args,3,4); return sampleParameters(await readText(args[0]), timeWire(args[1]), args[2], args[3] ? JSON.parse(await readText(args[3])) : {});
    case 'materialize-component': arity(args,2,3); return materializeComponentText(await readText(args[0]),await readText(args[1]),args[2]?await readText(args[2]):undefined);
    case 'render-component-scene': {
      arity(args,4);if(!/\.png$/i.test(args[3]))throw new Error('output must be a .png file');
      const r=renderComponentScene(new ComponentLibrary(JSON.parse(await readText(args[1]))),JSON.parse(await readText(args[2])),operatorPackageProfile(args[0]));
      const image=png(r.region.width,r.region.height,toSrgb8(r.root,r.region));await writeFile(args[3],image,{flag:'wx'});
      return {rendering:true,backend:'cpu-component-scene',region:r.region,output:args[3],pngBytes:image.length,instances:r.instances,statistics:r.statistics};
    }
    case 'render-component': {
      arity(args,5,6);if(!/\.png$/i.test(args[4]))throw new Error('output must be a .png file');
      const r=new ComponentRenderSession(operatorPackageProfile(args[0])).render(await readText(args[1]),await readText(args[2]),await readText(args[3]),args[5]?JSON.parse(await readText(args[5])):{});
      const image=png(r.region.width,r.region.height,toSrgb8(r.root,r.region));await writeFile(args[4],image,{flag:'wx'});
      return {rendering:true,backend:'cpu-component',component:r.component,revision:r.revision,instance:r.instance,region:r.region,output:args[4],pngBytes:image.length,statistics:r.statistics};
    }
    case 'resolve': arity(args,2); return resolveComponent(await readText(args[0]), await readText(args[1]));
    case 'recover-preview': {
      arity(args,1); const result = await recoverJournal(previewJournalAdapter, await readBounded(args[0], JOURNAL_LIMITS.totalBytes));
      if (result.status !== 'complete') process.exitCode = result.state === null ? 1 : 2;
      return result;
    }
    case 'verify-resource': {
      arity(args,3); const result = await verifyGraphResource(await readText(args[0]), args[1], await readBounded(args[2], RESOURCE_LIMITS.blobBytes));
      if (!result.verified) process.exitCode = 2;
      return result;
    }
    default: throw new Error('unknown command; use --help');
  }
}
try {
  const args = process.argv.slice(2);
  if (args.length === 1 && ['--help','help'].includes(args[0])) console.log(usage);
  else console.log(JSON.stringify({ok: true, result: await run(args)}, null, 2));
} catch (error) {
  process.exitCode = 1;
  console.error(JSON.stringify({ok: false, error: {code: typeof error?.code === 'string' ? error.code : 'HEADLESS_ERROR', message: error instanceof Error ? error.message : String(error), ...(error?.code==='PORT_COMPATIBILITY' ? {report:error.report} : {})}}));
}
