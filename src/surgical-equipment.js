import * as THREE from 'three';
import { MAT } from './render/materials/palette.js';
import { canvasTex } from './render/materials/canvas-texture.js';
import { block } from './render/geometry/mesh-primitives.js';
import { component } from './render/geometry/finish-model.js';
import { cylinder, link, rounded, tube } from './render/geometry/component-primitives.js';
import { panelMaterial } from './render/screens/equipment-panel.js';
import { pivot } from './models/equipment/medical/suspended/pivot.js';
import { screen } from './models/displays/equipment-screen.js';
import { wheels } from './models/equipment/mobility/caster-base.js';

let vitals;
export function surgicalVitalsMaterial() {
  if (vitals) return vitals;
  const map = canvasTex(768, 480, (g, w, h) => {
    g.fillStyle = '#081e29'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#cadfe4'; g.font = '24px "PingFang SC",sans-serif'; g.fillText('麻醉监护', 24, 38);
    for (const [row, color] of ['#6df3aa', '#70d9f5', '#f0d38b'].entries()) {
      g.fillStyle = color; g.font = '600 57px monospace'; g.fillText(['72', '99', '118/76'][row], 530, 125 + row * 140);
      g.font = '20px sans-serif'; g.fillText(['ECG II', 'SpO2', 'NIBP'][row], 26, 76 + row * 140);
      g.strokeStyle = color; g.lineWidth = 3; g.beginPath();
      for (let x = 24; x < 495; x++) {
        const t = x % 105;
        const pulse = row === 0 ? -32 * Math.exp(-((t - 49) ** 2) / 7) + 13 * Math.exp(-((t - 55) ** 2) / 9)
          : row === 1 ? Math.sin(x / 17) * 12 : Math.sin(x / 47) * 9;
        const y = 125 + row * 140 + pulse; if (x === 24) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  });
  vitals = new THREE.MeshBasicMaterial({ map, toneMapped: false }); return vitals;
}

export function segmentedOperatingTable() {
  const g = new THREE.Group(); g.name = '手术室 · 分段电动手术床';
  rounded(g, MAT.plasticGrey, 0, .13, .18, .82, .16, 1.09, .075);
  wheels(g, .67, .88, .045);
  component(rounded(g, MAT.plasticWhite, 0, .48, .18, .36, .57, .46, .045), '手术床 · 升降柱');
  for (const y of [.28, .41, .54, .67]) rounded(g, MAT.aluminium, 0, y, .18, .39, .025, .49, .015);
  component(rounded(g, MAT.plasticGrey, 0, .782, .12, .42, .11, .70), '手术床 · 台面承托');
  const pad = new THREE.MeshStandardMaterial({ color: 0x20282b, roughness: .69 });
  const sections = [[-.955, .25], [-.63, .37], [-.17, .51], [.34, .47], [.82, .45]];
  for (const [i, [z, length]] of sections.entries()) {
    rounded(g, MAT.aluminium, 0, .845, z, .59, .058, length - .015, .018);
    component(rounded(g, pad, 0, .905, z, .585, .080, length - .026, .023), '手术床 · 分段床垫 ' + (i + 1));
    if (i) for (const side of [-1, 1]) cylinder(g, MAT.steel, side * .303, .842, z - length / 2, .026, .035, 'x', 16);
  }
  for (const side of [-1, 1]) {
    block(g, MAT.steel, side * .326, .855, .10, .028, .037, 1.50);
    block(g, MAT.plasticGrey, side * .36, .84, -.38, .09, .05, .10);
    rounded(g, MAT.aluminium, side * .45, .86, -.24, .27, .045, .49, .02);
    rounded(g, pad, side * .45, .897, -.24, .27, .060, .49, .023);
  }
  const hand = new THREE.Group(); hand.position.set(.39, .61, .45); hand.rotation.z = -.10; g.add(hand);
  rounded(hand, MAT.plasticDark, 0, 0, 0, .085, .22, .035, .014);
  for (let i = 0; i < 5; i++) for (const side of [-1, 1]) rounded(hand, i === 0 ? MAT.blueAccent : MAT.plasticGrey,
    side * .021, .070 - i * .035, .021, .022, .021, .006, .005);
  tube(g, [[.39, .50, .45], [.40, .29, .51], [.30, .23, .47], [.23, .40, .21]], .008, MAT.plasticDark);
  screen(g, 0, .51, .421, .20, .12, panelMaterial('床位调节', ['高度   0.90 m', '水平位']), '手术床 · 底座控制屏');
  g.userData.operatingTable = { sections: sections.length, head: -.955, foot: 1.045 };
  return g;
}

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

export function suctionBottles() {
  const g = new THREE.Group(); g.name = '双瓶负压吸引装置';
  block(g, MAT.steel, 0, .02, 0, .34, .035, .20);
  const jar = MAT.glass.clone(); jar.color.setHex(0xd3e5d8); jar.opacity = .40;
  for (const x of [-.085, .085]) {
    cylinder(g, jar, x, .16, 0, .070, .25);
    cylinder(g, MAT.plasticWhite, x, .297, 0, .075, .027);
    cylinder(g, MAT.blueAccent, x - .025, .323, 0, .015, .037);
    cylinder(g, MAT.plasticGrey, x + .025, .323, 0, .015, .037);
    for (let i = 0; i < 4; i++) block(g, MAT.plasticGrey, x + .018, .08 + i * .045, .069, .04, .002, .003);
    tube(g, [[x - .025, .34, 0], [x - .035, .45, -.05], [x, .48, -.08]], .007, MAT.plasticGrey);
  }
  g.userData.suctionBottles = 2; return g;
}

export function anesthesiaWorkstation() {
  const g = new THREE.Group(); g.name = '麻醉工作站';
  rounded(g, MAT.plasticGrey, 0, .15, 0, .78, .13, .70, .045); wheels(g, .65, .56);
  rounded(g, MAT.plasticWhite, 0, .55, -.03, .66, .71, .57, .045);
  for (let i = 0; i < 3; i++) {
    rounded(g, MAT.plasticGrey, -.02, .31 + i * .18, .265, .57, .16, .035, .015);
    block(g, MAT.aluminium, -.02, .33 + i * .18, .289, .24, .016, .021);
  }
  rounded(g, MAT.plasticWhite, 0, .965, .025, .80, .055, .69, .025);
  block(g, MAT.aluminium, 0, 1.165, -.20, .056, .40, .06);
  screen(g, 0, 1.38, -.155, .57, .35, surgicalVitalsMaterial(), '麻醉工作站 · 生命体征屏');
  const ventilator = screen(g, -.085, .79, .294, .31, .17,
    panelMaterial('呼吸参数', ['波形监测', '回路已连接']), '麻醉工作站 · 呼吸模块');
  ventilator.userData.anesthesiaVentilator = true;
  for (let i = 0; i < 3; i++) {
    const x = -.235 + i * .18;
    rounded(g, MAT.plasticGrey, x, 1.055, .07, .14, .16, .18, .018);
    cylinder(g, [MAT.greenAccent, MAT.blueAccent, MAT.orange][i], x, 1.14, .07, .037, .035);
    block(g, MAT.plasticWhite, x, 1.06, .165, .08, .05, .005);
  }
  cylinder(g, MAT.plasticWhite, .36, .72, .01, .082, .22);
  cylinder(g, MAT.plasticGrey, .36, .85, .01, .088, .045);
  tube(g, [[.35, .88, .04], [.51, 1.04, .16], [.52, .86, .30], [.37, .68, .29]], .021, MAT.plasticGrey);
  tube(g, [[.37, .89, .09], [.57, 1.02, .15], [.58, .79, .27], [.41, .66, .28]], .016, MAT.plasticWhite);
  const bag = new THREE.Mesh(new THREE.SphereGeometry(.065, 18, 12), MAT.fabricTeal);
  bag.scale.set(1, 1.9, .75); bag.position.set(-.37, .80, .14); g.add(bag);
  tube(g, [[-.37, .92, .14], [-.37, 1.01, .14], [-.24, 1.03, .10]], .012, MAT.plasticGrey);
  return g;
}

export function ventilator({ mount = 'cart' } = {}) {
  const g = new THREE.Group(); g.name = '呼吸机';
  if (mount === 'cart') {
    rounded(g, MAT.plasticGrey, 0, .13, 0, .48, .065, .45);
    wheels(g, .38, .34, .04);
  }
  link(g, [0, mount === 'cart' ? .15 : .98, 0], [0, 1.18, 0], .055, .07, MAT.aluminium);
  rounded(g, MAT.plasticWhite, 0, 1.22, 0, .44, .30, .22);
  screen(g, 0, 1.24, .118, .35, .21, panelMaterial('呼吸支持', ['压力 / 流速 / 容量', '待机   回路自检']), '呼吸机 · 控制屏');
  rounded(g, MAT.plasticGrey, 0, .98, .05, .38, .045, .30);
  tube(g, [[.17, 1.10, .10], [.26, 1.05, .20], [.27, .64, .16], [.16, .57, .09]], .018, MAT.plasticGrey);
  cylinder(g, MAT.glass, .15, .88, .06, .043, .12);
  return g;
}

export function medicalPendant(ceiling, { monitor = true, suction = true } = {}) {
  const g = new THREE.Group(); g.name = '双臂医用供气吊塔';
  g.userData.ceilingAttachment = 'medical';
  const top = [-.70, ceiling - .04, -.45], a = [-.70, ceiling - .28, -.45];
  const b = [-.13, ceiling - .28, -.45], c = [0, ceiling - .42, 0];
  rounded(g, MAT.plasticWhite, ...top, .40, .075, .40, .035);
  link(g, top, a, .10, .12); pivot(g, a, .09, .17);
  component(link(g, a, b, .14, .18), '吊塔 · 第一回转臂'); pivot(g, b, .095, .17);
  component(link(g, b, c, .13, .16), '吊塔 · 第二回转臂'); pivot(g, c, .080, .16);
  component(link(g, c, [0, 2.14, 0], .075, .10), '吊塔 · 下垂承托柱');
  rounded(g, MAT.plasticWhite, 0, 1.78, 0, .24, .82, .23);
  for (const x of [-.112, .112]) block(g, MAT.aluminium, x, 1.68, .125, .021, 1.13, .025);
  for (const y of [1.10, 1.43]) {
    rounded(g, MAT.plasticWhite, 0, y, .18, .43, .055, .44);
    block(g, MAT.aluminium, 0, y + .030, .18, .40, .009, .41);
    for (const x of [-.205, .205]) block(g, MAT.steel, x, y + .055, .18, .014, .06, .42);
  }
  rounded(g, MAT.plasticGrey, 0, 1.005, .18, .40, .14, .40);
  block(g, MAT.aluminium, 0, 1.01, .386, .15, .016, .018);
  for (const [i, material] of [MAT.greenAccent, MAT.blueAccent, MAT.yellow].entries()) {
    cylinder(g, material, -.072 + i * .072, 2.01, .128, .025, .020, 'z', 16);
    cylinder(g, MAT.plasticDark, -.072 + i * .072, 2.01, .142, .010, .009, 'z', 12);
  }
  for (const y of [1.65, 1.79]) for (const x of [-.055, .055]) {
    rounded(g, MAT.plasticGrey, x, y, .128, .068, .075, .014, .010);
    block(g, MAT.plasticDark, x - .015, y, .139, .008, .021, .005);
    block(g, MAT.plasticDark, x + .015, y, .139, .008, .021, .005);
  }
  link(g, [-.27, 1.10, .02], [-.27, 2.20, .02], .019, .019, MAT.steel);
  link(g, [-.27, 1.20, .02], [-.112, 1.20, .125], .025, .025, MAT.steel);
  link(g, [-.40, 2.18, .02], [-.14, 2.18, .02], .019, .019, MAT.steel);
  for (const x of [-.39, -.15]) tube(g, [[x, 2.18, .02], [x, 2.12, .04], [x + .025, 2.12, .04]], .008, MAT.steel);
  if (monitor) screen(g, .015, 1.88, .28, .40, .25, surgicalVitalsMaterial(), '吊塔 · 麻醉监护屏');
  if (suction) { const bottles = suctionBottles(); bottles.position.set(0, 1.135, .18); g.add(bottles); }
  tube(g, [[-.07, 2.02, .14], [-.17, 1.83, .19], [-.20, 1.50, .10], [-.085, 1.48, .10]], .009, MAT.greenAccent);
  g.userData.medicalPendant = { joints: [top, a, b, c, [0, 2.14, 0]] };
  return g;
}

function scissors(group, x, y, z) {
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.016, .0035, 6, 14), MAT.chrome);
    ring.rotation.x = Math.PI / 2; ring.position.set(x + side * .019, y, z + .038); group.add(ring);
    link(group, [x + side * .019, y, z + .024], [x - side * .013, y, z - .075], .006, .006, MAT.chrome);
  }
}
export function mayoTray() {
  const g = new THREE.Group(); g.name = '可调式托盘车';
  for (const x of [-.20, .20]) link(g, [x, .10, -.16], [x, .10, .18], .035, .035, MAT.steel);
  link(g, [-.20, .10, -.16], [.20, .10, -.16], .035, .035, MAT.steel); wheels(g, .40, .34, .035);
  link(g, [-.20, .10, -.12], [.20, .10, -.12], .035, .035, MAT.steel);
  component(link(g, [.08, .10, -.12], [.08, 1.08, -.12], .033, .033, MAT.steel), '托盘车 · 连续立柱');
  link(g, [.08, 1.08, -.12], [0, 1.08, 0], .035, .035, MAT.steel);
  rounded(g, MAT.steel, 0, 1.10, 0, .64, .030, .43, .023);
  for (const x of [-.31, .31]) block(g, MAT.steel, x, 1.125, 0, .015, .03, .41);
  for (const z of [-.205, .205]) block(g, MAT.steel, 0, 1.125, z, .62, .03, .015);
  for (const x of [-.13, 0, .13]) scissors(g, x, 1.12, 0);
  return g;
}

export function anesthesiaDesk() {
  const g = new THREE.Group(); g.name = '麻醉工作台';
  for (const x of [-.46, .46]) for (const z of [-.17, .17]) cylinder(g, MAT.plasticGrey, x, .025, z, .025, .05);
  rounded(g, MAT.plasticWhite, 0, .50, 0, 1.06, .91, .46);
  block(g, MAT.steel, 0, .97, .02, 1.10, .045, .51);
  for (const x of [-.26, .26]) for (let i = 0; i < 4; i++) {
    rounded(g, MAT.plasticGrey, x, .21 + i * .19, .241, .49, .17, .025, .01);
    block(g, MAT.aluminium, x, .23 + i * .19, .26, .17, .014, .018);
  }
  for (let i = 0; i < 4; i++) rounded(g, [MAT.plasticWhite, MAT.blueAccent, MAT.plasticGrey, MAT.plasticWhite][i],
    -.36 + i * .24, 1.075, -.04, .18, .16, .23, .014);
  return g;
}

export function emergencyCart() {
  const g = new THREE.Group(); g.name = '抢救车'; wheels(g, .52, .42);
  rounded(g, MAT.plasticWhite, 0, .52, 0, .64, .75, .50);
  rounded(g, MAT.red, 0, .84, 0, .69, .09, .55);
  for (let i = 0; i < 5; i++) {
    rounded(g, i < 2 ? MAT.red : MAT.plasticGrey, 0, .25 + i * .12, .259, .56, .105, .025, .01);
    block(g, MAT.aluminium, 0, .26 + i * .12, .28, .20, .013, .019);
  }
  rounded(g, MAT.plasticWhite, 0, 1.01, .02, .43, .25, .26);
  screen(g, -.04, 1.035, .155, .27, .16, surgicalVitalsMaterial(), '抢救车 · 除颤监护屏');
  for (const x of [-.25, .25]) rounded(g, MAT.plasticDark, x, 1.015, .09, .045, .18, .065, .014);
  cylinder(g, MAT.plasticGrey, .39, .48, -.03, .071, .55);
  cylinder(g, MAT.greenAccent, .39, .78, -.03, .074, .035);
  tube(g, [[.39, .81, -.03], [.32, .91, -.07], [.31, .71, .02]], .008, MAT.plasticGrey);
  tube(g, [[-.31, .79, -.15], [-.40, .86, -.15], [-.40, .86, .16], [-.31, .79, .16]], .015, MAT.steel);
  return g;
}

export function tourniquetUnit() {
  const g = new THREE.Group(); g.name = '气囊止血器';
  rounded(g, MAT.plasticGrey, 0, .12, 0, .43, .055, .40); wheels(g, .34, .31, .035);
  link(g, [0, .13, 0], [0, 1.14, 0], .032, .032, MAT.steel);
  rounded(g, MAT.plasticWhite, 0, 1.15, 0, .34, .23, .23);
  screen(g, 0, 1.16, .121, .27, .15, panelMaterial('气囊止血器', ['通道 A    待机', '通道 B    待机']), '气囊止血器 · 双通道屏');
  for (const [x, mat] of [[-.09, MAT.blueAccent], [.09, MAT.orange]]) {
    tube(g, [[x, 1.05, .11], [x * 1.5, .94, .17], [x * 1.5, .72, .17], [x, .63, .07]], .008, mat);
    rounded(g, MAT.fabricGrey, x, .66, .05, .12, .13, .10, .018);
  }
  return g;
}
