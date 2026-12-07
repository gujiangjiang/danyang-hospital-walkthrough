import * as THREE from 'three';
import { MAT } from './materials.js';
import { finish, sign } from './finishes.js';
import { pane } from './geometry.js';
import { block, cylinder, finishEquipment, panelMaterial, rounded, tube } from './clinical-models.js';
import { computer, officeChair } from './props.js';
import { placePhone } from './office-devices.js';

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

export function triageCounter() {
  const group = new THREE.Group();
  group.name = '预检分诊 · 双层工作台';
  const width = 4.03, worktop = .75, ledge = .96;
  const underside = ledge - .05;
  // The worktop runs under the raised ledge. Only the public fascia, end cheeks
  // and central divider close the shelf; staff can reach it from behind.
  rounded(group, MAT.corian, 0, worktop - .0225, -.026, width, .045, .743, .024);
  rounded(group, MAT.corian, 0, ledge - .025, .238, width, .050, .322, .022);
  block(group, finish.quartz, 0, (worktop + underside) / 2, .211, .024, underside - worktop, .266);
  rounded(group, finish.greige, 0, .489, .347, width - .10, .842, .052, .012);
  rounded(group, finish.clay, 0, .862, .371, width - .14, .060, .014, .006);
  block(group, finish.skirting, 0, .036, .341, width - .13, .072, .054);
  for (const x of [-1.949, 1.949]) rounded(group, finish.quartz, x, underside / 2, -.002, .066, underside, .738, .018);
  rounded(group, finish.quartz, 0, (worktop - .045) / 2, -.069, .055, worktop - .045, .465, .012);
  sign(group, 0, .56, .391, 0, 1.58, .25, '预检分诊', '', { kind: 'room', theme: 'emergency' });

  for (const x of [-1.18, 1.22]) {
    block(group, MAT.wardrobeUpper, x, worktop + .009, .201, .302, .018, .183);
    block(group, MAT.bedSheet, x, worktop + .023, .208, .267, .011, .168);
  }
  for (const [item, x, z, yaw] of [[cardAndCodeReader(), -.46, .255, 0], [bloodPressureMonitor(), .44, .247, 0],
    [writingBoard(), 1.20, .238, .09]]) {
    item.position.set(x, ledge, z);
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
  return finishEquipment(group);
}
