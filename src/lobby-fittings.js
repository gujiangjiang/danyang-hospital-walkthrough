import * as THREE from 'three';
import source from './plan-data.json';
import { MAT } from './materials.js';
import { finish } from './finishes.js';
import { batch, block } from './geometry.js';

// User-confirmed side supply outlets on the north spandrel below the inner
// windows. Bay widths follow the CAD piers; grille height is preview fit-out.
export function lobbySupplyGrilles(floor) {
  if (floor.id !== 1) return [];
  return source.floors[1].windows.filter(w => w.lobbyWindow).map(w => ({
    x: (w.a[0] + w.b[0]) / 2, z: floor.atrium[0][1] + .215 / 2,
    width: w.b[0] - w.a[0] - .24, low: 3.78, high: 4.03, depth: .055,
  }));
}

export function buildLobbySupplyGrilles(parent, floor) {
  for (const spec of lobbySupplyGrilles(floor)) {
    const { x, z, width, low, high, depth } = spec, height = high - low;
    const group = new THREE.Group(); group.name = '住院门厅 · 窗下侧送风口';
    group.position.set(x, (low + high) / 2, z);
    group.userData.lobbySupplyGrille = spec; parent.add(group);
    // A real recessed dark plenum, with pitched blades and flush trim. The
    // spandrel is absent inside this opening, rather than painted black.
    block(group, MAT.darkMetal, 0, 0, -depth + .006, width, height, .012);
    for (const side of [-1, 1]) {
      block(group, MAT.aluminium, side * (width / 2 - .010), 0, -.020, .020, height, .052);
      block(group, MAT.aluminium, 0, side * (height / 2 - .010), -.020, width, .020, .052);
    }
    for (let i = 0; i < 6; i++) {
      const blade = block(group, finish.fixture, 0, -.087 + i * .035, -.016, width - .04, .010, .036);
      blade.rotation.x = -.36;
    }
    const bays = Math.ceil(width / 1.25);
    for (let i = 1; i < bays; i++)
      block(group, MAT.aluminium, (i / bays - .5) * width, 0, -.012, .012, height - .04, .036);
    batch(group);
    group.traverse(mesh => { if (mesh.isMesh) mesh.userData.keepSeparate = true; });
  }
}
