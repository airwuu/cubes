# Capsules

Run `npm install` and `npm run dev`. Build with `npm run build`.

Drag a capsule to move it; grab off-center to rotate it. Mouse and touch supported.

An independent Three.js and Rapier approximation of the Rex capsule scene. Visual parity with the live reference has not been verified.

## Tune the opening drop

Edit `src/drop-config.ts`, then reload. Each letter has an explicit position
(including drop height), rotation in degrees, and initial velocity.
X is left/right, Y is vertical, and Z is depth. Y rotation turns the letter
in the plane of the surface; X and Z tilt it. There is no randomized startup.

## Power usage

Rendering is capped at 24 fps, or 15 fps when the browser reports data-saving
mode, at most four logical CPU cores, or at most 4 GB of device memory. These
optional hints are approximate; devices without them start at 24 fps. Sustained
missed frame budgets also switch to 15 fps for the session. Rendering stops once
physics and waves settle, and while the page is hidden. The low-power tier reduces rendering resolution and disables bloom and SMAA;
physics and wave simulation retain their 60 Hz fixed steps.

On localhost, use `?fps=24` or `?fps=15` to force a rate for comparison.

## Atmosphere

Warm directional sunlight preserves the original angle. Sparse shader-animated
 dust uses one shared points mesh without shadows; its clock advances only on
existing scene frames and pauses when the scene sleeps. Fine monochrome grain
is generated once as a static, pointer-transparent overlay. Neither effect adds
an animation loop or postprocessing target. Dust count, opacity, and grain
opacity are grouped in `src/atmosphere.ts`.

## Rendering quality

Art direction and tier budgets live in `src/render-config.ts`. The standard tier
caps DPR at 1.5, uses SMAA before output conversion, and keeps restrained bloom.
Low power caps DPR at 1 and disables both passes. Both tiers use one cached window
lighting setup, on-demand PCF shadows, and inexpensive ground contact shading.
Transmission uses 0.75/0.5 scale, with a 720-pixel viewport-width floor (up to full
resolution) to preserve lettering on small screens. Narrow layouts bring the
camera and secondary props closer to the central scene.

The lamp filament, capsule bevels, and LED spheres use less geometry; static
foliage is batched by material. None of these effects adds an animation loop.
On localhost, `?renderStats=1` exposes complete-frame draw calls, triangles,
resource counts, CPU submission time, and a frame counter in
`#scene[data-render-stats]`. CPU submission time is not GPU frame time. Use this
with real-device profiling to assess performance; headless software rendering
is only useful for correctness and relative draw/geometry counts.

Run `JOURNAL_TEST_URL=http://localhost:4321 npx playwright test tests/rendering.spec.ts`
against a running local preview to check standard/low-power idle and resize behavior.
