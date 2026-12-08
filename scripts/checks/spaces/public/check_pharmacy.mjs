import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CollisionMap } from '../../../../src/scene/spatial/collision-map.js';
import { inPolygon, rectangle, span } from '../../../../src/scene/spatial/polygons.js';
import { blocksOpening, footprintsOverlap, openingClearances } from '../../../../src/scene/spatial/opening-clearance.js';
import { pharmacyWaitingArea, FLOOR_GUIDES } from '../../../../src/spaces/wayfinding/floor-routes.js';
import { displayName } from '../../../../src/ui/i18n.js';

const floors = JSON.parse(fs.readFileSync(new URL('../../../../src/data/generated/plan-data.json', import.meta.url))).floors;
const floor = floors[0], windows = floor.windows.filter(w => w.type === 'pharmacy');
assert.equal(windows.length, 1, '建筑14仅应恢复原位的发药服务窗');
const window = windows[0], edge = span(window.a, window.b);
assert.ok(Math.abs(edge.length - 2.197) < .001, '保留原图2200的实际矢量端点');
assert.equal(window.worktops.length, 2);
for (const [left, north, right, south] of window.worktops) {
  assert.ok(right < edge.x && right - left > .44 && right - left < .46, '发药桌位于玻璃内侧且保留原图深度');
  assert.ok(north >= window.a[1] && south <= window.b[1], '双桌不得越出原窗两端');
  assert.ok(floor.rooms.some(room => inPolygon(room, (left + right) / 2, (north + south) / 2)));
}

const collision = new CollisionMap(floor.slab);
for (const key of ['walls', 'columns', 'partitions', 'glassPartitions'])
  for (const poly of floor[key]) collision.add(poly);
for (const w of floor.windows) {
  const e = span(w.a, w.b);
  collision.add([rectangle(e.x, e.z, e.length, Math.max(w.depth, .055), e.yaw)]);
}
const waiting = pharmacyWaitingArea(floor), clearances = openingClearances(floor);
const footprints = ['line', 'label', 'collection', 'turn'].map(key => waiting[key]);
for (const footprint of footprints) {
  assert.ok(!blocksOpening(footprint, clearances), '等候标线、文字和转向箭头必须避让两侧门扇及进出净空');
  assert.ok(footprint.every(([x, z]) => collision.clear(x, z, .025, false)), '标线不可压墙或出楼板');
}
for (let i = 0; i < footprints.length; i++)
  for (const other of footprints.slice(i + 1)) assert.ok(!footprintsOverlap(footprints[i], other), '候药文字、黄线和箭头不得互相覆盖');
assert.ok(collision.clear(waiting.x - .55, waiting.z, .235, false), '患者取药位置应容纳完整行走半径');
const arrows = FLOOR_GUIDES[1].arrows;
assert.ok(arrows.filter(r => r.id.startsWith('pharmacy-')).length >= 2
  && arrows.filter(r => r.id.startsWith('pharmacy-')).every(r => r.at[0] > edge.x), '药房地贴应位于患者走廊');
assert.ok(arrows.some(r => r.id === 'imaging-ct') && arrows.some(r => r.id === 'imaging-dr'), '保留CT与DR入口导引');
assert.equal(displayName('急诊药房取药窗口', 'en'), 'Emergency Pharmacy Collection Window');
assert.ok(floors.slice(1).every(f => !pharmacyWaitingArea(f)), '仅一层新增药房候药标线');
console.log('急诊药房原图双桌、2200窗洞、取药站位、候药标线及相邻门扇净空通过检查。');
