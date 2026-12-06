/** B035 experimental motion product. No paint product, DOM or wall clock dependency. */
import {SharedRenderSession} from '@graphics/headless';
import {encodeDocument} from '@graphics/graph-document';
import {FRAME_RATES,Rational,domain} from '@graphics/temporal';
import {toSrgb8} from '@graphics/pixel-core';
export const MOTION_LIMITS=Object.freeze({width:160,height:96,fps:24,frames:48,history:32});
export const MOTION_REGION=Object.freeze({x:0,y:0,width:MOTION_LIMITS.width,height:MOTION_LIMITS.height});
const clock=domain('document','motion-host'),rate=FRAME_RATES.film,zero=Rational.of(0n).toWire(),one=Rational.of(1n).toWire();
export type PositionKey=Readonly<{frame:number;x:number;y:number}>;
export type MotionDocument=Readonly<{version:1;position:readonly PositionKey[]}>;
function frameIndex(n:number){if(!Number.isInteger(n)||n<0||n>=MOTION_LIMITS.frames)throw new RangeError('frame outside timeline');return n;}
function positionKey(k:PositionKey):PositionKey{if(!k||!Number.isFinite(k.x)||!Number.isFinite(k.y)||k.x<0||k.x>MOTION_REGION.width||k.y<0||k.y>MOTION_REGION.height)throw new RangeError('position outside composition');return Object.freeze({frame:frameIndex(k.frame),x:k.x,y:k.y});}
function document(keys:readonly PositionKey[]):MotionDocument{
  if(!Array.isArray(keys)||keys.length<2||keys.length>MOTION_LIMITS.frames)throw new RangeError('invalid key count');
  const position=Array.from(keys,positionKey);if(position[0].frame!==0||position.at(-1)!.frame!==MOTION_LIMITS.frames-1||position.some((k,i)=>i>0&&k.frame<=position[i-1].frame))throw new RangeError('position keys must be ordered and include both endpoints');
  return Object.freeze({version:1,position:Object.freeze(position)});
}
export const INITIAL_MOTION=document([{frame:0,x:20,y:70},{frame:12,x:55,y:24},{frame:24,x:88,y:66},{frame:36,x:124,y:24},{frame:47,x:140,y:70}]);
export function frameTime(frame:number){return rate.timeAt(BigInt(frameIndex(frame))).toWire();}
/** Wall time is only a presentation input. Evaluation always uses exact frame time. */
export function playbackFrame(start:number,elapsedMs:number,loop:boolean){frameIndex(start);if(!Number.isFinite(elapsedMs)||elapsedMs<0||elapsedMs>Number.MAX_SAFE_INTEGER/24||typeof loop!=='boolean')throw new RangeError('invalid playback clock');const next=start+Math.floor(elapsedMs*MOTION_LIMITS.fps/1000);return loop?next%MOTION_LIMITS.frames:Math.min(MOTION_LIMITS.frames-1,next);}
export function motionGraph(raw:MotionDocument){
  if(raw?.version!==1)throw new RangeError('unsupported motion document');const d=document(raw.position);
  const constant=(id:string,value:readonly number[]|boolean)=>({id,type:typeof value==='boolean'?{kind:'boolean'}:{kind:'vector',size:value.length},source:{kind:'constant',value}});
  const keys=(id:string,values:readonly {frame:number;value:readonly number[]}[])=>({id,type:{kind:'vector',size:values[0].value.length},source:{kind:'keyframes',keys:values.map(k=>({time:frameTime(k.frame),value:k.value,interpolation:'smoothstep'}))}});
  const parameters=[constant('sky-a',[.015,.025,.065,1]),constant('sky-b',[.09,.14,.25,1]),constant('vertical',true),constant('guide-ends',[12,78,148,78]),constant('guide-radii',[.8,.8]),constant('guide-color',[.24,.38,.54,.6]),keys('position',d.position.map(k=>({frame:k.frame,value:[k.x,k.y,k.x,k.y]}))),keys('radius',[{frame:0,value:[6,6]},{frame:24,value:[15,15]},{frame:47,value:[6,6]}]),keys('ink',[{frame:0,value:[.36,.18,.85,.55]},{frame:24,value:[.16,.8,.78,1]},{frame:47,value:[.85,.3,.16,.55]}])];
  const nodes=[{id:'background',operator:'cpu.gradient',version:1,parameters:{start:'sky-a',end:'sky-b',vertical:'vertical'},resources:{}},{id:'guide',operator:'stroke.segment',version:1,parameters:{endpoints:'guide-ends',radii:'guide-radii',color:'guide-color'},resources:{}},{id:'moving-object',operator:'stroke.segment',version:1,parameters:{endpoints:'position',radii:'radius',color:'ink'},resources:{}}];
  const edges=[{from:{node:'background',port:'image'},to:{node:'guide',port:'background'}},{from:{node:'guide',port:'image'},to:{node:'moving-object',port:'background'}}];
  return encodeDocument({format:'graphics.graph',version:1,id:clock.id,spatial:{...MOTION_REGION,unit:'pixel'},temporal:{clock,start:zero,end:rate.timeAt(BigInt(MOTION_LIMITS.frames)).toWire()},parameters,nodes,edges,resources:[],outputs:{main:{node:'moving-object',port:'image'}},metadata:{},extensions:{'motion.study':d}});
}
export function motionRequest(frame:number){return JSON.stringify({node:'moving-object',port:'image',request:{region:MOTION_REGION,time:{clock,seconds:frameTime(frame)},scale:one,quality:'final',workingColor:'linear-srgb'}});}
export class MotionHost {
  readonly #session=new SharedRenderSession();
  #document:MotionDocument;#graph:string;#frame=0;#past:MotionDocument[]=[];#future:MotionDocument[]=[];
  constructor(raw:MotionDocument=INITIAL_MOTION){if(raw?.version!==1)throw new RangeError('unsupported motion document');this.#document=document(raw.position);this.#graph=motionGraph(this.#document);}
  get document(){return this.#document;}
  get frame(){return this.#frame;}
  get canUndo(){return this.#past.length>0;}
  get canRedo(){return this.#future.length>0;}
  #evaluate(graph:string,frame:number){const request=motionRequest(frame),r=this.#session.render(graph,request);return Object.freeze({...r,graph,request,frame,time:frameTime(frame),rgba:toSrgb8(r.root,r.region)});}
  seek(frame:number){const result=this.#evaluate(this.#graph,frame);this.#frame=frame;return result;}
  /** Evaluate an exchanged graph without changing the product document or history. */
  renderShared(text:string){return this.#session.exchange(text);}
  render(){return this.seek(this.#frame);}
  #replace(next:MotionDocument){const graph=motionGraph(next),result=this.#evaluate(graph,this.#frame);this.#document=next;this.#graph=graph;return result;}
  setPosition(x:number,y:number){const key=positionKey({frame:this.#frame,x,y}),old=this.#document,existing=old.position.find(k=>k.frame===key.frame);if(existing?.x===x&&existing.y===y)return this.render();const next=document([...old.position.filter(k=>k.frame!==key.frame),key].sort((a,b)=>a.frame-b.frame));const result=this.#replace(next);this.#past.push(old);this.#past=this.#past.slice(-MOTION_LIMITS.history);this.#future=[];return result;}
  undo(){if(!this.canUndo)throw new Error('undo unavailable');const old=this.#document,result=this.#replace(this.#past.at(-1)!);this.#past.pop();this.#future.push(old);return result;}
  redo(){if(!this.canRedo)throw new Error('redo unavailable');const old=this.#document,result=this.#replace(this.#future.at(-1)!);this.#future.pop();this.#past.push(old);return result;}
}
