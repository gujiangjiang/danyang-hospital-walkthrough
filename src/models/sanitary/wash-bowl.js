import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { put, cyl } from '../../render/geometry/model-parts.js';

export function washBowl(group, x, y, z, radius = .25) {
  const profile = [[.09, -.18], [.18, -.13], [.235, -.04], [.25, .015], [.244, .036],
    [.225, .038], [.212, .015], [.185, -.063], [.12, -.115], [.028, -.13]];
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 48), MAT.plasticWhite);
  bowl.scale.set(radius / .25, 1, radius / .25 * .82);
  put(group, bowl, x, y, z);
  put(group, cyl(.026, .007, MAT.steel, 24), x, y - .129, z);
  put(group, cyl(.012, .008, MAT.plasticDark, 16), x, y - .124, z);
}
