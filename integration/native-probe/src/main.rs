#![forbid(unsafe_code)]
mod surface_demo;
mod resource_demo;
mod tile_demo;
fn main() {
    let args: Vec<_> = std::env::args().skip(1).collect();
    if args.len() == 1 && args[0] == "--gpu-json" {
        let outcome = graphics_gpu_device::open_device();
        // JSON is a snapshot. The device is dropped when this process exits.
        println!("{}", serde_json::to_string_pretty(&outcome.report).expect("serializable report"));
        return;
    }
    if args.len() == 1 && args[0] == "--surface-demo" {
        if let Err(e) = surface_demo::run() { eprintln!("surface probe: {e}"); std::process::exit(1); }
        return;
    }
    if args.len() == 1 && args[0] == "--resource-demo" {
        if let Err(e) = resource_demo::run() { eprintln!("resource probe: {e}"); std::process::exit(1); }
        return;
    }
    if args.len() == 1 && args[0] == "--tile-json" {
        if let Err(e) = tile_demo::run() { eprintln!("tile probe: {e}"); std::process::exit(1); }
        return;
    }
    if !args.is_empty() { eprintln!("Usage: graphics-native-probe [--gpu-json | --surface-demo | --resource-demo | --tile-json]"); std::process::exit(2); }
    println!("Graphics kernel {}: {:?}", graphics_kernel::KERNEL_VERSION, graphics_kernel::status());
    println!("Operator package linked to {}", graphics_operators::kernel_version());
    println!("Registered operators: {}", graphics_operators::registered_operator_count());
    println!("Use --gpu-json for native adapter negotiation; --surface-demo for manual native presentation; no desktop transport.");
}
