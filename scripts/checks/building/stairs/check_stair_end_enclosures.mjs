// End-level walls must meet the measured CAD enclosure, not the smaller
// navigation rectangle. Check the installed surfaces on both sides of seams.
export function checkStairEndEnclosures(h, THREE, stairs) {
  const result = { rooms: 0, wallRays: 0, seamRays: 0, singleWallRays: 0, platformRays: 0 };
  const failures = [], visible = [];
  h.scene.updateMatrixWorld(true);
  h.scene.traverseVisible(mesh => { if (mesh.isMesh) visible.push(mesh); });
  for (const s of stairs) for (const top of [false, true]) {
    if (!top && s.firstFloor === 1) continue;
    const base = top ? 13.5 : -4.5, ring = s.enclosures[top ? 2 : 0];
    const room = h.staircases.group.getObjectByName(`${s.id} · ${top ? '4F' : 'B1'} 预留楼梯间`);
    if (!room) throw new Error('预留围护缺失：' + s.id);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1];
      const length = Math.hypot(dx, dz), out = new THREE.Vector3(dz / length, 0, -dx / length);
      if (length < .3) continue;
      const count = Math.max(1, Math.ceil((length - .5) / .25));
      for (let j = 0; j < count; j++) {
        const t = (.25 + (j + .5) / count * (length - .5)) / length;
        const x = a[0] + dx * t, z = a[1] + dz * t;
        const origin = y => new THREE.Vector3(x - out.x * .32, y, z - out.z * .32);
        for (const y of [.2, 1.3, 2.7, top ? 4.19 : 4.48]) {
          const hit = new THREE.Raycaster(origin(base + y), out, 0, .55).intersectObject(room, true)
            .find(hit => !hit.object.material.transparent);
          if (!hit || Math.abs(hit.distance - .32) > .04) failures.push({ stair: s.id, top, x, z, y, hit: hit?.distance });
          result.wallRays++;
        }
        // The west reserved door is intentionally locked, while the main
        // levels have their actual CAD approaches. Compare the solid east
        // end, including LT1's chamfer, across each horizontal joint.
        if (x > s.end + .1) {
          const seam = top ? 13.5 : 0;
          for (const dy of [-.04, .04]) {
            const hit = new THREE.Raycaster(origin(seam + dy), out, 0, .40).intersectObjects(visible, false)
              .find(hit => !hit.object.material.transparent);
            if (!hit || Math.abs(hit.distance - .32) > .012) failures.push({ stair: s.id, top, x, z, dy,
              kind: '地下/地上围护错位', hit: hit?.distance });
            result.seamRays++;
          }
          const hits = new THREE.Raycaster(origin(base + 1.3), out, 0, .85).intersectObjects(visible, false)
            .filter(hit => !hit.object.material.transparent && hit.face.normal.dot(out) < -.8);
          const planes = [...new Set(hits.map(hit => hit.distance.toFixed(3)))];
          // Exterior / lift-shaft masonry can continue behind the 140 mm
          // stair lining. A shared contact face at the back of that solid
          // thickness is allowed; an intrusive or separated inner wall is not.
          if (!planes.length || Math.abs(+planes[0] - .32) > .012
            || planes.some(distance => +distance > .472))
            failures.push({ stair: s.id, top, x, z, kind: '多道内墙', planes });
          result.singleWallRays++;
        }
        if (!top && i < ring.length - 1 && x > s.end + .1) {
          const hit = new THREE.Raycaster(new THREE.Vector3(x - out.x * .035, -2.2, z - out.z * .035),
            new THREE.Vector3(0, -1, 0), 0, .10).intersectObject(h.staircases.group, true)[0];
          if (!hit || Math.abs(hit.point.y + 2.25) > .002) failures.push({ stair: s.id, x, z, kind: 'B1半平台未接实墙' });
          result.platformRays++;
        }
      }
    }
    result.rooms++;
  }
  if (failures.length) throw new Error('楼梯端部围护异常：' + JSON.stringify({ total: failures.length, examples: failures.slice(0, 16) }));
  if (result.rooms !== 5 || result.seamRays < 100 || result.platformRays < 20) throw new Error('楼梯端部检查覆盖不足');
  return result;
}
