/** B012: product-neutral reference host. No filesystem, UI or renderer dependencies. */
import { compileGraphText, decodeCatalog, inspectPortCompatibility, compileCompatibleGraphText, planGraphOperator, planGraphDependencies, planGraphTiles, planGraphFrames, planGraphTileEvaluations, planGraphFrameEvaluations } from '@graphics/graph-compiler';
import { decodeDocument, encodeDocument, snapshotJson, LIMITS } from '@graphics/graph-document';
import { ParameterGraph } from '@graphics/parameters';
import { Rational, TimePoint, TimeRange } from '@graphics/temporal';
import { decodeComponent, decodeInstance, resolveSlots } from '@graphics/component-contracts';
import {materializeComponent} from '@graphics/component-runtime';
import { Journal, verifyResource } from '@graphics/recovery';
import type { JournalAdapter } from '@graphics/recovery';

export const capabilities = Object.freeze({
  protocol: 1, runtime: 'typescript-reference',
  graphValidation: 'structural', graphIR: 'resolved-structure', portCompatibility: true, compatibleIR: true, parameterEvaluation: true, slotResolution: true, componentMaterialization: 'isolated-graph-specialization', componentRendering: 'numeric-color-cpu-subset', componentScenes: 'flat-cpu-placement',
  journalRecovery: true, resourceVerification: true,
  operatorPlanning: 'one-hop', dependencyPlanning: 'transitive-request-dag', incrementalEvaluation: 'trusted-reference-artifacts', spatialPlanning: 'canonical-tile-request-dag', temporalPlanning: 'rational-frame-request-dag', rendering: true, cpuRendering: 'single-region-reference-subset', spatialCache: 'bounded-exact-request-retention', tiledCpuRendering: true, temporalCache: 'exact-sample-retention', temporalInvalidation: 'half-open-range-and-optional-region', scheduler: 'sequential-backend-routing', fullFrameCpuRendering: true, sequenceCpuRendering: 'bounded-sequential', frameCache: 'trusted-adapter-content-addressed', proxyFactors: Object.freeze([1,2,4]), operatorPackages: 'trusted-static-cpu-library', sharedRenderExchange: 1, sharedRenderProfile: 'studio', gpuRendering: false, nativeTransport: false, server: false,
} as const);

export function inspectGraph(text: string) {
  const doc = decodeDocument(text);
  return Object.freeze({id: doc.id, format: doc.format, version: doc.version,
    spatial: doc.spatial, temporal: doc.temporal,
    nodes: doc.nodes.length, edges: doc.edges.length, parameters: doc.parameters.length,
    resources: doc.resources.length, outputs: doc.outputs,
    operators: Object.freeze(doc.nodes.map(n => Object.freeze({node: n.id, id: n.operator, version: n.version}))),
    validation: 'structural-only', rendering: false});
}

/** Evaluate within the document's half-open time interval, never infer a clock conversion. */
export function sampleParameters(text: string, time: unknown, parameter: string, data: unknown = {}) {
  const doc = decodeDocument(text), seconds = Rational.fromWire(snapshotJson(time));
  const point = new TimePoint(doc.temporal.clock, seconds);
  const range = new TimeRange(new TimePoint(doc.temporal.clock, Rational.fromWire(doc.temporal.start)),
    new TimePoint(doc.temporal.clock, Rational.fromWire(doc.temporal.end)));
  if (!range.contains(point)) throw new RangeError('sample outside document time range [start,end)');
  const input = snapshotJson(data);
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('data must be a JSON object');
  const graph = new ParameterGraph(doc.temporal.clock, doc.parameters);
  const values = parameter === '*' ? graph.evaluateAll(point, input as Readonly<Record<string,unknown>>) :
    Object.freeze({[parameter]: graph.evaluate(parameter, point, input as Readonly<Record<string,unknown>>)});
  return Object.freeze({document: doc.id, time: seconds.toWire(), values});
}

export function resolveComponent(definitionText: string, instanceText: string) {
  const definition = decodeComponent(definitionText), instance = decodeInstance(instanceText, definition);
  return Object.freeze({component: definition.id, revision: definition.revision, instance: instance.id,
    policy: instance.component.policy, slots: resolveSlots(instance, definition), materialized: false});
}

/** Caller supplies a trusted adapter; journal data never selects executable code. */
export async function recoverJournal<S>(adapter: JournalAdapter<S>, bytes: Uint8Array) {
  const result = await Journal.recoverBytes(adapter, bytes);
  return Object.freeze({status: result.status, validRecords: result.validRecords, validBytes: result.validBytes,
    reason: result.reason ?? null, tail: result.journal?.tail ?? null,
    state: result.journal ? snapshotJson(result.journal.state) : null});
}

export async function verifyGraphResource(text: string, hash: string, bytes: Uint8Array) {
  const doc = decodeDocument(text), resource = doc.resources.find(r => r.hash === hash);
  if (!resource) throw new Error('resource not declared in document');
  return Object.freeze({hash: resource.hash, expectedBytes: resource.bytes, actualBytes: bytes.byteLength,
    verified: await verifyResource(resource, bytes)});
}

/** Lower a document with an explicitly supplied signature catalog. No execution. */
export function inspectGraphIR(text:string, catalogText:string) {
  return compileGraphText(text, decodeCatalog(catalogText)).ir;
}

export function inspectGraphPorts(text:string,catalogText:string) {
  return inspectPortCompatibility(text,decodeCatalog(catalogText));
}
export function inspectCompatibleGraphIR(text:string,catalogText:string) {
  return compileCompatibleGraphText(text,decodeCatalog(catalogText)).ir;
}

export const inspectOperatorPlan = planGraphOperator;

export const inspectDependencyPlan = planGraphDependencies;

export {IncrementalEngine} from "@graphics/incremental-engine";
export type {DirtyRegion,DirtyTimeRange,DirtyReport} from "@graphics/incremental-engine";

export const inspectTilePlan = planGraphTiles;

export const inspectFramePlan = planGraphFrames;

import {IncrementalEngine} from '@graphics/incremental-engine';
import {CPU_SIGNATURES_JSON,CPU_CONTRACTS_JSON,CPU_OPERATORS,CPU_LIMITS,PIXEL_FORMAT,evaluateCpu,toSrgb8,REFERENCE_PACKAGES,EXTENDED_PACKAGES} from '@graphics/cpu-reference';
export {CPU_OPERATORS,PIXEL_FORMAT,toSrgb8};
/** Reference host: explicit fixed catalog; no executable code from documents. */
export class CpuReferenceSession {
  readonly #engine=new IncrementalEngine(evaluateCpu);
  render(text:string,requestText:string,data:unknown={}) {
    const plan=planGraphDependencies(text,CPU_SIGNATURES_JSON,CPU_CONTRACTS_JSON,requestText,data);
    const result=this.#engine.run(plan);
    return Object.freeze({...result,pixelFormat:PIXEL_FORMAT,region:result.produced.region});
  }
  reset(){this.#engine.reset();}
}

import type {DirtyRegion,DirtyTimeRange} from '@graphics/incremental-engine';
/** B021: fixed CPU catalog, persistent in-memory exact request cache and sequential
 * canonical tile assembly. Each tile commits independently; not a batch transaction. */
export class CpuSpatialSession {
  readonly #engine:IncrementalEngine;
  constructor(cacheBytes?:number){this.#engine=new IncrementalEngine(evaluateCpu,{retention:'spatial',cacheBytes});}
  get cache(){return this.#engine.cache;}
  reset(){this.#engine.reset();}
  invalidateRegion(change:DirtyRegion){return this.#engine.invalidateRegion(change);}
  invalidateTimeRange(change:DirtyTimeRange){return this.#engine.invalidateTimeRange(change);}
  render(text:string,requestText:string,tileSize=256,data:unknown={}) {
    const {coverage,plans}=planGraphTileEvaluations(text,CPU_SIGNATURES_JSON,CPU_CONTRACTS_JSON,requestText,tileSize,data);
    const region=coverage.roi,pixels=region.width*region.height;
    if(!Number.isSafeInteger(pixels)||pixels>CPU_LIMITS.pixels)throw new RangeError('assembled pixel budget exceeded');
    const root=new Uint8Array(pixels*16),tiles=[];
    let evaluated=0,reused=0,evicted=0;
    for(const [i,tile] of coverage.tiles.entries()){
      const result=this.#engine.run(plans[i]),p=result.produced.region,c=tile.coverage;
      // Copy the requested intersection, not the whole tile or promoted frame.
      for(let y=c.y;y<c.y+c.height;y++){
        const from=((y-p.y)*p.width+c.x-p.x)*16,to=((y-region.y)*region.width+c.x-region.x)*16;
        root.set(result.root.subarray(from,from+c.width*16),to);
      }
      evaluated+=result.statistics.evaluated;reused+=result.statistics.reused;evicted+=result.statistics.evicted??0;
      tiles.push(Object.freeze({column:tile.column,row:tile.row,region:tile.region,crop:c,trace:result.trace,statistics:result.statistics}));
    }
    return Object.freeze({root,region,pixelFormat:PIXEL_FORMAT,tiles:Object.freeze(tiles),coverage,statistics:Object.freeze({evaluated,reused,evicted,retainedBytes:this.cache.bytes,entries:this.cache.entries})});
  }
}

/** B023: actual scheduled CPU dispatch; GPU is not registered in this host. */
import {BackendCatalog,scheduleEvaluation} from '@graphics/evaluation-scheduler';
import type {ScheduleOptions} from '@graphics/evaluation-scheduler';
const cpuBackends=new BackendCatalog([{id:'cpu-reference',revision:'1',kind:'cpu',operators:CPU_OPERATORS,modes:['tile','frame'],maxTaskBytes:64*1024*1024}]);
export class CpuScheduledSession {
  readonly #engine=new IncrementalEngine(task=>{
    if(task.backend?.id!=='cpu-reference'||task.backend.revision!=='1'||task.backend.kind!=='cpu')throw new Error('unregistered execution backend');
    return evaluateCpu(task);
  },{retention:'spatial'});
  get cache(){return this.#engine.cache;}
  reset(){this.#engine.reset();}
  invalidateRegion(change:DirtyRegion){return this.#engine.invalidateRegion(change);}
  invalidateTimeRange(change:DirtyTimeRange){return this.#engine.invalidateTimeRange(change);}
  render(text:string,requestText:string,options:ScheduleOptions={},data:unknown={}) {
    const plan=planGraphDependencies(text,CPU_SIGNATURES_JSON,CPU_CONTRACTS_JSON,requestText,data);
    const schedule=scheduleEvaluation(plan,cpuBackends,options),result=this.#engine.run(plan,schedule);
    return Object.freeze({...result,schedule,pixelFormat:PIXEL_FORMAT,region:result.produced.region});
  }
}

/** B029: full frame, region or tiled sequence execution with one persistent
 * scheduled cache. Each root is atomic, not the entire sequence. Output bytes
 * are bounded separately from the engine's cache and declared task budget. */
export const FRAME_RENDER_LIMITS=Object.freeze({outputBytes:64*1024*1024});
export class CpuFrameSession {
  readonly #engine:IncrementalEngine;
  constructor(cacheBytes?:number){this.#engine=new IncrementalEngine(task=>{
    if(task.backend?.id!=='cpu-reference'||task.backend.revision!=='1'||task.backend.kind!=='cpu')throw new Error('unregistered execution backend');
    return evaluateCpu(task);
  },{retention:'spatial',cacheBytes});}
  get cache(){return this.#engine.cache;}
  reset(){this.#engine.reset();}
  invalidateRegion(change:DirtyRegion){return this.#engine.invalidateRegion(change);}
  invalidateTimeRange(change:DirtyTimeRange){return this.#engine.invalidateTimeRange(change);}
  render(text:string,sequenceText:string,options:ScheduleOptions={},data:unknown={}){
    const p=prepareFrames(text,sequenceText,options,data);
    const frames=p.frames.map(f=>this.#evaluateFrame(f,p.region));
    const evaluated=frames.reduce((n,f)=>n+f.statistics.evaluated,0),reused=frames.reduce((n,f)=>n+f.statistics.reused,0),evicted=frames.reduce((n,f)=>n+f.roots.reduce((m,r)=>m+(r.statistics.evicted??0),0),0);
    return Object.freeze({document:p.document,mode:p.mode,region:p.region,pixelFormat:PIXEL_FORMAT,temporal:p.temporal,frames:Object.freeze(frames),statistics:Object.freeze({evaluated,reused,evicted,roots:p.statistics.roots,outputBytes:p.region.width*p.region.height*16*frames.length,retainedBytes:this.cache.bytes,entries:this.cache.entries})});
  }
  #evaluateFrame(f:PreparedFrame,region:PreparedSequence['region']){
    const root=new Uint8Array(region.width*region.height*16),traces=[];let fe=0,fr=0;
    for(const r of f.roots){
      const result=this.#engine.run(r.plan,r.schedule),a=result.produced.region,c=r.crop;
      if(c.x<a.x||c.y<a.y||c.x+c.width>a.x+a.width||c.y+c.height>a.y+a.height||result.root.byteLength!==a.width*a.height*16)throw new Error('frame crop outside produced artifact');
      for(let y=c.y;y<c.y+c.height;y++){
        const from=((y-a.y)*a.width+c.x-a.x)*16,to=((y-region.y)*region.width+c.x-region.x)*16;
        root.set(result.root.subarray(from,from+c.width*16),to);
      }
      fe+=result.statistics.evaluated;fr+=result.statistics.reused;
      traces.push(Object.freeze({requested:r.region,produced:a,crop:c,trace:result.trace,statistics:result.statistics}));
    }
    return Object.freeze({index:f.index,seconds:f.seconds,root,roots:Object.freeze(traces),statistics:Object.freeze({evaluated:fe,reused:fr})});
  }
  /** B030: full preflight even on hits. Pure fixed CPU catalog only; hosts must
   * serialize access to the cache adapter. Proxies are never final artifacts. */
  async renderCached(text:string,sequenceText:string,cache:FrameCache,factor:ProxyFactor=1,options:ScheduleOptions={},data:unknown={}){
    proxyFactor(factor);
    const input=snapshotJson(data),p=prepareFrames(text,sequenceText,options,input),sourceRegion=p.region,region=proxyRegion(sourceRegion,factor);
    const graphHash=await frameIdentity(decodeDocument(text)),dataHash=await frameIdentity(input);
    const sourceBytes=sourceRegion.width*sourceRegion.height*16,outputBytes=region.width*region.height*16;
    let hits=0,misses=0,sourceHits=0,rendered=0,evaluated=0,reused=0,writes=0;
    const frames=[];
    const read=async(key:string,length:number)=>{const b=await cache.read(key,length);if(b===null)return null;if(!(b instanceof Uint8Array)||b.byteLength!==length)throw new Error('invalid frame cache adapter response');return new Uint8Array(b);};
    const write=async(key:string,b:Uint8Array)=>{if(await cache.write(key,new Uint8Array(b)))writes++;};
    for(const f of p.frames){
      const sourceKey=await frameIdentity({revision:FRAME_CACHE_REVISION,graphHash,dataHash,pixelFormat:PIXEL_FORMAT,mode:p.mode,sourceRegion,roots:f.roots.map(r=>({request:r.plan.requested,crop:r.crop,node:r.plan.tasks[r.plan.rootTask].node,port:r.plan.tasks[r.plan.rootTask].port,backend:r.schedule.order.map(t=>t.backend)}))});
      const key=factor===1?sourceKey:await frameIdentity({revision:FRAME_CACHE_REVISION,sourceKey,factor,algorithm:'box-premultiplied-linear-v1'});
      let root=await read(key,outputBytes),status:'hit'|'source-hit'|'rendered'='hit';
      if(root!==null)hits++;
      else{
        misses++;
        let source=factor===1?null:await read(sourceKey,sourceBytes);
        if(source!==null){sourceHits++;status='source-hit';}
        else{const result=this.#evaluateFrame(f,sourceRegion);source=result.root;rendered++;evaluated+=result.statistics.evaluated;reused+=result.statistics.reused;status='rendered';await write(sourceKey,source);}
        root=reduceFrame(source,sourceRegion,factor);
        if(factor!==1)await write(key,root);
      }
      frames.push(Object.freeze({index:f.index,seconds:f.seconds,key,sourceKey,root,cacheStatus:status}));
    }
    return Object.freeze({document:p.document,mode:p.mode,sourceRegion,region,pixelFormat:PIXEL_FORMAT,proxyFactor:factor,previewOnly:factor!==1,temporal:p.temporal,frames:Object.freeze(frames),statistics:Object.freeze({hits,misses,sourceHits,rendered,evaluated,reused,writes,outputBytes:outputBytes*frames.length})});
  }
}

import {frameIdentity,proxyFactor,proxyRegion,reduceFrame,FRAME_CACHE_REVISION} from './frame-cache.ts';
import type {FrameCache,ProxyFactor} from './frame-cache.ts';
export {frameIdentity,proxyRegion,reduceFrame,FRAME_CACHE_REVISION};
export type {FrameCache,ProxyFactor};
function prepareFrames(text:string,sequenceText:string,options:ScheduleOptions,data:unknown){
  const p=planGraphFrameEvaluations(text,CPU_SIGNATURES_JSON,CPU_CONTRACTS_JSON,sequenceText,data),region=p.region,pixels=region.width*region.height;
  if(!Number.isSafeInteger(pixels)||pixels>CPU_LIMITS.pixels||BigInt(pixels)*16n*BigInt(p.frames.length)>BigInt(FRAME_RENDER_LIMITS.outputBytes))throw new RangeError('sequence output budget exceeded');
  const frames=p.frames.map(f=>({...f,roots:f.roots.map(r=>{
    for(const t of r.plan.tasks)if(BigInt(t.plan.memory.outputBytes)>BigInt(CPU_LIMITS.pixels*16))throw new RangeError('task pixel budget exceeded');
    return {...r,schedule:scheduleEvaluation(r.plan,cpuBackends,options)};
  })}));
  return {...p,frames};
}
type PreparedSequence=ReturnType<typeof prepareFrames>;
type PreparedFrame=PreparedSequence['frames'][number];

/** B031: host-selected immutable package composition. Separate session/cache
 * per library; no dynamic import, native execution or persistent cache here. */
import {OperatorLibrary} from '@graphics/operator-library';
import type {OperatorPackage} from '@graphics/operator-library';
import {STROKES,BRUSH_TIPS,BRUSH_FLOW,TEXTURED_TIPS} from '@graphics/strokes';
import {OPACITY,AFFINE} from '@graphics/compositing';
export {REFERENCE_PACKAGES,EXTENDED_PACKAGES};
export const SHARED_HOST_PACKAGES=Object.freeze([...REFERENCE_PACKAGES,STROKES,OPACITY,AFFINE,BRUSH_TIPS,BRUSH_FLOW,TEXTURED_TIPS]);
export class OperatorPackageSession {
  readonly #library:OperatorLibrary;
  readonly #engine:IncrementalEngine;
  constructor(packages:readonly OperatorPackage[]=REFERENCE_PACKAGES){
    this.#library=new OperatorLibrary(packages);
    // This host is an image host, not a generic artifact presentation adapter.
    const signatures=JSON.parse(this.#library.signaturesJson) as {outputs:{type:{kind:string}}[]}[];
    const contracts=JSON.parse(this.#library.contractsJson) as {operators:{outputs:{outputBytesPerPixel:number}[]}[]};
    if(signatures.some(s=>s.outputs.some(o=>o.type.kind!=='image'))||contracts.operators.some(c=>c.outputs.some(o=>o.outputBytesPerPixel!==16)))throw new Error('image package session requires RGBA32Float image outputs');
    this.#engine=new IncrementalEngine(task=>this.#library.evaluate(task));
  }
  get library(){return this.#library;}
  reset(){this.#engine.reset();}
  render(text:string,requestText:string,data:unknown={}){
    const plan=planGraphDependencies(text,this.#library.signaturesJson,this.#library.contractsJson,requestText,data);
    const result=this.#engine.run(plan);
    return Object.freeze({...result,pixelFormat:PIXEL_FORMAT,region:result.produced.region});
  }
}
export function operatorPackageProfile(profile:unknown):readonly OperatorPackage[]{
  if(profile==='reference')return REFERENCE_PACKAGES;
  if(profile==='extended')return EXTENDED_PACKAGES;
  if(profile==='studio')return SHARED_HOST_PACKAGES;
  throw new RangeError('operator profile must be reference, extended or studio');
}

/** B032: explicit materialization. Text and media bindings are not silently discarded. */
export function materializeComponentText(definitionText:string,instanceText:string,catalogText?:string){
  const d=decodeComponent(definitionText),i=decodeInstance(instanceText,d);
  return materializeComponent(d,i,catalogText===undefined?undefined:decodeCatalog(catalogText));
}
/** A host-owned library and incremental cache, shared across isolated variants. */
export class ComponentRenderSession {
  readonly #session:OperatorPackageSession;
  constructor(packages:readonly OperatorPackage[]=REFERENCE_PACKAGES){this.#session=new OperatorPackageSession(packages);}
  reset(){this.#session.reset();}
  render(definitionText:string,instanceText:string,requestText:string,data:unknown={}){
    const materialized=materializeComponentText(definitionText,instanceText,this.#session.library.signaturesJson);
    if(materialized.requiresExternalInputs)throw new Error('component requires external text/media input support; CPU component rendering unavailable');
    const result=this.#session.render(encodeDocument(materialized.graph),requestText,data);
    return Object.freeze({...result,component:materialized.component,revision:materialized.revision,instance:materialized.instance});
  }
}

/** B033: a bounded, flat scene of independently evaluated component instances.
 * No parent graph flattening, media decoding or implicit time-domain conversion. */
import {ComponentLibrary,solvePlacement,frameRect,INSTANCE_LIMITS} from '@graphics/component-runtime';
import {checkPixels,view,write} from '@graphics/pixel-core';
export {ComponentLibrary,solvePlacement};
function sceneObject(raw:unknown,keys:readonly string[]):Record<string,unknown>{if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==keys.length||keys.some(k=>!Object.hasOwn(raw,k)))throw new TypeError(`expected ${keys.join(', ')}`);return raw as Record<string,unknown>;}
export function renderComponentScene(library:ComponentLibrary,rawScene:unknown,packages:readonly OperatorPackage[]=REFERENCE_PACKAGES){
  const s=sceneObject(snapshotJson(rawScene),['format','version','region','instances']);
  if(s.format!=='graphics.component-scene'||s.version!==1)throw new Error('unsupported component scene version');
  const region=frameRect(s.region),pixels=region.width*region.height;
  if(pixels>INSTANCE_LIMITS.pixels||!Array.isArray(s.instances)||s.instances.length>INSTANCE_LIMITS.instances)throw new RangeError('scene budget exceeded');
  const session=new OperatorPackageSession(packages),catalog=decodeCatalog(session.library.signaturesJson),ids=new Set<string>();let sourcePixels=0,graphBytes=0;
  // Validate all placements, revisions and external input requirements before evaluation.
  const items=s.instances.map(raw=>{
    const item=sceneObject(raw,['instance','frame','layout','opacity','output','seconds','data']);
    const {definition,instance}=library.resolve(item.instance);if(ids.has(instance.id))throw new Error('duplicate scene instance id');ids.add(instance.id);
    const materialized=materializeComponent(definition,instance,catalog);if(materialized.requiresExternalInputs)throw new Error('scene requires unsupported external text/media inputs');
    const {unit:_,...source}=materialized.graph.spatial;const placement=solvePlacement(source,item.frame,item.layout);
    const n=source.width*source.height;sourcePixels+=n;if(n>INSTANCE_LIMITS.pixels||sourcePixels>INSTANCE_LIMITS.sourcePixels)throw new RangeError('scene source pixel budget exceeded');
    if(typeof item.opacity!=='number'||!Number.isFinite(item.opacity)||item.opacity<0||item.opacity>1)throw new TypeError('opacity must be in [0,1]');
    if(typeof item.output!=='string'||!Object.hasOwn(materialized.graph.outputs,item.output))throw new Error('unknown component output');
    if(!item.data||typeof item.data!=='object'||Array.isArray(item.data))throw new TypeError('instance data must be an object');
    const output=materialized.graph.outputs[item.output],seconds=Rational.fromWire(item.seconds).toWire();
    const request={node:output.node,port:output.port,request:{region:source,time:{clock:materialized.graph.temporal.clock,seconds},scale:{numerator:'1',denominator:'1'},quality:'final',workingColor:'linear-srgb'}};
    const graph=encodeDocument(materialized.graph);graphBytes+=new TextEncoder().encode(graph).length;if(graphBytes>16*1024*1024)throw new RangeError('scene graph byte budget exceeded');
    return {instance,graph,request:JSON.stringify(request),placement,opacity:item.opacity,data:item.data};
  });
  const root=new Uint8Array(pixels*16),dst=view(root),results=[];let evaluated=0,reused=0;
  // Source-over in array order. Nearest-neighbor samples at destination pixel centers.
  // Scene result is published only after all instances have rendered successfully.
  for(const item of items){
    const r=session.render(item.graph,item.request,item.data),p=item.placement,src=checkPixels(r.root,r.region);
    if(r.region.x!==p.source.x||r.region.y!==p.source.y||r.region.width!==p.source.width||r.region.height!==p.source.height)throw new Error('unexpected component source region');
    const x0=Math.max(region.x,Math.ceil(p.visible.x-.5)),y0=Math.max(region.y,Math.ceil(p.visible.y-.5)),x1=Math.min(region.x+region.width,Math.ceil(p.visible.x+p.visible.width-.5)),y1=Math.min(region.y+region.height,Math.ceil(p.visible.y+p.visible.height-.5));
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const sx=Math.max(0,Math.min(p.source.width-1,Math.floor((x+.5-p.content.x)/p.scale))),sy=Math.max(0,Math.min(p.source.height-1,Math.floor((y+.5-p.content.y)/p.scale)));
      const si=(sy*p.source.width+sx)*16,di=((y-region.y)*region.width+x-region.x)*16,a=src.getFloat32(si+12,true)*item.opacity,k=1-a;
      write(dst,di,[0,1,2,3].map(c=>src.getFloat32(si+c*4,true)*item.opacity+dst.getFloat32(di+c*4,true)*k));
    }
    evaluated+=r.statistics.evaluated;reused+=r.statistics.reused;
    results.push(Object.freeze({instance:item.instance.id,component:item.instance.component.id,revision:item.instance.component.revision,placement:p,statistics:r.statistics}));
  }
  return Object.freeze({version:1,region,root,pixelFormat:PIXEL_FORMAT,instances:Object.freeze(results),statistics:Object.freeze({evaluated,reused,sourcePixels,outputPixels:pixels})});
}

/** B036: versioned local JSON exchange, fixed trusted CPU profile. The binary
 * payload is returned separately from JSON metadata. No transport or code loading. */
export class SharedRenderSession extends OperatorPackageSession {
  constructor(){super(SHARED_HOST_PACKAGES);}
  exchange(text:string){
    if(typeof text!=='string'||text.length>LIMITS.bytes||new TextEncoder().encode(text).length>LIMITS.bytes)throw new RangeError('exchange byte limit exceeded');
    const value=snapshotJson(JSON.parse(text));
    const object=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new TypeError('expected exchange object');return v as Record<string,unknown>;};
    const exact=(v:Record<string,unknown>,required:string[],optional:string[]=[])=>{if(required.some(k=>!Object.hasOwn(v,k))||Object.keys(v).some(k=>!required.includes(k)&&!optional.includes(k)))throw new TypeError('invalid exchange fields');};
    const envelope=object(value);exact(envelope,['version','id','method','params']);
    if(envelope.version!==1||envelope.method!=='render')throw new RangeError('unsupported exchange version or method');
    if(typeof envelope.id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$(?![\s\S])/.test(envelope.id))throw new TypeError('invalid exchange id');
    const params=object(envelope.params);exact(params,['graph','request'],['data']);
    const graph=encodeDocument(params.graph),request=JSON.stringify(object(params.request)),data=Object.hasOwn(params,'data')?object(params.data):{};
    const result=this.render(graph,request,data);
    const response=Object.freeze({version:1,id:envelope.id,ok:true,profile:'studio',region:result.region,pixelFormat:result.pixelFormat,byteLength:result.root.byteLength,statistics:result.statistics});
    return Object.freeze({response,pixels:result.root,rgba:toSrgb8(result.root,result.region)});
  }
}

export {compileParametricStroke,STROKE_GRAPH_LIMITS,STROKE_SOURCE_KEY} from "./parametric-stroke.ts";
