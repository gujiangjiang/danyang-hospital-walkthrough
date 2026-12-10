import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder, link, rounded } from '../../../../render/geometry/component-primitives.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { reusableModel } from '../../../../render/resources.js';

function edgeLoop(width, length, radius, y, material) {
  const path = new THREE.Path(), x = width / 2 - radius, z = length / 2 - radius;
  path.absarc(x, z, radius, 0, Math.PI / 2);
  path.absarc(-x, z, radius, Math.PI / 2, Math.PI);
  path.absarc(-x, -z, radius, Math.PI, Math.PI * 1.5);
  path.absarc(x, -z, radius, Math.PI * 1.5, Math.PI * 2);
  path.closePath();
  const points = path.getSpacedPoints(80).slice(0, -1).map(p => new THREE.Vector3(p.x, y, p.y));
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 96, .0017, 5, true), material);
}

function paddedPanel(length, material, seam) {
  const panel = new THREE.Group();
  rounded(panel, material, 0, .0525, 0, .654, .105, length, .033, 3);
  panel.add(edgeLoop(.654, length, .033, .037, seam));
  return panel;
}

function addFrame(bed) {
  const frame = new THREE.Group();
  for (const x of [-.283, .283]) {
    cylinder(frame, MAT.steel, x, .684, 0, .019, 1.80, 'z', 16);
    for (const z of [-.71, .71]) {
      const foot = new THREE.Group();
      cylinder(foot, MAT.rubber, 0, .016, 0, .025, .032, 'y', 16);
      cylinder(foot, MAT.aluminium, 0, .046, 0, .021, .034, 'y', 16);
      foot.position.set(x, 0, z);
      bed.add(component(foot, '防滑调平脚套', 'examBedFoot'));
      const leg = new THREE.Group();
      cylinder(leg, MAT.steel, 0, .357, 0, .018, .654, 'y', 16);
      link(leg, [0, .568, 0], [0, .684, -Math.sign(z) * .17], .018, .018, MAT.steel);
      leg.position.set(x, 0, z);
      bed.add(component(leg, '床腿与斜向承托', 'examBedLeg'));
    }
  }
  for (const z of [-.71, .71]) cylinder(frame, MAT.steel, 0, .684, z, .019, .566, 'x', 16);
  bed.add(component(frame, '连续不锈钢床架与连接横撑', 'examBedFrame'));
  for (const z of [-.71, .71]) {
    const crossbar = cylinder(bed, MAT.steel, 0, .202, z, .014, .566, 'x', 16);
    component(crossbar, '床架端部横撑', 'examBedCrossbar');
  }
  // Both ends of the low spine meet the end crossbars, which meet all four legs.
  const spine = cylinder(bed, MAT.steel, 0, .202, 0, .013, 1.42, 'z', 16);
  component(spine, '床架中央纵向连接杆', 'examBedSpine');

  const deck = rounded(bed, MAT.plasticWhite, 0, .713, .321, .68, .024, 1.248, .008);
  component(deck, '薄型床面承托板', 'examBedDeck');
}

function headPillow(material, seam) {
  const pillow = new THREE.Group();
  const geometry = new THREE.SphereGeometry(1, 32, 16), position = geometry.attributes.position;
  const soften = value => Math.sign(value) * Math.abs(value) ** .65;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    position.setXYZ(i, .212 * soften(position.getX(i)), y * (y < 0 ? .025 : .045), .135 * soften(position.getZ(i)));
  }
  geometry.computeVertexNormals();
  const points = Array.from({ length: 48 }, (_, i) => {
    const angle = i / 48 * Math.PI * 2;
    return new THREE.Vector3(.212 * soften(Math.cos(angle)), 0, .135 * soften(Math.sin(angle)));
  });
  const piping = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 96, .0017, 5, true);
  pillow.add(new THREE.Mesh(geometry, material), new THREE.Mesh(piping, seam));
  pillow.position.set(0, .127, -.453);
  return component(pillow, '圆润枕垫与包边', 'examBedPillow');
}

function footCover() {
  const cover = new THREE.Group(), cols = 24, rows = 14;
  const geometry = new THREE.PlaneGeometry(1, 1, cols, rows), positions = geometry.attributes.position;
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++) {
    const across = col / cols * 2 - 1, along = row / rows;
    const x = .337 * Math.sin(across * Math.PI / 2), z = .31 + .47 * along;
    const drop = .045 * THREE.MathUtils.smoothstep(Math.abs(x), .308, .337);
    const fold = .006 * Math.exp(-((along - .07) ** 2) / .002);
    positions.setXYZ(row * (cols + 1) + col, x, .836 + fold + .002 * Math.sin(x * 35 + z * 14) - drop, z);
  }
  geometry.computeVertexNormals();
  const cloth = MAT.blanket.clone(); cloth.side = THREE.DoubleSide;
  cover.add(new THREE.Mesh(geometry, cloth));
  return component(cover, '薄毯翻折与侧边垂褶', 'examBedCover');
}

function buildExamBed(upholstery) {
  const bed = new THREE.Group();
  bed.name = '不锈钢软包诊疗床';
  const material = upholstery ? upholstery.clone() : MAT.bedSheet;
  if (upholstery) { material.map = null; material.roughness = .64; }
  const seam = new THREE.MeshStandardMaterial({ color: upholstery ? material.color.clone().multiplyScalar(.80) : 0xc5d2d0, roughness: .85 });
  addFrame(bed);
  const seat = paddedPanel(1.222, material, seam);
  seat.position.set(0, .725, .319);
  bed.add(component(seat, '圆角床垫与侧边滚边', 'examBedUpholstery'));

  const back = new THREE.Group();
  back.position.set(0, .725, -.302);
  back.rotation.x = .10;
  rounded(back, MAT.plasticWhite, 0, -.012, -.319, .68, .024, .638, .008);
  const pad = paddedPanel(.626, material, seam); pad.position.z = -.319;
  back.add(pad, headPillow(material, seam));
  bed.add(component(back, '微抬头段与软包枕垫', 'examBedBackrest'));

  const hinges = new THREE.Group();
  for (const x of [-.283, .283]) {
    cylinder(hinges, MAT.aluminium, x, .713, -.302, .022, .064, 'x', 16);
    cylinder(hinges, MAT.darkMetal, Math.sign(x) * .319, .713, -.302, .014, .010, 'x', 16);
    const at = new THREE.Vector3(x, -.024, -.47).applyAxisAngle(new THREE.Vector3(1, 0, 0), .10).add(back.position);
    link(hinges, [at.x, .684, -.51], at.toArray(), .016, .016, MAT.steel);
  }
  bed.add(component(hinges, '头段转轴与靠背支撑', 'examBedHinges'));
  if (!upholstery) bed.add(footCover());
  return finishEquipment(bed);
}

export function examBed({ width = .68, length = 1.90, upholstery } = {}) {
  const bed = reusableModel(`exam-bed:${upholstery?.uuid ?? 'linen'}`, () => buildExamBed(upholstery));
  bed.scale.set(width / .68, 1, length / 1.90);
  bed.userData.examBed = { width, length, upholstered: Boolean(upholstery) };
  return bed;
}
