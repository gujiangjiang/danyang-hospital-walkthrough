import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { clinicalCollision } from '../../../scene/spatial/mesh-collision.js';
import { component, finishEquipment } from '../../../render/geometry/finish-model.js';
import { link } from '../../../render/geometry/component-primitives.js';
import { wheels } from '../../../models/equipment/mobility/caster-base.js';
import { installClinicalInsets } from '../shared/wall-insets.js';
import { emergencyCart } from '../../../models/equipment/medical/carts/emergency-cart.js';
import { suctionBottles } from '../../../models/equipment/medical/surgery/suction-bottles.js';
import { ventilator } from '../../../models/equipment/medical/surgery/ventilator.js';

export function furnishDsaFittings(rig, floor) {
  const { place, collision, reserve, group } = rig;
  const put = (object, kind, x, z, yaw = 0) => {
    object.name = 'DSA · ' + kind; object.userData.dsaEquipment = kind; finishEquipment(object);
    place(object, x, z, yaw); clinicalCollision(collision, object);
    if (object.userData.clinicalFootprint && !reserve(object.userData.clinicalFootprint, object.name))
      throw new Error('DSA新增设备侵入原门洞：' + kind);
    return object;
  };
  const { group: wall, control, targets } = installClinicalInsets(rig, floor, 'dsa');
  put(emergencyCart(), '抢救车与除颤监护', 15.30, 42.80);
  put(ventilator(), '备用呼吸机', 20.48, 40.25, -Math.PI / 2);
  const suction = new THREE.Group();
  wheels(suction, .36, .28, .04); block(suction, MAT.plasticGrey, 0, .14, 0, .43, .06, .34);
  component(link(suction, [0, .14, -.08], [0, .82, -.08], .035, .035, MAT.steel), 'DSA · 吸引器连续支柱');
  block(suction, MAT.steel, 0, .82, 0, .40, .035, .28);
  const bottles = suctionBottles(); bottles.position.y = .835; suction.add(bottles);
  put(suction, '移动双瓶负压吸引', 20.48, 41.95, -Math.PI / 2);
  rig.exhibits.push(
    { ...targets[0], type: 'roomControl', label: 'DSA术野照明 · 切换亮度',
      activate() {
        const values = [1, .65, .35], value = values[(values.indexOf(control.state.brightness) + 1) % values.length];
        control.setBrightness(value); group.userData.dsaRoomLighting.setBrightness(value);
        return 'DSA术野照明亮度 ' + Math.round(value * 100) + '%';
      } },
    { ...targets[1], type: 'roomControl', label: 'DSA手术／麻醉计时 · 暂停或继续',
      activate() { control.toggleTimer(); return 'DSA手术／麻醉计时已' + (control.state.running ? '继续' : '暂停'); } },
  );
  group.userData.dsaSuite = { control, wall };
}
