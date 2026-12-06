//! Manual desktop smoke test; deliberately separate from the React shell.
use std::sync::Arc;
use graphics_gpu_surface::{DrawOutcome, SurfacePresenter};
use winit::{dpi::LogicalSize,event::{Event,WindowEvent},event_loop::{ControlFlow,EventLoop},window::WindowBuilder};
pub fn run()->Result<(),Box<dyn std::error::Error>>{
    let event_loop=EventLoop::new()?;
    let window=Arc::new(WindowBuilder::new().with_title("Graphics surface probe — B026").with_inner_size(LogicalSize::new(800.0,480.0)).build(&event_loop)?);
    let size=window.inner_size();
    let mut presenter=SurfacePresenter::new(window.clone(),size.width,size.height).map_err(std::io::Error::other)?;
    let mut retried=false;
    window.request_redraw();
    event_loop.run(move |event,target|{
        target.set_control_flow(ControlFlow::Wait);
        if let Event::WindowEvent{window_id,event}=event {
            if window_id!=window.id(){return;}
            match event {
                WindowEvent::CloseRequested=>target.exit(),
                WindowEvent::Resized(size)=>{retried=false;match presenter.resize(size.width,size.height){Ok(())=>window.request_redraw(),Err(e)=>eprintln!("resize suspended: {e}")}},
                WindowEvent::RedrawRequested=>match presenter.draw_clear(){
                    Ok(DrawOutcome::Presented)=>{retried=false;println!("present submitted: {} CPU timing: {:?}",presenter.presented(),presenter.last_timing());},
                    Ok(DrawOutcome::Retry) if !retried=>{retried=true;window.request_redraw();},
                    Ok(DrawOutcome::Terminal)=>{eprintln!("terminal surface error");target.exit();},
                    Ok(other)=>eprintln!("surface: {other:?}"),
                    Err(e)=>eprintln!("surface error: {e}"),
                },
                _=>{},
            }
        }
    })?;
    Ok(())
}
