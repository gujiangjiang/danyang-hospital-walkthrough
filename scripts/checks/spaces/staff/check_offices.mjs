export function checkOffices(h, THREE, layouts, inPolygon, currentRoom) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const result = { rooms: 0, desks: 0, chairs: 0, computers: 0, cabinets: 0, printers: 0 };
  for (const layout of layouts) {
    const world = h.built[layout.floor - 1], root = world.group;
    root.updateMatrixWorld(true);
    const room = world.floor.districts.find(r => r.poly && inPolygon(r.poly, ...layout.anchor));
    assert(room?.kind === 'office', '办公室缺少原图房间：' + layout.id);
    const items = [];
    root.traverse(o => { if (o.userData.reviewedOffice?.id === layout.id) items.push(o); });
    const role = text => items.filter(o => o.userData.reviewedOffice.role === text);
    const desks = role('办公桌'), chairs = role('办公椅'), cabinets = role('储物柜'), printers = role('打印复印一体机');
    assert(desks.length === layout.desks.length && chairs.length === layout.desks.length, '办公桌椅缺失：' + layout.id);
    assert(cabinets.length === layout.cabinets.length && printers.length === (layout.printer ? 1 : 0), '办公储物或打印设施缺失');
    for (const item of items) {
      const inverse = root.matrixWorld.clone().invert();
      item.traverse(mesh => {
        if (!mesh.isMesh) return;
        const vertices = mesh.geometry.attributes.position;
        const matrix = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
        for (let i = 0; i < vertices.count; i++) {
          const p = new THREE.Vector3().fromBufferAttribute(vertices, i).applyMatrix4(matrix);
          assert(inPolygon(room.poly, p.x, p.z), '办公室整件家具越界：' + item.name + ' / ' + [p.x, p.z]);
        }
      });
    }
    for (const desk of desks) {
      const pcs = desk.children.filter(o => o.userData.desktopComputer);
      assert(pcs.length === 1, '每个工位必须有一台电脑'); result.computers++;
      const [x, z, degrees] = layout.desks[desk.userData.reviewedOffice.index];
      assert(Math.hypot(desk.position.x - x, desk.position.z - z) < .001
        && Math.abs(desk.rotation.y - degrees * Math.PI / 180) < .001, '办公桌偏离CAD位置');
    }
    if (layout.printer) {
      const a = new THREE.Box3().setFromObject(printers[0]);
      assert(cabinets.some(c => { const b = new THREE.Box3().setFromObject(c);
        return Math.abs(a.min.y - b.max.y) < .002 && a.min.x >= b.min.x && a.max.x <= b.max.x
          && a.min.z >= b.min.z && a.max.z <= b.max.z; }), '打印复印一体机必须稳放在柜面');
    }
    assert(currentRoom(world.floor, ...layout.anchor).name === layout.name, '办公室定位显示名称错误');
    result.rooms++; result.desks += desks.length; result.chairs += chairs.length;
    result.cabinets += cabinets.length; result.printers += printers.length;
  }
  return result;
}
