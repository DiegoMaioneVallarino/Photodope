/** B056: deterministic, product-neutral lowering of a recorded gesture to an editable image graph. */
import {validateTipTexture,TEXTURE_KINDS} from '@graphics/strokes';
import {encodeDocument,snapshotJson} from '@graphics/graph-document';
import {validateInputTrace} from '@graphics/physical-input/telemetry';
import {planDeposits} from '@graphics/physical-input/deposition';
import type {PipelineSettings} from '@graphics/physical-input/pipeline';
export const STROKE_GRAPH_LIMITS=Object.freeze({deposits:48,pixels:65536,dimension:512});
export const STROKE_SOURCE_KEY='graphics.parametric-stroke';
function object(raw:unknown,keys:string[]):Record<string,unknown>{
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==keys.length||keys.some(k=>!Object.hasOwn(raw,k)))throw new RangeError('Invalid stroke source fields');
  return raw as Record<string,unknown>;
}
function num(v:unknown,lo:number,hi:number):number{if(typeof v!=='number'||!Number.isFinite(v)||v<lo||v>hi)throw new RangeError('Invalid stroke source number');return v;}
function integer(v:unknown,lo:number,hi:number):number{const n=num(v,lo,hi);if(!Number.isSafeInteger(n))throw new RangeError('Expected integer');return n;}
function rgba(v:unknown){if(!Array.isArray(v)||v.length!==4)throw new RangeError('Expected RGBA');return Object.freeze(v.map(n=>num(n,0,1)));}
export function compileParametricStroke(raw:unknown){
  const snapshot=snapshotJson(raw);
  const hasScatter=!!snapshot&&typeof snapshot==='object'&&Object.hasOwn(snapshot,'scatter');
  const hasTexture=!!snapshot&&typeof snapshot==='object'&&Object.hasOwn(snapshot,'texture');
  const s=object(snapshot,['format','version','id','trace','brush','settings','style','region',...(hasScatter?['scatter']:[]),...(hasTexture?['texture']:[])]);
  if(s.format!==STROKE_SOURCE_KEY||s.version!==1||typeof s.id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(s.id))throw new RangeError('Invalid stroke source version or id');
  const r=object(s.region,['x','y','width','height']),region=Object.freeze({x:integer(r.x,-1000000,1000000),y:integer(r.y,-1000000,1000000),width:integer(r.width,1,STROKE_GRAPH_LIMITS.dimension),height:integer(r.height,1,STROKE_GRAPH_LIMITS.dimension)});
  if(region.width*region.height>STROKE_GRAPH_LIMITS.pixels)throw new RangeError('Stroke pixel budget exceeded');
  const hasFlow=!!s.style&&typeof s.style==='object'&&Object.hasOwn(s.style,'flow');
  const a=object(s.style,hasFlow?['color','background','hardness','flow','strokeOpacity']:['color','background','hardness']),style=Object.freeze({color:rgba(a.color),background:rgba(a.background),hardness:num(a.hardness,0,1),...(hasFlow?{flow:num(a.flow,0,1),strokeOpacity:num(a.strokeOpacity,0,1)}:{})});
  const texture=hasTexture?validateTipTexture(s.texture):undefined;
  const trace=validateInputTrace(s.trace);
  if(trace.state!=='ended')throw new RangeError('Only completed strokes can be compiled');
  const settings=object(s.settings,['version','pressure','stabilization','spacing']) as unknown as PipelineSettings;
  const plan=planDeposits(trace,s.brush,settings,hasScatter?s.scatter:undefined);
  if(!plan.deposits.length||plan.deposits.length>STROKE_GRAPH_LIMITS.deposits)throw new RangeError('Stroke deposit budget exceeded');
  const source=Object.freeze({format:STROKE_SOURCE_KEY,version:1 as const,id:s.id,trace,brush:plan.brush,settings:plan.settings,style,region,...(plan.scatter?{scatter:plan.scatter}:{}),...(texture?{texture}:{})});
  const parameters:unknown[]=[],nodes:unknown[]=[],edges:unknown[]=[];
  const param=(id:string,value:number|readonly number[])=>{parameters.push({id,type:typeof value==='number'?{kind:'number'}:{kind:'vector',size:value.length},source:{kind:'constant',value}});return id;};
  nodes.push({id:'paper',operator:'cpu.solid',version:1,parameters:{color:param('paper-color',style.background)},resources:{}});
  let last='paper';
  if(hasFlow){nodes.push({id:'clear',operator:'cpu.solid',version:1,parameters:{color:param('clear-color',[0,0,0,0])},resources:{}});last='clear';}
  const textureParam=texture?param('tip-texture',[TEXTURE_KINDS.indexOf(texture.kind),texture.frequency,texture.amount,texture.seed]):undefined;
  for(const d of plan.deposits){
    const id=`tip-${d.index}`;
    // CSS-local units map 1:1 to document pixels, translated by document origin. No clamping or anisotropic scaling.
    if(Math.abs(region.x+d.x)>1e7||Math.abs(region.y+d.y)>1e7)throw new RangeError('Tip position exceeds rasterizer limits');
    nodes.push({id,operator:texture?'stroke.textured-tip':'stroke.tip',version:1,parameters:{geometry:param(id+'-geometry',[region.x+d.x,region.y+d.y,d.rx,d.ry]),angle:param(id+'-angle',d.angle),hardness:param(id+'-hardness',style.hardness),color:param(id+'-color',[...style.color.slice(0,3),style.color[3]!*d.opacity*(style.flow??1)]),...(textureParam?{texture:textureParam}:{})},resources:{}});
    edges.push({from:{node:last,port:'image'},to:{node:id,port:'background'}});last=id;
  }
  if(hasFlow){nodes.push({id:'finish',operator:'stroke.finish',version:1,parameters:{opacity:param('stroke-opacity',style.strokeOpacity!)},resources:{}});edges.push({from:{node:'paper',port:'image'},to:{node:'finish',port:'background'}},{from:{node:last,port:'image'},to:{node:'finish',port:'stroke'}});last='finish';}
  const clock={kind:'document',id:s.id},zero={numerator:'0',denominator:'1'},one={numerator:'1',denominator:'1'};
  const graph=encodeDocument({format:'graphics.graph',version:1,id:s.id,spatial:{...region,unit:'pixel'},temporal:{clock,start:zero,end:one},parameters,nodes,edges,resources:[],outputs:{main:{node:last,port:'image'}},metadata:{},extensions:{[STROKE_SOURCE_KEY]:source}});
  const request=JSON.stringify({node:last,port:'image',request:{region,time:{clock,seconds:zero},scale:one,quality:'final',workingColor:'linear-srgb'}});
  return Object.freeze({source,plan,graph,request});
}
