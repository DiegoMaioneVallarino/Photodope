# B055 — Brush Tip Rasterization

`stroke.tip@1` takes background image, geometry vector [cx,cy,rx,ry] in document pixels, angle in degrees, hardness [0,1], straight linear RGBA. Pure CPU tile operator with same-region dependency. Coverage averages 16 subpixel samples of the elliptical radial ramp. Hardness 1 is a binary ellipse. Radius bounds 0.03–725, center magnitude <=1e7. Source-over premultiplied. Registered only in studio profile through graphics.brush-tips. No automatic lowering of B054 deposits, no UI or GPU integration. Fixed grid can miss very small tips; not exact analytic coverage.

## Validation and integration
The reference coverage is the arithmetic mean of 16 fixed samples at pixel-local offsets 1/8, 3/8, 5/8, 7/8 on each axis. For normalized elliptical distance d and hardness h, coverage is 1 when d <= h, 0 when d >= 1, and (1-d)/(1-h) otherwise (hardness 1 is binary). Source alpha is straight ink alpha times coverage; output is premultiplied source-over. This is alpha accumulation, not physical pigment mixing.

The hand-authored 16-tip example exercises hardness, angle and overlapping opacity. The 320x192 frame is byte-identical on warm replay, 17 tasks reused. `stroke.tip@1` is registered in the fixed studio profile only. No change to legacy stroke.segment or B054 geometric planning. The old studio operator-count assertion was updated from 9 to 10 and now explicitly checks both stroke operators.

13 focused tests include an independent 441-pixel coverage oracle, transparent source-over, clipped ROI equality, off-canvas identity and cache reuse. All 1131 Node cases passed across split runs after correcting the stale profile assertion. 26 Python schema cases, reference TS, boundaries, headless closure and all seven gate demos passed. Native GPU, full Vite build, Wacom, and browser acceptance not run.
