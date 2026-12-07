import {validateTransform} from './layer-transform.ts';
import type {LayerTransform,TransformPoint} from './layer-transform.ts';
/** CSS-pixel thresholds, document-pixel targets. Only the layer pivot is snapped. */
export const SNAP_LIMITS=Object.freeze({enter:6,release:10,grid:16});
export type SnapAxis=Readonly<{position:number;kind:'center'|'edge'|'grid'}>;
export type SnapLocks=Readonly<{x:SnapAxis|null;y:SnapAxis|null}>;
export const NO_LOCKS:SnapLocks=Object.freeze({x:null,y:null});
export type SnapOptions=Readonly<{width:number;height:number;scale:number;grid:boolean;enabled:boolean}>;
function axis(raw:number,origin:number,extent:number,scale:number,grid:boolean,previous:SnapAxis|null):SnapAxis|null{
 const candidates:SnapAxis[]=[{position:extent/2,kind:'center'},{position:0,kind:'edge'},{position:extent,kind:'edge'}];
 if(grid){const p=Math.round(raw/SNAP_LIMITS.grid)*SNAP_LIMITS.grid;if(p>=0&&p<=extent)candidates.push({position:p,kind:'grid'});}
 const legal=(a:SnapAxis)=>Number.isInteger(a.position-origin)&&Math.abs(a.position-origin)<=640;
 const valid=(a:SnapAxis)=>legal(a)&&(a.kind==='center'?a.position===extent/2:a.kind==='edge'?a.position===0||a.position===extent:a.kind==='grid'&&grid&&a.position>=0&&a.position<=extent&&a.position%SNAP_LIMITS.grid===0);
 if(previous&&valid(previous)&&Math.abs(raw-previous.position)*scale<=SNAP_LIMITS.release)return Object.freeze({...previous});
 let best:SnapAxis|null=null,distance=Infinity;
 for(const a of candidates){const d=Math.abs(raw-a.position)*scale;if(legal(a)&&d<=SNAP_LIMITS.enter&&d<distance){best=a;distance=d;}}
 return best?Object.freeze(best):null;
}
export function assistMove(base:LayerTransform,start:TransformPoint,end:TransformPoint,pivot:TransformPoint,options:SnapOptions,previous:SnapLocks=NO_LOCKS):Readonly<{transform:LayerTransform;locks:SnapLocks}>{
 const t=validateTransform(base),{width,height,scale,grid,enabled}=options;
 if(![start.x,start.y,end.x,end.y,pivot.x,pivot.y,width,height,scale].every(Number.isFinite)||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>1e6||height>1e6||scale<=0||typeof grid!=='boolean'||typeof enabled!=='boolean')throw new RangeError('invalid spatial assistance');
 const rawX=pivot.x+t.x+end.x-start.x,rawY=pivot.y+t.y+end.y-start.y;
 if(!Number.isFinite(rawX)||!Number.isFinite(rawY))throw new RangeError('invalid spatial position');
 const clamp=(n:number)=>Math.max(-640,Math.min(640,Math.round(n)));
 const x=enabled?axis(rawX,pivot.x,width,scale,grid,previous.x):null,y=enabled?axis(rawY,pivot.y,height,scale,grid,previous.y):null;
 return Object.freeze({transform:validateTransform({...t,x:clamp((x?.position??rawX)-pivot.x),y:clamp((y?.position??rawY)-pivot.y)}),locks:Object.freeze({x,y})});
}
