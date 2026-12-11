import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { cylinder, link, rounded } from '../../render/geometry/component-primitives.js';
import { component, finishEquipment } from '../../render/geometry/finish-model.js';
import { signMaterial } from '../../render/screens/label-texture.js';
import { handHygieneFace } from '../../render/screens/hand-hygiene.js';

export const SANITIZER_STAND_SIZE = [.46, .48];

export function sanitizerStand() {
  const g = new THREE.Group();
  g.name = '急诊入口 · 感应手消毒站';
  g.userData.sanitizerStand = { nozzleHeight: 1.041, trayHeight: .853, capacityMl: 1000 };
  const base = new THREE.Group();
  for (const angle of [0, 2 * Math.PI / 3, 4 * Math.PI / 3])
    cylinder(base, MAT.rubber, .155 * Math.cos(angle), .006, .155 * Math.sin(angle), .025, .012, 'y', 16);
  cylinder(base, MAT.darkMetal, 0, .020, 0, .211, .018, 'y', 64);
  cylinder(base, MAT.steel, 0, .033, 0, .208, .014, 'y', 64);
  const slope = new THREE.Mesh(new THREE.CylinderGeometry(.198, .208, .012, 64), MAT.aluminium);
  slope.position.y = .046; base.add(slope);
  cylinder(base, MAT.plasticGrey, 0, .055, 0, .058, .014, 'y', 32);
  rounded(base, MAT.aluminium, 0, .534, -.008, .043, .960, .041, .009);
  rounded(base, MAT.chrome, 0, 1.100, -.008, .032, .575, .030, .007);
  rounded(base, MAT.plasticGrey, 0, .975, -.008, .056, .047, .053, .008);
  cylinder(base, MAT.darkMetal, .034, .975, -.008, .017, .024, 'x', 20);
  rounded(base, MAT.aluminium, 0, 1.190, -.035, .104, .265, .022, .009);
  for (const x of [-.033, .033]) for (const y of [1.09, 1.29]) {
    cylinder(base, MAT.chrome, x, y, -.049, .0045, .003, 'z', 12);
  }
  g.add(component(base, '配重圆盘、伸缩立柱与机身背板', 'sanitizerPart'));

  const dispenser = new THREE.Group();
  rounded(dispenser, MAT.plasticGrey, 0, 1.190, .014, .180, .290, .134, .030);
  rounded(dispenser, MAT.plasticWhite, 0, 1.194, .084, .168, .269, .047, .025);
  rounded(dispenser, MAT.corianBlue, 0, 1.057, .057, .153, .027, .103, .011);
  rounded(dispenser, MAT.darkMetal, 0, 1.211, .110, .038, .115, .005, .012);
  rounded(dispenser, MAT.blueAccent, 0, 1.189, .113, .027, .061, .002, .008);
  rounded(dispenser, MAT.plasticGrey, -.007, 1.234, .113, .004, .044, .002, .002);
  for (const y of [1.173, 1.207, 1.242]) rounded(dispenser, MAT.aluminium, .029, y, .109, .009, .002, .002, .0005);
  cylinder(dispenser, MAT.chrome, 0, 1.326, .088, .008, .004, 'z', 16);
  rounded(dispenser, MAT.black, 0, 1.326, .091, .002, .007, .001, .0005);
  const name = new THREE.Mesh(new THREE.PlaneGeometry(.122, .030), signMaterial('手消毒液', '', {
    w: 512, h: 128, fg: '#23665d', accent: '#23665d', align: 'center',
  }));
  name.position.set(0, 1.105, .109); dispenser.add(name);
  cylinder(dispenser, MAT.ledGreen, .056, 1.079, .109, .003, .002, 'z', 16);
  rounded(dispenser, MAT.plasticDark, 0, 1.049, .077, .062, .013, .051, .006);
  cylinder(dispenser, MAT.chrome, -.013, 1.041, .084, .005, .016, 'y', 16);
  cylinder(dispenser, MAT.black, -.013, 1.032, .084, .0027, .002, 'y', 12);
  rounded(dispenser, MAT.black, .024, 1.040, .077, .018, .003, .025, .005);
  g.add(component(dispenser, '感应出液机、液位窗与红外传感器', 'sanitizerPart'));

  const tray = new THREE.Group();
  link(tray, [0, .914, -.008], [0, .842, .084], .024, .023, MAT.aluminium);
  rounded(tray, MAT.plasticGrey, 0, .843, .100, .216, .020, .228, .022);
  rounded(tray, MAT.plasticDark, 0, .854, .100, .181, .004, .191, .016);
  for (const x of [-.099, .099]) rounded(tray, MAT.plasticGrey, x, .860, .100, .014, .024, .199, .006);
  for (const z of [-.005, .205]) rounded(tray, MAT.plasticGrey, 0, .860, z, .200, .024, .014, .006);
  for (let i = -4; i <= 4; i++) rounded(tray, MAT.aluminium, i * .018, .858, .100, .008, .004, .167, .002);
  g.add(component(tray, '可拆接液盘与防溅格栅', 'sanitizerPart'));

  const instruction = new THREE.Group();
  rounded(instruction, MAT.greenAccent, 0, 1.464, -.008, .256, .220, .018, .013);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.240, .200), handHygieneFace());
  face.position.set(0, 1.464, .002); instruction.add(face);
  g.add(component(instruction, '请先消毒双手 · 感应出液说明牌', 'sanitizerPart'));
  return finishEquipment(g);
}
