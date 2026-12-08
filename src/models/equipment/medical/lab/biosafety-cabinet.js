import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { finishEquipment } from '../../../../render/geometry/finish-model.js';
import { put, box, cyl } from '../../../../render/geometry/model-parts.js';

export function biosafetyCabinet() {
  const g = new THREE.Group();
  g.name = '生物安全柜';
  for (const x of [-.45, .45]) for (const z of [-.28, .28])
    put(g, cyl(.028, .10, MAT.steel, 16), x, .05, z);
  put(g, box(1.08, .70, .71, MAT.plasticWhite), 0, .45, 0);
  put(g, box(1.10, .043, .75, MAT.steel), 0, .827, 0);
  // The work chamber has real side and back panels. An upper sash leaves
  // an open reach-in band above the stainless working surface.
  for (const x of [-.528, .528]) put(g, box(.044, .98, .72, MAT.plasticWhite), x, 1.29, 0);
  put(g, box(1.012, .98, .029, MAT.steel), 0, 1.29, -.345);
  put(g, box(1.10, .24, .75, MAT.plasticWhite), 0, 1.88, 0);
  put(g, box(.96, .02, .065, MAT.lightPanel), 0, 1.748, -.18);
  for (let i = 0; i < 20; i++) put(g, box(.032, .003, .083, MAT.plasticDark), (i - 9.5) * .047, .850, .302);
  const sash = new THREE.Mesh(new THREE.PlaneGeometry(1.005, .46), MAT.glass);
  sash.position.set(0, 1.51, .365);
  g.add(sash);
  for (const y of [1.267, 1.753]) put(g, box(1.012, .026, .043, MAT.aluminium), 0, y, .365);
  put(g, box(.24, .022, .048, MAT.steel), 0, 1.263, .397);
  for (const x of [-.025, .025]) put(g, box(.006, .11, .025, MAT.steel), x, .45, .369);
  return finishEquipment(g);
}
