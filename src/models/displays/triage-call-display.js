import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { block, pane } from '../../render/geometry/mesh-primitives.js';
import { rounded, cylinder, link } from '../../render/geometry/component-primitives.js';

export function triageCallDisplay(settings) {
  const { width, height, depth, screenWidth, faceZ, wallOffset, tiltDegrees } = settings;
  const group = new THREE.Group();
  group.name = '分诊叫号屏 · 消防柜上方下倾壁挂';
  group.userData.wallDisplay = { ...settings };
  const shell = new THREE.MeshStandardMaterial({ color: 0x252b2c, roughness: .46, metalness: .16 });
  const edge = new THREE.MeshStandardMaterial({ color: 0x414a49, roughness: .43, metalness: .4 });
  const bracket = new THREE.MeshStandardMaterial({ color: 0x303938, roughness: .6, metalness: .42 });

  const plate = rounded(group, bracket, 0, 0, .007, .36, .22, .014, .006, 2);
  plate.name = '壁挂显示器 · 墙面安装底板';
  plate.userData.keepSeparate = true;
  for (const x of [-.14, .14]) {
    for (const y of [-.073, .073]) cylinder(group, MAT.darkMetal, x, y, .016, .005, .003, 'z', 12);
    link(group, [x, -.06, .017], [x, -.045, wallOffset - .042], .024, .018, bracket);
    link(group, [x, .06, .017], [x, .08, wallOffset - .018], .024, .018, bracket);
    cylinder(group, bracket, x, .015, wallOffset - .033, .013, .048, 'x', 20);
  }

  const body = new THREE.Group();
  body.name = '壁挂显示器 · 向下倾斜机身';
  body.position.z = wallOffset;
  body.rotation.x = THREE.MathUtils.degToRad(tiltDegrees);
  group.add(body);
  const casing = rounded(body, shell, 0, 0, 0, width, height, depth, .006, 2);
  casing.name = '壁挂显示器 · 机身外壳';
  casing.userData.keepSeparate = true;
  rounded(body, shell, 0, 0, -depth / 2 - .006, .52, .28, .012, .004, 2);
  for (const x of [-.16, .16]) block(body, bracket, x, 0, -depth / 2 - .015, .026, .23, .010);
  for (const x of [-.42, -.39, -.36, -.33, -.30, .30, .33, .36, .39, .42]) {
    block(body, MAT.rubber, x, -height / 2 + .007, -.004, .018, .002, .022);
  }
  block(body, edge, 0, -height / 2 + .004, depth / 2 + .0001, width - .02, .003, .001);
  const indicator = new THREE.MeshBasicMaterial({ color: 0x82b4a7, toneMapped: false });
  block(body, indicator, width / 2 - .034, -height / 2 + .010, depth / 2 + .0008, .004, .002, .001);

  const map = canvasTex(1920, 1080, c => {
    c.scale(1.5, 1.5);
    const gradient = c.createLinearGradient(0, 0, 1280, 720);
    gradient.addColorStop(0, '#103e50'); gradient.addColorStop(1, '#116d7b');
    c.fillStyle = gradient; c.fillRect(0, 0, 1280, 720);
    c.fillStyle = 'rgba(216,247,239,.06)'; c.beginPath(); c.arc(1120, 95, 330, 0, Math.PI * 2); c.fill();
    c.textBaseline = 'alphabetic'; c.fillStyle = '#ffffff';
    c.font = '600 96px "PingFang SC", sans-serif'; c.fillText('急诊叫号', 82, 170);
    c.font = '500 53px "PingFang SC", sans-serif'; c.fillText('请在候诊区等候', 84, 283);
    c.fillStyle = '#a8d6c8'; c.fillRect(84, 343, 1098, 3);
    c.font = '400 37px "PingFang SC", sans-serif'; c.fillText('挂号  ·  分诊  ·  就诊  ·  检查  ·  取药', 84, 439);
    c.fillStyle = '#d6ede7'; c.font = '400 34px "PingFang SC", sans-serif';
    c.fillText('丹阳市人民医院', 84, 612);
  });
  const face = pane(body, new THREE.MeshBasicMaterial({ map, toneMapped: false }),
    0, 0, faceZ, screenWidth, screenWidth * 9 / 16);
  face.name = '壁挂叫号屏 · 16比9显示面';
  face.userData.keepSeparate = true;
  face.userData.triageCallDisplay = true;
  return group;
}
