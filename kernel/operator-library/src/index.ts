/** B031: immutable host-owned executable package composition. Data catalogs
 * never load code. This first library supports pure synchronous CPU handlers. */
import {OperatorCatalog} from '@graphics/graph-ir';
import {ContractCatalog,requiredInputs,rect} from '@graphics/operator-contracts';
import type {ArtifactEvaluator,EvaluationTask} from '@graphics/incremental-engine';
export type OperatorEntry=Readonly<{signature:unknown;contract:unknown;evaluate:ArtifactEvaluator}>;
export type OperatorPackage=Readonly<{id:string;revision:string;operators:readonly OperatorEntry[]}>;
export const LIBRARY_LIMITS=Object.freeze({packages:128,operators:4096});
export class OperatorLibraryError extends Error{readonly code='OPERATOR_LIBRARY';constructor(message:string){super(message);this.name='OperatorLibraryError';}}
const fail=(message:string):never=>{throw new OperatorLibraryError(message);};
const key=(id:string,version:number)=>`${id}@${version}`;
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const identifier=(v:unknown)=>typeof v==='string'&&/^[a-z][a-z0-9.-]{0,127}$(?![\s\S])/.test(v);
const revision=(v:unknown)=>typeof v==='string'&&v.length<=64&&/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$(?![\s\S])/.test(v);
export class OperatorLibrary {
  readonly #catalog:ContractCatalog;
  readonly #handlers=new Map<string,ArtifactEvaluator>();
  readonly signaturesJson:string;
  readonly contractsJson:string;
  readonly operators:readonly string[];
  readonly packages:readonly Readonly<{id:string;revision:string;operators:readonly string[]}>[];
  constructor(packages:readonly OperatorPackage[]){
    if(!Array.isArray(packages)||!packages.length||packages.length>LIBRARY_LIMITS.packages)fail('invalid package count');
    const ids=new Set<string>(),signatures:unknown[]=[],contracts:unknown[]=[],metadata=[];
    for(const p of packages){
      if(!p||!identifier(p.id)||!revision(p.revision)||ids.has(p.id))fail('invalid or duplicate package identity');
      ids.add(p.id);
      if(!Array.isArray(p.operators)||!p.operators.length||p.operators.length+signatures.length>LIBRARY_LIMITS.operators)fail('invalid operator count');
      const names=[];
      for(const entry of p.operators){
        if(!entry||typeof entry.evaluate!=='function')fail('trusted handler required');
        const sig=new OperatorCatalog([entry.signature]),s=sig.signatures[0],c=new ContractCatalog({version:1,operators:[entry.contract]},sig).get(s.id,s.version),name=key(s.id,s.version);
        if(c.determinism!=='pure'||!c.backends.includes('cpu'))fail('only pure CPU implementations supported');
        if(this.#handlers.has(name))fail(`duplicate operator ${name}`);
        signatures.push(s);contracts.push(c);names.push(name);this.#handlers.set(name,entry.evaluate);
      }
      metadata.push(Object.freeze({id:p.id,revision:p.revision,operators:Object.freeze(names)}));
    }
    const sig=new OperatorCatalog(signatures);this.#catalog=new ContractCatalog({version:1,operators:contracts},sig);
    this.signaturesJson=JSON.stringify(sig.signatures);this.contractsJson=JSON.stringify({version:1,operators:this.#catalog.contracts});
    this.operators=Object.freeze([...this.#handlers.keys()]);this.packages=Object.freeze(metadata);Object.freeze(this);
  }
  /** A session captures a library for its lifetime; changing packages requires
   * a new session. Handlers are trusted code, not sandboxed extensions. */
  evaluate(task:EvaluationTask):Uint8Array{
    const {id,version}=task.plan.operator,handler=this.#handlers.get(key(id,version));
    if(!handler)return fail('unsupported CPU operator');
    if(task.backend&&task.backend.kind!=='cpu')fail('CPU library cannot execute a GPU route');
    if(!equal(task.contract,this.#catalog.get(id,version))||!equal(task.signature,this.#catalog.signature(id,version)))fail('CPU catalog mismatch');
    const active=[...new Set(task.plan.inputs.map(i=>i.port))];
    const expected=requiredInputs(this.#catalog,task.plan.operator,task.port,task.plan.request,task.domain,task.plan.parameters,Object.fromEntries(task.plan.resources.map(r=>[r.slot,r.hash])),active);
    if(!equal(expected,task.plan))fail('CPU plan mismatch');
    if(task.inputs.length!==expected.inputs.length)fail('input count mismatch');
    for(const [n,e] of expected.inputs.entries()){
      const i=task.inputs[n],a=rect(i.produced.region),b=e.request.region;
      if(i.port!==e.port||!equal(i.requested,e.request)||!equal({...i.produced,region:b},e.request)||a.x>b.x||a.y>b.y||a.x+a.width<b.x+b.width||a.y+a.height<b.y+b.height)fail('input request mismatch');
    }
    const bytes=handler(task);
    if(!(bytes instanceof Uint8Array)||BigInt(bytes.byteLength)!==BigInt(expected.memory.outputBytes))fail('invalid operator output length');
    return bytes;
  }
}
