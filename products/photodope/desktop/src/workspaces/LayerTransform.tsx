import {useEffect,useRef,useState} from 'react';
import type {PointerEvent,KeyboardEvent} from 'react';
import {gestureTransform,IDENTITY_TRANSFORM} from '../core/layer-transform';
import type {LayerTransform,TransformGesture,TransformPoint} from '../core/layer-transform';
const pivot={x:160,y:96};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** Draft geometry only; commit a single semantic operation on release. */
export function LayerTransformOverlay({value,revision,onCommit}:{value:LayerTransform;revision:number;onCommit:(t:LayerTransform)=>void}){
 const svg=useRef<SVGSVGElement>(null),gesture=useRef<{id:number;kind:TransformGesture;start:TransformPoint;base:LayerTransform}|null>(null),[draft,setDraft]=useState<LayerTransform|null>(null);
 const t=draft??value;
 function local(e:{clientX:number;clientY:number}){const m=svg.current?.getScreenCTM();if(!m)return null;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());return {x:p.x,y:p.y};}
 function cancel(){const g=gesture.current;gesture.current=null;setDraft(null);if(g&&svg.current?.hasPointerCapture(g.id))svg.current.releasePointerCapture(g.id);}
 useEffect(cancel,[revision]);
 useEffect(()=>{window.addEventListener('blur',cancel);return()=>window.removeEventListener('blur',cancel);},[]);
 function begin(e:PointerEvent<SVGElement>,kind:TransformGesture){if(e.button!==0||e.pointerType==='touch'||gesture.current)return;const p=local(e);if(!p)return;e.stopPropagation();e.preventDefault();(e.currentTarget as SVGElement).focus();svg.current!.setPointerCapture(e.pointerId);gesture.current={id:e.pointerId,kind,start:p,base:value};setDraft(value);}
 function move(e:PointerEvent<SVGSVGElement>){const g=gesture.current;if(!g||g.id!==e.pointerId)return;e.stopPropagation();const p=local(e);if(p)setDraft(gestureTransform(g.base,g.kind,g.start,p,pivot));}
 function finish(e:PointerEvent<SVGSVGElement>){const g=gesture.current;if(!g||g.id!==e.pointerId)return;e.stopPropagation();const p=local(e);cancel();if(p)onCommit(gestureTransform(g.base,g.kind,g.start,p,pivot));}
 function key(e:KeyboardEvent<SVGElement>,kind:TransformGesture){if(e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==='Escape'){cancel();e.stopPropagation();return;}const d=e.shiftKey?10:1;let n:LayerTransform|undefined;if(kind==='move'){const delta:Record<string,number[]>={ArrowLeft:[-d,0],ArrowRight:[d,0],ArrowUp:[0,-d],ArrowDown:[0,d]};const a=delta[e.key];if(a)n={...value,x:clamp(value.x+a[0],-640,640),y:clamp(value.y+a[1],-640,640)};}else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){const step=(e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:1)*d;n=kind==='rotate'?{...value,rotation:clamp(value.rotation+step,-180,180)}:{...value,scale:clamp(value.scale+step,25,200)};}if(e.key==='Home')n=IDENTITY_TRANSFORM;if(n){e.preventDefault();e.stopPropagation();onCommit(n);}}
 const handle=(kind:TransformGesture,x:number,y:number,label:string)=><g className={`transform-handle transform-${kind}`} role="button" tabIndex={0} aria-label={label} onPointerDown={e=>begin(e,kind)} onKeyDown={e=>key(e,kind)}><title>{label} · Arrow keys · Home resets</title><circle cx={x} cy={y} r={10} fill="transparent"/><circle cx={x} cy={y} r={4} fill="#17375d" stroke="#b8dfff" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>{kind==='move'&&<path d={`M${x-7} ${y}h14M${x} ${y-7}v14`} stroke="#b8dfff" vectorEffect="non-scaling-stroke"/>}</g>;
 return <svg ref={svg} className="layer-transform-overlay" viewBox="0 0 320 192" aria-label="Selected layer transform" onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={e=>{if(e.key==='Escape'){cancel();e.stopPropagation();}}}>
  <g transform={`translate(${pivot.x+t.x} ${pivot.y+t.y}) rotate(${t.rotation}) scale(${t.scale/100})`}>
   <rect x={-160} y={-96} width={320} height={192} fill="none" stroke="#82c3ff" strokeDasharray="4 3" vectorEffect="non-scaling-stroke"/>
   <path d="M0 -96V-65M-160 96L-75 45" fill="none" stroke="#82c3ff" vectorEffect="non-scaling-stroke"/>
   {handle('move',0,0,'Move layer')}{handle('rotate',0,-65,'Rotate layer')}{handle('scale',-75,45,'Scale layer')}
  </g>
  <text x="160" y="12" textAnchor="middle" fill="#dceeff" fontSize="8" paintOrder="stroke" stroke="#172b45" strokeWidth="2">{draft?'DRAFT · ':''}X {t.x} · Y {t.y} · {t.rotation}° · {t.scale}%</text>
 </svg>;
}
