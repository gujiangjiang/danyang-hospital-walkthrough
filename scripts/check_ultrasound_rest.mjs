export function checkUltrasoundRest(h, THREE, privacyMaterial) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const world = h.built[0], root = world.group;
  const bed = root.getObjectByName('超声科 · 值班床');
  assert(bed?.userData.staffBed.domestic && bed.userData.staffBed.length >= 1.99,
    '超声科角落须使用普通值班床');
  assert(bed.getWorldDirection(new THREE.Vector3()).x < -.999, '值班床床头须朝东');
  assert(!root.getObjectByName('超声科 · 检查准备床') && root.getObjectByName('超声科 · 超声检查床')
    && root.getObjectByName('超声科 · 超声诊断仪'), '仅调整角落床位，主检查床及超声仪须保留');
  const curtains = [];
  root.traverse(o => { if (o.userData.restCurtain) curtains.push(o); });
  assert(curtains.length === 3 && curtains.every(o => o.userData.restCurtain.opaque
    && o.userData.restCurtain.retracted === 0), '值班区须有三段闭合的不透明围帘');
  const bounds = new THREE.Box3().setFromObject(bed);
  assert(bounds.max.x < 17.09 && bounds.max.z < 12.35 && bounds.min.x > 14.99,
    '普通床不得越过原房间或占用诊桌');
  const path = [[14.82, 10.48], [14.82, 11.17], [15.55, 11.17], [16.20, 11.17]];
  let samples = 0;
  for (let k = 1; k < path.length; k++) for (let i = 0; i <= 40; i++) {
    const x = path[k - 1][0] + (path[k][0] - path[k - 1][0]) * i / 40;
    const z = path[k - 1][1] + (path[k][1] - path[k - 1][1]) * i / 40;
    assert(world.collision.clear(x, z, .235, false), '围帘入口到床边不可达'); samples++;
  }
  let privacyRays = 0;
  for (const x of [15.35, 15.9, 16.5]) {
    const a = new THREE.Vector3(x, 1.55, 10.48), b = new THREE.Vector3(x, .58, 11.87);
    const hit = new THREE.Raycaster(a, b.clone().sub(a).normalize(), 0, a.distanceTo(b)).intersectObject(root, true)[0];
    assert(hit?.object.material === privacyMaterial && !privacyMaterial.transparent,
      '室内公共视线须由不透明围帘遮住值班床'); privacyRays++;
  }
  return { beds: 1, opaqueCurtains: curtains.length, entranceWidth: .82, routeSamples: samples, privacyRays };
}
