/** B013: product-neutral, non-executable, typed intermediate representation.
 * No dependency on document codecs, UI, files, or operator implementations.
 */
export const IR_VERSION = 1;
export const IR_LIMITS = Object.freeze({nodes:4096, edges:16384, operators:4096, portsPerDirection:256, outputs:256, bindingsPerKind:4096});
export type PortType = Readonly<{kind:'image'|'mask'|'number'|'boolean'|'text'|'geometry'}> | Readonly<{kind:'vector';size:2|3|4}>;
export type PortSignature = Readonly<{id:string;type:PortType}>;
export type InputPortSignature = PortSignature & Readonly<{required:boolean}>;
export type OperatorSignature = Readonly<{id:string;version:number;inputs:readonly InputPortSignature[];outputs:readonly PortSignature[]}>;
export type NamedPort = Readonly<{node:string;port:string}>;
export type GraphInput = Readonly<{
  id:string;
  nodes:readonly Readonly<{id:string;operator:string;version:number;parameters:Readonly<Record<string,string>>;resources:Readonly<Record<string,string>>}>[];
  edges:readonly Readonly<{from:NamedPort;to:NamedPort}>[];
  outputs:Readonly<Record<string,NamedPort>>;
}>;
/** Dense indices are local to one compilation, never persistent identifiers. */
export type PortAddress = Readonly<{node:number;port:number}>;
export type BindingIR = Readonly<{slot:string;reference:string}>;
export type NodeIR = Readonly<{
  index:number;id:string;operator:Readonly<{id:string;version:number}>;
  inputs:readonly InputPortSignature[];outputs:readonly PortSignature[];
  incoming:readonly (PortAddress|null)[];
  parameters:readonly BindingIR[];resources:readonly BindingIR[];
}>;
export type EdgeIR = Readonly<{from:PortAddress;to:PortAddress}>;
export type GraphIR = Readonly<{
  irVersion:typeof IR_VERSION;documentId:string;
  nodes:readonly NodeIR[];edges:readonly EdgeIR[];
  outputs:readonly Readonly<{id:string;address:PortAddress}>[];
  validation:'resolved-structure';compatibilityChecked:false;executable:false;
}>;
export type IRErrorCode='INVALID'|'LIMIT'|'DUPLICATE'|'UNKNOWN_OPERATOR'|'UNKNOWN_NODE'|'UNKNOWN_PORT'|'INPUT_OCCUPIED'|'CYCLE'|'PORT_COMPATIBILITY';
export class IRError extends Error {
  readonly code:IRErrorCode;
  constructor(code:IRErrorCode,message:string){super(message);this.name='IRError';this.code=code;}
}
function fail(code:IRErrorCode,message:string):never{throw new IRError(code,message);}
function identifier(v:unknown):string{if(typeof v!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$(?![\s\S])/.test(v))return fail('INVALID','invalid identifier');return v;}
function version(v:unknown):number{if(typeof v!=='number'||!Number.isInteger(v)||v<1||v>2147483647)return fail('INVALID','invalid operator version');return v;}
function record(v:unknown):Record<string,unknown>{
  if(!v||typeof v!=='object'||Array.isArray(v)||![Object.prototype,null].includes(Object.getPrototypeOf(v)))return fail('INVALID','expected plain object');
  const entries=Object.getOwnPropertyDescriptors(v);const keys=Reflect.ownKeys(entries);
  if(keys.some(k=>typeof k!=='string'||!('value'in entries[k])||!entries[k].enumerable))return fail('INVALID','expected plain data fields');
  return v as Record<string,unknown>;
}
function fields(r:Record<string,unknown>,...keys:string[]):void{if(Object.keys(r).length!==keys.length||keys.some(k=>!Object.hasOwn(r,k)))fail('INVALID',`expected fields ${keys.join(', ')}`);}
function list(v:unknown,max:number):unknown[]{if(!Array.isArray(v))return fail('INVALID','expected array');if(v.length>max)return fail('LIMIT','array limit exceeded');const out:unknown[]=[];for(let i=0;i<v.length;i++){const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!('value'in d))fail('INVALID','invalid array element');out.push(d.value);}return out;}
const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
function portType(v:unknown):PortType{const r=record(v);switch(r.kind){case 'image':case 'mask':case 'number':case 'boolean':case 'text':case 'geometry':fields(r,'kind');return Object.freeze({kind:r.kind});case 'vector':fields(r,'kind','size');if(r.size!==2&&r.size!==3&&r.size!==4)return fail('INVALID','invalid vector size');return Object.freeze({kind:r.kind,size:r.size});default:return fail('INVALID','unknown port type');}}
function unique<T>(values:readonly T[],key:(v:T)=>string,label:string):void{const seen=new Set<string>();for(const v of values){const k=key(v);if(seen.has(k))fail('DUPLICATE',`duplicate ${label}: ${k}`);seen.add(k);}}
// Legacy B013 input signatures omit required; B014 interprets them as required.
function ports(v:unknown,direction:'input'):readonly InputPortSignature[];
function ports(v:unknown,direction:'output'):readonly PortSignature[];
function ports(v:unknown,direction:'input'|'output'):readonly PortSignature[]{
  const p=list(v,IR_LIMITS.portsPerDirection).map(raw=>{
    const r=record(raw);
    if(direction==='input'){
      if(Object.hasOwn(r,'required')){fields(r,'id','type','required');if(typeof r.required!=='boolean')return fail('INVALID','input required must be boolean');}
      else fields(r,'id','type');
      return Object.freeze({id:identifier(r.id),type:portType(r.type),required:!Object.hasOwn(r,'required')||r.required===true});
    }
    fields(r,'id','type');return Object.freeze({id:identifier(r.id),type:portType(r.type)});
  });
  unique(p,x=>x.id,'port');return Object.freeze(p.sort((a,b)=>compare(a.id,b.id)));
}
const operatorKey=(id:string,v:number)=>JSON.stringify([id,v]);
/** Signatures are supplied explicitly by the host. They describe ports, not executable code. */
export class OperatorCatalog {
  readonly #byKey:Map<string,OperatorSignature>;
  readonly signatures:readonly OperatorSignature[];
  constructor(raw:unknown){
    const signatures=list(raw,IR_LIMITS.operators).map(v=>{const r=record(v);fields(r,'id','version','inputs','outputs');return Object.freeze({id:identifier(r.id),version:version(r.version),inputs:ports(r.inputs,'input'),outputs:ports(r.outputs,'output')});});
    unique(signatures,s=>operatorKey(s.id,s.version),'operator version');
    this.signatures=Object.freeze(signatures.sort((a,b)=>compare(a.id,b.id)||a.version-b.version));
    this.#byKey=new Map(this.signatures.map(s=>[operatorKey(s.id,s.version),s]));Object.freeze(this);
  }
  get(id:string,v:number):OperatorSignature|undefined{return this.#byKey.get(operatorKey(id,v));}
}
function bindings(raw:unknown,resource:boolean):readonly BindingIR[]{const r=record(raw),keys=Object.keys(r).sort(compare);if(keys.length>IR_LIMITS.bindingsPerKind)fail('LIMIT','too many bindings');return Object.freeze(keys.map(slot=>{const ref=r[slot];if(resource&&(typeof ref!=='string'||!/^sha256:[0-9a-f]{64}$(?![\s\S])/.test(ref)))fail('INVALID','invalid resource hash');return Object.freeze({slot:identifier(slot),reference:identifier(ref)});}));}
function namedPort(v:unknown):NamedPort{const r=record(v);fields(r,'node','port');return {node:identifier(r.node),port:identifier(r.port)};}
// Only the compiler can mint trusted structural IR. Serialized IR is for inspection;
// untrusted data must be lowered again from its source document and catalog.
const loweredGraphs = new WeakSet<GraphIR>();
/** Resolve identities, directions and topology. Deliberately retain incomplete graphs
 * for editing; use requireCompatibleGraph for the strict B014 boundary. */
export function lowerGraph(input:GraphInput,catalog:OperatorCatalog):GraphIR{
  const raw=record(input);fields(raw,'id','nodes','edges','outputs');const documentId=identifier(raw.id);
  const nodes=list(raw.nodes,IR_LIMITS.nodes).map(v=>{const r=record(v);fields(r,'id','operator','version','parameters','resources');const id=identifier(r.id),op=identifier(r.operator),ver=version(r.version),signature=catalog.get(op,ver);if(!signature)return fail('UNKNOWN_OPERATOR',`${id}: missing signature ${op}@${ver}`);return {id,signature,parameters:bindings(r.parameters,false),resources:bindings(r.resources,true)};}).sort((a,b)=>compare(a.id,b.id));
  unique(nodes,n=>n.id,'node');
  const byId=new Map(nodes.map(n=>[n.id,n]));
  const degree=new Map(nodes.map(n=>[n.id,0]));const adj=new Map(nodes.map(n=>[n.id,[] as string[]]));
  function resolve(p:NamedPort,direction:'inputs'|'outputs'):number{const n=byId.get(p.node);if(!n)return fail('UNKNOWN_NODE',`missing node ${p.node}`);const index=n.signature[direction].findIndex(x=>x.id===p.port);if(index<0)return fail('UNKNOWN_PORT',`${p.node}.${p.port}: not a declared ${direction==='inputs'?'input':'output'}`);return index;}
  const edges=list(raw.edges,IR_LIMITS.edges).map(v=>{const r=record(v);fields(r,'from','to');const from=namedPort(r.from),to=namedPort(r.to);return {from,to,fromPort:resolve(from,'outputs'),toPort:resolve(to,'inputs')};}).sort((a,b)=>compare(a.from.node,b.from.node)||a.fromPort-b.fromPort||compare(a.to.node,b.to.node)||a.toPort-b.toPort);
  const occupied=new Set<string>();for(const e of edges){const key=JSON.stringify([e.to.node,e.toPort]);if(occupied.has(key))fail('INPUT_OCCUPIED',`${e.to.node}.${e.to.port}: multiple incoming edges`);occupied.add(key);degree.set(e.to.node,degree.get(e.to.node)!+1);adj.get(e.from.node)!.push(e.to.node);}
  // Deterministic FIFO Kahn traversal, seeded by sorted node ids and sorted outgoing edges.
  const order=nodes.filter(n=>degree.get(n.id)===0).map(n=>n.id);
  for(let i=0;i<order.length;i++){for(const target of adj.get(order[i])!){const d=degree.get(target)!-1;degree.set(target,d);if(d===0)order.push(target);}}
  if(order.length!==nodes.length)fail('CYCLE','instantaneous graph cycle');
  const indices=new Map(order.map((id,i)=>[id,i]));
  const address=(id:string,port:number):PortAddress=>Object.freeze({node:indices.get(id)!,port});
  const incoming=order.map(id=>Array<PortAddress|null>(byId.get(id)!.signature.inputs.length).fill(null));
  const loweredEdges=edges.map(e=>{const from=address(e.from.node,e.fromPort),to=address(e.to.node,e.toPort);incoming[to.node][to.port]=from;return Object.freeze({from,to});}).sort((a,b)=>a.to.node-b.to.node||a.to.port-b.to.port);
  const loweredNodes=order.map((id,index)=>{const n=byId.get(id)!;return Object.freeze({index,id,operator:Object.freeze({id:n.signature.id,version:n.signature.version}),inputs:n.signature.inputs,outputs:n.signature.outputs,incoming:Object.freeze(incoming[index]),parameters:n.parameters,resources:n.resources});});
  const out=record(raw.outputs),keys=Object.keys(out).sort(compare);if(keys.length>IR_LIMITS.outputs)fail('LIMIT','too many outputs');
  const outputs=keys.map(id=>{const p=namedPort(out[id]);return Object.freeze({id:identifier(id),address:address(p.node,resolve(p,'outputs'))});});
  const ir:GraphIR=Object.freeze({irVersion:IR_VERSION,documentId,nodes:Object.freeze(loweredNodes),edges:Object.freeze(loweredEdges),outputs:Object.freeze(outputs),validation:'resolved-structure',compatibilityChecked:false,executable:false});
  loweredGraphs.add(ir);return ir;
}

/** B014: exact, nominal port compatibility. No implicit coercions or adapters. */
export type PortCompatibility = Readonly<{compatible:true;code:'EXACT'}> | Readonly<{compatible:false;code:'KIND_MISMATCH'|'VECTOR_SIZE_MISMATCH'}>;
export function comparePortTypes(source:PortType,target:PortType):PortCompatibility {
  const a=portType(source),b=portType(target);
  if(a.kind!==b.kind)return Object.freeze({compatible:false,code:'KIND_MISMATCH'});
  if(a.kind==='vector'&&b.kind==='vector'&&a.size!==b.size)return Object.freeze({compatible:false,code:'VECTOR_SIZE_MISMATCH'});
  return Object.freeze({compatible:true,code:'EXACT'});
}
export type PortDiagnostic = Readonly<{
  code:'REQUIRED_INPUT_MISSING';to:NamedPort;expected:PortType;
}> | Readonly<{
  code:'KIND_MISMATCH'|'VECTOR_SIZE_MISMATCH';from:NamedPort;to:NamedPort;actual:PortType;expected:PortType;
}>;
export type PortReport = Readonly<{documentId:string;compatible:boolean;diagnostics:readonly PortDiagnostic[]}>;
export type CompatibleGraphIR = Readonly<Omit<GraphIR,'validation'|'compatibilityChecked'> & {validation:'compatible-ports';compatibilityChecked:true}>;
function assertLowered(ir:GraphIR):void {if(!loweredGraphs.has(ir))fail('INVALID','expected structural IR produced by lowerGraph');}
const endpoint=(node:NodeIR,port:PortSignature):NamedPort=>Object.freeze({node:node.id,port:port.id});
/** Inspect every node, including disconnected nodes. Diagnostics ordered by node/port index. */
export function checkGraphPorts(ir:GraphIR):PortReport {
  assertLowered(ir);
  const diagnostics:PortDiagnostic[]=[];
  for(const node of ir.nodes){
    node.inputs.forEach((input,index)=>{
      const incoming=node.incoming[index],to=endpoint(node,input);
      if(incoming===null){if(input.required)diagnostics.push(Object.freeze({code:'REQUIRED_INPUT_MISSING',to,expected:input.type}));return;}
      const source=ir.nodes[incoming.node],output=source.outputs[incoming.port],match=comparePortTypes(output.type,input.type);
      if(!match.compatible)diagnostics.push(Object.freeze({code:match.code,from:endpoint(source,output),to,actual:output.type,expected:input.type}));
    });
  }
  return Object.freeze({documentId:ir.documentId,compatible:diagnostics.length===0,diagnostics:Object.freeze(diagnostics)});
}
export class PortCompatibilityError extends IRError {
  readonly report:PortReport;
  constructor(report:PortReport){super('PORT_COMPATIBILITY',`${report.diagnostics.length} incompatible or missing input(s)`);this.name='PortCompatibilityError';this.report=report;}
}
/** Strict boundary for later evaluator; compatibility alone never grants execution. */
export function requireCompatibleGraph(ir:GraphIR):CompatibleGraphIR {
  const report=checkGraphPorts(ir);
  if(!report.compatible)throw new PortCompatibilityError(report);
  return Object.freeze({...ir,validation:'compatible-ports',compatibilityChecked:true});
}
export type ConnectionCheck = Readonly<{allowed:boolean;code:'EXACT'|'KIND_MISMATCH'|'VECTOR_SIZE_MISMATCH'|'INPUT_OCCUPIED'|'CYCLE';from:NamedPort;to:NamedPort;actual:PortType;expected:PortType}>;
/** Non-mutating preflight for future drag-to-connect. No auto-replacement or conversion. */
export function checkConnection(ir:GraphIR,from:NamedPort,to:NamedPort):ConnectionCheck {
  assertLowered(ir);
  const a=namedPort(from),b=namedPort(to),source=ir.nodes.find(n=>n.id===a.node),target=ir.nodes.find(n=>n.id===b.node);
  if(!source||!target)return fail('UNKNOWN_NODE','connection endpoint node not found');
  const output=source.outputs.find(p=>p.id===a.port),inputIndex=target.inputs.findIndex(p=>p.id===b.port);
  if(!output||inputIndex<0)return fail('UNKNOWN_PORT','connection must join a declared output to a declared input');
  const input=target.inputs[inputIndex],match=comparePortTypes(output.type,input.type);
  const result=(code:ConnectionCheck['code']):ConnectionCheck=>Object.freeze({allowed:code==='EXACT',code,from:endpoint(source,output),to:endpoint(target,input),actual:output.type,expected:input.type});
  if(!match.compatible)return result(match.code);
  if(target.incoming[inputIndex]!==null)return result('INPUT_OCCUPIED');
  const adjacency=ir.nodes.map(()=>[] as number[]);
  for(const e of ir.edges)adjacency[e.from.node].push(e.to.node);
  const seen=new Set<number>(),pending=[target.index];
  while(pending.length){const n=pending.pop()!;if(n===source.index)return result('CYCLE');if(seen.has(n))continue;seen.add(n);for(const next of adjacency[n])pending.push(next);}
  return result('EXACT');
}
