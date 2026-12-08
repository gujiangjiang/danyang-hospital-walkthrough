import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { put, cyl } from '../../../render/geometry/model-parts.js';
import { tube } from '../../../render/geometry/component-primitives.js';
import { batch } from '../../../render/geometry/batch.js';
import { reusableModel } from '../../../render/resources.js';

export function roundStool() {
  return reusableModel('round-stool', () => {
    const g = new THREE.Group();
    const profile = [
      [0, .435], [.141, .435], [.161, .438], [.171, .445], [.175, .454],
      [.175, .464], [.169, .472], [.158, .477], [.137, .480], [.065, .481], [0, .481],
    ].map(point => new THREE.Vector2(...point));
    g.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 40), MAT.fabricTeal));
    put(g, cyl(.153, .022, MAT.plasticDark, 32, .162), 0, .429, 0);

    const footrest = new THREE.Mesh(new THREE.TorusGeometry(.144, .009, 8, 40), MAT.steel);
    footrest.rotation.x = Math.PI / 2;
    footrest.position.y = .167;
    g.add(footrest);

    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      tube(g, [[x * .112, .010, z * .112], [x * .104, .137, z * .104],
        [x * .092, .323, z * .092], [x * .082, .426, z * .082]], .013, MAT.steel);
      put(g, cyl(.018, .022, MAT.rubber, 16, .015), x * .112, .011, z * .112);
      put(g, cyl(.021, .016, MAT.darkMetal, 16), x * .083, .414, z * .083);
    }

    batch(g);
    return g;
  });
}
