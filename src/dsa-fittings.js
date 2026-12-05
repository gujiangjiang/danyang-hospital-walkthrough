import * as THREE from 'three';
import { MAT } from './materials.js';
import { block, clinicalCollision, component, finishEquipment, link, wheels } from './clinical-models.js';
import { clinicalWall, warmingCabinet } from './clinical-wall.js';
import { emergencyCart, suctionBottles, ventilator } from './surgical-equipment.js';

export function furnishDsaFittings(rig, floor) {
  const { place, collision, reserve, group } = rig;
  const put = (object, kind, x, z, yaw = 0) => {
    object.name = 'DSA · ' + kind; object.userData.dsaEquipment = kind; finishEquipment(object);
    place(object, x, z, yaw); clinicalCollision(collision, object);
    if (object.userData.clinicalFootprint && !reserve(object.userData.clinicalFootprint, object.name))
      throw new Error('DSA新增设备侵入原门洞：' + kind);
    return object;
  };
  const wall = put(clinicalWall({ height: floor.ceiling, title: 'DSA介入间 · 综合控制',
    roomLabel: 'DSA介入间', lightLabel: '术野照明', modules: [
      { x: -1.43, width: .98, low: 1.02, high: 2.55, kind: 'catheter' },
      { x: -.24, width: .99, low: .90, high: 2.22, kind: 'nursing' },
      { x: 1.12, width: 1.45, low: 1.14, high: 2.12, kind: 'control' },
    ] }), '内嵌导管护理中控设备带', 18.85, 43.10, Math.PI);
  put(warmingCabinet(), '双区保温柜', 20.75, 42.20, -Math.PI / 2);
  put(emergencyCart(), '抢救车与除颤监护', 15.15, 42.80);
  put(ventilator(), '备用呼吸机', 20.75, 40.10, -Math.PI / 2);
  const suction = new THREE.Group();
  wheels(suction, .36, .28, .04); block(suction, MAT.plasticGrey, 0, .14, 0, .43, .06, .34);
  component(link(suction, [0, .14, -.08], [0, .82, -.08], .035, .035, MAT.steel), 'DSA · 吸引器连续支柱');
  block(suction, MAT.steel, 0, .82, 0, .40, .035, .28);
  const bottles = suctionBottles(); bottles.position.y = .835; suction.add(bottles);
  put(suction, '移动双瓶负压吸引', 20.60, 37.40, -Math.PI / 2);
  const control = wall.userData.control;
  rig.exhibits.push(
    { type: 'roomControl', label: 'DSA术野照明 · 切换亮度', x: 17.45, z: 43.04, range: 1.55, targetHeight: 1.67,
      canReach(p) { return p.z < 43.04; },
      activate() {
        const values = [1, .65, .35], value = values[(values.indexOf(control.state.brightness) + 1) % values.length];
        control.setBrightness(value); group.userData.dsaRoomLighting.setBrightness(value);
        return 'DSA术野照明亮度 ' + Math.round(value * 100) + '%';
      } },
    { type: 'roomControl', label: 'DSA手术／麻醉计时 · 暂停或继续', x: 18.02, z: 43.04, range: 1.55, targetHeight: 1.67,
      canReach(p) { return p.z < 43.04; },
      activate() { control.toggleTimer(); return 'DSA手术／麻醉计时已' + (control.state.running ? '继续' : '暂停'); } },
  );
  group.userData.dsaSuite = { control, wall };
}
