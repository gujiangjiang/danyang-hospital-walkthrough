import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder } from '../../../../render/geometry/component-primitives.js';
import { part } from '../mark-part.js';
import { hanger } from './hanger.js';

export function ceilingDryingRails({ ceiling = 3.1 } = {}) {
  const g = new THREE.Group(), height = 2.48;
  g.userData.ceilingAttachment = 'drying';
  g.userData.overheadDrying = { height, rails: 2, hangers: 8, ceiling };
  for (const z of [-.245, .245]) {
    const rail = part(g, '不锈钢吊装晾衣杆', 'dryingRail');
    cylinder(rail, MAT.chrome, 0, height, z, .016, 2.20, 'x');
    for (const x of [-.93, .93]) {
      const fixing = part(g, '吊杆及顶面安装座', 'ceilingFixing');
      cylinder(fixing, MAT.steel, x, (ceiling + height) / 2, z, .008, ceiling - height);
      cylinder(fixing, MAT.steel, x, ceiling - .018, z, .047, .022);
      cylinder(fixing, MAT.aluminium, x, height, z, .027, .045, 'x');
    }
    for (const x of [-.72, -.25, .25, .72]) hanger(g, x, height, z);
  }
  return g;
}
