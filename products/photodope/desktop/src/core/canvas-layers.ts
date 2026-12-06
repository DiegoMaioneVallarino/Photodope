/** B039 product-only layer binding. The kernel sees ordinary image nodes.
 * UI stack order is top-first. Layer sources are independent, premultiplied
 * images. Blank layers have no graph cost. The reference artwork is not a source. */
import {decodeDocument,encodeDocument} from '@graphics/graph-document';
import type {Node,Edge,PortRef} from '@graphics/graph-document';
import {canvasDemoGraph} from './canvas-surface.ts';
import type {Layer} from './contracts.ts';
const sources=Object.freeze({ribbon:3,swirl:2,strokes:1} as const);
type StrokeLayer=keyof typeof sources;
const isStroke=(id:string):id is StrokeLayer=>Object.hasOwn(sources,id);
export type LayerBinding=Readonly<{id:string;kind:'stroke'|'background'|'empty';visible:boolean}>;
export function describeLayers(layers:readonly Pick<Layer,'id'|'visible'>[]):readonly LayerBinding[]{
  if(!Array.isArray(layers))throw new TypeError('expected layer stack');
  const seen=new Set<string>();
  const result=Array.from(layers,l=>{
    if(!l||typeof l.id!=='string'||typeof l.visible!=='boolean'||seen.has(l.id)||!(isStroke(l.id)||l.id==='base'||/^layer-[1-9][0-9]*$/.test(l.id)))throw new RangeError('invalid layer binding');
    seen.add(l.id);return Object.freeze({id:l.id,kind:isStroke(l.id)?'stroke' as const:l.id==='base'?'background' as const:'empty' as const,visible:l.visible});
  });
  if(!['ribbon','swirl','strokes','base'].every(id=>seen.has(id))||result.at(-1)?.id!=='base')throw new RangeError('missing source or base not bottommost');
  return Object.freeze(result);
}
/** Selection, labels, hue and empty layers are deliberately not render inputs. */
export function layerRenderKey(layers:readonly Pick<Layer,'id'|'visible'>[]):string{
  return describeLayers(layers).filter(l=>l.visible&&l.kind!=='empty').map(l=>l.id).join(',');
}
const port=(node:string):PortRef=>({node,port:'image'});
const link=(node:string,target:string,input:string):Edge=>({from:port(node),to:{node:target,port:input}});
/** Compile a canonical render key, with no UI or document-history dependency. */
export function compileLayerGraph(key:string){
  const visible=key===''?[]:key.split(',');
  if(visible.length>4||new Set(visible).size!==visible.length||visible.some(id=>!isStroke(id)&&id!=='base')||(visible.includes('base')&&visible.at(-1)!=='base'))throw new RangeError('invalid layer render key');
  const demo=canvasDemoGraph(),source=decodeDocument(demo.graph);
  const nodes:Node[]=[...source.nodes,{id:'layer-clear',operator:'cpu.solid',version:1,parameters:{color:'layer-clear-color'},resources:{}}];
  const parameters=[...source.parameters,{id:'layer-clear-color',type:{kind:'vector',size:4},source:{kind:'constant',value:[0,0,0,0]}}];
  const edges:Edge[]=source.edges.map(e=>/^stroke-[123]-0$/.test(e.to.node)?link('layer-clear',e.to.node,'background'):e);
  const outputs:Record<string,PortRef>={base:port('paper')};
  for(const id of Object.keys(sources) as StrokeLayer[]){
    const prefix=`stroke-${sources[id]}-`,branch=source.nodes.filter(n=>n.id.startsWith(prefix));
    outputs[id]=port(branch.at(-1)!.id);
  }
  let last=visible.includes('base')?'paper':'layer-clear';
  for(const id of [...visible].reverse()){
    if(!isStroke(id))continue;
    const mix=`layer-over-${id}`;
    nodes.push({id:mix,operator:'cpu.over',version:1,parameters:{},resources:{}});
    edges.push(link(last,mix,'background'),link(outputs[id].node,mix,'foreground'));last=mix;
  }
  outputs.main=port(last);
  const clock={...source.temporal.clock,id:'canvas-layers'};
  const graph=encodeDocument({...source,id:clock.id,temporal:{...source.temporal,clock},nodes,parameters,edges,outputs,extensions:{...source.extensions,'photodope.layer-composition':{version:1,visible,order:'top-first',sources}}});
  const q=JSON.parse(demo.request);
  const request=JSON.stringify({...q,node:last,request:{...q.request,time:{...q.request.time,clock}}});
  return Object.freeze({graph,request});
}
export function compileCanvasLayers(layers:readonly Pick<Layer,'id'|'visible'>[]){return compileLayerGraph(layerRenderKey(layers));}
