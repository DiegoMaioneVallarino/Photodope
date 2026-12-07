import test from 'node:test';import assert from 'node:assert/strict';
import {SharedRenderSession} from '@graphics/headless';import {paintGraph} from '@photodope/desktop/paint-host';
function graph(n=4,flow=.2,opacity=.5){
 const base=paintGraph({version:1,strokes:[]}),g=JSON.parse(base.graph),q=JSON.parse(base.request);
 const param=(id,value)=>{g.parameters.push({id,type:Array.isArray(value)?{kind:'vector',size:value.length}:{kind:'number'},source:{kind:'constant',value}});return id;};
 const add=(id,operator,parameters,inputs)=>{g.nodes.push({id,operator,version:1,parameters,resources:{}});for(const [port,node] of Object.entries(inputs))g.edges.push({from:{node,port:'image'},to:{node:id,port}});};
 add('clear','cpu.solid',{color:param('clear-color',[0,0,0,0])},{});let prev='clear';
 for(let i=0;i<n;i++){const id='dab-'+i;add(id,'stroke.tip',{geometry:param(id+'-g',[40.5,40.5,12,6]),angle:param(id+'-a',0),hardness:param(id+'-h',1),color:param(id+'-c',[1,0,0,flow])},{background:prev});prev=id;}
 add('finish','stroke.finish',{opacity:param('stroke-opacity',opacity)},{background:'paper',stroke:prev});g.outputs.main.node='finish';q.node='finish';return {g,q};
}
const render=({g,q},s=new SharedRenderSession())=>s.render(JSON.stringify(g),JSON.stringify(q));
const at=(r,x=40,y=40,c=0)=>new DataView(r.root.buffer,r.root.byteOffset,r.root.byteLength).getFloat32(((y-r.region.y)*r.region.width+x-r.region.x)*16+c*4,true);
for(const [n,f,o] of [[1,.2,.5],[4,.2,.5],[8,.2,.5],[4,1,.3],[4,0,1],[4,.8,0],[0,.5,1]])test(`flow ${n}/${f}/${o}`,()=>{const r=render(graph(n,f,o)),a=o*(1-(1-f)**n);assert.ok(Math.abs(at(r)-(.025*(1-a)+a))<2e-7);assert.equal(at(r,0,0),Math.fround(.025));assert.equal(at(r,40,40,3),1);});
test('regional equivalence',()=>{const v=graph(),s=new SharedRenderSession(),full=render(v,s);v.q.request.region={x:30,y:30,width:20,height:20};const roi=render(v,s);for(let y=0;y<20;y++)assert.deepEqual(roi.root.subarray(y*320,(y+1)*320),full.root.subarray(((y+30)*320+30)*16,((y+30)*320+50)*16));});
test('opacity edit reuses all deposits',()=>{const v=graph(),s=new SharedRenderSession();render(v,s);v.g.parameters.find(p=>p.id==='stroke-opacity').source.value=.8;const r=render(v,s);assert.equal(r.statistics.evaluated,1);});
test('invalid opacity rejected',()=>assert.throws(()=>render(graph(1,.5,1.1))));
