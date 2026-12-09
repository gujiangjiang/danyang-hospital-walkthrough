import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';

export function addSlottedFloorDrain(group, x, z) {
  const grate = new THREE.Group();
  grate.name = '不锈钢格栅地漏';
  grate.position.set(x, 0, z);
  // Tile is laid at y=.003; keep the frame low and recess the dark openings.
  block(grate, MAT.black, 0, .002, 0, .12, .005, .12);
  for (const side of [-1, 1]) {
    block(grate, MAT.steel, side * .055, .006, 0, .01, .006, .12);
    block(grate, MAT.steel, 0, .006, side * .055, .10, .006, .01);
  }
  for (const offset of [-.030, -.010, .010, .030])
    block(grate, MAT.steel, offset, .006, 0, .011, .006, .10);
  group.add(finishEquipment(grate));
}
