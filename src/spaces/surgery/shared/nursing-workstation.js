import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { computer } from '../../../models/equipment/office/computer.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { component } from '../../../render/geometry/finish-model.js';

export function nursingWorkstation(group, { width, low, high, depth }) {
  const back = -depth + .022, bottom = low + .020, top = high - .008, thickness = .024;
  const lowerHeight = (top - bottom - thickness) / 4;
  const divider = bottom + lowerHeight + thickness / 2, upper = divider + thickness / 2;
  const shelf = (name, y, height, front) => component(block(group, MAT.corian, 0, y, (back + front) / 2,
    width - .032, height, front - back), name);
  shelf('护理窗格 · 下层操作台', low + .014, .012, .035);
  shelf('护理窗格 · 上层显示器层板', divider, thickness, -.028);

  const pc = computer(); pc.name = '手术室 · 通用护理电脑';
  pc.position.y = bottom; group.add(pc);
  const monitor = new THREE.Group(); monitor.name = '护理电脑 · 通用显示器';
  monitor.userData.computerMonitor = true;
  // Keep the standard monitor and its stand together. The four peripherals
  // stay on the lower worktop; neither screen nor casing is stretched.
  for (const child of [...pc.children]) if (!child.userData.computerPeripheral) monitor.add(child);
  pc.add(monitor); monitor.scale.setScalar(1.4);
  monitor.position.set(0, upper - bottom - .03 * 1.4, -.125);
  const positions = { host: [-.43, 0, -.14], keyboard: [-.12, 0, -.08],
    mousepad: [.31, 0, -.08], mouse: [.31, .004, -.08] };
  for (const child of pc.children) {
    const at = positions[child.userData.computerPeripheral];
    if (at) child.position.set(...at);
  }
  group.userData.nursingWorkstation = { bottom, divider, thickness, upper, top };
  return pc;
}
