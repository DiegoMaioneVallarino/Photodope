/** B042: bounded editable snapshot of the current product-specific layer recipe.
 * The source catalog is versioned independently of the application. No external paths or code. */
import {initialDocument,initialState} from './preview-state.ts';
import type {State} from './preview-state.ts';
import type {Layer,PreviewDocument} from './contracts.ts';
import {MAX_LAYERS,LAYER_ALLOCATOR_LIMIT} from './contracts.ts';
import {describeLayers,compileCanvasLayers} from './canvas-layers.ts';
import {validateTransform} from './layer-transform.ts';
export const DOCUMENT_LIMITS=Object.freeze({bytes:128*1024,nextLayer:LAYER_ALLOCATOR_LIMIT});
export const DOCUMENT_FORMAT='photodope.canvas';
export const SOURCE_CATALOG='aurora-strokes@1';
export type CanvasDocument=Readonly<{format:typeof DOCUMENT_FORMAT;version:1;sourceCatalog:typeof SOURCE_CATALOG;nextLayer:number;document:PreviewDocument}>;
const record=(v:unknown,required:string[],optional:string[]=[]):Record<string,unknown>=>{
 if(!v||typeof v!=='object'||Array.isArray(v)||!required.every(k=>Object.hasOwn(v,k))||Object.keys(v).some(k=>!required.includes(k)&&!optional.includes(k)))throw new TypeError('Invalid document fields');return v as Record<string,unknown>;
};
const text=(v:unknown,max:number):string=>{if(typeof v!=='string'||v.length<1||v.length>max||/[\u0000-\u001f\u007f]/.test(v))throw new TypeError('Invalid document text');return v;};
const num=(v:unknown,min:number,max:number):number=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw new RangeError('Invalid document number');return v||0;};
const bool=(v:unknown):boolean=>{if(typeof v!=='boolean')throw new TypeError('Invalid document boolean');return v;};
function layer(raw:unknown):Layer{
 const r=record(raw,['id','name','kind','visible','hue'],['source','opacity','transform']);
 const l:Layer={id:text(r.id,128),name:text(r.name,128),kind:text(r.kind,128),visible:bool(r.visible),hue:num(r.hue,0,360)};
 if(Object.hasOwn(r,'source')){if(r.source!=='ribbon'&&r.source!=='swirl'&&r.source!=='strokes')throw new TypeError('Invalid source');l.source=r.source;}
 if(Object.hasOwn(r,'opacity'))l.opacity=num(r.opacity,0,100);
 if(Object.hasOwn(r,'transform'))l.transform=validateTransform(r.transform);
 return l;
}
export function validateCanvasDocument(raw:unknown):CanvasDocument{
 const r=record(raw,['format','version','sourceCatalog','nextLayer','document']);
 if(r.format!==DOCUMENT_FORMAT||r.version!==1||r.sourceCatalog!==SOURCE_CATALOG)throw new RangeError('Unsupported canvas format, version or source catalog');
 const d=record(r.document,['layers','selected','size','flow','blend','shader','pressure','tilt','turbulence','detail']);
 if(!Array.isArray(d.layers)||d.layers.length<1||d.layers.length>MAX_LAYERS)throw new RangeError('Invalid layer count');
 const layers=d.layers.map(layer);describeLayers(layers);
 const selected=text(d.selected,128);if(!layers.some(l=>l.id===selected))throw new RangeError('Invalid selected layer');
 if(typeof d.blend!=='string'||!['Add','Normal','Multiply','Screen'].includes(d.blend))throw new RangeError('Invalid blend');
 const nextLayer=num(r.nextLayer,1,DOCUMENT_LIMITS.nextLayer);if(!Number.isSafeInteger(nextLayer)||layers.some(l=>l.id.startsWith('layer-')&&Number(l.id.slice(6))>=nextLayer))throw new RangeError('Invalid layer allocator');
 const document:PreviewDocument={layers,selected,size:num(d.size,1,256),flow:num(d.flow,0,100),blend:d.blend,shader:bool(d.shader),pressure:num(d.pressure,0,100),tilt:num(d.tilt,0,100),turbulence:num(d.turbulence,0,100),detail:num(d.detail,0,100)};
 return {format:DOCUMENT_FORMAT,version:1,sourceCatalog:SOURCE_CATALOG,nextLayer,document};
}
export function encodeCanvasDocument(s:Pick<State,'doc'|'nextLayer'>):string{
 const value=validateCanvasDocument({format:DOCUMENT_FORMAT,version:1,sourceCatalog:SOURCE_CATALOG,nextLayer:s.nextLayer,document:s.doc});
 return JSON.stringify(value,null,2)+'\n';
}
export function decodeCanvasDocument(value:string):CanvasDocument{
 if(typeof value!=='string'||value.length>DOCUMENT_LIMITS.bytes||new TextEncoder().encode(value).length>DOCUMENT_LIMITS.bytes)throw new RangeError('Document exceeds byte limit');
 return validateCanvasDocument(JSON.parse(value));
}
export function decodeCanvasBytes(bytes:Uint8Array):CanvasDocument{
 if(!(bytes instanceof Uint8Array)||bytes.byteLength>DOCUMENT_LIMITS.bytes)throw new RangeError('Document exceeds byte limit');
 return decodeCanvasDocument(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export function newCanvasDocument():CanvasDocument{
 return validateCanvasDocument({format:DOCUMENT_FORMAT,version:1,sourceCatalog:SOURCE_CATALOG,nextLayer:1,document:{...initialDocument,layers:[{...initialDocument.layers.at(-1)!,visible:false}],selected:'base'}});
}
/** Host lifecycle boundary, not a normal undoable operation. Validate and compile before replacing.
 * A new document baseline cannot replay or undo edits belonging to the previous document. */
export function replaceCanvasDocument(s:State,raw:unknown,expectedRevision:number):State{
 if(expectedRevision!==s.revision)throw new Error('Document changed before opening');
 if(!Number.isSafeInteger(s.revision)||s.revision>=Number.MAX_SAFE_INTEGER)throw new RangeError('Revision exhausted');
 const file=validateCanvasDocument(raw);compileCanvasLayers(file.document.layers);
 return {...initialState,doc:file.document,nextLayer:file.nextLayer,past:[],future:[],headOperation:null,nextOperation:s.nextOperation,revision:s.revision+1};
}
