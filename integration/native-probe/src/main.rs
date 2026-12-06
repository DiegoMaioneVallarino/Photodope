#![forbid(unsafe_code)]
fn main() {
    let args: Vec<_> = std::env::args().skip(1).collect();
    if args.len() == 1 && args[0] == "--gpu-json" {
        let outcome = graphics_gpu_device::open_device();
        // JSON is a snapshot. The device is dropped when this process exits.
        println!("{}", serde_json::to_string_pretty(&outcome.report).expect("serializable report"));
        return;
    }
    if !args.is_empty() { eprintln!("Usage: graphics-native-probe [--gpu-json]"); std::process::exit(2); }
    println!("Graphics kernel {}: {:?}", graphics_kernel::KERNEL_VERSION, graphics_kernel::status());
    println!("Operator package linked to {}", graphics_operators::kernel_version());
    println!("Registered operators: {}", graphics_operators::registered_operator_count());
    println!("Use --gpu-json for native adapter negotiation; no rendering or desktop transport.");
}
