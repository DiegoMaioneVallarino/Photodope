import {useLayoutEffect,useRef,useState} from 'react';
import type {KeyboardEvent,PointerEvent,ReactNode} from 'react';
import {camera,centerZoom,contentRect,navigateCamera,panCamera,resizeCamera,wheelZoom} from '../core/viewport';
import type {Bounds,Camera,Point2,ViewGeometry} from '../core/viewport';

type Props={document:Bounds;fit:ViewGeometry['fit'];zoom:number;onZoom:(zoom:number)=>void;resetEpoch:number;children:ReactNode;onNavigated:(moved:boolean)=>void};
type Pinch={camera:Camera;center:Point2;distance:number};
const midpoint=(a:Point2,b:Point2)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const distance=(a:Point2,b:Point2)=>Math.hypot(a.x-b.x,a.y-b.y);
export function Viewport({document:bounds,fit,zoom,onZoom,resetEpoch,children,onNavigated}:Props){
 const ref=useRef<HTMLDivElement>(null),[size,setSize]=useState({width:1,height:1}),[view,setView]=useState(()=>camera(zoom)),[dragging,setDragging]=useState(false);
 const geometry=useRef<ViewGeometry>({document:bounds,viewport:size,fit}),current=useRef(view),space=useRef(false),mouse=useRef<{id:number;point:Point2}|null>(null),touches=useRef(new Map<number,Point2>()),pinch=useRef<Pinch|null>(null),lastReset=useRef(resetEpoch);
 const callbacks=useRef({onZoom,onNavigated});useLayoutEffect(()=>{callbacks.current={onZoom,onNavigated};},[onZoom,onNavigated]);
 function publish(next:Camera,notifyZoom=false){const prev=current.current;current.current=next;setView(next);callbacks.current.onNavigated(Math.abs(next.panX)>1e-6||Math.abs(next.panY)>1e-6||next.zoom!==100);if(notifyZoom&&prev.zoom!==next.zoom)callbacks.current.onZoom(next.zoom);}
 useLayoutEffect(()=>{
  const el=ref.current;if(!el)return;
  const measure=()=>{const {width,height}=el.getBoundingClientRect();const viewport={width,height};if(viewport.width<1||viewport.height<1)return;const old=geometry.current,next={document:bounds,viewport,fit};if(old.viewport.width===viewport.width&&old.viewport.height===viewport.height&&old.document===bounds&&old.fit===fit)return;geometry.current=next;setSize(viewport);publish(resizeCamera(old,next,current.current));pinch.current=null;};
  measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect();
 },[bounds,fit]);
 useLayoutEffect(()=>{if(lastReset.current!==resetEpoch){lastReset.current=resetEpoch;publish(camera(100));}else if(zoom!==current.current.zoom)publish(centerZoom(geometry.current,current.current,zoom));},[zoom,resetEpoch]);
 const local=(e:{clientX:number;clientY:number})=>{const r=ref.current!.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
 useLayoutEffect(()=>{const el=ref.current;if(!el)return;const wheel=(e:WheelEvent)=>{e.preventDefault();const g=geometry.current,c=current.current;const z=wheelZoom(c.zoom,e.deltaY,e.deltaMode,g.viewport.height);publish(navigateCamera(g,c,z,local(e)),true);};el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel);},[]);
 function rebasePinch(){const a=[...touches.current.values()];pinch.current=a.length===2?{camera:current.current,center:midpoint(a[0],a[1]),distance:Math.max(1,distance(a[0],a[1]))}:null;setDragging(a.length===2||!!mouse.current);}
 function down(e:PointerEvent<HTMLDivElement>){
  if(e.pointerType==='touch'){if(mouse.current||touches.current.size>=2)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);touches.current.set(e.pointerId,local(e));rebasePinch();return;}
  if(touches.current.size||mouse.current)return;
  if(e.button===0)e.currentTarget.focus({preventScroll:true});
  if(e.button!==1&&!(e.button===0&&space.current))return;
  e.preventDefault();e.currentTarget.focus({preventScroll:true});e.currentTarget.setPointerCapture(e.pointerId);mouse.current={id:e.pointerId,point:local(e)};setDragging(true);
 }
 function move(e:PointerEvent<HTMLDivElement>){const p=local(e);if(mouse.current?.id===e.pointerId){const old=mouse.current.point;mouse.current.point=p;publish(panCamera(current.current,{x:p.x-old.x,y:p.y-old.y}));}else if(touches.current.has(e.pointerId)){touches.current.set(e.pointerId,p);if(!pinch.current){rebasePinch();return;}const a=[...touches.current.values()],base=pinch.current;if(a.length===2)publish(navigateCamera(geometry.current,base.camera,base.camera.zoom*distance(a[0],a[1])/base.distance,base.center,midpoint(a[0],a[1])),true);}}
 function end(e:PointerEvent<HTMLDivElement>){if(mouse.current?.id===e.pointerId)mouse.current=null;touches.current.delete(e.pointerId);rebasePinch();}
 function clear(){space.current=false;const ids=[...touches.current.keys(),...(mouse.current?[mouse.current.id]:[])];mouse.current=null;touches.current.clear();pinch.current=null;setDragging(false);const el=ref.current;for(const id of ids)if(el?.hasPointerCapture(id))el.releasePointerCapture(id);}
 useLayoutEffect(()=>{window.addEventListener('blur',clear);return()=>window.removeEventListener('blur',clear);},[]);
 function key(e:KeyboardEvent<HTMLDivElement>){if(e.ctrlKey||e.metaKey||e.altKey)return;const c=current.current,g=geometry.current;const delta:Record<string,Point2>={ArrowLeft:{x:40,y:0},ArrowRight:{x:-40,y:0},ArrowUp:{x:0,y:40},ArrowDown:{x:0,y:-40}};if(e.key===' '){space.current=true;e.preventDefault();}else if(delta[e.key]){e.preventDefault();publish(panCamera(c,delta[e.key]));}else if(['+','=','-','_'].includes(e.key)){e.preventDefault();publish(centerZoom(g,c,c.zoom*(e.key==='-'||e.key==='_'?1/1.2:1.2)),true);}else if(e.key==='Home'){e.preventDefault();publish(camera(),true);}}
 const rect=contentRect({document:bounds,viewport:size,fit},view);
 return <div ref={ref} className={`canvas-viewport${dragging?' is-panning':''}`} tabIndex={0} role="region" aria-label="Canvas navigation" title="Wheel: zoom · Middle drag or Space + drag: pan · Home: reset" onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={key} onKeyUp={e=>{if(e.key===' ')space.current=false;}} onBlur={clear} onAuxClick={e=>{if(e.button===1)e.preventDefault();}}><div className="viewport-content" style={{width:bounds.width,height:bounds.height,transform:`translate(${rect.x}px, ${rect.y}px) scale(${rect.width/bounds.width})`}}>{children}</div></div>;
}
