import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { rounded } from '../../../../render/geometry/component-primitives.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { gasOutlet, powerOutlet } from '../service-outlets.js';

export function pendantServiceColumn({ side, width, bottom, top, frontSockets, depth = .196 }) {
  const column = new THREE.Group();
  rounded(column, MAT.plasticWhite, 0, (bottom + top) / 2, 0, width, top - bottom, depth, .028);
  for (const y of [bottom + .009, top])
    rounded(column, MAT.plasticDark, 0, y, 0, width + .016, .038, depth + .016, .015);

  for (const y of frontSockets) {
    const socket = powerOutlet();
    socket.position.set(0, y, depth / 2);
    column.add(socket);
  }
  for (const [kind, y] of [['oxygen', 1.912], ['suction', 1.707], ['air', 1.526]]) {
    const port = gasOutlet(kind);
    port.position.set(-side * width / 2, y, .026);
    port.rotation.y = -side * Math.PI / 2;
    column.add(port);
  }
  for (const y of [1.916, 1.757, 1.414, 1.244]) {
    const socket = powerOutlet();
    socket.position.set(side * width / 2, y, .026);
    socket.rotation.y = side * Math.PI / 2;
    column.add(socket);
  }
  return component(column, '三面气电接口立柱', 'pendantServiceColumn');
}

export function pendantTray(name, { x = 0, y, width, supports, device, depth = .346 }) {
  const tray = new THREE.Group(), halfDepth = depth / 2;
  // y is the usable surface, so a device with its base at zero rests on it.
  tray.position.set(x, y, .084 + halfDepth);
  rounded(tray, MAT.plasticWhite, 0, -.017, 0, width, .034, depth, .013);
  rounded(tray, MAT.aluminium, 0, -.020, halfDepth - .016, width - .070, .024, .030, .008);
  for (const side of [-1, 1]) {
    rounded(tray, MAT.plasticGrey, side * (width / 2 - .012), 0, -.012, .018, .015, depth - .088, .005);
    rounded(tray, MAT.plasticDark, side * (width / 2 - .025), -.015, halfDepth - .025, .062, .041, .057, .013);
  }
  for (const at of supports) {
    rounded(tray, MAT.plasticGrey, at - x, -.034, .007 - halfDepth, .043, .101, .061, .010);
    rounded(tray, MAT.aluminium, at - x, -.040, .064 - halfDepth, .044, .034, .144, .009);
  }
  component(tray, name, 'pendantTray');
  if (device) tray.add(finishEquipment(device));
  return tray;
}
