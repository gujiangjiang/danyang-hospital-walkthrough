import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { pane, prism } from '../../render/geometry/mesh-primitives.js';
import { signFace } from '../../render/screens/sign-face.js';

export const ROOM_SIDE_SIGN = Object.freeze({ width: .20, height: .52, projection: .17 });

export function roomSideSign(title) {
  const { width, height, projection } = ROOM_SIDE_SIGN;
  const group = new THREE.Group();
  group.userData.sign = { width, height, kind: 'vertical', title, icons: [] };

  // Local +Z points into the corridor; seat the back just inside the wall face.
  const back = -.004;
  const footprint = [[[-width / 2, back], [width / 2, back], [0, projection]]];
  prism(group, footprint, -height / 2, height / 2, MAT.wallDark);

  const rise = projection - back;
  const yaw = Math.atan2(rise, width / 2);
  const faceWidth = Math.hypot(width / 2, rise) - .012;
  const faceHeight = height - .012;
  const print = signFace(title, '', { kind: 'vertical', theme: 'clinical', aspect: faceWidth / faceHeight });
  const faceOffset = .0015;
  for (const side of [-1, 1]) {
    pane(group, print, side * (width / 4 + Math.sin(yaw) * faceOffset), 0,
      (back + projection) / 2 + Math.cos(yaw) * faceOffset, faceWidth, faceHeight, side * yaw);
  }
  return group;
}
