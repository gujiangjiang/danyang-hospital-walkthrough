import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const [{ FLOORS, FRAME_FLOORS }, { currentRoom }, { inPolygon }, officesModule] = await Promise.all([
    server.ssrLoadModule('/src/data/plan.js'),
    server.ssrLoadModule('/src/interaction/navigation/room-location.js'),
    server.ssrLoadModule('/src/scene/spatial/polygons.js'),
    server.ssrLoadModule('/src/spaces/staff/offices/layouts.json'),
  ]);
  let cells = 0, districts = 0, stairs = 0;
  for (const floor of [...FLOORS, ...FRAME_FLOORS]) {
    for (const room of floor.districts) {
      if (!(room.locationPoly || room.poly)) continue;
      const found = currentRoom(floor, room.x, room.z);
      assert(Number.isFinite(found.area) && found.area > 0,
        `${floor.id}F ${room.name} must have a positive enclosed area (${found.area})`);
      districts++;
    }
    for (const poly of floor.rooms ?? []) {
      const ring = poly[0], xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
      let at;
      for (let iz = 1; iz <= 24 && !at; iz++) for (let ix = 1; ix <= 24 && !at; ix++) {
        const x = Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * ix / 25;
        const z = Math.min(...zs) + (Math.max(...zs) - Math.min(...zs)) * iz / 25;
        if (inPolygon(poly, x, z)) at = [x, z];
      }
      if (!at) continue;
      const found = currentRoom(floor, ...at);
      assert(Number.isFinite(found.area) && found.area > 0,
        `${floor.id}F enclosed plan cell needs an area at ${at}: ${found.name} / ${found.area}`);
      cells++;
    }
  }

  const at = (floor, x, z) => currentRoom(FLOORS[floor - 1], x, z);
  assert.equal(at(1, 32.093, 20.867).name, '抢救大厅 · 治疗室', '1F treatment room name');
  assert.equal(at(1, 7.777, 2.228).name, '急诊走廊', 'DT5 vestibule is a corridor');
  assert.equal(at(1, 8.315, 34.185).name, '急诊走廊', 'northwest vestibule is a corridor');
  assert.equal(at(1, 49.255, 6.804).name, '病员电梯厅 · 走廊', 'east vestibule joins lift hall');
  assert.equal(at(3, 18.652, 18.822).name, '急诊医生办公室', 'physician office name');
  assert.equal(at(3, 15.037, 37.605).name, 'EICU医生办公室', 'EICU office name');
  for (const office of officesModule.default) assert.equal(currentRoom(FLOORS[office.floor - 1], ...office.anchor).name,
    office.name, `${office.id} office display name`);
  assert.equal(at(3, 17.83, .80).name, '301病房卫生间', 'patient bathroom name');
  assert.equal(at(3, 17.93, 2.49).name, '301病房', 'patient room name');
  assert.equal(at(1, 17.157, 45).area, undefined, 'open emergency forecourt has no room area');
  assert.equal(at(1, 42, 26).name, '住院部门厅 · 挑空', 'inpatient atrium name');
  assert(Number.isFinite(at(1, 42, 26).area) && at(1, 42, 26).area > 0, 'inpatient atrium area');
  for (const floor of FLOORS) for (const stair of floor.stairs) {
    const [x, z] = stair.bounds;
    const sample = floor.id >= 1 && floor.id <= 3
      ? stair.enclosures[floor.id - 1].reduce(([a, b], [c, d]) => [a + c / stair.enclosures[floor.id - 1].length,
        b + d / stair.enclosures[floor.id - 1].length], [0, 0])
      : [x, z];
    const found = currentRoom(floor, ...sample);
    assert(found.kind === 'stair' && found.area > 0, `${floor.id}F ${stair.id} stairwell area/name`);
    stairs++;
  }
  console.log(`定位与面积通过：${districts}个有名空间、${cells}个原图室内分区、${stairs}个楼梯间；治疗室、办公室、病房、卫生间、走廊、天井与室外规则通过。`);
} finally {
  await server.close();
}
