import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { component } from '../../../../render/geometry/finish-model.js';
import { cylinder, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { panelMaterial } from '../../../../render/screens/equipment-panel.js';
import { screen } from '../../../displays/equipment-screen.js';
import { wheels } from '../../mobility/caster-base.js';

export function mobileCArm() {
  const g = new THREE.Group();
  rounded(g, MAT.plasticGrey, -.10, .155, 0, 1.60, .13, .63, .060);
  rounded(g, MAT.plasticWhite, -.22, .248, 0, 1.32, .14, .56, .050);
  const casters = new THREE.Group();
  casters.position.x = -.10; casters.rotation.y = Math.PI / 2;
  wheels(casters, .49, 1.28, .055);
  g.add(casters);

  rounded(g, MAT.plasticWhite, -.64, .65, 0, .48, .76, .54, .068);
  rounded(g, MAT.aluminium, -.59, 1.022, 0, .30, .33, .31, .035);
  rounded(g, MAT.plasticGrey, -.44, 1.08, 0, .27, .34, .29, .032);
  for (const z of [-.21, .21]) tube(g, [[-.79, .79, z], [-.887, .80, z],
    [-.887, .98, z], [-.78, .99, z]], .019, MAT.steel);
  const console = new THREE.Group();
  console.position.set(-.65, 1.12, .215); console.rotation.x = -.22;
  rounded(console, MAT.plasticWhite, 0, -.02, 0, .32, .27, .22, .035);
  screen(console, 0, .032, .108, .25, .142,
    panelMaterial('移动 C 臂', ['设备待机']), '移动C臂 · 待机控制屏');
  for (const [x, material] of [[-.081, MAT.greenAccent], [0, MAT.plasticGrey], [.081, MAT.plasticGrey]])
    cylinder(console, material, x, -.083, .111, .014, .014, 'z', 16);
  g.add(console);

  const centreX = .19, centreY = 1.08, radius = .60;
  const start = THREE.MathUtils.degToRad(53), end = 2 * Math.PI - start;
  const arc = (outer, inner) => {
    const shape = new THREE.Shape();
    shape.absarc(centreX, centreY, outer, start, end, false);
    shape.absarc(centreX, centreY, inner, end, start, true);
    shape.closePath();
    return shape;
  };
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(arc(radius + .087, radius - .087), {
    depth: .205, curveSegments: 32, bevelSize: .013, bevelThickness: .013, bevelSegments: 2,
  }), MAT.plasticWhite);
  frame.position.z = -.1025;
  g.add(component(frame, '移动C臂 · 连续弧形机架'));
  const guide = new THREE.Mesh(new THREE.ShapeGeometry(arc(radius + .021, radius - .021), 32), MAT.plasticGrey);
  guide.position.z = .116; g.add(guide);

  const headX = .61;
  const upper = centreY + radius * Math.sin(start), lower = centreY - radius * Math.sin(start);
  component(rounded(g, MAT.plasticWhite, headX, upper, 0, .33, .148, .38, .035), '移动C臂 · 平板探测器');
  rounded(g, MAT.plasticDark, headX, upper - .077, 0, .274, .013, .315, .008);
  component(cylinder(g, MAT.plasticWhite, headX, lower, 0, .155, .205), '移动C臂 · X 射线球管');
  cylinder(g, MAT.plasticDark, headX, lower + .103, 0, .098, .022);
  block(g, MAT.blueAccent, headX, upper + .01, .19, .15, .022, .009);
  return g;
}
