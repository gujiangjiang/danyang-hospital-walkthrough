import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { put, box } from '../../render/geometry/model-parts.js';
import { washBowl } from './wash-bowl.js';

export function sinkUnit({ mirror = true, width = 1.2 } = {}) {
  const g = new THREE.Group();
  put(g, box(width, 0.75, 0.5, MAT.laminate), 0, 0.38, 0);
  put(g, box(width - 0.05, 0.08, 0.52, MAT.corian), 0, 0.78, 0);
  washBowl(g, 0, .84, .02, .20);
  const tap = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.015, 8, 16, Math.PI / 2), MAT.chrome);
  tap.position.set(0, 0.95, -0.12);
  tap.rotation.x = Math.PI / 2;
  g.add(tap);
  if (mirror) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.2, 1.0), MAT.mirror);
    m.position.set(0, 1.62, -0.24);
    g.add(m);
    put(g, box(width - 0.12, 1.06, 0.03, MAT.aluminium), 0, 1.62, -0.27);
  }
  put(g, box(0.07, 0.16, 0.07, MAT.plasticWhite), 0.36, 0.88, -0.1);
  return g;
}
