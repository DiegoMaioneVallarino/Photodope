# B002 — Package boundaries and dependency governance

## Physical workspace

The repository root remains the Vite host so the existing `npm run dev` workflow is preserved. The canonical Photodope UI is now under `products/photodope/desktop/src`. The root `src/main.tsx` is only an entry adapter. There is one copy of the product source. Do not edit the adapter to implement product features.

| Package | Public surface | Responsibility |
|---|---|---|
| `@photodope/desktop` | `.` (mount entry) | Product shell, local UI state and preview workspaces |
| `@graphics/flowfeel` | `.`, `tokens.css`, `base.css`, `glass.css` | GlassButton, Panel, Slider, Toggle, Icon and reusable styles |
| `@graphics/engine-bridge` | `.` | Product-neutral unavailable capability interface |
| `graphics-kernel` | Rust library | Native foundation status and version only |
| `graphics-operators` | Rust library | Independent operator package scaffold; zero operators |
| `graphics-native-probe` | Rust binary | Links kernel and operator package without any product |

## Dependency rules

Arrows indicate permitted imports, not runtime calls.

- Kernel has no other internal package dependencies.
- Operators may depend on kernel.
- Shared services may depend on kernel and operators.
- Integration may depend on kernel, operators and shared.
- Products may depend on those four lower layers, never on each other.
- Examples may depend on lower layers but not products. The root web host mounts the product through its public entry.
- For B002, separate packages at the same level are forbidden by default. When the kernel is split into multiple crates, introduce an explicit directed allowlist and cycle checks rather than weakening the rule indiscriminately.

The npm workspaces use exact internal package versions and public exports. TypeScript AST checks reject undeclared dependencies, private subpath imports, cross-package relative imports, and nonliteral import/require calls. CSS quoted `@import` paths are also checked. The checker is a development guardrail, not a security sandbox: it does not inspect arbitrary runtime loading, every CSS URL, bundler plugins, or Rust `#[path]` tricks. Cargo metadata checks local crate dependencies including dev/build/target-specific path dependencies. CI is defined for Windows and Linux. A lockfile and reproducible CI install will be generated after actual dependency resolution; no fabricated lockfile is shipped.

## Visual invariants

The v0.1.0 styles, SVG icon paths, artwork, layout and preview state semantics are unchanged. Only source ownership, imports and version labels change. Shared Flowfeel is a source package, not a published npm package. It exports the same existing primitives, with global base styles explicitly opt-in through CSS imports. Product-specific layouts, radial menu composition and artwork remain in the product. No new visual design decisions are required.

## Native boundary

Rust crates compile independently of React in the intended workspace. No Tauri, IPC, wgpu, DAG, actions, operator execution or actual native bridge yet. The probe is not the B007 headless engine or B036 cross-product rendering test. The TypeScript bridge remains unavailable; React does not implement a competing renderer. Before Effects is only a reserved folder, not a product implementation.

## Next

B003 — Universal Action Registry: product-neutral action identity, typed descriptors and explicit distinction between local UI commands and future document operations. Do not move preview history into the native journal prematurely.
