import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block, pane } from '../../render/geometry/mesh-primitives.js';
import { hospitalLogo } from '../signage/hospital-emblem.js';
import { exteriorLetters } from '../signage/exterior-lettering.js';
import { onObject } from '../../scene/placement/mount-object.js';
import { SKIRTING_HEIGHT } from '../../data/finish-dimensions.js';
import { TRIAGE_BACKDROP } from '../../data/triage-curtain-wall.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { triageBackdropGlass } from '../../render/materials/triage-backdrop.js';

function subtitle(group) {
  const text = '急诊部';
  const font = '600 104px "PingFang SC", "Microsoft YaHei", sans-serif';
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const pixelWidth = Math.ceil(probe.measureText(text).width) + 96, pixelHeight = 176;
  const map = canvasTex(pixelWidth, pixelHeight, (c, w, h) => {
    c.font = font; c.fillStyle = '#2d6052'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const metrics = c.measureText(text);
    c.fillText(text, w / 2, (h + metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
  });
  const height = .23, width = height * pixelWidth / pixelHeight;
  const mesh = pane(group, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
    0, 1.80, .089, width, height);
  mesh.name = '急诊部 · 等比例副标题';
  mesh.userData.keepSeparate = true;
  mesh.userData.textLayout = { text, pixelWidth, pixelHeight, width, height };
}

function identity(group) {
  onObject(group, hospitalLogo({ depth: .025 }), 0, 2.46, .062).scale.setScalar(.82);
  const { letters } = exteriorLetters(group, '丹阳市人民医院', .255);
  letters.material = new THREE.MeshStandardMaterial({ color: 0x235b4f, roughness: .48, metalness: .14 });
  letters.position.set(0, 2.05, .087);
  letters.userData.keepSeparate = true;
  subtitle(group);
}

export function triageBackdrop(height, window) {
  const group = new THREE.Group();
  group.name = '预检分诊 · 磨砂玻璃背景墙';
  // This interior screen sits in front of the original CAD window and thin sill.
  const { width } = TRIAGE_BACKDROP, h = height - SKIRTING_HEIGHT;
  const silver = new THREE.MeshStandardMaterial({ color: 0xbac8be, roughness: .4, metalness: .55 });
  block(group, MAT.wardrobePlinth, 0, SKIRTING_HEIGHT / 2, 0, width, SKIRTING_HEIGHT, .072);
  const glass = block(group, triageBackdropGlass(), 0, SKIRTING_HEIGHT + h / 2, .012, width, h, .028);
  glass.name = '预检分诊 · 整面磨砂玻璃';
  glass.userData.keepSeparate = true;
  glass.userData.triageBackdropGlass = true;
  for (const x of [-width / 2 + .009, width / 2 - .009])
    block(group, silver, x, SKIRTING_HEIGHT + h / 2, .025, .018, h, .042);
  block(group, silver, 0, SKIRTING_HEIGHT + .010, .025, width, .018, .042);
  block(group, silver, 0, height - .012, .025, width, .024, .042);
  const light = new THREE.MeshBasicMaterial({ color: 0xe4f0e8, toneMapped: false });
  for (const x of [-width / 2 + .025, width / 2 - .025])
    block(group, light, x, SKIRTING_HEIGHT + h / 2, .038, .006, h - .04, .005);
  identity(group);
  const rear = new THREE.Group();
  rear.name = '预检分诊 · 磨砂背景窗外标识';
  const { x, z, yaw } = TRIAGE_BACKDROP;
  const dx = (window.a[0] + window.b[0]) / 2 - x, dz = (window.a[1] + window.b[1]) / 2 - z;
  // Centre on the actual CAD opening, lift 40 mm clear of the curtain frame,
  // and reflect the front mounting depths about the glass centre at z=.012.
  rear.position.set(dx * Math.cos(yaw) - dz * Math.sin(yaw), .04, .024);
  rear.rotation.y = Math.PI;
  identity(rear);
  group.add(rear);
  return group;
}
