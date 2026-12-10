import { MAT } from '../../../src/render/materials/palette.js';
import { finish } from '../../../src/render/materials/finishes.js';
import { FIRE_CABINET } from '../../../src/models/fixtures/fire-cabinet.js';
import { rectangle } from '../../../src/scene/spatial/polygons.js';
import { blocksOpening, openingClearances } from '../../../src/scene/spatial/opening-clearance.js';

const whiteInk = new WeakMap();

function readInk(texture) {
  if (whiteInk.has(texture)) return whiteInk.get(texture);
  const image = texture.image;
  const { width, height } = image;
  const pixels = image.getContext('2d').getImageData(0, 0, width, height).data;
  let left = width, right = -1, top = height, bottom = -1, colored = 0, count = 0, sample, nearest = Infinity;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue;
    if (Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) < 250) colored++;
    if (pixels[i + 3] < 128) continue;
    const x = (i / 4) % width, y = Math.floor(i / 4 / width);
    count++;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    const u = (x + .5) / width, v = 1 - (y + .5) / height;
    const distance = Math.hypot(u - .5, v - .5);
    if (distance < nearest) { sample = [u - .5, v - .5]; nearest = distance; }
  }
  const ink = { sample, centered: Math.abs((left + right + 1) / width - 1) < .04,
    verticalCenter: (top + bottom + 1) / (2 * height), widthRatio: (right - left + 1) / width,
    white: colored === 0, onlyText: count > 100 && count < width * height * .4 && pixels[3] === 0,
    alpha({ x, y }) {
      const col = Math.max(0, Math.min(width - 1, Math.floor(x * width)));
      const row = Math.max(0, Math.min(height - 1, Math.floor((1 - y) * height)));
      return pixels[(row * width + col) * 4 + 3] / 255;
    },
  };
  whiteInk.set(texture, ink);
  return ink;
}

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
    const { x, z } = cabinet.position;
    // Cloning a mounted component may represent the same quaternion with
    // different Euler angles. Compare the actual facing direction.
    const facing = cabinet.getWorldDirection(new THREE.Vector3()), yaw = Math.atan2(facing.x, facing.z);
    const dx = x - at[0], dz = z - at[1];
    check(Math.hypot(x - mount.at[0], z - mount.at[1]) < .001 && Math.hypot(dx, dz) < .32
      && Math.abs(dx * normal[1] - dz * normal[0]) < .003
      && Math.sin(yaw) * normal[0] + Math.cos(yaw) * normal[1] > .999
      && cabinet.userData.fireSafety.evidence.drawingIndex === evidence.drawingIndex, '消防柜偏离原图点位或面向：' + id);

    const p = (x, y, z) => cabinet.localToWorld(new THREE.Vector3(x, y, z));
    const { depth, glassProjection } = FIRE_CABINET;
    const centre = p(0, 1.38, glassProjection / 2);
    check(!blocksOpening(rectangle(centre.x, centre.z, mount.width, glassProjection, yaw), openings), '消防柜与门洞冲突：' + id);
    const inside = p(0, 1.38, -.02), outside = p(0, 1.38, .035);
    check(!world.collision.clear(inside.x, inside.z, 0, false)
      && world.collision.clear(outside.x, outside.z, 0, false), '消防柜的墙体阻挡或走廊净空有误：' + id);
    for (const x of [-mount.width / 2 + .008, 0, mount.width / 2 - .008]) for (const y of [.835, 1.407, 1.936]) {
      const hit = hits(p(x, y, .035), p(x, y, -depth - .018)).find(hit => wallFinish.includes(hit.object.material));
      const back = hit && cabinet.worldToLocal(hit.point).z;
      check(back < -depth - .003 && back > -depth - .012, '消防柜墙槽被堵住或缺少封闭背墙：' + id);
    }
    for (const y of [.776, 1.984]) {
      const hit = hits(p(0, y, .025), p(0, y, -.008)).find(hit => wallFinish.includes(hit.object.material));
      check(hit && Math.abs(cabinet.worldToLocal(hit.point).z) < .004, '消防柜周围墙面被误切：' + id);
    }

    const upper = cabinet.getObjectByName('消火栓上柜透明玻璃');
    const lower = cabinet.getObjectByName('灭火器下柜透明玻璃');
    const labels = ['消火栓标识', 'FIRE HYDRANT标识', '火警119标识', '灭火器箱标识']
      .map(name => cabinet.getObjectByName(name));
    check([upper, lower].every(pane => pane?.geometry.type === 'PlaneGeometry'
      && pane.material.transparent && !pane.material.depthWrite && pane.material.opacity < .35
      && Math.abs(cabinet.worldToLocal(pane.getWorldPosition(new THREE.Vector3())).z - glassProjection) < .0002)
      && labels.every(label => label?.material.map && label.material.alphaTest > 0), '消防柜玻璃凸出量或印字设置有误：' + id);
    const inkMasks = new Map();
    for (const label of labels) {
      const pane = label === labels.at(-1) ? lower : upper;
      const ink = readInk(label.material.map), centre = cabinet.worldToLocal(label.getWorldPosition(new THREE.Vector3()));
      const minimumWidthRatio = label === labels[2] ? .44 : .52;
      check(ink.white && ink.centered && ink.onlyText && label.parent === pane.parent
        && Math.abs(centre.x) < .001 && Math.abs(centre.z - glassProjection) < .0005
        && ink.widthRatio * label.scale.x > pane.scale.x * minimumWidthRatio,
      '消防柜须在玻璃上水平居中印刷无底色的白字：' + id + '/' + label.name);
      if (pane === lower) {
        const centerY = label.position.y + (.5 - ink.verticalCenter) * label.scale.y;
        check(Math.abs(centerY - pane.position.y) < .003, '灭火器箱须在下柜玻璃正中：' + id);
      }
      inkMasks.set(label, ink);
    }
    check(labels[0].position.y > labels[1].position.y && labels[1].position.y > labels[2].position.y,
      '上柜应按消火栓、英文及火警119的顺序排版：' + id);
    const visibleHits = (eye, point) => hits(eye, point).filter(hit => {
      const ink = inkMasks.get(hit.object);
      return !ink || ink.alpha(hit.uv) >= hit.object.material.alphaTest;
    });
    const gap = upper.getWorldPosition(new THREE.Vector3()).y - upper.scale.y / 2
      - lower.getWorldPosition(new THREE.Vector3()).y - lower.scale.y / 2;
    check(gap > .06 && gap < .09, '上下柜门缺少实体分隔：' + id);
    const parts = [
      { point: p(-.232, 1.786, .076 - depth), name: '消防卷盘烤漆', pane: upper },
      { point: p(-.207, 1.294, .090 - depth), material: MAT.darkMetal, pane: upper },
      { point: p(.142, 1.248, .061 - depth), name: '折叠消防水带', pane: upper },
      { point: p(.202, 1.653, .066 - depth), material: MAT.aluminium, pane: upper },
      ...[-.126, .126].map(x => ({ point: p(x, 1.041, .090 - depth), material: MAT.red, pane: lower })),
    ];
    for (const distance of [.85, 1.12, 1.4, .64, .5]) for (const side of [0, -.27, .27, -.50, .50]) {
      const eye = p(side, 1.65, distance);
      if (!world.collision.clear(eye.x, eye.z, .235, false)) continue;
      if (!labels.every(label => {
        const [u, v] = inkMasks.get(label).sample;
        const target = label.localToWorld(new THREE.Vector3(u, v, 0));
        return visibleHits(eye, target).find(opaque)?.object === label;
      })) continue;
      if (parts.every(({ point, material, name, pane }) => {
        const ray = visibleHits(eye, point), part = ray.find(opaque);
        const painted = part?.object.material;
        return ray[0]?.object === pane && painted && (name ? painted.name === name : painted === material);
      })) return { id, floor: world.floor.id, eye: [eye.x, eye.z], at: [x, z] };
    }
    throw new Error('消防柜标识、卷盘、阀门或灭火器在实际站位被遮挡：' + id);
  });
}
