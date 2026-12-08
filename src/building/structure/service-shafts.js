import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { boundaryDistanceSq, inPolygon, rectangle, span } from '../../scene/spatial/polygons.js';
import { cylinder } from '../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';

// Architectural shaft openings keep their CAD geometry and original leaf count.
// Match the cell on either side of the opening before assigning a neighbouring room.
export function shaftAtDoor(floor, item, edge = span(item.a, item.b)) {
  for (const distance of [.16, .24, .36, .50]) for (const side of [-1, 1]) {
    const room = floor.districts.find(r => r.kind === 'shaft' && r.poly
      && inPolygon(r.poly, edge.x - edge.dz * distance * side, edge.z + edge.dx * distance * side));
    if (room) return { room, outward: -side };
  }
  return null;
}

const pipeMaterials = [0x4c8f91, 0xa17c5d, 0x727c83].map(color =>
  new THREE.MeshStandardMaterial({ color, metalness: .46, roughness: .43 }));

function pipe(group, a, b, radius, material) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, start.distanceTo(end), 12), material);
  mesh.position.copy(start).add(end).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.sub(start).normalize());
  group.add(mesh);
}

export function furnishServiceShafts(rig, floor) {
  const handled = new Set();
  for (const room of floor.districts.filter(r => r.kind === 'shaft' && r.poly)) {
    if (handled.has(room.poly)) continue;
    handled.add(room.poly);
    rig.defer(room.name, [room.x - 2, room.z - 2, room.x + 2, room.z + 2], ({ group, collision }) => {
    const electric = /电/.test(room.sourceLabel || room.name);
    const doors = floor.doors.filter(d => shaftAtDoor(floor, d)?.room === room).map(d => span(d.a, d.b));
    const ring = room.poly[0], xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    const left = Math.min(...xs), right = Math.max(...xs), north = Math.min(...zs), south = Math.max(...zs);
    const points = [];
    for (let x = left + .115; x < right - .09; x += .09) for (let z = north + .115; z < south - .09; z += .09) {
      if (!inPolygon(room.poly, x, z) || boundaryDistanceSq(room.poly, x, z) < .09 ** 2) continue;
      const distance = doors.length ? Math.min(...doors.map(d => Math.hypot(x - d.x, z - d.z)))
        : Math.hypot(x - room.x, z - room.z);
      points.push({ x, z, distance });
    }
    points.sort((a, b) => b.distance - a.distance);
    const trunks = [];
    for (const p of points) {
      if (trunks.some(t => Math.hypot(t.x - p.x, t.z - p.z) < .22)) continue;
      trunks.push(p);
      if (trunks.length === (electric ? 3 : 4)) break;
    }
    const node = new THREE.Group();
    node.name = `${room.name} · ${electric ? '垂直线缆与本层桥架' : '垂直主管与本层支管'}`;
    const audit = { electric, source: room.sourceLabel, anchor: [room.x, room.z], trunks: [], branches: [], doors: doors.length };
    for (const [index, p] of trunks.entries()) {
      const radius = electric ? .026 : index === 0 ? .063 : .042;
      const material = electric ? MAT.darkMetal : pipeMaterials[index % pipeMaterials.length];
      pipe(node, [p.x, .02, p.z], [p.x, 4.48, p.z], radius, material);
      audit.trunks.push({ x: p.x, z: p.z, low: .02, high: 4.48, radius });
      collision.add([rectangle(p.x, p.z, radius * 2 + .03, radius * 2 + .03)]);
      for (const y of [.48, 1.86, floor.ceiling - .26]) {
        cylinder(node, MAT.steel, p.x, y, p.z, radius + .009, .038);
        if (!electric) cylinder(node, material, p.x, y + .08, p.z, radius + .004, .065);
      }
      // Branches stay above the maintenance door and terminate at the inside
      // wall face. No invented wall opening or low pipe crosses the doorway.
      const target = [...points].reverse().find(q => Math.hypot(q.x - p.x, q.z - p.z) > .35
        && Array.from({ length: 21 }, (_, i) => inPolygon(room.poly,
          p.x + (q.x - p.x) * i / 20, p.z + (q.z - p.z) * i / 20)).every(Boolean));
      if (!target) continue;
      const y = floor.ceiling - .32 - index * .105;
      const a = [p.x, y, p.z], b = [target.x, y, target.z];
      pipe(node, a, b, radius * .52, material);
      cylinder(node, MAT.steel, p.x, y, p.z, radius + .013, .085);
      if (electric) {
        const edge = span([p.x, p.z], [target.x, target.z]);
        block(node, MAT.aluminium, edge.x, y - .052, edge.z, edge.length, .023, .12, edge.yaw);
        for (const side of [-1, 1]) block(node, MAT.aluminium,
          edge.x - edge.dz * side * .066, y - .014, edge.z + edge.dx * side * .066,
          edge.length, .09, .018, edge.yaw);
      } else {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(.055, .009, 6, 14), pipeMaterials[0]);
        wheel.position.set(p.x, 1.24, p.z + radius + .035); node.add(wheel);
        block(node, MAT.steel, p.x, 1.24, p.z + radius + .017, .019, .019, .058);
      }
      audit.branches.push({ a, b, radius: radius * .52 });
    }
    node.userData.serviceShaft = audit;
    group.add(finishEquipment(node));
    });
  }
}
