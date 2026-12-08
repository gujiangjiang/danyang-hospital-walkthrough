// The expected outer face comes from 建筑14 WALL2967's long diagonal,
// not the generated finish-joint metadata. Continue it to COLUMN1342's
// x=16.3914 face; 建筑15/16 share the same measured wall/column axes.
function withCourtyardMeshes(h, THREE, check) {
  h.scene.updateMatrixWorld(true);
  const meshes = [];
  h.scene.traverseVisible(o => {
    if (!o.isMesh || Array.isArray(o.material) || o.material.transparent) return;
    const position = o.geometry.attributes.position, index = o.geometry.index, selected = [];
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      const points = [0, 1, 2].map(j => new THREE.Vector3()
        .fromBufferAttribute(position, index ? index.getX(i + j) : i + j).applyMatrix4(o.matrixWorld));
      if (Math.max(...points.map(p => p.x)) < 8.3 || Math.min(...points.map(p => p.x)) > 17.2
        || Math.max(...points.map(p => p.z)) < 15.9 || Math.min(...points.map(p => p.z)) > 30.3
        || Math.min(...points.map(p => p.y)) > 13.51) continue;
      selected.push(...points.flatMap(p => p.toArray()));
    }
    if (!selected.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(selected, 3));
    meshes.push(new THREE.Mesh(geometry, o.material));
  });
  try { return check(meshes); }
  finally { for (const mesh of meshes) mesh.geometry.dispose(); }
}

export function checkCourtyardCadFaces(h, THREE, faces, { collisions = true } = {}) {
  return withCourtyardMeshes(h, THREE, meshes => {
    const result = { faces: 0, wallRays: 0, slabRays: 0, collisionSamples: 0, maxErrorMm: 0, duplicateFaces: 0, frameJambSamples: 0 };
    const failures = [];
    for (const face of faces) {
      const world = h.built[face.floor - 1], floor = world.floor;
      const normal = new THREE.Vector3(face.normal[0], 0, face.normal[1]);
      for (const { at: [x, z] } of face.samples) {
        // The drawn wall jamb can be covered by the 43 mm window end post.
        // Measure the masonry beyond that real assembly, not the metal trim.
        const frameJamb = [...floor.windows, ...floor.doors, ...floor.passages].some(w => {
          const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], length = Math.hypot(dx, dz);
          const along = ((x - w.a[0]) * dx + (z - w.a[1]) * dz) / length;
          const offset = (-(x - w.a[0]) * dz + (z - w.a[1]) * dx) / length;
          return along > -.025 && along < length + .025 && Math.abs(offset) < (w.depth ?? .18) / 2 + .025;
        });
        if (frameJamb) { result.frameJambSamples++; continue; }
        const repaired = floor.courtyardWallRepairs?.some(r => r.source === face.source);
        for (const y of [.03, .3, .69, 1.6, 2.53, 3.2, 4.19, -.145]) {
          if (y < 0 && !repaired) continue;
          const at = new THREE.Vector3(x, floor.y + y, z);
          const hits = new THREE.Raycaster(at.clone().addScaledVector(normal, .18), normal.clone().negate(), 0, .36)
            .intersectObjects(meshes, false).filter(hit => hit.face.normal.dot(normal) > .985
              && (y < 0 ? hit.object.material.color?.getHexString() === 'e4dfd2' : hit.object.material.name === '外立面大理石'));
          const hit = hits[0], error = hit ? Math.abs(hit.distance - .18) : Infinity;
          result.maxErrorMm = Math.max(result.maxErrorMm, error * 1000);
          const duplicates = hits.filter(p => p.distance - hits[0].distance < .00002
            && p.face.normal.dot(normal) > .99).length;
          if (duplicates > 1) result.duplicateFaces++;
          if (!hit || error > .004) failures.push({ source: face.source, floor: face.floor, x, z, y, errorMm: error * 1000 });
          if (y < 0) result.slabRays++; else result.wallRays++;
        }
        if (collisions && repaired) {
          const collision = world.collision.detail ?? world.collision;
          const px = x - normal.x * .015, pz = z - normal.z * .015;
          const entries = collision.cells.get(`${Math.floor(px / 2)},${Math.floor(pz / 2)}`) ?? [];
          const inside = polygon => {
            let hit = false; const ring = polygon[0];
            for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
              const [a, b] = ring[i], [c, d] = ring[j];
              if ((b > pz) !== (d > pz) && px < (c - a) * (pz - b) / (d - b) + a) hit = !hit;
            }
            return hit;
          };
          if (world.detailRoot || !world.envelope) {
            if (!entries.some(e => inside(e.polygon))) failures.push({ source: face.source, kind: '原墙完成面与碰撞不一致' });
            result.collisionSamples++;
          }
        }
      }
      result.faces++;
    }
    if (failures.length) throw new Error('天井实体偏离CAD：' + JSON.stringify({ total: failures.length, examples: failures.slice(0, 12) }));
    return result;
  });
}

export function checkCourtyardWallReturns(h, THREE, options = {}) {
  return withCourtyardMeshes(h, THREE, meshes => checkReturns(h, THREE, meshes, options));
}

function checkReturns(h, THREE, meshes, { collisions = true, walking = true } = {}) {
  const normal = new THREE.Vector3(-Math.SQRT1_2, 0, Math.SQRT1_2);
  const from = new THREE.Vector3(16.09084936, 0, 22.30113286);
  const end = new THREE.Vector3(16.39141579, 0, 22.60169929);
  const result = { floors: 0, faceRays: 0, slabRays: 0, maxFaceError: 0, collisionSamples: 0, walkingSamples: 0 };
  const failures = [];
  for (const { floor, collision } of h.built) {
    for (const t of [.1, .3, .55, .72, .82, .9, .96, .985])
      for (const y of [.03, .1, .5, 1.6, 2.5, 2.8, 3.6, 4.17]) {
        const at = from.clone().lerp(end, t); at.y = floor.y + y;
        const ray = new THREE.Raycaster(at.clone().addScaledVector(normal, .16), normal.clone().negate(), 0, .38);
        const hit = ray.intersectObjects(meshes, false)[0];
        const error = hit ? Math.abs(hit.distance - .16) : Infinity;
        result.maxFaceError = Math.max(result.maxFaceError, error); result.faceRays++;
        if (!hit || error > .003 || hit.object.material.name !== '外立面大理石'
          || hit.face.normal.clone().transformDirection(hit.object.matrixWorld).dot(normal) < .999)
          failures.push({ floor: floor.id, t, y, error, point: hit?.point.toArray() });
      }
    for (const t of [.1, .3, .55, .72, .82, .9, .96, .985]) for (const y of [4.215, 4.35, 4.485]) {
      const at = from.clone().lerp(end, t); at.y = floor.y + y;
      const hit = new THREE.Raycaster(at.clone().addScaledVector(normal, .16), normal.clone().negate(), 0, .38)
        .intersectObjects(meshes, false)[0];
      if (!hit || Math.abs(hit.distance - .16) > .004)
        failures.push({ floor: floor.id, t, y, kind: '拼角与上层楼板收边不连续', point: hit?.point.toArray() });
      result.slabRays++;
    }
    if (collisions) for (const t of [.82, .9, .96]) {
      const at = from.clone().lerp(end, t).addScaledVector(normal, -.012);
      const candidates = collision.cells.get(`${Math.floor(at.x / 2)},${Math.floor(at.z / 2)}`) ?? [];
      // A blocked point alone is insufficient above 1F: those slabs already
      // exclude the courtyard. Require the actual wall polygon in the map.
      const wall = candidates.some(({ polygon }) => {
        const ring = polygon[0]; let inside = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [x, z] = ring[i], [X, Z] = ring[j];
          if ((z > at.z) !== (Z > at.z) && at.x < (X - x) * (at.z - z) / (Z - z) + x) inside = !inside;
        }
        return inside;
      });
      if (!wall) failures.push({ floor: floor.id, t, kind: '完成面与碰撞／地图轮廓不一致' });
      result.collisionSamples++;
    }
    result.floors++;
  }
  if (failures.length) throw new Error('天井斜墙接柱仍有错台：' + JSON.stringify({ total: failures.length, examples: failures.slice(0, 8) }));
  if (!walking) return result;
  // Walk parallel to the repaired face using the actual first-floor Player.
  const start = from.clone().addScaledVector(normal, .42), finish = end.clone().addScaledVector(normal, .42);
  const world = h.built[0];
  h.player.moveTo(start.x, start.z, -.023, finish.x, finish.z, 0);
  h.player.keys.add('KeyW'); h.player.keyDeadline = Infinity;
  const distance = start.distanceTo(finish), count = Math.ceil(distance / .01);
  for (let i = 0; i < count; i++) {
    h.player.speed = 1.72;
    h.player.update(distance / count / 1.72, h.staircases.navigation(world, h.player.position), false);
    result.walkingSamples++;
  }
  h.player.resetInput();
  if (Math.hypot(h.player.position.x - finish.x, h.player.position.z - finish.z) > .02)
    throw new Error('天井完成面修复后原有外侧通道受阻');
  return result;
}
