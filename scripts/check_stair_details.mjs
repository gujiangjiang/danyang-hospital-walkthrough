export function checkHandrailJoints(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { junctions: 0, railSamples: 0, posts: 0 };
  h.scene.updateMatrixWorld(true);
  const paths = [], posts = [];
  h.staircases.group.traverse(o => {
    if (!o.userData.handrails) return;
    paths.push(...o.userData.handrails.paths); posts.push(...o.userData.handrails.posts);
  });
  const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < .0001);
  for (const path of paths) for (let i = 1; i < path.length; i++) {
    const a = new THREE.Vector3(...path[i - 1]), b = new THREE.Vector3(...path[i]);
    for (const t of [.02, .25, .5, .75, .98]) {
      const at = a.clone().lerp(b, t), from = at.clone().add(new THREE.Vector3(0, .08, 0));
      assert(new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0), 0, .16)
        .intersectObject(h.staircases.group, true).some(hit => hit.object.material.metalness > .5),
      '扶手中心线缺少实际连杆'); result.railSamples++;
    }
  }
  for (const path of paths.filter(p => p.length === 2 && Math.abs(p[0][1] - p[1][1]) > .5)) {
    for (const endpoint of path) {
      // B1 and 4F are terminal flights. Every interior endpoint joins another path.
      if (endpoint[1] < 0 || endpoint[1] > 13.5) continue;
      assert(paths.some(other => other !== path && other.some(point => same(point, endpoint))),
        '梯段与平台扶手端点未连接：' + endpoint);
      result.junctions++;
    }
  }
  for (const { foot, top } of posts) {
    const hit = new THREE.Raycaster(new THREE.Vector3(foot[0], foot[1] + .012, foot[2]),
      new THREE.Vector3(0, -1, 0), 0, .04).intersectObject(h.scene, true)
      .find(hit => hit.face.normal.y > .5 && hit.object.material.metalness < .5);
    assert(hit && Math.abs(hit.point.y - foot[1]) < .006, '扶手立杆必须落在真实踏步或平台上：' + foot);
    assert(top[1] - foot[1] > .76, '扶手立杆过短'); result.posts++;
  }
  assert(result.junctions >= 30 && result.posts >= 200, '楼梯扶手连接检查覆盖不足');
  return result;
}
