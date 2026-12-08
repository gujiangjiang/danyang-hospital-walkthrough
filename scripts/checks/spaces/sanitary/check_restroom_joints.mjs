// Find coplanar triangle areas in the actual restroom meshes. Adjacent edges
// and back-to-back faces are harmless; equally facing overlapping surfaces
// compete for depth and flicker when the camera moves.
export function inspectRestroomJoints(h, THREE) {
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const area = polygon => Math.abs(polygon.reduce((sum, a, i) => {
    const b = polygon[(i + 1) % polygon.length]; return sum + a[0] * b[1] - a[1] * b[0];
  }, 0)) / 2;
  const overlap = (a, b) => {
    let polygon = a;
    if (cross(...b) < 0) b = [...b].reverse();
    for (let i = 0; i < 3; i++) {
      const p = b[i], q = b[(i + 1) % 3], input = polygon; polygon = [];
      for (let j = 0; j < input.length; j++) {
        const a = input[j], z = input[(j + 1) % input.length];
        const da = cross(p, q, a), dz = cross(p, q, z);
        if (da >= -1e-9) polygon.push(a);
        if ((da > 0 && dz < 0) || (da < 0 && dz > 0)) {
          const t = da / (da - dz);
          polygon.push([a[0] + (z[0] - a[0]) * t, a[1] + (z[1] - a[1]) * t]);
        }
      }
      if (polygon.length < 3) return 0;
    }
    return area(polygon);
  };
  h.scene.updateMatrixWorld(true);
  const regions = [
    [1, '一层女厕', [39.7, .6, 41.9, 2.95]], [1, '一层男厕', [42.05, .6, 44, 2.95]],
    [2, '二层西厕', [-1.65, 8.1, 1.5, 12.8]], [3, '三层西厕', [-1.65, 8.1, 1.5, 12.8]],
    [2, 'DSA卫浴', [24.7, 35.65, 27.43, 37.36]], [3, '三层东厕', [54.5, -1, 56.4, 3.2]],
    [3, 'EICU卫浴', [12.1, 36.6, 14.30, 38.30]],
  ];
  return regions.map(([floor, name, box]) => {
    const world = h.built.find(b => b.floor.id === floor), planes = new Map();
    let triangles = 0, overlaps = 0;
    const examples = [];
    world.group.traverse(mesh => {
      if (!mesh.isMesh) return;
      const position = mesh.geometry.attributes.position, index = mesh.geometry.index;
      const count = index ? index.count : position.count;
      for (let i = 0; i < count; i += 3) {
        const vertices = [0, 1, 2].map(j => new THREE.Vector3()
          .fromBufferAttribute(position, index ? index.getX(i + j) : i + j).applyMatrix4(mesh.matrixWorld));
        if (vertices.some(p => p.y - world.floor.y < .15 || p.y - world.floor.y > 2.1)
          || !vertices.every(p => p.x >= box[0] && p.x <= box[2] && p.z >= box[1] && p.z <= box[3])) continue;
        const normal = vertices[1].clone().sub(vertices[0]).cross(vertices[2].clone().sub(vertices[0])).normalize();
        if (normal.length() < .99) continue;
        const plane = [...normal.toArray(), normal.dot(vertices[0])].map(n => Math.round(n * 100000)).join(',');
        const axis = normal.toArray().map(Math.abs).indexOf(Math.max(...normal.toArray().map(Math.abs)));
        const points = vertices.map(p => axis === 0 ? [p.z, p.y] : axis === 1 ? [p.x, p.z] : [p.x, p.y]);
        if (!planes.has(plane)) planes.set(plane, []);
        planes.get(plane).push({ points, name: mesh.parent.name + '/' + mesh.name }); triangles++;
      }
    });
    for (const list of planes.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      if (overlap(list[i].points, list[j].points) <= 1e-6) continue;
      overlaps++;
      if (examples.length < 4) examples.push([list[i].name, list[j].name]);
    }
    return { floor, name, triangles, overlaps, examples };
  });
}

export function checkRestroomJoints(h, THREE) {
  const results = inspectRestroomJoints(h, THREE);
  for (const room of results) if (room.overlaps)
    throw new Error(`${room.name}有${room.overlaps}处共面重叠：${JSON.stringify(room.examples)}`);
  return results;
}
