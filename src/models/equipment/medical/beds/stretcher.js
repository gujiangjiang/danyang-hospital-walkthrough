import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { rounded, cylinder, link, tube } from '../../../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../../../render/geometry/finish-model.js';
import { reusableModel } from '../../../../render/resources.js';

const mattress = new THREE.MeshStandardMaterial({ color: 0x244c98, roughness: .73 });
const piping = new THREE.MeshStandardMaterial({ color: 0x5277b0, roughness: .76 });
const webbing = new THREE.MeshStandardMaterial({ color: 0x1c3260, roughness: .94 });

// Rounded ABS side panel with two open end grips and a central lifting slot.
// The openings are through geometry, so neither side is a printed imitation.
function sideRail(group, x, y) {
  const shape = new THREE.Shape();
  shape.moveTo(-.51, 0); shape.lineTo(.51, 0);
  shape.quadraticCurveTo(.55, 0, .575, .04); shape.lineTo(.67, .205);
  shape.quadraticCurveTo(.71, .29, .61, .29); shape.lineTo(-.61, .29);
  shape.quadraticCurveTo(-.71, .29, -.67, .205); shape.lineTo(-.575, .04);
  shape.quadraticCurveTo(-.55, 0, -.51, 0);
  for (const side of [-1, 1]) {
    const hole = new THREE.Path();
    hole.moveTo(side * .41, .055); hole.lineTo(side * .53, .055);
    hole.quadraticCurveTo(side * .545, .055, side * .558, .08);
    hole.lineTo(side * .63, .217); hole.quadraticCurveTo(side * .644, .25, side * .60, .25);
    hole.lineTo(side * .40, .25); hole.quadraticCurveTo(side * .375, .25, side * .375, .22);
    hole.lineTo(side * .375, .09); hole.quadraticCurveTo(side * .375, .055, side * .41, .055);
    shape.holes.push(hole);
  }
  const grip = new THREE.Path();
  grip.moveTo(-.11, .213); grip.lineTo(.11, .213);
  grip.quadraticCurveTo(.13, .213, .13, .233); grip.quadraticCurveTo(.13, .253, .11, .253);
  grip.lineTo(-.11, .253); grip.quadraticCurveTo(-.13, .253, -.13, .233);
  grip.quadraticCurveTo(-.13, .213, -.11, .213); shape.holes.push(grip);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: .025, steps: 1,
    bevelEnabled: true, bevelSize: .007, bevelThickness: .005, bevelSegments: 2, curveSegments: 6 });
  geometry.translate(0, 0, -.0125); geometry.rotateY(Math.PI / 2);
  const panel = new THREE.Mesh(geometry, MAT.plasticWhite); panel.position.set(x, y, -.10);
  group.add(panel);
  rounded(group, MAT.plasticGrey, x, y + .10, -.10, .041, .115, .54, .012);
}

function pad(group, z, length) {
  rounded(group, mattress, 0, .055, z, .675, .075, length, .028);
  // A fine continuous welt follows each removable cushion, including the back.
  const w = .325, d = length / 2 - .018;
  tube(group, [[-w,.079,z-d+.02],[-w+.02,.079,z-d],[w-.02,.079,z-d],
    [w,.079,z-d+.02],[w,.079,z+d-.02],[w-.02,.079,z+d],
    [-w+.02,.079,z+d],[-w,.079,z+d-.02],[-w,.079,z-d+.02]], .0025, piping);
}

function restraint(group, z) {
  rounded(group, webbing, 0, .099, z, .69, .007, .043, .002);
  rounded(group, MAT.plasticDark, .045, .106, z, .066, .017, .052, .005);
  rounded(group, MAT.aluminium, .045, .116, z, .030, .006, .023, .002);
  for (const side of [-1, 1]) {
    tube(group, [[side*.33,.098,z],[side*.357,.075,z],[side*.36,.01,z],
      [side*.32,-.02,z],[side*.30,.015,z]], .012, webbing);
  }
}

function caster(group, x, z, yaw) {
  const wheel = new THREE.Group(); wheel.position.set(x, 0, z); wheel.rotation.y = yaw;
  cylinder(wheel, MAT.steel, 0, .245, 0, .021, .085);
  rounded(wheel, MAT.plasticWhite, 0, .193, -.006, .095, .062, .10, .02);
  for (const side of [-1, 1]) {
    link(wheel, [side*.034,.197,-.025], [side*.034,.092,.025], .018, .035, MAT.plasticGrey);
    cylinder(wheel, MAT.plasticWhite, side * .028, .09, .025, .075, .011, 'x');
    cylinder(wheel, MAT.steel, side * .036, .09, .025, .012, .008, 'x', 12);
  }
  cylinder(wheel, MAT.rubber, 0, .09, .025, .09, .046, 'x', 28);
  // Curved mudguard and a foot-operated brake sit above the wheel tread.
  const guard = new THREE.Mesh(new THREE.TorusGeometry(.096, .012, 6, 18, Math.PI), MAT.plasticWhite);
  guard.rotation.y = Math.PI / 2; guard.position.set(0, .09, .025); wheel.add(guard);
  rounded(wheel, MAT.plasticDark, 0, .176, .103, .061, .018, .09, .006);
  rounded(wheel, MAT.red, 0, .187, .13, .046, .007, .027, .002);
  group.add(wheel);
}

export function stretcher() {
  return reusableModel('hydraulic-patient-stretcher', () => {
    const g = new THREE.Group(); g.name = '液压患者转运车';
    // Reference: supplied blue-pad hydraulic trolley photos. Fixed preview
    // pose: raised back, far rail up and near rail folded below the mattress.
    rounded(g, MAT.plasticWhite, 0, .315, 0, .68, .17, 1.76, .052);
    rounded(g, MAT.plasticGrey, 0, .403, 0, .50, .026, 1.42, .012);
    for (const side of [-1, 1]) {
      rounded(g, MAT.red, side * .341, .325, 0, .006, .031, 1.35, .002);
      rounded(g, MAT.plasticGrey, side * .29, .252, 0, .064, .045, 1.21, .014);
      // Hydraulic pump / lowering pedals, with transverse non-slip ribs.
      for (const z of [-.16, .13]) {
        link(g, [side*.22,.276,z], [side*.36,.24,z], .018, .023, MAT.steel);
        rounded(g, MAT.rubber, side * .365, .235, z, .092, .026, .10, .008);
        for (const offset of [-.028, 0, .028])
          rounded(g, MAT.plasticGrey, side * .365, .250, z + offset, .064, .004, .005, .001);
      }
    }
    for (const z of [-.53, .53]) {
      cylinder(g, MAT.plasticWhite, 0, .433, z, .102, .065);
      cylinder(g, MAT.steel, 0, .59, z, .045, .30);
      cylinder(g, MAT.plasticDark, 0, .567, z, .058, .255);
      for (let i = 0; i < 10; i++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(.059, .008, 6, 18), MAT.plasticGrey);
        rib.rotation.x = Math.PI / 2; rib.position.set(0, .455 + i * .024, z); g.add(rib);
      }
      rounded(g, MAT.aluminium, 0, .738, z, .23, .043, .18, .012);
    }
    for (const x of [-.27,.27]) rounded(g, MAT.aluminium, x, .743, 0, .045, .056, 1.78, .013);
    rounded(g, MAT.plasticWhite, 0, .785, 0, .765, .065, 1.98, .026);
    // Fixed seat and leg sections with an articulated upper-body section.
    const deck = new THREE.Group(); deck.position.y = .813; g.add(deck);
    pad(deck, -.02, .49); pad(deck, .611, .744); restraint(deck, .18);
    const back = new THREE.Group(); back.position.set(0, .813, -.277); back.rotation.x = .31; g.add(back);
    rounded(back, MAT.plasticWhite, 0, -.005, -.327, .73, .039, .66, .015);
    pad(back, -.327, .645); restraint(back, -.39);
    rounded(back, mattress, 0, .116, -.55, .43, .065, .15, .025);
    tube(back, [[-.325,-.012,-.49],[-.345,.015,-.65],[-.31,.02,-.71],
      [0,.02,-.73],[.31,.02,-.71],[.345,.015,-.65],[.325,-.012,-.49]], .021, MAT.plasticWhite);
    tube(g, [[-.31,.765,.87],[-.34,.785,.96],[-.29,.79,.995],[.29,.79,.995],[.34,.785,.96],[.31,.765,.87]], .019, MAT.plasticWhite);
    // Visible backrest support and hinge barrels under the raised mattress.
    for (const x of [-.20, .20]) {
      link(g, [x,.747,-.62], [x,.94,-.76], .025, .03, MAT.steel);
      cylinder(g, MAT.aluminium, x, .807, -.277, .035, .07, 'x', 16);
    }
    for (const side of [-1, 1]) {
      const railY = side === -1 ? .839 : .465;
      sideRail(g, side * .384, railY);
      for (const z of [-.51,.31]) {
        link(g, [side*.35,.77,z], [side*.384,railY+.06,z], .027, .039, MAT.aluminium);
        cylinder(g, MAT.steel, side*.407, railY+.06, z, .017, .008, 'x', 12);
      }
    }
    for (const x of [-.278,.278]) for (const z of [-.71,.71]) caster(g, x, z, z < 0 ? .12 : -.16);
    return finishEquipment(g);
  });
}
