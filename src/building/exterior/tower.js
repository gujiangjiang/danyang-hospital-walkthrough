import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { towerFacadeMaterials } from '../../render/materials/exterior/tower-facade.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { batch } from '../../render/geometry/batch.js';
import { block, onSpan, pane, prism } from '../../render/geometry/mesh-primitives.js';
import { CollisionMap } from '../../scene/spatial/collision-map.js';
import { span } from '../../scene/spatial/polygons.js';
import { BASEMENT, FLOORS } from '../../data/plan.js';
import { STOREY, floorElevation, floorLabel } from '../../data/floor-levels.js';
import ward from '../../data/generated/ward-structure.json';

const SLAB = .29;
// Proportions of the solid span in the south facade photo.
const SLOT_BEAM = { height: 1.00, depth: .55 };

export function buildWardStructure(scene) {
  const group = new THREE.Group();
  group.name = '住院楼 · B1、4–16F 框架';
  group.userData.ward = ward;
  const upper = new THREE.Group(), basementRoof = new THREE.Group();
  group.add(upper);
  const { white, trim, frame, glass, reveal } = towerFacadeMaterials();
  const slot = ward.southRecess;
  const beam = span(slot.a, slot.b);
  let basement;
  for (const profile of ward.profiles) for (const floor of profile.floors) {
    const shell = new THREE.Group();
    shell.name = `${floorLabel(floor)} 框架`;
    shell.position.y = floorElevation(floor);
    (floor === 0 ? group : upper).add(shell);
    const wall = floor === 0 ? MAT.concrete : white;
    for (const p of profile.slab) prism(shell, p, -SLAB, 0, wall);
    for (const p of ward.roofs[floor]) prism(floor === 0 ? basementRoof : shell, p, STOREY - SLAB, STOREY, MAT.concrete);
    for (const { low, high, polygons } of profile.bands)
      for (const p of polygons) prism(shell, p, low, high ?? STOREY - SLAB, wall);
    for (const { low, high, polygons } of profile.cores)
      for (const p of polygons) prism(shell, p, low, high ?? STOREY - SLAB, MAT.concrete);
    for (const p of profile.columns) prism(shell, p, 0, STOREY - SLAB, MAT.concrete);
    if (floor !== 0) for (const lift of FLOORS[0].lifts.filter(l => profile.lifts.includes(l.id))) {
      const [x, z] = lift.front, [nx, nz] = lift.normal;
      block(shell, MAT.steel, x + nx * .04, 1.21, z + nz * .04,
        lift.width + .08, 2.42, .08, Math.atan2(nx, nz));
    }
    if (floor >= 5) for (const door of ward.stairDoors)
      onSpan(shell, MAT.steel, span(...door), 0, 2.42, .08);
    for (const [index, w] of profile.windows.entries()) {
      const edge = span(w.a, w.b), { sill: low, head: high } = w;
      onSpan(shell, glass[(index + floor) % glass.length], edge, low, high, .025, -.16);
      for (const level of [low, high]) onSpan(shell, frame, { ...edge, length: edge.length + .05 }, level - .025, level + .025, .09, -.10);
      onSpan(shell, frame, { ...edge, length: edge.length - .05 }, low + .255, low + .305, .09, -.10);
      for (let sash = 0; sash <= w.panes; sash++) {
        const offset = sash / w.panes - .5;
        const runs = sash === 0 || sash === w.panes ? [[low + .025, high - .025]]
          : [[low + .025, low + .255], [low + .305, high - .025]];
        for (const [bottom, top] of runs) block(shell, frame, edge.x + edge.dx * edge.length * offset + edge.dz * .10,
          (bottom + top) / 2, edge.z + edge.dz * edge.length * offset - edge.dx * .10,
          .05, top - bottom, .09, edge.yaw);
      }
      onSpan(shell, reveal, edge, low - .09, low - .03, .17, -.11);
      onSpan(shell, trim, edge, low - .04, low + .015, .30, -.09);
    }
    if (floor >= slot.floors[0] && floor <= slot.floors[1])
      onSpan(shell, white, beam, STOREY - SLOT_BEAM.height, STOREY, SLOT_BEAM.depth, -SLOT_BEAM.depth / 2);
    if (floor === slot.floors[0] - 1)
      for (const p of ward.slotHead) prism(shell, p, STOREY - SLAB, STOREY, white);
    if (floor === 0) {
      batch(shell);
      batch(basementRoof);
      shell.add(basementRoof);
      const collision = new CollisionMap(BASEMENT.slab);
      for (const p of [...BASEMENT.walls, ...BASEMENT.columns]) collision.add(p);
      basement = { floor: BASEMENT, group: shell, overhead: basementRoof, collision,
        doors: [], doorControls: [], exhibits: [], lights: [] };
    }
  }
  const roof = floorElevation(17);
  for (const [x, z] of [[12, 1], [35, 2], [48, 2], [61.5, 2], [65, 8]]) {
    block(group, frame, x, roof + .95, z, .055, 1.9, .055);
    block(group, trim, x, roof + 1.65, z, .22, .72, .14);
  }
  const letters = canvasTex(2048, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#b9332c';
    g.font = '800 212px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('丹阳市人民医院', w / 2, h / 2, w - 32);
  }, { repeat: [1, 1] });
  const lettering = new THREE.MeshStandardMaterial({ map: letters, alphaTest: .2, side: THREE.DoubleSide, roughness: .64 });
  const southRoof = floorElevation(16);
  pane(group, lettering, 45.8, southRoof + 1.15, 24.68, 12.6, 1.8);
  for (const x of [40, 45.8, 51.6]) block(group, frame, x, southRoof + .72, 24.57, .065, 1.44, .065);
  batch(upper);
  scene.add(group);
  return { group, basement };
}
