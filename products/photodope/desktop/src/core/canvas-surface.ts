/** B037: product-owned presentation adapter. The graph remains the source of truth;
 * CSS zoom and the display backing store never change document pixels. */
import {SharedRenderSession} from '@graphics/headless';
import {toSrgb8} from '@graphics/pixel-core';
import {paintGraph} from './paint-host.ts';
import type {PaintDocument,Brush,Point} from './paint-host.ts';

const stroke=(id:number,size:number,color:Brush['color'],samples:readonly (readonly [number,number,number])[])=>({id,brush:{size,color},points:samples.map(([x,y,pressure]):Point=>({x,y,pressure}))});
export function canvasDemoGraph(){
  const document:PaintDocument={version:1,strokes:[
    stroke(1,27,[.035,.13,.48,.95],[[15,134,.3],[45,90,.7],[78,48,1],[115,43,.9],[150,76,.8],[184,112,.75],[218,116,.65],[253,75,.45],[303,35,.2]]),
    stroke(2,17,[.08,.38,.85,.95],[[18,142,.25],[55,119,.6],[92,76,.9],[132,61,1],[173,91,.8],[212,132,.7],[256,124,.5],[303,83,.2]]),
    stroke(3,7,[.48,.77,1,.9],[[24,152,.25],[67,139,.65],[108,108,.85],[147,94,1],[187,113,.75],[231,145,.55],[287,133,.2]])
  ]};
  return paintGraph(document);
}
export class CanvasSurfaceSession {
  readonly #session=new SharedRenderSession();
  render(graph:string,request:string){
    const result=this.#session.render(graph,request);
    return Object.freeze({region:result.region,rgba:toSrgb8(result.root,result.region),statistics:result.statistics,format:'rgba8-srgb-straight' as const});
  }
  renderDemo(){const {graph,request}=canvasDemoGraph();return this.render(graph,request);}
  reset(){this.#session.reset();}
}
export type CanvasFrame=ReturnType<CanvasSurfaceSession['render']>;
/** No devicePixelRatio or viewport scaling here: one backing pixel per document sample. */
export function presentCanvasFrame(canvas:HTMLCanvasElement,frame:CanvasFrame){
  const {width,height}=frame.region;
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>524288||frame.format!=='rgba8-srgb-straight'||!(frame.rgba instanceof Uint8Array)||frame.rgba.byteLength!==width*height*4)throw new RangeError('invalid canvas frame');
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas2D unavailable');
  const image=ctx.createImageData(width,height);image.data.set(frame.rgba);
  if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
  ctx.putImageData(image,0,0);
}
