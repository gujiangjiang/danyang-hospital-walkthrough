import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { batch } from '../../render/geometry/batch.js';
import { block, prism, surface, verticalFace } from '../../render/geometry/mesh-primitives.js';
import { boundaryDistanceSq, rectangle } from '../../scene/spatial/polygons.js';
import { buildCeilingTray } from '../ceilings/assemble.js';
import ward from '../../data/generated/ward-structure.json';
import { COURT_BENCHES, COURT_PLANTERS, outdoorEdges, outdoorSurfaces, surfaceHeight } from '../../scene/spatial/outdoor-surfaces.js';

function landscaping(group, x, z, y = 0, scale = 1) {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x726147, roughness: 1 });
  const leaves = [0x577746, 0x557e4c, 0x718f57].map(color => new THREE.MeshStandardMaterial({ color, roughness: .95 }));
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.074, .149, 2.77, 9), trunkMat);
  trunk.position.y = 1.37;
  g.add(trunk);
  for (let i = 0; i < 9; i++) {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(.72 + .15 * Math.sin(i * 5), 2), leaves[i % 3]);
    mesh.position.set(Math.cos(i * 2.4) * .8, 2.61 + i * .123, Math.sin(i * 2.4) * .72);
    mesh.scale.set(1.22, 1.24, 1.14);
    g.add(mesh);
  }
  group.add(g);
}

export function buildExterior(scene, floors) {
  const shell = new THREE.Group();
  const road = new THREE.MeshStandardMaterial({ color: 0x686f6f, roughness: .89 });
  const sidewalk = MAT.paving;
  const court = floors[0].exteriorPlazas.find(deck => deck.id === 'courtyard-view');
  surface(shell, [rectangle(31, 24, 214, 163), ...ward.terrainCuts.map(([ring]) => ring)], -.35, sidewalk, 2.6);
  const outdoors = outdoorSurfaces(floors[0]);
  for (const access of floors[0].exteriorAccess ?? []) {
    for (const deck of [...access.steps, access.landing]) for (const { a, b, neighbour } of outdoorEdges(deck, outdoors)) {
      if (neighbour || boundaryDistanceSq([access.groundCut], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) > 1e-12) continue;
      // The terrain retains only the part above a sunken step/landing. The
      // former full-height boxes crossed the stair skirts and left thin lips.
      const ha = surfaceHeight(deck, ...a), hb = surfaceHeight(deck, ...b);
      verticalFace(shell, MAT.concrete, b, a, hb, ha, -.35, -.35);
    }
  }
  surface(shell, [rectangle(33, 58.99, 155, 12.8)], -.337, road);
  for (let x = -21; x < 93; x += 7.31) surface(shell, [rectangle(x, 59.0, 3.32, .11)], -.332, MAT.laminate);
  for (const x of [9.3, 16.7, 24.6, 31.7, 52.1, 57.5, 63, 71]) landscaping(shell, x, 51.8 + Math.sin(x * .9) * 1.2, -.34, 1.06);
  for (const z of [1.4, 7.8, 16.1, 26.8, 33.5]) landscaping(shell, -5.24, z, -.33, 1.22);
  for (const x of [14.7, 26.8, 43.2, 52.4, 63.1]) landscaping(shell, x, -5.15, -.33, 1.22);
  for (const [x, z] of [[10, 45.4], [24.8, 44.6], [35.0, 32.0], [49.6, 31.45]]) {
    block(shell, finish.cladding, x, .16, z, 1.50, .32, .65);
    block(shell, MAT.grass, x, .336, z, 1.35, .065, .54);
  }
  block(shell, MAT.aluminium, 17.35, 3.61, 44.85, 10.66, .16, 3.24);
  const entrance = floors[0].doors.find(door => door.type === 'entrance' && door.a[1] > 43);
  const doorAxis = (entrance.a[0] + entrance.b[0]) / 2;
  buildCeilingTray(shell, [rectangle(17.35, 44.85, 10.53, 3.20)], 3.4715, 3.5425, finish.fixture,
    [-2.4, 0, 2.4].map(dx => ['panel', doorAxis + dx, 45.28, .60, .30]));
  for (const x of [12.35, 22.33]) block(shell, MAT.steel, x, 1.68, 46.32, .16, 3.47, .154);
  for (const canopy of floors[0].exteriorCanopies ?? []) {
    const xs = canopy.polygon[0].map(p => p[0]), zs = canopy.polygon[0].map(p => p[1]);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2;
    const width = Math.max(...xs) - Math.min(...xs), depth = Math.max(...zs) - Math.min(...zs);
    block(shell, finish.cladding, x, (canopy.top + canopy.underside) / 2, z,
      width, canopy.top - canopy.underside, depth);
    const doors = floors[0].doors.filter(door => door.type === 'entrance' && door.a[1] > 29 && door.a[1] < 31);
    const axis = (Math.min(...doors.map(door => door.a[0])) + Math.max(...doors.map(door => door.b[0]))) / 2;
    const panels = [-4.5, -1.5, 1.5, 4.5].flatMap(dx => [32, 34.4].map(lz => ['panel', axis + dx, lz, .60, .60]));
    buildCeilingTray(shell, canopy.polygon, canopy.ceiling, canopy.underside, MAT.ceiling, panels, [axis, 31.7, .60]);
    for (const [ring] of canopy.columns) {
      const cx = ring.map(p => p[0]), cz = ring.map(p => p[1]);
      block(shell, finish.cladding, (Math.min(...cx) + Math.max(...cx)) / 2,
        (canopy.ceiling - .04) / 2, (Math.min(...cz) + Math.max(...cz)) / 2,
        Math.max(...cx) - Math.min(...cx), canopy.ceiling + .04, Math.max(...cz) - Math.min(...cz));
    }
  }

  const courtBase = court.y;
  prism(shell, court.polygon, courtBase - .29, courtBase, sidewalk);
  for (const [x, z, w, d] of COURT_PLANTERS) {
    block(shell, finish.cladding, x, courtBase + .183, z, w, .39, d);
    block(shell, MAT.grass, x, courtBase + .386, z, w - .126, .075, d - .12);
    landscaping(shell, x, z, courtBase + .38, .75);
  }
  for (const z of COURT_BENCHES) {
    block(shell, MAT.wood, 11.10, courtBase + .48, z, .45, .065, 1.31);
    block(shell, MAT.steel, 11.10, courtBase + .22, z, .23, .46, .49);
  }
  const shade = new THREE.MeshStandardMaterial({ color: 0xcad4d0, roughness: .89 });
  const fascia = new THREE.MeshStandardMaterial({ color: 0xa8b8b8, roughness: .46, metalness: .13 });
  // 建筑15西侧外窗前没有附加建筑，保持儿科值班房窗外开敞。
  for (const [x, z, w, d, h] of [[22, 83, 23, 12, 13.5], [83, 25, 16, 18, 15.8], [50, -21, 23, 13, 12.4]]) {
    block(shell, shade, x, h / 2 - .3, z, w, h, d);
    for (let y = 2.2; y < h; y += 3.05) block(shell, fascia, x, y, z, w + .045, .84, d + .049);
  }
  batch(shell);
  scene.add(shell);
}
