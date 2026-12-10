import { EYE } from '../../../../src/data/floor-levels.js';
import { MAT } from '../../../../src/render/materials/palette.js';

export async function checkStairGround(h, THREE, stairs) {
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const result = { spaces: 0, walkingSamples: 0, floorRays: 0, minimumHeadroom: Infinity };
  const up = new THREE.Vector3(0, 1, 0), down = up.clone().negate();
  const player = h.player, p = player.position;
  try {
    for (const stair of stairs) {
      const level = stair.firstFloor ?? 0, world = h.worlds.get(level), y = world.floor.y;
      const outward = stair.ascending, returning = outward === 'north' ? 'south' : 'north';
      const centre = lane => (stair[lane][0] + stair[lane][1]) / 2;
      const west = [stair.start - .42, centre(returning)];
      const east = [stair.end + .32, centre(returning)];
      const turn = [east[0], centre(outward)];
      assert(await h.go(level, ...west, ...east) !== false, `${stair.id} 梯下场景未就绪`);
      for (const [x, z] of [east, turn, east, west]) {
        const distance = Math.hypot(p.x - x, p.z - z), count = Math.ceil(distance / .025);
        player.yaw = Math.atan2(p.x - x, p.z - z);
        player.keys.add('KeyW'); player.keyDeadline = Infinity;
        for (let i = 0; i < count; i++) {
          player.speed = 1.72;
          player.update(distance / count / 1.72, h.staircases.navigation(world, p), false);
          assert(Math.abs(p.y - y) < .001, `${stair.id} 梯下行走偏离本层地面`);
          result.walkingSamples++;
        }
        player.resetInput();
        assert(Math.hypot(p.x - x, p.z - z) < .003, `${stair.id} 梯下往返受阻：${p.toArray()} → ${[x, z]}`);
      }
      h.scene.updateMatrixWorld(true);
      const meshes = [];
      world.group.traverseVisible(object => { if (object.isMesh) meshes.push(object); });
      const mid = [(stair.start + stair.end) / 2, centre(returning)];
      for (const [x, z] of [west, [stair.start + .16, centre(returning)], mid, east, turn]) {
        const surface = new THREE.Raycaster(new THREE.Vector3(x, y + .085, z), down, 0, .10)
          .intersectObjects(meshes, false).find(hit => hit.face.normal.y > .5);
        assert(surface?.object.material === MAT.terrazzo && Math.abs(surface.point.y - y) < .007,
          `${stair.id} 梯下与平台应为同标高的水磨石：${[x, z]}`);
        if (level === 0) assert(Math.abs(surface.point.y - y - .004) < .001
          && Math.abs(surface.uv.x - x / 2.65) < .0001 && Math.abs(surface.uv.y + z / 2.65) < .0001,
        `${stair.id} B1 水磨石标高或纹理未连续：${[x, z]}`);
        if (x > stair.start) {
          const soffit = new THREE.Raycaster(new THREE.Vector3(x, y + .15, z), up, 0, 5)
            .intersectObject(h.staircases.group, true).find(hit => hit.face.normal.y < -.5);
          const clearance = soffit && soffit.point.y - y;
          assert(clearance > EYE + .1, `${stair.id} 梯下相机净空不足：${[x, z]}`);
          result.minimumHeadroom = Math.min(result.minimumHeadroom, clearance);
        }
        result.floorRays++;
      }
      const nav = h.staircases.navigation(world, p);
      assert(!nav.clear(mid[0], centre(outward)), `${stair.id} 起步梯段下方应保持碰撞`);
      for (const door of world.floor.doors.filter(door => door.locked)) {
        const x = (door.a[0] + door.b[0]) / 2, z = (door.a[1] + door.b[1]) / 2;
        assert(!nav.clear(x, z), `${stair.id} 梯下通行不得绕过出口锁定`);
      }
      result.spaces++;
    }
  } finally { player.resetInput(); }
  assert(result.spaces === 3 && result.floorRays === 15 && result.walkingSamples > 700, '梯下通行检查覆盖不足');
  result.minimumHeadroom = Number(result.minimumHeadroom.toFixed(3));
  return result;
}

export function checkStairTravel(h, THREE, stairs) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { routes: 0, walkingSamples: 0, supportRays: 0, headroomRays: 0, minimumHeadroom: Infinity, groundSamples: 0 };
  h.scene.updateMatrixWorld(true);
  try {
    for (const s of stairs) {
      const low = s.ascending, high = low === 'north' ? 'south' : 'north';
      const centre = lane => (s[lane][0] + s[lane][1]) / 2;
      const west = s.start - .5, east = s.end + .32;
      const bottom = ((s.firstFloor ?? 0) - 1) * 4.5;
      const top = s.id === 'LT3' ? 13.5 : 67.5;
      const up = [[west, centre(low)]];
      for (let base = bottom; base < top; base += 4.5) {
        up.push([east, centre(low)], [east, centre(high)], [west, centre(high)]);
        if (base < top - 4.5) up.push([west, centre(low)]);
      }
      for (const descending of [false, true]) {
        const route = descending ? [...up].reverse() : up;
        h.go(descending ? top / 4.5 + 1 : s.firstFloor ?? 0, ...route[0], ...route[1], descending ? top : bottom);
        const player = h.player, p = player.position;
        for (const point of route.slice(1)) {
          const distance = Math.hypot(point[0] - p.x, point[1] - p.z), count = Math.ceil(distance / .035);
          player.yaw = Math.atan2(p.x - point[0], p.z - point[1]);
          player.keys.add('KeyW'); player.keyDeadline = Infinity;
          for (let i = 0; i < count; i++) {
            const world = h.worlds.get(Math.round(p.y / 4.5) + 1);
            const previous = p.y, dt = distance / count / 1.72;
            player.speed = 1.72; player.update(dt, h.staircases.navigation(world, p), false);
            assert(Math.abs(p.y - previous) <= 2.25 / 14 + .001, `${s.id} 实际上下楼发生跳层`);
            if (i % 8 === 0) {
              const support = new THREE.Raycaster(new THREE.Vector3(p.x, p.y + .04, p.z),
                new THREE.Vector3(0, -1, 0), 0, .10).intersectObject(h.scene, true)
                .find(hit => !hit.object.material.transparent && hit.face.normal.y > .5);
              assert(support && Math.abs(support.point.y - p.y) < .009, `${s.id} 行走路径缺少实际踏面承托：${p.toArray()}`);
              const overhead = new THREE.Raycaster(new THREE.Vector3(p.x, p.y + .18, p.z),
                new THREE.Vector3(0, 1, 0), 0, 5).intersectObject(h.scene, true)
                .find(hit => !hit.object.material.transparent && hit.object.material.metalness < .5 && hit.face.normal.y < -.2);
              if (overhead) {
                const clearance = overhead.point.y - p.y;
                assert(clearance >= 1.95, `${s.id} 实际梯底净空不足：${clearance}m @ ${p.toArray()}`);
                result.minimumHeadroom = Math.min(result.minimumHeadroom, clearance);
              }
              result.supportRays++; result.headroomRays++;
            }
            result.walkingSamples++;
          }
          assert(Math.hypot(p.x - point[0], p.z - point[1]) < .001,
            `${s.id} 实际上下楼受阻：目标${point}，实际${p.toArray()}`);
        }
        assert(Math.abs(p.y - (descending ? bottom : top)) < .001, `${s.id} 实际全程标高不正确`);
        player.resetInput(); result.routes++;
      }
      if (s.firstFloor === 1) {
        assert(!h.basement.floor.stairs.some(stair => stair.id === s.id), 'B1 平面不得显示 LT3');
        assert(!h.staircases.group.getObjectByName('LT3 · B1 预留楼梯间')
          && !h.staircases.group.getObjectByName('LT3 · -4.50–0.00m'), 'LT3 的地下梯段和楼梯间须移除');
        for (const x of [s.start + .45, s.end - .4, east]) {
          const z = centre(high);
          const hit = new THREE.Raycaster(new THREE.Vector3(x, .08, z), new THREE.Vector3(0, -1, 0), 0, .10)
            .intersectObject(h.built[0].group, true)[0];
          assert(hit && Math.abs(hit.point.y) < .002, 'LT3 首层须有实体平地');
          assert(h.staircases.navigation(h.built[0], { x, z, y: 0 }).clear(x, z), 'LT3 首层平地须可通行');
          result.groundSamples++;
        }
      }
    }
    assert(result.routes === 6 && result.walkingSamples > 6000 && result.supportRays > 750, '实际上下楼检查覆盖不足');
    result.minimumHeadroom = Number(result.minimumHeadroom.toFixed(4));
    return result;
  } finally { h.player.resetInput(); h.go(1, 10.95, 1.9, 15.8, 1.9); }
}

export function checkLandingEnclosureJoints(h, THREE, stairs) {
  const result = { platforms: 0, edgeRays: 0, reservedWallRays: 0 };
  h.scene.updateMatrixWorld(true);
  for (const s of stairs) {
    for (const [floorIndex, ring] of s.enclosures.entries()) {
      for (let i = 0; i < ring.length - 1; i++) {
        const a = ring[i], b = ring[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
        const count = Math.ceil(length / .20);
        for (let j = 0; j < count; j++) {
          const t = (j + .5) / count, x = a[0] + dx * t - dz / length * .035, z = a[1] + dz * t + dx / length * .035;
          if (x < s.end + .04) continue;
          const y = floorIndex * 4.5 + 2.25;
          const hit = new THREE.Raycaster(new THREE.Vector3(x, y + .05, z), new THREE.Vector3(0, -1, 0), 0, .08)
            .intersectObject(h.staircases.group, true)[0];
          if (!hit || Math.abs(hit.point.y - y) > .001) throw new Error(`${s.id} ${floorIndex + 1}F 半平台未接到CAD内墙线：${x},${z}`);
          result.edgeRays++;
        }
      }
      result.platforms++;
    }
    for (const level of s.firstFloor === 1 ? ['4F'] : ['B1', '4F']) {
      const loop = s.enclosures[level === 'B1' ? 0 : 2];
      const world = h.worlds.get(level === 'B1' ? 0 : 4);
      const room = world.group;
      for (let i = 0; i < loop.length; i++) {
        const p = loop[i], q = loop[(i + 1) % loop.length], dx = q[0] - p[0], dz = q[1] - p[1], length = Math.hypot(dx, dz);
        if (length < .01) continue;
        for (const t of [.15, .45, .75]) for (const y of [.3, 1.4, 2.7]) {
          const nx = dz / length, nz = -dx / length;
          const from = new THREE.Vector3(p[0] + dx * t - nx * .2, (level === 'B1' ? -4.5 : 13.5) + y, p[1] + dz * t - nz * .2);
          // LT1 and LT3 now retain the real western exit approach/ante-room.
          // The old conservative flight boundary is not another inner wall.
          const approach = i === loop.length - 1 && ['LT1', 'LT3'].includes(s.id);
          const hit = new THREE.Raycaster(from, new THREE.Vector3(nx, 0, nz), 0, approach ? 3.6 : .4).intersectObject(room, true)[0];
          if (!hit) throw new Error(`${s.id} ${level} 预留围护存在空洞：${from.toArray()}`);
          if (approach && s.id === 'LT1' && Math.abs(hit.point.x - 45.72) > .15)
            throw new Error(`${s.id} ${level} 西侧出口通道未延续至FMZ1423墙面：${hit.point.x}`);
          result.reservedWallRays++;
        }
      }
    }
  }
  if (result.platforms !== 9 || result.edgeRays < 200 || result.reservedWallRays < 200) throw new Error('平台及端部围护检查覆盖不足');
  return result;
}
