import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { put, box } from '../../../render/geometry/model-parts.js';
import { SKIRTING_HEIGHT } from '../../../data/finish-dimensions.js';

export function staffWardrobe(width, height, depth) {
  const g = new THREE.Group();
  const plinth = SKIRTING_HEIGHT;
  const upper = height > 2 ? .45 : 0;
  const split = height - upper;
  const face = depth / 2 - .015;
  g.userData.staffWardrobe = { width, height, depth };
  put(g, box(width, height - plinth, depth - .027, MAT.wardrobeShell), 0, (height + plinth) / 2, -.0135);
  if (plinth) put(g, box(width - .04, plinth, depth - .06, MAT.wardrobePlinth), 0, plinth / 2, -.03);
  const count = Math.ceil(width / .58);
  const bay = width / count;
  for (let i = 0; i < count; i++) {
    const x = -width / 2 + (i + .5) * bay;
    put(g, box(bay - .005, split - plinth - .008, .024, MAT.wardrobeDoor), x, (plinth + split) / 2, face);
    if (upper) put(g, box(bay - .005, upper - .008, .024, MAT.wardrobeUpper), x, split + upper / 2, face);
    put(g, box(.014, .16, .012, MAT.aluminium), x + bay / 2 - .055,
      plinth + (split - plinth) * .43, depth / 2 - .006);
  }
  return g;
}
