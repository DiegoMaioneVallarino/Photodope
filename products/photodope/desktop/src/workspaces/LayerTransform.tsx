import {useEffect,useRef,useState} from 'react';
import type {PointerEvent,KeyboardEvent} from 'react';
import {gestureTransform,IDENTITY_TRANSFORM} from '../core/layer-transform';
import type {LayerTransform,TransformGesture,TransformPoint} from '../core/layer-transform';
import {assistMove,NO_LOCKS} from '../core/spatial-assistance';
import type {SnapLocks} from '../core/spatial-assistance';
const pivot={x:160,y:96};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** Draft geometry only; commit a single semantic operation on release. */
export function LayerTransformOverlay({value,revision,onCommit}:{value:LayerTransform;revision:number;onCommit:(t:LayerTransform)=>void}){
 const svg=useRef<SVGSVGElement>(null),gesture=useRef<{id:number;kind:TransformGesture;start:TransformPoint;base:LayerTransform;locks:SnapLocks}|null>(null),[draft,setDraft]=useState<LayerTransform|null>(null);
 const [snap,setSnap]=useState(true),[grid,setGrid]=useState(false),[locks,setLocks]=useState<SnapLocks>(NO_LOCKS);
 const t=draft??value;
 function local(e:{clientX:number;clientY:number}){const m=svg.current?.getScreenCTM();if(!m)return null;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());return {x:p.x,y:p.y};}
 function cancel(){const g=gesture.current;gesture.current=null;setDraft(null);setLocks(NO_LOCKS);if(g&&svg.current?.hasPointerCapture(g.id))svg.current.releasePointerCapture(g.id);}
 useEffect(cancel,[revision]);
 useEffect(()=>{window.addEventListener('blur',cancel);return()=>window.removeEventListener('blur',cancel);},[]);
 function begin(e:PointerEvent<SVGElement>,kind:TransformGesture){if(e.button!==0||e.pointerType==='touch'||gesture.current)return;const p=local(e);if(!p)return;e.stopPropagation();e.preventDefault();(e.currentTarget as SVGElement).focus();svg.current!.setPointerCapture(e.pointerId);gesture.current={id:e.pointerId,kind,start:p,base:value,locks:NO_LOCKS};setDraft(value);}
 function calculate(g:NonNullable<typeof gesture.current>,p:TransformPoint,bypass:boolean){
  if(g.kind!=='move')return gestureTransform(g.base,g.kind,g.start,p,pivot);
  const m=svg.current?.getScreenCTM(),scale=m?Math.hypot(m.a,m.b):1;
  const result=assistMove(g.base,g.start,p,pivot,{width:320,height:192,scale,grid,enabled:snap&&!bypass},g.locks);g.locks=result.locks;setLocks(result.locks);return result.transform;
 }
 function move(e:PointerEvent<SVGSVGElement>){const g=gesture.current;if(!g||g.id!==e.pointerId)return;e.stopPropagation();const p=local(e);if(p)setDraft(calculate(g,p,e.shiftKey));}
 function finish(e:PointerEvent<SVGSVGElement>){const g=gesture.current;if(!g||g.id!==e.pointerId)return;e.stopPropagation();const p=local(e);const next=p?(p.x===g.start.x&&p.y===g.start.y?g.base:calculate(g,p,e.shiftKey)):null;cancel();if(next)onCommit(next);}
 function key(e:KeyboardEvent<SVGElement>,kind:TransformGesture){if(e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==='Escape'){cancel();e.stopPropagation();return;}if(['s','g'].includes(e.key.toLowerCase())){e.preventDefault();e.stopPropagation();if(!gesture.current){if(e.key.toLowerCase()==='s')setSnap(v=>!v);else setGrid(v=>!v);}return;}const d=e.shiftKey?10:1;let n:LayerTransform|undefined;if(kind==='move'){const delta:Record<string,number[]>={ArrowLeft:[-d,0],ArrowRight:[d,0],ArrowUp:[0,-d],ArrowDown:[0,d]};const a=delta[e.key];if(a)n={...value,x:clamp(value.x+a[0],-640,640),y:clamp(value.y+a[1],-640,640)};}else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){const step=(e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:1)*d;n=kind==='rotate'?{...value,rotation:clamp(value.rotation+step,-180,180)}:{...value,scale:clamp(value.scale+step,25,200)};}if(e.key==='Home')n=IDENTITY_TRANSFORM;if(n){e.preventDefault();e.stopPropagation();onCommit(n);}}
 const handle=(kind:TransformGesture,x:number,y:number,label:string)=><g className={`transform-handle transform-${kind}`} role="button" tabIndex={0} aria-label={label} onPointerDown={e=>begin(e,kind)} onKeyDown={e=>key(e,kind)}><title>{label} · Arrow keys · Home resets · S snap · G grid · Shift drag bypass</title><circle cx={x} cy={y} r={10} fill="transparent"/><circle cx={x} cy={y} r={4} fill="#17375d" stroke="#b8dfff" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>{kind==='move'&&<path d={`M${x-7} ${y}h14M${x} ${y-7}v14`} stroke="#b8dfff" vectorEffect="non-scaling-stroke"/>}</g>;
 return <svg ref={svg} className="layer-transform-overlay" viewBox="0 0 320 192" aria-label="Selected layer transform" onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={e=>{if(e.key==='Escape'){cancel();e.stopPropagation();}}}>
  {grid&&<g aria-hidden="true" stroke="#82c3ff" strokeOpacity=".18" strokeWidth=".6" fill="none">{Array.from({length:19},(_,i)=><path key={`x${i}`} d={`M${(i+1)*16} 0V192`} vectorEffect="non-scaling-stroke"/>)}{Array.from({length:11},(_,i)=><path key={`y${i}`} d={`M0 ${(i+1)*16}H320`} vectorEffect="non-scaling-stroke"/>)}</g>}
  {draft&&(locks.x||locks.y)&&<g className="snap-guides" aria-label="Magnetic alignment" stroke="#82c3ff" fill="none" strokeWidth="1.5">{locks.x&&<path data-axis="x" data-target={locks.x.position} d={`M${locks.x.position} 0V192`} vectorEffect="non-scaling-stroke"/>}{locks.y&&<path data-axis="y" data-target={locks.y.position} d={`M0 ${locks.y.position}H320`} vectorEffect="non-scaling-stroke"/>}</g>}
  <g transform={`translate(${pivot.x+t.x} ${pivot.y+t.y}) rotate(${t.rotation}) scale(${t.scale/100})`}>
   <rect x={-160} y={-96} width={320} height={192} fill="none" stroke="#82c3ff" strokeDasharray="4 3" vectorEffect="non-scaling-stroke"/>
   <path d="M0 -96V-65M-160 96L-75 45" fill="none" stroke="#82c3ff" vectorEffect="non-scaling-stroke"/>
   {handle('move',0,0,'Move layer')}{handle('rotate',0,-65,'Rotate layer')}{handle('scale',-75,45,'Scale layer')}
  </g>
  <text x="160" y="12" textAnchor="middle" fill="#dceeff" fontSize="8" paintOrder="stroke" stroke="#172b45" strokeWidth="2">{draft?'DRAFT · ':''}X {t.x} · Y {t.y} · {t.rotation}° · {t.scale}%</text>
  <text x="160" y="22" textAnchor="middle" fill="#b8dfff" fontSize="7" paintOrder="stroke" stroke="#172b45" strokeWidth="2">S: SNAP {snap?'ON':'OFF'} · G: GRID {grid?'ON':'OFF'}{draft&&(locks.x||locks.y)?' · ALIGNED':''}</text>
 </svg>;
}
