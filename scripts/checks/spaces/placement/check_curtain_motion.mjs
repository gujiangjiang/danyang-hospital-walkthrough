import { nearestAction } from '../../../../src/interaction/actions/nearest-action.js';
import { activateAction } from '../../../../src/interaction/actions/activate.js';

export function checkCurtainMotion(h) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { curtains: 0, initiallyClosed: 0, reachable: 0, movingClips: 0 };
  const lifts = { inside: () => null, lobbyTargets: [] };
  const span = cloth => {
    const positions = cloth.geometry.attributes.position, segments = cloth.geometry.parameters.widthSegments;
    let length = 0;
    for (let i = 1; i <= segments; i++) {
      length += Math.hypot(positions.getX(i) - positions.getX(i - 1), positions.getZ(i) - positions.getZ(i - 1));
    }
    return length;
  };
  for (const world of h.built) {
    const { floor, group, exhibits, collision } = world;
    const actions = exhibits.filter(action => action.curtain);
    const installed = new Set(actions.map(action => action.curtain));
    assert(installed.size === actions.length && installed.size === [24, 6, 55][floor.id - 1],
      `${floor.id}F 的每幅围帘须有独立操作`);
    group.traverse(rail => {
      if (rail.userData.ceilingAttachment !== 'curtain') return;
      let owner = rail;
      while (owner && !installed.has(owner)) owner = owner.parent;
      assert(owner, '实体帘轨缺少开合控制：' + rail.name);
    });
    for (const action of actions) {
      const { curtain } = action;
      const reachable = [.55, .9, 1.3, 1.7, 1.9].some(distance => {
        for (let i = 0; i < 16; i++) {
          const yaw = i * Math.PI / 8;
          const position = { x: action.x + Math.sin(yaw) * distance, y: floor.y, z: action.z + Math.cos(yaw) * distance };
          if (collision.clear(position.x, position.z, .235, false)
            && nearestAction(world, floor.id, { position, yaw }, lifts, 'auto') === action) return true;
        }
        return false;
      });
      assert(reachable, '在帘轨附近找不到可操作站位：' + curtain.name);
      result.reachable++;
      const initial = curtain.userData.control.state.closed;
      if (initial) result.initiallyClosed++;
      if (!curtain.userData.criticalBedCurtain) {
        const cloth = curtain.getObjectByName('床旁帘布'), clips = curtain.getObjectByName('帘轨滑扣');
        assert(cloth && clips, '围帘缺少实体布面或滑扣：' + curtain.name);
        const before = span(cloth);
        const beforeClips = clips.geometry.attributes.position.array.slice();
        try {
          activateAction(action, {});
          assert(span(cloth) === before, '帘布开合不应跳切：' + curtain.name);
          action.updateCurtain(.24);
          const halfway = span(cloth);
          const clipPosition = clips.geometry.attributes.position.array;
          assert(clipPosition.some((value, index) => Math.abs(value - beforeClips[index]) > .03),
            '帘轨滑扣须随布面移动：' + curtain.name);
          result.movingClips++;
          action.updateCurtain(.40);
          const after = span(cloth);
          assert(initial ? before > halfway && halfway > after : before < halfway && halfway < after,
            '帘布须渐进展开或收拢：' + curtain.name);
        } finally {
          if (curtain.userData.control.state.closed !== initial) activateAction(action, {});
          action.updateCurtain(.65);
        }
        assert(Math.abs(span(cloth) - before) < .001, '反向操作未恢复原帘幅：' + curtain.name);
      }
      result.curtains++;
    }
  }
  assert(result.initiallyClosed === 4, '妇科连续帘和超声值班区须保留默认闭合状态');
  return result;
}
