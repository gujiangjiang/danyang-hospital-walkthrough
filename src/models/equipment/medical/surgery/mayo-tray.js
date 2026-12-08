import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { component } from '../../../../render/geometry/finish-model.js';
import { link, rounded } from '../../../../render/geometry/component-primitives.js';
import { wheels } from '../../mobility/caster-base.js';

function scissors(group, x, y, z) {
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.016, .0035, 6, 14), MAT.chrome);
    ring.rotation.x = Math.PI / 2; ring.position.set(x + side * .019, y, z + .038); group.add(ring);
    link(group, [x + side * .019, y, z + .024], [x - side * .013, y, z - .075], .006, .006, MAT.chrome);
  }
}

export function mayoTray() {
  const g = new THREE.Group(); g.name = '可调式托盘车';
  for (const x of [-.20, .20]) link(g, [x, .10, -.16], [x, .10, .18], .035, .035, MAT.steel);
  link(g, [-.20, .10, -.16], [.20, .10, -.16], .035, .035, MAT.steel); wheels(g, .40, .34, .035);
  link(g, [-.20, .10, -.12], [.20, .10, -.12], .035, .035, MAT.steel);
  component(link(g, [.08, .10, -.12], [.08, 1.08, -.12], .033, .033, MAT.steel), '托盘车 · 连续立柱');
  link(g, [.08, 1.08, -.12], [0, 1.08, 0], .035, .035, MAT.steel);
  rounded(g, MAT.steel, 0, 1.10, 0, .64, .030, .43, .023);
  for (const x of [-.31, .31]) block(g, MAT.steel, x, 1.125, 0, .015, .03, .41);
  for (const z of [-.205, .205]) block(g, MAT.steel, 0, 1.125, z, .62, .03, .015);
  for (const x of [-.13, 0, .13]) scissors(g, x, 1.12, 0);
  return g;
}
