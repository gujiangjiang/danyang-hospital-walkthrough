import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box } from '../../../../render/geometry/model-parts.js';
import { scrMat } from '../../../../render/screens/screen-material.js';
import { emrTexture } from '../../../../render/screens/workstation.js';

export function analyzer({ h = 1.5 } = {}) {
  const g = new THREE.Group();
  put(g, box(0.9, h, 0.62, MAT.plasticWhite), 0, h / 2, 0);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), scrMat(emrTexture(), 0.8));
  scr.position.set(0, h - 0.28, 0.32);
  g.add(scr);
  put(g, box(0.7, 0.06, 0.02, MAT.plasticGrey), 0, 0.7, 0.32);
  put(g, box(0.8, 0.16, 0.04, MAT.plasticDark), 0, h * 0.45, 0.32);
  return g;
}
