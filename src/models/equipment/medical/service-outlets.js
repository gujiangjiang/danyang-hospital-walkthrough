import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded } from '../../../render/geometry/component-primitives.js';

const GAS_OUTLETS = {
  oxygen: ['氧气接口', 'greenAccent'],
  suction: ['负压吸引接口', 'yellow'],
  air: ['医用空气接口', 'blueAccent'],
};

// Both models mount at local z = 0, with the working face toward +Z.
export function gasOutlet(kind) {
  const [name, color] = GAS_OUTLETS[kind];
  const g = new THREE.Group();
  g.name = name;
  g.userData.medicalOutlet = kind;
  cylinder(g, MAT.plasticDark, 0, 0, .003, .027, .008, 'z', 20);
  cylinder(g, MAT.black, 0, 0, .008, .019, .004, 'z', 16);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.022, .0035, 6, 20), MAT.aluminium);
  rim.position.z = .010;
  const sleeve = new THREE.Mesh(new THREE.RingGeometry(.011, .019, 20), MAT[color]);
  sleeve.position.z = .011;
  g.add(rim, sleeve);
  return g;
}

export function powerOutlet() {
  const g = new THREE.Group();
  g.name = '电源插座';
  g.userData.medicalOutlet = 'power';
  rounded(g, MAT.plasticGrey, 0, 0, .002, .064, .067, .006, .003);
  rounded(g, MAT.plasticWhite, 0, 0, .006, .058, .061, .008, .004);
  for (const side of [-1, 1]) {
    const slot = block(g, MAT.wallDark, side * .012, -.008, .010, .0045, .014, .002);
    slot.rotation.z = -side * .41;
  }
  block(g, MAT.wallDark, 0, .011, .010, .0045, .013, .002);
  return g;
}
