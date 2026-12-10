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
physics and waves settle, and while the page is hidden. Visual settings stay the
same; physics and wave simulation retain their 60 Hz fixed steps.

On localhost, use `?fps=24` or `?fps=15` to force a rate for comparison.

## Atmosphere

Warm directional sunlight preserves the original angle. Sparse shader-animated
 dust uses one shared points mesh without shadows; its clock advances only on
existing scene frames and pauses when the scene sleeps. Fine monochrome grain
is generated once as a static, pointer-transparent overlay. Neither effect adds
an animation loop or postprocessing target. Dust count, opacity, and grain
opacity are grouped in `src/atmosphere.ts`.
