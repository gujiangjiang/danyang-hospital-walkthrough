import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { rounded, cylinder, tube } from '../../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { reusableModel } from '../../../render/resources.js';

function backOutline() {
  const shape = new THREE.Shape();
  shape.moveTo(-.155, .035);
  shape.quadraticCurveTo(-.19, .035, -.197, .075);
  shape.lineTo(-.218, .338); shape.quadraticCurveTo(-.224, .402, -.163, .408);
  shape.quadraticCurveTo(0, .425, .163, .408);
  shape.quadraticCurveTo(.224, .402, .218, .338);
  shape.lineTo(.197, .075); shape.quadraticCurveTo(.19, .035, .155, .035);
  shape.quadraticCurveTo(0, .014, -.155, .035);
  return shape;
}

export function sideChair({ color = MAT.fabricTeal } = {}) {
  return reusableModel(`upholstered-side-chair:${color.uuid}`, () => {
    const g = new THREE.Group(); g.name = '软包患者椅';
    // Compact armless consultation chair: retain the original seat height and
    // footprint while adding a rounded front edge and a slightly reclined back.
    rounded(g, MAT.plasticDark, 0, .411, .006, .445, .026, .425, .012);
    rounded(g, color, 0, .444, .010, .46, .074, .44, .032);
    tube(g, [[-.216,.46,-.17],[-.19,.46,-.198],[0,.46,-.198],[.19,.46,-.198],[.216,.46,-.17],
      [.216,.46,0],[.216,.46,.18],[.19,.46,.208],[0,.46,.208],[-.19,.46,.208],
      [-.216,.46,.18],[-.216,.46,0],[-.216,.46,-.17]], .002, color);

    const back = new THREE.Group(); back.position.set(0, .455, -.15); back.rotation.x = -.08;
    const outline = backOutline();
    const shellGeometry = new THREE.ExtrudeGeometry(outline, { depth: .015, steps: 1,
      bevelEnabled: true, bevelSize: .008, bevelThickness: .006, bevelSegments: 2, curveSegments: 8 });
    shellGeometry.translate(0, 0, -.030);
    back.add(new THREE.Mesh(shellGeometry, MAT.plasticDark));
    const upholstery = new THREE.ExtrudeGeometry(outline, { depth: .027, steps: 1,
      bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 3, curveSegments: 8 });
    upholstery.translate(0, 0, -.011);
    back.add(new THREE.Mesh(upholstery, color));
    // Subtle lumbar roll, piping and the shell edge give the front and rear
    // distinct profiles without adding arms into the patient approach space.
    rounded(back, color, 0, .123, .023, .32, .125, .031, .014);
    const seam = new THREE.CatmullRomCurve3(outline.getPoints(6).map(p => new THREE.Vector3(p.x, p.y, .029)), true);
    back.add(new THREE.Mesh(new THREE.TubeGeometry(seam, 64, .0018, 6, true), color));
    g.add(back);

    for (const side of [-1, 1]) {
      tube(g, [[side*.181,.399,.155],[side*.181,.399,-.15],
        [side*.181,.50,-.179],[side*.181,.75,-.207]], .012, MAT.darkMetal);
      for (const end of [-1, 1]) {
        const from = new THREE.Vector3(side*.204,.023,end*.190);
        const to = new THREE.Vector3(side*.181,.409,end*.152);
        const leg = cylinder(g, MAT.darkMetal, 0, 0, 0, .013, from.distanceTo(to), 'y', 12);
        leg.position.copy(from).add(to).multiplyScalar(.5);
        leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
        cylinder(g, MAT.rubber, side*.204, .014, end*.190, .018, .028, 'y', 12);
        cylinder(g, MAT.aluminium, side*.204, .030, end*.190, .014, .005, 'y', 12);
      }
    }
    for (const z of [-.14,.145]) cylinder(g, MAT.darkMetal, 0, .397, z, .011, .362, 'x', 12);
    return finishEquipment(g);
  });
}
