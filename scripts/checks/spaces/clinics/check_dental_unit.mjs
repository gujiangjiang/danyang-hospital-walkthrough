// Check the equipment's rendered extents against the actual movement obstacle.
// A nominal chair rectangle used to leave its side console outside collision.
export async function checkDentalUnit(h, THREE, { inPolygon, boundaryDistanceSq }) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const { dentalChair } = await import('/src/models/equipment/medical/exam/dental-chair.js');
  const { group, collision, floor } = h.built[0];
  const name = '急诊口腔科 · 口腔综合治疗椅';
  const installed = group.getObjectByName(name);
  const audit = group.children.find(item => item.userData.furnitureClearance).userData.furnitureClearance;
  const footprint = audit.placed.find(item => item.name === name);
  assert(installed && footprint && !audit.relocated.some(item => item.name === name), '牙椅整机须在指定位置完整安装');
  group.updateMatrixWorld(true);
  const polygon = [footprint.polygon], model = dentalChair();
  model.updateMatrixWorld(true);
  let vertices = 0, collisionSamples = 0;
  const point = new THREE.Vector3();
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(installed.matrixWorld);
      assert(inPolygon(polygon, point.x, point.z) || boundaryDistanceSq(polygon, point.x, point.z) < .002 ** 2,
        '灯臂、头枕、器械盘、软管及漱口盆均须包含在整机占地内');
      if (point.y > floor.y + .10 && point.y < floor.y + 1.65 && i % 8 === 0) {
        assert(!collision.clear(point.x, point.z, .005, false), '牙椅可见部件超出实际行走碰撞范围');
        collisionSamples++;
      }
      vertices++;
    }
  });
  let renderedParts = 0;
  for (const [x, z] of [[-.62, .28], [.59, -.28], [0, .73], [0, -.56]]) {
    const from = installed.localToWorld(new THREE.Vector3(x, 2.40, z));
    const ray = new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0), 0, 2.35);
    assert(ray.intersectObject(group, true).some(hit => !hit.object.material.transparent
      && hit.point.y > floor.y + .40), '实际合批场景缺少器械盘、漱口盆或椅垫');
    renderedParts++;
  }
  let screenSightlines = 0;
  for (const x of [.40, .47, .54, .59, .68]) for (const y of [1.40, 1.48, 1.56]) {
    const target = installed.localToWorld(new THREE.Vector3(x, y, -.314));
    const from = installed.localToWorld(new THREE.Vector3(x, y, -.07));
    const ray = new THREE.Raycaster(from, target.clone().sub(from).normalize(), 0, .25);
    const hit = ray.intersectObject(group, true)[0];
    assert(hit?.object.material.emissiveMap && hit.point.distanceTo(target) < .003,
      '口腔示意屏须在合批后完整显示于白色边框正面，支撑杆不得遮挡屏面');
    screenSightlines++;
  }
  assert(collisionSamples > 1000 && vertices > 10000, '牙椅碰撞检查须覆盖完整部件表面');
  const geometries = new Set(), materials = new Set();
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    geometries.add(mesh.geometry);
    if (!Object.values(mesh.material).some(value => value?.isTexture)) materials.add(mesh.material);
  });
  for (const geometry of geometries) geometry.dispose();
  // Shared project materials belong to the running scene; leave them alive.
  const { MAT } = await import('/src/render/materials/palette.js');
  const shared = new Set(Object.values(MAT));
  for (const material of materials) if (!shared.has(material)) material.dispose();
  return { vertices, collisionSamples, renderedParts, screenSightlines, fullFootprint: true };
}
