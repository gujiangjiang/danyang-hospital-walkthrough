import { clinicalOpening } from '../../../../src/building/clinical/layout.js';
import { clinicalFinish } from '../../../../src/building/clinical/shell.js';
import { OBB } from 'three/addons/math/OBB.js';

// Run in the actual browser scene, after batching and with both door modes.
export function checkMedicalDoors(h, THREE, sourceFloors, doorRoom) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const b = h.built[1], assemblies = [];
  const stickerName = '当心电离辐射';
  let radiationStickers = 0;
  for (const world of h.built) world.group.traverse(node => {
    if (node.userData.medicalSlide) assemblies.push({ node, world });
    if (node.name === stickerName) radiationStickers++;
  });
  assert(assemblies.length === 5 && h.built.reduce((sum, w) => sum + w.doorControls.length, 0) === 6,
    '手术室、DSA主门、CT及DR须有5樘外侧横拉门，手术室及DSA主门保留6处脚踏槽');
  assert(radiationStickers === assemblies.length, '五樘横拉门仅在房间外侧各贴一张电离辐射标志');
  const counts = { doors: 0, handles: 0, handleVertices: 0, recesses: 0, recessRays: 0,
    walkingSamples: 0, footModes: 0, footApproaches: 0, parkingSamples: 0, trackSamples: 0,
    trackOverhangs: 0, revealFinishRays: 0, closedCoverRays: 0, casingSurfaceRays: 0, stickerFaceRays: 0,
    sealProfiles: 0, adjacentDoorCombinations: 0, adjacentMeshPairs: 0, limitedDoors: 0, movingCollisionSamples: 0 };
  const close = door => { door.hold = 0; door.update(10, null, 'manual'); };
  for (const world of h.built) for (const door of world.doors) close(door);
  h.scene.updateMatrixWorld(true);
  const washItem = b.floor.doors.find(d => Math.hypot((d.a[0] + d.b[0]) / 2 + .030,
    (d.a[1] + d.b[1]) / 2 - 26.3315) < .002);
  const washDoor = b.doors.find(d => Math.hypot(d.x + .030, d.z - 26.3315) < .002);
  const washNode = b.group.children[1].children.find(o => Math.hypot(o.position.x + .030, o.position.z - 26.3315) < .002);
  const washLeaf = washNode?.children.flatMap(p => p.children).find(o => o.name === 'or 门扇');
  assert(washItem?.type === 'swing' && !washItem.pair && washItem.swing === -1 && !washItem.medicalSlide
    && washDoor.controls.length === 0 && washLeaf && !washNode.getObjectByName('横拉门上导轨'),
    '洗消侧门须为无轨道、无脚踏槽的单扇内开门');
  for (const mode of ['manual', 'auto']) {
    close(washDoor);
    if (mode === 'manual') washDoor.activate();
    washDoor.update(.5, { x: washDoor.x - .6, z: washDoor.z }, mode);
    h.scene.updateMatrixWorld(true);
    const tip = washLeaf.localToWorld(new THREE.Vector3(.35, 1, 0));
    assert(washDoor.open === 1 && washLeaf.parent.rotation.y > 1.4 && tip.x > washDoor.x + .7,
      '洗消侧门须向手术室内转动开启');
    for (let i = 0; i <= 24; i++) assert(b.collision.clear(washDoor.x - .6 + 1.2 * i / 24, washDoor.z),
      '洗消侧门打开后须双向可通行');
    close(washDoor);
  }
  const sideItem = b.floor.doors.find(d => Math.hypot((d.a[0] + d.b[0]) / 2 - 21.3,
    (d.a[1] + d.b[1]) / 2 - 36.6435) < .002);
  const sideDoor = b.doors.find(d => Math.hypot(d.x - 21.3, d.z - 36.6435) < .002);
  const sideNode = b.group.children[1].children.find(o => Math.hypot(o.position.x - 21.3, o.position.z - 36.6435) < .002);
  const sideLeaf = sideNode?.children.flatMap(p => p.children).find(o => o.name === 'dsa 门扇');
  assert(sideItem?.type === 'swing' && !sideItem.pair && sideItem.swing === 1 && !sideItem.medicalSlide
    && sideDoor.controls.length === 0 && sideLeaf && !sideNode.getObjectByName('横拉门上导轨'),
    'DSA小门须为原洞口北侧铰链、无轨道无脚踏的单扇内开门');
  for (const mode of ['manual', 'auto']) {
    close(sideDoor);
    if (mode === 'manual') sideDoor.activate();
    sideDoor.update(.5, { x: sideDoor.x + .65, z: sideDoor.z }, mode);
    h.scene.updateMatrixWorld(true);
    const tip = sideLeaf.localToWorld(new THREE.Vector3(.35, 1, 0));
    assert(sideDoor.open === 1 && sideLeaf.parent.rotation.y < -1.4 && tip.x < sideDoor.x - .7,
      'DSA小门须向DSA西侧室内旋转开启');
    for (let i = 0; i <= 32; i++) assert(b.collision.clear(sideDoor.x - .85 + 1.70 * i / 32, sideDoor.z),
      'DSA小门须保留室内外双向通行');
    close(sideDoor);
  }
  for (const { node, world: b } of assemblies) {
    const { width, height, direction, face, depth, footSwitch, travel, fullTravel, openLimit,
      standoff, overlap, parkGap, leafWidth, leafHeight } = node.userData.medicalSlide;
    const door = b.doors.find(d => Math.hypot(d.x - node.position.x, d.z - node.position.z) < .002);
    const cad = sourceFloors[b.floor.id - 1].doors.find(d => Math.hypot((d.a[0] + d.b[0]) / 2 - door.x,
      (d.a[1] + d.b[1]) / 2 - door.z) < .002);
    const item = b.floor.doors.find(d => Math.hypot((d.a[0] + d.b[0]) / 2 - door.x,
      (d.a[1] + d.b[1]) / 2 - door.z) < .002);
    const edge = { x: door.x, z: door.z, dx: (item.b[0] - item.a[0]) / width, dz: (item.b[1] - item.a[1]) / width };
    assert(doorRoom(b.floor, item, edge).outward === face, '门扇和轨道须装于真实房间外侧：' + door.label);
    const leaf = node.children.flatMap(p => p.children).find(o => /^(or|dsa|shielded) 门扇$/.test(o.name));
    assert(cad && Math.abs(Math.hypot(cad.a[0] - cad.b[0], cad.a[1] - cad.b[1]) - width) < .001,
      '横拉门必须沿原图门洞保留净宽');
    const track = node.getObjectByName('横拉门上导轨');
    assert(leaf && track && door.controls.length === (footSwitch ? 2 : 0), '横拉门缺少单扇、导轨或对应脚踏开关');
    const stickers = leaf.children.filter(o => o.name === stickerName);
    const glass = leaf.getObjectByName('透明观察窗');
    assert(glass && stickers.length === 1 && stickers[0].position.z * face > .026,
      '横拉门仅在真实房间外侧贴一张标志，须随门扇移动：' + door.label);
    for (const sticker of stickers) {
      const { x, y } = sticker.position;
      assert(Math.abs(x - glass.position.x) < .001 && y - sticker.scale.y / 2 > glass.position.y + glass.scale.y / 2 + .022
        && y + sticker.scale.y / 2 + leaf.position.y < height + .025 && Math.cos(sticker.rotation.y) * face > .99
        && sticker.material.alphaTest > 0, '贴纸须朝外并完整落在观察窗正上方的实心门板：' + door.label);
      const point = sticker.getWorldPosition(new THREE.Vector3());
      const normal = new THREE.Vector3(0, 0, face).transformDirection(node.matrixWorld);
      for (const side of [-1, 1]) {
        const hit = new THREE.Raycaster(point.clone().addScaledVector(normal, side * .12),
          normal.clone().multiplyScalar(-side), 0, .25).intersectObject(leaf, true)[0];
        assert(side > 0 ? hit?.object === sticker : hit && hit.object !== sticker && !hit.object.material.transparent,
          '标志须门外可见，门内只见实心门板：' + door.label);
        counts.stickerFaceRays++;
      }
    }
    const closedBox = new THREE.Box3().setFromObject(leaf).applyMatrix4(node.matrixWorld.clone().invert());
    assert(Math.abs(closedBox.min.x + width / 2 + overlap) < .001 && Math.abs(closedBox.max.x - width / 2 - overlap) < .001
      && closedBox.max.y > height + .024 && closedBox.min.y >= .007 && closedBox.min.y < .009,
      '表装横拉门须按各门位覆盖量遮住原门洞，上方覆盖25mm、下方仅留8mm运行间隙');
    assert(Math.abs(standoff - .055) < .001, '门板中心须距墙面55mm，不能为避墙角将整块门板外移');
    assert(Math.abs(overlap - .04) < .0001, '五樘门统一保留每侧40mm关闭覆盖边，不能为停靠缩小门板');
    const seal = node.getObjectByName('横拉门门边密封框');
    assert(seal?.children.length === 3, '横拉门须保留三边薄密封条');
    for (const strip of seal.children) {
      const bounds = new THREE.Box3().setFromObject(strip).applyMatrix4(node.matrixWorld.clone().invert());
      assert(bounds.max.z - bounds.min.z <= .0121
        && Math.abs(Math.min(bounds.min.z * face, bounds.max.z * face) - depth / 2) < .001,
        '密封条须贴墙且不厚于12mm，禁止填实墙面至门板背面的空隙：' + door.label);
      counts.sealProfiles++;
    }
    const descendsFromLeaf = object => {
      for (let p = object; p; p = p.parent) if (p === leaf) return true;
      return false;
    };
    for (const side of [-1, 1]) for (const x of [-width / 2 + .002, 0, width / 2 - .002]) {
      for (const y of [.02, 1.10, height - .01]) {
        const from = node.localToWorld(new THREE.Vector3(x, y, side * (depth / 2 + .65)));
        const ray = new THREE.Raycaster(from, new THREE.Vector3(0, 0, -side).transformDirection(node.matrixWorld), 0, 1.6);
        const hit = ray.intersectObject(node, true)[0];
        assert(hit && descendsFromLeaf(hit.object), '关门后门洞边缘与上方不得透过缝隙：' + door.label);
        counts.closedCoverRays++;
      }
    }
    const trackBox = new THREE.Box3().setFromObject(track);
    const localBox = trackBox.clone().applyMatrix4(node.matrixWorld.clone().invert());
    assert(Math.min(localBox.min.z * face, localBox.max.z * face) >= depth / 2 - .001,
      '导轨外壳须完整处于房间外墙面之外');
    assert(Math.abs(Math.min(localBox.min.z * face, localBox.max.z * face) - depth / 2 - .004) < .001,
      '五樘轨道须统一贴墙安装，仅留4mm安装缝：' + door.label);
    // Check the installed exterior skin. Drawing order or polygon offsets
    // would hide, rather than remove, overlapping end-cap/casing faces.
    const length = track.userData.medicalTrack.length;
    const halfDepth = track.userData.medicalTrack.depth / 2;
    assert(Math.abs(halfDepth * 2 - .15) < .0001 && Math.abs(localBox.max.z - localBox.min.z - .15) < .001,
      '全部五樘横拉门轨道外壳实际深度须为150mm');
    const uniqueSkin = (point, normal) => {
      const target = track.localToWorld(point);
      const n = normal.transformDirection(track.matrixWorld);
      const hits = new THREE.Raycaster(target.clone().addScaledVector(n, .10), n.clone().negate(), 0, .102)
        .intersectObject(track, true).filter(hit => Math.abs(hit.distance - .10) < .0001);
      assert(new Set(hits.map(hit => hit.object.id)).size === 1,
        '轨道外壳与端盖不得存在同一外表面的重复绘制：' + door.label);
      counts.casingSurfaceRays++;
    };
    for (const end of [-1, 1]) {
      for (const y of [-.075, .013, .075]) for (const z of [-.04, -.011, .025, .05])
        uniqueSkin(new THREE.Vector3(end * length / 2, y, z), new THREE.Vector3(end, 0, 0));
      for (const x of [.006, .013, .021, .04]) {
        uniqueSkin(new THREE.Vector3(end * (length / 2 - x), .013, halfDepth), new THREE.Vector3(0, 0, 1));
        uniqueSkin(new THREE.Vector3(end * (length / 2 - x), .105, -.01), new THREE.Vector3(0, 1, 0));
      }
    }
    // Include the ends and the wall return; sparse interior samples missed
    // the old casing embedded in the north operating-room wall projection.
    const railSteps = Math.ceil(length / .01);
    for (let i = 0; i <= railSteps; i++) for (const y of [-.08, 0, .08]) {
      const from = track.localToWorld(new THREE.Vector3((i / railSteps - .5) * (length - .002), y, halfDepth - .001));
      const inward = new THREE.Vector3(0, 0, -1).transformDirection(track.matrixWorld);
      assert(!new THREE.Raycaster(from, inward, 0, halfDepth * 2 - .002).intersectObject(b.group.children[0], true)
        .some(hit => !hit.object.material.transparent), '室外轨道穿入墙柱或设备：' + door.label);
      counts.trackSamples++;
    }
    const handles = leaf.children.filter(o => o.userData.pullHandle);
    assert(handles.length === 2 && handles[0].userData.pullHandle.side !== handles[1].userData.pullHandle.side,
      '横拉门两面均须有手动拉手');
    counts.handles += handles.length;
    const pivot = leaf.parent, closed = pivot.position.clone();
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(node.matrixWorld);
    assert(!b.collision.clear(door.x, door.z), '闭合的横拉门必须阻挡通行');
    door.activate(); door.update(.12, null, 'manual');
    assert(door.open > 0 && door.open < 1 && pivot.rotation.y === 0
      && (pivot.position.x - closed.x) * direction > 0 && pivot.position.z === closed.z,
      '横拉门半开时只能沿导轨平移');
    door.update(.5, null, 'manual');
    assert(door.open === 1 && Math.abs(Math.abs(pivot.position.x - closed.x) - fullTravel * openLimit) < .0001
      && Math.abs(pivot.position.z - face * (depth / 2 + standoff)) < .001,
      '横拉门须按配置的开启上限贴墙停靠');
    h.scene.updateMatrixWorld(true);
    const parkedBox = new THREE.Box3().setFromObject(leaf).applyMatrix4(node.matrixWorld.clone().invert());
    if (openLimit === 1) {
      assert(direction > 0 ? parkedBox.min.x >= width / 2 + parkGap - .001 : parkedBox.max.x <= -width / 2 - parkGap + .001,
        '未限位的门扇全开时须完全离开原门洞');
    } else {
      assert(openLimit === .92 && Math.hypot(door.x - 2.4425, door.z - 24.691) < .002,
        '仅医生入口使用92%行程，其余门保持全开');
      assert(Math.abs(parkedBox.max.x + door.x - 4.66628) < .001
        && width - (width + overlap - travel) > 1.39, '医生入口须在墙角前停止且保留至少1.39m净开口');
      counts.limitedDoors++;
    }
    const sweptLeft = Math.min(closedBox.min.x, parkedBox.min.x), sweptRight = Math.max(closedBox.max.x, parkedBox.max.x);
    for (const margin of [sweptLeft - localBox.min.x, localBox.max.x - sweptRight]) {
      assert(margin >= .029 && margin <= .04, '顶部轨道须比门板完整开闭范围两端各长约30mm：' + door.label);
      counts.trackOverhangs++;
    }
    const clinical = clinicalOpening(b.floor, item);
    if (clinical?.polygons) {
      // Inspect the actual soffit across the original wall depth. A grey
      // solid extrusion would make a 380–500 mm metal lintel here again.
      for (const t of [.15, .5, .85]) for (const depthFraction of [.13, .5, .87]) {
        const along = (t - .5) * width, offset = clinical.near + (clinical.far - clinical.near) * depthFraction;
        const from = node.localToWorld(new THREE.Vector3(along, height - .10, offset));
        const hit = new THREE.Raycaster(from, new THREE.Vector3(0, 1, 0), 0, .15).intersectObject(b.group.children[0], true)[0];
        assert(hit && hit.object.material === clinicalFinish && Math.abs(hit.point.y - b.floor.y - height) < .001,
          '加厚门洞上返口应为原墙面饰面，不能由整块金属门套覆盖：' + door.label);
        counts.revealFinishRays++;
      }
    }
    for (const handle of handles) handle.traverse(mesh => {
      if (!mesh.isMesh) return;
      const positions = mesh.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        const p = mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(positions, i));
        const local = node.worldToLocal(p.clone());
        assert(local.z * face > depth / 2 + .002,
          '贴墙侧拉手在停靠时侵入实墙：' + door.label);
        counts.handleVertices++;
      }
    });
    // Probe the panel against walls, columns, signs and sinks throughout travel.
    for (const fraction of [0, .25, .5, .75, 1]) {
      close(door);
      if (fraction) { door.activate(); door.update(fraction / 2.9, null, 'manual'); }
      const progress = fraction * fraction * (3 - 2 * fraction);
      const trailingEdge = travel * progress - leafWidth / 2;
      // Probe the part of the moving panel that remains inside the opening.
      // The static scene alone must be clear, so a wall cannot mask a stale collider.
      const coveredLeft = Math.max(-width / 2 + .035, trailingEdge + .01);
      if (coveredLeft < width / 2 - .035) {
        const along = direction * (coveredLeft + width / 2 - .035) / 2;
        const point = node.localToWorld(new THREE.Vector3(along, 1, face * (depth / 2 + standoff)));
        assert(b.collision.clear(point.x, point.z, .003, false)
          && !b.collision.clear(point.x, point.z, .003), '门板残留在洞口的区域须始终阻挡通行：' + door.label);
        counts.movingCollisionSamples++;
      }
      if (trailingEdge > -width / 2 + .08) {
        const along = direction * (-width / 2 + .04 + Math.min(trailingEdge, width / 2 - .04)) / 2;
        const point = node.localToWorld(new THREE.Vector3(along, 1, face * (depth / 2 + standoff)));
        assert(b.collision.clear(point.x, point.z, .003), '实际已让开的门洞须能通行，不能沿用固定开度阈值：' + door.label);
        counts.movingCollisionSamples++;
      }
      pivot.position.x = closed.x + direction * travel * fraction;
      h.scene.updateMatrixWorld(true);
      const steps = Math.ceil(leafWidth / .01);
      for (let i = 0; i <= steps; i++) for (const y of [.1, 1.1, height - .03]) {
        const target = leaf.localToWorld(new THREE.Vector3((i / steps - .5) * (leafWidth - .002), y, 0));
        // Test both directions: a ray starting inside the old fire-door
        // jamb sees only culled back faces and otherwise misses the overlap.
        for (const side of [-1, 1]) {
          const ray = new THREE.Raycaster(target.clone().addScaledVector(normal, side * .034),
            normal.clone().multiplyScalar(-side), 0, .068);
          assert(!ray.intersectObject(b.group.children[0], true).some(hit => !hit.object.material.transparent),
            '横拉门滑行时穿入实墙、相邻门框或设备：' + door.label);
          counts.parkingSamples++;
        }
      }
    }
    // The old five across-panel rays missed the final 80 mm near the fire
    // door. Also test nearby moving leaves/handles in both doors' five states.
    const meshBox = mesh => {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      return new OBB().fromBox3(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
    };
    const ownDetails = [];
    for (const handle of handles) handle.traverse(o => { if (o.isMesh) ownDetails.push(o); });
    track.traverse(o => { if (o.isMesh) ownDetails.push(o); });
    for (const other of b.doors.filter(d => d !== door && Math.hypot(d.x - door.x, d.z - door.z) < travel + 2)) {
      const root = node.parent.children.find(n => Math.hypot(n.position.x - other.x, n.position.z - other.z) < .002);
      assert(root, '相邻门缺少可检查的动态门扇');
      const otherItem = b.floor.doors.find(d => Math.hypot((d.a[0] + d.b[0]) / 2 - other.x,
        (d.a[1] + d.b[1]) / 2 - other.z) < .002);
      const speed = ['slide', 'auto'].includes(otherItem.type) ? 2.9 : 2.6;
      const meshes = []; root.traverse(o => { if (o.isMesh) meshes.push(o); });
      for (const fraction of [0, .25, .5, .75, 1]) for (const otherFraction of [0, .25, .5, .75, 1]) {
        close(other);
        if (otherFraction) { other.activate(); other.update(otherFraction / speed, null, 'manual'); }
        pivot.position.x = closed.x + direction * travel * fraction;
        h.scene.updateMatrixWorld(true);
        const panel = new OBB(new THREE.Vector3(0, leafHeight / 2, 0), new THREE.Vector3(leafWidth / 2, leafHeight / 2, .026))
          .applyMatrix4(leaf.matrixWorld);
        const moving = [panel, ...ownDetails.map(meshBox)];
        for (const a of moving) {
          a.halfSize.addScalar(.004);
          for (const mesh of meshes) {
            assert(!a.intersectsOBB(meshBox(mesh)),
              `横拉门与相邻门至少留4mm净空：${door.x},${door.z} / ${other.x},${other.z} / ${fraction},${otherFraction} / ${mesh.name}`);
            counts.adjacentMeshPairs++;
          }
        }
        counts.adjacentDoorCombinations++;
      }
      close(other);
    }
    pivot.position.x = closed.x + direction * travel;
    h.scene.updateMatrixWorld(true);
    for (const side of [-1, 1]) for (let i = 0; i <= 32; i++) {
      const distance = side * (.85 - 1.70 * i / 32);
      assert(b.collision.clear(door.x + normal.x * distance, door.z + normal.z * distance),
        '打开的横拉门须支持原门洞双向通行：' + door.label);
      counts.walkingSamples++;
    }
    close(door);
    for (const control of door.controls) {
      const root = control.root;
      const n = root.getWorldDirection(new THREE.Vector3());
      const origin = root.getWorldPosition(new THREE.Vector3());
      h.scene.updateMatrixWorld(true);
      for (const x of [-.075, 0, .075]) for (const y of [-.015, .04, .075]) {
        const from = root.localToWorld(new THREE.Vector3(x, y, .04));
        const hit = new THREE.Raycaster(from, n.clone().negate(), 0, .13).intersectObject(b.group, true)[0];
        assert(hit && Math.abs(hit.distance - .105) < .003,
          '脚踏槽必须实际凹入墙面65mm，不能被墙漆或平面贴片盖住：' + door.label);
        counts.recessRays++;
      }
      assert(!b.collision.clear(origin.x, origin.z, .02, false), '低位脚踏槽不能成为可穿行的墙洞');
      let stand;
      for (const along of [0, -.16, .16]) {
        const p = { x: origin.x + n.x * .36 + n.z * along, z: origin.z + n.z * .36 - n.x * along };
        if (b.collision.clear(p.x, p.z) && control.canReach(p)) { stand = p; break; }
      }
      assert(stand, '脚踏槽前须有可站立且可触发的空间：' + door.label);
      const approach = [0, -.16, .16].map(along => ({ x: origin.x + n.x * .80 + n.z * along,
        z: origin.z + n.z * .80 - n.x * along })).find(p => b.collision.clear(p.x, p.z) && control.canReach(p));
      assert(approach, '脚踏槽前0.80m交互来向被设备或墙柱阻挡：' + door.label);
      counts.footApproaches++;
      const wrongSide = { x: origin.x - n.x * .36, z: origin.z - n.z * .36 };
      assert(!control.canReach(wrongSide), '脚踏开关不能隔墙触发');
      for (const mode of ['manual', 'auto']) {
        close(door);
        door.update(.05, stand, mode);
        assert(door.hold > 3 && control.pressed > 0, '走近墙脚压板须触发脚踩开门：' + mode);
        door.update(.5, null, mode);
        assert(door.open === 1, '脚踏开门须与门扇动画联动：' + mode);
        close(door);
        counts.footModes++;
      }
      control.activate(); door.update(.5, null, 'manual');
      assert(door.open === 1, 'E键及点击使用的脚踏开关须打开关联横拉门');
      close(door);
      counts.recesses++;
    }
    door.activate(); door.update(.5, null, 'manual');
    assert(door.open === 1, '手动拉手必须能打开横拉门');
    door.hold = 0; door.update(.5, { x: door.x, z: door.z }, 'manual');
    assert(door.open === 1, '通行途中横拉门不能关闭夹住行走者');
    close(door);
    for (const side of [-1, 1]) {
      door.update(.5, { x: door.x + normal.x * side * .75, z: door.z + normal.z * side * .75 }, 'auto');
      assert(door.open === 1, '横拉门须保留双侧自动开门');
      close(door);
    }
    counts.doors++;
  }
  return { ...counts, radiationStickers, washSwingModes: 2, dsaSwingModes: 2, ...checkMedicalDisplays(h, THREE) };
}

export function checkMedicalDisplays(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const displayModes = { 0: 0, 1: 0, 2: 0 };
  let greenDisplays = 0, displayRays = 0, displaySegments = 0, blankHousingRays = 0;
  h.scene.updateMatrixWorld(true);
  for (const world of h.built) world.group.traverse(track => {
    if (!track.userData.medicalTrack) return;
    const node = track.parent;
    const tag = node.userData.medicalSlide;
    const mode = track.userData.medicalTrack.displayMode;
    const o = track.children.find(o => o.userData.medicalDisplay);
    assert(tag && mode === tag.displayMode, '轨道屏档位须与该门的配置一致');
    displayModes[mode]++;
    if (mode === 0) {
      assert(!o && !track.children.some(o => o.userData.sign?.kind === 'warning'), '0档不得生成屏幕、开孔或黑色假屏');
      for (const x of [-.32, 0, .32]) for (const y of [-.04, 0, .04]) {
        const screenX = -track.position.x * tag.face;
        const from = track.localToWorld(new THREE.Vector3(screenX + x, y, track.userData.medicalTrack.depth / 2 + .10));
        const normal = new THREE.Vector3(0, 0, -1).transformDirection(track.matrixWorld);
        const hit = new THREE.Raycaster(from, normal, 0, .12).intersectObject(track, true)[0];
        assert(hit && Math.abs(hit.distance - .10) < .001 && !hit.object.material.map,
          '0档轨道须保留完整外壳表面');
        blankHousingRays++;
      }
      return;
    }
    assert(o?.userData.sign.width === mode * .36 && o.userData.sign.height === .125,
      '1档须为360mm短屏，2档须为720mm长屏，高度统一125mm');
    const { labels } = o.userData.medicalDisplay;
    assert(labels.length === mode && (mode !== 2 || labels.join('/') === '放射中/手术中'),
      '双段屏必须分别显示放射中和手术中');
    const centre = node.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
    assert(Math.abs(centre.x) < .001 && Math.abs(centre.y - tag.height - .135) < .001,
      '电子屏须位于门洞中心正上方，不能随整根轨道偏向停靠侧');
    const faceNormal = new THREE.Vector3(0, 0, 1).transformDirection(o.matrixWorld);
    const cells = o.children.filter(o => o.userData.warningSegment);
    assert(cells.length === mode && cells.every((cell, i) => cell.userData.warningSegment === labels[i]),
      '实际屏面须按档位独立绘制对应文字，不能重复铺同一个词');
    for (const cell of cells) {
      const { width, height } = cell.geometry.parameters;
      for (const fraction of [-.42, 0, .42]) for (const y of [-.04, 0, .04]) {
        const surface = cell.localToWorld(new THREE.Vector3(fraction * width, y, 0));
        const casing = track.worldToLocal(surface.clone());
        assert(Math.abs(track.userData.medicalTrack.depth / 2 - casing.z - .011) < .001, '屏面须实际凹入轨道外壳11mm');
        const hit = new THREE.Raycaster(surface.clone().addScaledVector(faceNormal, .10), faceNormal.clone().negate(), 0, .115)
          .intersectObject(world.group, true)[0];
        assert(hit?.object === cell && hit.point.distanceTo(surface) < .001,
          '轨道外壳必须真实开孔，各段屏面完整可见');
        displayRays++;
      }
      const texture = cell.material.map, image = texture?.image;
      assert(image?.getContext, '警示电子屏缺少滚动纹理');
      const pixelAspect = width * image.height / (height * image.width * texture.repeat.x);
      assert(Math.abs(pixelAspect - 1) < .01, '电子屏贴图的横纵像素大小须一致，避免汉字拉宽');
      const [r, g, b] = image.getContext('2d').getImageData(Math.floor(image.width * .08), Math.floor(image.height * .96), 1, 1).data;
      assert(g > r && g > b, '所有手术中、放射中屏面均须使用绿色背景');
      displaySegments++;
    }
    const target = cells[0].getWorldPosition(new THREE.Vector3());
    const visibleFrom = target.clone().addScaledVector(faceNormal, 1.5).add(new THREE.Vector3(0, -.80, 0));
    const visible = new THREE.Raycaster(visibleFrom, target.clone().sub(visibleFrom).normalize(), 0, visibleFrom.distanceTo(target) + .01)
      .intersectObject(world.group, true)[0];
    assert(visible && visible.point.distanceTo(target) < .001, '内嵌屏须能从室外人眼高度看见');
    greenDisplays++;
  });
  return { greenDisplays, displayRays, displaySegments, displayModes, blankHousingRays };
}

export function checkMedicalTrackRendering(h, THREE) {
  const tracks = [];
  for (const b of h.built) b.group.traverse(o => { if (o.userData.medicalTrack) tracks.push(o); });
  const cap = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
  const body = new THREE.MeshBasicMaterial({ color: 0xff0000 });
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(35, 1, .02, 10);
  const target = new THREE.WebGLRenderTarget(256, 256), previous = h.renderer.getRenderTarget();
  const counts = { tracks: tracks.length, frames: 0, capPixels: 0, conflictingPixels: 0 };
  try {
    h.renderer.setRenderTarget(target);
    for (const source of tracks) {
      const root = source.clone(true), length = source.userData.medicalTrack.length;
      root.position.set(0, 0, 0); root.rotation.set(0, 0, 0);
      root.traverse(o => { if (o.isMesh) o.material = o.userData.medicalTrackCap ? cap : body; });
      scene.add(root);
      for (const end of [-1, 1]) for (let step = 0; step < 9; step++) {
        const at = new THREE.Vector3(end * length / 2, .013, -.011);
        camera.position.set(at.x + end * (.25 + step * .025), -.20 + step * .018, .30);
        camera.lookAt(at); camera.updateMatrixWorld(true);
        h.renderer.render(scene, camera);
        const pixels = new Uint8Array(36);
        h.renderer.readRenderTargetPixels(target, 127, 127, 3, 3, pixels);
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 1] > 150 && pixels[i] < 50) counts.capPixels++;
          else counts.conflictingPixels++;
        }
        counts.frames++;
      }
      scene.remove(root);
    }
  } finally {
    h.renderer.setRenderTarget(previous); target.dispose(); cap.dispose(); body.dispose();
  }
  if (tracks.length !== 5 || counts.conflictingPixels) throw new Error('移动斜视下轨道端盖存在争用或缺面：' + JSON.stringify(counts));
  return counts;
}
