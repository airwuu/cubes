type Vector3 = [number, number, number];

type CubeDrop = {
  letter: string;
  href?: string;
  icon?: 'github' | 'linkedin' | 'email' | 'rss';
  position: Vector3;
  rotationDegrees: Vector3;
  velocity: Vector3;
};

// Edit these values and reload to replay the opening drop.
// Axes: X = left/right, Y = up/down, Z = toward/away from the camera.
// Rotation uses degrees around X, Y, Z; Y turns the letter on the surface.
// Position is in world units; velocity is world units per second.
export const cubeDrops: CubeDrop[] = [
  { letter: 'a', position: [-3.70, 3.3, -.72], rotationDegrees: [  9, -8,  -7], velocity: [ .65, 0, -.03] },
  { letter: 'i', position: [-1.65, 4.8, -.86], rotationDegrees: [ -7,  7,   9], velocity: [-.35, 0,  .04] },
  { letter: 'r', position: [ 0.00, 3.7, -.80], rotationDegrees: [  6, -4, -10], velocity: [ .25, 0,  .00] },
  { letter: 'w', position: [ 2.10, 5.4, -.70], rotationDegrees: [-10,  9,   6], velocity: [-.50, 0, -.04] },
  { letter: 'u', position: [ 3.70, 4.2, -.88], rotationDegrees: [  8, -7,   7], velocity: [-.65, 0,  .03] },
  { letter: 'GitHub', icon: 'github', href: 'https://github.com/airwuu', position: [-3.0, 1.8, 1.3], rotationDegrees: [4, -18, -3], velocity: [.03, 0, 0] },
  { letter: 'LinkedIn', icon: 'linkedin', href: 'https://www.linkedin.com/in/airwu/', position: [-1.0, 1.8, 1.3], rotationDegrees: [-4, 14, 3], velocity: [0, 0, .02] },
  { letter: 'Email', icon: 'email', href: 'mailto:awu0103@gmail.com', position: [1.0, 1.8, 1.3], rotationDegrees: [-3, 12, 4], velocity: [0, 0, 0] },
  { letter: 'RSS feed', icon: 'rss', href: '/rss.xml', position: [3.0, 1.8, 1.3], rotationDegrees: [3, -15, -4], velocity: [-.03, 0, 0] },
];
