/** Procedural sources, anchored to the document coordinate system. */
import {allocate,color,write,index,imageOperator,vec,num} from '@graphics/pixel-core';
import type {OperatorPackage} from '@graphics/operator-library';
const solid=imageOperator('cpu.solid',[],[vec('color')],task=>{const {bytes,out,p}=allocate(task),a=color(p.color);for(let i=0;i<bytes.length;i+=16)write(out,i,a);return bytes;});
const gradient=imageOperator('cpu.gradient',[],[vec('start'),vec('end'),{id:'vertical',kind:'boolean'}],task=>{const {r,bytes,out,p,b}=allocate(task),a=color(p.start),z=color(p.end);for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++){const t=p.vertical?(y-b.y)/Math.max(1,b.height-1):(x-b.x)/Math.max(1,b.width-1);write(out,index(r,x,y),a.map((n,c)=>n+(z[c]-n)*t));}return bytes;});
const checker=imageOperator('cpu.checker',[],[vec('a'),vec('b'),num('size',1,1024)],task=>{const {r,bytes,out,p,b}=allocate(task),a=color(p.a),z=color(p.b),size=Math.ceil(p.size as number);for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++)write(out,index(r,x,y),(Math.floor((x-b.x)/size)+Math.floor((y-b.y)/size))%2===0?a:z);return bytes;});
export const GENERATORS:OperatorPackage=Object.freeze({id:'graphics.generators',revision:'1.0.0',operators:Object.freeze([solid,gradient,checker])});
