import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { cylinder } from '../../render/geometry/component-primitives.js';

// Independent floor-mounted guard; width includes both circular base plates.
export function windowGuardrail(width, height = 1.10) {
  const group = new THREE.Group();
  group.name = '幕墙洞口 · 室内防护栏杆';
  group.userData.windowGuardrail = true;
  const half = width / 2 - .026, top = height - .018, bottom = .075;
  cylinder(group, MAT.steel, 0, top, 0, .018, half * 2, 'x', 12);
  cylinder(group, MAT.steel, 0, bottom, 0, .010, half * 2, 'x', 10);
  const bays = Math.ceil(half * 2 / .11);
  for (let i = 0; i <= bays; i++) {
    const x = -half + i * half * 2 / bays, end = i === 0 || i === bays;
    const foot = end ? .016 : bottom;
    cylinder(group, MAT.steel, x, (foot + top) / 2, 0, end ? .012 : .006, top - foot, 'y', 10);
    if (end) cylinder(group, MAT.steel, x, .008, 0, .026, .016, 'y', 12);
  }
  return group;
}
