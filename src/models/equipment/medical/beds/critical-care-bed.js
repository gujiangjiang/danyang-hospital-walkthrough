import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { canvasTex } from '../../../../render/materials/canvas-texture.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { cylinder, link, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { reusableModel } from '../../../../render/resources.js';

const mattress = new THREE.MeshStandardMaterial({ color: 0x235b8e, roughness: .66 });
const trim = new THREE.MeshStandardMaterial({ color: 0x258cba, roughness: .45 });
let controls;
function controlMaterial() {
  if (controls) return controls;
  const map = canvasTex(512, 192, (c, w, h) => {
    c.fillStyle = '#247eaa'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#eff8fb'; c.font = '600 22px sans-serif'; c.fillText('BED CONTROL', 20, 34);
    for (let i = 0; i < 6; i++) {
      const x = 24 + i * 79;
      c.fillStyle = '#e9f7ff'; c.fillRect(x, 62, 62, 105);
      c.strokeStyle = '#347698'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(x + 11, 116); c.lineTo(x + 29, 96 + (i % 3) * 7);
      c.lineTo(x + 51, 116); c.stroke(); c.fillStyle = '#347698';
      c.beginPath(); c.arc(x + 31, 142, 5, 0, Math.PI * 2); c.fill();
    }
  });
  controls = new THREE.MeshBasicMaterial({ map, toneMapped: false }); return controls;
}

// Extrude a real opening through the moulded headboard/side panel.
function openPanel(width, height, depth, holeWidth, holeHeight, material) {
  const shape = new THREE.Shape(), radius = Math.min(.075, height / 4);
  const x = -width / 2, y = -height / 2;
  shape.moveTo(x + radius, y); shape.lineTo(-x - radius, y);
  shape.quadraticCurveTo(-x, y, -x, y + radius); shape.lineTo(-x, -y - radius);
  shape.quadraticCurveTo(-x, -y, -x - radius, -y); shape.lineTo(x + radius, -y);
  shape.quadraticCurveTo(x, -y, x, -y - radius); shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  const hole = new THREE.Path(), hx = -holeWidth / 2, hy = height / 2 - holeHeight - .045, hr = .026;
  hole.moveTo(hx + hr, hy); hole.lineTo(-hx - hr, hy);
  hole.quadraticCurveTo(-hx, hy, -hx, hy + hr); hole.lineTo(-hx, hy + holeHeight - hr);
  hole.quadraticCurveTo(-hx, hy + holeHeight, -hx - hr, hy + holeHeight);
  hole.lineTo(hx + hr, hy + holeHeight); hole.quadraticCurveTo(hx, hy + holeHeight, hx, hy + holeHeight - hr);
  hole.lineTo(hx, hy + hr); hole.quadraticCurveTo(hx, hy, hx + hr, hy);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSegments: 2,
    steps: 1, bevelSize: .008, bevelThickness: .008, curveSegments: 8 });
  geometry.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geometry, material);
}

export function criticalCareBed() {
  return reusableModel('critical-care-bed', buildCriticalCareBed);
}

function buildCriticalCareBed() {
  const g = new THREE.Group(); g.name = '电动重症监护床';
  g.userData.criticalCareBed = { splitRails: 4, mattressSegments: 4, reference: 'user-icu-bed-photo' };
  // Compact footprint retains the CAD bed centres, curtain and treatment aisle.
  rounded(g, MAT.plasticGrey, 0, .225, 0, .69, .16, 1.43, .055);
  rounded(g, MAT.plasticWhite, 0, .31, -.11, .45, .16, .72, .045);
  for (const z of [-.53, .53]) {
    rounded(g, MAT.plasticWhite, 0, .40, z, .23, .30, .26, .028);
    rounded(g, MAT.aluminium, 0, .435, z, .19, .22, .21, .018);
    for (const side of [-1, 1]) link(g, [side * .29, .28, z - .16], [side * .29, .51, z + .13], .037, .047, MAT.aluminium);
  }
  for (const x of [-.415, .415]) for (const z of [-.77, .77]) {
    cylinder(g, MAT.steel, x, .165, z, .027, .15);
    rounded(g, MAT.plasticWhite, x, .135, z, .09, .10, .14, .025);
    const caster = new THREE.Group();
    for (const dx of [-.029, .029]) cylinder(caster, MAT.rubber, dx, 0, 0, .079, .025, 'x', 18);
    cylinder(caster, MAT.plasticGrey, -.045, 0, 0, .044, .012, 'x');
    caster.position.set(x, .079, z); g.add(caster); component(caster, '双轮医用脚轮', 'criticalCaster');
  }
  for (const x of [-.36, .36]) {
    rounded(g, trim, x, .55, .02, .055, .045, 1.76, .012);
    rounded(g, MAT.plasticWhite, x, .50, .02, .065, .055, 1.84, .012);
  }
  rounded(g, MAT.plasticWhite, 0, .545, 0, .86, .09, 1.94, .035);
  // Four gently profiled blue cushions. A modest raised back shows the joint
  // and the ICU bed silhouette while keeping the treatment working envelope.
  const segments = [[-.59, .69, .65, -.13], [-.10, .635, .30, 0], [.27, .65, .41, .075], [.71, .635, .43, 0]];
  for (const [z, y, depth, angle] of segments) {
    const deck = rounded(g, mattress, 0, y, z, .82, .13, depth, .034); deck.rotation.x = angle;
    component(deck, '深蓝分段防水床垫', 'criticalMattress');
  }
  const pillow = rounded(g, MAT.bedSheet, 0, .795, -.77, .45, .085, .25, .037); pillow.rotation.x = -.13;
  for (const [z, height] of [[-.965, .43], [.965, .37]]) {
    const panel = openPanel(.91, height, .05, .50, .095, MAT.plasticWhite);
    panel.position.set(0, .72 + height / 2 - .10, z); g.add(panel); component(panel, '开孔床头尾板', 'criticalEndBoard');
    rounded(g, trim, 0, .715, z + Math.sign(z) * .031, .32, .038, .012, .006);
  }
  for (const side of [-1, 1]) for (const [z, width, tall] of [[-.44, .85, .38], [.42, .67, .30]]) {
    const rail = new THREE.Group();
    const panel = openPanel(width, tall, .045, width - .21, .085, MAT.plasticWhite);
    panel.rotation.y = Math.PI / 2; panel.position.y = .815; rail.add(panel);
    for (const dz of [-width / 2 + .12, width / 2 - .12]) {
      link(rail, [0, .56, dz], [0, .69, dz + .045], .027, .035, MAT.aluminium);
      cylinder(rail, trim, side * .027, .68, dz, .027, .012, 'x');
    }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(z < 0 ? .32 : .23, .105), controlMaterial());
    face.rotation.y = side * Math.PI / 2; face.position.set(side * .033, .78, 0); rail.add(face);
    component(face, '护栏床位控制面板', 'criticalBedControl');
    rail.position.set(side * .477, 0, z); g.add(rail); component(rail, '分体开孔安全护栏', 'criticalRail');
  }
  for (const x of [-.454, .454]) for (const z of [-.97, .97]) {
    cylinder(g, trim, x, .55, z, .035, .055);
  }
  tube(g, [[-.28,.23,.86],[-.28,.23,.95],[0,.23,.975],[.28,.23,.95],[.28,.23,.86]], .017, MAT.aluminium);
  rounded(g, MAT.greenAccent, .30, .22, .82, .12, .026, .075, .009);
  return finishEquipment(g);
}
