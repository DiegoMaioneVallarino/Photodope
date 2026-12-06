use graphics_gpu_resources::{BufferRole, Descriptor, Format, Resource, ResourcePool, DEFAULT_BUDGET, DEFAULT_MAX_ENTRIES};
pub fn run() -> Result<(),String> {
    let outcome = graphics_gpu_device::open_device();
    let session = outcome.session.ok_or("no compatible GPU device")?;
    let mut pool = ResourcePool::new(&session, DEFAULT_BUDGET, DEFAULT_MAX_ENTRIES)?;
    let desc = Descriptor::Buffer { size: 4096, role: BufferRole::Storage };
    let a = pool.acquire(desc)?;
    let first = a.id();
    let mut encoder = session.device.create_command_encoder(&wgpu::CommandEncoderDescriptor { label: Some("resource-probe") });
    match pool.get(&a)? { Resource::Buffer(b) => encoder.clear_buffer(b,0,None), _ => return Err("expected buffer".into()) }
    session.queue.submit(Some(encoder.finish()));
    pool.release(a)?;
    let b = pool.acquire(desc)?;
    if b.id() == first { return Err("pending buffer reused".into()); }
    let tex = pool.acquire(Descriptor::Texture { width:256,height:256,format:Format::Rgba32Float })?;
    println!("Before wait: {:?}",pool.stats());
    pool.reclaim_after_wait()?;
    let c = pool.acquire(desc)?;
    if c.id()!=first { return Err("expected reuse after wait".into()); }
    pool.release(b)?; pool.release(c)?; pool.release(tex)?;
    pool.reclaim_after_wait()?;
    println!("After wait: {:?}",pool.stats());
    println!("Trimmed logical bytes: {}",pool.trim_idle());
    if pool.stats().entries!=0 { return Err("pool did not drain".into()); }
    Ok(())
}
