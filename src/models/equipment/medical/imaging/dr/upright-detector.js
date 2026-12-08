import * as THREE from 'three';
import { MAT } from '../../../../../render/materials/palette.js';
import { block } from '../../../../../render/geometry/mesh-primitives.js';
import { rounded, tube } from '../../../../../render/geometry/component-primitives.js';
import { trim } from './materials.js';

export function uprightDetector() {
  const g = new THREE.Group(); g.name = 'DR · 立式探测器';
  rounded(g, trim, 0, .032, 0, .62, .064, .55, .034);
  rounded(g, MAT.plasticWhite, 0, 1.095, -.094, .232, 2.12, .236, .036);
  rounded(g, trim, 0, 2.10, -.094, .234, .060, .238, .016);
  block(g, MAT.aluminium, 0, 1.079, .027, .102, 1.84, .024);
  for (const x of [-.028, .028]) block(g, MAT.darkMetal, x, 1.080, .041, .012, 1.81, .011);
  rounded(g, MAT.plasticGrey, 0, 1.43, .068, .193, .306, .114);
  rounded(g, MAT.plasticWhite, 0, 1.43, .143, .555, .623, .118, .031);
  block(g, trim, 0, 1.43, .204, .488, .552, .012);
  block(g, MAT.corianBlue, 0, 1.43, .211, .456, .518, .006);
  for (const x of [-.189, .189]) for (const y of [1.208, 1.652]) {
    block(g, trim, x, y, .215, .044, .003, .002);
    block(g, trim, x, y + (y < 1.43 ? .018 : -.018), .215, .003, .038, .002);
  }
  block(g, trim, 0, 1.43, .215, .075, .003, .002);
  block(g, trim, 0, 1.43, .215, .003, .075, .002);

  tube(g, [[-.258, 1.629, .162], [-.311, 1.598, .209], [-.322, 1.429, .224],
    [-.311, 1.263, .209], [-.258, 1.232, .162]], .017, trim);
  // Raised positioning grip above the detector, fixed at both ends to the stand.
  tube(g, [[.099, 1.877, .006], [.236, 1.878, .087], [.317, 1.905, .113],
    [.331, 1.986, .112], [.237, 2.017, .083], [.099, 2.017, .006]], .016, trim);
  tube(g, [[.106, 1.130, .142], [.118, .985, .169], [.139, .832, .120],
    [.103, .788, .024], [.072, .904, .014]], .012, MAT.plasticGrey);
  return g;
}
