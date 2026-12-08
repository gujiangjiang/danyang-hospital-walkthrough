import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { put, box } from '../../render/geometry/model-parts.js';

export function waterDispenser() {
  const g = new THREE.Group();
  put(g, box(0.32, 1.0, 0.34, MAT.plasticWhite), 0, 0.5, 0);
  put(g, box(0.14, 0.16, 0.06, MAT.plasticGrey), 0, 0.72, 0.19);
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.38, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xcde9f5, transparent: true, opacity: 0.6, roughness: 0.15 }));
  bottle.position.set(0, 1.2, 0);
  g.add(bottle);
  return g;
}
