import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { sign } from '../signage/framed-sign.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { hospitalLogo } from '../signage/hospital-emblem.js';
import { tvDisplay } from '../displays/information-tv.js';
import { onObject } from '../../scene/placement/mount-object.js';
import { SKIRTING_HEIGHT } from '../../data/finish-dimensions.js';
import { TRIAGE_BACKDROP, TRIAGE_CURTAIN } from '../../data/triage-curtain-wall.js';

export function triageBackdrop(height) {
  const group = new THREE.Group();
  group.name = '预检分诊 · 采光背景墙';
  // 建筑14平面定位不变，窗下墙由建筑层补齐至装饰柱前面。
  const { width, left, right } = TRIAGE_BACKDROP, top = height;
  const jambHeight = top, jambY = top / 2;
  const pierX = (right + width / 2) / 2;
  const piers = [[-width / 2, left], [right, width / 2]];
  group.userData.backdropPiers = piers;
  for (const [a, b] of piers) {
    block(group, finish.skirting, (a + b) / 2, SKIRTING_HEIGHT / 2, 0, b - a, SKIRTING_HEIGHT, .10);
    block(group, finish.quartz, (a + b) / 2, (top + SKIRTING_HEIGHT) / 2, 0,
      b - a, top - SKIRTING_HEIGHT, .10);
  }

  for (const x of [left + .013, right - .013])
    block(group, finish.frame, x, (top + TRIAGE_CURTAIN.bottom) / 2, 0,
      .026, top - TRIAGE_CURTAIN.bottom, .108);
  for (const x of [-1.511, -1.42, .715, .82, 1.443, 1.548])
    block(group, MAT.wood, x, jambY, .057, .031, jambHeight, .023);

  onObject(group, hospitalLogo(), pierX, 2.78, .081).scale.setScalar(.48);
  sign(group, pierX, 2.40, .065, 0, .84, .28, '丹阳市人民医院', '急诊部 · 预检分诊', { theme: 'emergency', kind: 'tall' });
  onObject(group, tvDisplay({ w: .84, title: '急诊叫号', sub: '请在候诊区等候' }), pierX, 1.65, .088);
  return group;
}
