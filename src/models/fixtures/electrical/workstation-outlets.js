import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { rounded } from '../../../render/geometry/component-primitives.js';
import { wallPowerOutlet } from './power-outlet.js';
import { networkJack } from './network-jack.js';

export const WORKSTATION_SPACING = .106;
export const FLOOR_BOX_SIZE = [.224, .116];

export function workstationOutlets({ floor = false } = {}) {
  const group = new THREE.Group();
  group.name = floor ? '工位双联地插' : '工位电源及网口';
  const [power, network] = [wallPowerOutlet(), networkJack()];
  power.position.set(-WORKSTATION_SPACING / 2, 0, floor ? -.006 : 0);
  network.position.set(WORKSTATION_SPACING / 2, 0, floor ? -.006 : 0);
  if (floor) {
    const [w, h] = FLOOR_BOX_SIZE;
    // The narrow surround leaves the two sockets visible at floor level.
    rounded(group, MAT.aluminium, 0, 0, -.0005, w, h, .005, .0015, 1);
    block(group, MAT.darkMetal, 0, .054, .002, .127, .003, .002);
  }
  group.add(power, network);
  return group;
}
