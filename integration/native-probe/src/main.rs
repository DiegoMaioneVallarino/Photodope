#![forbid(unsafe_code)]
fn main() {
    println!("Graphics kernel {}: {:?}", graphics_kernel::KERNEL_VERSION, graphics_kernel::status());
    println!("Operator package linked to {}", graphics_operators::kernel_version());
    println!("Registered operators: {}", graphics_operators::registered_operator_count());
    println!("Native scaffold only; no rendering or desktop transport.");
}
