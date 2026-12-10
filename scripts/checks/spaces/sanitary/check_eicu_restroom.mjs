export function checkEicuRestroom(h, THREE, RESTROOMS) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const world = h.built[2], fixtures = [];
  world.group.updateMatrixWorld(true);
  world.group.traverse(o => { if (o.userData.restroomFixture?.id === '3-eicu') fixtures.push(o); });
  assert(fixtures.length === 2 && fixtures.some(o => o.userData.restroomFixture.kind === 'seated')
    && fixtures.some(o => o.userData.restroomFixture.kind === 'basin'), 'EICU卫生间须为一件坐便器及一件洗手盆');
  const layout = RESTROOMS[3].find(r => r.id === '3-eicu');
  for (const f of layout.fixtures) {
    const item = fixtures.find(o => o.userData.restroomFixture.kind === f.kind);
    assert(Math.hypot(item.position.x - f.x, item.position.z - f.z) < .001
      && Math.abs(item.rotation.y - f.yaw) < .001, 'EICU洁具位置或朝向偏离配置');
  }
  const root = world.group.getObjectByName('EICU卫生间 · 原图成品隔间');
  assert(root && root.children.filter(o => o.userData.eicuPartition).length === 7
    && root.getObjectByName('EICU卫生间 · 壁挂淋浴') && root.getObjectByName('不锈钢格栅地漏'), 'EICU卫生间成品隔间、淋浴及地漏缺失');
  const paths = [[[12.42, 36.25], [12.48, 37.12], [12.48, 38.53], [13.20, 38.70]],
    [[12.48, 37.55], [13.50, 37.55]], [[12.48, 36.40], [13.45, 36.40]]];
  let samples = 0;
  for (const path of paths) for (let k = 1; k < path.length; k++) for (let i = 0; i <= 40; i++) {
    const x = path[k - 1][0] + (path[k][0] - path[k - 1][0]) * i / 40;
    const z = path[k - 1][1] + (path[k][1] - path[k - 1][1]) * i / 40;
    assert(world.collision.clear(x, z, .235, false), 'EICU卫生间入口至厕位、淋浴或洗手盆通路受阻：' + [x, z]); samples++;
  }
  return { seated: 1, basins: 1, partitions: 5, openLeaves: 2, shower: 1, routeSamples: samples };
}
