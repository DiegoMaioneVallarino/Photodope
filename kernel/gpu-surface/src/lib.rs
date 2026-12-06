#![forbid(unsafe_code)]
//! B026 native presentation candidate. No product UI or pixel readback.
use std::time::Instant;
use graphics_gpu_device::{open_surface_device, DeviceSession};
use wgpu::{CompositeAlphaMode, PresentMode, SurfaceCapabilities, SurfaceConfiguration, TextureFormat, TextureUsages};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SurfaceState { Suspended, Ready, Reconfigure, Terminal }
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DrawOutcome { Presented, Suspended, Retry, Timeout, Terminal }
/// CPU-side wall-clock durations only; not GPU execution or input-to-photon latency.
#[derive(Debug, Clone, Copy)]
pub struct DrawTiming { pub acquire_us: u128, pub encode_submit_us: u128, pub present_call_us: u128, pub total_us: u128 }
fn choose_config(c: &SurfaceCapabilities, max: u32, width: u32, height: u32) -> Result<Option<SurfaceConfiguration>, String> {
    if width == 0 || height == 0 { return Ok(None); }
    if width > max || height > max { return Err("physical extent exceeds device limit".into()); }
    let format = [TextureFormat::Bgra8UnormSrgb, TextureFormat::Rgba8UnormSrgb].into_iter().find(|f| c.formats.contains(f)).ok_or("no supported sRGB surface format")?;
    let alpha_mode = [CompositeAlphaMode::Opaque, CompositeAlphaMode::PreMultiplied].into_iter().find(|a| c.alpha_modes.contains(a)).ok_or("no supported alpha mode")?;
    if !c.present_modes.contains(&PresentMode::Fifo) || !c.usages.contains(TextureUsages::RENDER_ATTACHMENT) { return Err("surface lacks FIFO or render attachment".into()); }
    Ok(Some(SurfaceConfiguration { usage: TextureUsages::RENDER_ATTACHMENT, format, width, height, present_mode: PresentMode::Fifo, desired_maximum_frame_latency: 2, alpha_mode, view_formats: vec![] }))
}
/// Surface owns the window target; all acquired textures are scoped to draw_clear.
/// The caller must serialize window events on the host thread.
pub struct SurfacePresenter {
    surface: wgpu::Surface<'static>,
    session: DeviceSession,
    state: SurfaceState,
    extent: (u32,u32),
    presented: u64,
    last_timing: Option<DrawTiming>,
}
impl SurfacePresenter {
    pub fn new(target: impl Into<wgpu::SurfaceTarget<'static>>, width: u32, height: u32) -> Result<Self,String> {
        let instance = wgpu::Instance::new(wgpu::InstanceDescriptor { backends: wgpu::Backends::DX12 | wgpu::Backends::VULKAN | wgpu::Backends::METAL, ..Default::default() });
        let surface = instance.create_surface(target).map_err(|e| e.to_string())?;
        let session = open_surface_device(instance, &surface)?;
        let mut p = Self { surface, session, state: SurfaceState::Suspended, extent: (0,0), presented: 0, last_timing: None };
        p.resize(width,height)?;
        Ok(p)
    }
    pub fn state(&self) -> &SurfaceState { &self.state }
    pub fn presented(&self) -> u64 { self.presented }
    pub fn last_timing(&self) -> Option<DrawTiming> { self.last_timing }
    pub fn resize(&mut self,width:u32,height:u32) -> Result<(),String> {
        if self.state == SurfaceState::Terminal { return Err("terminal surface".into()); }
        self.extent=(width,height);
        let caps=self.surface.get_capabilities(&self.session.adapter);
        // On unsupported extents stop drawing rather than presenting a stale configuration.
        self.state=SurfaceState::Suspended;
        if let Some(config)=choose_config(&caps,self.session.device.limits().max_texture_dimension_2d,width,height)? {
            self.surface.configure(&self.session.device,&config);
            self.state=SurfaceState::Ready;
        }
        Ok(())
    }
    /// Clear and present a real surface texture. No readback, IPC or graph evaluation.
    pub fn draw_clear(&mut self) -> Result<DrawOutcome,String> {
        self.last_timing=None;
        match self.state {
            SurfaceState::Terminal => return Ok(DrawOutcome::Terminal),
            SurfaceState::Suspended => return Ok(DrawOutcome::Suspended),
            SurfaceState::Reconfigure => { let (w,h)=self.extent; self.resize(w,h)?; if self.state!=SurfaceState::Ready {return Ok(DrawOutcome::Suspended);} },
            SurfaceState::Ready => {},
        }
        let start=Instant::now();
        let frame=match self.surface.get_current_texture() {
            Ok(f)=>f,
            Err(wgpu::SurfaceError::Timeout)=>return Ok(DrawOutcome::Timeout),
            Err(wgpu::SurfaceError::Lost | wgpu::SurfaceError::Outdated)=>{self.state=SurfaceState::Reconfigure;return Ok(DrawOutcome::Retry);},
            Err(wgpu::SurfaceError::OutOfMemory)=>{self.state=SurfaceState::Terminal;return Ok(DrawOutcome::Terminal);},
        };
        let acquired=Instant::now();
        let view=frame.texture.create_view(&wgpu::TextureViewDescriptor::default());
        let mut encoder=self.session.device.create_command_encoder(&wgpu::CommandEncoderDescriptor{label:Some("surface-clear")});
        {
            let _pass=encoder.begin_render_pass(&wgpu::RenderPassDescriptor{
                label:Some("surface-clear"),color_attachments:&[Some(wgpu::RenderPassColorAttachment{
                    view:&view,resolve_target:None,ops:wgpu::Operations{load:wgpu::LoadOp::Clear(wgpu::Color{r:0.055,g:0.12,b:0.22,a:1.0}),store:wgpu::StoreOp::Store},
                })],depth_stencil_attachment:None,occlusion_query_set:None,timestamp_writes:None,
            });
        }
        self.session.queue.submit(Some(encoder.finish()));
        let submitted=Instant::now();
        frame.present();
        let presented=Instant::now();
        self.last_timing=Some(DrawTiming{acquire_us:(acquired-start).as_micros(),encode_submit_us:(submitted-acquired).as_micros(),present_call_us:(presented-submitted).as_micros(),total_us:(presented-start).as_micros()});
        self.presented=self.presented.saturating_add(1);
        Ok(DrawOutcome::Presented)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    fn caps()->SurfaceCapabilities{SurfaceCapabilities{formats:vec![TextureFormat::Rgba8UnormSrgb,TextureFormat::Bgra8UnormSrgb],present_modes:vec![PresentMode::Fifo],alpha_modes:vec![CompositeAlphaMode::Opaque],usages:TextureUsages::RENDER_ATTACHMENT}}
    #[test] fn zero_extent_suspends(){assert!(choose_config(&caps(),2048,0,10).unwrap().is_none());}
    #[test] fn limit_rejected(){assert!(choose_config(&caps(),2048,2049,10).is_err());}
    #[test] fn deterministic_srgb(){let c=choose_config(&caps(),2048,100,100).unwrap().unwrap();assert_eq!(c.format,TextureFormat::Bgra8UnormSrgb);assert_eq!(c.desired_maximum_frame_latency,2);}
    #[test] fn no_linear_fallback(){let mut c=caps();c.formats=vec![TextureFormat::Rgba8Unorm];assert!(choose_config(&c,2048,100,100).is_err());}
}
