import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { block, pane } from '../../render/geometry/mesh-primitives.js';

export function triageCallDisplay({ width, height, depth, screenWidth, faceZ }) {
  const group = new THREE.Group();
  group.name = '分诊叫号屏 · 消防柜上方齐墙嵌入';
  group.userData.insetDisplay = { width, height, depth, screenWidth, faceZ };
  const side = new THREE.MeshStandardMaterial({ color: 0x56645e, roughness: .58, metalness: .22 });
  const frame = new THREE.MeshStandardMaterial({ color: 0x263f36, roughness: .42, metalness: .35 });
  block(group, MAT.wall, 0, 0, -depth - .003, width + .012, height + .012, .006);
  for (const direction of [-1, 1]) {
    block(group, side, direction * (width / 2 - .003), 0, -depth / 2, .006, height, depth);
    block(group, side, 0, direction * (height / 2 - .003), -depth / 2, width, .006, depth);
    block(group, frame, direction * (width / 2 - .009), 0, -.002, .018, height, .008);
    block(group, frame, 0, direction * (height / 2 - .0105), -.002, width - .036, .021, .008);
  }
  block(group, MAT.black, 0, 0, -.041, width - .02, height - .02, .070);
  const map = canvasTex(1280, 720, c => {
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
  const face = pane(group, new THREE.MeshBasicMaterial({ map, toneMapped: false }),
    0, 0, faceZ, screenWidth, screenWidth * 9 / 16);
  face.name = '嵌入叫号屏 · 齐墙显示面';
  face.userData.keepSeparate = true;
  face.userData.triageCallDisplay = true;
  return group;
}
