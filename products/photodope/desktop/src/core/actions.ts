import { ActionRegistry, objectSchema } from '@graphics/action-registry';
import type { Descriptor, Invocation, Payload, PayloadSchema, Source } from '@graphics/action-registry';
import type { Workspace, Tool, Layer } from './contracts.ts';
import {MAX_LAYERS,LAYER_ALLOCATOR_LIMIT} from './contracts.ts';
import { patch, operationEngine } from './preview-state.ts';
import type { State } from './preview-state.ts';
import {validateTransform,IDENTITY_TRANSFORM} from './layer-transform.ts';
import type {LayerTransform} from './layer-transform.ts';
export const workspaces:{id:Workspace;name:string;icon:string}[]=[{id:'canvas',name:'Canvas',icon:'brush'},{id:'dojo',name:'Dojo',icon:'play'},{id:'pen',name:'Pen Lab',icon:'pen'},{id:'brush',name:'Brush Lab',icon:'brush'},{id:'components',name:'Components',icon:'box'},{id:'shader',name:'Shader Lab',icon:'code'}];
export const tools:{name:Tool;icon:string}[]=[{name:'Brush',icon:'brush'},{name:'Erase',icon:'erase'},{name:'Smudge',icon:'hand'},{name:'Warp',icon:'warp'},{name:'Transform',icon:'transform'},{name:'Paint',icon:'layers'},{name:'Parametric',icon:'nodes'},{name:'Components',icon:'box'}];
export const registry=new ActionRegistry<State>();
function register(id:string,label:string,scope:Descriptor['scope'],input:PayloadSchema,run:(s:State,p:Payload)=>State,extra:Pick<Descriptor,'commands'|'shortcut'>={}) {
  const descriptor:Descriptor={id,version:1,label,scope,undoable:scope==='document',input,...extra};
  registry.register(descriptor,(s,p,provenance)=>operationEngine.apply(s,descriptor,p,run,provenance));
}
const empty=objectSchema();
register('workspace.open','Open workspace','workspace',objectSchema({value:{type:'string',enum:workspaces.map(w=>w.id)}}),(s,p)=>({...s,workspace:p.value as Workspace}),{commands:workspaces.map(w=>({label:`Open ${w.name}`,icon:w.icon,payload:{value:w.id}}))});
register('tool.select','Select tool','workspace',objectSchema({value:{type:'string',enum:tools.map(t=>t.name)}}),(s,p)=>({...s,tool:p.value as Tool,workspace:p.value==='Components'||p.value==='Parametric'?'components':'canvas'}));
register('history.undo','Undo preview change','history',empty,s=>operationEngine.undo(s),{shortcut:'Mod+Z',commands:[{label:'Undo preview change',icon:'undo',payload:{}}]});
register('history.redo','Redo preview change','history',empty,s=>operationEngine.redo(s),{shortcut:'Mod+Shift+Z',commands:[{label:'Redo preview change',icon:'redo',payload:{}}]});
register('viewport.zoom','Set preview zoom','workspace',objectSchema({value:{type:'number',minimum:25,maximum:200}}),(s,p)=>({...s,zoom:p.value as number}),{commands:[{label:'Reset zoom',icon:'expand',payload:{value:100}}]});
register('workspace.hints.toggle','Toggle gesture hints','workspace',empty,s=>({...s,hints:!s.hints}),{commands:[{label:'Toggle gesture hints',icon:'hand',payload:{}}]});
const numeric=['size','flow','pressure','tilt','turbulence','detail'] as const;
export type NumericParameter=typeof numeric[number];
for(const key of numeric) register(`preview.parameter.${key}.set`,`Set ${key}`,'document',objectSchema({value:{type:'number',minimum:key==='size'?1:0,maximum:key==='size'?256:100}}),(s,p)=>patch(s,{[key]:p.value}));
register('preview.parameter.blend.set','Set blend','document',objectSchema({value:{type:'string',enum:['Add','Normal','Multiply','Screen']}}),(s,p)=>patch(s,{blend:p.value as string}));
register('preview.parameter.shader.set','Set shader enabled','document',objectSchema({value:{type:'boolean'}}),(s,p)=>patch(s,{shader:p.value as boolean}));
const layerInput=objectSchema({id:{type:'string',minLength:1,maxLength:128}});
register('preview.layer.add','Add preview layer','document',empty,s=>{if(s.doc.layers.length>=MAX_LAYERS||s.nextLayer>=LAYER_ALLOCATOR_LIMIT)return s;const id=`layer-${s.nextLayer}`;return {...patch(s,{layers:[{id,name:'New Layer',kind:'UI preview',visible:true,hue:0},...s.doc.layers],selected:id}),nextLayer:s.nextLayer+1};});
register('preview.layer.visibility.toggle','Toggle layer visibility','document',layerInput,(s,p)=>s.doc.layers.some(l=>l.id===p.id)?patch(s,{layers:s.doc.layers.map(l=>l.id===p.id?{...l,visible:!l.visible}:l)}):s);
register('preview.layer.select','Select layer','document',layerInput,(s,p)=>s.doc.layers.some(l=>l.id===p.id)?patch(s,{selected:p.id as string}):s);
// All mutations use the same reversible semantic action registry, including API callers.
register('preview.layer.move','Move layer','document',objectSchema({id:{type:'string',minLength:1,maxLength:128},index:{type:'number',minimum:0,maximum:MAX_LAYERS-2}}),(s,p)=>{
  const from=s.doc.layers.findIndex(l=>l.id===p.id),to=p.index as number;
  if(from<0||s.doc.layers[from].id==='base'||!Number.isInteger(to)||to>=s.doc.layers.length-1||from===to)return s;
  const layers=[...s.doc.layers];const [l]=layers.splice(from,1);layers.splice(to,0,l);return patch(s,{layers});
});
register('preview.layer.duplicate','Duplicate layer','document',layerInput,(s,p)=>{
  const index=s.doc.layers.findIndex(l=>l.id===p.id),original=s.doc.layers[index];
  if(!original||original.id==='base'||s.doc.layers.length>=MAX_LAYERS||s.nextLayer>=LAYER_ALLOCATOR_LIMIT)return s;
  const id=`layer-${s.nextLayer}`,source=original.source??(['ribbon','swirl','strokes'].includes(original.id)?original.id as Layer['source']:undefined);
  const copy:Layer={...original,id,name:original.name.slice(0,72)+' Copy',...(source?{source}:{})};
  const layers=[...s.doc.layers];layers.splice(index,0,copy);return {...patch(s,{layers,selected:id}),nextLayer:s.nextLayer+1};
});
register('preview.layer.delete','Delete layer','document',layerInput,(s,p)=>{
  const index=s.doc.layers.findIndex(l=>l.id===p.id);if(index<0||p.id==='base')return s;
  const layers=s.doc.layers.filter(l=>l.id!==p.id);return patch(s,{layers,selected:s.doc.selected===p.id?layers[Math.min(index,layers.length-1)].id:s.doc.selected});
});
register('preview.layer.opacity.set','Set layer opacity','document',objectSchema({id:{type:'string',minLength:1,maxLength:128},value:{type:'number',minimum:0,maximum:100}}),(s,p)=>{
  const l=s.doc.layers.find(l=>l.id===p.id),value=p.value as number;
  if(!l||!Number.isInteger(value)||(l.opacity??100)===value)return s;
  return patch(s,{layers:s.doc.layers.map(l=>l.id===p.id?{...l,opacity:value}:l)});
});
register('preview.layer.transform.set','Set layer transform','document',objectSchema({id:{type:'string',minLength:1,maxLength:128},x:{type:'number',minimum:-640,maximum:640},y:{type:'number',minimum:-640,maximum:640},rotation:{type:'number',minimum:-180,maximum:180},scale:{type:'number',minimum:25,maximum:200}}),(s,p)=>{
 const l=s.doc.layers.find(l=>l.id===p.id);if(!l||l.id==='base')return s;
 let t:LayerTransform;try{t=validateTransform({x:p.x,y:p.y,rotation:p.rotation,scale:p.scale});}catch{return s;}
 const old=l.transform??IDENTITY_TRANSFORM;if(old.x===t.x&&old.y===t.y&&old.rotation===t.rotation&&old.scale===t.scale)return s;
 return patch(s,{layers:s.doc.layers.map(l=>l.id===p.id?{...l,transform:t}:l)});
});
registry.seal();
export function invoke(id:string,payload:Payload={},source:Source='ui'):Invocation {return {id,payload,source};}
export const action={
  workspace:(value:Workspace)=>invoke('workspace.open',{value}),
  tool:(value:Tool)=>invoke('tool.select',{value}),
  undo:()=>invoke('history.undo'),redo:()=>invoke('history.redo'),
  zoom:(value:number)=>invoke('viewport.zoom',{value:Math.max(25,Math.min(200,value))}),
  hints:()=>invoke('workspace.hints.toggle'),
  parameter:(key:NumericParameter,value:number)=>invoke(`preview.parameter.${key}.set`,{value}),
  blend:(value:string)=>invoke('preview.parameter.blend.set',{value}),
  shader:(value:boolean)=>invoke('preview.parameter.shader.set',{value}),
  addLayer:()=>invoke('preview.layer.add'),
  toggleLayer:(id:string)=>invoke('preview.layer.visibility.toggle',{id}),
  selectLayer:(id:string)=>invoke('preview.layer.select',{id}),
  moveLayer:(id:string,index:number)=>invoke('preview.layer.move',{id,index}),
  duplicateLayer:(id:string)=>invoke('preview.layer.duplicate',{id}),
  deleteLayer:(id:string)=>invoke('preview.layer.delete',{id}),
  layerTransform:(id:string,t:LayerTransform)=>invoke('preview.layer.transform.set',{id,...t}),
  layerOpacity:(id:string,value:number)=>invoke('preview.layer.opacity.set',{id,value}),
};
export function commands(query:string) {return registry.list().flatMap(d=>(d.commands??[]).map(c=>({...c,id:d.id}))).filter(c=>c.label.toLowerCase().includes(query.toLowerCase()));}
export function shortcut(shift:boolean):Invocation|undefined {const d=registry.list().find(d=>d.shortcut===(shift?'Mod+Shift+Z':'Mod+Z'));return d?invoke(d.id,{},'keyboard'):undefined;}
