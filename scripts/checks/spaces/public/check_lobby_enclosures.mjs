// Sweep the installed, visible meshes against the CAD footprints. Hidden
// detailed models must never conceal a hole in the distant envelope.
export function checkLobbyEnclosures(h, THREE, geometry) {
  const { polygonEdges, rectangle } = geometry, floor = h.built[1].floor;
  const meshes = [];
  h.scene.updateMatrixWorld(true);
  h.built[1].group.traverseVisible(object => { if (object.isMesh) meshes.push(object); });
  const source = [
    ...['walls', 'columns'].flatMap(key => floor[key].map(poly => ({ edges: polygonEdges(poly) }))),
    ...floor.windows.map(window => ({ window, edges: polygonEdges([rectangle(
      (window.a[0] + window.b[0]) / 2, (window.a[1] + window.b[1]) / 2,
      Math.hypot(window.b[0] - window.a[0], window.b[1] - window.a[1]), window.depth,
      -Math.atan2(window.b[1] - window.a[1], window.b[0] - window.a[0]))]) })),
  ];
  const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  const result = { wallRays: 0, glassRays: 0, fireWallRays: 0, junctionRays: 0, voidRays: 0 };
  const failures = [], ring = floor.atrium;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
    const out = [dz / length, -dx / length], count = Math.ceil(length / .25);
    for (let j = 0; j < count; j++) {
      // The broad original columns project 544 mm into the nominal void.
      // Start inside free space, rather than casting from inside a column.
      const t = (j + .5) / count, from = [a[0] + dx * t - out[0] * .95, a[1] + dz * t - out[1] * .95];
      let target;
      for (const shape of source) for (const [p, q] of shape.edges) {
        const edge = [q[0] - p[0], q[1] - p[1]], delta = [p[0] - from[0], p[1] - from[1]];
        const denominator = cross(out, edge);
        if (Math.abs(denominator) < 1e-9) continue;
        const distance = cross(delta, edge) / denominator, along = cross(delta, out) / denominator;
        if (distance < .01 || distance > 1.8 || along < 1e-7 || along > 1 - 1e-7) continue;
        if (!target || distance < target.distance) target = { ...shape, distance };
      }
      if (!target) { failures.push({ side: i, t, kind: 'CAD围护缺失' }); continue; }
      for (const y of [.18, .65, 1.3, 2.12, 2.72, 3.0, 3.4, 4.16, 4.48]) {
        const w = target.window, glass = w && y > (w.low ?? .86) + .08 && y < (w.high ?? 2.52) - .08;
        const hits = new THREE.Raycaster(new THREE.Vector3(from[0], 4.5 + y, from[1]),
          new THREE.Vector3(out[0], 0, out[1]), 0, target.distance + .2).intersectObjects(meshes, false);
        const hit = hits.find(v => glass ? v.object.material.transparent : !v.object.material.transparent);
        const expected = target.distance + (glass ? (w.depth / 2) : 0);
        // A roof/slab return can legitimately be closer than the wall near
        // the top of the void; it still closes the enclosure at that height.
        if (!hit || (glass ? Math.abs(hit.distance - expected) > .055 : hit.distance > expected + .055)) failures.push({ side: i, t, y, glass: !!glass,
          expected, hit: hit?.distance });
        result[glass ? 'glassRays' : 'wallRays']++;
      }
      // No slab spans the opening here. The first-floor closure must also
      // cover the 290 mm band immediately below the upper storey's base.
      const visible = [];
      h.scene.traverseVisible(object => { if (object.isMesh) visible.push(object); });
      for (const y of [3.4, 4.16, 4.23, 4.38, 4.48]) {
        const hits = new THREE.Raycaster(new THREE.Vector3(from[0], y, from[1]),
          new THREE.Vector3(out[0], 0, out[1]), 0, 1.4).intersectObjects(visible, false);
        if (!hits.some(v => !v.object.material.transparent)) failures.push({ side: i, t, y, kind: '一二层梁边空带' });
        result.junctionRays++;
      }
    }
  }
  for (const w of floor.windows.filter(w => w.lobbyWindow)) for (const t of [.2, .5, .8]) {
    const x = w.a[0] + (w.b[0] - w.a[0]) * t;
    // The preview now has full-depth sills/heads and an aperture at window
    // height. Probe from outside the assembly on both sides, not from the
    // former air gap which is now inside its solid sill/head lining.
    for (const y of [.4, 2.8, 4.4]) for (const side of [-1, 1]) {
      const expected = side > 0 ? 23.190 : 22.648;
      const hits = new THREE.Raycaster(new THREE.Vector3(x, 4.5 + y, expected + side * .14),
        new THREE.Vector3(0, 0, -side), 0, .20).intersectObjects(meshes, false);
      if (!hits.some(v => !v.object.material.transparent && Math.abs(v.point.z - expected) < .008))
        failures.push({ x, y, side, kind: '内窗上下实墙或洞口封边缺失' });
      result.fireWallRays++;
    }
  }
  const slabMeshes = [];
  h.built[1].group.traverseVisible(object => { if (object.isMesh) slabMeshes.push(object); });
  for (const x of [35.5, 38.4, 42, 45.6, 48.1]) for (const z of [23.7, 26, 29.2]) {
    const hits = new THREE.Raycaster(new THREE.Vector3(x, 4.65, z), new THREE.Vector3(0, -1, 0), 0, .35)
      .intersectObjects(slabMeshes, false);
    if (hits.some(v => !v.object.material.transparent)) failures.push({ x, z, kind: '门厅挑空被楼板封堵' });
    result.voidRays++;
  }
  if (failures.length) throw new Error('门厅围护异常：' + JSON.stringify({ total: failures.length, examples: failures.slice(0, 18) }));
  if (result.glassRays < 80 || result.wallRays < 900) throw new Error('门厅围护检查覆盖不足：' + JSON.stringify(result));
  return result;
}
