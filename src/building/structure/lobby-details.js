import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { onSpan, surface } from '../../render/geometry/mesh-primitives.js';
import { polygonEdges, span } from '../../scene/spatial/polygons.js';
import { STOREY } from '../../data/floor-levels.js';
import { LOBBY_COLUMN_SLEEVES } from './lobby-enclosure.js';
import { buildLobbySupplyGrilles, lobbySupplyGrilles } from '../../spaces/public/lobby/assemble.js';
import { drawSides } from './wall-faces.js';
import { SKIRTING_HEIGHT } from '../../data/finish-dimensions.js';

export function lobbySpandrel(group, floor) {
  if (floor.id !== 1) return;
  // The upper slab is cut out here. Its usual 290 mm thickness cannot close
  // the band above the lower soffit: continue the void edge to +4.500 m.
  for (let i = 0; i < floor.atrium.length; i++) {
    const edge = span(floor.atrium[i], floor.atrium[(i + 1) % floor.atrium.length]);
    const low = floor.ceiling - .012;
    if (i !== 0) { onSpan(group, i === 2 ? finish.cladding : MAT.wall, edge, low, STOREY, .215); continue; }
    let start = edge.x - edge.length / 2;
    for (const grille of lobbySupplyGrilles(floor)) {
      const left = grille.x - grille.width / 2, right = grille.x + grille.width / 2;
      onSpan(group, MAT.wall, { ...edge, x: (start + left) / 2, length: left - start }, low, STOREY, .215);
      const bay = { ...edge, x: grille.x, length: grille.width };
      onSpan(group, MAT.wall, bay, low, grille.low, .215);
      onSpan(group, MAT.wall, bay, grille.high, STOREY, .215);
      start = right;
    }
    const end = edge.x + edge.length / 2;
    onSpan(group, MAT.wall, { ...edge, x: (start + end) / 2, length: end - start }, low, STOREY, .215);
  }
  buildLobbySupplyGrilles(group, floor);
}

export function buildLobbyColumnSleeve(parent, floor, polygon) {
  const spec = floor.id === 1 && LOBBY_COLUMN_SLEEVES.find(item => item.polygon === polygon);
  if (!spec) return false;
  const group = new THREE.Group();
  group.name = spec.name;
  parent.add(group);
  const faces = polygonEdges(polygon).map(([a, b]) => ({ a, b }));
  drawSides(group, faces, 0, SKIRTING_HEIGHT, finish.skirting);
  drawSides(group, faces, SKIRTING_HEIGHT, .955, finish.quartz);
  drawSides(group, faces, .955, .979, finish.greige);
  drawSides(group, faces, .979, STOREY, finish.cladding);
  surface(group, polygon, STOREY - .002, finish.cladding);
  for (const mesh of group.children) mesh.userData.keepSeparate = true;
  return true;
}
