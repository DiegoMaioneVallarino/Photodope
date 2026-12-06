/** B028 bounded, host-owned compute job ABI. No GPU calls in this module. */
export const TILE_LIMITS=Object.freeze({dimension:1024,pixels:65536,inputPixels:524288,blurSamples:16777216,maxJobs:64,maxBatchFloats:2097152,tolerance:0.00002});
export type TileJob=Readonly<{op:number;width:number;height:number;offsetX:number;offsetY:number;docWidth:number;docHeight:number;size:number;vertical:boolean;inputX:number;inputY:number;inputWidth:number;inputHeight:number;a:readonly number[];b:readonly number[];inputA:readonly number[];inputB:readonly number[]}>;
const keys=['op','width','height','offsetX','offsetY','docWidth','docHeight','size','vertical','inputX','inputY','inputWidth','inputHeight','a','b','inputA','inputB'];
const fail=(s:string):never=>{throw new RangeError(s);};
function integer(v:unknown,min:number,max:number,name:string):number{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)return fail(name);return v;}
function pixels(v:unknown,n:number):readonly number[]{if(!Array.isArray(v)||v.length!==n*4)return fail('pixel length');const a=Array.from(v,x=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0||x>1)return fail('pixel channel');return Math.fround(x);});for(let i=0;i<a.length;i+=4)if(a[i]>a[i+3]||a[i+1]>a[i+3]||a[i+2]>a[i+3])fail('premultiplied pixel');return Object.freeze(a);}
export function normalizeJob(raw:unknown):TileJob{
 if(!raw||typeof raw!=='object'||Object.getPrototypeOf(raw)!==Object.prototype)return fail('job object');const r=raw as Record<string,unknown>;if(Reflect.ownKeys(r).length!==keys.length||keys.some(k=>!Object.hasOwn(r,k)||!('value'in Object.getOwnPropertyDescriptor(r,k)!)))return fail('job fields');
 const op=integer(r.op,0,4,'operator'),width=integer(r.width,1,TILE_LIMITS.dimension,'width'),height=integer(r.height,1,TILE_LIMITS.dimension,'height'),docWidth=integer(r.docWidth,1,0x7fffffff,'docWidth'),docHeight=integer(r.docHeight,1,0x7fffffff,'docHeight'),offsetX=integer(r.offsetX,0,docWidth-width,'offsetX'),offsetY=integer(r.offsetY,0,docHeight-height,'offsetY');
 const n=width*height;if(n>TILE_LIMITS.pixels)fail('tile pixel budget');const size=integer(r.size,op===2?1:0,op===2?1024:op===3?64:0,'size');if(typeof r.vertical!=='boolean'||(op!==1&&r.vertical))return fail('vertical');
 const inputX=integer(r.inputX,0,docWidth,'inputX'),inputY=integer(r.inputY,0,docHeight,'inputY'),inputWidth=integer(r.inputWidth,0,docWidth-inputX,'inputWidth'),inputHeight=integer(r.inputHeight,0,docHeight-inputY,'inputHeight');
 const l=op===3?Math.max(0,offsetX-size):op===4?offsetX:0,t=op===3?Math.max(0,offsetY-size):op===4?offsetY:0,w=op===3?Math.min(docWidth,offsetX+width+size)-l:op===4?width:0,h=op===3?Math.min(docHeight,offsetY+height+size)-t:op===4?height:0;
 if(inputX!==l||inputY!==t||inputWidth!==w||inputHeight!==h||w*h>TILE_LIMITS.inputPixels)fail('input ROI');if(op===3&&n*(2*size+1)**2>TILE_LIMITS.blurSamples)fail('blur work budget');
 return Object.freeze({op,width,height,offsetX,offsetY,docWidth,docHeight,size,vertical:r.vertical,inputX,inputY,inputWidth,inputHeight,a:pixels(r.a,1),b:pixels(r.b,1),inputA:pixels(r.inputA,w*h),inputB:pixels(r.inputB,op===4?n:0)});
}
export function dispatchShape(raw:unknown){const j=normalizeJob(raw);return Object.freeze({x:Math.ceil(j.width/8),y:Math.ceil(j.height/8),z:1,outputBytes:j.width*j.height*16,parameterBytes:80,logicalBufferBytes:80+Math.max(16,j.inputA.length*4)+Math.max(16,j.inputB.length*4)+j.width*j.height*32});}
/** CPU model of the shader ABI, not a WGSL interpreter or hardware test. */
export function modelTile(raw:unknown):Float32Array{const j=normalizeJob(raw),out=new Float32Array(j.width*j.height*4),f=Math.fround;
 for(let y=0;y<j.height;y++)for(let x=0;x<j.width;x++){const gx=x+j.offsetX,gy=y+j.offsetY,i=(y*j.width+x)*4;let p=[...j.a];
 if(j.op===1){const t=f(j.vertical?gy/Math.max(1,j.docHeight-1):gx/Math.max(1,j.docWidth-1));p=p.map((v,c)=>f(v+f(f(j.b[c]-v)*t)));}
 if(j.op===2)p=[...((Math.floor(gx/j.size)+Math.floor(gy/j.size))%2===0?j.a:j.b)];
 if(j.op===3){p=[0,0,0,0];const correction=[0,0,0,0];let n=0;for(let yy=Math.max(j.inputY,gy-j.size);yy<Math.min(j.inputY+j.inputHeight,gy+j.size+1);yy++)for(let xx=Math.max(j.inputX,gx-j.size);xx<Math.min(j.inputX+j.inputWidth,gx+j.size+1);xx++){const k=((yy-j.inputY)*j.inputWidth+xx-j.inputX)*4;n++;for(let c=0;c<4;c++){const v=f(j.inputA[k+c]-correction[c]),s=f(p[c]+v);correction[c]=f(f(s-p[c])-v);p[c]=s;}}p=p.map(v=>f(v/n));}
 if(j.op===4){const k=f(1-j.inputB[i+3]);p=[0,1,2,3].map(c=>f(j.inputB[i+c]+f(j.inputA[i+c]*k)));}
 const a=Math.max(0,Math.min(1,p[3]));for(let c=0;c<3;c++)out[i+c]=Math.max(0,Math.min(a,p[c]));out[i+3]=a;
 }return out;}
export function comparePixels(actual:ArrayLike<number>,expected:ArrayLike<number>){if(actual.length!==expected.length||actual.length%4!==0)fail('comparison length');let maxError=0,mismatches=0;for(let i=0;i<actual.length;i++){const a=actual[i],b=expected[i],e=Math.abs(a-b);if(!Number.isFinite(e)||a<0||a>1||b<0||b>1)fail('invalid comparison channel');maxError=Math.max(maxError,e);if(e>TILE_LIMITS.tolerance)mismatches++;}return Object.freeze({channels:actual.length,maxError,mismatches,passed:mismatches===0});}
