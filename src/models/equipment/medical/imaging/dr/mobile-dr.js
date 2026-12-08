import * as THREE from 'three';
import { MAT } from '../../../../../render/materials/palette.js';
import { block } from '../../../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded, tube } from '../../../../../render/geometry/component-primitives.js';
import { panelMaterial } from '../../../../../render/screens/equipment-panel.js';
import { screen } from '../../../../displays/equipment-screen.js';
import { trim } from './materials.js';
import { tubeHead } from './tube-head.js';

export function mobileDr() {
  const g = new THREE.Group(); g.name = 'DR · 备用移动 DR';
  // Molded cart sides turn up around the two large drive wheels.
  const profile = new THREE.Shape();
  profile.moveTo(-.685, .18);
  profile.quadraticCurveTo(-.764, .25, -.749, .43);
  profile.lineTo(-.676, .718);
  profile.quadraticCurveTo(-.630, .877, -.490, .896);
  profile.lineTo(-.216, .935);
  profile.quadraticCurveTo(.023, .976, .094, .778);
  profile.lineTo(.177, .366);
  profile.quadraticCurveTo(.213, .184, .086, .18);
  profile.lineTo(-.137, .18);
  profile.quadraticCurveTo(-.112, .446, -.365, .452);
  profile.quadraticCurveTo(-.621, .443, -.601, .18);
  profile.closePath();
  const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(profile,
    { depth: .540, bevelSize: .023, bevelThickness: .023, bevelSegments: 3, curveSegments: 8 }), MAT.plasticWhite);
  shell.position.z = -.270;
  g.add(shell);
  rounded(g, MAT.plasticGrey, .040, .183, 0, 1.18, .159, .457, .048);
  rounded(g, MAT.plasticWhite, .303, .257, 0, .623, .126, .572, .040);
  rounded(g, trim, .333, .263, 0, .580, .047, .607, .015);

  for (const side of [-1, 1]) {
    const z = side * .287;
    cylinder(g, MAT.rubber, -.368, .205, z, .205, .101, 'z');
    cylinder(g, MAT.plasticWhite, -.368, .205, side * .343, .157, .026, 'z');
    cylinder(g, MAT.plasticGrey, -.368, .205, side * .363, .069, .018, 'z');
    for (const [dx, dy] of [[-.091, 0], [.091, 0], [0, -.091], [0, .091]])
      cylinder(g, MAT.aluminium, -.368 + dx, .205 + dy, side * .357, .012, .010, 'z', 12);

    cylinder(g, MAT.rubber, .468, .074, side * .234, .074, .049, 'z', 20);
    cylinder(g, MAT.aluminium, .468, .074, side * .253, .050, .020, 'z', 20);
    rounded(g, MAT.plasticGrey, .466, .152, side * .265, .061, .111, .032, .010);
    cylinder(g, MAT.darkMetal, .468, .074, side * .280, .017, .017, 'z', 12);
    block(g, trim, -.336, .709, side * .295, .315, .043, .012);
    for (const y of [.546, .570, .594, .618]) block(g, MAT.plasticGrey, -.135, y, side * .295, .123, .011, .010);
  }

  const dock = new THREE.Group(); dock.position.set(-.709, .516, 0); dock.rotation.z = -.19;
  rounded(dock, MAT.plasticGrey, -.034, -.035, 0, .141, .382, .445, .037);
  rounded(dock, MAT.plasticDark, -.095, .028, 0, .041, .214, .373, .013);
  rounded(dock, MAT.plasticWhite, -.109, .104, 0, .038, .190, .333, .012);
  rounded(dock, trim, -.118, -.060, 0, .045, .137, .411, .014);
  g.add(dock);

  tube(g, [[-.535, .825, -.222], [-.656, .998, -.251], [-.784, 1.071, -.205],
    [-.803, 1.080, 0], [-.784, 1.071, .205], [-.656, .998, .251], [-.535, .825, .222]], .023, trim);
  const console = new THREE.Group();
  console.position.set(-.375, .953, .015); console.rotation.x = -1.065;
  rounded(console, MAT.plasticWhite, 0, 0, 0, .506, .346, .081, .038);
  screen(console, -.027, 0, .042, .336, .231,
    panelMaterial('移动 DR', ['备用 · 待机', '探测器已收纳'], { color: '#91d1ea' }), '移动 DR · 待机屏');
  cylinder(console, MAT.yellow, .198, .084, .043, .027, .017, 'z', 16);
  cylinder(console, MAT.red, .198, .084, .057, .019, .023, 'z', 16);
  g.add(console);

  cylinder(g, MAT.aluminium, .228, .321, 0, .137, .041);
  rounded(g, MAT.plasticWhite, .228, 1.041, 0, .205, 1.44, .218, .038);
  block(g, MAT.aluminium, .334, 1.185, 0, .015, .994, .102);
  block(g, trim, .229, 1.272, .112, .058, .818, .013);
  rounded(g, MAT.plasticGrey, .243, 1.49, 0, .244, .209, .257, .030);
  rounded(g, MAT.plasticWhite, .416, 1.49, 0, .360, .170, .187, .038);
  rounded(g, MAT.plasticGrey, .634, 1.49, 0, .254, .123, .147, .020);
  rounded(g, MAT.aluminium, .783, 1.49, 0, .160, .091, .116, .019);
  cylinder(g, trim, .842, 1.446, 0, .066, .179, 'z');
  const head = tubeHead(); head.position.set(.853, 1.376, 0); head.rotation.z = .72; head.scale.setScalar(.77);
  g.add(head);
  tube(g, [[.264, 1.463, .134], [.341, 1.289, .144], [.463, 1.201, .137],
    [.663, 1.226, .117], [.797, 1.354, .099], [.849, 1.404, .080]], .018, MAT.plasticGrey);
  return g;
}
