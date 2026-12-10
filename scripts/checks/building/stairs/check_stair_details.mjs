import { floorElevation } from '../../../../src/data/floor-levels.js';
import { MAT } from '../../../../src/render/materials/palette.js';
import { finish } from '../../../../src/render/materials/finishes.js';

export function checkHandrailJoints(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { junctions: 0, terminalJunctions: 0, startCaps: 0, railSamples: 0, flights: 0, posts: 0, caps: 0 };
  h.scene.updateMatrixWorld(true);
  const paths = [], posts = [];
  h.staircases.group.traverse(o => {
    if (!o.userData.handrails) return;
    const toWorld = p => o.localToWorld(new THREE.Vector3(...p)).toArray();
    const { paths: localPaths, posts: localPosts } = o.userData.handrails;
    const tread = localPaths.some(([a, b]) => Math.abs(a[1] - b[1]) > .5);
    paths.push(...localPaths.map(path => path.map(toWorld)));
    posts.push(...localPosts.map(({ foot, top }) => ({ foot: toWorld(foot), top: toWorld(top), group: o, tread })));
  });
  const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < .0001);
  const down = new THREE.Vector3(0, -1, 0);
  for (const path of paths) for (let i = 1; i < path.length; i++) {
    const a = new THREE.Vector3(...path[i - 1]), b = new THREE.Vector3(...path[i]);
    for (const t of [0, .02, .25, .5, .75, .98, 1]) {
      const at = a.clone().lerp(b, t), from = at.clone().add(new THREE.Vector3(0, .05, 0));
      assert(new THREE.Raycaster(from, down, 0, .065)
        .intersectObject(h.staircases.group, true).some(hit => hit.object.material === MAT.steel),
      '扶手中心线或接头缺少实际连杆：' + at.toArray()); result.railSamples++;
    }
  }
  for (const path of paths.filter(p => p.length === 2 && Math.abs(p[0][1] - p[1][1]) > .5)) {
    const [a, b] = path, run = b[0] - a[0];
    const stations = posts.filter(({ top, tread }) => {
      const t = (top[0] - a[0]) / run;
      return tread && t > 0 && t < 1 && Math.abs(top[2] - a[2]) < .0001
        && Math.abs(top[1] - a[1] - (b[1] - a[1]) * t) < .0001;
    }).map(({ foot }) => (foot[0] - a[0]) * 14 / run).sort((left, right) => left - right);
    assert(stations.length === 5 && stations.every((step, i) => Math.abs(step - (1.5 + i * 3)) < .001),
      '每跑立杆须在第2、5、8、11、14级踏面中心：' + JSON.stringify({ path, stations }));
    result.flights++;
    const stair = h.staircases.at(a[0], a[2]);
    const firstRail = floorElevation(stair.firstFloor ?? 0) + .98;
    const topRail = floorElevation(stair.id === 'LT3' ? 4 : 16) + .98;
    for (const endpoint of path) {
      // Only the first uphill rail starts without a neighboring rail.
      if (endpoint === a && Math.abs(endpoint[1] - firstRail) < .0001) {
        result.startCaps++;
        continue;
      }
      const landing = paths.find(other => other !== path && other.some(point => same(point, endpoint)));
      assert(landing, `${stair.id} 梯段与平台扶手端点未连接：${endpoint}`);
      result.junctions++;
      if (Math.abs(endpoint[1] - topRail) >= .0001) continue;
      const north = stair.ascending === 'north';
      const outer = stair[stair.ascending][north ? 0 : 1];
      assert(landing.some(([x, y, z]) => x < stair.start && Math.abs(y - topRail) < .0001 && Math.abs(z - outer) < .08),
        `${stair.id} 顶层扶手未接到横向防护栏杆`);
      const [low, high] = stair[north ? 'south' : 'north'];
      const forward = new THREE.Vector3(1, 0, 0);
      for (const offset of [-.20, 0, .20]) {
        const from = new THREE.Vector3(stair.start - .35, topRail, (low + high) / 2 + offset);
        assert(!new THREE.Raycaster(from, forward, 0, .6).intersectObject(h.staircases.group, true)
          .some(hit => hit.object.material === MAT.steel), `${stair.id} 顶层下行入口被横栏挡住`);
      }
      result.terminalJunctions++;
    }
  }
  for (const { foot, top, group, tread } of posts) {
    const [x, y, z] = foot;
    const cast = (dx, dz, target) => new THREE.Raycaster(new THREE.Vector3(x + dx, y + .03, z + dz), down, 0, .04)
      .intersectObject(target, true);
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const rim = i % 2 === 0, radius = rim ? .031 : .026;
      const hits = cast(radius * Math.cos(angle), radius * Math.sin(angle), tread ? group : h.scene);
      const [cap] = hits;
      assert(cap?.object.material === MAT.steel && (rim || Math.abs(cap.point.y - y - .014) < .001),
        '圆盖座缺失、偏心或不贴合杆脚：' + foot);
      const support = hits.find(hit => hit.face.normal.y > .5 && (tread
        ? hit.object.material === finish.stairTread : hit.object.material.metalness < .5));
      assert(support && Math.abs(support.point.y - y) < .006, '圆盖座须完全落在真实踏步或平台上：' + foot);
      assert(!hits.some(hit => hit.object.material === finish.frame), '圆盖座压到踏步前沿金属条：' + foot);
    }
    assert(!cast(.024, .024, group).some(hit => hit.object.material === MAT.steel), '竖杆底座须为圆形：' + foot);
    result.caps++;
    assert(top[1] - foot[1] > .76, '扶手立杆过短'); result.posts++;
  }
  const unique = new Set(posts.map(({ foot, top }) => [...foot, ...top].map(v => v.toFixed(5)).join(',')));
  assert(unique.size === posts.length, '扶手交接处存在重叠立杆');
  // 70 flights × 5 posts, 32 intermediate landings × 2, and 3 end guards × 4.
  assert(result.junctions === 137 && result.terminalJunctions === 3 && result.startCaps === 3
    && result.flights === 70 && result.posts === 426 && result.caps === result.posts && result.railSamples === 1470,
    '楼梯扶手连接、临空防护或立杆检查覆盖不足：' + JSON.stringify(result));
  return result;
}

export function checkWallSideRails(h, THREE, stairs) {
  const result = { landings: 0, clearRays: 0 };
  h.scene.updateMatrixWorld(true);
  for (const s of stairs) for (const base of [-4.5, 0, 4.5, 9].slice(s.firstFloor ?? 0)) {
    for (let i = 0; i < s.turn.length - 1; i++) {
      const p = s.turn[i], q = s.turn[i + 1], dx = q[0] - p[0], dz = q[1] - p[1];
      const length = Math.hypot(dx, dz), nx = dz / length, nz = -dx / length;
      const count = Math.ceil(length / .18);
      for (let j = 1; j < count; j++) for (const height of [.48, .98]) {
        const t = j / count, x = p[0] + dx * t - nx * .18, z = p[1] + dz * t - nz * .18;
        const hit = new THREE.Raycaster(new THREE.Vector3(x, base + 2.25 + height, z),
          new THREE.Vector3(nx, 0, nz), 0, .25).intersectObject(h.staircases.group, true)
          .find(hit => hit.object.material.metalness > .5);
        if (hit) throw new Error(`${s.id} ${base}m 半平台靠墙仍有栏杆：${hit.point.toArray()}`);
        result.clearRays++;
      }
    }
    result.landings++;
  }
  if (result.landings !== 11 || result.clearRays < 400) throw new Error('靠墙栏杆检查覆盖不足');
  return result;
}

export function checkStairSoffits(h, THREE, stairs) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { flights: 0, treads: 0, soffitSamples: 0, landingEdges: 0 };
  h.scene.updateMatrixWorld(true);
  for (const s of stairs) for (const base of [-4.5, 0, 4.5, 9].slice(s.firstFloor ?? 0)) {
    const assembly = h.staircases.group.getObjectByName(`${s.id} · ${base.toFixed(2)}–${(base + 4.5).toFixed(2)}m`);
    for (const lane of ['north', 'south']) {
      const ascending = lane === s.ascending, nearY = base + (ascending ? 0 : 4.5), farY = base + 2.25;
      const z = (s[lane][0] + s[lane][1]) / 2;
      for (let i = 0; i < 14; i++) {
        const t = (i + .5) / 14, x = s.start + (s.end - s.start) * t;
        const topY = base + (ascending ? i + 1 : 28 - i) * 2.25 / 14;
        const tread = new THREE.Raycaster(new THREE.Vector3(x, topY + .08, z), new THREE.Vector3(0, -1, 0), 0, .12)
          .intersectObject(h.staircases.group, true)[0];
        assert(tread && Math.abs(tread.point.y - topY) < .001, '踏步改底后不得改变原踏面标高'); result.treads++;
      }
      for (const t of [.03, .13, .26, .42, .58, .74, .87, .97]) {
        const x = s.start + (s.end - s.start) * t, y = nearY + (farY - nearY) * t - .22;
        const hit = new THREE.Raycaster(new THREE.Vector3(x, y - .08, z), new THREE.Vector3(0, 1, 0), 0, .12)
          .intersectObject(h.staircases.group, true)[0];
        const normal = hit?.face.normal;
        assert(hit && Math.abs(hit.point.y - y) < .001 && normal.y < -.5
          && Math.abs(normal.z) < .001 && Math.abs(normal.x / normal.y + (farY - nearY) / (s.end - s.start)) < .002,
        '梯底必须保留连续斜面，不得安装凸出的灯具或吊顶');
        assert(hit.object.material.color.getHex() === 0xf3f1ea, '斜梯底须使用与墙面相同的白色涂层');
        result.soffitSamples++;
      }
      result.flights++;
    }
    const x = s.end + .16, z = (s.bounds[1] + s.bounds[3]) / 2;
    const hit = new THREE.Raycaster(new THREE.Vector3(x, base + 2.25 - .3, z), new THREE.Vector3(0, 1, 0), 0, .15)
      .intersectObject(assembly, true)[0];
    assert(hit && Math.abs(hit.point.y - (base + 2.25 - .22)) < .001, '半平台须有与梯底连接的实体厚度');
    result.landingEdges++;
  }
  return result;
}

export function checkFlightWallJoints(h, THREE, stairs, floorId = null) {
  const result = { flights: 0, treads: 0, wallFaces: 0 };
  h.scene.updateMatrixWorld(true);
  for (const s of stairs) for (const [index, ring] of s.enclosures.entries()) {
    if (floorId !== null && index + 1 !== floorId) continue;
    const base = index * 4.5;
    const assembly = h.staircases.group.getObjectByName(`${s.id} · ${base.toFixed(2)}–${(base + 4.5).toFixed(2)}m`);
    for (const lane of ['north', 'south']) {
      const north = lane === 'north', wallZ = north ? ring[0][1] : ring.at(-1)[1];
      const z = wallZ + (north ? .006 : -.006), direction = new THREE.Vector3(0, 0, north ? -1 : 1);
      for (let i = 0; i < 14; i++) {
        const x = s.start + (s.end - s.start) * (i + .5) / 14;
        const y = base + (lane === s.ascending ? i + 1 : 28 - i) * 2.25 / 14;
        const tread = new THREE.Raycaster(new THREE.Vector3(x, y + .04, z), new THREE.Vector3(0, -1, 0), 0, .06)
          .intersectObject(assembly, true)[0];
        if (!tread || Math.abs(tread.point.y - y) > .001)
          throw new Error(`${s.id} ${index + 1}F ${lane} 第${i + 1}踏步与墙之间存在裂缝`);
        const wallY = Math.min(y + .09, base + 4.5 - .01);
        const wall = new THREE.Raycaster(new THREE.Vector3(x, wallY, wallZ - direction.z * .10), direction, 0, .12)
          .intersectObject(h.built[index].group, true)[0];
        if (!wall || Math.abs(wall.point.z - wallZ) > .009)
          throw new Error(`${s.id} ${index + 1}F 踏步接边偏离真实CAD墙面`);
        result.treads++; result.wallFaces++;
      }
      result.flights++;
    }
  }
  return result;
}

export function checkStairCeilings(h, THREE, stairs) {
  const result = { panels: 0, finishes: 0, paintedRoofs: 0 };
  h.scene.updateMatrixWorld(true);
  for (const { id, start, end, bounds } of stairs) {
    const lights = h.staircases.lights.get(id);
    if (lights.length !== (id === 'LT3' ? 7 : 33) || lights.some(({ x }) => x > start && x < end))
      throw new Error(`${id} 吊顶灯具必须只出现在平台上方`);
    for (const { x, y, z, targetY } of lights) {
      const hitAt = x => new THREE.Raycaster(new THREE.Vector3(x, targetY + 1.67, z),
        new THREE.Vector3(0, 1, 0), 0, 6).intersectObject(h.scene, true).find(hit => !hit.object.material.transparent);
      const panel = hitAt(x);
      if (!panel || Math.abs(panel.point.y - y - .16) > .002 || !panel.object.material.emissive?.getHex())
        throw new Error(`${id} 楼梯没有可见灯具：${[x, y, z]}`);
      const finish = hitAt(x + .34);
      if (!finish || Math.abs(finish.point.y - panel.point.y) > .002 || !finish.object.material.map || finish.object.material.emissive?.getHex())
        throw new Error(`${id} 灯板未与装饰吊顶齐平：${[x, y, z]}`);
      result.panels++;
      result.finishes++;
    }
    const roof = Math.max(...lights.map(({ y }) => y));
    const centre = new THREE.Vector3((start + end) / 2, roof - 1, (bounds[1] + bounds[3]) / 2);
    const paint = new THREE.Raycaster(centre, new THREE.Vector3(0, 1, 0), 0, 2).intersectObject(h.scene, true)[0];
    if (!paint || paint.object.material.color.getHex() !== 0xf3f1ea || paint.point.y <= roof + .16)
      throw new Error(`${id} 井顶梯段上方须保留白色涂层`);
    result.paintedRoofs++;
  }
  return result;
}
