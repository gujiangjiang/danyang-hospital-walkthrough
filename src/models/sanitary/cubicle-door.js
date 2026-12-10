import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { cylinder, rounded } from '../../render/geometry/component-primitives.js';
import { rectangle } from '../../scene/spatial/polygons.js';

const FOOT = .046, THICKNESS = .025;

// Local +X points across the closed opening; the fixed panel ends at x=0.
// Set the pivot on the outer corner so the two hinge leaves touch the pin
// and their respective panels even with the moving leaf folded back.
export function cubicleDoor(width, angle) {
  const door = new THREE.Group();
  const pinX = .019, pinZ = Math.sign(angle) * .021;
  const leaf = new THREE.Group(); leaf.name = '隔间门 · 门扇';
  leaf.position.set(pinX, 0, pinZ); leaf.rotation.y = angle; door.add(leaf);
  block(door, MAT.steel, 0, .010, 0, FOOT, .020, FOOT);
  block(door, MAT.aluminium, 0, 1.004, 0, .036, 1.98, .036);
  const start = .007, end = width - .015 - pinX, middle = (start + end) / 2;
  rounded(leaf, MAT.laminate, middle, 1.015, -pinZ, end - start, 1.79, THICKNESS, .005);
  for (const y of [.39, 1.62]) {
    block(door, MAT.steel, -.009, y, pinZ * .8, .056, .061, .012);
    cylinder(door, MAT.chrome, pinX, y, pinZ, .009, .084);
    block(leaf, MAT.steel, .022, y, -pinZ * .47, .053, .048, .024);
  }
  for (const side of [-1, 1]) rounded(leaf, MAT.steel, end - .052, 1.06, -pinZ + side * .022, .028, .095, .025, .005);
  const center = leaf.localToWorld(new THREE.Vector3(middle, 0, -pinZ));
  door.userData.cubicleFootprints = [rectangle(0, 0, FOOT, FOOT),
    rectangle(center.x, center.z, end - start, THICKNESS, angle)];
  return door;
}
