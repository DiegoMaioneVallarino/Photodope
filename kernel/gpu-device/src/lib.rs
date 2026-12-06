#![forbid(unsafe_code)]
//! B025 native adapter negotiation. No surface, shader dispatch or GPU scheduler registration.
use serde::Serialize;
use wgpu::{Adapter, Backends, Device, Queue, Limits, TextureUsages};

const MAX_ADAPTERS: usize = 64;
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CapabilityLimits {
    max_texture_dimension_2d: u32,
    max_buffer_size: u64,
    max_storage_buffer_binding_size: u32,
    max_storage_buffers_per_shader_stage: u32,
    max_compute_invocations_per_workgroup: u32,
    max_compute_workgroup_size_x: u32,
    max_compute_workgroup_size_y: u32,
    max_compute_workgroups_per_dimension: u32,
}
impl From<&Limits> for CapabilityLimits {
    fn from(l: &Limits) -> Self { Self {
        max_texture_dimension_2d: l.max_texture_dimension_2d,
        max_buffer_size: l.max_buffer_size,
        max_storage_buffer_binding_size: l.max_storage_buffer_binding_size,
        max_storage_buffers_per_shader_stage: l.max_storage_buffers_per_shader_stage,
        max_compute_invocations_per_workgroup: l.max_compute_invocations_per_workgroup,
        max_compute_workgroup_size_x: l.max_compute_workgroup_size_x,
        max_compute_workgroup_size_y: l.max_compute_workgroup_size_y,
        max_compute_workgroups_per_dimension: l.max_compute_workgroups_per_dimension,
    } }
}
fn baseline() -> Limits { Limits {
    max_texture_dimension_2d: 2048,
    max_buffer_size: 8 * 1024 * 1024,
    max_storage_buffer_binding_size: 8 * 1024 * 1024,
    max_storage_buffers_per_shader_stage: 4,
    max_compute_invocations_per_workgroup: 64,
    max_compute_workgroup_size_x: 8,
    max_compute_workgroup_size_y: 8,
    max_compute_workgroup_size_z: 1,
    max_compute_workgroups_per_dimension: 128,
    ..Limits::downlevel_defaults()
} }
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdapterReport {
    index: usize,
    name: String,
    backend: &'static str,
    device_type: &'static str,
    vendor_id: u32,
    device_id: u32,
    limits: CapabilityLimits,
    compute: bool,
    rgba32float_storage: bool,
    baseline_limits: bool,
    state: &'static str,
    error: Option<String>,
}
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProbeReport {
    version: u32,
    status: &'static str,
    adapters: Vec<AdapterReport>,
    selected: Option<usize>,
    device_limits: Option<CapabilityLimits>,
    truncated: bool,
}
/// The live handles are kept together for future native surface/evaluation work.
/// A report alone never proves that a device is still alive.
pub struct DeviceSession {
    pub instance: wgpu::Instance,
    pub adapter: Adapter,
    pub device: Device,
    pub queue: Queue,
}
pub struct ProbeOutcome { pub report: ProbeReport, pub session: Option<DeviceSession> }
fn backend(b: wgpu::Backend) -> &'static str { match b {
    wgpu::Backend::Dx12 => "dx12", wgpu::Backend::Vulkan => "vulkan",
    wgpu::Backend::Metal => "metal", _ => "other",
} }
fn device_type(t: wgpu::DeviceType) -> &'static str { match t {
    wgpu::DeviceType::DiscreteGpu => "discrete", wgpu::DeviceType::IntegratedGpu => "integrated",
    wgpu::DeviceType::VirtualGpu => "virtual", wgpu::DeviceType::Cpu => "cpu", _ => "other",
} }
fn rank(t: &str) -> u8 { match t { "discrete" => 0, "integrated" => 1, "virtual" => 2, _ => 3 } }
fn eligible(r: &AdapterReport) -> bool {
    r.backend != "other" && r.device_type != "cpu" && r.device_type != "other" && r.compute && r.rgba32float_storage && r.baseline_limits
}
/// Enumerate native adapters, prefer discrete hardware, request the baseline
/// device with no optional features, and try the next candidate on request failure.
/// CPU/software adapters are not presented as hardware acceleration.
pub fn open_device() -> ProbeOutcome {
    let backends = Backends::DX12 | Backends::VULKAN | Backends::METAL;
    let instance = wgpu::Instance::new(wgpu::InstanceDescriptor { backends, ..Default::default() });
    let mut adapters = instance.enumerate_adapters(backends);
    let truncated = adapters.len() > MAX_ADAPTERS;
    adapters.truncate(MAX_ADAPTERS);
    let mut reports: Vec<_> = adapters.iter().enumerate().map(|(index, a)| {
        let info = a.get_info(); let limits = a.limits();
        let usages = TextureUsages::STORAGE_BINDING | TextureUsages::TEXTURE_BINDING | TextureUsages::COPY_SRC | TextureUsages::COPY_DST;
        let mut r = AdapterReport { index, name: info.name.chars().take(256).collect(), backend: backend(info.backend),
            device_type: device_type(info.device_type), vendor_id: info.vendor, device_id: info.device,
            limits: (&limits).into(), compute: a.get_downlevel_capabilities().flags.contains(wgpu::DownlevelFlags::COMPUTE_SHADERS),
            rgba32float_storage: a.get_texture_format_features(wgpu::TextureFormat::Rgba32Float).allowed_usages.contains(usages),
            baseline_limits: baseline().check_limits(&limits), state: "ineligible", error: None };
        if eligible(&r) { r.state = "not-requested"; } r
    }).collect();
    let mut order: Vec<_> = (0..reports.len()).filter(|&i| eligible(&reports[i])).collect();
    order.sort_by_key(|&i| (rank(reports[i].device_type), i));
    let mut selected = None;
    let mut handles = None;
    for i in order {
        match pollster::block_on(adapters[i].request_device(&wgpu::DeviceDescriptor {
            label: Some("graphics-platform-baseline"), required_features: wgpu::Features::empty(), required_limits: baseline(),
        }, None)) {
            Ok((device, queue)) => { reports[i].state = "device-created"; selected = Some(i); handles = Some((device, queue)); break; }
            Err(e) => { reports[i].state = "request-failed"; reports[i].error = Some(e.to_string().chars().take(1024).collect()); }
        }
    }
    let device_limits = handles.as_ref().map(|(device, _)| CapabilityLimits::from(&device.limits()));
    let session = match (selected, handles) {
        (Some(i), Some((device, queue))) => Some(DeviceSession { instance, adapter: adapters.swap_remove(i), device, queue }),
        _ => None,
    };
    ProbeOutcome { report: ProbeReport { version: 1, status: if session.is_some() { "device-created" } else { "unavailable" }, adapters: reports, selected, device_limits, truncated }, session }
}
/// Surface-aware negotiation is separate from the B025 diagnostic snapshot.
/// Only adapters supporting this exact surface may be selected.
pub fn open_surface_device(instance: wgpu::Instance, surface: &wgpu::Surface<'_>) -> Result<DeviceSession, String> {
    let backends = Backends::DX12 | Backends::VULKAN | Backends::METAL;
    let mut adapters = instance.enumerate_adapters(backends);
    adapters.truncate(MAX_ADAPTERS);
    adapters.sort_by_key(|a| rank(device_type(a.get_info().device_type)));
    let mut last = String::from("no compatible hardware adapter");
    for adapter in adapters {
        let info = adapter.get_info();
        let usages = TextureUsages::STORAGE_BINDING | TextureUsages::TEXTURE_BINDING | TextureUsages::COPY_SRC | TextureUsages::COPY_DST;
        if backend(info.backend) == "other" || rank(device_type(info.device_type)) > 2
            || !adapter.is_surface_supported(surface) || !baseline().check_limits(&adapter.limits())
            || !adapter.get_downlevel_capabilities().flags.contains(wgpu::DownlevelFlags::COMPUTE_SHADERS)
            || !adapter.get_texture_format_features(wgpu::TextureFormat::Rgba32Float).allowed_usages.contains(usages) { continue; }
        let caps = surface.get_capabilities(&adapter);
        if !caps.usages.contains(TextureUsages::RENDER_ATTACHMENT)
            || !caps.formats.iter().any(|f| matches!(f, wgpu::TextureFormat::Bgra8UnormSrgb | wgpu::TextureFormat::Rgba8UnormSrgb))
            || !caps.present_modes.contains(&wgpu::PresentMode::Fifo)
            || !caps.alpha_modes.iter().any(|a| matches!(a, wgpu::CompositeAlphaMode::Opaque | wgpu::CompositeAlphaMode::PreMultiplied)) { continue; }
        match pollster::block_on(adapter.request_device(&wgpu::DeviceDescriptor {
            label: Some("graphics-surface-device"), required_features: wgpu::Features::empty(), required_limits: baseline(),
        }, None)) {
            Ok((device, queue)) => return Ok(DeviceSession { instance, adapter, device, queue }),
            Err(e) => last = e.to_string().chars().take(1024).collect(),
        }
    }
    Err(last)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn baseline_is_self_compatible() { assert!(baseline().check_limits(&baseline())); }
    #[test] fn preference_is_discrete_then_integrated() { assert!(rank("discrete") < rank("integrated")); assert!(rank("integrated") < rank("virtual")); }
    #[test] fn inadequate_limit_is_rejected() { let mut l = baseline(); l.max_compute_invocations_per_workgroup = 32; assert!(!baseline().check_limits(&l)); }
}
