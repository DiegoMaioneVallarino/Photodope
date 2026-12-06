/** B033: explicit version selection and axis-aligned instance placement. */
import {validateComponent,validateInstance,ComponentError,encodeComponent} from '@graphics/component-contracts';
import type {ComponentDefinition,ComponentInstance,MediaLayout} from '@graphics/component-contracts';
import {snapshotJson} from '@graphics/graph-document';
export type FrameRect=Readonly<{x:number;y:number;width:number;height:number}>;
export const INSTANCE_LIMITS=Object.freeze({definitions:128,instances:32,dimension:16384,pixels:524288,sourcePixels:2097152});
function fail(code:'INVALID'|'TYPE'|'VERSION'|'CONFLICT'|'LIMIT'|'REFERENCE',message:string):never{throw new ComponentError(code,message);}
function object(raw:unknown,keys:readonly string[]):Record<string,unknown>{if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==keys.length||keys.some(k=>!Object.hasOwn(raw,k)))return fail('INVALID',`expected ${keys.join(', ')}`);return raw as Record<string,unknown>;}
export function frameRect(raw:unknown):FrameRect{const r=object(snapshotJson(raw),['x','y','width','height']);const {x,y,width,height}=r;if(typeof x!=='number'||typeof y!=='number'||typeof width!=='number'||typeof height!=='number'||![x,y,width,height].every(Number.isSafeInteger)||Math.abs(x)>2147483647||Math.abs(y)>2147483647||width<1||height<1||width>INSTANCE_LIMITS.dimension||height>INSTANCE_LIMITS.dimension||x+width>2147483647||y+height>2147483647)return fail('LIMIT','invalid bounded pixel rectangle');return Object.freeze({x,y,width,height});}
export function instanceLayout(raw:unknown):MediaLayout{const r=object(snapshotJson(raw),['fit','anchor','focal']);if(r.fit!=='fit'&&r.fit!=='fill'&&r.fit!=='crop')return fail('TYPE','unknown layout mode');const pair=(v:unknown):readonly [number,number]=>{if(!Array.isArray(v)||v.length!==2||v.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0||n>1))return fail('TYPE','normalized pair required');return Object.freeze([v[0],v[1]]);};return Object.freeze({fit:r.fit,anchor:pair(r.anchor),focal:pair(r.focal)});}
export type Placement=Readonly<{source:FrameRect;frame:FrameRect;layout:MediaLayout;scale:number;content:FrameRect;visible:FrameRect;sourceWindow:FrameRect}>;
/** Continuous pixel-edge coordinates; sampling uses destination pixel centers. Fit
 * letterboxes by anchor; fill covers; crop is native 1:1. In overflowing axes
 * focal is aligned to anchor where possible, clamped to avoid empty borders. */
export function solvePlacement(rawSource:unknown,rawFrame:unknown,rawLayout:unknown):Placement{
 const source=frameRect(rawSource),frame=frameRect(rawFrame),layout=instanceLayout(rawLayout);
 const scale=layout.fit==='crop'?1:layout.fit==='fit'?Math.min(frame.width/source.width,frame.height/source.height):Math.max(frame.width/source.width,frame.height/source.height);
 const w=source.width*scale,h=source.height*scale;
 const axis=(start:number,span:number,size:number,a:number,f:number)=>start+(size<=span?(span-size)*a:Math.max(span-size,Math.min(0,span*a-size*f)));
 const x=axis(frame.x,frame.width,w,layout.anchor[0],layout.focal[0]),y=axis(frame.y,frame.height,h,layout.anchor[1],layout.focal[1]);
 const content=Object.freeze({x,y,width:w,height:h});const vx=Math.max(x,frame.x),vy=Math.max(y,frame.y),vr=Math.min(x+w,frame.x+frame.width),vb=Math.min(y+h,frame.y+frame.height);
 const visible=Object.freeze({x:vx,y:vy,width:vr-vx,height:vb-vy});
 const sourceWindow=Object.freeze({x:source.x+(vx-x)/scale,y:source.y+(vy-y)/scale,width:visible.width/scale,height:visible.height/scale});
 return Object.freeze({source,frame,layout,scale,content,visible,sourceWindow});
}
/** Definitions are immutable and exact revisions are mandatory. No implicit follow upgrade. */
export class ComponentLibrary{
 readonly #definitions=new Map<string,Map<number,ComponentDefinition>>();
 constructor(raw:readonly unknown[]){if(!Array.isArray(raw)||raw.length<1||raw.length>INSTANCE_LIMITS.definitions)fail('LIMIT','definition count outside limits');let bytes=0;for(const value of raw){const d=validateComponent(value);bytes+=new TextEncoder().encode(encodeComponent(d)).length;if(bytes>16*1024*1024)fail('LIMIT','library byte budget exceeded');let versions=this.#definitions.get(d.id);if(!versions){versions=new Map();this.#definitions.set(d.id,versions);}if(versions.has(d.revision))fail('CONFLICT','duplicate component revision');versions.set(d.revision,d);}}
 get(id:string,revision:number):ComponentDefinition{const d=this.#definitions.get(id)?.get(revision);if(!d)return fail('REFERENCE','component revision not installed');return d;}
 resolve(raw:unknown){const r=object(snapshotJson(raw),['format','version','id','component','overrides']);const c=object(r.component,['id','revision','policy']);if(typeof c.id!=='string'||typeof c.revision!=='number')return fail('TYPE','invalid component reference');const definition=this.get(c.id,c.revision),instance=validateInstance(r,definition);return Object.freeze({definition,instance});}
 latest(id:string):number{const versions=this.#definitions.get(id);if(!versions)return fail('REFERENCE','component not installed');return Math.max(...versions.keys());}
 /** Explicit upgrade only; never drop overrides. Reject changed slot kind/target,
  * invalid values and missing new required inputs. No arbitrary migration code. */
 upgrade(raw:unknown,revision:number):ComponentInstance{const {definition,instance}=this.resolve(raw);if(instance.component.policy!=='follow')return fail('VERSION','pinned instance cannot follow upgrade');if(!Number.isInteger(revision)||revision<=definition.revision)return fail('VERSION','upgrade must advance revision');const next=this.get(definition.id,revision);for(const key of Object.keys(instance.overrides)){const a=definition.slots.find(s=>s.id===key)!,b=next.slots.find(s=>s.id===key);if(!b||a.spec.kind!==b.spec.kind||JSON.stringify(a.target)!==JSON.stringify(b.target))fail('CONFLICT',`incompatible overridden slot ${key}`);}return validateInstance({...instance,component:{...instance.component,revision}},next);}
}
