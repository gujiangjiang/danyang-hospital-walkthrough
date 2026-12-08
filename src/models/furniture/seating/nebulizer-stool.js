import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { rounded, tube, link } from '../../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { reusableModel } from '../../../render/resources.js';

export function nebulizerStool() {
  return reusableModel('nebulizer-stool', () => {
    const root = new THREE.Group();
    rounded(root, MAT.plasticGrey, 0, .389, .017, .424, .035, .397, .015);
    rounded(root, MAT.fabricTeal, 0, .426, .017, .438, .066, .406, .031);
    rounded(root, MAT.fabricTeal, 0, .592, -.232, .370, .137, .045, .018);
    for (const x of [-.174, .174]) {
      tube(root, [[x, .023, -.186], [x, .10, -.166], [x, .381, -.146], [x, .54, -.223],
        [x, .62, -.23]], .016, MAT.steel);
      link(root, [x, .017, .182], [x, .389, .157], .032, .032, MAT.steel);
      link(root, [x, .165, -.164], [x, .165, .172], .023, .023, MAT.steel);
      for (const z of [-.186, .182]) rounded(root, MAT.rubber, x, .016, z, .048, .032, .051, .010);
    }
    return finishEquipment(root);
  });
}
