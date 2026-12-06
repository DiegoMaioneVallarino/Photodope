#![forbid(unsafe_code)]
//! Product-agnostic foundation. Evaluation and action contracts arrive later.

pub mod time;

pub const KERNEL_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum KernelStatus {
    Scaffold,
}

pub const fn status() -> KernelStatus {
    KernelStatus::Scaffold
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reports_scaffold_without_claiming_render_support() {
        assert_eq!(status(), KernelStatus::Scaffold);
    }
}
