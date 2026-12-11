import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { SKIRTING_HEIGHT } from '../../data/finish-dimensions.js';
import { cylinder, rounded, tube } from '../../render/geometry/component-primitives.js';
import { prism } from '../../render/geometry/mesh-primitives.js';
import { component, finishEquipment } from '../../render/geometry/finish-model.js';
import { signMaterial } from '../../render/screens/label-texture.js';
import { rectangle } from '../../scene/spatial/polygons.js';
import { washBowl } from './wash-bowl.js';

export const CLINICAL_WASH_CABINET_SIZE = [.82, .61];

export function clinicalWashCabinet() {
  const g = new THREE.Group();
  g.userData.treatmentFurniture = 'wash-cabinet';
  const body = new THREE.Group();
  rounded(body, MAT.aluminium, 0, SKIRTING_HEIGHT / 2, -.012, .760, SKIRTING_HEIGHT, .480, .006);
  const bottom = SKIRTING_HEIGHT, top = .908;
  for (const x of [-.392, .392]) rounded(body, MAT.laminate, x, (bottom + top) / 2, -.008, .024, top - bottom, .524, .005);
  rounded(body, MAT.laminate, 0, .124, -.008, .760, .038, .524, .006);
  rounded(body, MAT.laminate, 0, .510, -.260, .760, .790, .024, .004);
  for (const x of [-.196, .196]) {
    rounded(body, MAT.corianBlue, x, .507, .251, .380, .784, .022, .006);
    for (const y of [.606, .714]) cylinder(body, MAT.aluminium, x < 0 ? -.052 : .052, y, .276, .009, .030, 'z', 12);
    rounded(body, MAT.aluminium, x < 0 ? -.052 : .052, .660, .294, .018, .138, .016, .005);
  }
  // Cut the worktop around the basin so the bowl stays visibly hollow.
  const hole = Array.from({ length: 48 }, (_, i) => {
    const a = i / 48 * Math.PI * 2;
    return [Math.cos(a) * .184, .025 + Math.sin(a) * .151];
  });
  prism(body, [rectangle(0, 0, .82, .55), hole], .908, .938, MAT.corian);
  washBowl(body, 0, .910, .025, .20);
  g.add(component(body, '落地双门柜与开孔陶瓷洗手盆', 'treatmentPart'));

  const splash = new THREE.Group();
  // One continuous matte backboard meets both worktop and wall. No mirror
  // or detached upper panel is installed in this clinical handwashing area.
  rounded(splash, MAT.corian, 0, 1.188, -.261, .816, .500, .028, .005);
  cylinder(splash, MAT.chrome, 0, .948, -.199, .025, .020);
  tube(splash, [[0, .950, -.199], [0, 1.145, -.199], [0, 1.193, -.125],
    [0, 1.163, -.024], [0, 1.123, -.016]], .012, MAT.chrome);
  cylinder(splash, MAT.darkMetal, 0, 1.117, -.016, .011, .009);
  rounded(splash, MAT.plasticDark, 0, .996, -.185, .016, .022, .007, .002);
  const title = new THREE.Mesh(new THREE.PlaneGeometry(.326, .050), signMaterial('感应洗手 · 七步洗手法', '', {
    w: 1024, h: 160, fg: '#285e6a', align: 'center', accent: '#285e6a',
  }));
  title.position.set(0, 1.384, -.246); splash.add(title);
  g.add(component(splash, '连续挡水背板与感应龙头', 'treatmentPart'));

  const hygiene = new THREE.Group();
  rounded(hygiene, MAT.plasticWhite, -.277, 1.216, -.206, .116, .205, .090, .015);
  rounded(hygiene, MAT.corianBlue, -.277, 1.213, -.159, .037, .106, .004, .004);
  rounded(hygiene, MAT.plasticGrey, -.277, 1.116, -.192, .047, .012, .050, .003);
  cylinder(hygiene, MAT.plasticDark, -.277, 1.105, -.176, .008, .012);
  rounded(hygiene, MAT.plasticWhite, .268, 1.223, -.205, .191, .190, .094, .012);
  rounded(hygiene, MAT.plasticDark, .268, 1.132, -.193, .143, .012, .038, .003);
  rounded(hygiene, MAT.bedSheet, .268, 1.106, -.177, .123, .052, .006, .001);
  for (const [x, title] of [[-.277, '皂液'], [.268, '擦手纸']]) {
    const label = new THREE.Mesh(new THREE.PlaneGeometry(.078, .029), signMaterial(title, '', {
      w: 256, h: 96, fg: '#285e6a', align: 'center', accent: '#285e6a',
    }));
    label.position.set(x, 1.281, -.156); hygiene.add(label);
  }
  g.add(component(hygiene, '背板固定皂液器与擦手纸盒', 'treatmentPart'));
  return finishEquipment(g);
}
