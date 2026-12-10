import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { finish } from '../../../render/materials/finishes.js';
import { block, pane, prism } from '../../../render/geometry/mesh-primitives.js';
import { cylinder, tube } from '../../../render/geometry/component-primitives.js';
import { rectangle } from '../../../scene/spatial/polygons.js';
import { SKIRTING_HEIGHT } from '../../../data/finish-dimensions.js';

const TOP = .92;

function worktop(group, w, d, sinkAt) {
  if (sinkAt === undefined) {
    block(group, MAT.corian, 0, TOP - .020, 0, w, .040, d);
    return;
  }

  const basinW = .48, basinD = .36, rim = .018;
  const hole = rectangle(sinkAt, 0, basinW, basinD);
  prism(group, [rectangle(0, 0, w, d), hole], TOP - .040, TOP, MAT.corian);
  block(group, MAT.steel, sinkAt, TOP - .142, 0, basinW, .020, basinD);
  for (const side of [-1, 1]) {
    block(group, MAT.steel, sinkAt + side * (basinW - rim) / 2, TOP - .066, 0, rim, .138, basinD);
    block(group, MAT.steel, sinkAt, TOP - .066, side * (basinD - rim) / 2, basinW - rim * 2, .138, rim);
  }
  const drain = cylinder(group, MAT.darkMetal, sinkAt, TOP - .130, .044, .024, .006);
  drain.name = '嵌入式洗手池排水口';
  const tap = tube(group, [[sinkAt, TOP, -.215], [sinkAt, 1.12, -.215],
    [sinkAt, 1.17, -.115], [sinkAt, 1.13, -.024], [sinkAt, 1.10, -.020]], .012, MAT.chrome);
  tap.name = '配药区洗手池龙头';
}

function baseDoors(group, x, width, front, { fridge, blind }) {
  block(group, fridge ? MAT.plasticGrey : finish.teal, x, .425, front, width - .022, .568, .019);
  block(group, fridge ? MAT.plasticWhite : finish.teal, x, .792, front, width - .022, .143, .019);
  if (blind) return;
  block(group, MAT.aluminium, x, .669, front + .016, .127, .017, .026);
  block(group, fridge ? MAT.ledGreen : MAT.aluminium, x, .794, front + .016,
    fridge ? .037 : .127, .014, .024);
}

function glassCupboard(group, x, width, back) {
  const front = back + .316, bottom = 1.53, top = 2.23, middle = (top + bottom) / 2;
  for (const side of [-1, 1]) {
    block(group, finish.teal, x + side * (width / 2 - .018), middle, front, .033, top - bottom, .030);
  }
  for (const y of [bottom, top]) block(group, finish.teal, x, y, front, width - .004, .031, .030);
  pane(group, finish.glass, x, middle, front, width - .069, top - bottom - .029);
  block(group, MAT.aluminium, x + width / 2 - .048, 1.65, front + .019, .018, .092, .024);
  for (const [y, z] of [[1.38, back + .108], [1.556, back + .174], [1.899, back + .168]]) {
    block(group, MAT.plasticWhite, x - width * .20, y + .041, z, .117, .082, .117);
    block(group, MAT.corianBlue, x - width * .20, y + .044, z + .060, .082, .024, .004);
    cylinder(group, MAT.plasticWhite, x + width * .15, y + .051, z, .025, .102, 'y', 12);
    cylinder(group, MAT.blueAccent, x + width * .15, y + .110, z, .019, .016, 'y', 12);
  }
}

export function medicationCounter({ w, d, bays, sinkAt, coldBay, blindBay }) {
  const group = new THREE.Group();
  const back = -d / 2, front = d / 2 - .030, bay = w / bays;
  block(group, MAT.aluminium, 0, SKIRTING_HEIGHT / 2, -.018, w - .036, SKIRTING_HEIGHT, d - .060);
  block(group, MAT.laminate, 0, (.713 + SKIRTING_HEIGHT) / 2, -.015, w, .713 - SKIRTING_HEIGHT, d - .030);
  block(group, MAT.laminate, 0, .798, front - .024, w, .176, .023);
  for (const x of [-w / 2 + .012, w / 2 - .012]) block(group, MAT.laminate, x, .798, -.010, .024, .176, d - .031);

  // Back panel supports the wall cupboards and lines the open consumables shelf.
  block(group, MAT.laminate, 0, 1.567, back + .011, w, 1.294, .022);
  for (const [y, depth] of [[1.366, .23], [1.543, .316], [1.888, .306], [2.229, .316]])
    block(group, MAT.laminate, 0, y, back + depth / 2, w, .025, depth);
  for (let i = 0; i <= bays; i++)
    block(group, MAT.laminate, (i / bays - .5) * (w - .021), 1.895, back + .151, .021, .666, .303);
  block(group, MAT.lightPanel, 0, 1.351, back + .191, w - .035, .009, .022);

  worktop(group, w, d, sinkAt);
  for (let i = 0; i < bays; i++) {
    const x = (i - (bays - 1) / 2) * bay;
    baseDoors(group, x, bay, front, { fridge: i === coldBay, blind: i === blindBay });
    glassCupboard(group, x, bay, back);
  }

  const trayX = sinkAt !== undefined && sinkAt > 0 ? -w / 4 : w / 4;
  block(group, MAT.aluminium, trayX, TOP + .012, .036, .26, .024, .153);
  block(group, MAT.bedSheet, trayX - .036, TOP + .033, .036, .116, .022, .097);
  cylinder(group, MAT.plasticWhite, trayX + .068, TOP + .061, .025, .025, .074, 'y', 16);
  const wasteX = sinkAt !== undefined && sinkAt < 0 ? w / 2 - .135 : -w / 2 + .135;
  cylinder(group, MAT.yellow, wasteX, TOP + .077, back + .171, .059, .154, 'y', 18);
  cylinder(group, MAT.plasticDark, wasteX, TOP + .158, back + .171, .051, .012, 'y', 18);
  return group;
}
