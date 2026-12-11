import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { finish } from '../../../render/materials/finishes.js';
import { sign } from '../../../models/signage/framed-sign.js';
import { block, pane, prism } from '../../../render/geometry/mesh-primitives.js';
import { polygonEdges, rectangle, span } from '../../../scene/spatial/polygons.js';
import { computer as computerModel } from '../../../models/equipment/office/computer.js';
import { officeChair } from '../../../models/furniture/seating/office-chair.js';
import { placePhone, placePrinter } from '../../../scene/placement/office-devices.js';
import { TURN } from '../../../scene/spatial/headings.js';
import { onObject } from '../../../scene/placement/mount-object.js';
import { roomHeaderPlaque } from '../../../models/signage/room-wall-plaque.js';
import { cashierBays } from './cashier-layout.js';
import { SKIRTING_HEIGHT } from '../../../data/finish-dimensions.js';

export function buildCashierWindow(group, floor, window, collision) {
  const edge = span(window.a, window.b);
  const g = new THREE.Group();
  g.position.set(edge.x, 0, edge.z);
  g.rotation.y = edge.yaw;
  group.add(g);

  // C2815: an original 2800 × 1500 mm opening. The fitted left counter
  // steps down for wheelchair access; its recessed face leaves knee room.
  const width = edge.length;
  const bay = width / 2;
  const depth = window.depth;
  const wallFace = depth / 2;
  const head = .80 + window.height;
  block(g, MAT.wall, 0, (head + floor.ceiling + .09) / 2, 0, width, floor.ceiling + .09 - head, depth);
  block(g, finish.frame, 0, head - .018, 0, width, .036, .095);
  block(g, finish.frame, 0, 1.51, 0, .072, head - .72, .105);
  const plaque = roomHeaderPlaque('挂号收费处', { width: 1.40, height: .22 });
  plaque.position.set(0, head + .22, wallFace + .002);
  plaque.userData.serviceWindowPlaque = 'cashier';
  g.add(plaque);

  for (const { side, sill, title, x, recess, baseDepth } of cashierBays(window)) {
    const slot = .37;
    const glassBottom = sill + .18;
    const glassTop = head - .037;
    const plank = (bay - slot) / 2;
    // C2815 is one closed sill below the fitted worktops. Extend the cabinet
    // and skirting to their actual jambs, with a 1 mm join at each end.
    const face = recess + baseDepth / 2;
    block(g, finish.panel, x, (sill + SKIRTING_HEIGHT) / 2, recess, bay + .002, sill - SKIRTING_HEIGHT, baseDepth);
    block(g, finish.skirting, x, SKIRTING_HEIGHT / 2, recess, bay + .002, SKIRTING_HEIGHT, baseDepth);
    block(g, MAT.corian, x, sill - .024, -.065, bay + .002, .050, .70);
    if (face < wallFace) {
      // Close the low bay's outer cheek back to the wall reveal while keeping
      // its recessed centre free for wheelchair knees.
      // The extracted C2815 jamb is 1 mm inside the nominal opening and its
      // public finish is 2.1 mm beyond depth/2. Butt to that actual corner;
      // overlapping nominal end caps previously fought the wall's finish.
      const local = ([px, pz]) => [(px - edge.x) * edge.dx + (pz - edge.z) * edge.dz,
        -(px - edge.x) * edge.dz + (pz - edge.z) * edge.dx];
      const jamb = [...floor.walls, ...floor.columns].flatMap(polygonEdges)
        .map(ends => ends.map(local)).find(([a, b]) => Math.abs(a[0] - b[0]) < .002
          && Math.abs(a[0] - side * width / 2) < .004 && Math.abs(a[1] - b[1]) > .10);
      const outer = jamb ? (jamb[0][0] + jamb[1][0]) / 2 : x + side * bay / 2;
      const front = jamb ? Math.max(jamb[0][1], jamb[1][1]) : wallFace;
      const skirtingTop = SKIRTING_HEIGHT, end = outer - side * .013;
      block(g, finish.panel, end, (sill + skirtingTop) / 2, (face + front) / 2,
        .026, sill - skirtingTop, front - face);
      // One L-shaped plinth has no overlapping corner caps or top faces.
      // The side panel begins above it, keeping ivory and grey disjoint.
      const inner = x - side * (bay / 2 + .001), cheekInner = outer - side * .028;
      prism(g, [[[outer, face - .0125], [inner, face - .0125], [inner, face + .0125],
        [cheekInner, face + .0125], [cheekInner, front], [outer, front]]], 0, skirtingTop, finish.skirting);
    } else block(g, finish.skirting, x, SKIRTING_HEIGHT / 2, face, bay + .002, SKIRTING_HEIGHT, .025);
    block(g, finish.teal, x, sill - .071, .257, bay - .08, .026, .021);
    block(g, MAT.steel, x, sill + .006, .136, slot + .05, .018, .24);

    // Separate the glass into upper and side panes so the document slot
    // remains a real opening. A circular intercom sits over each slot.
    pane(g, finish.glass, x, (glassBottom + glassTop) / 2, 0, bay - .048, glassTop - glassBottom);
    for (const edgeSide of [-1, 1]) {
      const offset = edgeSide * (slot / 2 + plank / 2);
      pane(g, finish.glass, x + offset, (sill + glassBottom) / 2, 0, plank - .021, glassBottom - sill);
      block(g, finish.frame, x + offset, sill + .014, 0, plank - .009, .029, .067);
    }
    block(g, finish.frame, x + side * bay / 2 - side * .016, (sill + head) / 2, 0, .046, head - sill, .105);
    block(g, finish.frame, x, 2.062, 0, bay - .052, .039, .074);
    sign(g, x, 2.062, .063, 0, bay - .145, .152, title, '',
      { theme: side < 0 ? 'inpatient' : 'clinical', kind: 'room', code: side < 0 ? '01' : '02' });
    const grille = new THREE.Mesh(new THREE.CylinderGeometry(.054, .054, .022, 24), MAT.steel);
    grille.rotation.x = TURN;
    onObject(g, grille, x, 1.32, .020);
    for (const dx of [-.025, 0, .025]) block(g, MAT.wallDark, x + dx, 1.32, .034, .009, .023, .007);
    block(g, MAT.plasticDark, x + .42, sill + .056, .159, .165, .088, .149);
    block(g, MAT.screen, x + .42, sill + .103, .175, .105, .009, .088);

    onObject(g, computerModel({ scale: .71 }), x + .22, sill + .004, -.21, Math.PI);
    onObject(g, officeChair(), x + .11, 0, -.86);
    if (side > 0) placePhone(g, 'cashier-main', x - .52, sill + .006, .06, Math.PI);
    placePrinter(g, side < 0 ? 'cashier-accessible' : 'cashier-main', x - .36, sill + .006, -.22,
      Math.PI, .86, 'opposite-end');
  }
  block(g, finish.frame, 0, .44, 0, .065, .88, .18);
  collision.add([rectangle(edge.x, edge.z, width, .70, edge.yaw)]);
}
