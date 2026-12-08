import * as THREE from 'three';
import { MAT } from './render/materials/palette.js';
import { block } from './render/geometry/mesh-primitives.js';
import { clinicalCollision } from './scene/spatial/mesh-collision.js';
import { component, finishEquipment } from './render/geometry/finish-model.js';
import { cylinder, rounded, tube } from './render/geometry/component-primitives.js';
import { panelMaterial } from './render/screens/equipment-panel.js';
import { screen } from './models/displays/equipment-screen.js';

const trim = new THREE.MeshStandardMaterial({ color: 0x769bb5, roughness: .42 });
const carbon = new THREE.MeshStandardMaterial({ color: 0x333d4a, roughness: .31 });

function imagingTable() {
  const g = new THREE.Group(); g.name = 'DR · 浮动摄影床';
  rounded(g, MAT.darkMetal, 0, .032, 0, .70, .064, 1.29, .024);
  rounded(g, trim, 0, .108, 0, .74, .107, 1.33, .040);
  rounded(g, MAT.plasticWhite, 0, .313, 0, .68, .323, 1.24, .048);
  rounded(g, MAT.plasticGrey, 0, .477, 0, .67, .026, 1.22);
  rounded(g, MAT.plasticWhite, 0, .540, 0, .70, .112, 1.27, .028);

  // The floating top rides on two slides above the detector tray.
  for (const x of [-.274, .274]) {
    block(g, MAT.darkMetal, x, .610, 0, .050, .050, 1.17);
    block(g, MAT.aluminium, x, .642, 0, .066, .023, 1.48);
    for (const z of [-.46, .46]) rounded(g, MAT.plasticGrey, x, .675, z, .106, .067, .24);
  }
  rounded(g, MAT.plasticGrey, 0, .645, 0, .521, .104, .61);
  rounded(g, MAT.plasticWhite, .273, .648, 0, .067, .089, .533, .018);
  rounded(g, MAT.plasticDark, .310, .655, 0, .014, .024, .194, .004);
  rounded(g, MAT.aluminium, 0, .721, 0, .858, .055, 2.20, .018);
  component(rounded(g, carbon, 0, .757, 0, .842, .028, 2.20, .012), 'DR · 碳纤维床板');
  for (const side of [-1, 1]) {
    block(g, MAT.plasticGrey, side * .417, .738, 0, .016, .012, 1.91);
    for (const z of [-1.04, 1.04]) rounded(g, trim, side * .380, .722, z, .093, .047, .12, .014);
  }

  // Low foot controls sit under the table edge, off the surrounding aisle.
  rounded(g, trim, .382, .031, 0, .185, .056, .68, .016);
  for (const z of [-.215, -.073, .073, .215]) {
    rounded(g, MAT.plasticDark, .398, .065, z, .127, .025, .113, .007);
    for (const rib of [-.027, 0, .027]) block(g, MAT.plasticGrey, .407, .079, z + rib, .075, .004, .007);
  }
  cylinder(g, MAT.red, .360, .553, .49, .019, .019, 'x', 16);
  block(g, trim, -.354, .546, .36, .012, .026, .14);
  return g;
}

function uprightDetector() {
  const g = new THREE.Group(); g.name = 'DR · 立式探测器';
  rounded(g, trim, 0, .032, 0, .62, .064, .55, .034);
  rounded(g, MAT.plasticWhite, 0, 1.095, -.094, .232, 2.12, .236, .036);
  rounded(g, trim, 0, 2.10, -.094, .234, .060, .238, .016);
  block(g, MAT.aluminium, 0, 1.079, .027, .102, 1.84, .024);
  for (const x of [-.028, .028]) block(g, MAT.darkMetal, x, 1.080, .041, .012, 1.81, .011);
  rounded(g, MAT.plasticGrey, 0, 1.43, .068, .193, .306, .114);
  rounded(g, MAT.plasticWhite, 0, 1.43, .143, .555, .623, .118, .031);
  block(g, trim, 0, 1.43, .204, .488, .552, .012);
  block(g, MAT.corianBlue, 0, 1.43, .211, .456, .518, .006);
  for (const x of [-.189, .189]) for (const y of [1.208, 1.652]) {
    block(g, trim, x, y, .215, .044, .003, .002);
    block(g, trim, x, y + (y < 1.43 ? .018 : -.018), .215, .003, .038, .002);
  }
  block(g, trim, 0, 1.43, .215, .075, .003, .002);
  block(g, trim, 0, 1.43, .215, .003, .075, .002);

  tube(g, [[-.258, 1.629, .162], [-.311, 1.598, .209], [-.322, 1.429, .224],
    [-.311, 1.263, .209], [-.258, 1.232, .162]], .017, trim);
  // Raised positioning grip above the detector, fixed at both ends to the stand.
  tube(g, [[.099, 1.877, .006], [.236, 1.878, .087], [.317, 1.905, .113],
    [.331, 1.986, .112], [.237, 2.017, .083], [.099, 2.017, .006]], .016, trim);
  tube(g, [[.106, 1.130, .142], [.118, .985, .169], [.139, .832, .120],
    [.103, .788, .024], [.072, .904, .014]], .012, MAT.plasticGrey);
  return g;
}

// Common tube and collimator, mounted on the ceiling yoke or the cart arm.
function tubeHead() {
  const g = new THREE.Group();
  cylinder(g, MAT.plasticWhite, 0, 0, 0, .135, .324, 'x');
  for (const side of [-1, 1]) {
    cylinder(g, MAT.aluminium, side * .164, 0, 0, .111, .022, 'x');
    cylinder(g, MAT.plasticWhite, side * .182, 0, 0, .091, .025, 'x');
  }
  rounded(g, MAT.plasticGrey, 0, -.121, 0, .227, .073, .192);
  rounded(g, MAT.plasticWhite, 0, -.178, 0, .254, .106, .239, .021);
  rounded(g, MAT.darkMetal, 0, -.232, 0, .206, .022, .186, .008);
  block(g, MAT.black, 0, -.245, 0, .149, .008, .131);
  block(g, MAT.yellow, .073, -.166, .121, .043, .027, .004);
  return g;
}

function ceilingTube(ceiling) {
  const g = new THREE.Group(); g.name = 'DR · 吊轨球管';
  g.userData.ceilingAttachment = 'medical';
  const railHeight = ceiling - .105;
  for (const x of [-.66, .66]) {
    for (const z of [-1.42, 0, 1.42]) block(g, MAT.plasticGrey, x, ceiling - .032, z, .170, .064, .18);
    block(g, MAT.aluminium, x, railHeight, 0, .104, .085, 3.04);
    block(g, MAT.darkMetal, x, railHeight - .043, 0, .047, .013, 2.96);
    for (const z of [-1.50, 1.50]) block(g, MAT.plasticGrey, x, railHeight, z, .125, .096, .042);
    rounded(g, MAT.plasticWhite, x, railHeight - .051, 0, .198, .088, .345, .019);
  }
  for (const z of [-.130, .130]) {
    block(g, MAT.aluminium, 0, railHeight - .102, z, 1.53, .071, .111);
    block(g, MAT.darkMetal, 0, railHeight - .136, z, 1.44, .012, .034);
  }
  rounded(g, MAT.plasticGrey, 0, ceiling - .242, 0, .56, .108, .435, .026);
  rounded(g, MAT.plasticWhite, 0, ceiling - .308, 0, .622, .168, .488, .055);
  rounded(g, trim, 0, ceiling - .310, .245, .450, .032, .014, .005);
  cylinder(g, MAT.aluminium, 0, ceiling - .416, 0, .147, .068);
  tube(g, [[-.655, railHeight - .008, -.49], [-.649, railHeight - .161, -.41],
    [-.552, railHeight - .228, -.32], [-.340, railHeight - .233, -.28],
    [-.213, ceiling - .293, -.20]], .017, MAT.plasticGrey);

  const headY = 2.08, outerTop = ceiling - .445, outerBottom = headY + .375;
  rounded(g, MAT.plasticWhite, 0, (outerTop + outerBottom) / 2, 0, .259, outerTop - outerBottom, .236);
  rounded(g, MAT.plasticGrey, 0, outerBottom + .012, 0, .263, .025, .239, .008);
  rounded(g, MAT.plasticWhite, 0, headY + .321, 0, .207, .180, .188);
  rounded(g, MAT.aluminium, 0, headY + .238, 0, .158, .118, .152);

  const head = tubeHead(); head.position.y = headY;
  rounded(head, MAT.plasticWhite, 0, .206, 0, .446, .065, .142);
  for (const x of [-.207, .207]) {
    rounded(head, MAT.plasticWhite, x, .106, 0, .058, .231, .141);
    cylinder(head, MAT.aluminium, x, 0, 0, .080, .062, 'x');
  }
  const controls = new THREE.Group(); controls.position.set(-.106, .010, .148);
  rounded(controls, trim, 0, -.007, -.020, .286, .213, .065, .023);
  screen(controls, 0, .015, .011, .211, .125,
    panelMaterial('DR', ['摄影准备', '床位模式'], { color: '#95d6ed' }), 'DR · 球管触控屏');
  for (const [x, material] of [[-.079, MAT.plasticWhite], [0, MAT.ledGreen], [.079, MAT.plasticWhite]])
    cylinder(controls, material, x, -.078, .017, .011, .014, 'z', 12);
  head.add(controls);
  tube(head, [[.119, .475, -.034], [.219, .411, -.062], [.288, .265, -.096],
    [.313, .114, -.062], [.250, .038, -.017], [.217, .020, 0]], .021, MAT.plasticGrey);
  g.add(head);
  return g;
}

function mobileDr() {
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

export function furnishRadiography(rig, floor) {
  const x = 35.30, z = 2.93;
  // Building 14: keep the southwest sliding door and west viewing window
  // clear. Park the cart in the northwest bay, between the facade piers.
  rig.place(finishEquipment(ceilingTube(floor.ceiling)), x, z);
  for (const [device, deviceX, deviceZ] of [[imagingTable(), x, z], [uprightDetector(), x, 1.38], [mobileDr(), 32.70, 1.49]]) {
    rig.place(finishEquipment(device), deviceX, deviceZ);
    clinicalCollision(rig.collision, device);
    if (!rig.reserve(device.userData.clinicalFootprint, device.name)) throw new Error('DR 设备侵入原门洞：' + device.name);
  }
}
