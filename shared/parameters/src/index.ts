import { Rational, TimePoint, domain, sameDomain } from '@graphics/temporal';
import type { RationalWire, TimeDomain } from '@graphics/temporal';

/** Serializable, product-neutral parameter definitions. No executable code in documents. */
export type Value = number | boolean | string | readonly number[];
export type ValueType =
  | Readonly<{kind: 'number' | 'boolean'}>
  | Readonly<{kind: 'vector'; size: 2 | 3 | 4}>
  | Readonly<{kind: 'enum'; options: readonly string[]}>;
export type Interpolation = 'step' | 'linear' | 'smoothstep';
export type Expression =
  | Readonly<{op: 'literal'; value: number}>
  | Readonly<{op: 'time'}>
  | Readonly<{op: 'ref'; id: string}>
  | Readonly<{op: 'neg'; arg: Expression}>
  | Readonly<{op: 'add' | 'sub' | 'mul' | 'div' | 'min' | 'max'; left: Expression; right: Expression}>;
export type Keyframe = Readonly<{time: RationalWire; value: Value; interpolation: Interpolation}>;
export type Source =
  | Readonly<{kind: 'constant'; value: Value}>
  | Readonly<{kind: 'keyframes'; keys: readonly Keyframe[]}>
  | Readonly<{kind: 'expression'; expression: Expression}>
  | Readonly<{kind: 'binding'; target: string}>
  | Readonly<{kind: 'data'; key: string}>;
export type ParameterDefinition = Readonly<{id: string; type: ValueType; source: Source}>;
export type ErrorCode = 'INVALID_DEFINITION' | 'UNKNOWN_PARAMETER' | 'TYPE_MISMATCH' | 'CYCLE' | 'DOMAIN_MISMATCH' | 'MISSING_DATA' | 'NUMERIC_ERROR' | 'LIMIT';
export class ParameterError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode, message: string) { super(message); this.name = 'ParameterError'; this.code = code; }
}
const fail = (code: ErrorCode, message: string): never => { throw new ParameterError(code, message); };
export const PARAMETER_LIMITS = Object.freeze({parameters: 512, keysPerParameter: 4096, expressionNodes: 128, expressionDepth: 32, enumOptions: 128});
function record(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || ![Object.prototype, null].includes(Object.getPrototypeOf(raw))) return fail('INVALID_DEFINITION', 'expected plain JSON object');
  return raw as Record<string, unknown>;
}
function fields(raw: Record<string, unknown>, ...keys: string[]): void {
  if (Object.keys(raw).length !== keys.length || keys.some(k => !Object.hasOwn(raw,k))) fail('INVALID_DEFINITION', `expected fields: ${keys.join(', ')}`);
}
function identifier(raw: unknown): string {
  if (typeof raw !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$(?![\s\S])/.test(raw)) return fail('INVALID_DEFINITION', 'invalid identifier');
  return raw;
}
function finite(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fail('NUMERIC_ERROR', 'expected finite number');
  return Object.is(raw,-0) ? 0 : raw;
}
function list(raw: unknown, limit: number): unknown[] {
  if (!Array.isArray(raw) || raw.length === 0) return fail('INVALID_DEFINITION', 'expected nonempty array');
  if (raw.length > limit) return fail('LIMIT', 'array limit exceeded');
  return Array.from(raw); // holes become undefined and are rejected by element validation
}
function parseType(raw: unknown): ValueType {
  const v = record(raw);
  switch(v.kind) {
    case 'number': case 'boolean': fields(v,'kind'); return Object.freeze({kind:v.kind});
    case 'vector': {
      fields(v,'kind','size'); const size=v.size;
      if(size!==2&&size!==3&&size!==4) return fail('INVALID_DEFINITION','invalid vector size');
      return Object.freeze({kind:v.kind,size});
    }
    case 'enum': {
      fields(v,'kind','options'); const options=list(v.options,PARAMETER_LIMITS.enumOptions).map(identifier);
      if(new Set(options).size!==options.length) return fail('INVALID_DEFINITION','duplicate enum option');
      return Object.freeze({kind:v.kind,options:Object.freeze(options)});
    }
    default: return fail('INVALID_DEFINITION','unknown value type');
  }
}
function valueOf(type: ValueType, raw: unknown): Value {
  switch(type.kind) {
    case 'number': if(typeof raw==='number') return finite(raw); break;
    case 'boolean': if(typeof raw==='boolean') return raw; break;
    case 'enum': if(typeof raw==='string'&&type.options.includes(raw)) return raw; break;
    case 'vector': if(Array.isArray(raw)&&raw.length===type.size&&Array.from(raw).every(x=>typeof x==='number')) return Object.freeze(Array.from(raw,finite)); break;
  }
  return fail('TYPE_MISMATCH',`invalid ${type.kind} value`);
}
function parseExpression(raw: unknown, refs: Set<string>, budget: {count:number}, depth=1): Expression {
  if(++budget.count>PARAMETER_LIMITS.expressionNodes || depth>PARAMETER_LIMITS.expressionDepth) return fail('LIMIT','expression complexity exceeded');
  const e=record(raw);
  switch(e.op) {
    case 'literal': fields(e,'op','value'); return Object.freeze({op:e.op,value:finite(e.value)});
    case 'time': fields(e,'op'); return Object.freeze({op:e.op});
    case 'ref': {fields(e,'op','id'); const id=identifier(e.id); refs.add(id); return Object.freeze({op:e.op,id});}
    case 'neg': fields(e,'op','arg'); return Object.freeze({op:e.op,arg:parseExpression(e.arg,refs,budget,depth+1)});
    case 'add': case 'sub': case 'mul': case 'div': case 'min': case 'max':
      fields(e,'op','left','right'); return Object.freeze({op:e.op,left:parseExpression(e.left,refs,budget,depth+1),right:parseExpression(e.right,refs,budget,depth+1)});
    default: return fail('INVALID_DEFINITION','unsupported expression operator');
  }
}
type Compiled = Readonly<{definition: ParameterDefinition; refs: readonly string[]; times: readonly Rational[]}>;
function compile(raw: unknown): Compiled {
  const v=record(raw); fields(v,'id','type','source'); const id=identifier(v.id), type=parseType(v.type), s=record(v.source);
  const refs=new Set<string>(), times:Rational[]=[];
  let source:Source;
  switch(s.kind) {
    case 'constant': fields(s,'kind','value'); source={kind:s.kind,value:valueOf(type,s.value)}; break;
    case 'keyframes': {
      fields(s,'kind','keys');
      const keys=list(s.keys,PARAMETER_LIMITS.keysPerParameter).map(rawKey=>{
        const k=record(rawKey); fields(k,'time','value','interpolation');
        let time:Rational;
        try {time=Rational.fromWire(k.time);} catch {return fail('INVALID_DEFINITION','invalid canonical keyframe time');}
        if(times.length&&times[times.length-1].compare(time)>=0) return fail('INVALID_DEFINITION','keyframe times must be strictly increasing');
        times.push(time);
        const mode=k.interpolation;
        if(mode!=='step'&&mode!=='linear'&&mode!=='smoothstep') return fail('INVALID_DEFINITION','unknown interpolation');
        if((type.kind==='boolean'||type.kind==='enum')&&mode!=='step') return fail('TYPE_MISMATCH','discrete types require step interpolation');
        return Object.freeze({time:Object.freeze(time.toWire()),value:valueOf(type,k.value),interpolation:mode});
      });
      source={kind:s.kind,keys:Object.freeze(keys)}; break;
    }
    case 'expression': fields(s,'kind','expression'); if(type.kind!=='number') return fail('TYPE_MISMATCH','expressions require scalar number'); source={kind:s.kind,expression:parseExpression(s.expression,refs,{count:0})}; break;
    case 'binding': {fields(s,'kind','target'); const target=identifier(s.target); refs.add(target); source={kind:s.kind,target}; break;}
    case 'data': fields(s,'kind','key'); source={kind:s.kind,key:identifier(s.key)}; break;
    default: return fail('INVALID_DEFINITION','unknown parameter source');
  }
  return Object.freeze({definition:Object.freeze({id,type,source:Object.freeze(source)}),refs:Object.freeze([...refs]),times:Object.freeze(times)});
}
function compatible(target: ValueType, source: ValueType): boolean {
  if(target.kind!==source.kind) return false;
  if(target.kind==='vector') return source.kind==='vector'&&target.size===source.size;
  if(target.kind==='enum') return source.kind==='enum'&&source.options.every(x=>target.options.includes(x));
  return true;
}
/** Exact comparisons and wide integer differences; only final interpolation weight uses f64. */
function weight(a:Rational,b:Rational,t:Rational):number {
  const n=(t.numerator*a.denominator-a.numerator*t.denominator)*b.denominator;
  const d=(b.numerator*a.denominator-a.numerator*b.denominator)*t.denominator;
  return Math.min(1,Math.max(0,Number(n)/Number(d)));
}
function mix(a:Value,b:Value,w:number):Value {
  const lerp=(x:number,y:number)=>finite((1-w)*x+w*y);
  if(typeof a==='number'&&typeof b==='number') return lerp(a,b);
  if(Array.isArray(a)&&Array.isArray(b)) return Object.freeze(a.map((x,i)=>lerp(x,b[i])));
  return fail('TYPE_MISMATCH','non-interpolable values');
}
function sample(entry:Compiled,t:Rational):Value {
  const s=entry.definition.source;
  if(s.kind!=='keyframes') return fail('INVALID_DEFINITION','expected keyframes');
  const times=entry.times, keys=s.keys;
  if(t.compare(times[0])<=0) return keys[0].value;
  if(t.compare(times[times.length-1])>=0) return keys[keys.length-1].value;
  let lo=0,hi=times.length-1;
  while(hi-lo>1) {const m=(lo+hi)>>>1; if(t.compare(times[m])>=0)lo=m;else hi=m;}
  const a=keys[lo],b=keys[hi];
  if(t.compare(times[lo])===0||a.interpolation==='step') return a.value;
  let w=weight(times[lo],times[hi],t);
  if(a.interpolation==='smoothstep') w=w*w*(3-2*w);
  return mix(a.value,b.value,w);
}
function evalExpression(e:Expression,t:number,values:ReadonlyMap<string,Value>):number {
  switch(e.op) {
    case 'literal': return e.value;
    case 'time': return t;
    case 'ref': return finite(values.get(e.id));
    case 'neg': return finite(-evalExpression(e.arg,t,values));
    default: {
      const a=evalExpression(e.left,t,values),b=evalExpression(e.right,t,values);
      switch(e.op) {
        case 'add': return finite(a+b); case 'sub': return finite(a-b); case 'mul': return finite(a*b);
        case 'div': return finite(a/b); case 'min': return Math.min(a,b); case 'max': return Math.max(a,b);
      }
    }
  }
}
/** Immutable compiled graph in one clock domain. Data is supplied per evaluation, never fetched. */
export class ParameterGraph {
  readonly clock:TimeDomain;
  readonly definitions:readonly ParameterDefinition[];
  #entries:ReadonlyMap<string,Compiled>;
  #order:readonly string[];
  constructor(clock:TimeDomain,raw:unknown) {
    this.clock=domain(clock.kind,clock.id);
    if(!Array.isArray(raw)) throw new ParameterError('INVALID_DEFINITION','expected parameter array');
    if(raw.length>PARAMETER_LIMITS.parameters) throw new ParameterError('LIMIT','parameter limit exceeded');
    const entries=new Map<string,Compiled>();
    for(const item of raw) {const e=compile(item); const id=e.definition.id; if(entries.has(id)) fail('INVALID_DEFINITION',`duplicate parameter ${id}`); entries.set(id,e);}
    for(const e of entries.values()) for(const ref of e.refs) {
      const target=entries.get(ref); if(!target) throw new ParameterError('UNKNOWN_PARAMETER',`missing dependency ${ref}`);
      if(e.definition.source.kind==='expression'&&target.definition.type.kind!=='number') fail('TYPE_MISMATCH',`expression reference ${ref} is not scalar`);
      if(e.definition.source.kind==='binding'&&!compatible(e.definition.type,target.definition.type)) fail('TYPE_MISMATCH',`incompatible binding ${ref}`);
    }
    const visiting=new Set<string>(), done=new Set<string>(), order:string[]=[];
    const visit=(id:string):void=>{if(done.has(id))return;if(visiting.has(id))fail('CYCLE',`cycle at ${id}`);visiting.add(id);for(const ref of entries.get(id)!.refs)visit(ref);visiting.delete(id);done.add(id);order.push(id);};
    for(const id of entries.keys())visit(id);
    this.#entries=entries; this.#order=Object.freeze(order);
    this.definitions=Object.freeze([...entries.values()].map(e=>e.definition)); Object.freeze(this);
  }
  dependencies(id:string):readonly string[] {return this.#entries.get(id)?.refs??fail('UNKNOWN_PARAMETER',`unknown parameter ${id}`);}
  evaluate(id:string,point:TimePoint,data:Readonly<Record<string,unknown>>={}):Value {
    if(!this.#entries.has(id)) return fail('UNKNOWN_PARAMETER',`unknown parameter ${id}`);
    const needed=new Set<string>(), queue=[id];
    while(queue.length){const current=queue.pop()!;if(needed.has(current))continue;needed.add(current);queue.push(...this.dependencies(current));}
    return this.#evaluate(point,data,needed).get(id)!;
  }
  evaluateAll(point:TimePoint,data:Readonly<Record<string,unknown>>={}):Readonly<Record<string,Value>> {
    return Object.freeze(Object.assign(Object.create(null),Object.fromEntries(this.#evaluate(point,data))));
  }
  #evaluate(point:TimePoint,data:Readonly<Record<string,unknown>>,needed?:ReadonlySet<string>):Map<string,Value> {
    if(!(point instanceof TimePoint)||!sameDomain(this.clock,point.domain)) return fail('DOMAIN_MISMATCH','explicit clock mapping required');
    const input=record(data), values=new Map<string,Value>(), t=point.seconds;
    for(const id of this.#order) {
      if(needed&&!needed.has(id))continue;
      const e=this.#entries.get(id)!,s=e.definition.source;
      let value:Value;
      switch(s.kind) {
        case 'constant': value=s.value;break;
        case 'keyframes': value=sample(e,t);break;
        case 'expression': value=evalExpression(s.expression,Number(t.numerator)/Number(t.denominator),values);break;
        case 'binding': value=values.get(s.target)!;break;
        case 'data': if(!Object.hasOwn(input,s.key))return fail('MISSING_DATA',`missing data ${s.key}`);value=valueOf(e.definition.type,input[s.key]);break;
      }
      values.set(id,value);
    }
    return values;
  }
}
