import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { cylinder, link, rounded, tube } from '../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { reusableModel } from '../../render/resources.js';

// The back of each fixing plate seats on local z=0; +Z faces the cubicle.
export function wallShower() {
  return reusableModel('wall-shower', () => {
    const group = new THREE.Group();
    const chrome = MAT.chrome;
    for (const x of [-.068, .068]) {
      cylinder(group, MAT.steel, x, 1.145, .004, .030, .012, 'z');
      cylinder(group, chrome, x, 1.145, .040, .016, .068, 'z');
      cylinder(group, chrome, x * 1.43, 1.145, .075, .027, .028, 'x');
    }
    cylinder(group, chrome, 0, 1.145, .075, .024, .178, 'x');
    cylinder(group, MAT.steel, 0, 1.174, .075, .017, .026);
    cylinder(group, MAT.steel, 0, 1.79, .006, .025, .015, 'z');
    cylinder(group, chrome, 0, 1.79, .041, .014, .065, 'z');
    tube(group, [[0, 1.178, .075], [0, 1.80, .075], [0, 2.012, .075],
      [0, 2.087, .112], [0, 2.093, .256], [0, 2.075, .281]], .011, chrome);
    cylinder(group, chrome, 0, 2.064, .281, .080, .026);
    cylinder(group, MAT.plasticDark, 0, 2.049, .281, .066, .006);
    for (let i = 0; i < 8; i++) {
      const theta = i * Math.PI / 4;
      cylinder(group, MAT.plasticGrey, Math.cos(theta) * .047, 2.046, .281 + Math.sin(theta) * .047, .0035, .004, 'y', 8);
    }

    // The flexible hose only runs from the mixer outlet to the hand spray.
    cylinder(group, MAT.steel, .048, 1.115, .075, .012, .022);
    tube(group, [[.048, 1.108, .075], [.053, .924, .095], [.117, .765, .108],
      [.175, .829, .113], [.192, 1.09, .108], [.157, 1.405, .091]], .008, chrome);
    rounded(group, MAT.steel, .077, 1.48, .079, .172, .021, .029, .006);
    cylinder(group, MAT.steel, .157, 1.408, .091, .013, .024);
    cylinder(group, chrome, .157, 1.481, .091, .012, .138);
    cylinder(group, chrome, .157, 1.579, .104, .040, .022, 'z');
    cylinder(group, MAT.plasticDark, .157, 1.579, .117, .033, .006, 'z');

    block(group, MAT.steel, -.176, 1.010, .007, .134, .051, .016);
    rounded(group, MAT.corian, -.176, 1.037, .057, .167, .024, .114, .008);
    for (const x of [-.225, -.127]) link(group, [x, .989, .010], [x, 1.031, .096], .016, .018, MAT.steel);
    return finishEquipment(group);
  });
}
