import { MAT } from '../../../../src/render/materials/palette.js';
import { inPolygon, boundaryDistanceSq } from '../../../../src/scene/spatial/polygons.js';
import { activateAction } from '../../../../src/interaction/actions/activate.js';

export function checkCriticalCurtains(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { beds: 0, openHeads: 0, privacyRays: 0, railRays: 0, integratedIVStands: 0, controls: 0 };
  const up = new THREE.Vector3(0, 1, 0);
  h.scene.updateMatrixWorld(true);
  for (const world of h.built) {
    const { floor, group, exhibits } = world;
    const beds = [], curtains = [], pendants = [], trolleys = [];
    group.traverse(o => {
      if (o.userData.criticalCareBed) beds.push(o);
      if (o.userData.criticalBedCurtain) curtains.push(o);
      if (o.userData.eicuPendant || o.userData.resuscitationPendant) pendants.push(o);
      if (o.userData.ivTrackTrolley) trolleys.push(o);
    });
    assert(curtains.length === beds.length && beds.length === [16, 1, 9][floor.id - 1], '每张抢救床和 EICU 床须逐床配围帘');
    for (const curtain of curtains) {
      const { x, z } = curtain.position, label = curtain.name;
      const atBed = o => o.getWorldPosition(new THREE.Vector3()).distanceTo(curtain.getWorldPosition(new THREE.Vector3())) < .005;
      const bed = beds.find(atBed), pendant = pendants.find(atBed);
      const room = floor.rooms.find(poly => inPolygon(poly, x, z));
      assert(bed && pendant && room && Math.abs(curtain.rotation.y - bed.rotation.y) < .001, '围帘须对齐实际床位：' + label);
      let mountedIV = 0;
      pendant.traverse(o => { if (o.userData.ivStand?.mounted) mountedIV++; });
      assert(mountedIV === 2 && trolleys.every(o => {
        const p = o.getWorldPosition(new THREE.Vector3());
        return !inPolygon(room, p.x, p.z);
      }), '带两侧输液架的床旁吊臂不得重复安装输液顶轨：' + label);
      result.integratedIVStands += mountedIV;

      const rails = curtain.children.filter(o => o.userData.ceilingAttachment === 'curtain');
      assert(rails.length === 1, '每床只应有一条 U 型帘轨：' + label);
      const vec = (a, y, b) => curtain.localToWorld(new THREE.Vector3(a, y, b));
      const [wrap] = rails;
      const railHit = (a, b) => new THREE.Raycaster(vec(a, floor.ceiling - .18, b), up, 0, .19).intersectObject(wrap, true).length;
      const sides = [-1, 1].map(sign => {
        for (let a = .70; a < 1.12; a += .005) if (railHit(sign * a, .0)) return sign * (a + .016);
        throw new Error('床侧缺少直帘轨：' + label);
      });
      for (const a of sides) for (const b of [-.74, -.39, .14, .52, .78]) {
        assert(railHit(a, b), '床侧直帘轨不连续：' + label); result.railRays++;
      }
      const center = (sides[0] + sides[1]) / 2;
      assert(railHit(center, 1.38) && railHit((center + sides[0]) / 2, 1.307)
        && railHit((center + sides[1]) / 2, 1.307), '床尾弧轨不连续：' + label);
      result.railRays += 3;
      assert(Math.abs(new THREE.Box3().setFromObject(wrap, true).max.y - (floor.y + floor.ceiling)) < .002,
        '帘轨吊座须接实际吊顶：' + label);

      const cloth = curtain.children.filter(o => o.material === MAT.privacyCurtain);
      const runners = curtain.children.filter(o => o.name === '帘轨滑扣');
      assert(cloth.length === 1 && runners.length === 1, '每条 U 型轨只应挂一整块帘布：' + label);
      const [fabric] = cloth, [clips] = runners;
      const bounds = mesh => {
        mesh.geometry.computeBoundingBox();
        return mesh.geometry.boundingBox;
      };
      const leading = () => new THREE.Vector3().fromBufferAttribute(fabric.geometry.attributes.position, fabric.geometry.parameters.widthSegments);
      const controlAt = vec(0, 0, 1.38);
      const action = exhibits.find(o => o.curtain === curtain);
      assert(action?.label === '拉合围帘' && Math.hypot(action.x - controlAt.x, action.z - controlAt.z) < .005,
        '围帘应默认收拢并在床尾提供拉合提示：' + label);
      const open = leading(), openRunners = bounds(clips).max.z;
      assert(bounds(fabric).min.x > .72 && open.z < 0, '整块帘布须收在一侧：' + label);
      try {
        activateAction(action, {});
        assert(leading().equals(open) && action.label === '拉开围帘', '操作不应令帘布跳到终点：' + label);
        action.updateCurtain(.18);
        const partial = leading();
        assert(partial.x > .60 && partial.z > open.z + .10 && bounds(clips).max.z > openRunners + .10,
          '帘布和滑扣须先沿收拢的一侧前进：' + label);
        activateAction(action, {});
        assert(leading().equals(partial), '反向开合时帘布位置不应跳动：' + label);
        action.updateCurtain(.10);
        assert(leading().z < partial.z && leading().z > open.z, '反向开合须原路收拢帘布：' + label);
        activateAction(action, {});
        action.updateCurtain(.70);
        const drawn = leading();
        assert(drawn.x < -.80 && drawn.z < -.80 && bounds(fabric).max.z > 1.35, '同一块帘布须绕过床尾拉到对侧：' + label);
        const point = new THREE.Vector3();
        curtain.traverse(mesh => {
          if (!mesh.isMesh) return;
          const positions = mesh.geometry.attributes.position;
          for (let i = 0; i < positions.count; i++) {
            point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
            // A wall-backed cloth lip alone may meet the finish beyond the CAD room inset.
            assert(inPolygon(room, point.x, point.z) || mesh.material === MAT.privacyCurtain
              && boundaryDistanceSq(room, point.x, point.z) < .046 ** 2, '围帘或吊点越过原房间边界：' + label);
          }
        });
        const rayBetween = (eye, target) => {
          const delta = target.sub(eye), distance = delta.length();
          return new THREE.Raycaster(eye, delta.normalize(), 0, distance);
        };
        for (const a of [-.45, 0, .45]) {
          const y = floor.ceiling - .10;
          assert(!rayBetween(vec(a, y, -1.50), vec(a, y, -.60)).intersectObject(wrap, true).length
            && !rayBetween(vec(a, 1.40, -1.50), vec(a, .70, -.60)).intersectObject(fabric).length,
          '床头须敞开，不得横跨轨道或帘布：' + label);
        }
        result.openHeads++;
        for (const [a, b] of [[2, 0], [-2, 0], [0, 2.1], [1.55, 1.55], [-1.55, 1.55]]) {
          const eye = vec(a, 1.64, b);
          if (!inPolygon(room, eye.x, eye.z)) continue;
          for (const [u, v] of [[0, -.84], [-.40, -.68], [.40, -.68], [0, .80]]) {
            const hits = rayBetween(eye, vec(u, .70, v)).intersectObject(fabric);
            assert(hits.length, '拉合帘布须连续遮住床侧和床尾：' + label);
            result.privacyRays++;
          }
        }
      } finally {
        if (curtain.userData.control.state.closed) activateAction(action, {});
        action.updateCurtain(.70);
      }
      assert(leading().distanceTo(open) < .001, '围帘拉开状态未恢复：' + label);
      result.controls++; result.beds++;
    }
  }
  return result;
}
