/** The adapter is the only layer that knows both the open document and kernel IR. */
import {decodeDocument,validateDocument,snapshotJson} from '@graphics/graph-document';
import type {GraphDocument} from '@graphics/graph-document';
import {lowerGraph,OperatorCatalog,checkGraphPorts,requireCompatibleGraph} from '@graphics/graph-ir';
import type {GraphIR,CompatibleGraphIR,PortReport,NodeIR} from '@graphics/graph-ir';
export type CompiledGraph = Readonly<{document:GraphDocument;ir:GraphIR}>;
function lower(document:GraphDocument,catalog:OperatorCatalog):CompiledGraph{
  const ir=lowerGraph({id:document.id,nodes:document.nodes,edges:document.edges,outputs:document.outputs},catalog);
  return Object.freeze({document,ir});
}
export function compileGraph(value:unknown,catalog:OperatorCatalog):CompiledGraph{return lower(validateDocument(value),catalog);}
export function compileGraphText(text:string,catalog:OperatorCatalog):CompiledGraph{return lower(decodeDocument(text),catalog);}
/** A data-only signature catalog. This does not load plugins or grant execution rights. */
export function decodeCatalog(text:string):OperatorCatalog{
  if(typeof text!=='string'||text.length>2*1024*1024||new TextEncoder().encode(text).length>2*1024*1024)throw new RangeError('signature catalog exceeds 2 MiB');
  return new OperatorCatalog(snapshotJson(JSON.parse(text)));
}

export type CompatibleCompiledGraph=Readonly<{document:GraphDocument;ir:CompatibleGraphIR}>;
/** Structural inspection remains available even for incomplete editing graphs. */
export function inspectPortCompatibility(text:string,catalog:OperatorCatalog):PortReport {
  return checkGraphPorts(compileGraphText(text,catalog).ir);
}
export function compileCompatibleGraph(value:unknown,catalog:OperatorCatalog):CompatibleCompiledGraph {
  const compiled=compileGraph(value,catalog);
  return Object.freeze({document:compiled.document,ir:requireCompatibleGraph(compiled.ir)});
}
export function compileCompatibleGraphText(text:string,catalog:OperatorCatalog):CompatibleCompiledGraph {
  const compiled=compileGraphText(text,catalog);
  return Object.freeze({document:compiled.document,ir:requireCompatibleGraph(compiled.ir)});
}

/** B015–016: shared document adapter for one-hop and transitive planning. */
import {ContractCatalog,ContractError,normalizeRequest,requiredInputs} from '@graphics/operator-contracts';
import type {Domain,Request} from '@graphics/operator-contracts';
import {ParameterGraph} from '@graphics/parameters';
import {Rational,TimePoint} from '@graphics/temporal';
import {resolveDependencies,resolveDependencyBatch,PLAN_LIMITS} from '@graphics/dependency-planner';
import {coverTiles,DEFAULT_TILE_SIZE} from '@graphics/spatial-domain';
import {coverFrames,FRAME_LIMITS,TemporalError} from '@graphics/temporal-domain';
function prepareGraph(text:string,signatureText:string,contractText:string,data:unknown) {
  const catalog=decodeCatalog(signatureText),{document,ir}=compileCompatibleGraphText(text,catalog);
  if(contractText.length>2*1024*1024||new TextEncoder().encode(contractText).length>2*1024*1024)throw new RangeError('contract catalog exceeds 2 MiB');
  const contracts=new ContractCatalog(snapshotJson(JSON.parse(contractText)),catalog);
  const {x,y,width,height}=document.spatial;
  const domain:Domain={bounds:{x,y,width,height},...document.temporal};
  const graph=new ParameterGraph(document.temporal.clock,document.parameters);
  const input=snapshotJson(data);if(!input||typeof input!=='object'||Array.isArray(input))throw new ContractError('BINDING','data must be an object');
  const definitions=new Map(document.parameters.map(d=>[d.id,d]));
  // Sample each reachable node at its own exact time, not the root time.
  function sample(node:NodeIR,request:Request) {
    const c=contracts.get(node.operator.id,node.operator.version);
    const point=new TimePoint(request.time.clock,Rational.fromWire(request.time.seconds));
    const params=Object.fromEntries(node.parameters.map(b=>{const p=c.parameters.find(p=>p.id===b.slot),d=definitions.get(b.reference);if(!p||!d||p.kind!==d.type.kind||(p.kind==='vector'&&(d.type.kind!=='vector'||p.size!==d.type.size)))throw new ContractError('BINDING',`${b.slot}: incompatible parameter binding`);return [b.slot,graph.evaluate(b.reference,point,input as Readonly<Record<string,unknown>>)];}));
    const resources=Object.fromEntries(node.resources.map(b=>[b.slot,b.reference]));
    return {parameters:params,resources};
  }
  return {document,ir,contracts,domain,sample};
}
function envelope(text:string,keys:readonly string[]):Readonly<Record<string,unknown>> {
  if(new TextEncoder().encode(text).length>2*1024*1024)throw new RangeError('request exceeds 2 MiB');
  const e=snapshotJson(JSON.parse(text));
  if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==keys.length||keys.some(k=>!Object.hasOwn(e,k)))throw new ContractError('INVALID_REQUEST','unexpected or missing request fields');
  return e as Readonly<Record<string,unknown>>;
}
function target(ir:CompatibleGraphIR,e:Readonly<Record<string,unknown>>) {
  const node=ir.nodes.find(n=>n.id===e.node);
  if(!node||typeof e.port!=='string'||!node.outputs.some(p=>p.id===e.port))throw new ContractError('INVALID_REQUEST','unknown node or output port');
  return {node,port:e.port};
}
function preparePlan(text:string,signatureText:string,contractText:string,requestText:string,data:unknown) {
  const prepared=prepareGraph(text,signatureText,contractText,data);
  const e=envelope(requestText,['node','port','request']);
  return {...prepared,...target(prepared.ir,e),request:normalizeRequest(e.request,prepared.domain)};
}
export function planGraphOperator(text:string,signatureText:string,contractText:string,requestText:string,data:unknown={}) {
  const {document,ir,contracts,domain,node,port,request,sample}=preparePlan(text,signatureText,contractText,requestText,data);
  const {parameters,resources}=sample(node,request);
  const active=node.inputs.filter((_,i)=>node.incoming[i]!==null).map(p=>p.id);
  const plan=requiredInputs(contracts,node.operator,port,request,domain,parameters,resources,active);
  const dependencies=plan.inputs.map(i=>{const a=node.incoming[node.inputs.findIndex(p=>p.id===i.port)]!;return Object.freeze({...i,source:Object.freeze({node:ir.nodes[a.node].id,port:ir.nodes[a.node].outputs[a.port].id})});});
  return Object.freeze({...plan,document:document.id,node:node.id,inputs:Object.freeze(dependencies)});
}

/** B016: complete reachable request DAG, with shared dependencies and topological task order. */
export function planGraphDependencies(text:string,signatureText:string,contractText:string,requestText:string,data:unknown={}) {
  const {ir,contracts,domain,node,port,request,sample}=preparePlan(text,signatureText,contractText,requestText,data);
  return resolveDependencies(ir,contracts,domain,{node:node.index,port:node.outputs.findIndex(p=>p.id===port)},request,sample);
}

/** B018: compile once, expand all canonical output tiles in one shared request DAG.
 * Each tile maps to a root task; frame promotion may make several tiles share one root.
 * The coverage crop is an instruction for a future compositor, not a rendered image. */
export function planGraphTiles(text:string,signatureText:string,contractText:string,requestText:string,tileSize=DEFAULT_TILE_SIZE,data:unknown={}) {
  const {ir,contracts,domain,node,port,request,sample}=preparePlan(text,signatureText,contractText,requestText,data);
  const coverage=coverTiles(domain.bounds,request.region,tileSize);
  const batch=resolveDependencyBatch(ir,contracts,domain,{node:node.index,port:node.outputs.findIndex(p=>p.id===port)},coverage.tiles.map(tile=>({...request,region:tile.region})),sample);
  return Object.freeze({version:1 as const,document:ir.documentId,requested:request,coverage,
    tileRoots:Object.freeze(coverage.tiles.map((tile,i)=>Object.freeze({column:tile.column,row:tile.row,rootTask:batch.rootTasks[i],crop:tile.coverage}))),
    batch,rendering:false as const});
}

/** B019: one compile and one bounded DAG for a half-open temporal ROI. Frame roots
 * preserve exact sample instants; tile roots additionally preserve their crop. */
function prepareSequence(text:string,signatureText:string,contractText:string,sequenceText:string,data:unknown) {
  const {ir,contracts,domain,sample}=prepareGraph(text,signatureText,contractText,data);
  // tileSize is explicit (null for non-tiled modes), avoiding ignored fields.
  const e=envelope(sequenceText,['node','port','request','temporal','mode','tileSize']);
  const {node,port}=target(ir,e);
  if(e.mode!=='region'&&e.mode!=='frame'&&e.mode!=='tiles')throw new ContractError('INVALID_REQUEST','unknown sequence mode');
  if(e.mode==='tiles'?typeof e.tileSize!=='number':e.tileSize!==null)throw new ContractError('INVALID_REQUEST','tileSize must be numeric for tiles, null otherwise');
  const raw=e.request;
  const keys=e.mode==='frame'?['scale','quality','workingColor']:['region','scale','quality','workingColor'];
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==keys.length||keys.some(k=>!Object.hasOwn(raw,k)))throw new ContractError('INVALID_REQUEST','unexpected or missing sequence request fields');
  const base=raw as Readonly<Record<string,unknown>>;
  const temporal=coverFrames(domain,e.temporal);
  if(!temporal.frames.length)throw new TemporalError('EMPTY_SEQUENCE','window contains no frame sample');
  const first=normalizeRequest({...base,region:e.mode==='frame'?domain.bounds:base.region,time:{clock:temporal.window.clock,seconds:temporal.frames[0].seconds}},domain);
  const spatial=e.mode==='tiles'?coverTiles(domain.bounds,first.region,e.tileSize as number):null;
  const regions=spatial?spatial.tiles.map(t=>t.region):[first.region];
  const rootCount=temporal.frames.length*regions.length;
  if(rootCount>FRAME_LIMITS.maxRoots)throw new TemporalError('FRAME_LIMIT','combined frame/tile root budget exceeded');
  const requests=temporal.frames.flatMap(f=>regions.map(region=>({...first,region,time:{clock:temporal.window.clock,seconds:f.seconds}})));
  return {ir,contracts,domain,sample,temporal,spatial,regions,requests,first,mode:e.mode,address:{node:node.index,port:node.outputs.findIndex(p=>p.id===port)}};
}
export function planGraphFrames(text:string,signatureText:string,contractText:string,sequenceText:string,data:unknown={}) {
  const {ir,contracts,domain,sample,temporal,spatial,regions,requests,first,mode,address}=prepareSequence(text,signatureText,contractText,sequenceText,data);
  const batch=resolveDependencyBatch(ir,contracts,domain,address,requests,sample);
  const frames=temporal.frames.map((frame,i)=>Object.freeze({...frame,roots:Object.freeze(regions.map((region,j)=>Object.freeze({rootTask:batch.rootTasks[i*regions.length+j],region,crop:spatial?spatial.tiles[j].coverage:first.region,tile:spatial?Object.freeze({column:spatial.tiles[j].column,row:spatial.tiles[j].row}):null})))}));
  return Object.freeze({version:1 as const,document:ir.documentId,mode,temporal,spatial,frames:Object.freeze(frames),batch,rendering:false as const});
}

/** B021: trusted single-root plans for sequential tile execution. Compile once;
 * bound the sum of tasks/edges (including duplicates) across all tile plans. */
export function planGraphTileEvaluations(text:string,signatureText:string,contractText:string,requestText:string,tileSize=DEFAULT_TILE_SIZE,data:unknown={}) {
  const {ir,contracts,domain,node,port,request,sample}=preparePlan(text,signatureText,contractText,requestText,data);
  const coverage=coverTiles(domain.bounds,request.region,tileSize),address={node:node.index,port:node.outputs.findIndex(p=>p.id===port)};
  let tasks=0,dependencies=0;
  const plans=coverage.tiles.map(tile=>{
    const plan=resolveDependencies(ir,contracts,domain,address,{...request,region:tile.region},sample);
    tasks+=plan.statistics.tasks;dependencies+=plan.statistics.dependencies;
    if(tasks>PLAN_LIMITS.tasks||dependencies>PLAN_LIMITS.dependencies)throw new RangeError('tile execution plan budget exceeded');
    return plan;
  });
  return Object.freeze({coverage,plans:Object.freeze(plans)});
}

/** B029: trusted single-root execution plans, sharing one document compilation.
 * Batch inspection plans remain non-executable. Aggregate limits include repeated
 * tasks because the sequential engine may evict earlier results. */
export function planGraphFrameEvaluations(text:string,signatureText:string,contractText:string,sequenceText:string,data:unknown={}) {
  const {ir,contracts,domain,sample,temporal,spatial,regions,requests,first,mode,address}=prepareSequence(text,signatureText,contractText,sequenceText,data);
  let tasks=0,dependencies=0;
  const plans=requests.map(request=>{
    const plan=resolveDependencies(ir,contracts,domain,address,request,sample);
    tasks+=plan.statistics.tasks;dependencies+=plan.statistics.dependencies;
    if(tasks>PLAN_LIMITS.tasks||dependencies>PLAN_LIMITS.dependencies)throw new RangeError('sequence execution plan budget exceeded');
    return plan;
  });
  const frames=temporal.frames.map((frame,i)=>Object.freeze({...frame,roots:Object.freeze(regions.map((region,j)=>Object.freeze({plan:plans[i*regions.length+j],region,crop:spatial?spatial.tiles[j].coverage:first.region})))}));
  return Object.freeze({document:ir.documentId,mode,temporal,region:first.region,spatial,frames:Object.freeze(frames),statistics:Object.freeze({tasks,dependencies,roots:plans.length})});
}
