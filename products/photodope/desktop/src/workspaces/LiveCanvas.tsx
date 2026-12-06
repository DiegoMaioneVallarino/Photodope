import {useEffect,useRef} from 'react';
import {presentCanvasFrame} from '../core/canvas-surface';
import type {CanvasSurfaceSession} from '../core/canvas-surface';
export function LiveCanvas({surface,zoom,onStatus}:{surface:CanvasSurfaceSession;zoom:number;onStatus:(status:string)=>void}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    try{const frame=surface.renderDemo();if(!ref.current)return;presentCanvasFrame(ref.current,frame);onStatus(`LIVE GRAPH · CPU · ${frame.region.width} × ${frame.region.height}`);}
    catch(error){onStatus(`RENDER ERROR · ${error instanceof Error?error.message:String(error)}`);}
  },[surface,onStatus]);
  return <canvas ref={ref} className="live-graph-canvas" aria-label="CPU graph canvas" style={{transform:`scale(${zoom/100})`}}/>;
}
