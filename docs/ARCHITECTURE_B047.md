# B047 — Tilt, Azimuth & Orientation

## Scope

The shared physical-input package exports `@graphics/physical-input/orientation`. No new package, dependency, document format, action schema, stylesheet or artwork. B045 raw capture and B046 pressure calibration remain unchanged. Orientation is a derived diagnostic, not a brush operator or a native hardware claim.

## Coordinates and singularities

Use screen x right, y down, z away from surface. For non-saturated reported tilt channels tx and ty (degrees), direction is normalize([tan(tx), tan(ty), 1]). Inclination = atan2(hypot(x,y), z), altitude = atan2(z, hypot(x,y)), azimuth = atan2(y,x) wrapped into [0,360). Vertical orientation has null azimuth. Single exact ±90° projection uses the axial horizontal limiting convention; double saturation leaves direction and azimuth null because the slope ratio cannot be recovered. These are mathematical interpretations of reported/possibly quantized channels, not proof of exact physical angles. Missing tilt leaves direction unknown. Twist is preserved independently (0–359°); browser default zero is not evidence of sensor capability. Mouse/touch orientation is unavailable. No new altitudeAngle/azimuthAngle browser fields are read.

## Derived contracts

`deriveOrientation(sample)` returns frozen `PenOrientation` with source, status, direction, inclination, altitude, azimuth, twist. `orientTrace(trace)` maps the bounded v1 trace without modifying it; terminal samples remain present. `orientationFootprint(orientation,radius=1)` returns null for unresolved direction, otherwise semiaxes major = radius*sqrt(aspect), minor = radius/sqrt(aspect), aspect = 1+2*(1-z), angle = azimuth. Area is constant; aspect 1–3 is a provisional diagnostic choice, not a physical nib or pressure-dependent footprint. Twist does not rotate the projected axis.

## UI integration

Existing Tilt Response panel uses the latest reported pen sample with a top projection and equal-scale side inclination. Existing document tilt slider remains a synthetic dashed reference. No fallback from missing orientation to a fictitious pen report. End/cancel still displays the last report; active/ended/cancelled state is visible in Response Monitor. Pressure and raw capture remain independent. No painting, hover, interpolation, native enumeration, hardware capability discovery, calibration of angles, smoothing or persistent device profiles yet.

## Validation

19 new Node tests include 32,041 integer slope pairs with inverse-projection checks, unit length, complementarity, quadrants, vertical/horizontal singularities, missing values, independent twist, constant area, immutable trace and deterministic replay. Auxiliary Chromium/React 18.2 CDP emulated pen validates vertical, diagonal, azimuth 45/315, twist 30/120, double saturation, release zero, mouse unavailable, synthetic preview separate. Official Vite/React 19, full UI typecheck, native GPU, physical devices and local acceptance pending. See validation JSON.
