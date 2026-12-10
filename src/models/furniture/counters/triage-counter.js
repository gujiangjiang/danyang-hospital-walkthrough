import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { finish } from '../../../render/materials/finishes.js';
import { sign } from '../../signage/framed-sign.js';
import { pane, prism } from '../../../render/geometry/mesh-primitives.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { counterCorner } from './rounded-outline.js';
import { cylinder, rounded, tube } from '../../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { panelMaterial } from '../../../render/screens/equipment-panel.js';
import { computer } from '../../equipment/office/computer.js';
import { officeChair } from '../seating/office-chair.js';
import { placePhone } from '../../../scene/placement/office-devices.js';
import { clipCounterOutline, counterHeightProfile, hangReceptionSign, profiledCounterPrism } from './reception-counter.js';
import { SKIRTING_HEIGHT } from '../../../data/finish-dimensions.js';

function cardAndCodeReader() {
  const g = new THREE.Group();
  g.name = '扫码拍卡一体机';
  rounded(g, MAT.plasticWhite, 0, .014, 0, .163, .028, .177, .012);
  rounded(g, MAT.plasticDark, 0, .030, .036, .084, .009, .073, .008);
  block(g, MAT.plasticGrey, 0, .035, .045, .045, .001, .003);

  const head = new THREE.Group();
  head.position.set(0, .079, -.045);
  head.rotation.x = -.14;
  g.add(head);
  rounded(head, MAT.plasticGrey, 0, 0, 0, .136, .102, .056, .011);
  rounded(head, MAT.plasticDark, 0, .003, .031, .118, .081, .014, .007);
  pane(head, panelMaterial('扫码 / 拍卡', ['请出示就诊码']), 0, .018, .039, .102, .042);
  rounded(head, MAT.black, 0, -.022, .040, .064, .019, .008, .006);
  block(head, MAT.ledGreen, .041, -.022, .042, .009, .003, .004);
  return g;
}

function bloodPressureMonitor() {
  const g = new THREE.Group();
  g.name = '电子血压计';
  rounded(g, MAT.plasticWhite, -.069, .025, 0, .182, .050, .167, .018);
  const panel = new THREE.Group();
  panel.position.set(-.069, .048, -.012);
  panel.rotation.x = .23;
  g.add(panel);
  rounded(panel, MAT.plasticWhite, 0, 0, 0, .174, .032, .145, .010);
  rounded(panel, MAT.plasticDark, 0, .016, -.023, .131, .007, .077, .005);
  const face = pane(panel, panelMaterial('电子血压计', ['SYS   —', 'DIA   —'], { dark: false }), 0, .020, -.023, .118, .065);
  face.rotation.x = -Math.PI / 2;
  cylinder(panel, finish.teal, 0, .017, .045, .014, .009);

  const outer = new THREE.Shape();
  outer.absellipse(0, 0, .052, .039, 0, Math.PI * 2);
  const hole = new THREE.Path();
  hole.absellipse(0, 0, .041, .028, 0, Math.PI * 2, true);
  outer.holes.push(hole);
  const cuff = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: .104, bevelEnabled: false, curveSegments: 14 }), MAT.fabricTeal);
  cuff.position.set(.130, .039, -.045);
  g.add(cuff);
  rounded(g, MAT.fabricGrey, .133, .078, -.019, .044, .006, .034, .002);
  tube(g, [[.019, .029, -.025], [.052, .019, -.058], [.077, .022, -.058], [.092, .058, -.041]], .0034, MAT.rubber);
  return g;
}

function writingBoard() {
  const g = new THREE.Group();
  g.name = '分诊登记纸笔';
  rounded(g, finish.teal, 0, .006, 0, .211, .012, .257, .009);
  block(g, MAT.bedSheet, 0, .016, .009, .179, .008, .216);
  const form = pane(g, panelMaterial('分诊登记', ['姓名 ______________', '联系电话 __________'], { dark: false }),
    0, .0205, .013, .166, .200);
  form.rotation.x = -Math.PI / 2;
  rounded(g, MAT.aluminium, 0, .019, -.107, .064, .017, .025, .005);
  cylinder(g, MAT.plasticDark, .070, .026, .014, .004, .122, 'z', 10);
  cylinder(g, finish.teal, .070, .026, -.050, .0042, .020, 'z', 10);
  return g;
}

function counterOutline(half, front, back, radius) {
  const z = front - radius;
  return [[-half, back], ...counterCorner(radius - half, z, -1, radius).reverse(),
    ...counterCorner(half - radius, z, 1, radius), [half, back]];
}

export function triageCounter(floor) {
  const group = new THREE.Group();
  group.name = '预检分诊 · 双层工作台';
  const half = 2.015, front = .400, back = -.392, radius = .255;
  const faceInset = .018, faceThickness = .052, returnWidth = .295;
  const worktop = .75, ledge = .96;
  const profile = counterHeightProfile(-.02, .54);
  const underside = ledge - .045;
  group.userData.triageCounter = { low: worktop, high: ledge, front,
    transition: [profile.start, profile.end] };
  const outer = inset => counterOutline(half - inset, front - inset, back, radius - inset);
  const wrap = (material, inset, thickness, low, high) => {
    const outline = [...outer(inset), ...outer(inset + thickness).reverse()];
    profiledCounterPrism(group, outline, low, high, profile, material);
  };

  // The high left and low right tops keep one complete public fascia and
  // plinth; both rounded ends and the coloured edge follow the same profile.
  wrap(finish.skirting, .038, .056, () => 0, () => SKIRTING_HEIGHT);
  wrap(finish.cladding, faceInset, faceThickness, () => SKIRTING_HEIGHT, x => profile.at(x) - .045);
  wrap(finish.clay, -.001, .008, x => profile.at(x) - .036, x => profile.at(x) - .020);
  const innerFace = faceInset + faceThickness;
  const innerShelf = counterOutline(half - returnWidth, .078, back, .10);
  prism(group, [innerShelf], worktop - .045, worktop, MAT.corian);
  profiledCounterPrism(group, [...outer(0), ...[...innerShelf].reverse()], x => profile.at(x) - .045,
    profile.at, profile, MAT.corian);
  const shelf = [...outer(innerFace - .002), ...[...innerShelf].reverse()];
  prism(group, [clipCounterOutline(shelf, -Infinity, profile.start)], worktop - .045, worktop, MAT.corian);

  const shelfClearance = underside - worktop;
  const cheek = half - (returnWidth + innerFace) / 2;
  block(group, finish.quartz, -.58, worktop + shelfClearance / 2, .211, .024, shelfClearance, .266);
  block(group, finish.quartz, -cheek, worktop + shelfClearance / 2, back + .012,
    returnWidth - innerFace, shelfClearance, .022);
  rounded(group, finish.quartz, 0, (worktop - .045) / 2, -.069, .055, worktop - .045, .465, .012);
  sign(group, -1.03, .55, .401, 0, 1.36, .234, '预检分诊', '', { kind: 'room', theme: 'emergency' });

  for (const x of [-1.18, -.30]) {
    block(group, MAT.wardrobeUpper, x, worktop + .009, .201, .302, .018, .183);
    block(group, MAT.bedSheet, x, worktop + .023, .208, .267, .011, .168);
  }
  for (const [item, x, z, yaw, y] of [[cardAndCodeReader(), .85, .255, 0, worktop],
    [bloodPressureMonitor(), -.84, .247, 0, ledge], [writingBoard(), 1.38, .238, .09, worktop]]) {
    item.position.set(x, y, z);
    item.rotation.y = yaw;
    group.add(finishEquipment(item));
  }

  for (const x of [-.75, .75]) {
    const pc = computer({ scale: .84 });
    pc.position.set(x, worktop, -.085);
    pc.rotation.y = Math.PI;
    const chair = officeChair();
    chair.position.set(x, 0, -.70);
    group.add(pc, chair);
  }
  placePhone(group, 'counter-预检分诊-1', -.30, worktop, -.18, Math.PI);
  hangReceptionSign(group, floor, { z: .13, title: '预检分诊', sub: 'PRE-EXAMINATION / TRIAGE',
    width: 2.18, id: 'triageHeader' });
  return finishEquipment(group);
}
