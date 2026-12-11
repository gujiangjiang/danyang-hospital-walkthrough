import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { surface } from '../../render/geometry/mesh-primitives.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { cylinder, rounded, tube } from '../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { panelMaterial } from '../../render/screens/equipment-panel.js';
import { screen } from '../../models/displays/equipment-screen.js';
import { wheels } from '../../models/equipment/mobility/caster-base.js';
import { cabinet } from '../../models/furniture/storage/cabinet.js';
import { examBed } from '../../models/equipment/medical/beds/exam-bed.js';
import { oxygenPanel } from '../../models/equipment/medical/suspended/oxygen-panel.js';
import { sinkUnit } from '../../models/sanitary/sink-unit.js';
import { inPolygon } from '../../scene/spatial/polygons.js';

export function gastricLavageRoom(floor) {
  return floor.id === 1 ? floor.districts.find(room => room.sourceLabel === '洗胃') : null;
}

// 建筑14 M1023: the two west doors open from the resuscitation area.
// The north door connects the rooms and must not receive a room plaque.
export function gastricLavageDoor(floor, edge) {
  const room = gastricLavageRoom(floor);
  if (!room?.poly) return null;
  if ([25.51, 26.6915].some(z => Math.hypot(edge.x - 31.20, edge.z - z) < .02)) {
    // 建筑14 M1023: the north entrance reaches the adjacent preparation cell.
    // Both entrances say 洗胃室, but each plaque must use its own doorway cell.
    const poly = floor.rooms.find(poly => inPolygon(poly, edge.x + .5, edge.z));
    return { room: { ...room, poly: poly ?? room.poly }, outward: Math.sign(edge.dz) };
  }
  if (Math.hypot(edge.x - 33.9195, edge.z - 26.101) < .02)
    return { room, outward: -Math.sign(edge.dx), internal: true };
  return null;
}

function lavageTrolley() {
  const g = new THREE.Group();
  wheels(g, .44, .38);
  rounded(g, MAT.plasticWhite, 0, .15, 0, .57, .09, .48);
  for (const x of [-.235, .235]) for (const z of [-.19, .19])
    cylinder(g, MAT.steel, x, .43, z, .014, .52);
  rounded(g, MAT.plasticWhite, 0, .69, 0, .60, .055, .49);
  rounded(g, MAT.plasticWhite, 0, .85, -.035, .51, .27, .35);
  block(g, finish.teal, 0, .755, .144, .47, .034, .012);
  screen(g, -.055, .89, .149, .27, .12,
    panelMaterial('洗胃机', ['待机 · 管路收纳'], { dark: false }), '洗胃室 · 洗胃机控制屏');
  for (const x of [-.15, .15]) {
    cylinder(g, MAT.glass, x, .38, .025, .092, .29);
    cylinder(g, MAT.plasticWhite, x, .534, .025, .099, .025);
    cylinder(g, finish.teal, x, .27, .025, .083, .06);
    tube(g, [[x, .55, .025], [x, .60, .05], [x, .62, -.13], [x, .74, -.15]], .008);
  }
  // Parked tubing loops attach to the cart, clear of the floor and aisle.
  tube(g, [[.20, .93, .15], [.275, .88, .17], [.28, .46, .17],
    [.20, .40, .18], [.17, .59, .18], [.22, .78, .16]], .009);
  return g;
}

export function furnishGastricLavage(rig, floor) {
  const room = gastricLavageRoom(floor);
  if (!room?.poly) return;
  rig.defer('洗胃室', [31.2, 26.1, 34.8, 29.94], rig => {
    const { group } = rig;
    const place = (item, role, x, z, yaw, size) => {
      item.name = `洗胃室 · ${role}`;
      item.userData.gastricLavage = role;
      rig.place(finishEquipment(item), x, z, yaw, size);
    };
    surface(group, room.poly, .004, finish.blueVinyl, 2.3);

    // North wall: keep the entire inward swing of both original doors clear.
    // The short backsplash is matte and fixed to the wall; no freestanding mirror.
    const sink = sinkUnit({ mirror: false, width: .88 });
    block(sink, MAT.corian, 0, 1.085, -.25, .90, .53, .018);
    block(sink, finish.teal, 0, .62, .255, .84, .025, .012);
    block(sink, MAT.plasticWhite, -.27, 1.16, -.212, .085, .17, .06);
    block(sink, MAT.plasticDark, -.27, 1.07, -.173, .047, .017, .018);
    place(sink, '贴墙洗手柜', 32.80, 26.51, 0, [.92, .54]);

    // Closed, low storage on the solid west wall leaves the south window open.
    const storage = cabinet({ w: .98, h: .90, d: .44 });
    rounded(storage, MAT.corian, 0, .92, 0, 1.01, .04, .47);
    block(storage, finish.teal, 0, .78, .235, .94, .025, .008);
    place(storage, '封闭备物柜', 31.59, 28.18, Math.PI / 2, [1.04, .50]);

    // Transverse bed, head to the east; its long working side faces the open centre.
    place(examBed({ width: .72, length: 1.96 }), '治疗床', 33.10, 29.16, -Math.PI / 2, [.76, 2.0]);
    place(lavageTrolley(), '洗胃设备车', 34.30, 27.94, -Math.PI / 2, [.64, .54]);

    const headwall = new THREE.Group();
    headwall.name = '洗胃室 · 床头墙面设备带';
    headwall.userData.gastricLavage = '床头墙面设备带';
    block(headwall, finish.panel, 0, 1.23, 0, 1.04, .74, .025);
    headwall.add(oxygenPanel({ y: 1.30 }));
    headwall.position.set(34.646, 0, 29.13);
    headwall.rotation.y = -Math.PI / 2;
    group.add(headwall);
  });
}
