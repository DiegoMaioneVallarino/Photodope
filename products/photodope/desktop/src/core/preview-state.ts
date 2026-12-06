import type { PreviewDocument, Workspace, Tool } from './contracts.ts';
export const initialDocument: PreviewDocument = {selected:'ribbon', size:128,flow:72,blend:'Add',shader:true,pressure:100,tilt:72,turbulence:46,detail:63,layers:[{id:'ribbon',name:'Flow Ribbon',kind:'Component · Shader',visible:true,hue:0},{id:'swirl',name:'Particle Swirl',kind:'Parametric · Noise',visible:true,hue:40},{id:'strokes',name:'Paint Strokes',kind:'Shader · Aurora',visible:true,hue:95},{id:'base',name:'Base',kind:'Image · Texture',visible:true,hue:180}]};
export interface State { workspace:Workspace; tool:Tool; doc:PreviewDocument; past:PreviewDocument[]; future:PreviewDocument[]; zoom:number; hints:boolean; nextLayer:number }
export const initialState:State={workspace:'canvas',tool:'Brush',doc:initialDocument,past:[],future:[],zoom:100,hints:true,nextLayer:1};
export function patch(s:State,value:Partial<PreviewDocument>):State {
  if(Object.entries(value).every(([k,v])=>Object.is(s.doc[k as keyof PreviewDocument],v))) return s;
  return {...s,doc:{...s.doc,...value},past:[...s.past.slice(-79),s.doc],future:[]};
}
