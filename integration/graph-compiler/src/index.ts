/** The adapter is the only layer that knows both the open document and kernel IR. */
import {decodeDocument,validateDocument,snapshotJson} from '@graphics/graph-document';
import type {GraphDocument} from '@graphics/graph-document';
import {lowerGraph,OperatorCatalog} from '@graphics/graph-ir';
import type {GraphIR} from '@graphics/graph-ir';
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
