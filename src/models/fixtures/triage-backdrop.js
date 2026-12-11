import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { hospitalLogo } from '../signage/hospital-emblem.js';
import { exteriorLetters } from '../signage/exterior-lettering.js';
import { onObject } from '../../scene/placement/mount-object.js';
import { SKIRTING_HEIGHT } from '../../data/finish-dimensions.js';
import { TRIAGE_BACKDROP } from '../../data/triage-curtain-wall.js';
import { triageBackdropGlass } from '../../render/materials/triage-backdrop.js';

function subtitle(group) {
  const text = '急诊部';
  const { letters, width, depth } = exteriorLetters(group, text, .16);
  letters.geometry.computeBoundingBox();
  letters.material = new THREE.MeshStandardMaterial({ color: 0x235b4f, roughness: .48, metalness: .14 });
  letters.position.set(0, 1.80, .089);
  letters.name = '急诊部 · 立体副标题';
  letters.userData.keepSeparate = true;
  letters.userData.textLayout = { text, width, height: letters.geometry.boundingBox.max.y - letters.geometry.boundingBox.min.y, depth };
  return letters;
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
  const { width } = TRIAGE_BACKDROP;
  const silver = new THREE.MeshStandardMaterial({ color: 0xbac8be, roughness: .4, metalness: .55 });
  block(group, MAT.wardrobePlinth, 0, SKIRTING_HEIGHT / 2, 0, width, SKIRTING_HEIGHT, .072);
  const frame = {
    sideInset: .009, sideWidth: .018,
    bottomInset: .010, bottomHeight: .018, topInset: .012, topHeight: .024, jointGap: .001,
  };
  const glassLeft = -width / 2 + frame.sideInset + frame.sideWidth / 2 + frame.jointGap;
  const glassRight = width / 2 - frame.sideInset - frame.sideWidth / 2 - frame.jointGap;
  const glassBottom = SKIRTING_HEIGHT + frame.bottomInset + frame.bottomHeight + frame.jointGap;
  const glassTop = height - frame.topInset - frame.topHeight / 2 - frame.jointGap;
  const glassWidth = glassRight - glassLeft;
  const glassHeight = glassTop - glassBottom;
  const glass = block(group, triageBackdropGlass(), (glassLeft + glassRight) / 2,
    (glassBottom + glassTop) / 2, .012, glassWidth, glassHeight, .028);
  glass.name = '预检分诊 · 整面磨砂玻璃';
  glass.userData.keepSeparate = true;
  glass.userData.triageBackdropGlass = true;
  for (const [side, x] of [['左', -width / 2 + frame.sideInset], ['右', width / 2 - frame.sideInset]]) {
    const trim = block(group, silver, x, (glassBottom + glassTop) / 2, .025,
      frame.sideWidth, glassHeight, .042);
    trim.name = `分诊磨砂玻璃 · ${side}侧竖向金属收边`;
    trim.userData.triageBackdropTrim = side;
    trim.userData.keepSeparate = true;
  }
  const trimBottom = SKIRTING_HEIGHT + frame.bottomInset + frame.bottomHeight / 2;
  const trimTop = height - frame.topInset;
  const trimWidth = glassWidth - frame.jointGap * 2;
  const bottom = block(group, silver, 0, trimBottom, .025, trimWidth, frame.bottomHeight, .042);
  bottom.name = '分诊磨砂玻璃 · 底部横向金属收边';
  bottom.userData.triageBackdropTrim = 'bottom';
  bottom.userData.keepSeparate = true;
  const top = block(group, silver, 0, trimTop, .025, trimWidth, frame.topHeight, .042);
  top.name = '分诊磨砂玻璃 · 顶部横向金属收边';
  top.userData.triageBackdropTrim = 'top';
  top.userData.keepSeparate = true;
  const light = new THREE.MeshBasicMaterial({ color: 0xe4f0e8, toneMapped: false });
  for (const x of [-width / 2 + .025, width / 2 - .025])
    block(group, light, x, (glassBottom + glassTop) / 2, .038, .006, glassHeight - .04, .005);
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
