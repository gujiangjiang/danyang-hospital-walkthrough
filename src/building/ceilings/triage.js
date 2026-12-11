import * as THREE from 'three';
import config from '../../data/config/triage-ceiling.json';
import { block } from '../../render/geometry/mesh-primitives.js';
import { span } from '../../scene/spatial/polygons.js';

const revealMaterial = new THREE.MeshStandardMaterial({ color: 0x87918c, roughness: .9 });

export function buildTriageCeilingDetails(group, zone, y, fittings) {
  for (const edge of zone.reveal) for (let i = 1; i < edge.length; i++) {
    const { x, z, length, yaw } = span(edge[i - 1], edge[i]);
    block(group, revealMaterial, x, y - .004, z, length, .012, .010, yaw);
  }

  const lighting = new THREE.Group();
  lighting.name = '预检分诊 · 双面洗墙与工作照明';
  const [x, z] = config.origin;
  lighting.userData.activation = { x, z, radius: config.light.activationRadius };
  lighting.visible = false;
  const c = Math.cos(config.yaw), s = Math.sin(config.yaw);
  for (const item of fittings) {
    if (item.kind !== 'downlight' && !item.kind.startsWith('wash-')) continue;
    const u = c * (item.x - x) - s * (item.z - z);
    const v = s * (item.x - x) + c * (item.z - z);
    const optics = config.light[item.kind === 'wash-front' ? 'front' : item.kind === 'wash-rear' ? 'rear' : 'task'];
    const targetV = optics.targetV ?? v + optics.offsetV;
    const light = new THREE.SpotLight(config.light.color, optics.intensity,
      config.light.range, optics.angle, config.light.penumbra, 2);
    light.name = `分诊照明 · ${item.kind}`;
    light.position.set(item.x, y - .032, item.z);
    light.target.position.set(x + c * u + s * targetV, optics.targetY, z - s * u + c * targetV);
    lighting.add(light, light.target);
  }
  group.add(lighting);
  group.userData.triageLighting = lighting;
}
