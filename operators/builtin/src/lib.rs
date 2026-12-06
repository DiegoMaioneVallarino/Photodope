#![forbid(unsafe_code)]
//! Shared operator package boundary. No operators are registered in B002.

pub fn kernel_version() -> &'static str {
    graphics_kernel::KERNEL_VERSION
}

pub const fn registered_operator_count() -> usize {
    0
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn package_links_kernel_without_product() {
        assert_eq!(kernel_version(), graphics_kernel::KERNEL_VERSION);
        assert_eq!(registered_operator_count(), 0);
    }
}
