import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { batch } from '../../render/geometry/batch.js';
import { block, prism, surface, verticalFace } from '../../render/geometry/mesh-primitives.js';
import { boundaryDistanceSq, facadeSegments, inPolygon, polygonEdges, rectangle } from '../../scene/spatial/polygons.js';
import { buildCeilingZone } from '../ceilings/assemble.js';
import ward from '../../data/generated/ward-structure.json';
import { COURT_BENCHES, COURT_PLANTERS, outdoorEdges, outdoorSurfaces, surfaceHeight } from '../../scene/spatial/outdoor-surfaces.js';
import { landscapeTree } from '../../models/landscaping/tree.js';
import { flowerBed } from '../../models/landscaping/flower-bed.js';
import { exteriorLetters } from '../../models/signage/exterior-lettering.js';

const plantingSeed = (x, z) => Math.round((x + 20) * 1009 + (z + 20) * 97);
const CANOPY_NAME_INSET = .16;

function placeTree(group, x, z, y, scale) {
  const tree = landscapeTree(plantingSeed(x, z));
  tree.position.set(x, y, z);
  tree.scale.setScalar(scale);
  group.add(tree);
}

function plantedBed(group, x, z, w, d, base, height) {
  const inner = rectangle(x, z, w - .126, d - .12);
  const soilY = base + height - .049;
  prism(group, [rectangle(x, z, w, d), inner], base - .013, base + height, finish.cladding);
  surface(group, [inner], soilY, MAT.plantSoil, .43);
  const plants = flowerBed(w - .126, d - .12, plantingSeed(x, z));
  plants.position.set(x, soilY, z);
  group.add(plants);
  return soilY;
}

function mountCanopyName(group, title, x, front, roof, height) {
  const sign = new THREE.Group();
  sign.name = `门外雨棚 · ${title}`;
  sign.position.set(x, roof, front - CANOPY_NAME_INSET);
  group.add(sign);
  const { letters, width, depth } = exteriorLetters(sign, title, height);
  const standOff = .055;
  letters.position.y = standOff + height / 2;
  // Keep the feet behind the letter faces, seated in the roof.
  const railY = standOff + height * .19;
  block(sign, MAT.steel, 0, railY, -depth - .043, width * .94, .026, .09);
  for (const side of [-1, 1]) {
    block(sign, MAT.steel, side * width * .34, (railY - .008) / 2, -depth - .065, .035, railY + .008, .045);
  }
}

function canopyFascia(group, polygon, facade, low, high, material) {
  for (const [a, b] of polygonEdges(polygon)) {
    // Sample on the canopy side: an outward sample keeps the duplicated
    // face wherever the fascia runs flush with a facade return.
    for (const part of facadeSegments(b, a, facade)) if (part.outside)
      verticalFace(group, material, part.b, part.a, low, low, high, high);
  }
}

function canopyRoof(group, facade, roof, ceiling) {
  const soffit = ceiling.polygon ?? roof.polygon;
  surface(group, roof.polygon, roof.top, roof.material);
  surface(group, roof.polygon, roof.underside, roof.material, 1, true);
  canopyFascia(group, roof.polygon, facade, roof.underside, roof.top, roof.material);
  canopyFascia(group, soffit, facade, ceiling.y, roof.underside, ceiling.material);
  buildCeilingZone(group, { polygons: [soffit], fixtures: ceiling.fixtures, grid: ceiling.grid }, ceiling.y, ceiling.material);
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
  const roadbed = [rectangle(33, 58.99, 155, 12.8)];
  surface(shell, roadbed, -.337, road);
  for (let x = -21; x < 93; x += 7.31) surface(shell, [rectangle(x, 59.0, 3.32, .11)], -.332, MAT.laminate);
  const groundAt = (x, z) => Math.max(inPolygon(roadbed, x, z) ? -.337 : -.35,
    ...outdoors.filter(deck => inPolygon(deck.polygon, x, z)).map(deck => surfaceHeight(deck, x, z)));
  const streetTree = (x, z, scale) => {
    const y = groundAt(x, z) + .003;
    const soil = new THREE.Mesh(new THREE.CircleGeometry(.48 * scale, 28), MAT.plantSoil);
    soil.rotation.x = -Math.PI / 2;
    soil.position.set(x, y, z);
    shell.add(soil);
    placeTree(shell, x, z, y, scale);
  };
  const entrance = floors[0].doors.find(door => door.type === 'entrance' && door.a[1] > 43);
  const doorAxis = (entrance.a[0] + entrance.b[0]) / 2;
  // Straight pavement row, 2.29 m behind the road edge (z=52.59).
  // Keep the emergency axis and the inpatient approach clear between trees.
  for (const dx of [-13.6, -6.8, 6.8, 13.6, 34, 40.8, 47.6, 54.4]) streetTree(doorAxis + dx, 50.30, 1.06);
  for (const z of [1.4, 7.8, 16.1, 26.8, 33.5]) streetTree(-5.24, z, 1.22);
  for (const x of [14.7, 26.8, 43.2, 52.4, 63.1]) streetTree(x, -5.15, 1.22);
  for (const [x, z] of [[10, 45.4], [24.8, 44.6], [35.0, 32.0], [49.6, 31.45]]) {
    plantedBed(shell, x, z, 1.50, .65, groundAt(x, z), .32);
  }
  const emergencyX = 17.35, emergencyTop = 3.69, emergencyZ = 44.85, emergencyDepth = 3.24;
  canopyRoof(shell, floors[0].facade, {
    polygon: [rectangle(emergencyX, emergencyZ, 10.66, emergencyDepth)],
    underside: emergencyTop - .16, top: emergencyTop, material: MAT.aluminium,
  }, {
    polygon: [rectangle(emergencyX, emergencyZ, 10.53, 3.20)], y: 3.4715, material: finish.fixture,
    fixtures: [-2.4, 0, 2.4].map(dx => ['panel', doorAxis + dx, 45.28, .60, .30]),
  });
  mountCanopyName(shell, '急诊部', emergencyX, emergencyZ + emergencyDepth / 2, emergencyTop, .60);
  for (const x of [12.35, 22.33]) block(shell, MAT.steel, x, 1.68, 46.32, .16, 3.47, .154);
  for (const canopy of floors[0].exteriorCanopies ?? []) {
    const doors = floors[0].doors.filter(door => door.type === 'entrance' && door.a[1] > 29 && door.a[1] < 31);
    const axis = (Math.min(...doors.map(door => door.a[0])) + Math.max(...doors.map(door => door.b[0]))) / 2;
    const panels = [-4.5, -1.5, 1.5, 4.5].flatMap(dx => [32, 34.4].map(lz => ['panel', axis + dx, lz, .60, .60]));
    canopyRoof(shell, floors[1].facade, { ...canopy, material: finish.cladding },
      { y: canopy.ceiling, material: MAT.ceiling, fixtures: panels, grid: [axis, 31.7, .60] });
    if (canopy.id === 'inpatient-entry') {
      const xs = canopy.polygon[0].map(p => p[0]), front = Math.max(...canopy.polygon[0].map(p => p[1]));
      mountCanopyName(shell, '内科大楼', (Math.min(...xs) + Math.max(...xs)) / 2, front, canopy.top, 1.06);
    }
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
    const soilY = plantedBed(shell, x, z, w, d, courtBase, .39);
    placeTree(shell, x, z, soilY, .75);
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
