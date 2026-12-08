import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { finish } from '../../../../render/materials/finishes.js';
import { block, pane } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../../../render/geometry/finish-model.js';
import { signMaterial } from '../../../../render/screens/label-texture.js';
import { reusableModel } from '../../../../render/resources.js';
import { clearTube } from './iv-bag.js';

function compressorNebulizer() {
  return reusableModel('compressor-nebulizer', () => {
    const root = new THREE.Group();
    for (const x of [-.102, .102]) for (const z of [-.073, .073])
      cylinder(root, MAT.rubber, x, .007, z, .015, .014);
    rounded(root, MAT.plasticWhite, 0, .079, 0, .265, .134, .205, .026);
    rounded(root, MAT.blueAccent, 0, .085, .101, .222, .074, .014, .010);
    for (const x of [-.076, -.061, -.046, -.031, -.016])
      block(root, MAT.plasticDark, x, .083, .109, .006, .031, .003);
    cylinder(root, MAT.plasticWhite, .038, .088, .112, .015, .010, 'z');
    cylinder(root, MAT.ledGreen, .066, .099, .111, .004, .004, 'z');
    cylinder(root, MAT.plasticGrey, .082, .067, .114, .008, .013, 'z');
    // The cup stands in a shallow holder; its hose is parked on the worktop.
    cylinder(root, MAT.corianBlue, .213, .009, .091, .064, .018);
    cylinder(root, MAT.glass, .213, .047, .091, .029, .059);
    cylinder(root, MAT.plasticWhite, .213, .078, .091, .032, .015);
    rounded(root, MAT.glassFrost, .239, .053, -.006, .090, .082, .087, .026);
    tube(root, [[.082, .067, .122], [.087, .020, .174], [.175, .010, .185], [.221, .012, .153],
      [.219, .023, .120], [.213, .038, .105]], .006, clearTube);
    return finishEquipment(root);
  });
}

export function nebulizerCounter(width, depth, bays) {
  const root = new THREE.Group(), back = -depth / 2, top = .76;
  root.name = '儿童输液 · 雾化台';
  root.userData.nebulizerCounter = true;
  rounded(root, MAT.corian, 0, top - .025, 0, width, .05, depth, .020);
  rounded(root, MAT.corianBlue, 0, top + .078, back + .025, width - .015, .156, .05, .014);
  block(root, finish.teal, 0, top - .056, depth / 2 - .012, width - .08, .013, .02);
  // End cheeks and a rear intermediate support leave four open knee bays.
  for (const x of [-width / 2 + .055, width / 2 - .055]) {
    rounded(root, MAT.laminate, x, .354, -.028, .061, .708, depth - .096, .015);
    block(root, MAT.steel, x, .028, -.028, .064, .056, depth - .095);
  }
  const middle = (bays[1] + bays[2]) / 2;
  rounded(root, MAT.laminate, middle, .354, back + .133, .065, .708, .25, .015);
  for (const [index, x] of bays.entries()) {
    const unit = compressorNebulizer();
    unit.name = `雾化设备 · ${index + 1} 号位`;
    unit.userData.nebulizerBay = index + 1;
    unit.position.set(x - .035, top, -.068);
    root.add(unit);
    pane(root, signMaterial(String(index + 1).padStart(2, '0'), '', { w: 160, h: 90 }),
      x - .235, .864, back + .051, .105, .061);
    rounded(root, MAT.plasticWhite, x + .251, .861, back + .055, .087, .072, .012, .008);
    for (const dx of [-.015, .015]) block(root, MAT.plasticDark, x + .251 + dx, .857, back + .062, .007, .014, .002);
  }
  return finishEquipment(root);
}
