import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { rectangle } from '../../../scene/spatial/polygons.js';
import { desk } from '../../../models/furniture/desks/office-desk.js';
import { computer as computerModel } from '../../../models/equipment/office/computer.js';
import { officeChair } from '../../../models/furniture/seating/office-chair.js';
import { supplyTrolley } from '../../../models/equipment/medical/carts/supply-trolley.js';
import { clinicalCollision } from '../../../scene/spatial/mesh-collision.js';
import { anesthesiaWorkstation } from '../../../models/equipment/medical/surgery/anesthesia-workstation.js';
import { furnishDsaFittings } from './fittings.js';
import { rounded, link, pivot, beam, hose, finishEquipment } from '../../../models/equipment/medical/imaging/dsa/instrument-parts.js';
import { table } from '../../../models/equipment/medical/imaging/dsa/patient-table.js';
import { DSA_LAYOUT } from './layout.js';
import { gantry } from '../../../models/equipment/medical/imaging/dsa/gantry.js';
import { display } from '../../../models/equipment/medical/imaging/dsa/ceiling-display.js';
import { radiationShield } from '../../../models/equipment/medical/imaging/dsa/radiation-shield.js';
import { installDsaLighting } from './lighting.js';
import { angiographyMaterial } from '../../../render/screens/angiography.js';

function injector() {
  const g = new THREE.Group();
  rounded(g, MAT.plasticWhite, 0, .09, 0, .48, .12, .48);
  for (const x of [-.18, .18]) for (const z of [-.18, .18]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .035, 12), MAT.rubber);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(x, .045, z); g.add(wheel);
  }
  link(g, [0, .14, 0], [0, 1.22, 0], .025, MAT.steel);
  rounded(g, MAT.plasticWhite, 0, 1.22, 0, .35, .19, .27);
  const control = block(g, MAT.screen, 0, 1.34, -.01, .22, .015, .15); control.rotation.x = -.20;
  for (const x of [-.09, .09]) {
    link(g, [x, 1.26, .16], [x, 1.26, .39], .036, MAT.glass);
    link(g, [x, 1.26, .17], [x, 1.26, .31], .019, MAT.plasticGrey);
    link(g, [x, 1.26, .39], [x, 1.26, .45], .009, MAT.steel);
  }
  const tube = new THREE.CatmullRomCurve3([new THREE.Vector3(.09, 1.26, .45),
    new THREE.Vector3(.17, .90, .37), new THREE.Vector3(.22, .60, .20)]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(tube, 14, .007, 6), MAT.plasticGrey));
  return g;
}

function anesthesia(ceiling) {
  const g = anesthesiaWorkstation();
  g.userData.ceilingAttachment = 'medical';
  rounded(g, MAT.plasticWhite, -.45, ceiling - .04, -.35, .34, .08, .34);
  pivot(g, -.45, ceiling - .20, -.35, .085, .24);
  beam(g, [-.45, ceiling - .26, -.35], [-.14, 2.70, -.15], .10, .12);
  pivot(g, -.14, 2.70, -.15, .075, .13);
  link(g, [-.14, 2.67, -.15], [-.14, 2.38, -.15], .035, MAT.steel);
  rounded(g, MAT.plasticWhite, -.14, 2.15, -.15, .30, .48, .26);
  for (let i = 0; i < 3; i++) {
    const x = -.235 + i * .095, material = [MAT.greenAccent, MAT.blueAccent, MAT.plasticGrey][i];
    const outlet = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .023, 16), material);
    outlet.rotation.x = Math.PI / 2; outlet.position.set(x, 2.16, -.012); g.add(outlet);
    hose(g, [[x, 2.16, 0], [x, 1.96, .10], [x + .04, 1.56, .04], [x + .05, 1.14, .10]], .010, material);
  }
  return g;
}

export function furnishDsa(rig, floor, taskPanels) {
  if (floor.id !== 2) return;
  const { place, group, collision } = rig;
  const put = (object, kind, x, z, size, yaw = 0) => {
    object.name = `DSA · ${kind}`;
    object.userData.dsaEquipment = kind;
    finishEquipment(object);
    if (!place(object, x, z, yaw, size, false)) throw new Error(`DSA设备无法避让原门洞：${kind}`);
    clinicalCollision(collision, object);
  };
  put(table(), '碳纤维悬浮检查床', DSA_LAYOUT.bedX, DSA_LAYOUT.bedZ, [1.12, 2.85]);
  const arm = finishEquipment(gantry(floor.ceiling));
  arm.name = 'DSA · 吊装C臂与球管探测器'; arm.userData.dsaEquipment = '吊装C臂';
  arm.position.set(DSA_LAYOUT.bedX, 0, DSA_LAYOUT.imagingZ); group.add(arm);
  // Low C-arm sweep occupies the west side of the bed. Ceiling rails do not
  // become a full-height walking barrier across the entire machine footprint.
  collision.add([rectangle(17.54, 39.00, 1.80, 1.00)]);
  put(display(floor.ceiling), '悬吊影像屏', 19.50, 39.00, [.24, 1.48]);
  const shield = finishEquipment(radiationShield(floor.ceiling));
  shield.name = 'DSA · 悬吊辐射防护'; shield.userData.dsaEquipment = '悬吊辐射防护';
  shield.position.set(18.40, 0, 39.72); group.add(shield);
  collision.add([rectangle(18.40, 39.72, .16, .68)]);
  put(injector(), '双筒高压注射器', 19.65, 37.70, [.50, .92]);
  put(anesthesia(floor.ceiling), '床头麻醉监护', 16.96, 37.70, [.80, 1.12], -.10);
  put(supplyTrolley(), '无菌器械推车', 20.44, 41.05, [.72, .54], -Math.PI / 2);
  installDsaLighting(group, floor, taskPanels);
  furnishDsaFittings(rig, floor);

  // 建筑15 FF symbols: operator sits west of the FHC1814 window and looks
  // east into the DSA room. Dedicated fittings replace an arbitrary workPod.
  const console = desk({ w: 1.64, d: .62, h: .75, mat: MAT.laminate });
  for (const x of [-.36, .36]) {
    const computer = computerModel({ scale: .82 });
    const screen = computer.children.find(child => child.isMesh && child.material.emissiveMap);
    screen.material = angiographyMaterial(); screen.name = 'DSA · 控制室影像屏';
    screen.userData = { dsaConsoleDisplay: true, keepSeparate: true };
    computer.position.set(x, .75, -.10); console.add(computer);
  }
  put(console, '控制室双屏操作台', 14.02, 37.20, [1.64, .62], -Math.PI / 2);
  put(officeChair(), '控制室座椅', 13.12, 37.20, [.60, .60], Math.PI / 2);
}

export function updateDsa(world, seconds) {
  if (world.detailGroups) {
    for (const group of world.detailGroups) group.userData.dsaSuite?.control.update(seconds);
    return;
  }
  world.group.children[0].userData.dsaSuite?.control.update(seconds);
}
