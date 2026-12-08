import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cyl } from '../../../../render/geometry/model-parts.js';
import { scrMat } from '../../../../render/screens/screen-material.js';
import { emrTexture } from '../../../../render/screens/workstation.js';

export function ultrasound() {
  const g = new THREE.Group();
  put(g, box(0.5, 0.75, 0.55, MAT.plasticWhite), 0, 0.45, 0);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), scrMat(emrTexture(), 0.9));
  m.position.set(0, 1.2, 0.2);
  m.rotation.x = -0.2;
  g.add(m);
  put(g, box(0.44, 0.34, 0.05, MAT.plasticDark), 0, 1.18, 0.18);
  put(g, box(0.36, 0.04, 0.3, MAT.plasticGrey), 0, 1.0, 0.3);
  for (const s of [-1, 1]) for (const sz of [-1, 1]) {
    const w = cyl(0.05, 0.03, MAT.rubber, 10);
    w.rotation.z = Math.PI / 2;
    put(g, w, s * 0.24, 0.05, sz * 0.22);
  }
  return g;
}
