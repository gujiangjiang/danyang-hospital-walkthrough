import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { inPolygon, rectangle } from '../../scene/spatial/polygons.js';
import { blocksOpening, openingClearances } from '../../scene/spatial/opening-clearance.js';
import { rounded } from '../../render/geometry/component-primitives.js';
import { fireCabinetMounts } from '../../building/finishes/wall-fixture-mounts.js';

// Building 16: both faces of the main ward corridor and the north observation corridor.
// Each band defines the public side of the finished wall, not a continuous rail.
const faces = [
  { z: 14.49, side: 1, from: 17.17, to: 50.0 },
  { z: 16.71, side: -1, from: 16.89, to: 52.71 },
  { z: 5.792, side: 1, from: 6.0, to: 53.61 },
  { z: 8.010, side: -1, from: 10.05, to: 52.84 },
];
const blue = new THREE.MeshStandardMaterial({ color: 0x347daa, roughness: .48 });

function handrailRow({ group, collision }, { z, side, from, to }, backing, relevant) {
  const assembly = new THREE.Group();
  assembly.name = '三层病房走廊 · 病员扶手';
  const bracket = new THREE.Group();
  rounded(bracket, MAT.aluminium, 0, -.026, .001, .061, .095, .027, .012);
  block(bracket, MAT.aluminium, 0, -.025, .035, .038, .048, .074);
  const install = (start, end) => {
    // Leave a short return at each door, wall step and equipment recess.
    const length = end - start - .22;
    if (length < .68) return;
    const x = (start + end) / 2;
    const rail = new THREE.Group();
    rail.name = '蓝色病员扶手';
    rail.userData.patientHandrail = { x, z, side, length };
    rail.position.set(x, .90, z);
    rail.rotation.y = side === 1 ? 0 : Math.PI;
    rounded(rail, blue, 0, 0, .084, length - .08, .106, .074, .032);
    for (const direction of [-1, 1]) {
      rounded(rail, blue, direction * (length / 2 - .054), 0, .050, .108, .106, .139, .035);
    }
    const supports = Math.max(2, Math.ceil((length - .26) / 1.05) + 1);
    for (let i = 0; i < supports; i++) {
      const support = bracket.clone();
      support.position.x = (i / (supports - 1) - .5) * (length - .26);
      rail.add(support);
    }
    assembly.add(rail);
    collision.add([rectangle(x, z + side * .061, length, .122)]);
  };
  const probeZ = z - side * .025;
  let start;
  for (let x = from; x <= to; x += .05) {
    const supported = backing.some(poly => inPolygon(poly, x, probeZ));
    const free = supported && collision.clear(x, z + side * .101, .043, false)
      && !blocksOpening(rectangle(x, z + side * .058, .13, .15), relevant);
    if (free) start ??= x;
    else if (start !== undefined) { install(start, x - .05); start = undefined; }
  }
  if (start !== undefined) install(start, to - .05);
  group.add(assembly);
}

export function furnishWardHandrails(rig, floor) {
  if (floor.id !== 3) return;
  const walls = [...floor.walls, ...floor.columns];
  const clearance = openingClearances(floor);
  for (const cabinet of fireCabinetMounts(3)) {
    clearance.push({ polygon: rectangle(cabinet.x, cabinet.z, cabinet.width + .24, .40, cabinet.yaw) });
  }
  for (const face of faces) {
    const { z, side, from, to } = face, probeZ = z - side * .025;
    const backing = walls.filter(([ring]) => ring.some(p => p[1] <= probeZ) && ring.some(p => p[1] >= probeZ));
    const relevant = clearance.filter(({ polygon }) => Math.min(...polygon.map(p => p[1])) < z + .15
      && Math.max(...polygon.map(p => p[1])) > z - .15);
    rig.defer('病员扶手', [from, z - .15, to, z + .15], detail => handrailRow(detail, face, backing, relevant));
  }
}
