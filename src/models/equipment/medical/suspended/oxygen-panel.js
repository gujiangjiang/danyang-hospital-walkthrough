import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box } from '../../../../render/geometry/model-parts.js';

export function oxygenPanel({ y = 1.35 } = {}) {
  const g = new THREE.Group();
  g.name = '床头供气面板';
  g.userData.oxygenPanel = true;
  put(g, box(0.5, 0.28, 0.05, MAT.plasticWhite), 0, y, 0);
  const colors = [MAT.greenAccent, MAT.yellow, MAT.plasticWhite];
  for (let i = 0; i < 3; i++) {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), colors[i]);
    o.rotation.x = Math.PI / 2;
    o.position.set(-0.14 + i * 0.14, y, 0.035);
    g.add(o);
  }
  return g;
}
