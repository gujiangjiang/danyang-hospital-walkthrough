import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { criticalCareBed } from './critical-care-bed.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, link, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { reusableModel } from '../../../../render/resources.js';

const enamel = new THREE.MeshStandardMaterial({ color: 0xe4e1d5, roughness: .55, metalness: .12 });
const blue = new THREE.MeshStandardMaterial({ color: 0x4c9acf, roughness: .50 });

function roundedRect(path, x, y, width, height, radius) {
  const l = x - width / 2, r = x + width / 2, b = y - height / 2, t = y + height / 2;
  path.moveTo(l + radius, b);
  path.lineTo(r - radius, b); path.quadraticCurveTo(r, b, r, b + radius);
  path.lineTo(r, t - radius); path.quadraticCurveTo(r, t, r - radius, t);
  path.lineTo(l + radius, t); path.quadraticCurveTo(l, t, l, t - radius);
  path.lineTo(l, b + radius); path.quadraticCurveTo(l, b, l + radius, b);
  path.closePath();
  return path;
}

function addEndBoard(bed, head) {
  const group = new THREE.Group();
  const height = head ? .482 : .412, z = head ? -1.043 : 1.043;
  group.position.set(0, .514 + height / 2, z);
  const outline = roundedRect(new THREE.Shape(), 0, 0, .95, height, .069);
  outline.holes.push(roundedRect(new THREE.Path(), 0, height / 2 - .059, .338, .055, .021));
  for (const x of [-.354, .354]) {
    outline.holes.push(roundedRect(new THREE.Path(), x, height / 2 - .106, .122, .122, .028));
  }
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: .040, steps: 1, bevelSize: .008,
    bevelThickness: .008, bevelSegments: 2, curveSegments: 6 });
  geometry.translate(0, 0, -.020);
  group.add(new THREE.Mesh(geometry, MAT.plasticWhite));
  for (const face of [-.027, .027]) {
    rounded(group, blue, 0, -.065, face, .766, .150, .011, .005);
  }
  for (const x of [-.449, .449]) {
    const postX = x * .90;
    rounded(group, enamel, postX, -height / 2 - .026, 0, .040, .110, .050, .010);
    block(group, enamel, (postX + Math.sign(x) * .380) / 2, -height / 2 - .062,
      -Math.sign(z) * .090, .071, .047, .222);
    rounded(group, blue, x, -height / 2 - .004, 0, .114, .102, .058, .022);
    for (const y of [-.026, 0, .026]) {
      block(group, MAT.blueAccent, x, -height / 2 - .004 + y, Math.sign(z) * .029, .068, .003, .003);
    }
  }
  if (!head) rounded(group, MAT.plasticGrey, 0, .052, .029, .093, .041, .009, .003);
  bed.add(component(group, head ? '床头板' : '床尾板', 'hospitalBedEnd'));
}

function addDeck(bed, z, y, length, pitch) {
  const outline = roundedRect(new THREE.Shape(), 0, 0, .93, length, .034);
  const rows = Math.floor(length / .13);
  for (let row = 0; row < rows; row++) {
    const at = (row - (rows - 1) / 2) * .13;
    for (const x of [-.440, -.27, -.09, .09, .27, .440]) {
      outline.holes.push(roundedRect(new THREE.Path(), x, at, .019, .073, .009));
    }
  }
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: .018, bevelEnabled: false, curveSegments: 3 });
  geometry.rotateX(-Math.PI / 2).translate(0, -.009, 0);
  const plate = new THREE.Mesh(geometry, enamel);
  plate.position.set(0, y, z);
  plate.rotation.x = pitch;
  bed.add(component(plate, '分段开槽床板', 'hospitalBedDeck'));
}

function addUndercarriage(bed) {
  for (const x of [-.380, .380]) {
    rounded(bed, enamel, x, .198, 0, .055, .060, 1.65, .015);
    rounded(bed, enamel, x, .453, 0, .042, .048, 1.89, .012);
    for (const side of [-1, 1]) {
      const hinge = x + side * .021, pin = hinge + Math.sign(x) * .015;
      link(bed, [hinge, .221, side * .62], [hinge, .442, -side * .19], .031, .033, MAT.aluminium);
      cylinder(bed, MAT.plasticGrey, pin, .230, side * .62, .018, .013, 'x', 12);
      cylinder(bed, MAT.plasticGrey, pin, .426, -side * .19, .018, .013, 'x', 12);
    }
    cylinder(bed, MAT.chrome, x, .390, 0, .019, .093, 'x', 16);
    for (const z of [-.767, .767]) {
      const caster = new THREE.Group();
      caster.position.set(x, 0, z);
      cylinder(caster, MAT.steel, 0, .157, 0, .020, .061, 'y', 16);
      for (const fork of [-.027, .027]) {
        rounded(caster, MAT.plasticGrey, fork, .096, .015, .014, .083, .072, .006);
      }
      cylinder(caster, MAT.rubber, 0, .063, .020, .063, .037, 'x', 24);
      for (const hub of [-.019, .019]) cylinder(caster, MAT.plasticWhite, hub, .063, .020, .034, .008, 'x', 16);
      cylinder(caster, MAT.darkMetal, 0, .063, .020, .010, .072, 'x', 12);
      if (z > 0) rounded(caster, MAT.plasticDark, 0, .119, .057, .068, .019, .045, .006);
      bed.add(component(caster, '医用转向脚轮', 'hospitalCaster'));
    }
  }
  for (const z of [-.68, .68]) block(bed, enamel, 0, .200, z, .75, .054, .064);
  for (const z of [-.87, -.19, .21, .87]) block(bed, enamel, 0, .470, z, .80, .045, .047);
  // The manual slide screws remain visible under the open frame.
  link(bed, [-.13, .237, -.52], [-.13, .426, .40], .048, .048, enamel);
  link(bed, [.15, .245, .62], [.15, .444, -.35], .029, .029, MAT.chrome);
  for (const x of [-.213, .213]) {
    const outward = Math.sign(x) * .080;
    cylinder(bed, MAT.darkMetal, x, .423, .929, .029, .046, 'z', 16);
    tube(bed, [[x, .423, .94], [x, .423, 1.008], [x, .408, 1.024],
      [x, .337, 1.024], [x + outward, .323, 1.024]], .010, MAT.steel);
    cylinder(bed, MAT.plasticDark, x + outward * .94, .323, 1.035, .014, .066, 'x', 14);
  }
}

function addSideRails(bed) {
  for (const side of [-1, 1]) {
    const guard = new THREE.Group();
    guard.position.x = side * .477;
    rounded(guard, MAT.aluminium, 0, .856, 0, .045, .029, 1.54, .011);
    rounded(guard, enamel, 0, .548, .036, .045, .036, 1.55, .010);
    for (const z of [-.68, -.407, -.134, .139, .412, .685]) {
      link(guard, [0, .556, z + .082], [0, .836, z], .019, .019, MAT.steel);
      cylinder(guard, MAT.darkMetal, 0, .560, z + .082, .015, .043, 'x', 12);
      cylinder(guard, MAT.plasticGrey, 0, .830, z, .015, .037, 'x', 12);
    }
    rounded(guard, MAT.plasticGrey, 0, .831, .720, .050, .051, .097, .012);
    rounded(guard, MAT.red, side * .023, .813, .714, .011, .022, .038, .004);
    bed.add(component(guard, '联杆折叠护栏', 'hospitalBedRail'));
  }
}

function buildHospitalBed(blanket) {
  const bed = new THREE.Group();
  bed.name = '普通手摇病床';
  addUndercarriage(bed);
  addDeck(bed, -.582, .551, .80, .127);
  addDeck(bed, .010, .506, .371, 0);
  addDeck(bed, .585, .506, .761, 0);

  rounded(bed, MAT.bedSheet, 0, .622, -.580, .858, .119, .796, .035).rotation.x = .127;
  rounded(bed, MAT.bedSheet, 0, .577, .386, .858, .119, 1.171, .035);
  rounded(bed, MAT.bedSheet, 0, .755, -.758, .478, .090, .292, .029).rotation.x = .127;
  if (blanket) {
    rounded(bed, MAT.blanket, 0, .648, .365, .886, .066, 1.187, .022);
    rounded(bed, MAT.bedSheet, 0, .675, -.188, .875, .028, .142, .009);
    for (const side of [-1, 1]) rounded(bed, MAT.blanket, side * .433, .623, .35, .022, .056, 1.10, .007);
  }
  addEndBoard(bed, true);
  addEndBoard(bed, false);
  addSideRails(bed);
  return finishEquipment(bed);
}

export function hospitalBed({ icu = false, blanket = true } = {}) {
  return icu ? criticalCareBed() : reusableModel(`hospital-bed:${blanket}`, () => buildHospitalBed(blanket));
}
