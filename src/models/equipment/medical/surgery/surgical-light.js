import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { cylinder, link, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { panelMaterial } from '../../../../render/screens/equipment-panel.js';
import { pivot } from '../suspended/pivot.js';
import { screen } from '../../../displays/equipment-screen.js';

function flower(scale = 1) {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 90; i++) {
    const angle = i / 90 * Math.PI * 2, radius = .43 * scale * (.86 + .14 * Math.cos(angle * 3));
    const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius;
    if (!i) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath(); return shape;
}

function lightHead(ledMaterial) {
  const g = new THREE.Group();
  const housing = new THREE.Mesh(new THREE.ExtrudeGeometry(flower(),
    { depth: .075, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 }), MAT.plasticWhite);
  housing.position.z = -.05; g.add(housing);
  const face = new THREE.Mesh(new THREE.ShapeGeometry(flower(.94)), MAT.plasticDark); face.position.z = .040; g.add(face);
  // Distinct reflector/lens modules reproduce the supplied LED lamp reference.
  const points = [];
  for (const [radius, count] of [[.145, 12], [.270, 18]]) for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2, x = Math.cos(a) * radius, y = Math.sin(a) * radius;
    cylinder(g, MAT.aluminium, x, y, .051, .034, .017, 'z', 16);
    cylinder(g, MAT.chrome, x, y, .061, .028, .010, 'z', 16);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(.0215, 12, 8), ledMaterial);
    lens.scale.z = .46; lens.position.set(x, y, .071); g.add(lens);
    points.push([x, y, .081]);
  }
  cylinder(g, MAT.plasticWhite, 0, 0, .080, .061, .080, 'z');
  cylinder(g, MAT.plasticGrey, 0, 0, .150, .027, .095, 'z', 20);
  cylinder(g, MAT.plasticWhite, 0, 0, .201, .038, .028, 'z', 20);
  // A continuous fork supports the two lateral lamp-head trunnions.
  tube(g, [[-.36, 0, -.015], [-.41, .19, -.08], [-.27, .34, -.15], [0, .36, -.15],
    [.27, .34, -.15], [.41, .19, -.08], [.36, 0, -.015]], .024, MAT.plasticWhite);
  for (const x of [-.36, .36]) cylinder(g, MAT.aluminium, x, 0, -.015, .050, .07, 'x');
  for (const a of [Math.PI / 3, Math.PI, Math.PI * 5 / 3]) {
    const x = Math.cos(a) * .32, y = Math.sin(a) * .32;
    link(g, [x, y, .07], [x * 1.12, y * 1.12, .07], .016, .021, MAT.plasticWhite);
  }
  g.userData.surgicalLightHead = { lenses: points, forkAnchor: [0, .36, -.15] };
  return component(g, '无影灯 · LED灯头');
}

function displayArm(g, ceiling) {
  const start = [0, ceiling - .40, 0], branch = [1.91, ceiling - .26, .36], bracket = [1.91, 2.45, .78];
  component(link(g, start, branch, .10, .12), '显示屏 · 水平吊臂');
  pivot(g, branch, .085, .16);
  component(link(g, branch, bracket, .08, .10), '显示屏 · 下垂支臂');
  const display = new THREE.Group(); display.position.set(1.82, 2.18, .78); display.rotation.y = -Math.PI / 2; g.add(display);
  const face = screen(display, 0, 0, 0, .80, .50,
    panelMaterial('手术影像', ['术野影像     通道 01', '影像源已连接', '手术间 01']), '手术室 · 悬吊影像屏');
  face.userData.operatingDisplay = true;
  link(g, bracket, [1.91, 2.18, .78], .055, .10, MAT.aluminium);
  link(g, [1.91, 2.18, .78], [1.88, 2.18, .78], .055, .10, MAT.aluminium);
  for (const x of [-.34, .34]) tube(display, [[x, -.22, -.03], [x, -.32, .02], [x * .80, -.32, .04]], .012, MAT.plasticGrey);
  tube(g, [[0, ceiling - .21, -.10], [1.88, ceiling - .29, .32], [1.89, 2.48, .69], [1.86, 2.21, .74]], .015, MAT.plasticDark);
  return [start, branch, bracket, [1.91, 2.18, .78], [1.88, 2.18, .78]];
}

export function surgicalLightRig(ceiling, { singleHead = false } = {}) {
  const g = new THREE.Group();
  g.name = singleHead ? '单头LED无影灯' : '手术室 · 双头LED无影灯与屏幕吊臂';
  g.userData.ceilingAttachment = 'medical';
  const led = new THREE.MeshStandardMaterial({ color: 0xf4f7ec, emissive: 0xfff7df, emissiveIntensity: 1.1, roughness: .22 });
  led.name = '手术无影灯LED透镜';
  cylinder(g, MAT.plasticWhite, 0, ceiling - .035, 0, .21, .07);
  cylinder(g, MAT.plasticWhite, 0, ceiling - .19, 0, .077, .26);
  const joints = [];
  const arms = singleHead ? [
    { centre: [0, 2.30, -.73], normal: [0, -1, 0], drop: .18, elbow: [-.26, .23, -.44] },
  ] : [
    { centre: [-.43, 2.23, .68], normal: [.04, -1, .16], drop: .18, elbow: [-.97, .23, .26] },
    { centre: [.45, 2.29, 1.35], normal: [-.04, -1, -.14], drop: .29, elbow: [1.06, .33, .26] },
  ];
  for (const { centre, normal, drop, elbow: [x, elbowDrop, z] } of arms) {
    const head = lightHead(led); head.position.set(...centre);
    head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...normal).normalize());
    g.add(head);
    const anchor = new THREE.Vector3(0, .36, -.15).applyQuaternion(head.quaternion).add(head.position).toArray();
    const start = [0, ceiling - drop, 0], elbow = [x, ceiling - elbowDrop, z];
    component(link(g, start, elbow, .125, .16), '无影灯 · 主回转臂');
    component(pivot(g, elbow, .085, .20), '无影灯 · 弹簧臂关节');
    const tip = [(elbow[0] + anchor[0]) / 2, anchor[1] + .14, (elbow[2] + anchor[2]) / 2];
    component(link(g, elbow, tip, .09, .115), '无影灯 · 平衡弹簧臂');
    component(link(g, tip, anchor, .075, .09), '无影灯 · 灯头连接臂');
    pivot(g, anchor, .060, .09);
    joints.push({ start, elbow, tip, anchor });
    const spot = new THREE.SpotLight(0xfff9e9, 5.5, 5, .55, .65, 2);
    const target = singleHead ? [centre[0], .95, centre[2]] : [0, 1, 1];
    spot.position.copy(head.position); spot.target.position.set(...target); g.add(spot, spot.target);
    spot.castShadow = false;
  }
  g.userData.surgicalLightRig = { joints, ledMaterial: led, brightness: 1 };
  if (!singleHead) g.userData.surgicalLightRig.screenJoints = displayArm(g, ceiling);
  g.userData.setBrightness = value => {
    g.userData.surgicalLightRig.brightness = value;
    led.emissiveIntensity = 1.1 * value;
    g.traverse(o => { if (o.isSpotLight) o.intensity = 5.5 * value; });
  };
  return finishEquipment(g);
}
