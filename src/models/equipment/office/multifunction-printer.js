import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { canvasTex } from '../../../render/materials/canvas-texture.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { put, box, cushion, cyl } from '../../../render/geometry/model-parts.js';
import { scrMat } from '../../../render/screens/screen-material.js';

let displayTexture;

function controlPanel() {
  const panel = new THREE.Group();
  put(panel, cushion(.112, .020, .086, .005, MAT.plasticDark), 0, 0, 0);
  put(panel, cushion(.076, .008, .039, .003, MAT.black), 0, .010, -.013);
  displayTexture ??= canvasTex(192, 96, (g, w, h) => {
    g.fillStyle = '#163049'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#77ceda'; g.fillRect(8, 12, w - 16, 4);
    g.fillStyle = '#e6f6fa'; g.font = '34px sans-serif'; g.fillText('复印就绪', 16, 59);
    g.fillStyle = '#a6c7d4'; g.font = '18px sans-serif'; g.fillText('A4     01', 17, 82);
  });
  const display = new THREE.Mesh(new THREE.PlaneGeometry(.066, .031), scrMat(displayTexture, .32));
  display.rotation.x = -Math.PI / 2;
  put(panel, display, 0, .0142, -.013);
  for (const [x, color] of [[-.032, MAT.plasticGrey], [-.009, MAT.plasticGrey], [.014, MAT.orange], [.035, MAT.ledGreen]])
    put(panel, cyl(.0055, .004, color, 12), x, .011, .023);
  panel.rotation.x = .24;
  return panel;
}

export function multifunctionPrinter({ id = 'shared-office', placement = 'cabinet' } = {}) {
  const g = new THREE.Group();
  g.name = '共用打印复印一体机';
  g.userData.desktopPrinter = { id, placement };
  for (const x of [-.209, .209]) for (const z of [-.127, .127])
    put(g, box(.045, .008, .036, MAT.rubber), x, .004, z);
  put(g, cushion(.515, .116, .332, .012, MAT.plasticWhite), 0, .066, 0);
  put(g, cushion(.459, .061, .020, .005, MAT.plasticGrey), 0, .052, .162);
  put(g, cushion(.444, .052, .008, .002, MAT.plasticWhite), 0, .052, .173);
  put(g, cushion(.121, .017, .004, .001, MAT.plasticDark), 0, .063, .177);
  put(g, box(.082, .004, .006, MAT.plasticGrey), 0, .059, .178);
  put(g, box(.006, .017, .004, MAT.blueAccent), .185, .054, .178);

  // The shell leaves a real open output bay in front of the rear housing.
  put(g, cushion(.513, .113, .214, .008, MAT.plasticWhite), 0, .176, -.058);
  for (const [w, x] of [[.043, -.235], [.100, .207]])
    put(g, cushion(w, .102, .160, .007, MAT.plasticWhite), x, .172, .085);
  put(g, box(.374, .089, .012, MAT.black), -.030, .175, .050);
  put(g, cushion(.367, .014, .124, .004, MAT.plasticDark), -.030, .132, .110);
  put(g, box(.221, .002, .090, MAT.plasticWhite), -.032, .140, .113);
  for (const [i, w] of [.111, .146, .128].entries())
    put(g, box(w, .0004, .0014, MAT.plasticGrey), -.120 + w / 2, .14115, .111 + i * .012);
  for (let i = 0; i < 5; i++) put(g, box(.003, .015, .003, MAT.plasticDark), .189 + i * .010, .172, .166);
  put(g, cushion(.526, .040, .340, .008, MAT.plasticGrey), 0, .235, 0);

  // Flatbed lid with a separate document feeder and paper guides above it.
  put(g, cushion(.392, .032, .270, .008, MAT.plasticWhite), -.058, .270, -.030);
  put(g, cushion(.278, .022, .128, .008, MAT.plasticWhite), -.084, .288, -.092);
  put(g, cushion(.242, .006, .083, .003, MAT.plasticGrey), -.084, .292, -.054);
  put(g, box(.211, .004, .016, MAT.plasticDark), -.084, .295, -.089);
  for (const x of [-.199, .031]) put(g, cushion(.012, .007, .073, .002, MAT.plasticWhite), x, .297, -.050);
  put(g, controlPanel(), .181, .264, .118);
  return finishEquipment(g);
}
