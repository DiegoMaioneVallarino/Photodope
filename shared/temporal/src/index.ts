/** Exact, product-neutral time contracts. Wire values use decimal strings, never JSON numbers. */
const MIN = -(1n << 63n);
const MAX = (1n << 63n) - 1n;
function bounded(value: bigint): bigint {
  if (value < MIN || value > MAX) throw new RangeError('signed 64-bit overflow');
  return value;
}
function gcd(a: bigint, b: bigint): bigint {
  a = a < 0n ? -a : a; b = b < 0n ? -b : b;
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}
export type RationalWire = Readonly<{ numerator: string; denominator: string }>;
export type Rounding = 'floor' | 'ceil' | 'nearest' | 'exact';
function rounded(n: bigint, d: bigint, mode: Rounding): bigint {
  const q = n / d, r = n % d;
  if (mode === 'exact') { if (r !== 0n) throw new RangeError('not an integral frame'); return bounded(q); }
  const floor = r < 0n ? q - 1n : q;
  if (mode === 'floor') return bounded(floor);
  if (mode === 'ceil') return bounded(r > 0n ? q + 1n : q);
  if (mode === 'nearest') return bounded(floor + ((n - floor * d) * 2n >= d ? 1n : 0n));
  throw new TypeError('unknown rounding mode');
}
export class Rational {
  readonly numerator: bigint;
  readonly denominator: bigint;
  private constructor(n: bigint, d: bigint) { this.numerator = n; this.denominator = d; Object.freeze(this); }
  static of(n: bigint, d = 1n): Rational {
    if (typeof n !== 'bigint' || typeof d !== 'bigint') throw new TypeError('expected bigint');
    if (d === 0n) throw new RangeError('zero denominator');
    if (d < 0n) { n = -n; d = -d; }
    const g = gcd(n, d);
    return new Rational(bounded(n / g), bounded(d / g));
  }
  static fromWire(value: unknown): Rational {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('invalid rational wire');
    const v = value as Record<string, unknown>;
    if (Object.keys(v).length !== 2 || !Object.hasOwn(v,'numerator') || !Object.hasOwn(v,'denominator') ||
      typeof v.numerator !== 'string' || typeof v.denominator !== 'string' ||
      !/^(0|-?[1-9][0-9]{0,18})$/.test(v.numerator) || !/^[1-9][0-9]{0,18}$/.test(v.denominator)) throw new TypeError('invalid rational wire');
    const n = bounded(BigInt(v.numerator)), d = bounded(BigInt(v.denominator));
    const result = Rational.of(n,d);
    if (result.numerator !== n || result.denominator !== d || String(n) !== v.numerator || String(d) !== v.denominator) throw new RangeError('noncanonical rational wire');
    return result;
  }
  toWire(): RationalWire { return {numerator: String(this.numerator), denominator: String(this.denominator)}; }
  toJSON(): RationalWire { return this.toWire(); }
  add(b: Rational): Rational { return Rational.of(this.numerator*b.denominator+b.numerator*this.denominator,this.denominator*b.denominator); }
  sub(b: Rational): Rational { return Rational.of(this.numerator*b.denominator-b.numerator*this.denominator,this.denominator*b.denominator); }
  mul(b: Rational): Rational { return Rational.of(this.numerator*b.numerator,this.denominator*b.denominator); }
  div(b: Rational): Rational { return Rational.of(this.numerator*b.denominator,this.denominator*b.numerator); }
  compare(b: Rational): -1|0|1 { const a = this.numerator*b.denominator, c = b.numerator*this.denominator; return a < c ? -1 : a > c ? 1 : 0; }
}
export const ZERO = Rational.of(0n);
export const ONE = Rational.of(1n);
/** Rates are frames per second, not rounded display labels. */
export class FrameRate {
  readonly value: Rational;
  constructor(value: Rational) { if (value.compare(ZERO) <= 0) throw new RangeError('frame rate must be positive'); this.value = value; Object.freeze(this); }
  timeAt(frame: bigint): Rational { return Rational.of(bounded(frame)*this.value.denominator,this.value.numerator); }
  frameAt(seconds: Rational, mode: Rounding = 'exact'): bigint {
    return rounded(seconds.numerator*this.value.numerator,seconds.denominator*this.value.denominator,mode);
  }
}
export const FRAME_RATES = Object.freeze({film: new FrameRate(Rational.of(24n)), ntscFilm: new FrameRate(Rational.of(24000n,1001n)), ntsc: new FrameRate(Rational.of(30000n,1001n)), ntscHigh: new FrameRate(Rational.of(60000n,1001n)), pal: new FrameRate(Rational.of(25n)), cinemaHigh: new FrameRate(Rational.of(60n))});
export const DOMAIN_KINDS = ['document','media','simulation','input','playback','audio'] as const;
export type DomainKind = typeof DOMAIN_KINDS[number];
export type TimeDomain = Readonly<{kind: DomainKind; id: string}>;
export function domain(kind: DomainKind,id: string): TimeDomain {
  if (!DOMAIN_KINDS.includes(kind) || typeof id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$(?![\s\S])/.test(id)) throw new TypeError('invalid time domain');
  return Object.freeze({kind,id});
}
export function sameDomain(a: TimeDomain,b: TimeDomain): boolean { return a.kind === b.kind && a.id === b.id; }
function requireDomain(a: TimeDomain,b: TimeDomain): void { if (!sameDomain(a,b)) throw new RangeError('time domain mismatch'); }
export class TimePoint {
  readonly domain: TimeDomain;
  readonly seconds: Rational;
  constructor(clock: TimeDomain,seconds: Rational) { this.domain=domain(clock.kind,clock.id); this.seconds=seconds; Object.freeze(this); }
  compare(other: TimePoint): -1|0|1 { requireDomain(this.domain,other.domain); return this.seconds.compare(other.seconds); }
  since(other: TimePoint): Rational { requireDomain(this.domain,other.domain); return this.seconds.sub(other.seconds); }
  offset(duration: Rational): TimePoint { return new TimePoint(this.domain,this.seconds.add(duration)); }
}
/** Half-open [start,end), including empty intervals. */
export class TimeRange {
  readonly start: TimePoint;
  readonly end: TimePoint;
  constructor(start: TimePoint,end: TimePoint) { if (start.compare(end)>0) throw new RangeError('reversed time range'); this.start=start; this.end=end; Object.freeze(this); }
  duration(): Rational { return this.end.since(this.start); }
  contains(point: TimePoint): boolean { return this.start.compare(point)<=0 && this.end.compare(point)>0; }
  intersection(other: TimeRange): TimeRange | null {
    const start=this.start.compare(other.start)>=0?this.start:other.start;
    const end=this.end.compare(other.end)<=0?this.end:other.end;
    return start.compare(end)<0?new TimeRange(start,end):null;
  }
}
/** Explicit affine clock mapping; negative scale supports reverse time. */
export class TimeMapping {
  readonly from: TimePoint;
  readonly to: TimePoint;
  readonly scale: Rational;
  constructor(from: TimePoint,to: TimePoint,scale: Rational) { if (scale.compare(ZERO)===0) throw new RangeError('zero clock scale'); this.from=from; this.to=to; this.scale=scale; Object.freeze(this); }
  map(point: TimePoint): TimePoint { return this.to.offset(point.since(this.from).mul(this.scale)); }
  inverse(): TimeMapping { return new TimeMapping(this.to,this.from,ONE.div(this.scale)); }
}
