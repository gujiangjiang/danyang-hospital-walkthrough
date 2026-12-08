import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { put, box, cyl } from '../../../render/geometry/model-parts.js';

export function officeChair({ color = MAT.fabricBlue } = {}) {
  const g = new THREE.Group();
  put(g, box(0.48, 0.09, 0.46, color), 0, 0.46, 0);
  const back = box(0.46, 0.52, 0.08, color);
  back.position.set(0, 0.78, -0.2);
  back.rotation.x = -0.12;
  g.add(back);
  put(g, cyl(0.028, 0.34, MAT.darkMetal, 12), 0, 0.28, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = box(0.28, 0.03, 0.05, MAT.darkMetal);
    leg.position.set(Math.cos(a) * 0.16, 0.09, Math.sin(a) * 0.16);
    leg.rotation.y = -a;
    g.add(leg);
    const wheel = cyl(0.032, 0.03, MAT.rubber, 8);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(Math.cos(a) * 0.3, 0.032, Math.sin(a) * 0.3);
    g.add(wheel);
  }
  for (const s of [-1, 1]) {
    put(g, box(0.05, 0.02, 0.26, MAT.plasticDark), s * 0.25, 0.62, 0.02);
    put(g, box(0.03, 0.16, 0.03, MAT.plasticDark), s * 0.25, 0.54, 0.08);
  }
  return g;
}
