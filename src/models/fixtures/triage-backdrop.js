import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { sign } from '../signage/framed-sign.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { hospitalLogo } from '../signage/hospital-emblem.js';
import { tvDisplay } from '../displays/information-tv.js';
import { onObject } from '../../scene/placement/mount-object.js';
import { SKIRTING_HEIGHT } from '../../data/finish-dimensions.js';

export function triageBackdrop() {
  const group = new THREE.Group();
  group.name = '预检分诊 · 采光背景墙';
  // 建筑14：装饰墙开口对准后方原外窗，院牌和叫号屏固定在实墙部分。
  const width = 3.23, sill = .87, head = 2.54, top = 2.99;
  const left = -1.37, right = .645;
  const jambHeight = head - sill, jambY = (sill + head) / 2;
  const pierX = (right + width / 2) / 2;
  block(group, finish.quartz, 0, (sill + SKIRTING_HEIGHT) / 2, 0, width, sill - SKIRTING_HEIGHT, .10);
  block(group, finish.skirting, 0, SKIRTING_HEIGHT / 2, 0, width - .026, SKIRTING_HEIGHT, .083);
  block(group, finish.quartz, 0, (top + head) / 2, 0, width, top - head, .10);
  block(group, finish.quartz, (left - width / 2) / 2, jambY, 0, left + width / 2, jambHeight, .10);
  block(group, finish.quartz, pierX, jambY, 0, width / 2 - right, jambHeight, .10);

  const openingWidth = right - left, openingX = (left + right) / 2;
  block(group, MAT.corian, openingX, sill + .016, 0, openingWidth, .032, .174);
  block(group, finish.frame, openingX, head - .013, 0, openingWidth, .026, .108);
  for (const x of [left + .013, right - .013])
    block(group, finish.frame, x, (sill + .032 + head - .026) / 2, 0, .026, jambHeight - .058, .108);
  for (let i = 0; i < 25; i++) block(group, MAT.wood, (i - 12) * .127, (.844 + SKIRTING_HEIGHT) / 2, .057,
    .036, .844 - SKIRTING_HEIGHT, .023);
  for (const x of [-1.511, -1.42, .715, .82, 1.443, 1.548])
    block(group, MAT.wood, x, jambY, .057, .031, jambHeight, .023);

  onObject(group, hospitalLogo(), -1.30, 2.761, .081).scale.setScalar(.64);
  sign(group, .19, 2.761, .065, 0, 2.37, .375, '丹阳市人民医院', '急诊部 · 预检分诊', { theme: 'emergency', kind: 'tall' });
  onObject(group, tvDisplay({ w: .84, title: '急诊叫号', sub: '请在候诊区等候' }), pierX, 1.65, .088);
  return group;
}
