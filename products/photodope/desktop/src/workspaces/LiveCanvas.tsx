import {useEffect,useRef} from 'react';
import {compileLayerGraph} from '../core/canvas-layers';
import {presentCanvasFrame} from '../core/canvas-surface';
import type {CanvasSurfaceSession} from '../core/canvas-surface';
export function LiveCanvas({surface,onStatus,renderKey}:{surface:CanvasSurfaceSession;renderKey:string;onStatus:(status:string)=>void}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    try{const {graph,request}=compileLayerGraph(renderKey);const frame=surface.render(graph,request);if(!ref.current)return;presentCanvasFrame(ref.current,frame);onStatus(`LIVE GRAPH · CPU · ${frame.region.width} × ${frame.region.height}`);}
    catch(error){onStatus(`RENDER ERROR · ${error instanceof Error?error.message:String(error)}`);}
  },[surface,onStatus,renderKey]);
  return <canvas ref={ref} className="live-graph-canvas" aria-label="CPU graph canvas"/>;
}
