import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { criticalCareBed } from '../../../../critical-care-bed.js';
import { put, box, cushion, cyl } from '../../../../render/geometry/model-parts.js';

export function hospitalBed({ icu = false, blanket = true } = {}) {
  if (icu) return criticalCareBed();
  const g = new THREE.Group();
  // frame
  put(g, box(0.95, 0.12, 2.05, MAT.plasticGrey), 0, 0.45, 0);
  put(g, cushion(.9, .165, 1.95, .064, MAT.bedSheet), 0, .57, 0);
  put(g, cushion(.47, .12, .32, .055, MAT.bedSheet), 0, .68, -.72);
  if (blanket) {
    const bl = cushion(.92, .094, 1.15, .039, MAT.blanket);
    put(g, bl, 0, 0.63, 0.36);
    const fold = cushion(.92, .092, .16, .038, MAT.bedSheet);
    put(g, fold, 0, 0.665, -0.23);
  }
  // head & foot boards
  put(g, cushion(.98, .42, .072, .035, MAT.plasticWhite), 0, .78, -1.04);
  put(g, cushion(.98, .36, .072, .035, MAT.plasticWhite), 0, .75, 1.04);
  // side rails
  for (const s of [-1, 1]) {
    const rail = new THREE.Group();
    rail.add(box(0.04, 0.04, 1.0, MAT.aluminium));
    rail.children[0].position.y = 0.83;
    for (let i = 0; i < 3; i++) {
      const v = box(0.03, 0.3, 0.03, MAT.aluminium);
      v.position.set(0, 0.68, -0.4 + i * 0.4);
      rail.add(v);
    }
    rail.position.set(s * 0.49, 0, 0.05);
    g.add(rail);
  }
  // base + wheels
  put(g, box(0.8, 0.08, 1.5, MAT.darkMetal), 0, 0.18, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, cyl(0.3, 0.045, MAT.darkMetal, 10), sx * 0.22, 0.3, sz * 0.3).rotation.z = 0.4;
    const wheel = cyl(0.06, 0.04, MAT.rubber, 10);
    wheel.rotation.z = Math.PI / 2;
    put(g, wheel, sx * 0.42, 0.06, sz * 0.7);
  }
  return g;
}
