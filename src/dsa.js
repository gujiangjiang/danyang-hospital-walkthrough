import * as THREE from 'three';
import { MAT, canvasTex } from './materials.js';
import { batch, block, pane, rectangle } from './geometry.js';
import * as prop from './props.js';

// 建筑15 fixes the room, doors, FHC1814 window and scrub basin. Its note
// delegates equipment to 建施30 (not supplied); these are preview fittings,
// informed by the ceiling-mounted angiography room in Philips Azurion 7 C20.
function rounded(group, material, x, y, z, w, h, d, radius = .04) {
  const shape = new THREE.Shape();
  const r = Math.min(radius, w / 2, d / 2);
  shape.moveTo(-w / 2 + r, -d / 2);
  shape.lineTo(w / 2 - r, -d / 2); shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
  shape.lineTo(w / 2, d / 2 - r); shape.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
  shape.lineTo(-w / 2 + r, d / 2); shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
  shape.lineTo(-w / 2, -d / 2 + r); shape.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape,
    { depth: h, bevelEnabled: false, curveSegments: 6 }), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y + h / 2, z);
  group.add(mesh);
  return mesh;
}

function link(group, a, b, radius, material = MAT.plasticWhite) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, from.distanceTo(to), 16), material);
  mesh.position.copy(from).add(to).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  group.add(mesh);
  return mesh;
}

function beam(group, a, b, width, depth, material = MAT.plasticWhite) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const mesh = block(group, material, 0, 0, 0, width, from.distanceTo(to), depth);
  mesh.position.copy(from).add(to).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  return mesh;
}

function pivot(group, x, y, z, radius, depth, axis = 'y') {
  const g = new THREE.Group();
  for (const [r, h, mat] of [[radius, depth, MAT.plasticWhite], [radius * .72, depth + .008, MAT.aluminium],
    [radius * .52, depth + .016, MAT.plasticGrey]]) {
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), mat));
  }
  if (axis === 'z') g.rotation.x = Math.PI / 2;
  g.position.set(x, y, z); group.add(g);
  return g;
}

function hose(group, points, radius = .012, material = MAT.plasticDark) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, radius, 8), material);
  group.add(mesh); return mesh;
}

function component(mesh, name) {
  mesh.name = `DSA · ${name}`;
  mesh.traverse(part => { part.userData.keepSeparate = true; });
  mesh.userData.dsaComponent = name;
  return mesh;
}

function finishEquipment(object) {
  // Batch each device locally so its full geometry remains inspectable after
  // the building pass, without keeping every small screw as a draw call.
  batch(object);
  object.traverse(mesh => { if (mesh.isMesh) mesh.userData.keepSeparate = true; });
  return object;
}

export const DSA_LAYOUT = { bedX: 17.90, bedZ: 39.50, imagingZ: 39.00, orbitHeight: 1.11, orbitRadius: .90 };

let imageMaterial;
function angiographyMaterial() {
  if (imageMaterial) return imageMaterial;
  const map = canvasTex(1024, 640, (g, w, h) => {
    g.fillStyle = '#101b22'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b6d7d9'; g.font = '600 22px "PingFang SC",sans-serif';
    g.fillText('DSA  ·  血管造影', 24, 36);
    g.font = '16px monospace'; g.fillText('SIMULATION   15 fps   72 kV', 690, 35);
    // A branching vessel tree with tapered distal branches, rather than a
    // set of parallel curves. Both panels are synthetic demonstration images.
    const vessels = [
      [8, 436, 8, 355, -30, 304, -11, 224, 10],
      [-11, 224, 3, 169, 43, 135, 52, 67, 8],
      [-11, 224, -52, 195, -84, 170, -146, 164, 7],
      [-35, 208, -74, 213, -126, 205, -193, 222, 4],
      [-82, 181, -115, 147, -130, 100, -167, 80, 3],
      [-128, 166, -160, 154, -177, 123, -196, 118, 2],
      [-109, 208, -139, 242, -165, 258, -180, 280, 2.5],
      [8, 187, 48, 178, 99, 167, 159, 176, 6],
      [71, 174, 104, 149, 143, 125, 176, 88, 3],
      [115, 171, 150, 196, 177, 210, 199, 235, 2],
      [47, 104, 18, 86, 14, 55, 24, 25, 3],
      [51, 111, 83, 99, 96, 67, 119, 51, 3],
    ];
    for (let panel = 0; panel < 2; panel++) {
      const x = 24 + panel * 500;
      const gradient = g.createRadialGradient(x + 240, 310, 35, x + 240, 310, 300);
      gradient.addColorStop(0, '#b5b9b8'); gradient.addColorStop(1, '#565e60');
      g.fillStyle = gradient; g.fillRect(x, 64, 476, 496);
      g.save(); g.translate(x + 235, 100); g.scale(panel ? -.93 : 1, 1);
      for (const [a, b, c, d, e, f, endX, endY, width] of vessels) {
        g.strokeStyle = panel ? '#253035' : '#222a2d'; g.lineWidth = width; g.lineCap = 'round';
        g.beginPath(); g.moveTo(a, b); g.bezierCurveTo(c, d, e, f, endX, endY); g.stroke();
      }
      g.restore();
      g.fillStyle = '#e7ecea'; g.font = '17px monospace'; g.fillText(panel ? 'ROADMAP' : 'LIVE', x + 12, 90);
      g.strokeStyle = '#e7ecea'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x + 445, 140); g.lineTo(x + 445, 490); g.stroke();
      for (let i = 0; i <= 14; i++) { g.beginPath(); g.moveTo(x + 437, 140 + i * 25); g.lineTo(x + 445, 140 + i * 25); g.stroke(); }
    }
    g.fillStyle = '#80dab0'; g.font = '18px monospace'; g.fillText('ECG   72 bpm', 28, 603);
    g.strokeStyle = '#80dab0'; g.lineWidth = 2; g.beginPath();
    for (let x = 230; x < 770; x++) {
      const t = x % 110;
      const y = t < 44 ? 0 : t < 48 ? -7 : t < 52 ? 24 : t < 56 ? -18 : t < 61 ? 3 : 0;
      g.lineTo(x, 597 + y);
    }
    g.stroke(); g.fillStyle = '#d6e4df'; g.fillText('REF / LIVE', 835, 603);
  });
  imageMaterial = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  return imageMaterial;
}

function table() {
  const g = new THREE.Group();
  rounded(g, MAT.plasticWhite, 0, .12, .66, .84, .24, 1.14, .13);
  component(rounded(g, MAT.plasticGrey, 0, .50, .66, .50, .56, .64, .07), '检查床升降柱');
  for (const y of [.34, .46, .58, .70]) rounded(g, MAT.aluminium, 0, y, .66, .54, .025, .68);
  component(rounded(g, MAT.plasticWhite, 0, .82, .66, .48, .15, .70, .045), '床板承托座');
  // A narrow radiolucent cantilever replaces the old wheeled surgical bed.
  const carbon = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: .38, metalness: .12 });
  const cushion = new THREE.MeshStandardMaterial({ color: 0x284853, roughness: .57 });
  component(rounded(g, carbon, 0, .89, -.05, .60, .09, 2.72, .065), '碳纤维床板');
  component(rounded(g, cushion, 0, .953, -.05, .54, .045, 2.62), '检查床床垫');
  rounded(g, MAT.bedSheet, 0, 1.002, -1.12, .37, .065, .30);
  for (const side of [-1, 1]) {
    block(g, MAT.steel, side * .35, .92, .34, .028, .035, 1.48);
    if (side > 0) for (let i = 0; i < 8; i++) {
      rounded(g, MAT.plasticGrey, side * .38, .60, -.25 + i * .16, .025, .66, .17, .012);
      block(g, MAT.blueAccent, side * .395, .90, -.25 + i * .16, .010, .035, .17);
    }
  }
  const console = rounded(g, MAT.plasticWhite, .43, 1.03, .66, .22, .08, .30);
  console.rotation.z = -.22;
  block(g, MAT.screen, .44, 1.076, .66, .16, .012, .22);
  for (let i = 0; i < 3; i++) block(g, i === 2 ? MAT.red : MAT.plasticGrey, .43, 1.08, .58 + i * .08, .022, .018, .026);
  // The pedal is cabled to the plinth and stays inside the table footprint.
  rounded(g, MAT.plasticGrey, .40, .045, 1.01, .25, .06, .26);
  for (const x of [.34, .46]) rounded(g, MAT.plasticDark, x, .085, 1.01, .095, .025, .18, .015);
  hose(g, [[.40, .07, .88], [.36, .04, .73], [.30, .09, .69]], .009);
  return g;
}

function gantry(ceiling) {
  const g = new THREE.Group();
  for (const x of [-.96, -.50]) {
    component(block(g, MAT.aluminium, x, ceiling - .055, -.15, .09, .11, 3.25), 'C臂吊轨');
    block(g, MAT.plasticDark, x, ceiling - .108, -.15, .026, .008, 3.12);
    for (const z of [-1.60, 1.30]) block(g, MAT.plasticWhite, x, ceiling - .07, z, .17, .14, .12);
  }
  component(rounded(g, MAT.plasticWhite, -.73, ceiling - .18, -.50, .86, .18, .70), '吊轨滑车');
  component(pivot(g, -.73, ceiling - .325, -.50, .21, .14), '悬吊回转座');
  component(beam(g, [-.73, ceiling - .39, -.50], [-1.16, ceiling - .39, -.28], .24, .30), 'L臂上横梁');
  component(beam(g, [-1.16, ceiling - .39, -.28], [-1.16, 2.22, -.28], .25, .32), 'L臂立柱');
  component(pivot(g, -1.16, 2.22, -.28, .18, .36, 'z'), '悬吊肘关节');
  component(beam(g, [-1.16, 2.22, -.28], [-.74, 1.70, -.28], .25, .32), 'C臂承托斜臂');
  component(pivot(g, -.74, 1.70, -.20, .22, .55, 'z'), 'C臂轨道承托座');
  hose(g, [[-.73, ceiling - .30, -.65], [-1.27, ceiling - .35, -.49],
    [-1.28, 2.18, -.46], [-.88, 1.64, -.43]], .028);

  // The orbit centre shares the table's transverse centre. The previous
  // offset-circle construction placed the table at the outer tips of the C.
  const centreY = DSA_LAYOUT.orbitHeight, radius = DSA_LAYOUT.orbitRadius;
  const arcShape = (outer, inner) => {
    const shape = new THREE.Shape();
    for (let i = 0; i <= 96; i++) {
      const a = (60 + 240 * i / 96) * Math.PI / 180;
      const x = outer * Math.cos(a), y = centreY + outer * Math.sin(a);
      if (!i) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
    for (let i = 96; i >= 0; i--) {
      const a = (60 + 240 * i / 96) * Math.PI / 180;
      shape.lineTo(inner * Math.cos(a), centreY + inner * Math.sin(a));
    }
    shape.closePath(); return shape;
  };
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(arcShape(radius + .095, radius - .095),
    { depth: .27, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 3 }), MAT.plasticWhite);
  frame.position.z = -.135; component(frame, '连续C形机架'); g.add(frame);
  for (const z of [-.154, .154]) {
    const trim = new THREE.Mesh(new THREE.ShapeGeometry(arcShape(radius + .028, radius - .028)), MAT.plasticGrey);
    trim.position.z = z;
    if (z < 0) { trim.rotation.y = Math.PI; trim.scale.x = -1; }
    g.add(trim);
  }
  const top = centreY + radius * Math.sin(Math.PI / 3), bottom = centreY - radius * Math.sin(Math.PI / 3);
  component(beam(g, [.46, top, 0], [.10, 1.78, 0], .18, .30), '探测器连接颈');
  component(beam(g, [.46, bottom, 0], [.10, .39, 0], .18, .30), '球管连接颈');
  const source = rounded(g, MAT.plasticWhite, 0, .39, 0, .45, .30, .50, .075);
  source.name = 'DSA床下X射线球管'; source.userData = { dsaBeam: 'source', keepSeparate: true };
  rounded(g, MAT.plasticGrey, 0, .55, 0, .27, .035, .28, .025);
  const detector = rounded(g, MAT.plasticWhite, 0, 1.78, 0, .59, .20, .52, .055);
  detector.name = 'DSA平板探测器'; detector.userData = { dsaBeam: 'detector', keepSeparate: true };
  component(rounded(g, MAT.plasticDark, 0, 1.674, 0, .49, .012, .43, .025), '探测器感应面');
  block(g, MAT.blueAccent, 0, 1.78, .263, .20, .035, .005);
  hose(g, [[.21, .39, -.25], [-.61, .51, -.18], [-.99, 1.15, -.17], [-.88, 1.63, -.21]], .022);
  return g;
}

function display(ceiling) {
  const g = new THREE.Group();
  rounded(g, MAT.plasticWhite, .40, ceiling - .035, -.50, .40, .07, .40);
  pivot(g, .40, ceiling - .17, -.50, .09, .24);
  beam(g, [.40, ceiling - .22, -.50], [.08, 2.68, -.28], .12, .14);
  pivot(g, .08, 2.68, -.28, .095, .18);
  beam(g, [.08, 2.68, -.28], [0, 2.58, 0], .10, .12);
  pivot(g, 0, 2.58, 0, .08, .17);
  block(g, MAT.aluminium, 0, 2.30, 0, .08, .55, .11);
  const screen = new THREE.Group(); screen.position.y = 1.94; screen.rotation.y = -Math.PI / 2;
  rounded(screen, MAT.plasticWhite, 0, 0, 0, 1.48, .92, .12);
  block(screen, MAT.plasticDark, 0, 0, .059, 1.41, .85, .009);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.38, .82), angiographyMaterial());
  face.position.z = .065; face.name = 'DSA悬吊影像屏面'; face.userData = { dsaDisplay: true, keepSeparate: true };
  screen.add(face); g.add(screen);
  // Rear bracket, service cable and lower repositioning handles all connect
  // to the actual panel, without a floating rod beside the screen.
  block(g, MAT.plasticGrey, .11, 2.01, 0, .15, .37, .45);
  hose(g, [[.40, ceiling - .15, -.60], [.19, 2.65, -.38], [.15, 2.20, -.15], [.12, 2.04, 0]], .018);
  for (const z of [-.55, .55]) {
    link(g, [-.04, 1.49, z], [-.04, 1.40, z], .014, MAT.steel);
    link(g, [-.04, 1.40, z], [-.11, 1.40, z], .018, MAT.plasticGrey);
  }
  return g;
}

function radiationShield(ceiling) {
  const g = new THREE.Group();
  rounded(g, MAT.plasticWhite, 1.03, ceiling - .035, .40, .30, .07, .30);
  pivot(g, 1.03, ceiling - .15, .40, .075, .22);
  beam(g, [1.03, ceiling - .21, .40], [.55, 2.62, .22], .075, .09);
  pivot(g, .55, 2.62, .22, .065, .12);
  beam(g, [.55, 2.62, .22], [0, 2.26, 0], .07, .08);
  pivot(g, 0, 2.26, 0, .06, .12);
  link(g, [0, 2.22, 0], [0, 1.94, 0], .022, MAT.steel);
  const plate = new THREE.Group(); plate.rotation.y = -Math.PI / 2;
  for (const x of [-.32, .32]) block(plate, MAT.aluminium, x, 1.60, 0, .023, .66, .027);
  for (const y of [1.28, 1.92]) block(plate, MAT.aluminium, 0, y, 0, .66, .023, .027);
  const glass = MAT.glass.clone(); glass.color.setHex(0xb9dbca); glass.opacity = .30;
  const screen = pane(plate, glass, 0, 1.60, 0, .62, .62);
  screen.name = 'DSA · 悬吊铅玻璃防护屏'; screen.userData.dsaShield = true;
  for (let i = 0; i < 6; i++) rounded(plate, MAT.plasticGrey, -.27 + i * .108, 1.12, 0, .115, .31, .018, .012);
  link(plate, [-.19, 1.50, .025], [-.19, 1.50, .065], .012, MAT.steel);
  link(plate, [-.19, 1.50, .065], [.19, 1.50, .065], .014, MAT.plasticGrey);
  link(plate, [.19, 1.50, .065], [.19, 1.50, .025], .012, MAT.steel);
  g.add(plate); return g;
}

function injector() {
  const g = new THREE.Group();
  rounded(g, MAT.plasticWhite, 0, .09, 0, .48, .12, .48);
  for (const x of [-.18, .18]) for (const z of [-.18, .18]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .035, 12), MAT.rubber);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(x, .045, z); g.add(wheel);
  }
  link(g, [0, .14, 0], [0, 1.22, 0], .025, MAT.steel);
  rounded(g, MAT.plasticWhite, 0, 1.22, 0, .35, .19, .27);
  const control = block(g, MAT.screen, 0, 1.34, -.01, .22, .015, .15); control.rotation.x = -.20;
  for (const x of [-.09, .09]) {
    link(g, [x, 1.26, .16], [x, 1.26, .39], .036, MAT.glass);
    link(g, [x, 1.26, .17], [x, 1.26, .31], .019, MAT.plasticGrey);
    link(g, [x, 1.26, .39], [x, 1.26, .45], .009, MAT.steel);
  }
  const tube = new THREE.CatmullRomCurve3([new THREE.Vector3(.09, 1.26, .45),
    new THREE.Vector3(.17, .90, .37), new THREE.Vector3(.22, .60, .20)]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(tube, 14, .007, 6), MAT.plasticGrey));
  return g;
}

function anesthesia(ceiling) {
  const g = prop.anesthesiaMachine();
  g.traverse(mesh => {
    if (mesh.isMesh && mesh.geometry.type === 'PlaneGeometry') {
      mesh.position.z += .007;
      mesh.name = 'DSA · 麻醉生命体征屏';
    }
  });
  rounded(g, MAT.plasticWhite, -.45, ceiling - .04, -.35, .34, .08, .34);
  pivot(g, -.45, ceiling - .20, -.35, .085, .24);
  beam(g, [-.45, ceiling - .26, -.35], [-.14, 2.70, -.15], .10, .12);
  pivot(g, -.14, 2.70, -.15, .075, .13);
  link(g, [-.14, 2.67, -.15], [-.14, 2.38, -.15], .035, MAT.steel);
  rounded(g, MAT.plasticWhite, -.14, 2.15, -.15, .30, .48, .26);
  for (let i = 0; i < 3; i++) {
    const x = -.235 + i * .095, material = [MAT.greenAccent, MAT.blueAccent, MAT.plasticGrey][i];
    const outlet = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .023, 16), material);
    outlet.rotation.x = Math.PI / 2; outlet.position.set(x, 2.16, -.012); g.add(outlet);
    hose(g, [[x, 2.16, 0], [x, 1.96, .10], [x + .04, 1.56, .04], [x + .05, 1.14, .10]], .010, material);
  }
  return g;
}

function roomDetails(rig, floor) {
  const { group } = rig;
  const top = floor.ceiling;
  // Flush clean-room air supply and paired task lights over the procedure
  // zone; source CAD wall, window and doorway geometry remains authoritative.
  block(group, MAT.plasticGrey, 17.95, top - .013, 39.25, 2.55, .022, 3.20);
  for (const x of [17.12, 17.95, 18.78]) for (const z of [38.18, 39.25, 40.32]) {
    block(group, MAT.plasticWhite, x, top - .027, z, .79, .018, 1.02);
    for (let i = 0; i < 10; i++) block(group, MAT.plasticGrey, x, top - .038, z - .43 + i * .095, .70, .002, .010);
  }
  for (const x of [16.44, 19.46]) block(group, MAT.lightPanel, x, top - .04, 39.25, .35, .055, 2.80);

  const panel = new THREE.Group(); panel.position.set(19.70, 2.10, 43.578); panel.rotation.y = Math.PI;
  rounded(panel, MAT.steel, 0, 0, 0, 1.20, .57, .035, .025);
  const map = canvasTex(768, 352, (g, w, h) => {
    g.fillStyle = '#18323b'; g.fillRect(0, 0, w, h); g.fillStyle = '#e2efed';
    g.font = '600 29px "PingFang SC",sans-serif'; g.fillText('DSA  介入手术间', 28, 48);
    g.fillStyle = '#80c9b4'; g.font = '56px monospace'; g.fillText('10:08', 28, 132);
    g.fillStyle = '#e2efed'; g.font = '25px sans-serif'; g.fillText('温度 22.0°C    湿度 50%    压差 +12Pa', 28, 211);
    g.font = '23px "PingFang SC",sans-serif'; g.fillText('照明    空调    呼叫    计时', 28, 302);
    g.strokeStyle = '#739b9b'; g.lineWidth = 2; g.strokeRect(14, 244, 740, 88);
  });
  const display = new THREE.Mesh(new THREE.PlaneGeometry(1.14, .51),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  display.position.z = .022; panel.add(display); group.add(panel);
}

export function furnishDsa(rig, floor) {
  if (floor.id !== 2) return;
  const { place, group, collision } = rig;
  const put = (object, kind, x, z, size, yaw = 0) => {
    object.name = `DSA · ${kind}`;
    object.userData.dsaEquipment = kind;
    finishEquipment(object);
    if (!place(object, x, z, yaw, size, false)) throw new Error(`DSA设备无法避让原门洞：${kind}`);
  };
  put(table(), '碳纤维悬浮检查床', DSA_LAYOUT.bedX, DSA_LAYOUT.bedZ, [1.12, 2.85]);
  const arm = finishEquipment(gantry(floor.ceiling));
  arm.name = 'DSA · 吊装C臂与球管探测器'; arm.userData.dsaEquipment = '吊装C臂';
  arm.position.set(DSA_LAYOUT.bedX, 0, DSA_LAYOUT.imagingZ); group.add(arm);
  // Low C-arm sweep occupies the west side of the bed. Ceiling rails do not
  // become a full-height walking barrier across the entire machine footprint.
  collision.add([rectangle(17.54, 39.00, 1.80, 1.00)]);
  put(display(floor.ceiling), '悬吊影像屏', 19.50, 39.00, [.24, 1.48]);
  const shield = finishEquipment(radiationShield(floor.ceiling));
  shield.name = 'DSA · 悬吊辐射防护'; shield.userData.dsaEquipment = '悬吊辐射防护';
  shield.position.set(18.40, 0, 39.72); group.add(shield);
  collision.add([rectangle(18.40, 39.72, .16, .68)]);
  put(injector(), '双筒高压注射器', 20.52, 38.25, [.50, .92]);
  put(anesthesia(floor.ceiling), '床头麻醉监护', 16.96, 37.70, [.80, 1.12], -.10);
  put(prop.supplyTrolley(), '无菌器械推车', 20.56, 41.05, [.72, .54], -Math.PI / 2);
  put(prop.cabinet({ w: 2.0, h: .90, d: .48, mat: MAT.plasticWhite }),
    '靠墙耗材低柜', 19.45, 43.34, [2.0, .50], Math.PI);
  roomDetails(rig, floor);

  // 建筑15 FF symbols: operator sits west of the FHC1814 window and looks
  // east into the DSA room. Dedicated fittings replace an arbitrary workPod.
  const console = prop.desk({ w: 1.64, d: .62, h: .75, mat: MAT.laminate });
  for (const x of [-.36, .36]) {
    const computer = prop.computer({ scale: .82 });
    const screen = computer.children.find(child => child.isMesh && child.material.emissiveMap);
    screen.material = angiographyMaterial(); screen.name = 'DSA · 控制室影像屏';
    screen.userData = { dsaConsoleDisplay: true, keepSeparate: true };
    computer.position.set(x, .75, -.10); console.add(computer);
  }
  put(console, '控制室双屏操作台', 14.02, 37.20, [1.64, .62], -Math.PI / 2);
  put(prop.officeChair(), '控制室座椅', 13.12, 37.20, [.60, .60], Math.PI / 2);
}
