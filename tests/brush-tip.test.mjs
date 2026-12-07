import test from 'node:test';import assert from 'node:assert/strict';
import {SharedRenderSession} from '@graphics/headless';
import {paintGraph} from '@photodope/desktop/paint-host';
function graph(geometry=[40.5,40.5,12,6],angle=0,hardness=1,color=[1,0,0,.5]){
 const base=paintGraph({version:1,strokes:[]}),g=JSON.parse(base.graph),q=JSON.parse(base.request);
 const param=(id,value)=>{g.parameters.push({id,type:Array.isArray(value)?{kind:'vector',size:value.length}:{kind:'number'},source:{kind:'constant',value}});return id;};
 g.nodes.push({id:'tip',operator:'stroke.tip',version:1,parameters:{geometry:param('geometry',geometry),angle:param('angle',angle),hardness:param('hardness',hardness),color:param('ink',color)},resources:{}});g.edges.push({from:{node:'paper',port:'image'},to:{node:'tip',port:'background'}});g.outputs.main.node='tip';q.node='tip';return {g,q};
}
const render=(g,q,s=new SharedRenderSession())=>s.render(JSON.stringify(g),JSON.stringify(q));
const at=(r,x,y,c=0)=>new DataView(r.root.buffer,r.root.byteOffset,r.root.byteLength).getFloat32(((y-r.region.y)*r.region.width+x-r.region.x)*16+c*4,true);
test('center source over and outside unchanged',()=>{const {g,q}=graph();const r=render(g,q);assert.ok(Math.abs(at(r,40,40)-.5125)<1e-7);assert.equal(at(r,0,0),Math.fround(.025));assert.equal(at(r,40,40,3),1);});
test('rotation exchanges axes',()=>{const a=graph(),b=graph(undefined,90);assert.ok(at(render(a.g,a.q),49,40)>.5);assert.equal(at(render(b.g,b.q),49,40),Math.fround(.025));});
test('softness reduces edge coverage',()=>{const a=graph(),b=graph(undefined,0,0);assert.ok(at(render(a.g,a.q),49,40)>at(render(b.g,b.q),49,40));});
test('zero opacity identity',()=>{const {g,q}=graph(undefined,0,1,[1,0,0,0]);const r=render(g,q);assert.equal(at(r,40,40),Math.fround(.025));});
test('regional output byte identical',()=>{const {g,q}=graph(undefined,35,.4),s=new SharedRenderSession(),full=render(g,q,s);q.request.region={x:30,y:30,width:20,height:20};const roi=render(g,q,s);for(let y=0;y<20;y++)assert.deepEqual(roi.root.subarray(y*320,(y+1)*320),full.root.subarray(((y+30)*320+30)*16,((y+30)*320+50)*16));});
test('warm cache deterministic',()=>{const {g,q}=graph(),s=new SharedRenderSession(),a=render(g,q,s),b=render(g,q,s);assert.deepEqual(a.root,b.root);assert.equal(b.statistics.evaluated,0);});
for(const geometry of [[0,0,0,1],[0,0,726,1],[1e8,0,1,1]])test('invalid geometry '+geometry,()=>{const {g,q}=graph(geometry);assert.throws(()=>render(g,q));});

// Independent numerical oracle: compare the rotated elliptical ramp against
// an explicit grid of subpixel centers on a transparent background.
test('rotated soft tip matches independent coverage oracle',()=>{
 const geometry=[40.3,39.7,7.2,3.1],angle=37,h=.35,ink=[.2,.6,.9,.65];
 const {g,q}=graph(geometry,angle,h,ink);g.parameters.find(p=>p.id==='paper-color').source.value=[0,0,0,0];
 q.request.region={x:30,y:30,width:21,height:21};const r=render(g,q),theta=angle*Math.PI/180;
 for(let y=30;y<51;y++)for(let x=30;x<51;x++){
  let sum=0;
  for(const sy of [.125,.375,.625,.875])for(const sx of [.125,.375,.625,.875]){
   const dx=x+sx-geometry[0],dy=y+sy-geometry[1],d=Math.sqrt((dx*Math.cos(theta)+dy*Math.sin(theta))**2/geometry[2]**2+(-dx*Math.sin(theta)+dy*Math.cos(theta))**2/geometry[3]**2);
   sum+=Math.max(0,Math.min(1,(1-d)/(1-h)));
  }
  const alpha=sum/16*ink[3];assert.ok(Math.abs(at(r,x,y,3)-alpha)<1e-7);
  for(let c=0;c<3;c++)assert.ok(Math.abs(at(r,x,y,c)-alpha*ink[c])<1e-7);
 }
});
test('overlapping translucent tips accumulate alpha by source-over',()=>{
 const {g,q}=graph([40.5,40.5,12,6],0,1,[1,0,0,.5]);g.parameters.find(p=>p.id==='paper-color').source.value=[0,0,0,0];
 g.parameters.push({id:'ink2',type:{kind:'vector',size:4},source:{kind:'constant',value:[0,0,1,.5]}});
 g.nodes.push({...g.nodes.at(-1),id:'tip2',parameters:{...g.nodes.at(-1).parameters,color:'ink2'}});
 g.edges.push({from:{node:'tip',port:'image'},to:{node:'tip2',port:'background'}});g.outputs.main.node='tip2';q.node='tip2';
 const r=render(g,q);assert.deepEqual([0,1,2,3].map(c=>at(r,40,40,c)),[.25,0,.5,.75]);
});
test('off-canvas tip leaves background bytes unchanged',()=>{const {g,q}=graph([-100,-100,12,6]);const r=render(g,q);const base=paintGraph({version:1,strokes:[]});assert.deepEqual(r.root,new SharedRenderSession().render(base.graph,base.request).root);});
test('tip intersecting document boundary matches cropped region',()=>{const {g,q}=graph([-.5,2,12,6],-37,.2),s=new SharedRenderSession(),full=render(g,q,s);q.request.region={x:0,y:0,width:12,height:10};const roi=render(g,q,s);for(let y=0;y<10;y++)assert.deepEqual(roi.root.subarray(y*192,(y+1)*192),full.root.subarray(y*320*16,y*320*16+192));});
