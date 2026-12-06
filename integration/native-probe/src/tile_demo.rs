use std::io::Read;
pub fn run()->Result<(),String>{
    const MAX:u64=32*1024*1024;
    let mut bytes=Vec::new();std::io::stdin().lock().take(MAX+1).read_to_end(&mut bytes).map_err(|e|e.to_string())?;
    if bytes.len() as u64>MAX{return Err("job JSON exceeds limit".into());}
    let jobs:Vec<graphics_gpu_tile::TileJob>=serde_json::from_slice(&bytes).map_err(|e|e.to_string())?;
    for j in &jobs{j.validate()?;}
    let outcome=graphics_gpu_device::open_device();let session=outcome.session.ok_or("no compatible hardware GPU")?;
    let results=graphics_gpu_tile::evaluate_batch(&session,&jobs)?;
    println!("{}",serde_json::to_string(&results).map_err(|e|e.to_string())?);Ok(())
}
