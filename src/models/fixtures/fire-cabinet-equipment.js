import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { cylinder, rounded, tube } from '../../render/geometry/component-primitives.js';
import { put, cyl } from '../../render/geometry/model-parts.js';
import { signTexture } from '../../render/screens/label-texture.js';

const reelPaint = new THREE.MeshStandardMaterial({ name: '消防卷盘烤漆', color: 0xc03e36, roughness: .39, metalness: .18 });
const hoseFabric = new THREE.MeshStandardMaterial({ name: '折叠消防水带', color: 0xe7dbc0, roughness: .91 });

function ring(parent, material, x, y, z, radius, bead, segments = 28) {
  return put(parent, new THREE.Mesh(new THREE.TorusGeometry(radius, bead, 6, segments), material), x, y, z);
}

function hoseReel(group) {
  const x = -.109, y = .522;
  cylinder(group, MAT.darkMetal, x, y, .022, .037, .026, 'z', 14);
  cylinder(group, reelPaint, x, y, .036, .167, .013, 'z', 40);
  cylinder(group, MAT.rubber, x, y, .056, .147, .036, 'z', 32);
  for (const z of [.043, .055, .067]) ring(group, MAT.rubber, x, y, z, .147, .004);
  cylinder(group, reelPaint, x, y, .078, .167, .013, 'z', 40);
  ring(group, reelPaint, x, y, .086, .152, .005, 40);
  ring(group, reelPaint, x, y, .086, .067, .003);
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3 + .28;
    rounded(group, reelPaint, x + Math.cos(angle) * .108, y + Math.sin(angle) * .108,
      .086, .054, .019, .007, .003, 1).rotation.z = angle;
  }
  cylinder(group, MAT.aluminium, x, y, .091, .031, .011, 'z', 24);
  cylinder(group, MAT.darkMetal, x, y, .098, .013, .009, 'z', 8);
  tube(group, [[x, y, .099], [x - .034, .441, .095], [-.187, .339, .081],
    [-.169, .238, .077], [-.188, .126, .071]], .008, MAT.red);
}

function hydrantValve(group) {
  const x = -.205, z = .052;
  cylinder(group, MAT.red, x, .019, z, .034, .038, 'y', 20);
  cylinder(group, MAT.red, x, .099, z, .025, .140, 'y', 20);
  const casting = new THREE.Mesh(new THREE.SphereGeometry(.039, 16, 10), MAT.red);
  casting.scale.z = .74;
  put(group, casting, x, .091, z);
  cylinder(group, MAT.aluminium, x, .091, .086, .033, .022, 'z', 12);
  cylinder(group, MAT.darkMetal, x, .091, .099, .021, .004, 'z', 20);
  ring(group, MAT.steel, x, .091, .101, .023, .003);
  cylinder(group, MAT.steel, x, .171, z, .009, .028, 'y', 12);
  ring(group, MAT.rubber, x, .184, z, .036, .005).rotation.x = Math.PI / 2;
  block(group, MAT.rubber, x, .184, z, .065, .008, .009);
  block(group, MAT.rubber, x, .184, z, .009, .008, .065);
}

function supplyHose(group) {
  // Flat layers of woven hose sit on the shelf beside the hydrant coupling.
  for (let layer = 0; layer < 5; layer++) {
    rounded(group, hoseFabric, .118 + .004 * (layer % 2), .009 + layer * .017,
      .053, .224 - layer * .007, .017, .075, .012, 1);
  }
  const binding = block(group, MAT.red, .092, .047, .090, .021, .087, .004);
  binding.rotation.z = -.11;
  cylinder(group, MAT.aluminium, .223, .089, .066, .019, .035, 'x', 16);
  cylinder(group, MAT.darkMetal, .243, .089, .066, .021, .009, 'x', 12);

  const x = .202, z = .065;
  put(group, cyl(.018, .179, MAT.aluminium, 18, .010), x, .368, z);
  for (const y of [.30, .403]) block(group, MAT.darkMetal, x, y, .036, .047, .015, .035);
  cylinder(group, MAT.rubber, x, .354, z, .017, .073, 'y', 16);
  cylinder(group, MAT.steel, x, .277, z, .021, .022, 'y', 12);
  cylinder(group, MAT.darkMetal, x, .462, z, .011, .016, 'y', 16);
}

export function hydrantEquipment(group, shelf) {
  const equipment = new THREE.Group();
  equipment.name = '消火栓 · 卷盘、阀门、水带与水枪';
  equipment.position.y = shelf;
  group.add(equipment);
  hoseReel(equipment);
  hydrantValve(equipment);
  supplyHose(equipment);
}

export function fireExtinguisher() {
  const group = new THREE.Group();
  group.name = '干粉灭火器';
  const profile = [[0, 0], [.035, 0], [.043, .008], [.045, .020], [.045, .208],
    [.043, .225], [.034, .242], [.019, .252], [0, .252]];
  group.add(new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 24), MAT.red));
  cylinder(group, MAT.rubber, 0, .012, 0, .047, .016, 'y', 20);
  const map = signTexture('干粉灭火器', 'DRY POWDER', {
    w: 256, h: 272, bg: '#f4f1e8', fg: '#8f2929', accent: '#244e43', align: 'center',
  });
  const print = new THREE.Mesh(new THREE.CylinderGeometry(.0458, .0458, .086, 16, 1, true, -.90, 1.80),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  // Set the bottle label below the white lettering at the center of the glass.
  print.position.y = .080;
  group.add(print);

  cylinder(group, MAT.red, 0, .256, 0, .021, .020, 'y', 16);
  cylinder(group, finish.brass, 0, .276, 0, .015, .022, 'y', 12);
  cylinder(group, MAT.darkMetal, .002, .277, .020, .010, .009, 'z', 16);
  cylinder(group, MAT.plasticWhite, .002, .277, .025, .007, .002, 'z', 16);
  const needle = block(group, MAT.greenAccent, .003, .278, .0265, .009, .002, .001);
  needle.rotation.z = .57;
  rounded(group, MAT.darkMetal, -.005, .290, .001, .052, .008, .022, .004, 1);
  rounded(group, MAT.darkMetal, -.010, .302, .001, .055, .008, .022, .004, 1).rotation.z = -.14;
  ring(group, finish.brass, -.024, .282, .015, .008, .0015, 16);
  tube(group, [[.013, .281, .006], [.051, .254, .010], [.060, .169, .011], [.050, .086, .016]], .0045, MAT.rubber);
  cylinder(group, MAT.darkMetal, .050, .074, .016, .006, .023, 'y', 10);
  block(group, finish.brass, .045, .104, .020, .016, .008, .010);
  return group;
}
