import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { rectangle } from '../../scene/spatial/polygons.js';
import { sign } from '../../models/signage/framed-sign.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { computer } from '../../models/equipment/office/computer.js';
import { officeChair } from '../../models/furniture/seating/office-chair.js';
import { placePhone, placePrinter } from '../../scene/placement/office-devices.js';
import { nurseStationCounter, NURSE_STATION_WORKTOP } from '../../models/furniture/counters/nurse-station-counter.js';
import { nursingDisplay } from '../../models/displays/nursing-display.js';
import { nursingSummaryMaterial } from '../../render/screens/nursing-summary.js';
import { NURSE_STATIONS } from './layouts.js';

export function furnishNurseStation(rig, floor, id) {
  const { unit, counter } = NURSE_STATIONS[id];
  const { front: [x, z, yaw], runs, seats, printer, phone } = counter;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const footprints = [];
  let length = 0;
  for (const [width, depth] of runs) {
    const centre = length + width / 2;
    footprints.push(rectangle(x + c * centre - s * depth / 2, z - s * centre - c * depth / 2, width, depth, yaw));
    length += width;
  }
  if (!footprints.every(footprint => rig.reserve(footprint, '原图固定工作台'))) return;
  for (const footprint of footprints) rig.collision.add([footprint]);

  const group = nurseStationCounter(counter);
  group.name = `${unit} · 护士站工作台`;
  rig.place(finishEquipment(group), x, z, yaw);

  for (const [atX, atZ, heading] of seats) {
    const pc = computer({ scale: .81 });
    pc.position.set(atX, NURSE_STATION_WORKTOP, atZ);
    pc.rotation.y = heading;
    rig.group.add(pc);
    const chair = officeChair();
    chair.name = `${unit} · 护士站工位椅`;
    rig.place(chair, atX + Math.sin(heading) * .58, atZ + Math.cos(heading) * .58,
      heading + Math.PI, [.52, .53]);
  }
  placePrinter(rig.group, `station-${id}`, printer[0], NURSE_STATION_WORKTOP, printer[1]);
  placePhone(rig.group, `station-${id}`, phone[0], NURSE_STATION_WORKTOP, phone[1], phone[2]);
  dressNurseStation(rig.group, floor, id);
}

export function dressNurseStation(group, floor, id) {
  const { unit, summary, face: [x, z, yaw], wall: [wallX, wallZ, width] } = NURSE_STATIONS[id];
  const headerTitle = id === 'resuscitation' ? '医护工作站' : '护士站';
  const root = new THREE.Group();
  root.name = '护士站';
  root.userData.nurseStation = { id, unit };
  group.add(root);

  const titleWidth = 1.98, titleHeight = .38;
  const title = sign(root, x - Math.sin(yaw) * .21, floor.ceiling - .27, z, yaw, titleWidth, titleHeight, headerTitle, 'NURSE STATION', {
    theme: 'light', kind: 'station', back: { title: headerTitle, sub: 'NURSE STATION' },
  });
  title.userData.nurseHeader = true;
  title.userData.nurseHeaderTitle = headerTitle;
  for (const side of [-1, 1]) block(title, MAT.aluminium, side * titleWidth * .36, .233, 0, .018, .091, .018);

  const display = nursingDisplay(width, nursingSummaryMaterial(unit, summary));
  display.userData.nurseDisplay = { width, wallX, wallZ };
  display.position.set(wallX + Math.sin(yaw) * .026, 2.06, wallZ);
  display.rotation.y = yaw;
  root.add(display);
  finishEquipment(root);
}
