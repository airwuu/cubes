type Vector3 = [number, number, number];

type CubeDrop = {
  letter: string;
  position: Vector3;
  rotationDegrees: Vector3;
  velocity: Vector3;
};

// Edit these values and reload to replay the opening drop.
// Axes: X = left/right, Y = up/down, Z = toward/away from the camera.
// Rotation uses degrees around X, Y, Z; Y turns the letter on the surface.
// Position is in world units; velocity is world units per second.
export const cubeDrops: CubeDrop[] = [
  { letter: 'a', position: [-3.70, 2.7,  .08], rotationDegrees: [  9, -8,  -7], velocity: [ .65, 0, -.03] },
  { letter: 'i', position: [-1.85, 4.2, -.06], rotationDegrees: [ -7,  7,   9], velocity: [-.35, 0,  .04] },
  { letter: 'r', position: [ 0.00, 3.1,  .00], rotationDegrees: [  6, -4, -10], velocity: [ .25, 0,  .00] },
  { letter: 'w', position: [ 2.10, 4.8,  .10], rotationDegrees: [-10,  9,   6], velocity: [-.50, 0, -.04] },
  { letter: 'u', position: [ 3.70, 3.6, -.08], rotationDegrees: [  8, -7,   7], velocity: [-.65, 0,  .03] },
];
