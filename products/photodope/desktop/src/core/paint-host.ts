/** Experimental product host. No DOM or UI dependency; every commit lowers to
 * the shared graph format and is evaluated before publishing the new document. */
import {SharedRenderSession} from '@graphics/headless';
import {encodeDocument} from '@graphics/graph-document';
import {toSrgb8} from '@graphics/pixel-core';
export const PAINT_LIMITS=Object.freeze({width:320,height:192,segments:48,history:48});
export type Point=Readonly<{x:number;y:number;pressure:number}>;
export type Brush=Readonly<{size:number;color:readonly [number,number,number,number]}>;
export type Stroke=Readonly<{id:number;brush:Brush;points:readonly Point[]}>;
export type PaintDocument=Readonly<{version:1;strokes:readonly Stroke[]}>;
const region=Object.freeze({x:0,y:0,width:PAINT_LIMITS.width,height:PAINT_LIMITS.height});
const clock={kind:'document',id:'paint-host'};
const zero={numerator:'0',denominator:'1'},one={numerator:'1',denominator:'1'};
const bounded=(n:number,lo:number,hi:number)=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi;
function point(p:Point):Point{if(!p||!bounded(p.x,0,region.width)||!bounded(p.y,0,region.height)||!bounded(p.pressure,0,1))throw new RangeError('invalid pointer sample');return Object.freeze({x:p.x,y:p.y,pressure:p.pressure});}
function brush(b:Brush):Brush{if(!b||!bounded(b.size,2,40)||!Array.isArray(b.color)||b.color.length!==4||Array.from(b.color).some(n=>!bounded(n,0,1)))throw new RangeError('invalid brush');return Object.freeze({size:b.size,color:Object.freeze([...b.color]) as Brush['color']});}
const count=(s:Stroke)=>Math.max(1,s.points.length-1);
const total=(d:PaintDocument)=>d.strokes.reduce((n,s)=>n+count(s),0);
const doc=(strokes:readonly Stroke[]):PaintDocument=>Object.freeze({version:1,strokes:Object.freeze([...strokes])});
const radius=(b:Brush,p:Point)=>b.size*.5*(.2+.8*p.pressure);
export function paintGraph(d:PaintDocument){
  if(d.version!==1||!Array.isArray(d.strokes)||d.strokes.length>PAINT_LIMITS.segments)throw new RangeError('invalid paint document');
  const parameters:unknown[]=[],nodes:unknown[]=[],edges:unknown[]=[],ids=new Set<number>();
  const param=(id:string,value:readonly number[])=>{parameters.push({id,type:{kind:'vector',size:value.length},source:{kind:'constant',value}});return id;};
  nodes.push({id:'paper',operator:'cpu.solid',version:1,parameters:{color:param('paper-color',[.025,.032,.05,1])},resources:{}});
  let last='paper',segments=0;
  for(const s of d.strokes){
    if(!Number.isSafeInteger(s.id)||s.id<1||ids.has(s.id)||!Array.isArray(s.points)||!s.points.length||s.points.length>PAINT_LIMITS.segments+1)throw new RangeError('invalid stroke');ids.add(s.id);
    const b=brush(s.brush),points=Array.from(s.points,point);segments+=count(s);if(segments>PAINT_LIMITS.segments)throw new RangeError('segment budget exceeded');
    for(let i=0;i<count(s);i++){
      const a=points[i],z=points[Math.min(i+1,points.length-1)],id=`stroke-${s.id}-${i}`;
      nodes.push({id,operator:'stroke.segment',version:1,parameters:{endpoints:param(id+'-ends',[a.x,a.y,z.x,z.y]),radii:param(id+'-radii',[radius(b,a),radius(b,z)]),color:param(id+'-color',b.color)},resources:{}});
      edges.push({from:{node:last,port:'image'},to:{node:id,port:'background'}});last=id;
    }
  }
  const graph=encodeDocument({format:'graphics.graph',version:1,id:clock.id,spatial:{...region,unit:'pixel'},temporal:{clock,start:zero,end:one},parameters,nodes,edges,resources:[],outputs:{main:{node:last,port:'image'}},metadata:{},extensions:{'photodope.paint':d}});
  const request=JSON.stringify({node:last,port:'image',request:{region,time:{clock,seconds:zero},scale:one,quality:'final',workingColor:'linear-srgb'}});
  return Object.freeze({graph,request});
}
export class PaintHost {
  readonly #session=new SharedRenderSession();
  #document=doc([]);#past:PaintDocument[]=[];#future:PaintDocument[]=[];#draft:Stroke|null=null;#next=1;
  get document(){return this.#document;}
  get draft(){return this.#draft;}
  get canUndo(){return this.#past.length>0&&!this.#draft;}
  get canRedo(){return this.#future.length>0&&!this.#draft;}
  get segments(){return total(this.#document);}
  begin(p:Point,b:Brush){if(this.#draft)throw new Error('stroke already active');if(this.segments>=PAINT_LIMITS.segments)throw new RangeError('segment budget exceeded');this.#draft=Object.freeze({id:this.#next,brush:brush(b),points:Object.freeze([point(p)])});return this.#draft;}
  append(raw:Point){const s=this.#draft;if(!s)throw new Error('no active stroke');const p=point(raw),last=s.points[s.points.length-1];if(p.x===last.x&&p.y===last.y&&p.pressure===last.pressure)return s;
    if(this.segments+s.points.length>PAINT_LIMITS.segments)throw new RangeError('segment budget exceeded');this.#draft=Object.freeze({...s,points:Object.freeze([...s.points,p])});return this.#draft;}
  cancel(){this.#draft=null;}
  #evaluate(d:PaintDocument){const {graph,request}=paintGraph(d),r=this.#session.render(graph,request);return Object.freeze({...r,rgba:toSrgb8(r.root,r.region),graph,request});}
  /** Evaluate an exchanged graph without changing the product document or history. */
  renderShared(text:string){return this.#session.exchange(text);}
  render(){return this.#evaluate(this.#document);}
  commit(){if(!this.#draft)throw new Error('no active stroke');const next=doc([...this.#document.strokes,this.#draft]),frame=this.#evaluate(next);this.#past.push(this.#document);this.#past=this.#past.slice(-PAINT_LIMITS.history);this.#document=next;this.#future=[];this.#draft=null;this.#next++;return frame;}
  undo(){if(!this.canUndo)throw new Error('undo unavailable');const next=this.#past[this.#past.length-1],frame=this.#evaluate(next);this.#future.push(this.#document);this.#past.pop();this.#document=next;return frame;}
  redo(){if(!this.canRedo)throw new Error('redo unavailable');const next=this.#future[this.#future.length-1],frame=this.#evaluate(next);this.#past.push(this.#document);this.#future.pop();this.#document=next;return frame;}
}
