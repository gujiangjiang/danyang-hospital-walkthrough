import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { wheels } from '../../mobility/caster-base.js';
import { sign } from '../../../signage/framed-sign.js';
import { part } from '../mark-part.js';

export function soiledCart() {
  const g = new THREE.Group();
  g.userData.sealedSoiledCart = { closed: true, casters: 4 };
  wheels(g, .60, .43, .05);
  rounded(g, MAT.steel, 0, .20, 0, .78, .045, .58, .018);
  rounded(g, MAT.plasticGrey, 0, .53, 0, .72, .61, .52, .018);
  const door = part(g, '封闭周转车门', 'soiledCartDoor');
  block(door, MAT.steel, 0, .53, .27, .67, .56, .018);
  tube(door, [[.23, .58, .283], [.23, .58, .31], [.23, .72, .31], [.23, .72, .283]], .010, MAT.darkMetal);
  const lid = part(g, '封闭周转车顶盖', 'soiledCartLid');
  rounded(lid, MAT.steel, 0, .855, 0, .77, .04, .57, .015);
  tube(g, [[-.30, .80, -.31], [-.30, 1.08, -.31], [.30, 1.08, -.31], [.30, .80, -.31]], .016, MAT.chrome);
  sign(g, 0, .44, .283, 0, .45, .115, '污物封闭周转', '', { theme: 'emergency' });
  return g;
}
