/** Product transform in document pixels, clockwise degrees, integer percent. */
export type LayerTransform=Readonly<{x:number;y:number;rotation:number;scale:number}>;
export const IDENTITY_TRANSFORM:LayerTransform=Object.freeze({x:0,y:0,rotation:0,scale:100});
export function validateTransform(raw:unknown):LayerTransform{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new RangeError('invalid layer transform');
 const t=raw as LayerTransform;
 if(Object.keys(t).sort().join(',')!=='rotation,scale,x,y'||![t.x,t.y,t.rotation,t.scale].every(Number.isInteger)||Math.abs(t.x)>640||Math.abs(t.y)>640||t.rotation< -180||t.rotation>180||t.scale<25||t.scale>200)throw new RangeError('invalid layer transform');
 return Object.freeze({x:t.x||0,y:t.y||0,rotation:t.rotation||0,scale:t.scale});
}
export const isIdentity=(t:LayerTransform)=>t.x===0&&t.y===0&&t.rotation===0&&t.scale===100;
export type TransformPoint={x:number;y:number};
export type TransformGesture='move'|'rotate'|'scale';
const limit=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,Math.round(v)));
export function gestureTransform(t:LayerTransform,kind:TransformGesture,start:TransformPoint,end:TransformPoint,pivot:TransformPoint):LayerTransform{
 if(![start.x,start.y,end.x,end.y,pivot.x,pivot.y].every(Number.isFinite))throw new RangeError('invalid gesture point');
 const cx=pivot.x+t.x,cy=pivot.y+t.y;
 if(kind==='move')return validateTransform({...t,x:limit(t.x+end.x-start.x,-640,640),y:limit(t.y+end.y-start.y,-640,640)});
 const a=Math.hypot(start.x-cx,start.y-cy),b=Math.hypot(end.x-cx,end.y-cy);
 if(a<1)return t;
 if(kind==='scale')return validateTransform({...t,scale:limit(t.scale*b/a,25,200)});
 if(kind==='rotate'){const delta=(Math.atan2(end.y-cy,end.x-cx)-Math.atan2(start.y-cy,start.x-cx))*180/Math.PI;const rotation=((Math.round(t.rotation+delta)+180)%360+360)%360-180;return validateTransform({...t,rotation});}
 throw new RangeError('invalid gesture');
}
