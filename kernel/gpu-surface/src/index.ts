/** B026: pure presentation policy and lifecycle model. No live GPU handles or transport. */
export type Extent=Readonly<{width:number;height:number}>;
export type SurfaceFormat='bgra8unorm-srgb'|'rgba8unorm-srgb';
export type AlphaMode='opaque'|'premultiplied';
export type SurfaceCapabilities=Readonly<{formats:readonly string[];presentModes:readonly string[];alphaModes:readonly string[];renderAttachment:boolean;maxDimension:number}>;
export type SurfaceConfig=Readonly<Extent&{format:SurfaceFormat;presentMode:'fifo';alphaMode:AlphaMode;frameLatency:2}>;
export type SurfaceState='suspended'|'ready'|'acquired'|'reconfigure'|'terminal';
export type SurfaceFailure='timeout'|'outdated'|'lost'|'out-of-memory'|'device-lost';
export class SurfacePolicyError extends Error {readonly code:'INVALID_INPUT'|'UNSUPPORTED'|'INVALID_STATE'|'STALE_FRAME';constructor(code:SurfacePolicyError['code'],message:string){super(message);this.code=code;this.name='SurfacePolicyError';}}
const fail=(code:SurfacePolicyError['code'],m:string):never=>{throw new SurfacePolicyError(code,m);};
function dimension(v:number){if(!Number.isSafeInteger(v)||v<0||v>0xffffffff)fail('INVALID_INPUT','expected unsigned physical pixel dimension');return v;}
function extent(v:Extent):Extent{return Object.freeze({width:dimension(v.width),height:dimension(v.height)});}
function choices(v:readonly string[]):readonly string[]{if(!Array.isArray(v)||v.length>64||v.some(x=>typeof x!=='string'||x.length>128))return fail('INVALID_INPUT','invalid capability list');return Object.freeze([...v]);}
function capabilities(c:SurfaceCapabilities):SurfaceCapabilities{if(typeof c.renderAttachment!=='boolean'||dimension(c.maxDimension)===0)return fail('INVALID_INPUT','invalid device capabilities');return Object.freeze({formats:choices(c.formats),presentModes:choices(c.presentModes),alphaModes:choices(c.alphaModes),renderAttachment:c.renderAttachment,maxDimension:c.maxDimension});}
/** Physical pixels, opaque content, explicit sRGB target; never silently downscale or use a linear target. */
export function negotiateSurface(raw:SurfaceCapabilities,size:Extent):SurfaceConfig|null{
  const c=capabilities(raw),s=extent(size);
  if(s.width===0||s.height===0)return null;
  if(s.width>c.maxDimension||s.height>c.maxDimension)return fail('UNSUPPORTED','extent exceeds negotiated device limit');
  const format=(['bgra8unorm-srgb','rgba8unorm-srgb'] as const).find(x=>c.formats.includes(x));
  const alphaMode=(['opaque','premultiplied'] as const).find(x=>c.alphaModes.includes(x));
  if(!format||!alphaMode||!c.renderAttachment||!c.presentModes.includes('fifo'))return fail('UNSUPPORTED','no supported sRGB FIFO render surface');
  return Object.freeze({...s,format,presentMode:'fifo',alphaMode,frameLatency:2});
}
export type FrameLease=Readonly<{generation:number;sequence:number}>;
export type SurfaceSnapshot=Readonly<{state:SurfaceState;generation:number;config:SurfaceConfig|null;presented:number;discarded:number;timeouts:number;lastFailure:SurfaceFailure|null}>;
/** Host-local model. Leases are identity-checked and cannot be serialized/replayed. */
export class SurfaceLifecycle {
  #caps:SurfaceCapabilities;#state:SurfaceState='suspended';#generation=0;#config:SurfaceConfig|null=null;#lease:FrameLease|null=null;#sequence=0;#presented=0;#discarded=0;#timeouts=0;#lastFailure:SurfaceFailure|null=null;
  constructor(caps:SurfaceCapabilities){this.#caps=capabilities(caps);}
  snapshot():SurfaceSnapshot{return Object.freeze({state:this.#state,generation:this.#generation,config:this.#config,presented:this.#presented,discarded:this.#discarded,timeouts:this.#timeouts,lastFailure:this.#lastFailure});}
  configure(size:Extent):SurfaceSnapshot{
    if(this.#state==='terminal'||this.#lease)return fail('INVALID_STATE','cannot configure terminal surface or live frame');
    let config:SurfaceConfig|null;try{config=negotiateSurface(this.#caps,size);}catch(e){if(e instanceof SurfacePolicyError&&e.code==='UNSUPPORTED'){this.#config=null;this.#state='suspended';this.#generation++;}throw e;}this.#config=config;this.#generation++;this.#state=config?'ready':'suspended';return this.snapshot();
  }
  acquire():FrameLease{if(this.#state!=='ready')return fail('INVALID_STATE','surface not ready');const lease=Object.freeze({generation:this.#generation,sequence:++this.#sequence});this.#lease=lease;this.#state='acquired';return lease;}
  #finish(lease:FrameLease){if(!this.#lease||lease!==this.#lease)return fail('STALE_FRAME','frame lease is stale or foreign');this.#lease=null;this.#state='ready';}
  present(lease:FrameLease):SurfaceSnapshot{this.#finish(lease);this.#presented++;return this.snapshot();}
  discard(lease:FrameLease):SurfaceSnapshot{this.#finish(lease);this.#discarded++;return this.snapshot();}
  failure(reason:SurfaceFailure):SurfaceSnapshot{
    if(!['timeout','outdated','lost','out-of-memory','device-lost'].includes(reason))return fail('INVALID_INPUT','unknown surface failure');
    if(this.#state==='terminal'||(this.#state!=='ready'&&reason!=='device-lost'&&reason!=='out-of-memory'))return fail('INVALID_STATE','unexpected surface failure');
    this.#lastFailure=reason;
    if(reason==='device-lost'||reason==='out-of-memory'){if(this.#lease){this.#discarded++;this.#lease=null;}this.#config=null;this.#state='terminal';}
    else if(reason==='timeout'){this.#timeouts++;}
    else {this.#config=null;this.#state='reconfigure';}
    return this.snapshot();
  }
}
