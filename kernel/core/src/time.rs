//! Exact temporal primitives. Canonical values match the TypeScript temporal contract.
use std::cmp::Ordering;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TimeError { ZeroDenominator, Overflow, InvalidWire, NonCanonical, InvalidRate, NonIntegral, InvalidDomain, DomainMismatch, ReversedRange, ZeroScale }
pub type TimeResult<T> = Result<T, TimeError>;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Rational { numerator: i64, denominator: i64 }
impl Rational {
    pub const ZERO: Self = Self { numerator: 0, denominator: 1 };
    pub const ONE: Self = Self { numerator: 1, denominator: 1 };
    pub fn new(n: i64, d: i64) -> TimeResult<Self> { Self::wide(n as i128, d as i128) }
    // All callers supply products/sums of i64 operands, which fit i128.
    fn wide(mut n: i128, mut d: i128) -> TimeResult<Self> {
        if d == 0 { return Err(TimeError::ZeroDenominator); }
        if d < 0 { n = -n; d = -d; }
        let (mut a, mut b) = (n.abs(), d);
        while b != 0 { (a, b) = (b, a % b); }
        Ok(Self { numerator: i64::try_from(n/a).map_err(|_| TimeError::Overflow)?, denominator: i64::try_from(d/a).map_err(|_| TimeError::Overflow)? })
    }
    pub const fn numerator(self) -> i64 { self.numerator }
    pub const fn denominator(self) -> i64 { self.denominator }
    pub fn from_wire(n: &str, d: &str) -> TimeResult<Self> {
        let a: i64 = n.parse().map_err(|_| TimeError::InvalidWire)?;
        let b: i64 = d.parse().map_err(|_| TimeError::InvalidWire)?;
        if a.to_string() != n || b.to_string() != d || b <= 0 { return Err(TimeError::InvalidWire); }
        let r = Self::new(a,b)?;
        if r.numerator != a || r.denominator != b { return Err(TimeError::NonCanonical); }
        Ok(r)
    }
    pub fn to_wire(self) -> (String,String) { (self.numerator.to_string(),self.denominator.to_string()) }
    pub fn add(self,b: Self) -> TimeResult<Self> { Self::wide(self.numerator as i128*b.denominator as i128+b.numerator as i128*self.denominator as i128,self.denominator as i128*b.denominator as i128) }
    pub fn sub(self,b: Self) -> TimeResult<Self> { Self::wide(self.numerator as i128*b.denominator as i128-b.numerator as i128*self.denominator as i128,self.denominator as i128*b.denominator as i128) }
    pub fn mul(self,b: Self) -> TimeResult<Self> { Self::wide(self.numerator as i128*b.numerator as i128,self.denominator as i128*b.denominator as i128) }
    pub fn div(self,b: Self) -> TimeResult<Self> { Self::wide(self.numerator as i128*b.denominator as i128,self.denominator as i128*b.numerator as i128) }
}
impl Ord for Rational { fn cmp(&self,b: &Self) -> Ordering { (self.numerator as i128*b.denominator as i128).cmp(&(b.numerator as i128*self.denominator as i128)) } }
impl PartialOrd for Rational { fn partial_cmp(&self,b: &Self) -> Option<Ordering> { Some(self.cmp(b)) } }

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Rounding { Floor, Ceil, Nearest, Exact }
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct FrameRate(Rational);
impl FrameRate {
    pub fn new(rate: Rational) -> TimeResult<Self> { if rate <= Rational::ZERO { Err(TimeError::InvalidRate) } else { Ok(Self(rate)) } }
    pub const fn value(self) -> Rational { self.0 }
    pub fn time_at(self,frame: i64) -> TimeResult<Rational> { Rational::wide(frame as i128*self.0.denominator as i128,self.0.numerator as i128) }
    pub fn frame_at(self,seconds: Rational,mode: Rounding) -> TimeResult<i64> {
        let n=seconds.numerator as i128*self.0.numerator as i128;
        let d=seconds.denominator as i128*self.0.denominator as i128;
        let q=n.div_euclid(d); let r=n.rem_euclid(d);
        let frame=match mode { Rounding::Floor=>q, Rounding::Ceil=>q+if r>0 {1} else {0}, Rounding::Nearest=>q+if r*2>=d {1} else {0}, Rounding::Exact=>if r==0 {q} else {return Err(TimeError::NonIntegral)} };
        i64::try_from(frame).map_err(|_| TimeError::Overflow)
    }
}
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum DomainKind { Document, Media, Simulation, Input, Playback, Audio }
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct TimeDomain { kind: DomainKind, id: String }
impl TimeDomain {
    pub fn new(kind: DomainKind,id: &str) -> TimeResult<Self> {
        if id.is_empty() || id.len()>128 || !id.as_bytes()[0].is_ascii_alphanumeric() || !id.bytes().all(|b| b.is_ascii_alphanumeric() || b"._:-".contains(&b)) { return Err(TimeError::InvalidDomain); }
        Ok(Self {kind,id:id.into()})
    }
    pub const fn kind(&self) -> DomainKind { self.kind }
    pub fn id(&self) -> &str { &self.id }
}
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TimePoint { domain: TimeDomain, seconds: Rational }
impl TimePoint {
    pub fn new(domain: TimeDomain,seconds: Rational) -> Self { Self {domain,seconds} }
    pub fn domain(&self) -> &TimeDomain { &self.domain }
    pub const fn seconds(&self) -> Rational { self.seconds }
    pub fn compare(&self,b: &Self) -> TimeResult<Ordering> { if self.domain != b.domain { return Err(TimeError::DomainMismatch); } Ok(self.seconds.cmp(&b.seconds)) }
    pub fn since(&self,b: &Self) -> TimeResult<Rational> { self.compare(b)?; self.seconds.sub(b.seconds) }
    pub fn offset(&self,duration: Rational) -> TimeResult<Self> { Ok(Self::new(self.domain.clone(),self.seconds.add(duration)?)) }
}
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TimeRange { start: TimePoint, end: TimePoint }
impl TimeRange {
    pub fn new(start: TimePoint,end: TimePoint) -> TimeResult<Self> { if start.compare(&end)?==Ordering::Greater { return Err(TimeError::ReversedRange); } Ok(Self{start,end}) }
    pub fn start(&self) -> &TimePoint { &self.start }
    pub fn end(&self) -> &TimePoint { &self.end }
    pub fn duration(&self) -> TimeResult<Rational> { self.end.since(&self.start) }
    pub fn contains(&self,p: &TimePoint) -> TimeResult<bool> { Ok(self.start.compare(p)?!=Ordering::Greater && self.end.compare(p)?==Ordering::Greater) }
    pub fn intersection(&self,b: &Self) -> TimeResult<Option<Self>> {
        let start=if self.start.compare(&b.start)?==Ordering::Less {&b.start} else {&self.start};
        let end=if self.end.compare(&b.end)?==Ordering::Greater {&b.end} else {&self.end};
        if start.compare(end)?==Ordering::Less { Ok(Some(Self::new(start.clone(),end.clone())?)) } else { Ok(None) }
    }
}
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TimeMapping { from: TimePoint, to: TimePoint, scale: Rational }
impl TimeMapping {
    pub fn new(from: TimePoint,to: TimePoint,scale: Rational) -> TimeResult<Self> { if scale==Rational::ZERO {return Err(TimeError::ZeroScale);} Ok(Self{from,to,scale}) }
    pub fn map(&self,p: &TimePoint) -> TimeResult<TimePoint> { self.to.offset(p.since(&self.from)?.mul(self.scale)?) }
    pub fn inverse(&self) -> TimeResult<Self> { Self::new(self.to.clone(),self.from.clone(),Rational::ONE.div(self.scale)?) }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn r(n:i64,d:i64)->Rational { Rational::new(n,d).unwrap() }
    #[test] fn shared_frame_vectors() {
        for line in include_str!("../../../fixtures/temporal-frames.tsv").lines().skip(1) {
            let v:Vec<i64>=line.split('\t').map(|x|x.parse().unwrap()).collect();
            let rate=FrameRate::new(r(v[0],v[1])).unwrap(); let time=r(v[2],v[3]);
            assert_eq!(rate.frame_at(time,Rounding::Floor),Ok(v[4]));
            assert_eq!(rate.frame_at(time,Rounding::Ceil),Ok(v[5]));
            assert_eq!(rate.frame_at(time,Rounding::Nearest),Ok(v[6]));
            if v[4]==v[5] {assert_eq!(rate.frame_at(time,Rounding::Exact),Ok(v[4]));assert_eq!(rate.time_at(v[4]),Ok(time));} else {assert_eq!(rate.frame_at(time,Rounding::Exact),Err(TimeError::NonIntegral));}
        }
    }
    #[test] fn arithmetic_and_wire() {
        assert_eq!(r(2,-4),r(-1,2)); assert_eq!(r(1,3).add(r(1,6)),Ok(r(1,2)));
        assert_eq!(r(i64::MAX,1).add(Rational::ONE),Err(TimeError::Overflow));
        assert_eq!(r(i64::MIN,1).sub(r(i64::MIN,1)),Ok(Rational::ZERO));
        assert_eq!(r(i64::MAX,2).mul(r(2,i64::MAX)),Ok(Rational::ONE));
        assert_eq!(Rational::from_wire("2","4"),Err(TimeError::NonCanonical));
        assert_eq!(Rational::from_wire("-0","1"),Err(TimeError::InvalidWire));
        assert_eq!(Rational::from_wire("-9223372036854775808","1"),Ok(r(i64::MIN,1)));
    }
    #[test] fn domain_ranges_and_mapping() {
        let a=TimeDomain::new(DomainKind::Document,"a").unwrap(); let b=TimeDomain::new(DomainKind::Media,"b").unwrap();
        let p=|n|TimePoint::new(a.clone(),r(n,1)); let q=|n|TimePoint::new(b.clone(),r(n,1));
        let range=TimeRange::new(p(0),p(4)).unwrap(); assert_eq!(range.contains(&p(4)),Ok(false)); assert_eq!(range.contains(&q(1)),Err(TimeError::DomainMismatch));
        assert_eq!(range.intersection(&TimeRange::new(p(3),p(6)).unwrap()).unwrap().unwrap().duration(),Ok(r(1,1)));
        let map=TimeMapping::new(p(2),q(10),r(-2,1)).unwrap(); assert_eq!(map.map(&p(3)),Ok(q(8))); assert_eq!(map.inverse().unwrap().map(&q(8)),Ok(p(3)));
    }
}
