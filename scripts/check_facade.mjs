// Probe the installed triangles from oblique directions, across both sides of
// a wall/slab junction. Checking only the plan cannot see an open roof return.
export function checkExteriorJoints(h, THREE, polygonEdges, facadeSegments) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  h.scene.updateMatrixWorld(true);
  const result = { junctionRays: 0, setbackRays: 0, slabUndersides: 0 };
  for (const b of h.built) {
    for (const poly of [...b.floor.walls, ...b.floor.columns.filter((p, i) => !b.floor.canopyColumnIndices?.includes(i))]) {
      const faces = polygonEdges(poly).flatMap(([a, c]) => facadeSegments(a, c, b.floor.facade)).filter(f => f.outside);
      for (const { a, b: c } of faces) {
        const dx = c[0] - a[0], dz = c[1] - a[1], length = Math.hypot(dx, dz);
        if (length < .65) continue;
        const tangent = new THREE.Vector3(dx / length, 0, dz / length);
        const normal = new THREE.Vector3(-tangent.z, 0, tangent.x);
        for (const t of [.19, .51, .83]) for (const y of [4.195, 4.214]) {
          for (const angle of [-.85, 0, .85]) {
            const at = new THREE.Vector3(a[0] + dx * t, b.floor.y + y, a[1] + dz * t);
            const from = at.clone().addScaledVector(normal, .07).addScaledVector(tangent, angle * .07);
            const hit = new THREE.Raycaster(from, at.clone().sub(from).normalize(), 0, .16)
              .intersectObject(h.scene, true).find(hit => !hit.object.material.transparent);
            assert(hit, `外墙/楼板斜视透缝：${b.floor.id}F / ${at.toArray()} / ${angle}`);
            result.junctionRays++;
          }
        }
      }
    }
    for (const poly of b.floor.structureSlab) {
      // The front of each plate is outside all stair and lobby openings.
      const ring = poly[0];
      const x = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
      const z = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
      const hit = new THREE.Raycaster(new THREE.Vector3(x, b.floor.y - .4, z),
        new THREE.Vector3(0, 1, 0), 0, .2).intersectObject(b.group, true)[0];
      assert(hit && Math.abs(hit.point.y - b.floor.y + .29) < .002, '楼板侧面和底面必须同高闭合');
      result.slabUndersides++;
    }
  }
  for (const x of [36, 38, 45, 47]) for (const y of [8.705, 8.712, 8.716, 8.74, 8.99]) {
    for (const skew of [-.3, 0, .3]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 33), new THREE.Vector3(skew, 0, -1).normalize(), 0, 4);
      assert(ray.intersectObject(h.scene, true).some(hit => !hit.object.material.transparent), '住院入口上部退台缺屋面收边');
      result.setbackRays++;
    }
  }
  return result;
}
