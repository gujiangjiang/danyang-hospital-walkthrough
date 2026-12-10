import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { cylinder, rounded } from '../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { reusableModel } from '../../render/resources.js';
import { ovalProfile } from './bowl-profile.js';

const ceramic = new THREE.MeshPhysicalMaterial({ color: 0xf5f7f3, roughness: .24, clearcoat: .28 });
const grip = new THREE.MeshStandardMaterial({ color: 0xecf0eb, roughness: .44 });
const drain = new THREE.MeshStandardMaterial({ color: 0x566968, roughness: .42 });
const water = new THREE.MeshPhysicalMaterial({ color: 0x8ea9a8, roughness: .15,
  clearcoat: .7, transparent: true, opacity: .45, depthWrite: false });

function addPan(root) {
  // The low deck leaves room for a real recess above the continuous tile
  // floor. The glazed lip rolls into a sloped bowl and a smaller rear outlet.
  const bowl = ovalProfile([
    [0, .242, .331, 0, .42], [.004, .255, .340, 0, .42],
    [.014, .263, .347, 0, .42], [.059, .263, .347, 0, .42],
    [.069, .256, .341, 0, .42], [.072, .239, .325, 0, .45],
    [.073, .161, .278, .004, .56], [.081, .139, .251, .006, .72],
    [.082, .128, .243, .006, .82], [.073, .120, .233, .003, .89],
    [.059, .106, .200, -.012], [.044, .088, .162, -.035],
    [.031, .069, .125, -.052], [.021, .046, .083, -.078],
    [.014, .032, .041, -.096], [.008, .028, .035, -.101],
  ], ceramic);
  bowl.name = '蹲便器 · 釉面陶瓷和凹斗';
  root.add(bowl);
  const outlet = new THREE.Mesh(new THREE.CircleGeometry(1, 32), drain);
  outlet.rotation.x = -Math.PI / 2;
  outlet.position.set(0, .008, -.101);
  outlet.scale.set(.028, .035, 1);
  root.add(outlet);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 40), water);
  pool.position.set(0, .031, -.052);
  pool.scale.set(.068, .124, 1);
  pool.rotation.x = -Math.PI / 2;
  pool.name = '蹲便器 · 水封';
  root.add(pool);
  for (const side of [-1, 1]) {
    const x = side * .201;
    rounded(root, ceramic, x, .077, .015, .096, .017, .504, .008, 1);
    for (let i = 0; i < 8; i++) rounded(root, grip, x, .0865, -.194 + i * .060,
      .078, .006, .012, .0025, 1);
  }
}

function addFlushValve(root) {
  const back = -.322;
  cylinder(root, MAT.chrome, 0, .436, back, .014, .734);
  cylinder(root, MAT.steel, 0, .080, back, .026, .020);
  cylinder(root, MAT.chrome, 0, .791, back, .023, .033);
  cylinder(root, MAT.chrome, 0, .832, back, .028, .056);
  cylinder(root, MAT.steel, 0, .865, back, .025, .013);
  cylinder(root, MAT.chrome, 0, .835, back + .034, .017, .023, 'z');
  cylinder(root, MAT.aluminium, 0, .835, back + .047, .014, .009, 'z');
}

function addCubicle(root) {
  for (const side of [-1, 1]) {
    block(root, MAT.laminate, side * .465, 1.04, 0, .025, 1.83, 1.21);
    cylinder(root, MAT.aluminium, side * .465, .08, .49, .018, .14, 'y', 8);
  }
  const hinge = new THREE.Group();
  hinge.position.set(-.45, 0, .59); hinge.rotation.y = .72; root.add(hinge);
  block(hinge, MAT.laminate, .425, 1.04, 0, .85, 1.78, .025);
  block(hinge, MAT.chrome, .77, 1.02, .035, .035, .10, .04);
}

export function squatToilet({ cubicle = false } = {}) {
  return reusableModel(cubicle ? 'squat-toilet-with-cubicle' : 'squat-toilet', () => {
    const root = new THREE.Group();
    root.name = '蹲式厕位';
    addPan(root);
    addFlushValve(root);
    if (cubicle) addCubicle(root);
    return finishEquipment(root);
  });
}
