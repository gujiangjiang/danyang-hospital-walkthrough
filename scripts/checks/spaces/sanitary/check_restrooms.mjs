import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RESTROOMS, fixtureSize, restroomAtDoor } from '../../../../src/spaces/restrooms/public-layouts.js';
import { CollisionMap } from '../../../../src/scene/spatial/collision-map.js';
import { rectangle, span } from '../../../../src/scene/spatial/polygons.js';
import { blocksOpening, footprintsOverlap, openingClearances } from '../../../../src/scene/spatial/opening-clearance.js';

const floors = JSON.parse(fs.readFileSync(new URL('../../../../src/data/generated/plan-data.json', import.meta.url))).floors;
for (const floor of floors) {
  const collision = new CollisionMap(floor.slab);
  for (const poly of [...floor.walls, ...floor.columns, ...floor.partitions, ...floor.glassPartitions]) collision.add(poly);
  for (const w of floor.windows) {
    const edge = span(w.a, w.b);
    collision.add([rectangle(edge.x, edge.z, edge.length, Math.max(w.depth, .055), edge.yaw)]);
  }
  const basins = floor.washbasins.map(b => rectangle(...b.at, .56, .45, b.yaw));
  const clearances = openingClearances(floor);
  const placed = [];
  let total = 0;
  for (const room of RESTROOMS[floor.id]) {
    for (const [x, z] of room.entries) {
      const doors = floor.doors.filter(d => Math.hypot((d.a[0] + d.b[0]) / 2 - x, (d.a[1] + d.b[1]) / 2 - z) < .035);
      assert.equal(doors.length, 1, `${room.id} entry must match an actual CAD door`);
      assert.equal(restroomAtDoor(floor.id, doors[0]), room);
    }
    const kinds = room.fixtures.map(f => f.kind);
    if (room.type === 'men') assert.ok(kinds.includes('squat') && kinds.includes('urinal'), `${room.id}: squat + urinal`);
    if (room.type === 'women') assert.ok(kinds.every(k => ['squat', 'basin'].includes(k)), `${room.id}: female toilets must all be squat`);
    if (room.type === 'accessible') assert.deepEqual(kinds, ['accessible'], `${room.id}: seated toilet with handrails`);
    for (const fixture of room.fixtures) {
      const [w, d] = fixtureSize(fixture), { x, z, yaw } = fixture;
      const footprint = rectangle(x, z, w, d, yaw);
      assert.ok(!blocksOpening(footprint, clearances), `${room.id} ${fixture.kind}: blocks an entry or door swing`);
      assert.ok(![...placed, ...basins].some(p => footprintsOverlap(footprint, p)), `${room.id} ${fixture.kind}: overlaps another fixture`);
      for (let a = -w / 2; a <= w / 2 + .001; a += .04) for (let b = -d / 2; b <= d / 2 + .001; b += .04) {
        assert.ok(collision.clear(x + a * Math.cos(yaw) + b * Math.sin(yaw),
          z - a * Math.sin(yaw) + b * Math.cos(yaw), .005, false), `${room.id} ${fixture.kind}: intersects wall/window/partition`);
      }
      placed.push(footprint); total++;
    }
  }
  console.log(`${floor.id}F: ${RESTROOMS[floor.id].length} 组卫生间、${total} 件洁具及所有入口分区标识通过净空与防重叠检查。`);
}
