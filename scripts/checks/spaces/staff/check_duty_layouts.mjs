import { boundaryDistanceSq, inPolygon as inside, rectangle } from '../../../../src/scene/spatial/polygons.js';
import { blocksOpening, footprintsOverlap, openingClearances } from '../../../../src/scene/spatial/opening-clearance.js';
import { MAT } from '../../../../src/render/materials/palette.js';
import { finish } from '../../../../src/render/materials/finishes.js';

export function checkDutyLayouts(h, THREE, layouts, inPolygon) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const result = { rooms: 0, beds: 0, desks: 0, wardrobes: 0, bedside: 0, reachableBeds: 0 };
  for (const layout of layouts) {
    const world = h.built[layout.floor - 1], root = world.group;
    const room = world.floor.districts.find(r => r.kind === 'duty' && r.poly && inPolygon(r.poly, ...layout.anchor));
    assert(room, '缺少原图值班房：' + layout.name);
    const installed = [];
    root.traverse(o => { if (o.userData.reviewedDuty?.id === layout.id) installed.push(o); });
    const items = installed.filter(o => o.userData.reviewedDuty.role === 'bed');
    const cabinet = installed.find(o => o.userData.reviewedDuty.role === 'wardrobe');
    assert(items.length === layout.beds.length && cabinet, '值班床/衣柜缺失：' + layout.id);
    const bedside = installed.filter(o => o.userData.reviewedDuty.role === 'bedside');
    assert(bedside.length === (layout.bedside ? 1 : 0), '床边柜缺失或重复：' + layout.id);
    for (const item of [...items, cabinet, ...bedside]) {
      const bounds = new THREE.Box3().setFromObject(item);
      for (const x of [bounds.min.x, bounds.max.x]) for (const z of [bounds.min.z, bounds.max.z])
        assert(inPolygon(room.poly, x, z), '整件床柜越过原房间边界：' + item.name);
    }
    if (layout.desk) {
      assert(root.getObjectByName(`${layout.name} · 床尾电脑桌`)?.children.some(o => o.userData.desktopComputer),
        '电脑桌缺失：' + layout.name);
      assert(root.getObjectByName(`${layout.name} · 电脑椅`), '电脑椅缺失：' + layout.name);
      result.desks++;
    }
    if (layout.id.startsWith('ward-duty-')) {
      assert(room.name === '值班室', '病房值班室显示名称错误');
      const computers = [];
      root.traverse(o => { if (o.userData.desktopComputer && inPolygon(room.poly, o.getWorldPosition(new THREE.Vector3()).x,
        o.getWorldPosition(new THREE.Vector3()).z)) computers.push(o); });
      assert(!computers.length, '病房值班房不应保留图外电脑桌');
    }
    for (const [i, bed] of items.entries()) {
      const [x, z, degrees] = layout.beds[i];
      assert(bed.userData.staffBed.domestic && Math.hypot(bed.position.x - x, bed.position.z - z) < .001
        && Math.abs(bed.rotation.y - degrees * Math.PI / 180) < .001, '床位未按CAD定位：' + layout.name);
    }
    // Connected standing space from the entrance-side room area to every bed.
    // Small original rooms are checked with the actual player radius, rather
    // than claiming wheelchair clearance that their CAD width cannot provide.
    const ring = room.poly[0], xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    const left = Math.min(...xs), north = Math.min(...zs), step = .09;
    const nx = Math.ceil((Math.max(...xs) - left) / step), nz = Math.ceil((Math.max(...zs) - north) / step);
    const cells = new Map();
    for (let ix = 0; ix <= nx; ix++) for (let iz = 0; iz <= nz; iz++) {
      const x = left + ix * step, z = north + iz * step;
      if (inPolygon(room.poly, x, z) && world.collision.clear(x, z, .235, false)) cells.set(`${ix},${iz}`, { ix, iz, x, z });
    }
    const doors = world.floor.doors.map(d => ({ x: (d.a[0] + d.b[0]) / 2, z: (d.a[1] + d.b[1]) / 2 }));
    const candidates = [...cells.values()].filter(c => doors.some(d => Math.hypot(d.x - c.x, d.z - c.z) < .75));
    assert(candidates.length, '入口缺少可站立空间：' + layout.name);
    const seen = new Set(), queue = [candidates[0]];
    for (let index = 0; index < queue.length; index++) {
      const c = queue[index], key = `${c.ix},${c.iz}`;
      if (seen.has(key)) continue;
      seen.add(key);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = cells.get(`${c.ix + dx},${c.iz + dz}`);
        if (n && !seen.has(`${n.ix},${n.iz}`)) queue.push(n);
      }
    }
    for (const bed of items) {
      const bounds = new THREE.Box3().setFromObject(bed);
      const reachable = [...seen].some(key => {
        const c = cells.get(key), x = Math.max(bounds.min.x, Math.min(bounds.max.x, c.x));
        const z = Math.max(bounds.min.z, Math.min(bounds.max.z, c.z));
        return Math.hypot(c.x - x, c.z - z) < .42;
      });
      assert(reachable, '入口到床边的行走路径受阻：' + layout.name); result.reachableBeds++;
    }
    result.rooms++; result.beds += items.length; result.wardrobes++; result.bedside += bedside.length;
  }
  return result;
}

export function checkEastDutyRoom(h, THREE) {
  const { floor, group, detailRoot, collision } = h.built[1];
  const name = '东侧急诊值班室';
  const room = floor.districts.find(r => r.kind === 'duty' && r.x === 57.616 && r.z === 14.271)?.poly;
  const view = floor.views.find(v => v.name === name);
  if (!room || !view) throw new Error('建筑15东侧急诊值班室或其地图观察点缺失');

  const beds = [], desks = [], chairs = [], wallMeshes = [];
  const root = detailRoot ?? group;
  const position = new THREE.Vector3();
  root.updateWorldMatrix(true, true);
  root.traverseVisible(o => {
    if (o.isMesh && (o.material === MAT.wall || o.material === finish.panel)) wallMeshes.push(o);
    if (!o.userData.staffBed && !o.userData.officeDesk && o.name !== `${name} · 电脑椅`) return;
    o.getWorldPosition(position);
    if (!inside(room, position.x, position.z)) return;
    if (o.userData.staffBed) beds.push(o);
    else if (o.userData.officeDesk) desks.push(o);
    else chairs.push(o);
  });
  if (beds.length !== 4 || desks.length !== 2 || chairs.length !== 2)
    throw new Error(`东侧急诊值班室须有四床、两套电脑工位；实际：${[beds.length, desks.length, chairs.length]}`);

  // Independent measurements of the four CAD bed outlines and two desk
  // centres. The desks' positive Z axes point away from their walls.
  const matches = (items, positions, tolerance) => positions.every(([x, z, yaw]) => items.some(o =>
    Math.hypot(o.position.x - x, o.position.z - z) < tolerance && Math.cos(o.rotation.y - yaw) > .999));
  if (!matches(beds, [[59.267, 12.846, 0], [59.267, 14.846, Math.PI],
    [56.057, 15.129, Math.PI / 4], [57.514, 16.472, -3 * Math.PI / 4]], .16)
    || beds.some(o => !o.userData.staffBed.domestic || new THREE.Box3().setFromObject(o).max.y - floor.y > .85))
    throw new Error('四张普通床须按建筑15成对沿东墙、斜墙布置');
  if (!matches(desks, [[56.174, 11.885, Math.PI / 4], [57.935, 12.215, 0]], .15))
    throw new Error('两张电脑桌须背靠北墙和入口斜墙，桌面朝室内');
  for (const desk of desks) {
    const intoRoom = desk.getWorldDirection(new THREE.Vector3());
    const computer = desk.children.find(o => o.userData.desktopComputer);
    const seated = chairs.some(chair => {
      const at = desk.worldToLocal(chair.getWorldPosition(new THREE.Vector3()));
      return Math.abs(at.x) < .025 && at.z > .28 && at.z < .40
        && chair.getWorldDirection(new THREE.Vector3()).dot(intoRoom) < -.999;
    });
    if (!seated || !computer || computer.getWorldDirection(new THREE.Vector3()).dot(intoRoom) < .999)
      throw new Error(`${desk.name}的椅子须在室内侧，面向电脑`);

    // Check both ends of the rear edge against the real finished wall.
    const { width, depth } = desk.userData.officeDesk;
    for (const side of [-1, 1]) {
      const at = desk.localToWorld(new THREE.Vector3(side * (width / 2 - .015), 1.12, -depth / 2));
      const hit = new THREE.Raycaster(at, intoRoom.clone().negate(), .001, .025).intersectObjects(wallMeshes, false)[0];
      if (!hit || hit.face.normal.transformDirection(hit.object.matrixWorld).dot(intoRoom) < .995)
        throw new Error(`${desk.name}桌背未沿实际墙面靠墙`);
    }
  }

  const footprint = o => {
    const size = o.userData.staffBed ?? o.userData.officeDesk;
    return rectangle(o.position.x, o.position.z, size?.width ?? .46, size?.length ?? size?.depth ?? .46, o.rotation.y);
  };
  const clearances = openingClearances(floor), furniture = [...beds, ...desks];
  const footprints = furniture.map(footprint);
  if (footprints.some((ring, i) => footprints.slice(i + 1).some(other => footprintsOverlap(ring, other))))
    throw new Error('东侧急诊值班室床桌互相重叠');
  for (const item of [...furniture, ...chairs]) {
    const ring = footprint(item);
    // Room cells are inset from the finished walls; the desk backs above
    // are checked directly against the surface in that margin.
    const tolerance = item.userData.officeDesk ? .04 : .025;
    if (blocksOpening(ring, clearances)
      || ring.some(([x, z]) => !inside(room, x, z) && boundaryDistanceSq(room, x, z) > tolerance ** 2))
      throw new Error(`${item.name}侵入原门洞或房间边界`);
  }

  // Flood the central aisle with the real player radius, starting at the
  // directory's entry view. Each bed and workstation seat must be approachable.
  const step = .06, queue = [[0, 0]], seen = new Set(['0,0']);
  const standing = [];
  for (const [ix, iz] of queue) {
    const x = view.x + ix * step, z = view.z + iz * step;
    if (!inside(room, x, z) || !collision.clear(x, z, .235, false)) continue;
    standing.push([x, z]);
    for (const [a, b] of [[ix - 1, iz], [ix + 1, iz], [ix, iz - 1], [ix, iz + 1]]) {
      const key = `${a},${b}`;
      if (!seen.has(key)) { seen.add(key); queue.push([a, b]); }
    }
  }
  for (const item of [...beds, ...chairs]) {
    const outline = [footprint(item)];
    if (!standing.some(([x, z]) => !inside(outline, x, z) && boundaryDistanceSq(outline, x, z) < .43 ** 2))
      throw new Error(`从入口无法到达床侧或工位：${item.name} (${item.position.x}, ${item.position.z})`);
  }
  return { beds: beds.length, desks: desks.length, chairs: chairs.length, standing: standing.length };
}
