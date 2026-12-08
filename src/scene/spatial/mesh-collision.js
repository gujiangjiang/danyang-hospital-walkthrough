import * as THREE from 'three';

// Project only the geometry intersecting the walking-height band. Clipping
// triangle edges includes long rods which cross the band without a vertex
// inside it; ceiling arms never turn into a floor-to-ceiling collision box.
export function clinicalCollision(collision, object, height = 1.80) {
  object.updateWorldMatrix(true, true);
  const inverse = object.parent.matrixWorld.clone().invert(), points = [];
  const collect = p => points.push([p.x, p.z]);
  object.traverse(mesh => {
    if (!mesh.isMesh) return;
    const matrix = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
    const pos = mesh.geometry.attributes.position, index = mesh.geometry.index;
    const count = index ? index.count : pos.count;
    for (let i = 0; i < count; i += 3) {
      const triangle = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(pos, index ? index.getX(i + j) : i + j).applyMatrix4(matrix));
      for (let j = 0; j < 3; j++) {
        const a = triangle[j], b = triangle[(j + 1) % 3];
        if (a.y >= 0 && a.y <= height) collect(a);
        for (const y of [0, height]) if ((a.y < y && b.y > y) || (b.y < y && a.y > y))
          collect(a.clone().lerp(b, (y - a.y) / (b.y - a.y)));
      }
    }
  });
  const sorted = [...new Map(points.map(p => [p.map(n => n.toFixed(6)).join(','), p])).values()]
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (sorted.length < 3) return;
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const half = list => {
    const hull = [];
    for (const p of list) {
      while (hull.length > 1 && cross(hull.at(-2), hull.at(-1), p) <= 0) hull.pop();
      hull.push(p);
    }
    return hull.slice(0, -1);
  };
  const hull = [...half(sorted), ...half([...sorted].reverse())];
  collision.add([hull]); object.userData.clinicalFootprint = hull;
}
