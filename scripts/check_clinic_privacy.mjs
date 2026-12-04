// Inspect the installed, batched curtain geometry, including oblique views
// through the fully open clinic door and clearance around the curtain corner.
export function checkGynecologyPrivacy(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const { floor, group, doors } = h.built[0];
  const bed = group.getObjectByName('急诊妇科 · 截石位检查床');
  const desk = group.getObjectByName('急诊妇科 · L形诊桌');
  const entry = doors.find(door => door.label === '急诊妇科 · 开门');
  const staff = doors.find(door => door.label === '妇产科值班室 · 开门');
  assert(bed && desk && entry && staff, '妇科须保留检查床、工位及两处入口');
  assert(Math.abs(Math.sin(bed.rotation.y - desk.rotation.y)) > .99,
    '妇科检查床的检查端不得朝向医生办公桌');
  entry.hold = 0; entry.update(1, null, 'manual');
  entry.activate(); entry.update(.5, null, 'manual');
  assert(entry.open === 1, '妇科隐私检查须在诊室门完全打开时进行');
  group.updateMatrixWorld(true);
  const cloth = [];
  group.traverse(item => { if (item.isMesh && item.material.name === '不透明隐私帘布') cloth.push(item); });
  assert(cloth.length, '妇科隐私帘未装入实际三维场景');
  assert(cloth.every(item => !item.material.transparent && item.material.opacity === 1),
    '妇科隐私帘须使用不透明帘布，防止透出患者');
  let sightlines = 0, aisleSamples = 0;
  for (const distance of [.20, .80, 1.40]) for (const offset of [-1.1, -.4, 0, .4, 1.1]) {
    for (const eye of [1.15, 1.67, 1.85]) for (const x of [-.45, -.3, 0, .3, .45]) {
      for (const z of [-.70, -.35, 0, .35, .70]) for (const height of [.85, 1.12]) {
        const from = new THREE.Vector3(entry.x + distance, floor.y + eye, entry.z + offset);
        const target = bed.localToWorld(new THREE.Vector3(x, height, z));
        // Only rays passing through the CAD doorway can expose the patient.
        const t = (entry.x - from.x) / (target.x - from.x);
        const atDoor = from.z + (target.z - from.z) * t;
        if (Math.abs(atDoor - entry.z) > .44) continue;
        const ray = new THREE.Raycaster(from, target.clone().sub(from).normalize(), 0, from.distanceTo(target));
        assert(ray.intersectObjects(cloth, false).length,
          `诊室门外可绕过隐私帘看到患者：${distance},${offset} → ${x},${z},${height}`);
        sightlines++;
      }
    }
  }
  assert(sightlines > 1000, '妇科隐私检查须覆盖门外正面、斜向和不同视线高度');
  const aisle = [[5.4, entry.z], [4.4, 10.9], [3.25, 10.9], [3.13, 10.965],
    [2.65, staff.z], [2.05, staff.z]];
  for (let i = 1; i < aisle.length; i++) {
    const a = aisle[i - 1], b = aisle[i];
    const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .02);
    for (let j = 0; j <= count; j++) for (let k = 0; k < 64; k++) {
      const from = new THREE.Vector3(a[0] + (b[0] - a[0]) * j / count, floor.y + 1.20,
        a[1] + (b[1] - a[1]) * j / count);
      const angle = k * Math.PI / 32;
      const ray = new THREE.Raycaster(from, new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)), 0, .4);
      assert(!ray.intersectObjects(cloth, false).length, '妇科0.80米通道不得穿过展开的隐私帘');
      aisleSamples++;
    }
  }
  entry.hold = 0; entry.update(1, null, 'manual');
  return { sightlines, aisleSamples, opaque: true, doorFullyOpen: true };
}
