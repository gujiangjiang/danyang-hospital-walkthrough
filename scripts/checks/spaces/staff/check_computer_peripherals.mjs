export function checkComputerPeripherals(h, THREE) {
  const result = { computers: 0, hosts: 0, keyboards: 0, mice: 0, mousepads: 0, supportRays: 0, perFloor: [] };
  const unsupported = [];
  h.scene.updateMatrixWorld(true);
  for (const b of h.built) {
    let count = 0;
    b.group.traverse(pc => {
      if (!pc.userData.desktopComputer) return;
      const label = `${b.floor.id}F ${pc.name || pc.parent.name} @ ${pc.getWorldPosition(new THREE.Vector3()).toArray().map(n => n.toFixed(3))}`;
      const assert = (ok, message) => { if (!ok) throw new Error(message + '：' + label); };
      const parts = pc.children.filter(o => o.userData.computerPeripheral);
      const part = role => {
        const found = parts.filter(o => o.userData.computerPeripheral === role);
        assert(found.length === 1, '每台电脑须各有一件' + role); return found[0];
      };
      const host = part('host'), keyboard = part('keyboard'), mouse = part('mouse'), pad = part('mousepad');
      const inverse = pc.matrixWorld.clone().invert();
      const bounds = object => {
        const box = new THREE.Box3();
        object.traverse(mesh => {
          if (!mesh.isMesh) return;
          const pos = mesh.geometry.attributes.position, matrix = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
          for (let i = 0; i < pos.count; i++) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(matrix));
        });
        return box;
      };
      const hb = bounds(host), kb = bounds(keyboard), mb = bounds(mouse), pb = bounds(pad);
      assert(hb.max.y < .05 && hb.max.x - hb.min.x < .19 && hb.max.z - hb.min.z < .19, '主机应为桌面小型机');
      assert(Math.abs(kb.min.y) < .0001 && kb.max.y <= .016, '键盘应平底贴桌且无底部凸块');
      assert(pb.min.x > kb.max.x + .01 && mb.min.x > pb.min.x && mb.max.x < pb.max.x
        && mb.min.z > pb.min.z && mb.max.z < pb.max.z && Math.abs(mb.min.y - pb.max.y) < .001, '鼠标及垫须位于键盘右侧并相互承托');
      const luminance = object => {
        let material;
        object.traverse(o => { if (!material && o.isMesh) material = o.material; });
        const c = material.color; return c.r * .2126 + c.g * .7152 + c.b * .0722;
      };
      assert(luminance(mouse) > luminance(pad) * 2, '浅色鼠标与深色鼠标垫应清楚区分');
      // Test actual installed desks, including narrow CAD tops and the tilted lectern.
      for (const box of [hb, kb, pb]) for (const sx of [.08, .92]) for (const sz of [.08, .92]) {
        const x = THREE.MathUtils.lerp(box.min.x, box.max.x, sx), z = THREE.MathUtils.lerp(box.min.z, box.max.z, sz);
        const from = pc.localToWorld(new THREE.Vector3(x, .070, z));
        const hits = new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0), 0, .18).intersectObject(b.group, true);
        const support = hits.find(hit => {
          for (let node = hit.object; node; node = node.parent) if (node === pc) return false;
          return !hit.object.material.transparent && hit.face?.normal;
        });
        if (!support || Math.abs(support.point.y - pc.getWorldPosition(new THREE.Vector3()).y) >= .065)
          unsupported.push({ label, at: [x, z].map(n => +n.toFixed(3)) });
        result.supportRays++;
      }
      result.hosts++; result.keyboards++; result.mice++; result.mousepads++; result.computers++; count++;
    });
    result.perFloor.push(count);
  }
  if (unsupported.length) throw new Error('电脑外设缺少台面承托：' + JSON.stringify(unsupported));
  return result;
}
