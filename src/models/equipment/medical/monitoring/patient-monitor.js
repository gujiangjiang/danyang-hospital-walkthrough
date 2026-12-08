import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cushion, cyl } from '../../../../render/geometry/model-parts.js';
import { scrMat } from '../../../../render/screens/screen-material.js';
import { vitalsTexture } from '../../../../render/screens/vitals.js';

export function patientMonitor({ mount = 'stand' } = {}) {
  const g = new THREE.Group();
  put(g, box(0.34, 0.3, 0.1, MAT.plasticWhite), 0, 0, 0);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.24), scrMat(vitalsTexture(), 1.15));
  scr.name = '监护仪 · 生命体征屏';
  scr.position.set(0, 0.01, 0.053);
  g.add(scr);
  put(g, box(0.32, 0.02, 0.02, MAT.plasticDark), 0, -0.15, 0.06);
  if (mount === 'shelf') {
    put(g, cushion(.25, .028, .16, .009, MAT.plasticGrey), 0, -.196, -.018);
    put(g, box(.085, .054, .068, MAT.aluminium), 0, -.161, -.022);
    return g;
  }
  if (mount === 'stand') {
    put(g, cyl(0.02, 0.9, MAT.chrome, 10), 0, -0.62, 0.02);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const leg = box(0.03, 0.03, 0.26, MAT.chrome);
      leg.position.set(Math.cos(a) * 0.12, -1.06, Math.sin(a) * 0.12);
      leg.rotation.y = -a;
      g.add(leg);
    }
  }
  // cables
  for (let i = 0; i < 3; i++) {
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.1 + i * 0.1, -0.16, 0.05),
        new THREE.Vector3(-0.14 + i * 0.1, -0.5, 0.16),
        new THREE.Vector3(-0.2 + i * 0.12, -0.75, 0.1),
      ]), 8, 0.008, 5),
      new THREE.MeshStandardMaterial({ color: [0x2b3a42, 0x9a2f2f, 0x2f6b48][i], roughness: 0.8 }),
    );
    g.add(cable);
  }
  return g;
}
