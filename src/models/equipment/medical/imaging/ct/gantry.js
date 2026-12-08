import * as THREE from 'three';
import { MAT } from '../../../../../render/materials/palette.js';
import { canvasTex } from '../../../../../render/materials/canvas-texture.js';
import { block } from '../../../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded } from '../../../../../render/geometry/component-primitives.js';
import { screen } from '../../../../displays/equipment-screen.js';
import { TURN } from '../../../../../spaces/imaging/ct/assemble.js';
import { touchDisplay } from '../../../../../render/screens/ct-console.js';

const BORE_Y = 1.085;

const BORE_RADIUS = .390;

export const satin = new THREE.MeshStandardMaterial({ color: 0xbac4cb, metalness: .51, roughness: .31 });

const amber = new THREE.MeshStandardMaterial({ color: 0xffc482, emissive: 0xe27833, emissiveIntensity: .29, roughness: .38 });

function lathe(group, material, profile, start = 0, angle = 2 * Math.PI) {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([radius, z]) => new THREE.Vector2(radius, z)),
    96, start, angle), material);
  mesh.position.y = BORE_Y; mesh.rotation.x = TURN; group.add(mesh);
  return mesh;
}

function decal(group, x, y, z, width, height, map) {
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(x, y, z); group.add(mesh);
}

function gantryShell(g) {
  // The round front is set into a wider, asymmetric housing, with a genuine
  // cutout all the way through both cheeks and the lining.
  const shape = new THREE.Shape();
  shape.moveTo(-.927, .090);
  shape.bezierCurveTo(-.985, .135, -1.004, .506, -.993, .827);
  shape.bezierCurveTo(-1.020, 1.366, -.885, 1.748, -.563, 1.951);
  shape.bezierCurveTo(-.366, 2.075, -.194, 2.072, .112, 2.071);
  shape.bezierCurveTo(.539, 2.052, 1.036, 1.958, 1.247, 1.846);
  shape.bezierCurveTo(1.309, 1.691, 1.319, .476, 1.266, .177);
  shape.quadraticCurveTo(.755, .112, .336, .091);
  shape.lineTo(-.927, .090); shape.closePath();
  const opening = new THREE.Path();
  opening.absarc(0, BORE_Y, .444, 0, Math.PI * 2, true); shape.holes.push(opening);
  const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
    depth: .806, bevelSize: .046, bevelThickness: .063, bevelSegments: 4, curveSegments: 28,
  }), MAT.plasticWhite);
  shell.position.z = -.455; g.add(shell);
  rounded(g, satin, .145, .097, -.019, 2.36, .194, .929, .058);

  const shoulder = new THREE.Shape();
  shoulder.moveTo(.024, 2.075);
  shoulder.bezierCurveTo(.514, 2.066, 1.026, 1.981, 1.251, 1.869);
  shoulder.lineTo(1.276, 1.738);
  shoulder.bezierCurveTo(.923, 1.869, .390, 2.001, .024, 2.026);
  shoulder.closePath();
  const cap = new THREE.Mesh(new THREE.ExtrudeGeometry(shoulder, {
    depth: .866, bevelSize: .009, bevelThickness: .014, bevelSegments: 2, curveSegments: 20,
  }), satin);
  cap.position.z = -.450; g.add(cap);

  lathe(g, satin, [[.984, .398], [1.013, .416], [1.033, .439], [1.035, .454]]);
  const rim = [[1.035, .454], [1.030, .469], [1.020, .481], [1.007, .493]];
  const arcStart = .19, arcLength = Math.PI - .29;
  lathe(g, satin, rim, arcStart + arcLength, 2 * Math.PI - arcLength);
  lathe(g, amber, rim, arcStart, arcLength);
  lathe(g, MAT.plasticWhite, [[1.007, .493], [.987, .517], [.950, .536], [.875, .546],
    [.755, .552], [.590, .553], [.504, .547], [.447, .537], [.418, .525], [.400, .510],
    [BORE_RADIUS, .489], [BORE_RADIUS, .473]]);
  lathe(g, satin, [[BORE_RADIUS, .473], [BORE_RADIUS, .230]]);
  lathe(g, MAT.plasticDark, [[BORE_RADIUS, .230], [.391, .190], [.391, .066], [BORE_RADIUS, .025]]);
  lathe(g, MAT.plasticWhite, [[BORE_RADIUS, .025], [BORE_RADIUS, -.387], [.400, -.456],
    [.422, -.492], [.443, -.520], [.479, -.518]]);
}

export function gantry(ceiling) {
  const g = new THREE.Group(); g.name = 'CT · SOMATOM Force 扫描机架';
  g.userData.ceilingAttachment = 'medical';
  gantryShell(g);

  decal(g, 0, 1.865, .560, .345, .105, canvasTex(384, 118, (ctx, w) => {
    ctx.textAlign = 'center'; ctx.font = '700 49px sans-serif'; ctx.fillStyle = '#007e88';
    ctx.fillText('SIEMENS', w * .46, 49);
    ctx.font = '700 41px sans-serif'; ctx.fillStyle = '#df6422'; ctx.fillText('Healthineers', w * .445, 91);
    for (const [x, y] of [[329, 31], [345, 44], [361, 57], [345, 70], [329, 83], [329, 57]]) {
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }));
  rounded(g, MAT.orange, .809, 1.062, .537, .321, .068, .044, .014);
  decal(g, .809, 1.062, .561, .305, .061, canvasTex(384, 76, (ctx, w) => {
    ctx.fillStyle = '#fffaf1'; ctx.font = '700 37px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('SOMATOM Force', w / 2, 51);
  }));

  const display = touchDisplay();
  for (const side of [-1, 1]) {
    const x = side * .707;
    screen(g, x, 1.489, .595, .142, .221, display, `CT · 机架触控屏${side < 0 ? '（左）' : '（右）'}`);
    block(g, MAT.red, x + side * .066, 1.612, .596, .035, .013, .009);
    cylinder(g, satin, x, 1.350, .579, .035, .048, 'z');
    cylinder(g, MAT.ledBlue, x, 1.350, .604, .021, .008, 'z');
    cylinder(g, MAT.black, x, 1.350, .610, .013, .006, 'z', 16);
    rounded(g, MAT.plasticDark, side * .453, BORE_Y + .016, .539, .064, .034, .025, .009);
    for (const y of [1.526, 1.540, 1.554]) for (let i = 0; i < 6; i++)
      block(g, MAT.plasticGrey, side * (.038 + i * .014), y, .542, .006, .006, .010);
  }
  rounded(g, MAT.plasticDark, 0, 1.519, .530, .052, .071, .049, .013);
  cylinder(g, MAT.black, 0, 1.522, .556, .014, .007, 'z', 16);
  rounded(g, MAT.plasticGrey, .677, .167, .425, .233, .110, .038, .016);
  rounded(g, MAT.plasticDark, .677, .141, .447, .180, .033, .010, .003);

  // The positioning camera is centred on the table, separate from the injector.
  cylinder(g, satin, 0, ceiling - .022, 1.44, .111, .044);
  cylinder(g, MAT.plasticWhite, 0, ceiling - .125, 1.44, .040, .189);
  rounded(g, MAT.plasticGrey, 0, ceiling - .243, 1.44, .223, .102, .162, .030);
  rounded(g, MAT.plasticWhite, 0, ceiling - .275, 1.44, .207, .065, .151, .019);
  cylinder(g, MAT.plasticDark, 0, ceiling - .308, 1.44, .031, .016);
  return g;
}
