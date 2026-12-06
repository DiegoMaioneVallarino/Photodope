/** B024: reproducible cross-layer reference conformance. The oracle is deliberately
 * independent of the planner, cache, scheduler and production integral-image blur.
 * It implements only the fixed six-node fixture topology, not a general renderer. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CpuReferenceSession,CpuSpatialSession,CpuScheduledSession} from '@graphics/headless';
import {Rational} from '@graphics/kernel-time';
const read=n=>JSON.parse(readFileSync(new URL(`../../fixtures/${n}.json`,import.meta.url),'utf8'));
export const spec=Object.freeze(read('graph-conformance-v1'));
const template=read('cpu-graph-v1'),requestTemplate=read('cpu-request-v1');
const wire=(n,d=1)=>Rational.of(BigInt(n),BigInt(d)).toWire();
const set=(g,id,value)=>{g.parameters.find(p=>p.id===id).source={kind:'constant',value};};
const bounds=g=>{const {unit,...r}=g.spatial;return r;};
const request=(region,time)=>{const q=structuredClone(requestTemplate);q.request.region=region;q.request.time.seconds=time;return JSON.stringify(q);};
const f32=Math.fround;
const pack=p=>{const a=Math.max(0,Math.min(1,p[3]));return [0,1,2].map(c=>f32(Math.max(0,Math.min(a,p[c])))).concat(f32(a));};
const premul=c=>[c[0]*c[3],c[1]*c[3],c[2]*c[3],c[3]];
const over=(bg,fg)=>pack(fg.map((v,c)=>v+bg[c]*(1-fg[3])));
export function oracle(g,values,roi=bounds(g)){
  const b=bounds(g),v=values,base=pack(premul(v.base)),a=pack(premul(v.a)),z=pack(premul(v.b)),start=premul(v.start),end=premul(v.end),size=Math.ceil(v.size),rad=Math.ceil(v.radius);
  const checker=(x,y)=>(Math.floor((x-b.x)/size)+Math.floor((y-b.y)/size))%2===0?a:z;
  const out=new Float32Array(roi.width*roi.height*4);let i=0;
  for(let y=roi.y;y<roi.y+roi.height;y++)for(let x=roi.x;x<roi.x+roi.width;x++){
    const t=v.vertical?(y-b.y)/Math.max(1,b.height-1):(x-b.x)/Math.max(1,b.width-1);
    const gradient=pack(start.map((c,k)=>c+(end[k]-c)*t));
    const sum=[0,0,0,0];let n=0;
    for(let yy=Math.max(b.y,y-rad);yy<=Math.min(b.y+b.height-1,y+rad);yy++)for(let xx=Math.max(b.x,x-rad);xx<=Math.min(b.x+b.width-1,x+rad);xx++){
      const p=checker(xx,yy);for(let c=0;c<4;c++)sum[c]+=p[c];n++;
    }
    out.set(over(over(base,gradient),pack(sum.map(c=>c/n))),i);i+=4;
  }
  return out;
}
export function floats(bytes){const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);return Float32Array.from({length:bytes.byteLength/4},(_,i)=>v.getFloat32(i*4,true));}
export function compare(actual,expected,label){assert.equal(actual.length,expected.length,label+' length');let max=0;for(let i=0;i<actual.length;i++){
  const error=Math.abs(actual[i]-expected[i]);assert.ok(Number.isFinite(error)&&error<=spec.absoluteChannelTolerance,`${label} channel ${i}: ${actual[i]} vs ${expected[i]}`);max=Math.max(max,error);
}return max;}
function crop(bytes,b,r){const out=new Uint8Array(r.width*r.height*16);for(let y=0;y<r.height;y++){const i=((r.y-b.y+y)*b.width+r.x-b.x)*16;out.set(bytes.subarray(i,i+r.width*16),y*r.width*16);}return out;}
function generator(seed){let state=seed>>>0;return n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/4294967296*n);};}
export function cases(){const rand=generator(spec.seed),result=[];
  for(let i=0;i<spec.cases;i++){
    const g=structuredClone(template),w=i%12===0?1:1+rand(40),h=i%13===0?1:1+rand(35);
    Object.assign(g.spatial,{x:rand(81)-40,y:rand(81)-40,width:w,height:h});
    const color=()=>Array.from({length:4},()=>rand(17)/16);
    const values={base:color(),start:color(),end:color(),a:color(),b:color(),vertical:i%2===0,size:1+rand(7)/2,radius:0};
    if(i%8===0)values.a[3]=0;if(i%9===0)values.b[3]=1;
    const first=[0,.5,1,2.5,4,8][i%6],last=[1,2,4,6][i%4],sample=i%9,time=wire(sample,4);
    values.radius=first+(last-first)*(sample/8);
    for(const [id,value] of Object.entries(values))set(g,id,value);
    g.parameters.find(p=>p.id==='radius').source={kind:'keyframes',keys:[{time:wire(0),value:first,interpolation:'linear'},{time:wire(2),value:last,interpolation:'linear'}]};
    const dx=rand(w),dy=rand(h),roi={x:g.spatial.x+dx,y:g.spatial.y+dy,width:1+rand(w-dx),height:1+rand(h-dy)};
    if(i%3===0)Object.assign(roi,bounds(g));
    result.push({id:`matrix-${String(i+1).padStart(2,'0')}`,g,values,roi,time,tileSize:spec.tileSizes[i%spec.tileSizes.length]});
  }return result;
}
export function checkCase(c){const {g,values,roi,time,tileSize,id}=c,b=bounds(g),text=JSON.stringify(g),q=request(roi,time),fullQ=request(b,time),reference=new CpuReferenceSession(),spatial=new CpuSpatialSession(),scheduled=new CpuScheduledSession();
  const full=reference.render(text,fullQ),tight=reference.render(text,q),tiles=spatial.render(text,q,tileSize),route=scheduled.render(text,q);
  const expected=oracle(g,values,roi),fullExpected=oracle(g,values),errors={
    oracleFull:compare(floats(full.root),fullExpected,id+' full oracle'),
    oracleROI:compare(floats(tight.root),expected,id+' ROI oracle'),
    crop:compare(floats(tight.root),floats(crop(full.root,b,roi)),id+' crop'),
    tiles:compare(floats(tiles.root),expected,id+' tiles oracle'),
    tiledVsROI:compare(floats(tiles.root),floats(tight.root),id+' tiled ROI')};
  assert.deepEqual(route.root,tight.root,id+' scheduled bytes');
  const repeat=scheduled.render(text,q);assert.equal(repeat.statistics.evaluated,0,id+' warm scheduler');assert.deepEqual(repeat.root,route.root);
  const warmTiles=spatial.render(text,q,tileSize);assert.equal(warmTiles.statistics.evaluated,0,id+' warm tiles');assert.deepEqual(warmTiles.root,tiles.root);
  const reordered=structuredClone(g);for(const k of ['nodes','edges','parameters'])reordered[k].reverse();assert.deepEqual(new CpuScheduledSession().render(JSON.stringify(reordered),q).root,route.root,id+' reordered document');
  const edited=structuredClone(g),changed={...values,radius:values.radius===0?1.25:0};set(edited,'radius',changed.radius);
  const editedText=JSON.stringify(edited),warm=scheduled.render(editedText,q),cold=new CpuScheduledSession().render(editedText,q),warmSpatial=spatial.render(editedText,q,tileSize),coldSpatial=new CpuSpatialSession().render(editedText,q,tileSize);
  assert.deepEqual(warm.root,cold.root,id+' incremental scheduled');assert.deepEqual(warmSpatial.root,coldSpatial.root,id+' incremental tiled');
  errors.edited=compare(floats(warm.root),oracle(edited,changed,roi),id+' edited oracle');errors.editedTiles=compare(floats(warmSpatial.root),floats(warm.root),id+' edited tiles');
  // A radius edit can change the producer ROI even when the producer's parameters
  // are unchanged. Exact-request retention must not claim reuse of a different halo.
  const halo=r=>{const n=Math.ceil(r);return [Math.max(b.x,roi.x-n),Math.max(b.y,roi.y-n),Math.min(b.x+b.width,roi.x+roi.width+n),Math.min(b.y+b.height,roi.y+roi.height+n)];};
  const haloChanged=JSON.stringify(halo(values.radius))!==JSON.stringify(halo(changed.radius));
  const affected=['blur','mix',...(haloChanged?['checker']:[])].sort();
  assert.deepEqual(warm.trace.filter(t=>t.status==='evaluated').map(t=>t.node).sort(),affected,id+' exact affected nodes');
  assert.equal(warm.statistics.evaluated,affected.length);assert.equal(warm.statistics.reused,6-affected.length);
  return {id,pixels:b.width*b.height,roiPixels:roi.width*roi.height,tiles:tiles.tiles.length,maxAbsoluteError:Math.max(...Object.values(errors)),haloChanged,editEvaluated:warm.statistics.evaluated,scheduledByteEqual:true,incrementalByteEqual:true};
}
export function knownAnswer(){const g=structuredClone(template),k=spec.knownAnswer;Object.assign(g.spatial,{width:k.width,height:k.height});for(const id of ['base','start','end','a','b','size','radius'])set(g,id,k[id]);set(g,'vertical',false);const q=request(bounds(g),wire(1)),r=new CpuReferenceSession().render(JSON.stringify(g),q),expected=Array.from({length:k.width*k.height},()=>k.expectedPremultipliedPixel).flat();assert.deepEqual([...floats(r.root)],expected);return {pixels:k.width*k.height,expectedPixel:k.expectedPremultipliedPixel,exact:true};}
export function checkTemporal(){const c=cases()[17],g=c.g,q=t=>request(bounds(g),wire(t,4)),text=JSON.stringify(g),s=new CpuSpatialSession();const samples=[0,1,4,8];const before=samples.map(t=>s.render(text,q(t),16));for(const [i,t] of samples.entries()){const a=s.render(text,q(t),16);assert.equal(a.statistics.evaluated,0);assert.deepEqual(a.root,before[i].root);}
  const dirty=s.invalidateTimeRange({document:g.id,node:'checker',clock:g.temporal.clock,start:wire(1,4),end:wire(1)});assert.ok(dirty.removed>0);
  for(const [i,t] of samples.entries()){const a=s.render(text,q(t),16);assert.equal(a.statistics.evaluated>0,t===1);assert.deepEqual(a.root,before[i].root);}
  return {samples:samples.length,invalidatedSamples:1,removed:dirty.removed,exact:true};}
export function checkFailure(){const c=cases()[5],text=JSON.stringify(c.g),q=request(c.roi,c.time),s=new CpuScheduledSession(),a=s.render(text,q),before=s.cache;const bad=structuredClone(c.g);set(bad,'base',[2,0,0,1]);assert.throws(()=>s.render(JSON.stringify(bad),q),/color requires/);assert.deepEqual(s.cache,before);assert.throws(()=>s.render(text,q,{maxDeclaredBytes:1}),e=>e.code==='BUDGET');assert.deepEqual(s.cache,before);const b=s.render(text,q);assert.deepEqual(b.root,a.root);assert.equal(b.statistics.evaluated,0);return {rejectedRuns:2,cachePreserved:true};}
