import * as THREE from 'three';
import { MAT } from './render/materials/palette.js';
import { canvasTex } from './render/materials/canvas-texture.js';
import { block } from './render/geometry/mesh-primitives.js';
import { clinicalCollision } from './scene/spatial/mesh-collision.js';
import { component, finishEquipment } from './render/geometry/finish-model.js';
import { cylinder, rounded, tube } from './render/geometry/component-primitives.js';
import { screen } from './models/displays/equipment-screen.js';
import { contrastInjector } from './contrast-injector.js';

const BORE_Y = 1.085;
const BORE_RADIUS = .390;
const TURN = Math.PI / 2;
const satin = new THREE.MeshStandardMaterial({ color: 0xbac4cb, metalness: .51, roughness: .31 });
const amber = new THREE.MeshStandardMaterial({ color: 0xffc482, emissive: 0xe27833, emissiveIntensity: .29, roughness: .38 });
const pad = new THREE.MeshStandardMaterial({ color: 0x647986, roughness: .60 });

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

function touchDisplay() {
  const map = canvasTex(256, 368, (g, w, h) => {
    g.fillStyle = '#eef4f6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b3d54'; g.fillRect(0, 0, w, 48);
    g.fillStyle = '#f1f6f7'; g.font = '600 17px sans-serif'; g.fillText('SOMATOM', 13, 31);
    g.fillStyle = '#c3d5dd'; g.fillRect(21, 68, 116, 244);
    g.fillStyle = '#e2ebee'; g.fillRect(28, 80, 102, 220);
    g.fillStyle = '#93aab3'; g.beginPath(); g.arc(79, 112, 13, 0, Math.PI * 2); g.fill();
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#93aab3'; g.lineWidth = 23;
    g.beginPath(); g.moveTo(79, 143); g.lineTo(79, 202); g.stroke();
    g.lineWidth = 12;
    for (const side of [-1, 1]) {
      g.beginPath(); g.moveTo(79, 149); g.lineTo(79 + side * 24, 195); g.stroke();
      g.beginPath(); g.moveTo(79, 200); g.lineTo(79 + side * 11, 267); g.stroke();
    }
    g.strokeStyle = '#37a3a2'; g.lineWidth = 3; g.strokeRect(44, 148, 69, 53);
    for (const y of [84, 126, 168, 210, 252]) {
      g.fillStyle = '#d6e3e7'; g.fillRect(151, y, 90, 28);
      g.fillStyle = '#93aeb8'; g.fillRect(160, y + 11, 47, 6);
    }
    g.fillStyle = '#32877c'; g.fillRect(13, 327, 230, 28);
    g.fillStyle = '#ffffff'; g.fillText('POSITIONING', 22, 347);
  });
  return new THREE.MeshBasicMaterial({ map, toneMapped: false });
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

function gantry(ceiling) {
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

function deckLayer(group, shape, material, y, depth, widthScale = 1) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: .009, bevelThickness: .009, bevelSegments: 3, curveSegments: 20,
  });
  geometry.rotateX(TURN); geometry.translate(0, y, 0);
  const mesh = new THREE.Mesh(geometry, material); mesh.scale.x = widthScale; group.add(mesh);
  return mesh;
}

function table() {
  const g = new THREE.Group(); g.name = 'CT · 升降检查床';
  rounded(g, MAT.darkMetal, 0, .034, 1.923, .667, .068, 1.674, .021);
  rounded(g, satin, 0, .074, 1.932, .712, .086, 1.714, .025);
  rounded(g, MAT.plasticWhite, 0, .131, 1.948, .713, .067, 1.667, .022);
  for (const [y, height, width, length] of [[.222, .127, .636, 1.256], [.355, .147, .594, 1.185],
    [.492, .136, .553, 1.086], [.622, .139, .518, .996], [.730, .091, .470, .941]]) {
    rounded(g, MAT.plasticWhite, 0, y, 1.940, width, height, length, .043);
    rounded(g, MAT.plasticGrey, 0, y - height / 2 + .004, 1.940, width - .027, .018, length - .026, .005);
  }

  const cradle = new THREE.Shape();
  cradle.moveTo(-.260, .565);
  cradle.quadraticCurveTo(-.324, .740, -.336, 1.115);
  cradle.lineTo(-.357, 2.780);
  cradle.bezierCurveTo(-.360, 3.016, -.293, 3.258, 0, 3.292);
  cradle.bezierCurveTo(.293, 3.258, .360, 3.016, .357, 2.780);
  cradle.lineTo(.336, 1.115);
  cradle.quadraticCurveTo(.324, .740, .260, .565);
  cradle.quadraticCurveTo(0, .532, -.260, .565); cradle.closePath();
  deckLayer(g, cradle, MAT.plasticWhite, .836, .071, .96);
  deckLayer(g, cradle, satin, .867, .029);
  deckLayer(g, cradle, MAT.plasticWhite, .911, .042, .989);

  const mattress = new THREE.Shape();
  mattress.moveTo(-.175, .488);
  mattress.quadraticCurveTo(0, .466, .175, .488);
  mattress.quadraticCurveTo(.225, .555, .239, .741);
  mattress.lineTo(.259, 2.640);
  mattress.quadraticCurveTo(.255, 2.950, 0, 3.077);
  mattress.quadraticCurveTo(-.255, 2.950, -.259, 2.640);
  mattress.lineTo(-.239, .741);
  mattress.quadraticCurveTo(-.225, .555, -.175, .488); mattress.closePath();
  component(deckLayer(g, mattress, pad, .937, .028), 'CT · 碳纤维承托床板');

  rounded(g, MAT.plasticGrey, 0, .959, .706, .410, .063, .275, .020);
  rounded(g, MAT.corianBlue, 0, .989, .706, .364, .030, .233, .009);
  tube(g, [[-.215, .924, 3.073], [-.183, .979, 3.146], [-.098, 1.006, 3.184],
    [.098, 1.006, 3.184], [.183, .979, 3.146], [.215, .924, 3.073]], .023, MAT.plasticWhite);
  for (const side of [-1, 1]) {
    block(g, MAT.plasticDark, side * .309, .816, 1.785, .018, .022, 1.74);
    for (const z of [2.452, 2.592]) rounded(g, MAT.plasticDark, side * .233, .172, z, .132, .019, .112, .006);
  }
  return g;
}

export function furnishCt(rig, floor) {
  // 建筑14 · 00家具 4459–4478: the scan is along the original oblique CT
  // centreline. The injector is north of the table, away from the entry and FHC1512.
  const x = 23.43, z = 2.850, yaw = Math.atan2(1, .185);
  for (const device of [gantry(floor.ceiling), table(), contrastInjector(floor.ceiling)]) {
    rig.place(finishEquipment(device), x, z, yaw);
    clinicalCollision(rig.collision, device);
    if (!rig.reserve(device.userData.clinicalFootprint, device.name)) throw new Error('CT 设备侵入原门洞：' + device.name);
  }
}
