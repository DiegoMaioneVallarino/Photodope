#![forbid(unsafe_code)]
//! B027 native pool candidate. Logical bytes, not driver VRAM telemetry.
//! Trusted single-threaded host must submit all work and unmap staging buffers
//! before release; no future use of a released resource is permitted.
use graphics_gpu_device::DeviceSession;
use std::sync::atomic::{AtomicU64, Ordering};
use wgpu::{BufferUsages, TextureUsages};

pub const DEFAULT_BUDGET: u64 = 64 * 1024 * 1024;
pub const DEFAULT_MAX_ENTRIES: usize = 1024;
static NEXT_POOL: AtomicU64 = AtomicU64::new(1);
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Format { Rgba32Float, Rgba8Unorm }
impl Format {
    fn bytes(self) -> u64 { match self { Self::Rgba32Float => 16, Self::Rgba8Unorm => 4 } }
    fn native(self) -> wgpu::TextureFormat { match self { Self::Rgba32Float => wgpu::TextureFormat::Rgba32Float, Self::Rgba8Unorm => wgpu::TextureFormat::Rgba8Unorm } }
}
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BufferRole { Storage, Upload, Readback }
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Descriptor { Texture { width: u32, height: u32, format: Format }, Buffer { size: u64, role: BufferRole } }
impl Descriptor {
    pub fn logical_bytes(self) -> Result<u64, String> {
        match self {
            Self::Texture { width, height, format } if width > 0 && height > 0 => u64::from(width).checked_mul(u64::from(height)).and_then(|n| n.checked_mul(format.bytes())).ok_or_else(|| "texture byte overflow".into()),
            Self::Buffer { size, .. } if size >= 4 && size % 4 == 0 => Ok(size),
            _ => Err("invalid resource dimensions or buffer alignment".into()),
        }
    }
    pub fn validate(self, limits: &wgpu::Limits) -> Result<u64, String> {
        let bytes = self.logical_bytes()?;
        match self {
            Self::Texture { width, height, .. } if width > limits.max_texture_dimension_2d || height > limits.max_texture_dimension_2d => Err("texture exceeds device limits".into()),
            Self::Buffer { size, role } if size > limits.max_buffer_size || (role == BufferRole::Storage && size > u64::from(limits.max_storage_buffer_binding_size)) => Err("buffer exceeds device limits".into()),
            _ => Ok(bytes),
        }
    }
}
#[derive(Debug, PartialEq, Eq)]
pub struct CopyLayout { pub row_bytes: u64, pub bytes_per_row: u64, pub rows: u32, pub staging_bytes: u64 }
pub fn texture_copy_layout(d: Descriptor) -> Result<CopyLayout, String> {
    d.logical_bytes()?;
    if let Descriptor::Texture { width, height, format } = d {
        let row_bytes = u64::from(width) * format.bytes();
        let alignment = u64::from(wgpu::COPY_BYTES_PER_ROW_ALIGNMENT);
        let bytes_per_row = ((row_bytes + alignment - 1) / alignment) * alignment;
        let staging_bytes = bytes_per_row.checked_mul(u64::from(height)).ok_or("staging size overflow")?;
        Ok(CopyLayout { row_bytes, bytes_per_row, rows: height, staging_bytes })
    } else { Err("texture required".into()) }
}
/// Opaque lease. Every acquisition requires initialization before reading.
#[derive(Debug)]
pub struct Lease { owner: u64, id: u64, generation: u64 }
impl Lease { pub fn id(&self) -> u64 { self.id } pub fn generation(&self) -> u64 { self.generation } }
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum State { Active(u64), Pending, Idle(u64) }
pub enum Resource { Texture(wgpu::Texture), Buffer(wgpu::Buffer) }
struct Entry { id: u64, descriptor: Descriptor, bytes: u64, state: State, resource: Resource }
#[derive(Debug, Default, PartialEq, Eq)]
pub struct Stats { pub active_bytes: u64, pub pending_bytes: u64, pub idle_bytes: u64, pub entries: usize, pub allocations: u64, pub reuses: u64, pub evictions: u64 }
pub struct ResourcePool<'a> { session: &'a DeviceSession, owner: u64, budget: u64, max_entries: usize, entries: Vec<Entry>, serial: u64, allocations: u64, reuses: u64, evictions: u64 }
impl<'a> ResourcePool<'a> {
    pub fn new(session: &'a DeviceSession, budget: u64, max_entries: usize) -> Result<Self, String> {
        if !(4..=(1u64<<40)).contains(&budget) || !(1..=65536).contains(&max_entries) { return Err("invalid pool limits".into()); }
        let owner = NEXT_POOL.fetch_update(Ordering::Relaxed, Ordering::Relaxed, |n| n.checked_add(1)).map_err(|_| "pool identity exhausted")?;
        Ok(Self { session, owner, budget, max_entries, entries: vec![], serial: 0, allocations: 0, reuses: 0, evictions: 0 })
    }
    fn next(&mut self) -> Result<u64, String> { self.serial = self.serial.checked_add(1).ok_or("lease serial exhausted")?; Ok(self.serial) }
    pub fn stats(&self) -> Stats {
        let mut s = Stats { entries: self.entries.len(), allocations: self.allocations, reuses: self.reuses, evictions: self.evictions, ..Default::default() };
        for e in &self.entries { match e.state { State::Active(_) => s.active_bytes += e.bytes, State::Pending => s.pending_bytes += e.bytes, State::Idle(_) => s.idle_bytes += e.bytes } }
        s
    }
    fn create(&self, d: Descriptor) -> Result<Resource, String> {
        let device = &self.session.device;
        let usage = TextureUsages::STORAGE_BINDING | TextureUsages::TEXTURE_BINDING | TextureUsages::COPY_SRC | TextureUsages::COPY_DST;
        if let Descriptor::Texture { format, .. } = d {
            if !self.session.adapter.get_texture_format_features(format.native()).allowed_usages.contains(usage) { return Err("unsupported texture usage".into()); }
        }
        device.push_error_scope(wgpu::ErrorFilter::OutOfMemory);
        device.push_error_scope(wgpu::ErrorFilter::Validation);
        let resource = match d {
            Descriptor::Texture { width, height, format } => Resource::Texture(device.create_texture(&wgpu::TextureDescriptor { label: Some("pooled-texture"), size: wgpu::Extent3d { width, height, depth_or_array_layers: 1 }, mip_level_count: 1, sample_count: 1, dimension: wgpu::TextureDimension::D2, format: format.native(), usage, view_formats: &[] })),
            Descriptor::Buffer { size, role } => {
                let usage = match role { BufferRole::Storage => BufferUsages::STORAGE | BufferUsages::COPY_SRC | BufferUsages::COPY_DST, BufferRole::Upload => BufferUsages::MAP_WRITE | BufferUsages::COPY_SRC, BufferRole::Readback => BufferUsages::MAP_READ | BufferUsages::COPY_DST };
                Resource::Buffer(device.create_buffer(&wgpu::BufferDescriptor { label: Some("pooled-buffer"), size, usage, mapped_at_creation: false }))
            }
        };
        let validation = pollster::block_on(device.pop_error_scope());
        let oom = pollster::block_on(device.pop_error_scope());
        if let Some(e) = validation.or(oom) { return Err(e.to_string()); }
        Ok(resource)
    }
    pub fn acquire(&mut self, d: Descriptor) -> Result<Lease, String> {
        let bytes = d.validate(&self.session.device.limits())?;
        if bytes > self.budget { return Err("resource exceeds logical budget".into()); }
        let mut idle: Vec<_> = self.entries.iter().filter_map(|e| if let State::Idle(order) = e.state { Some((order, e.id, e.descriptor, e.bytes)) } else { None }).collect();
        idle.sort_by_key(|e| (e.0,e.1));
        if let Some((_,id,_,_)) = idle.iter().find(|e| e.2 == d).copied() {
            let generation = self.next()?;
            self.entries.iter_mut().find(|e| e.id == id).expect("idle entry").state = State::Active(generation);
            self.reuses += 1;
            return Ok(Lease { owner: self.owner, id, generation });
        }
        let mut total: u64 = self.entries.iter().map(|e| e.bytes).sum();
        let mut count = self.entries.len();
        let mut victims = vec![];
        for (_,id,_,size) in idle {
            if total + bytes <= self.budget && count < self.max_entries { break; }
            victims.push(id); total -= size; count -= 1;
        }
        if total + bytes > self.budget || count >= self.max_entries { return Err("active or pending resources prevent allocation".into()); }
        let generation = self.next()?;
        // Evict only after successful logical preflight. A driver allocation failure may
        // leave fewer idle entries, but never invalidates active or pending leases.
        self.entries.retain(|e| !victims.contains(&e.id));
        self.evictions += victims.len() as u64;
        let resource = self.create(d)?;
        self.entries.push(Entry { id: generation, descriptor: d, bytes, state: State::Active(generation), resource });
        self.allocations += 1;
        Ok(Lease { owner: self.owner, id: generation, generation })
    }
    fn index(&self, lease: &Lease) -> Result<usize, String> {
        if lease.owner != self.owner { return Err("foreign lease".into()); }
        self.entries.iter().position(|e| e.id == lease.id && e.state == State::Active(lease.generation)).ok_or_else(|| "stale lease".into())
    }
    pub fn get(&self, lease: &Lease) -> Result<&Resource, String> { Ok(&self.entries[self.index(lease)?].resource) }
    pub fn release(&mut self, lease: Lease) -> Result<(), String> { let i = self.index(&lease)?; self.entries[i].state = State::Pending; Ok(()) }
    /// Conservative blocking barrier for this first native candidate. Caller must
    /// serialize submissions and resource access; no command buffer may outlive release.
    pub fn reclaim_after_wait(&mut self) -> Result<(), String> {
        let order = self.next()?;
        let _ = self.session.device.poll(wgpu::Maintain::Wait);
        for e in &mut self.entries { if e.state == State::Pending { e.state = State::Idle(order); } }
        Ok(())
    }
    pub fn trim_idle(&mut self) -> u64 {
        let mut freed = 0; let mut count = 0;
        self.entries.retain(|e| { if matches!(e.state, State::Idle(_)) { freed += e.bytes; count += 1; false } else { true } });
        self.evictions += count; freed
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn texture_bytes() { assert_eq!(Descriptor::Texture { width: 256, height: 256, format: Format::Rgba32Float }.logical_bytes().unwrap(), 1048576); }
    #[test] fn row_padding() { let l=texture_copy_layout(Descriptor::Texture { width: 17, height: 3, format: Format::Rgba32Float }).unwrap(); assert_eq!((l.row_bytes,l.bytes_per_row,l.staging_bytes),(272,512,1536)); }
    #[test] fn bad_buffer_alignment() { assert!(Descriptor::Buffer { size: 5, role: BufferRole::Storage }.logical_bytes().is_err()); }
    #[test] fn texture_overflow() { assert!(Descriptor::Texture { width: u32::MAX, height: u32::MAX, format: Format::Rgba32Float }.logical_bytes().is_err()); }
    #[test] fn storage_binding_limit() { let l=wgpu::Limits { max_buffer_size: 1024, max_storage_buffer_binding_size: 256, ..wgpu::Limits::downlevel_defaults() }; assert!(Descriptor::Buffer { size: 512, role: BufferRole::Storage }.validate(&l).is_err()); assert_eq!(Descriptor::Buffer { size: 512, role: BufferRole::Readback }.validate(&l).unwrap(),512); }
}
