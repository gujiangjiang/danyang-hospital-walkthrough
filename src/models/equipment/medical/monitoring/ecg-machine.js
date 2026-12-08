import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cyl } from '../../../../render/geometry/model-parts.js';
import { scrMat } from '../../../../render/screens/screen-material.js';
import { vitalsTexture } from '../../../../render/screens/vitals.js';

export function ecgMachine() {
  const g = new THREE.Group();
  put(g, box(0.42, 0.16, 0.36, MAT.plasticWhite), 0, 0.72, 0);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), scrMat(vitalsTexture(), 1.0));
  m.position.set(0, 0.88, 0.19);
  m.rotation.x = -0.35;
  g.add(m);
  put(g, box(0.44, 0.3, 0.06, MAT.plasticGrey), 0, 0.86, 0.16);
  put(g, box(0.28, 0.02, 0.24, MAT.bedSheet), 0, 0.95, -0.05);
  put(g, cyl(0.02, 0.72, MAT.chrome, 8), 0, 0.38, 0);
  for (const s of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, box(0.03, 0.3, 0.03, MAT.chrome), s * 0.2, 0.16, sz * 0.18);
    const w = cyl(0.05, 0.03, MAT.rubber, 8);
    w.rotation.z = Math.PI / 2;
    put(g, w, s * 0.22, 0.05, sz * 0.18);
  }
  const cable = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.1, 0.7, 0.18), new THREE.Vector3(0.2, 0.3, 0.2), new THREE.Vector3(0.1, 0.05, 0.1),
    ]), 12, 0.01, 5),
    new THREE.MeshStandardMaterial({ color: 0x203038, roughness: 0.8 }),
  );
  g.add(cable);
  return g;
}
