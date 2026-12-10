import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { finish } from '../../../render/materials/finishes.js';
import { sign } from '../../../models/signage/framed-sign.js';
import { block, pane, prism } from '../../../render/geometry/mesh-primitives.js';
import { counterCorner } from '../../../models/furniture/counters/rounded-outline.js';
import { cylinder, rounded } from '../../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { panelMaterial } from '../../../render/screens/equipment-panel.js';
import { computer } from '../../../models/equipment/office/computer.js';
import { officeChair } from '../../../models/furniture/seating/office-chair.js';
import { placePhone, placePrinter } from '../../../scene/placement/office-devices.js';
import { clipCounterOutline, counterHeightProfile, hangReceptionSign, profiledCounterPrism } from '../../../models/furniture/counters/reception-counter.js';
import { SKIRTING_HEIGHT } from '../../../data/finish-dimensions.js';

// 建筑14 PM-固定家具12323–12326 / 12461 / 12695–12697.
// Local +X follows the long front southward; -Z returns to the east wall.
const CAD = { x: 46.4099, z: 16.6751, length: 5.0503, depth: .8001,
  returnDepth: 2.7001, returnWidth: .7493, radius: .5016, ledge: .3471 };
const LOW = .75, HIGH = .96, NORTH_RADIUS = .40;
const PROFILE = counterHeightProfile(2.00, 2.60, true);

function publicEdge(inset) {
  return [[inset, -CAD.depth],
    ...counterCorner(NORTH_RADIUS, -NORTH_RADIUS, -1, NORTH_RADIUS - inset).reverse(),
    ...counterCorner(CAD.length - CAD.radius, -CAD.radius, 1, CAD.radius - inset),
    [CAD.length - inset, -CAD.returnDepth]];
}

function footprint(inset = 0) {
  const inside = CAD.length - CAD.returnWidth, radius = .12;
  return [...publicEdge(inset), [inside, -CAD.returnDepth],
    ...counterCorner(inside - radius, -CAD.depth - radius, 1, radius).reverse()];
}

function dailyItems() {
  const tissue = new THREE.Group(); tissue.name = '导医台 · 纸巾盒';
  rounded(tissue, MAT.plasticWhite, 0, .052, 0, .222, .104, .136, .013);
  rounded(tissue, finish.teal, 0, .106, 0, .128, .006, .016, .004);
  const paper = block(tissue, MAT.bedSheet, 0, .134, .001, .079, .055, .003);
  paper.rotation.z = .13;

  const sanitizer = new THREE.Group(); sanitizer.name = '导医台 · 免洗洗手液';
  rounded(sanitizer, MAT.plasticWhite, 0, .074, 0, .080, .148, .064, .014);
  pane(sanitizer, panelMaterial('免洗洗手液', ['手部清洁'], { dark: false }), 0, .081, .033, .063, .072);
  cylinder(sanitizer, finish.teal, 0, .162, 0, .019, .028);
  cylinder(sanitizer, MAT.plasticWhite, 0, .186, 0, .009, .024);
  rounded(sanitizer, MAT.plasticWhite, 0, .201, .018, .022, .018, .065, .006);

  const leaflets = new THREE.Group(); leaflets.name = '导医台 · 就医指南架';
  rounded(leaflets, finish.teal, 0, .008, 0, .245, .016, .157, .008);
  rounded(leaflets, MAT.plasticWhite, 0, .126, -.058, .233, .236, .019, .008);
  for (const x of [-.058, .058]) {
    block(leaflets, MAT.bedSheet, x, .129, -.025, .102, .224, .038);
    pane(leaflets, panelMaterial(x < 0 ? '住院指南' : '就医指引', ['丹阳市人民医院'], { dark: false }),
      x, .139, -.005, .094, .196);
  }
  rounded(leaflets, finish.teal, 0, .035, .059, .235, .055, .018, .007);

  const writing = new THREE.Group(); writing.name = '导医台 · 登记纸笔';
  rounded(writing, finish.teal, 0, .006, 0, .218, .012, .246, .008);
  block(writing, MAT.bedSheet, 0, .016, .006, .188, .008, .208);
  const form = pane(writing, panelMaterial('导医登记', ['姓名 __________', '咨询事项 ______'], { dark: false }),
    0, .0205, .007, .174, .193);
  form.rotation.x = -Math.PI / 2;
  cylinder(writing, MAT.plasticDark, .072, .025, .007, .004, .132, 'z', 10);
  rounded(writing, MAT.aluminium, 0, .020, -.106, .058, .016, .022, .004);
  return [[tissue, 2.85, -.176], [sanitizer, 3.35, -.175], [leaflets, 3.87, -.174], [writing, 4.28, -.175]];
}

export function furnishGuideCounter(rig, floor) {
  const outline = footprint().map(([x, z]) => [CAD.x - z, CAD.z + x]);
  if (!rig.reserve(outline, '导医台 · CAD圆角L形布局')) throw new Error('导医台与原门洞净空冲突');
  rig.collision.add([outline]);
  const group = new THREE.Group();
  group.name = '导医 · 圆角高低工作台';
  group.userData.guideCounter = { ...CAD, low: LOW, high: HIGH,
    transition: [PROFILE.start, PROFILE.end] };
  const wrap = (material, inset, thickness, bottomAt, topAt) => {
    const band = [...publicEdge(inset), ...publicEdge(inset + thickness).reverse()];
    profiledCounterPrism(group, band, bottomAt, topAt, PROFILE, material);
  };

  // The north low top and high south return share a complete public fascia
  // and continuous floor-reaching plinth, including the CAD rounded ends.
  wrap(finish.skirting, .038, .056, () => 0, () => SKIRTING_HEIGHT);
  wrap(finish.cladding, .018, .052, () => SKIRTING_HEIGHT, x => PROFILE.at(x) - .045);
  wrap(MAT.corian, 0, CAD.ledge, x => PROFILE.at(x) - .045, PROFILE.at);
  wrap(finish.teal, -.001, .008, x => PROFILE.at(x) - .036, x => PROFILE.at(x) - .020);
  prism(group, [footprint(CAD.ledge)], LOW - .045, LOW, MAT.corian);
  const shelf = [...publicEdge(.068), ...publicEdge(CAD.ledge).reverse()];
  prism(group, [clipCounterOutline(shelf, PROFILE.end, Infinity)], LOW - .045, LOW, MAT.corian);

  // Knee space stays open at both workstations, with storage between them.
  const shelfHeight = HIGH - .045 - LOW;
  block(group, finish.quartz, 3.45, LOW + shelfHeight / 2, -.195, .024, shelfHeight, .254);
  for (const x of [2.95, 4.01]) {
    block(group, MAT.wardrobeUpper, x, LOW + .008, -.18, .28, .016, .17);
    block(group, MAT.bedSheet, x, LOW + .024, -.18, .25, .016, .15);
  }
  const underside = LOW - .045;
  rounded(group, finish.cladding, 2.40, (underside + SKIRTING_HEIGHT) / 2, -.57, .42, underside - SKIRTING_HEIGHT, .40, .012);
  block(group, finish.skirting, 2.40, SKIRTING_HEIGHT / 2, -.56, .36, SKIRTING_HEIGHT, .35);
  for (const y of [.18, .385, .59]) {
    const low = Math.max(y - .0945, SKIRTING_HEIGHT + .008), high = y + .0945;
    rounded(group, finish.quartz, 2.40, (low + high) / 2, -.779, .400, high - low, .018, .007);
    block(group, MAT.aluminium, 2.40, y + .047, -.792, .112, .012, .012);
  }
  const endX = CAD.length - CAD.returnWidth / 2;
  block(group, finish.cladding, endX, (underside + SKIRTING_HEIGHT) / 2, -CAD.returnDepth + .022,
    CAD.returnWidth - .14, underside - SKIRTING_HEIGHT, .044);
  block(group, finish.skirting, endX, SKIRTING_HEIGHT / 2, -CAD.returnDepth + .022, CAD.returnWidth - .17, SKIRTING_HEIGHT, .044);
  sign(group, 3.35, .54, .002, 0, 1.08, .234, '导医', '', { kind: 'room', theme: 'inpatient' });

  for (const [item, x, z] of dailyItems()) {
    item.position.set(x, HIGH, z);
    item.userData.countertopItem = true;
    group.add(finishEquipment(item));
  }
  for (const x of [1.2449, 3.3749]) {
    const pc = computer({ scale: .81 });
    pc.position.set(x, LOW, -.49); pc.rotation.y = Math.PI;
    group.add(pc);
    const chair = officeChair(); chair.name = '导医 · 工位椅';
    rig.place(chair, CAD.x + 1.09, CAD.z + x, -Math.PI / 2, [.52, .53]);
  }
  // Keep shared office equipment on the wider low return, clear of the high ledge.
  placePhone(group, 'counter-导医', 4.48, LOW, -1.28, Math.PI / 2);
  placePrinter(group, 'counter-导医', 4.47, LOW, -2.13, Math.PI / 2, .86, 'return');
  rig.place(finishEquipment(group), CAD.x, CAD.z, -Math.PI / 2);
  // Keep both complete mounting plates outside the adjacent 600 mm lights.
  hangReceptionSign(rig.group, floor, { x: CAD.x + .03, z: CAD.z + CAD.length / 2,
    yaw: -Math.PI / 2, title: '导医', sub: 'INFORMATION', id: 'guideHeader' });
  return group;
}
