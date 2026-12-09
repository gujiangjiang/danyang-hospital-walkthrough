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

    const label = cabinet.getObjectByName('消防柜标识'), glass = cabinet.getObjectByName('消防柜透明玻璃');
    check(label?.material.map && glass?.material.transparent && glass.material.opacity < .35, '消防柜缺标识或透明玻璃：' + id);
    const parts = [
      { point: p(-.232, 1.48, .059), material: MAT.rubber },
      { point: p(.188, 1.41, .075), material: MAT.red },
      ...[-.119, .105].map(x => ({ point: p(x, .89, .074), material: MAT.red })),
    ];
    for (const depth of [.85, 1.12, 1.4, .64, .5]) for (const side of [0, -.27, .27, -.50, .50]) {
      const eye = p(side, 1.65, depth);
      if (!world.collision.clear(eye.x, eye.z, .235, false)) continue;
      if (![0, -.19, .19].every(x => hits(eye, p(x, label.position.y, label.position.z)).find(opaque)?.object === label)) continue;
      if (parts.every(({ point, material }) => {
        const ray = hits(eye, point), part = ray.find(opaque);
        return part?.object.material === material && ray[0]?.object === glass;
      })) return { id, floor: world.floor.id, eye: [eye.x, eye.z], at: [x, z] };
    }
    throw new Error('消防柜标识、卷盘、阀门或灭火器在实际站位被遮挡：' + id);
  });
}
