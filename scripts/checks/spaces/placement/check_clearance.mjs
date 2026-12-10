import assert from 'node:assert/strict';
import fs from 'node:fs';
import { blocksOpening, footprintsOverlap, openingClearances } from '../../../../src/scene/spatial/opening-clearance.js';
import { boundaryDistanceSq, rectangle, span } from '../../../../src/scene/spatial/polygons.js';

const floors = JSON.parse(fs.readFileSync(new URL('../../../../src/data/generated/plan-data.json', import.meta.url))).floors;
const unit = rectangle(0, 0, 2, 2);
assert.ok(footprintsOverlap(unit, rectangle(0, 0, .2, .2)), 'A fully enclosed footprint overlaps');
assert.ok(footprintsOverlap(unit, rectangle(1.5, 0, 2, .2, Math.PI / 4)), 'Rotated furniture edge overlaps');
assert.ok(!footprintsOverlap(unit, rectangle(3, 0, 2, 2)), 'Separated footprints stay separate');
assert.ok(!footprintsOverlap(unit, rectangle(2, 0, 2, 2)), 'Touching edges do not overlap');

const ground = openingClearances(floors[0]);
const wound = ground.find(o => Math.abs(o.x - 4.2585) < .01 && Math.abs(o.z - 32.7) < .01);
assert.ok(wound, '建筑14 清创室与创伤科之间的原门洞必须保留');
assert.ok(blocksOpening(rectangle(4.34, 31.485, .72, 1.92), [wound]),
  '回归：床中心离门超过 0.73 m，床尾仍可能堵门');
assert.ok(!blocksOpening(rectangle(2.5, 31.035, .78, 2.16, Math.PI / 2), ground),
  '清创室横向手术床须避开两个入口');

const debridementItems = [
  ['清创小推车', rectangle(4.37, 30.285, .72, .54)],
  ['南侧实墙玻璃器械操作柜', rectangle(1.35, 32.29, 1.64, .66, Math.PI)],
  ['床侧帘轨', rectangle(2.50, 30.55, 1.95, .045)],
];
for (const [name, footprint] of debridementItems) {
  assert.ok(!blocksOpening(footprint, ground), `清创室 ${name} 不得侵入门洞或门扇净空`);
}
console.log('清创室推车、器械柜与床侧帘轨避让门口通过检查。');
for (const x of [.55, 1.35, 2.15]) {
  assert.ok(floors[0].walls.some(wall => boundaryDistanceSq(wall, x, 32.603) < .035 ** 2),
    '玻璃器械柜背板必须沿连续实墙安装');
}
const cabinet = rectangle(1.35, 32.272, 1.625, .662);
for (const window of floors[0].windows) {
  const edge = span(window.a, window.b);
  assert.ok(!footprintsOverlap(cabinet, rectangle(edge.x, edge.z, edge.length, window.depth, edge.yaw)),
    '清创室器械操作柜不得遮挡或碰撞窗户');
}
console.log('清创室玻璃器械柜实墙固定与窗户避让通过检查。');

for (const floor of floors) {
  const clearances = openingClearances(floor);
  assert.equal(clearances.length, floor.doors.length + (floor.passages?.length || 0));
  for (const opening of clearances) {
    assert.ok(blocksOpening(rectangle(opening.x, opening.z, .05, .05), [opening]), '门洞中心不可摆放家具');
    const { dx, dz, length, item } = opening;
    const reach = (item.depth || .18) / 2 + .45;
    for (const side of [-1, 1]) {
      assert.ok(blocksOpening(rectangle(opening.x - dz * reach * side,
        opening.z + dx * reach * side, .04, .04), [opening]), '入口两侧都必须保留进出空间');
    }
    if (item.type && !['slide', 'auto'].includes(item.type)) {
      const share = item.pair ? Math.max(item.split ?? .5, 1 - (item.split ?? .5)) : 1;
      const swing = (length - .049) * share * .95 * item.swing;
      assert.ok(blocksOpening(rectangle(opening.x - dz * swing,
        opening.z + dx * swing, .04, .04), [opening]), '门扇开启投影必须避让');
    }
  }
  console.log(`${floor.id}F: ${floor.doors.length} 扇门与 ${floor.passages?.length || 0} 处无扇门洞净空规则通过检查。`);
}
console.log('整件家具、旋转占地、双向进出、门扇开启与清创室床尾回归检查通过。');
