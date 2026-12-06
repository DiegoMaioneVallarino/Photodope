#![forbid(unsafe_code)]
//! B028 diagnostic compute path. Not registered with the production scheduler.
use graphics_gpu_device::DeviceSession;
use graphics_gpu_resources::{BufferRole,Descriptor,Lease,Resource,ResourcePool};
use serde::Deserialize;
pub const WGSL: &str = include_str!("tile.wgsl");
#[derive(Debug, Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct TileJob {
    op:u32,width:u32,height:u32,offset_x:u32,offset_y:u32,doc_width:u32,doc_height:u32,size:u32,vertical:bool,
    input_x:u32,input_y:u32,input_width:u32,input_height:u32,a:[f32;4],b:[f32;4],input_a:Vec<f32>,input_b:Vec<f32>,
}
fn valid_pixels(p:&[f32])->bool { p.len()%4==0 && p.chunks_exact(4).all(|c| c.iter().all(|v|v.is_finite()&&*v>=0.0&&*v<=1.0)&&c[..3].iter().all(|v|*v<=c[3])) }
impl TileJob {
    pub fn validate(&self)->Result<(),String>{
        let j=self;
        if j.op>4 || j.width==0 || j.height==0 || j.width>1024 || j.height>1024 || j.width*j.height>65536 || j.doc_width>i32::MAX as u32 || j.doc_height>i32::MAX as u32 || j.offset_x.checked_add(j.width).map_or(true,|v|v>j.doc_width) || j.offset_y.checked_add(j.height).map_or(true,|v|v>j.doc_height) {return Err("invalid tile bounds".into());}
        if (j.op==2 && !(1..=1024).contains(&j.size)) || (j.op==3 && j.size>64) || (j.op!=2 && j.op!=3 && j.size!=0) || (j.op!=1 && j.vertical) {return Err("invalid operator parameters".into());}
        let (x,y,w,h)=match j.op {3=>{let x=j.offset_x.saturating_sub(j.size);let y=j.offset_y.saturating_sub(j.size);(x,y,(j.offset_x+j.width+j.size).min(j.doc_width)-x,(j.offset_y+j.height+j.size).min(j.doc_height)-y)},4=>(j.offset_x,j.offset_y,j.width,j.height),_=>(0,0,0,0)};
        let n=u64::from(w)*u64::from(h);let out=u64::from(j.width)*u64::from(j.height);
        if (j.input_x,j.input_y,j.input_width,j.input_height)!=(x,y,w,h)||n>524288||j.input_a.len() as u64!=n*4||j.input_b.len() as u64!=(if j.op==4 {out*4}else{0}) {return Err("invalid input ROI or length".into());}
        if j.op==3 && out*u64::from(2*j.size+1).pow(2)>16777216{return Err("blur work budget".into());}
        if ![&j.a[..],&j.b[..],&j.input_a[..],&j.input_b[..]].iter().all(|p|valid_pixels(p)){return Err("invalid premultiplied pixels".into());}Ok(())
    }
    fn words(&self)->Vec<u8>{let mut words=vec![self.op,self.width,self.height,self.offset_x,self.offset_y,self.doc_width,self.doc_height,self.size,self.vertical as u32,self.input_x,self.input_y,self.input_width];words.extend(self.a.iter().chain(self.b.iter()).map(|v|v.to_bits()));words.into_iter().flat_map(u32::to_le_bytes).collect()}
}
fn bytes(p:&[f32])->Vec<u8>{if p.is_empty(){vec![0;16]}else{p.iter().flat_map(|v|v.to_le_bytes()).collect()}}
fn buffer<'a>(pool:&'a ResourcePool<'_>,lease:&Lease)->Result<&'a wgpu::Buffer,String>{match pool.get(lease)?{Resource::Buffer(b)=>Ok(b),_=>Err("expected buffer".into())}}
fn scoped<T>(device:&wgpu::Device,f:impl FnOnce()->Result<T,String>)->Result<T,String>{device.push_error_scope(wgpu::ErrorFilter::OutOfMemory);device.push_error_scope(wgpu::ErrorFilter::Validation);let result=f();let validation=pollster::block_on(device.pop_error_scope());let oom=pollster::block_on(device.pop_error_scope());if let Some(e)=validation.or(oom){return Err(e.to_string());}result}
/// All inputs are fully initialized, output is fully written, and the readback
/// is unmapped before pool release. A failed batch publishes no results.
pub fn evaluate_batch(session:&DeviceSession,jobs:&[TileJob])->Result<Vec<Vec<f32>>,String>{
    if jobs.is_empty()||jobs.len()>64{return Err("batch job limit".into());}
    let mut floats=0u64;for j in jobs{j.validate()?;floats+=j.input_a.len() as u64+j.input_b.len() as u64+u64::from(j.width)*u64::from(j.height)*4;if floats>2097152{return Err("batch float budget".into());}}
    let d=&session.device;let q=&session.queue;
    let pipeline=scoped(d,||{let shader=d.create_shader_module(wgpu::ShaderModuleDescriptor{label:Some("reference-tile-wgsl"),source:wgpu::ShaderSource::Wgsl(WGSL.into())});Ok(d.create_compute_pipeline(&wgpu::ComputePipelineDescriptor{label:Some("reference-tile-pipeline"),layout:None,module:&shader,entry_point:"main"}))})?;
    let layout=pipeline.get_bind_group_layout(0);let mut pool=ResourcePool::new(session,64*1024*1024,64)?;let mut results=Vec::new();
    for j in jobs{
        let p=j.words();let a=bytes(&j.input_a);let b=bytes(&j.input_b);let size=u64::from(j.width)*u64::from(j.height)*16;
        let storage=|size|Descriptor::Buffer{size,role:BufferRole::Storage};
        let lp=pool.acquire(storage(p.len() as u64))?;let la=pool.acquire(storage(a.len() as u64))?;let lb=pool.acquire(storage(b.len() as u64))?;let lo=pool.acquire(storage(size))?;let lr=pool.acquire(Descriptor::Buffer{size,role:BufferRole::Readback})?;
        let pixels=scoped(d,||{
            let pb=buffer(&pool,&lp)?;let ab=buffer(&pool,&la)?;let bb=buffer(&pool,&lb)?;let ob=buffer(&pool,&lo)?;let rb=buffer(&pool,&lr)?;
            q.write_buffer(pb,0,&p);q.write_buffer(ab,0,&a);q.write_buffer(bb,0,&b);
            let bind=d.create_bind_group(&wgpu::BindGroupDescriptor{label:Some("tile-bindings"),layout:&layout,entries:&[wgpu::BindGroupEntry{binding:0,resource:pb.as_entire_binding()},wgpu::BindGroupEntry{binding:1,resource:ab.as_entire_binding()},wgpu::BindGroupEntry{binding:2,resource:bb.as_entire_binding()},wgpu::BindGroupEntry{binding:3,resource:ob.as_entire_binding()}]});
            let mut encoder=d.create_command_encoder(&wgpu::CommandEncoderDescriptor{label:Some("tile-dispatch")});
            {let mut pass=encoder.begin_compute_pass(&wgpu::ComputePassDescriptor{label:Some("tile-compute"),timestamp_writes:None});pass.set_pipeline(&pipeline);pass.set_bind_group(0,&bind,&[]);pass.dispatch_workgroups((j.width+7)/8,(j.height+7)/8,1);}
            encoder.copy_buffer_to_buffer(ob,0,rb,0,size);q.submit(Some(encoder.finish()));
            let slice=rb.slice(..);let (tx,rx)=std::sync::mpsc::sync_channel(1);slice.map_async(wgpu::MapMode::Read,move|r|{let _=tx.send(r);});let _=d.poll(wgpu::Maintain::Wait);
            rx.recv().map_err(|_|"readback callback dropped")?.map_err(|e|e.to_string())?;
            let mapped=slice.get_mapped_range();let result:Vec<f32>=mapped.chunks_exact(4).map(|c|f32::from_le_bytes(c.try_into().expect("four bytes"))).collect();drop(mapped);rb.unmap();
            if !valid_pixels(&result){return Err("invalid GPU output pixels".into());}Ok(result)
        })?;
        for lease in [lp,la,lb,lo,lr]{pool.release(lease)?;}pool.reclaim_after_wait()?;results.push(pixels);
    }Ok(results)
}
#[cfg(test)] mod tests{use super::*;
 #[test] fn shader_parses_and_validates(){let module=naga::front::wgsl::parse_str(WGSL).expect("WGSL parse");naga::valid::Validator::new(naga::valid::ValidationFlags::all(),naga::valid::Capabilities::empty()).validate(&module).expect("WGSL validation");}
 fn job()->TileJob{TileJob{op:0,width:17,height:9,offset_x:0,offset_y:0,doc_width:17,doc_height:9,size:0,vertical:false,input_x:0,input_y:0,input_width:0,input_height:0,a:[0.1,0.2,0.3,0.5],b:[0.;4],input_a:vec![],input_b:vec![]}}
 #[test] fn abi_words(){let j=job();j.validate().unwrap();let w=j.words();assert_eq!(w.len(),80);assert_eq!(&w[4..8],&17u32.to_le_bytes());assert_eq!(&w[48..52],&0.1f32.to_le_bytes());}
 #[test] fn rejects_bad_alpha(){let mut j=job();j.a[3]=0.;assert!(j.validate().is_err());}
 #[test] fn rejects_invalid_halo(){let mut j=job();j.op=3;j.size=2;assert!(j.validate().is_err());}
}
