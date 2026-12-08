export function checkOfficeDevices(h, THREE, inPolygon) {
  const result = { printers: 0, supportRays: 0, separationChecks: 0, inventory: [], phones: 0,
    phoneSupportRays: 0, phoneSeparationChecks: 0, phoneInventory: [] };
  const clinicWorkstations = ['急诊妇科', '心电图室', '急诊口腔科', '胸痛卒中', '急诊眼科', '急诊耳鼻喉科', '清创室', '急诊创伤科', '急诊综合科', '超声科']
    .map(name => `clinic-${name}-1`);
  const requiredPrinters = new Set([
    ...clinicWorkstations, 'clinic-急诊综合科-2', 'pediatrics-west', 'pediatrics-east',
    'station-resuscitation', 'station-infusion', 'station-ward', 'station-eicu', 'cashier-accessible', 'cashier-main',
    'imaging-reading-west', 'imaging-reading-east', 'ct-dr-window-report', 'office-physicians', 'office-director', 'counter-导医',
  ]);
  // The surgical consultation room now has the CAD table and four stools.
  // Its former generic workstation is absent from the current phone inventory.
  const phoneLocations = {
    1: [...clinicWorkstations, 'station-resuscitation', 'cashier-main', 'counter-预检分诊-1', 'counter-导医',
      'imaging-reading-west', 'imaging-reading-east', 'ct-dr-window-report'],
    2: ['pediatrics-west', 'station-infusion', 'counter-采样-1', 'counter-护士站-1',
      'office-lab-office-north-1', 'office-lab-office-south-1'],
    3: ['station-ward', 'station-eicu', 'office-director-1', 'office-physicians-1', 'office-eicu-office-1'],
  };
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  h.scene.updateMatrixWorld(true);
  for (const b of h.built) {
    const devices = [], computers = [], phones = [];
    const phoneSpaces = new Map();
    const requiredPhones = new Set(phoneLocations[b.floor.id]);
    b.group.traverse(o => {
      if (o.userData.desktopPrinter) devices.push(o);
      if (o.userData.desktopComputer) computers.push(o);
      if (o.userData.deskPhone) phones.push(o);
    });
    for (const item of devices) {
      const { id, placement } = item.userData.desktopPrinter, pos = item.getWorldPosition(new THREE.Vector3());
      assert(requiredPrinters.delete(id), `计划外或重复的打印机：${id}`);
      const inverse = item.matrixWorld.clone().invert();
      for (const x of [-.22, .22]) for (const z of [-.14, .14]) {
        const from = item.localToWorld(new THREE.Vector3(x, .015, z));
        const hits = new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0), 0, .10).intersectObject(b.group, true);
        const support = hits.find(hit => {
          for (let node = hit.object; node; node = node.parent) if (node === item) return false;
          return !hit.object.material.transparent;
        });
        assert(support && Math.abs(support.point.y - pos.y) < .012, '打印机没有完整台面承托：' + id + ' / ' + [x, z]);
        result.supportRays++;
      }
      const printerBox = new THREE.Box3(new THREE.Vector3(-.263, .005, -.173), new THREE.Vector3(.263, .300, .173));
      for (const pc of computers) {
        if (pc.getWorldPosition(new THREE.Vector3()).distanceTo(pos) > 1.5) continue;
        pc.traverse(mesh => {
          if (!mesh.isMesh) return;
          const vertices = mesh.geometry.attributes.position, matrix = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
          const box = new THREE.Box3();
          for (let i = 0; i < vertices.count; i++) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(vertices, i).applyMatrix4(matrix));
          assert(!box.intersectsBox(printerBox), '打印机与电脑外设重叠：' + id + ' / ' + pc.name);
          result.separationChecks++;
        });
      }
      result.printers++;
      result.inventory.push({ floor: b.floor.id, id, placement, at: pos.toArray().map(n => +n.toFixed(4)) });
    }
    for (const phone of phones) {
      const { id } = phone.userData.deskPhone, pos = phone.getWorldPosition(new THREE.Vector3());
      assert(requiredPhones.delete(id), `${b.floor.id}F 计划外或重复的固定电话：${id}`);
      const room = b.floor.rooms.findIndex(poly => inPolygon(poly, pos.x, pos.z));
      // Cashier and sampling phones sit on fitted counters outside the extracted room polygons.
      const space = room >= 0 ? `room-${room}` : id.startsWith('cashier-') ? 'cashier'
        : id.startsWith('counter-采样-') ? 'sampling' : null;
      assert(space, '无法核对固定电话所属空间：' + id);
      assert(!phoneSpaces.has(space), '同一空间只能保留一台电话：' + id + ' / ' + phoneSpaces.get(space));
      phoneSpaces.set(space, id);
      const inverse = phone.matrixWorld.clone().invert();
      const phoneBox = new THREE.Box3(new THREE.Vector3(-.079, .001, -.094), new THREE.Vector3(.079, .066, .094));
      for (const x of [-.065, .065]) for (const z of [-.075, .075]) {
        const from = phone.localToWorld(new THREE.Vector3(x, .010, z));
        const hits = new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0), 0, .10).intersectObject(b.group, true);
        const support = hits.find(hit => {
          for (let node = hit.object; node; node = node.parent) if (node === phone) return false;
          return !hit.object.material.transparent;
        });
        assert(support && Math.abs(support.point.y - pos.y) < .012, '电话机没有台面承托：' + id);
        result.phoneSupportRays++;
      }
      for (const other of [...computers, ...devices, ...phones]) {
        if (other === phone || other.getWorldPosition(new THREE.Vector3()).distanceTo(pos) > 1.5) continue;
        other.traverse(mesh => {
          if (!mesh.isMesh) return;
          const vertices = mesh.geometry.attributes.position, matrix = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
          const box = new THREE.Box3();
          for (let i = 0; i < vertices.count; i++) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(vertices, i).applyMatrix4(matrix));
          assert(!box.intersectsBox(phoneBox), '电话机与电脑、打印机或相邻电话重叠：' + id + ' / ' + other.name);
          result.phoneSeparationChecks++;
        });
      }
      result.phones++;
      result.phoneInventory.push({ floor: b.floor.id, id, space, at: pos.toArray().map(n => +n.toFixed(4)) });
    }
    assert(requiredPhones.size === 0, `${b.floor.id}F 缺少固定电话：${[...requiredPhones].join('、')}`);
  }
  assert(requiredPrinters.size === 0, `缺少要求区域的打印机：${[...requiredPrinters].join('、')}`);
  return result;
}
