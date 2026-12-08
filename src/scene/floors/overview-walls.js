import * as THREE from 'three';
import { batch } from '../../render/geometry/batch.js';
import { surface } from '../../render/geometry/mesh-primitives.js';
import { rectangle, span } from '../spatial/polygons.js';
import { STOREY } from '../../data/floor-levels.js';

// Walking walls are mostly vertical skins. In the orthographic view their
// CAD footprints give rooms a readable cut edge without changing the model.
const overviewWall = new THREE.MeshBasicMaterial({ color: 0x657e74, toneMapped: false });

const overviewColumn = new THREE.MeshBasicMaterial({ color: 0x415e53, toneMapped: false });

const overviewGlass = new THREE.MeshBasicMaterial({ color: 0x79aba2, toneMapped: false });

export function buildOverviewWalls(floor) {
  const group = new THREE.Group();
  group.name = `${floor.id}F 俯视墙柱轮廓`;
  const y = STOREY + .02;
  for (const poly of [...floor.walls, ...floor.partitions]) surface(group, poly, y, overviewWall);
  for (const poly of floor.columns) surface(group, poly, y + .002, overviewColumn);
  for (const poly of floor.glassPartitions) surface(group, poly, y, overviewGlass);
  for (const window of floor.windows) {
    const edge = span(window.a, window.b);
    surface(group, [rectangle(edge.x, edge.z, edge.length, window.depth, edge.yaw)], y + .001, overviewGlass);
  }
  batch(group);
  group.position.y = floor.y;
  return group;
}
