# B053 — Parametric Brush Foundation

The dependency-free `@graphics/physical-input/brush` module validates immutable version-1 brush definitions and evaluates scalar channels from explicit pressure, speed, inclination and twist signals. Each channel is a constant or a clamped gamma mapping with an explicit missing-signal fallback. Descending output intervals are supported. Bounds: size 0.1–256, opacity 0–1, aspect 1–8, angle −360–360, gamma 0.1–8. Size units are abstract until a renderer adapter is defined. No UI changes, physical pipeline adapter or rasterization in this build. Multi-signal expressions and brush deposition are future work.

Validation: 15 new Node tests passed; standalone strict TypeScript check passed. Full regression gate and hardware/native/UI validation not rerun.

B054 follow-up: the signal vocabulary is frozen and the full Node regression suite was rerun in split batches; see B054 validation. The actual v1 shape is `{version:1,size,opacity,aspect,angle}`.
