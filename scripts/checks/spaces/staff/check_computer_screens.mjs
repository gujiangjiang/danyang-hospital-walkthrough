// Measure the installed screen and bezel, including geometry merged by batching.
export function checkComputerScreens(h, THREE) {
  const perFloor = [];
  let rays = 0;
  h.scene.updateMatrixWorld(true);
  for (const { floor, group } of h.built) {
    let computers = 0;
    group.traverse(pc => {
      if (!pc.userData.desktopComputer) return;
      const position = pc.getWorldPosition(new THREE.Vector3()).toArray().map(value => value.toFixed(2));
      const label = `${floor.id}F / ${pc.name || pc.parent.name || '台式电脑'} (${position.join(', ')})`;
      const assert = (ok, message) => { if (!ok) throw new Error(`${message}: ${label}`); };
      const monitor = pc.children.find(o => o.userData.computerMonitor) || pc;
      const cast = (from, to) => {
        const origin = monitor.localToWorld(new THREE.Vector3(...from));
        const delta = monitor.localToWorld(new THREE.Vector3(...to)).sub(origin);
        const [hit] = new THREE.Raycaster(origin, delta.clone().normalize(), 0, delta.length())
          .intersectObject(group, true);
        assert(hit, '显示器实物几何缺失');
        rays++;
        return { material: hit.object.material, z: monitor.worldToLocal(hit.point).z };
      };
      const front = (x, y) => cast([x, y, .022], [x, y, -.024]);
      const picture = front(0, .32);
      assert(picture.material.map, '屏幕正面须保留显示内容');
      for (const [x, y] of [[-.268, .32], [.268, .32], [0, .153], [0, .487]]) {
        const rim = front(x, y), recess = rim.z - picture.z;
        assert(rim.material.map !== picture.material.map && recess > .001 && recess < .005,
          `画面须轻微内嵌在四面边框内（${x}, ${y}；深度差 ${recess.toFixed(4)}m）`);
      }
      for (const x of [-.244, .244]) for (const y of [.18, .46]) {
        const edge = front(x, y);
        assert(edge.material.map === picture.material.map && Math.abs(edge.z - picture.z) < .0005,
          '屏幕四角须共面且可见');
      }
      for (const side of [-1, 1]) {
        const casing = cast([side * .29, .32, picture.z], [side * .24, .32, picture.z]);
        assert(casing.material.map !== picture.material.map, '侧边不应显示屏幕贴图');
        const oblique = cast([side * .292, .40, .022], [side * .19, .40, picture.z - .002]);
        assert(oblique.material.map === picture.material.map, '斜视时应能在边框内看到画面');
      }
      const rear = cast([0, .32, -.048], [0, .32, .02]);
      assert(rear.material.map !== picture.material.map, '后壳不应显示屏幕贴图');
      assert(picture.z - rear.z <= .015, '显示器上半部的屏体应采用薄型结构');
      const lower = cast([.16, .207, -.048], [.16, .207, .02]);
      assert(picture.z - lower.z <= .027, '后壳只在下缘局部加厚');
      computers++;
    });
    if (!computers) throw new Error(`${floor.id}F 无台式电脑可供检查`);
    perFloor.push(computers);
  }
  return { perFloor, computers: perFloor.reduce((sum, count) => sum + count, 0), rays };
}
