# Capsules

Run `npm install` and `npm run dev`. Build with `npm run build`.

Drag a capsule to move it; grab off-center to rotate it. Mouse and touch supported.

An independent Three.js and Rapier approximation of the Rex capsule scene. Visual parity with the live reference has not been verified.

## Tune the opening drop

Edit `src/drop-config.ts`, then reload. Each letter has an explicit position
(including drop height), rotation in degrees, and initial velocity.
X is left/right, Y is vertical, and Z is depth. Y rotation turns the letter
in the plane of the surface; X and Z tilt it. There is no randomized startup.
