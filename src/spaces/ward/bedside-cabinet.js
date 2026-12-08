import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { inPolygon, rectangle } from '../../scene/spatial/polygons.js';
import { cylinder, rounded, tube } from '../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { reusableModel } from '../../render/resources.js';
import { blocksOpening, footprintsOverlap, openingClearances } from '../../scene/spatial/opening-clearance.js';
import { wardBedRows } from './layout.js';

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

export function mountBedsideCabinet(rig, floor, bed) {
  const item = bedsideCabinet(), yaw = bed.rotation.y;
  item.name = '病床 · 医用床头柜';
  const room = floor.rooms.find(poly => inPolygon(poly, bed.position.x, bed.position.z));
  const [width, depth] = BEDSIDE_SIZE;
  for (const dz of [-.68, -.48, -.84, -.28]) for (const dx of [.745, -.745]) {
    const x = bed.position.x + dx * Math.cos(yaw) + dz * Math.sin(yaw);
    const z = bed.position.z - dx * Math.sin(yaw) + dz * Math.cos(yaw);
    if (room && rectangle(x, z, width + .01, depth + .01, yaw).every(p => inPolygon(room, ...p))
      && rig.place(item, x, z, yaw, BEDSIDE_SIZE)) return item;
  }
  throw new Error('医用床头柜缺少同房净空');
}

export function mountWardBedsideCabinets(rig, floor, room) {
  const clearances = openingClearances(floor), reserved = [], installed = [];
  const [width, depth] = BEDSIDE_SIZE;
  for (const [rowIndex, row] of wardBedRows(room).entries()) {
    const beds = row.map(info => {
      const bed = rig.group.children.find(o => o.userData.patientBed?.room === room.code
        && o.userData.patientBed.number === info.number);
      if (!bed) throw new Error('床头柜缺少对应病床：' + room.code + '-' + info.number);
      return { info, bed, poly: floor.rooms.find(p => inPolygon(p, bed.position.x, bed.position.z)) };
    });
    const preferred = row[0].cabinetSide ?? 1;
    let layout;
    for (const side of [preferred, -preferred]) {
      const planned = [];
      for (const { info, bed, poly } of beds) {
        const yaw = bed.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
        let pose;
        for (const dz of [-.68, -.48, -.84, -.28]) {
          const dx = .745 * side;
          const x = bed.position.x + dx * c + dz * s, z = bed.position.z - dx * s + dz * c;
          const polygon = rectangle(x, z, width + .01, depth + .01, yaw);
          if (!poly || !polygon.every(p => inPolygon(poly, ...p)) || blocksOpening(polygon, clearances)
            || [...reserved, ...planned].some(p => footprintsOverlap(polygon, p.polygon))) continue;
          let clear = true;
          for (let i = 0; i <= 4 && clear; i++) for (let j = 0; j <= 4; j++) {
            const u = (i / 4 - .5) * width * .91, v = (j / 4 - .5) * depth * .87;
            if (!rig.collision.clear(x + u * c + v * s, z - u * s + v * c, .025, false)) { clear = false; break; }
          }
          if (clear) { pose = { info, bed, x, z, yaw, side, polygon }; break; }
        }
        if (!pose) break;
        planned.push(pose);
      }
      if (planned.length === beds.length) { layout = planned; break; }
    }
    if (!layout) throw new Error('同排床头柜缺少一致摆位净空：' + room.code + '/' + (rowIndex + 1));
    for (const { info, bed, x, z, yaw, side, polygon } of layout) {
      const item = bedsideCabinet();
      Object.assign(item.userData.bedsideCabinet, { room: room.code, number: info.number, row: rowIndex + 1, side });
      item.name = `${room.code}房${info.number}床 · 医用床头柜`;
      if (!rig.place(item, x, z, yaw, BEDSIDE_SIZE)) throw new Error('床头柜规划与实际净空不符：' + item.name);
      reserved.push({ polygon });
      installed.push({ bed, side, polygon });
    }
  }
  return installed;
}
