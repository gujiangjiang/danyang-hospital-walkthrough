import * as THREE from 'three';
import { MAT } from './materials.js';
import { block, inPolygon, rectangle } from './geometry.js';
import { cylinder, finishEquipment, rounded, tube } from './clinical-models.js';
import { reusableModel } from './resources.js';

const blue = new THREE.MeshStandardMaterial({ color: 0x258ac0, roughness: .36 });
const inset = new THREE.MeshStandardMaterial({ color: 0x1874a7, roughness: .43 });
export const BEDSIDE_SIZE = [.44, .46];

// ABS medical cabinet: one drawer, one lower door and a recessed tray top.
// The shell consists of panels, so the drawer/door seams have real depth.
export function bedsideCabinet() {
  return reusableModel('medical-bedside-cabinet', () => {
    const root = new THREE.Group(); root.name = '医用单门抽屉床头柜';
    root.userData.bedsideCabinet = { doors: 1, drawers: 1 };
    rounded(root, MAT.plasticGrey, 0, .055, 0, .404, .11, .386, .022);
    for (const side of [-1, 1]) {
      rounded(root, MAT.plasticWhite, side * .205, .424, 0, .030, .648, .40, .012);
      // Side towel/transport handle, inset within the top's overall footprint.
      tube(root, [[side * .216, .64, -.11], [side * .216, .655, -.08],
        [side * .216, .655, .08], [side * .216, .64, .11]], .004, MAT.aluminium);
    }
    block(root, MAT.plasticWhite, 0, .421, -.185, .386, .634, .022);
    for (const y of [.114, .345, .571]) block(root, MAT.plasticWhite, 0, y, 0, .386, .019, .367);
    rounded(root, inset, 0, .416, .182, .382, .614, .018, .012);
    rounded(root, blue, 0, .343, .199, .374, .448, .022, .025);
    rounded(root, inset, 0, .343, .212, .331, .399, .004, .018);
    rounded(root, blue, 0, .343, .215, .319, .387, .004, .018);
    // Shallow recessed pull on the single lower door, plus two hinge pins.
    rounded(root, inset, 0, .513, .220, .080, .022, .004, .007);
    rounded(root, blue, 0, .506, .224, .070, .007, .006, .002);
    for (const y of [.205, .477]) cylinder(root, MAT.aluminium, -.187, y, .206, .006, .028);
    rounded(root, blue, 0, .648, .199, .374, .132, .024, .018);
    rounded(root, inset, 0, .658, .213, .201, .027, .004, .010);
    rounded(root, blue, 0, .645, .219, .203, .014, .012, .005);
    rounded(root, blue, 0, .749, 0, .44, .036, .42, .015);
    rounded(root, MAT.plasticGrey, 0, .770, 0, .403, .006, .381, .015);
    for (const side of [-1, 1]) rounded(root, blue, side * .212, .774, 0, .016, .012, .414, .004);
    for (const z of [-.202, .202]) rounded(root, blue, 0, .774, z, .410, .012, .016, .004);
    return finishEquipment(root);
  });
}

export function mountBedsideCabinet(rig, floor, bed, info = {}) {
  const item = bedsideCabinet(), yaw = bed.rotation.y;
  Object.assign(item.userData.bedsideCabinet, { room: info.room, number: info.number });
  item.name = info.room ? `${info.room}房${info.number}床 · 医用床头柜` : '病床 · 医用床头柜';
  const room = floor.rooms.find(poly => inPolygon(poly, bed.position.x, bed.position.z));
  const at = (dx, dz) => [bed.position.x + dx * Math.cos(yaw) + dz * Math.sin(yaw),
    bed.position.z - dx * Math.sin(yaw) + dz * Math.cos(yaw)];
  // All beds are reserved first. Try the other side at end walls, rather than
  // letting a cabinet project through a partition or into the next bed.
  const side = info.cabinetSide ?? 1;
  const [width, depth] = BEDSIDE_SIZE;
  for (const dz of [-.68, -.48, -.84, -.28]) for (const dx of [.745 * side, -.745 * side]) {
    const [x, z] = at(dx, dz);
    const inside = room && rectangle(x, z, width + .01, depth + .01, yaw).every(p => inPolygon(room, ...p));
    if (inside && rig.place(item, x, z, yaw, BEDSIDE_SIZE)) return item;
  }
  throw new Error('医用床头柜缺少同房净空：' + (info.room ?? '') + '-' + (info.number ?? ''));
}
