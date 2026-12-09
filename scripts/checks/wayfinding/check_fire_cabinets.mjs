import { MAT } from '../../../src/render/materials/palette.js';
import { finish } from '../../../src/render/materials/finishes.js';
import { rectangle } from '../../../src/scene/spatial/polygons.js';
import { blocksOpening, openingClearances } from '../../../src/scene/spatial/opening-clearance.js';

export function checkFireCabinets(world, THREE, source) {
  const objects = [], cabinets = new Map();
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  world.group.updateWorldMatrix(true, true);
  world.group.traverseVisible(object => {
    if (object.isMesh) objects.push(object);
    const id = object.userData.fireSafety?.id;
    if (!id) return;
    check(!cabinets.has(id), '消火栓重复：' + id);
    cabinets.set(id, object);
  });
  const hits = (eye, point) => new THREE.Raycaster(eye, point.clone().sub(eye).normalize(), 0, eye.distanceTo(point) + .001)
    .intersectObjects(objects, false);
  const opaque = hit => !hit.object.material?.transparent;
  const wallFinish = [MAT.wall, finish.panel, finish.facadeStone, finish.skirting, finish.cladding, finish.columnGuard];
  const openings = openingClearances(world.floor);

  if (world.floor.id === 3) {
    // 建筑16 WALL4062/41565: no visible step between the old split pieces.
    for (const x of [56.30, 56.33, 56.38, 56.43, 56.49, 56.54]) for (const y of [.043, .48, 1.46, 2.37]) {
      const face = new THREE.Vector3(x, world.floor.y + y, 3.391);
      const hit = hits(face.clone().add(new THREE.Vector3(0, 0, .22)), face).find(opaque);
      check(hit && wallFinish.includes(hit.object.material) && Math.abs(hit.point.z - face.z) < .002,
        '开水间旁墙面仍有豁口或凸台：' + [x, y]);
      check(!world.collision.clear(x, 3.30, 0, false), '开水间墙面与行走碰撞不同步');
    }
  }

  return source.map(({ id, at, normal, evidence, mount }) => {
    const cabinet = cabinets.get(id);
    check(cabinet, '缺少消火栓：' + id);
    const { x, z } = cabinet.position, yaw = cabinet.rotation.y;
    const dx = x - at[0], dz = z - at[1];
    check(Math.hypot(x - mount.at[0], z - mount.at[1]) < .001 && Math.hypot(dx, dz) < .32
      && Math.abs(dx * normal[1] - dz * normal[0]) < .003
      && Math.sin(yaw) * normal[0] + Math.cos(yaw) * normal[1] > .999
      && cabinet.userData.fireSafety.evidence.drawingIndex === evidence.drawingIndex, '消防柜偏离原图点位或面向：' + id);

    const p = (x, y, z) => cabinet.localToWorld(new THREE.Vector3(x, y, z));
    const centre = p(0, 1.38, .06);
    check(!blocksOpening(rectangle(centre.x, centre.z, mount.width, .12, yaw), openings), '消防柜与门洞冲突：' + id);
    check(!world.collision.clear(centre.x, centre.z, 0, false), '消防柜缺少碰撞：' + id);
    for (const x of [-mount.width / 2 + .008, 0, mount.width / 2 - .008]) for (const y of [.835, 1.407, 1.936]) {
      const hit = hits(p(x, y, .004), p(x, y, -.006)).find(hit => wallFinish.includes(hit.object.material));
      check(hit && Math.abs(cabinet.worldToLocal(hit.point).z) < .004, '消防柜背面缺少完整实墙承托：' + id);
    }

    const upper = cabinet.getObjectByName('消火栓上柜透明玻璃');
    const lower = cabinet.getObjectByName('灭火器下柜透明玻璃');
    const labels = ['消火栓标识', '火警 119标识', '灭火器箱标识'].map(name => cabinet.getObjectByName(name));
    check([upper, lower].every(pane => pane?.geometry.type === 'PlaneGeometry'
      && pane.material.transparent && !pane.material.depthWrite && pane.material.opacity < .35)
      && labels.every(label => label?.material.map), '消防柜缺上下分仓的玻璃或标识：' + id);
    const gap = upper.getWorldPosition(new THREE.Vector3()).y - upper.scale.y / 2
      - lower.getWorldPosition(new THREE.Vector3()).y - lower.scale.y / 2;
    check(gap > .06 && gap < .09, '上下柜门缺少实体分隔：' + id);
    const parts = [
      { point: p(-.08, 1.76, .076), name: '消防卷盘烤漆', pane: upper },
      { point: p(-.207, 1.294, .090), material: MAT.darkMetal, pane: upper },
      { point: p(.142, 1.248, .061), name: '折叠消防水带', pane: upper },
      { point: p(.202, 1.626, .066), material: MAT.aluminium, pane: upper },
      ...[-.126, .126].map(x => ({ point: p(x, .88, .090), material: MAT.red, pane: lower })),
    ];
    for (const depth of [.85, 1.12, 1.4, .64, .5]) for (const side of [0, -.27, .27, -.50, .50]) {
      const eye = p(side, 1.65, depth);
      if (!world.collision.clear(eye.x, eye.z, .235, false)) continue;
      if (!labels.every(label => [-.31, 0, .31].every(fraction => {
        const target = label.localToWorld(new THREE.Vector3(fraction, 0, 0));
        return hits(eye, target).find(opaque)?.object === label;
      }))) continue;
      if (parts.every(({ point, material, name, pane }) => {
        const ray = hits(eye, point), part = ray.find(opaque);
        const painted = part?.object.material;
        return ray[0]?.object === pane && painted && (name ? painted.name === name : painted === material);
      })) return { id, floor: world.floor.id, eye: [eye.x, eye.z], at: [x, z] };
    }
    throw new Error('消防柜标识、卷盘、阀门或灭火器在实际站位被遮挡：' + id);
  });
}
