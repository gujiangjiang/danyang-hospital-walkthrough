import { MAT } from '../../../render/materials/palette.js';
import { finish } from '../../../render/materials/finishes.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { reusableModel } from '../../../render/resources.js';
import { faceplate } from './faceplate.js';

export function networkJack() {
  return reusableModel('wall-network-jack', () => {
    const group = faceplate('RJ45 网络接口', 'network');
    block(group, MAT.blueAccent, 0, -.006, .0105, .039, .030, .003);
    block(group, MAT.black, 0, -.004, .0122, .023, .014, .001);
    block(group, MAT.black, 0, -.013, .0122, .011, .006, .001);
    for (let i = 0; i < 8; i++) block(group, finish.brass, (i - 3.5) * .0022, .0005, .013, .0008, .005, .0007);
    block(group, MAT.plasticGrey, 0, .024, .0098, .027, .007, .001);
    return group;
  });
}
