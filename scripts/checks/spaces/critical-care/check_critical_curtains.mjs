import { MAT } from '../../../../src/render/materials/palette.js';
import { inPolygon, boundaryDistanceSq } from '../../../../src/scene/spatial/polygons.js';
import { activateAction } from '../../../../src/interaction/actions/activate.js';

export function checkCriticalCurtains(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { beds: 0, rearRails: 0, privacyRays: 0, railRays: 0, integratedIVStands: 0, controls: 0 };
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
      const { rearRail } = curtain.userData.criticalBedCurtain;
      assert(rails.length === (rearRail ? 2 : 1), 'U 型帘轨与必要的床头补帘须分件装配：' + label);
      const vec = (a, y, b) => curtain.localToWorld(new THREE.Vector3(a, y, b));
      const railHit = (a, b) => new THREE.Raycaster(vec(a, floor.ceiling - .18, b), up, 0, .19).intersectObject(rails.at(-1), true).length;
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
      for (const rail of rails) assert(Math.abs(new THREE.Box3().setFromObject(rail, true).max.y - (floor.y + floor.ceiling)) < .002,
        '帘轨吊座须接实际吊顶：' + label);
      if (rearRail) result.rearRails++;

      const parked = curtain.getObjectByName('收拢帘布'), drawn = curtain.getObjectByName('拉合帘布');
      const controlAt = vec(0, 0, 1.38);
      const action = exhibits.find(o => o.type === 'roomControl' && Math.hypot(o.x - controlAt.x, o.z - controlAt.z) < .005);
      assert(action && parked.visible && !drawn.visible && action.label === '拉合围帘', '围帘应默认收拢并提供拉合提示：' + label);
      try {
        activateAction(action, {});
        assert(!parked.visible && drawn.visible && action.label === '拉开围帘', '围帘拉合状态未生效：' + label);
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
        const eyes = [[2, 0], [-2, 0], [0, 2.1], [1.55, 1.55], [-1.55, 1.55], [1.55, -1.18], [-1.55, -1.18]];
        if (rearRail) eyes.push([0, -1.55], [.90, -1.55], [-.90, -1.55]);
        for (const [a, b] of eyes) {
          const eye = vec(a, 1.64, b);
          if (b > -1.3 && !inPolygon(room, eye.x, eye.z)) continue;
          for (const [u, v] of [[0, -.84], [-.40, -.68], [.40, -.68], [0, .80]]) {
            const delta = vec(u, .70, v).sub(eye), distance = delta.length();
            const hits = new THREE.Raycaster(eye, delta.normalize(), 0, distance).intersectObject(drawn, true);
            assert(hits.some(hit => hit.object.material === MAT.privacyCurtain), '帘布拉合后床体仍有直视缝：' + label);
            result.privacyRays++;
          }
        }
      } finally { if (drawn.visible) activateAction(action, {}); }
      assert(!drawn.visible && parked.visible, '围帘拉开状态未恢复：' + label);
      result.controls++; result.beds++;
    }
  }
  return result;
}
