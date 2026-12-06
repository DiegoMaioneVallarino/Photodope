/** B038. CSS-pixel camera; document pixels and graph history are never modified. */
export type Point2=Readonly<{x:number;y:number}>;
export type Size=Readonly<{width:number;height:number}>;
export type Bounds=Readonly<Point2 & Size>;
export type ViewGeometry=Readonly<{document:Bounds;viewport:Size;fit:'contain'|'cover'}>;
export type Camera=Readonly<{zoom:number;panX:number;panY:number}>;
export const VIEW_LIMITS=Object.freeze({minZoom:25,maxZoom:200,maxPan:1_000_000,maxSize:1_000_000});
const finite=(v:number)=>typeof v==='number'&&Number.isFinite(v);
const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));
function checkPoint(p:Point2){if(!p||!finite(p.x)||!finite(p.y)||Math.abs(p.x)>1e9||Math.abs(p.y)>1e9)throw new RangeError('invalid viewport point');}
function checkSize(s:Size){if(!s||!finite(s.width)||!finite(s.height)||s.width<1||s.height<1||s.width>VIEW_LIMITS.maxSize||s.height>VIEW_LIMITS.maxSize)throw new RangeError('invalid viewport size');}
export function camera(zoom=100,panX=0,panY=0):Camera{
 if(!finite(zoom)||!finite(panX)||!finite(panY))throw new RangeError('invalid camera');
 return Object.freeze({zoom:clamp(zoom,VIEW_LIMITS.minZoom,VIEW_LIMITS.maxZoom),panX:clamp(panX,-VIEW_LIMITS.maxPan,VIEW_LIMITS.maxPan),panY:clamp(panY,-VIEW_LIMITS.maxPan,VIEW_LIMITS.maxPan)});
}
function checkCamera(c:Camera){if(!c||!finite(c.zoom)||!finite(c.panX)||!finite(c.panY)||c.zoom<25||c.zoom>200||Math.abs(c.panX)>VIEW_LIMITS.maxPan||Math.abs(c.panY)>VIEW_LIMITS.maxPan)throw new RangeError('invalid camera');}
export function fitScale(g:ViewGeometry){checkSize(g.document);checkPoint(g.document);checkSize(g.viewport);if(g.fit!=='contain'&&g.fit!=='cover')throw new RangeError('invalid fit');return Math[g.fit==='contain'?'min':'max'](g.viewport.width/g.document.width,g.viewport.height/g.document.height);}
export function viewTransform(g:ViewGeometry,c:Camera){checkCamera(c);const scale=fitScale(g)*c.zoom/100;return Object.freeze({scale,x:g.viewport.width/2+c.panX-(g.document.x+g.document.width/2)*scale,y:g.viewport.height/2+c.panY-(g.document.y+g.document.height/2)*scale});}
export function documentToView(g:ViewGeometry,c:Camera,p:Point2):Point2{checkPoint(p);const t=viewTransform(g,c);return Object.freeze({x:p.x*t.scale+t.x,y:p.y*t.scale+t.y});}
export function viewToDocument(g:ViewGeometry,c:Camera,p:Point2):Point2{checkPoint(p);const t=viewTransform(g,c);return Object.freeze({x:(p.x-t.x)/t.scale,y:(p.y-t.y)/t.scale});}
export function contentRect(g:ViewGeometry,c:Camera):Bounds{const t=viewTransform(g,c),p=documentToView(g,c,g.document);return Object.freeze({...p,width:g.document.width*t.scale,height:g.document.height*t.scale});}
export function panCamera(c:Camera,delta:Point2):Camera{checkCamera(c);checkPoint(delta);return camera(c.zoom,c.panX+delta.x,c.panY+delta.y);}
/** Keep the document point at `from` under `to` while changing scale. */
export function navigateCamera(g:ViewGeometry,c:Camera,zoom:number,from:Point2,to:Point2=from):Camera{
 checkPoint(from);checkPoint(to);const p=viewToDocument(g,c,from),next=camera(zoom,c.panX,c.panY),q=documentToView(g,next,p);return panCamera(next,{x:to.x-q.x,y:to.y-q.y});
}
export function centerZoom(g:ViewGeometry,c:Camera,zoom:number):Camera{return navigateCamera(g,c,zoom,{x:g.viewport.width/2,y:g.viewport.height/2});}
/** Preserve the document point under the center when the viewport is resized. */
export function resizeCamera(old:ViewGeometry,next:ViewGeometry,c:Camera):Camera{
 checkCamera(c);const p=viewToDocument(old,c,{x:old.viewport.width/2,y:old.viewport.height/2}),q=documentToView(next,camera(c.zoom),p);return camera(c.zoom,next.viewport.width/2-q.x,next.viewport.height/2-q.y);
}
export function wheelZoom(zoom:number,deltaY:number,deltaMode=0,pageHeight=800):number{
 if(!finite(deltaY)||!finite(pageHeight)||pageHeight<1||![0,1,2].includes(deltaMode))throw new RangeError('invalid wheel delta');
 const z=camera(zoom).zoom,d=clamp(deltaY*(deltaMode===1?16:deltaMode===2?pageHeight:1),-1000,1000);
 return camera(z*Math.exp(-d*.0015)).zoom;
}
