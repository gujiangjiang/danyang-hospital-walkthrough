import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { scrMat } from '../../../render/screens/screen-material.js';
import { pharmacyTexture, imagingTexture, emrTexture } from '../../../render/screens/workstation.js';
import { put, box, cushion, cyl } from '../../../render/geometry/model-parts.js';

export function computer({ scale = 1, modality = '', pharmacy = false } = {}) {
  const g = new THREE.Group();
  g.userData.desktopComputer = true;
  if (modality) g.name = `${modality} 影像控制电脑`;
  const m = scrMat(pharmacy ? pharmacyTexture() : modality ? imagingTexture(modality) : emrTexture(), 0.8);
  const panelWidth = .52, panelHeight = .32, panelY = .32;
  const bezel = .015, rearZ = .001, frontZ = .015;
  const panelZ = frontZ - .0025, backplateZ = panelZ - .001;
  const caseWidth = panelWidth + 2 * bezel, caseHeight = panelHeight + 2 * bezel;
  // Keep the replaceable image on one front surface, seated inside the bezel.
  put(g, new THREE.Mesh(new THREE.PlaneGeometry(panelWidth, panelHeight), m), 0, panelY, panelZ);
  put(g, box(caseWidth, caseHeight, backplateZ - rearZ, MAT.plasticDark), 0, panelY, (rearZ + backplateZ) / 2);
  const rimDepth = frontZ - backplateZ, rimZ = (frontZ + backplateZ) / 2;
  for (const side of [-1, 1]) {
    put(g, box(bezel, caseHeight, rimDepth, MAT.plasticDark), side * (panelWidth + bezel) / 2, panelY, rimZ);
    put(g, box(panelWidth, bezel, rimDepth, MAT.plasticDark), 0, panelY + side * (panelHeight + bezel) / 2, rimZ);
  }
  // Only the lower rear housing projects beyond the thin display panel.
  put(g, cushion(.394, .132, .015, .005, MAT.plasticDark), 0, .219, -.0055);
  put(g, cushion(.068, .065, .013, .004, MAT.black), 0, .201, -.011);
  put(g, cushion(.046, .198, .025, .007, MAT.plasticDark), 0, .111, -.026);
  put(g, cushion(.26, .014, .16, .006, MAT.plasticDark), 0, .007, -.02);
  for (const x of [-.149, -.131, -.113, -.095, .095, .113, .131, .149])
    put(g, box(.011, .002, .0008, MAT.black), x, .255, -.013);
  put(g, box(.004, .0018, .0008, MAT.ledBlue), .219, .154, frontZ);
  const part = (name, role, build, x, y, z) => {
    const item = new THREE.Group(); item.name = name;
    item.userData.computerPeripheral = role; build(item);
    put(g, finishEquipment(item), x, y, z);
    return item;
  };
  part('紧凑型电脑主机', 'host', item => {
    put(item, box(.142, .004, .142, MAT.rubber), 0, .002, 0);
    put(item, cushion(.170, .038, .170, .008, MAT.aluminium), 0, .023, 0);
    put(item, cushion(.166, .002, .166, .001, MAT.plasticGrey), 0, .043, 0);
    for (const x of [-.038, -.010]) put(item, box(.018, .006, .002, MAT.plasticDark), x, .024, .085);
    put(item, box(.004, .003, .002, MAT.ledGreen), .055, .024, .085);
    for (let i = 0; i < 7; i++) put(item, box(.002, .004, .034, MAT.plasticDark), -.085, .018, (i - 3) * .010);
  }, -.225, 0, -.060);
  part('平底薄型键盘', 'keyboard', item => {
    put(item, cushion(.420, .012, .135, .005, MAT.plasticGrey), 0, .006, 0);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 15; col++)
      put(item, box(.022, .003, .019, MAT.plasticWhite), (col - 7) * .026, .0135, -.047 + row * .023);
    for (const x of [-.182, -.156, -.130, .130, .156, .182])
      put(item, box(.022, .003, .019, MAT.plasticWhite), x, .0135, .045);
    put(item, box(.222, .003, .019, MAT.plasticWhite), 0, .0135, .045);
  }, 0, 0, .190);
  part('深灰鼠标垫', 'mousepad', item => {
    put(item, cushion(.174, .003, .196, .001, MAT.fabricBlue), 0, .0015, 0);
    put(item, cushion(.166, .001, .188, .0004, MAT.rubber), 0, .0035, 0);
  }, .310, 0, .181);
  part('浅色双键滚轮鼠标', 'mouse', item => {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), MAT.plasticWhite);
    shell.scale.set(.030, .019, .049); put(item, shell, 0, .019, 0);
    put(item, box(.0012, .002, .030, MAT.plasticDark), 0, .035, -.019);
    const wheel = cyl(.004, .010, MAT.rubber, 12); wheel.rotation.z = Math.PI / 2;
    put(item, wheel, 0, .038, -.015);
  }, .310, .004, .181);
  g.scale.setScalar(scale);
  return finishEquipment(g);
}
