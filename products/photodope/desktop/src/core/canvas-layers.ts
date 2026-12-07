/** B039 product-only layer binding. The kernel sees ordinary image nodes.
 * UI stack order is top-first. Layer sources are independent, premultiplied
 * images. Blank layers have no graph cost. The reference artwork is not a source. */
import {decodeDocument,encodeDocument} from '@graphics/graph-document';
import type {Node,Edge,PortRef} from '@graphics/graph-document';
import {canvasDemoGraph} from './canvas-surface.ts';
import type {Layer} from './contracts.ts';
import {validateTransform,IDENTITY_TRANSFORM,isIdentity} from './layer-transform.ts';
import type {LayerTransform} from './layer-transform.ts';
const sources=Object.freeze({ribbon:3,swirl:2,strokes:1} as const);
type StrokeLayer=keyof typeof sources;
const isStroke=(id:string):id is StrokeLayer=>Object.hasOwn(sources,id);
import {MAX_LAYERS} from './contracts.ts';
export {MAX_LAYERS};
export type LayerInput=Pick<Layer,'id'|'visible'|'source'|'opacity'|'transform'>;
export type LayerBinding=Readonly<{id:string;kind:'stroke'|'background'|'empty';visible:boolean;source:StrokeLayer|'base'|null;opacity:number;transform?:LayerTransform}>;
const isNew=(id:string)=>/^layer-[1-9][0-9]{0,14}$/.test(id);
export function describeLayers(layers:readonly LayerInput[]):readonly LayerBinding[]{
  if(!Array.isArray(layers)||layers.length<1||layers.length>MAX_LAYERS)throw new TypeError('invalid layer stack size');
  const seen=new Set<string>();
  const result=Array.from(layers,l=>{
    if(!l||typeof l.id!=='string'||typeof l.visible!=='boolean'||seen.has(l.id)||!(isStroke(l.id)||l.id==='base'||isNew(l.id)))throw new RangeError('invalid layer binding');
    if(l.source!==undefined&&(!isNew(l.id)||!isStroke(l.source)))throw new RangeError('invalid layer source');
    const opacity=l.opacity===undefined?100:l.opacity;
    if(!Number.isInteger(opacity)||opacity<0||opacity>100)throw new RangeError('invalid layer opacity');
    const source=isStroke(l.id)?l.id:l.id==='base'?'base':l.source??null;
    const transform=l.transform===undefined?IDENTITY_TRANSFORM:validateTransform(l.transform);
    if(l.id==='base'&&!isIdentity(transform))throw new RangeError('base transform protected');
    seen.add(l.id);return Object.freeze({id:l.id,kind:source==='base'?'background' as const:source?'stroke' as const:'empty' as const,visible:l.visible,source,opacity,...(!isIdentity(transform)?{transform}:{})});
  });
  if(result.at(-1)?.id!=='base')throw new RangeError('base not bottommost');
  return Object.freeze(result);
}
/** Selection, labels, empty and fully transparent layers are not render inputs. */
const token=(l:LayerBinding)=>l.transform?`${l.id}:${l.source}:${l.opacity}:${l.transform.x}:${l.transform.y}:${l.transform.rotation}:${l.transform.scale}`:l.id===l.source&&l.opacity===100?l.id:`${l.id}:${l.source}:${l.opacity}`;
export function layerRenderKey(layers:readonly LayerInput[]):string{
  return describeLayers(layers).filter(l=>l.visible&&l.source&&l.opacity>0).map(token).join(',');
}
function parseKey(key:string):readonly LayerBinding[]{
  if(typeof key!=='string'||key.length>4096)throw new RangeError('invalid layer render key');
  const items=key===''?[]:key.split(',');
  const raw:LayerInput[]=items.map(t=>{const parts=t.split(':');if(parts.length===1){if(!isStroke(t)&&t!=='base')throw new RangeError('invalid layer token');return {id:t,visible:true};}const [id,source,op]=parts;if(![3,7].includes(parts.length)||!(/^(?:[1-9][0-9]?|100)$/.test(op))||!(isStroke(source)||source==='base')||(isNew(id)?source==='base':id!==source))throw new RangeError('invalid layer token');return {id,visible:true,opacity:Number(op),...(parts.length===7?{transform:validateTransform({x:Number(parts[3]),y:Number(parts[4]),rotation:Number(parts[5]),scale:Number(parts[6])})}:{}),...(isNew(id)?{source:source as StrokeLayer}:{})};});
  const hasBase=raw.some(l=>l.id==='base');
  const bindings=describeLayers(hasBase?raw:[...raw,{id:'base',visible:false}]);
  const visible=bindings.filter(l=>l.visible);
  if(visible.map(token).join(',')!==key)throw new RangeError('noncanonical layer key');
  return visible;
}
const port=(node:string):PortRef=>({node,port:'image'});
const link=(node:string,target:string,input:string):Edge=>({from:port(node),to:{node:target,port:input}});
/** Compile a canonical render key, with no UI or document-history dependency. */
export function compileLayerGraph(key:string){
  const bindings=parseKey(key),visible=bindings.map(l=>l.id);
  const demo=canvasDemoGraph(),source=decodeDocument(demo.graph);
  const nodes:Node[]=[...source.nodes,{id:'layer-clear',operator:'cpu.solid',version:1,parameters:{color:'layer-clear-color'},resources:{}}];
  const parameters=[...source.parameters,{id:'layer-clear-color',type:{kind:'vector',size:4},source:{kind:'constant',value:[0,0,0,0]}}];
  const edges:Edge[]=source.edges.map(e=>/^stroke-[123]-0$/.test(e.to.node)?link('layer-clear',e.to.node,'background'):e);
  const outputs:Record<string,PortRef>={base:port('paper')};
  for(const id of Object.keys(sources) as StrokeLayer[]){
    const prefix=`stroke-${sources[id]}-`,branch=source.nodes.filter(n=>n.id.startsWith(prefix));
    outputs[id]=port(branch.at(-1)!.id);
  }
  let last='layer-clear';
  for(const l of [...bindings].reverse()){
    const id=l.id;let foreground=outputs[l.source!].node;
    if(l.transform){const op=`layer-transform-${id}`,param=`layer-affine-${id}`,alpha=`layer-alpha-${id}`;const t=l.transform;
      nodes.push({id:op,operator:'composite.affine',version:1,parameters:{transform:param,opacity:alpha},resources:{}});
      parameters.push({id:param,type:{kind:'vector',size:4},source:{kind:'constant',value:[t.x,t.y,t.rotation,t.scale/100]}},{id:alpha,type:{kind:'number'},source:{kind:'constant',value:l.opacity/100}});
      edges.push(link(foreground,op,'image'));foreground=op;
    }else if(l.opacity!==100){const op=`layer-opacity-${id}`,param=`layer-alpha-${id}`;nodes.push({id:op,operator:'composite.opacity',version:1,parameters:{opacity:param},resources:{}});parameters.push({id:param,type:{kind:'number'},source:{kind:'constant',value:l.opacity/100}});edges.push(link(foreground,op,'image'));foreground=op;}
    if(id==='base'){last=foreground;continue;}
    const mix=`layer-over-${id}`;
    nodes.push({id:mix,operator:'cpu.over',version:1,parameters:{},resources:{}});
    edges.push(link(last,mix,'background'),link(foreground,mix,'foreground'));last=mix;
  }
  outputs.main=port(last);
  const clock={...source.temporal.clock,id:'canvas-layers'};
  const graph=encodeDocument({...source,id:clock.id,temporal:{...source.temporal,clock},nodes,parameters,edges,outputs,extensions:{...source.extensions,'photodope.layer-composition':{version:1,visible,order:'top-first',sources,...(key.includes(':')?{bindings}: {})}}});
  const q=JSON.parse(demo.request);
  const request=JSON.stringify({...q,node:last,request:{...q.request,time:{...q.request.time,clock}}});
  return Object.freeze({graph,request});
}
export function compileCanvasLayers(layers:readonly LayerInput[]){return compileLayerGraph(layerRenderKey(layers));}
