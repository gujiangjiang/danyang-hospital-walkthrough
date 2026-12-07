// Focused checks of the real furnishings and their visible screen surfaces.
export async function checkWardHeadwalls(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const { patientHeadWall } = await import('/src/bed-layout.js');
  const { inPolygon } = await import('/src/geometry.js');
  const { checkRecoveryRoom } = await import('/scripts/check_recovery_room.mjs');
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const result = { ward: 0, EICU: 0, 抢救室: 0, 恢复区: 0, terminals: 0, callKeys: 0, screenRays: 0, sillUnits: 0, raisedTerminals: 0, backingSamples: 0 };
  h.scene.updateMatrixWorld(true);
  for (const index of [1, 2]) {
    const world = h.built[index], units = [], terminals = [], keys = new Set();
    world.group.traverse(o => {
      if (o.userData.bedHeadwall) units.push(o);
      if (o.userData.bedsideTerminal) terminals.push(o);
    });
    const boxes = units.map(o => new T.Box3().setFromObject(o));
    for (const [i, unit] of units.entries()) {
      const data = unit.userData.bedHeadwall, box = boxes[i];
      result[data.zone]++;
      const normal = unit.getWorldDirection(new T.Vector3());
      const origin = unit.getWorldPosition(new T.Vector3());
      assert(Math.abs((origin.x - data.wall[0]) * normal.x + (origin.z - data.wall[1]) * normal.z - .042) < .001,
        '设备带背部须固定在原墙面：' + unit.name);
      if (data.belowWindow) {
        const band = unit.children.find(o => o.userData.bedServiceBand);
        assert(new T.Box3().setFromObject(band).max.y - world.floor.y < .90, '临窗设备带不可遮住玻璃：' + unit.name);
        result.sillUnits++;
      }
      for (const t of [-.64, -.32, 0, .32, .64]) {
        const wall = patientHeadWall(world.floor, data.bed[0] + Math.cos(data.yaw) * (t + data.lateral),
          data.bed[1] - Math.sin(data.yaw) * (t + data.lateral), data.yaw);
        assert(Math.hypot(wall.x - data.wall[0] - Math.cos(data.yaw) * t,
          wall.z - data.wall[1] + Math.sin(data.yaw) * t) < .075, '设备带缺少连续背墙：' + unit.name);
        result.backingSamples++;
      }
      for (let j = i + 1; j < units.length; j++) assert(!box.intersectsBox(boxes[j]),
        '相邻床头设备带重叠：' + unit.name + ' / ' + units[j].name);
      if (data.zone !== 'ward') assert(!unit.children.some(o => o.userData.bedsideTerminal), '监护/恢复设备带不应配床头机');
    }
    for (const terminal of terminals) {
      const data = terminal.userData.bedsideTerminal, key = data.room + '-' + data.number;
      assert(!keys.has(key) && data.integratedCall, '床头机编号重复或未集成呼叫'); keys.add(key);
      let screen, call;
      terminal.traverse(o => { if (o.userData.wardBedsideScreen) screen = o; if (o.userData.wardCallButton) call = o; });
      assert(screen && call, '同一床头机内缺少屏幕或呼叫键');
      assert(screen.getWorldPosition(new T.Vector3()).y - world.floor.y > 1.2, '床头屏应高于床头板');
      if (terminal.position.y > .5) result.raisedTerminals++;
      for (const mesh of [screen, call]) {
        for (const dx of mesh === screen ? [-.09, 0, .09] : [0]) {
          const at = mesh.localToWorld(new T.Vector3(dx, 0, 0)), n = mesh.getWorldDirection(new T.Vector3());
          const hit = new T.Raycaster(at.clone().addScaledVector(n, .20), n.negate(), 0, .201)
            .intersectObject(world.group, true).find(hit => !hit.object.material.transparent);
          assert(hit?.object === mesh, '床头机屏幕/呼叫键被机壳遮挡：' + key); result.screenRays++;
        }
      }
      result.terminals++; result.callKeys++;
    }
  }
  assert(result.ward === 46 && result.EICU === 7 && result.抢救室 === 2 && result.恢复区 === 4, '逐床设备带数量不匹配：' + JSON.stringify(result));
  assert(result.terminals === 46 && result.callKeys === 46, '46张普通病床须逐床配一体机');
  assert(result.sillUnits === 12 && result.raisedTerminals === 2, '12段临窗设备带须避开窗洞，两台临窗床头机须抬高');
  result.recovery = checkRecoveryRoom(h, T, inPolygon);
  return result;
}
