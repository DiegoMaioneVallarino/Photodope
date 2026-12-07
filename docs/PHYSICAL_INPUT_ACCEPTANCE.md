# Physical input acceptance — Wacom Cintiq 13 (planned)

Hardware acceptance has not been executed. The exact Cintiq model, driver, Windows version and browser should be recorded by the tester; no assumed tilt or pressure capability. Pen Lab is diagnostic; B051 supports local trace export and isolated replay. B052 connects the separate experimental CPU paint host to the integrated pipeline.

1. Start the app with `npm install` (if needed), then `npm run dev`. Open Pen Lab and Stroke Playground. Confirm the device is reported as `pen`, not `mouse`, during contact.
2. Draw three light-to-firm sweeps, releasing after each. Record observed range, raw/normalized/response values and whether `Use sweep` becomes available. Apply a deliberate sweep and compare gamma settings; release pressure zero must remain distinguishable from missing data.
3. Hold the pen at several inclinations and rotate its body if the hardware reports twist. Record reported tilt and orientation; a constant zero is not proof of sensor support.
4. Draw a slow straight line, a fast line, a slow curve, a sharp corner, a stationary hold, and a fast zigzag. Compare dashed raw and blue stabilized trajectories, offset and peak offset. Note perceived lag, corner rounding, and any terminal jump. Do not interpret spatial offset as measured latency.
5. Leave the surface during a contact, release, then start a new gesture. Verify capture, reset, and no unexpected carryover. Switch focus during a contact to verify cancellation. Compare mouse fallback separately.
6. If pressure is missing or fixed, record the driver/Windows Ink setting and browser before changing anything; compare after one setting change at a time. Do not infer physical pressure support from browser fallback values.

Acceptance evidence: exact hardware/driver/browser, test conditions, screenshots, and raw trace JSON. No physical acceptance claim until these tests are run. GPU and actual brush feel require later gates.

7. After each contact, use **Export trace** in Response Monitor. Rename the downloaded JSON to identify the test condition (e.g. `slow-diagonal-01.json`). Use **Open trace** to verify replay, then scrub individual samples. Include at least one cancelled gesture. Export includes relative timestamps, surface geometry, reported signals and current analysis settings, not hardware identity or document pixels. Share only the files you intend to analyze.

8. B052: append `?paint-host=1` to the Vite URL. Make a short pressure sweep, release and compare the raw preview with the committed CPU frame. Test Undo/Redo, blur cancellation and an oversized gesture (48 total segments in this harness). Default profiles are independent of Pen Lab settings. Do not treat this as a final brush-quality or latency test.
