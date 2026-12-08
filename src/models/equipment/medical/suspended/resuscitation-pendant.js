import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { signMaterial } from '../../../../render/screens/label-texture.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { link } from '../../../../render/geometry/component-primitives.js';
import { ventilator } from '../../../../surgical-equipment.js';
import { put, box, cushion, cyl } from '../../../../render/geometry/model-parts.js';
import { patientMonitor } from '../monitoring/patient-monitor.js';

export function resuscitationPendant(ceiling, bedNumber, { withVentilator = false } = {}) {
  const g = new THREE.Group();
  g.name = `抢救床 ${bedNumber} · 吊塔与心电监护`;
  g.userData.ceilingAttachment = 'medical';
  const beamY = ceiling - .69;
  const beamZ = -.80;
  const mountX = -.37;
  const towerX = .63;
  put(g, cyl(.133, .075, MAT.plasticWhite, 24), mountX, ceiling - .035, beamZ + .23);
  put(g, cyl(.073, .31, MAT.aluminium), mountX, ceiling - .18, beamZ + .23);
  put(g, cushion(.64, .14, .203, .05, MAT.plasticWhite), -.10, ceiling - .30, beamZ + .23);
  put(g, cyl(.117, .14, MAT.plasticGrey), .19, ceiling - .33, beamZ + .23);
  const returnArm = put(g, cushion(.49, .12, .17, .041, MAT.plasticWhite), .28, ceiling - .422, beamZ + .115);
  returnArm.rotation.y = .78;
  put(g, cyl(.081, .21, MAT.aluminium), .43, beamY + .16, beamZ);

  put(g, cushion(1.62, .20, .233, .058, MAT.plasticWhite), .01, beamY, beamZ);
  put(g, cushion(1.44, .102, .012, .005, MAT.plasticGrey), .01, beamY, beamZ + .119);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(.43, .071), signMaterial(
    `抢救床旁 ${bedNumber}`, '', { w: 768, h: 128, bg: '#963f34', fg: '#fff7e9', accent: '#c67e6b' }));
  put(g, plaque, .26, beamY + .001, beamZ + .129);
  put(g, box(1.23, .011, .036, MAT.ledBlue), 0, beamY - .104, beamZ + .028);

  for (const [i, material] of [MAT.greenAccent, MAT.blueAccent, MAT.plasticGrey].entries()) {
    const portX = -.58 + i * .134;
    const ring = put(g, cyl(.031, .019, material, 14), portX, beamY, beamZ + .132);
    const socket = put(g, cyl(.013, .020, MAT.plasticDark, 12), portX, beamY, beamZ + .143);
    ring.rotation.x = socket.rotation.x = Math.PI / 2;
  }
  put(g, cyl(.027, .70, MAT.steel), -.62, beamY - .445, beamZ);
  put(g, infusionHooks(), -.62, beamY - .23, beamZ);
  put(g, cushion(.22, .87, .20, .042, MAT.plasticWhite), towerX, beamY - .515, beamZ);
  put(g, box(.081, .66, .017, MAT.aluminium), towerX, beamY - .515, beamZ + .105);
  put(g, cushion(.40, .06, .35, .025, MAT.plasticGrey), towerX, 1.47, beamZ + .13);
  put(g, cushion(.38, .06, .35, .025, MAT.plasticGrey), towerX, 1.24, beamZ + .13);
  const screen = patientMonitor({ mount: 'arm' });
  screen.rotation.y = -.26;
  put(g, screen, towerX - .023, 1.80, beamZ + .183);

  put(g, box(.185, .108, .154, MAT.plasticWhite), towerX, 1.32, beamZ + .15);
  put(g, box(.102, .044, .012, MAT.ledGreen), towerX - .019, 1.335, beamZ + .233);
  const canister = put(g, cyl(.054, .155, MAT.plasticGrey, 16), -.62, 1.59, beamZ + .03);
  put(g, cyl(.058, .025, MAT.blueAccent, 16), canister.position.x, 1.675, canister.position.z);
  if (withVentilator) {
    // Suspend the tray between the IV pole and the monitor, over the bed head.
    const trayX = -.28, trayY = 1.50, trayZ = beamZ + .14, scale = .84;
    const mount = new THREE.Group(), drop = [trayX, trayY - .035, beamZ - .055];
    link(mount, [trayX, beamY - .085, drop[2]], drop, .075, .074, MAT.plasticWhite);
    link(mount, drop, [trayX, drop[1], trayZ + .015], .066, .082, MAT.aluminium);
    g.add(component(mount, '呼吸机托架'));
    const breathing = ventilator({ mount: 'arm' });
    breathing.scale.setScalar(scale);
    put(g, finishEquipment(breathing), trayX, trayY - .98 * scale, trayZ - .05 * scale);
  }
  return g;
}

function infusionHooks() {
  const hook = new THREE.Group();
  put(hook, box(.24, .023, .024, MAT.steel), 0, 0, 0);
  for (const x of [-.10, .10]) put(hook, box(.023, .05, .024, MAT.steel), x, .016, 0);
  return hook;
}
