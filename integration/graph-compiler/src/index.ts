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
import {resolveDependencies,resolveDependencyBatch} from '@graphics/dependency-planner';
import {coverTiles,DEFAULT_TILE_SIZE} from '@graphics/spatial-domain';
function preparePlan(text:string,signatureText:string,contractText:string,requestText:string,data:unknown) {
  const catalog=decodeCatalog(signatureText),{document,ir}=compileCompatibleGraphText(text,catalog);
  if(contractText.length>2*1024*1024||new TextEncoder().encode(contractText).length>2*1024*1024)throw new RangeError('contract catalog exceeds 2 MiB');
  const contracts=new ContractCatalog(snapshotJson(JSON.parse(contractText)),catalog);
  const envelope=snapshotJson(JSON.parse(requestText));
  if(!envelope||typeof envelope!=='object'||Array.isArray(envelope)||Object.keys(envelope).length!==3||!Object.hasOwn(envelope,'node')||!Object.hasOwn(envelope,'port')||!Object.hasOwn(envelope,'request'))throw new ContractError('INVALID_REQUEST','expected node, port, request');
  const e=envelope as Readonly<Record<string,unknown>>;
  const node=ir.nodes.find(n=>n.id===e.node);if(!node||typeof e.port!=='string'||!node.outputs.some(p=>p.id===e.port))throw new ContractError('INVALID_REQUEST','unknown node or output port');
  const {x,y,width,height}=document.spatial;
  const domain:Domain={bounds:{x,y,width,height},...document.temporal};
  const request=normalizeRequest(e.request,domain),graph=new ParameterGraph(document.temporal.clock,document.parameters);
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
  return {document,ir,contracts,domain,node,port:e.port,request,sample};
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
