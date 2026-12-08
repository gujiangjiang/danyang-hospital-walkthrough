import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { clinicalCollision } from '../../../scene/spatial/mesh-collision.js';
import { cylinder } from '../../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { installClinicalInsets } from '../shared/wall-insets.js';
import { anesthesiaWorkstation } from '../../../models/equipment/medical/surgery/anesthesia-workstation.js';
import { emergencyCart } from '../../../models/equipment/medical/carts/emergency-cart.js';
import { mayoTray } from '../../../models/equipment/medical/surgery/mayo-tray.js';
import { medicalPendant } from '../../../models/equipment/medical/suspended/medical-pendant.js';
import { mobileCArm } from '../../../models/equipment/medical/imaging/mobile-c-arm.js';
import { segmentedOperatingTable } from '../../../models/equipment/medical/surgery/operating-table.js';
import { suctionBottles } from '../../../models/equipment/medical/surgery/suction-bottles.js';
import { tourniquetUnit } from '../../../models/equipment/medical/surgery/tourniquet.js';
import { ventilator } from '../../../models/equipment/medical/surgery/ventilator.js';
import { surgicalLightRig } from '../../../models/equipment/medical/surgery/surgical-light.js';

export function furnishOperatingRoom(rig, floor) {
  if (floor.id !== 2) return;
  const { group, collision, place, reserve } = rig;
  const put = (object, kind, x, z, yaw = 0) => {
    object.name = `手术室 · ${kind}`; object.userData.operatingEquipment = kind; finishEquipment(object);
    place(object, x, z, yaw);
    clinicalCollision(collision, object);
    if (object.userData.clinicalFootprint && !reserve(object.userData.clinicalFootprint, object.name))
      throw new Error('手术室设备侵入原门洞：' + kind);
    return object;
  };
  put(segmentedOperatingTable(), '分段电动手术床', 2.70, 28.05);
  const lights = put(surgicalLightRig(floor.ceiling), '双头无影灯与屏幕吊臂', 2.70, 26.72);
  const { group: wall, control, targets } = installClinicalInsets(rig, floor, 'or');
  put(anesthesiaWorkstation(), '麻醉工作站与呼吸模块', 5.10, 25.82, -Math.PI / 2);
  put(ventilator(), '备用呼吸机', .74, 25.39, Math.PI / 2);
  const anesthesiaPendant = put(medicalPendant(floor.ceiling), '麻醉供气监护吊塔', 4.96, 26.80);
  const surgicalPendant = put(medicalPendant(floor.ceiling, { monitor: false, suction: false }), '外科双臂吊塔', 4.96, 28.62, -Math.PI / 2);
  put(mayoTray(), '无菌器械托盘车', 4.73, 29.42);
  // Park parallel to the west wall, clear of the wash-down door and bedside aisle.
  put(mobileCArm(), '移动C臂机', .66, 27.64, Math.PI / 2);
  put(emergencyCart(), '抢救车与除颤监护', .74, 29.10, Math.PI / 2);
  put(tourniquetUnit(), '双通道气囊止血器', 5.30, 30.06, -Math.PI / 2);
  const bottles = suctionBottles(); bottles.position.y = .16;
  const suction = new THREE.Group(); suction.add(bottles);
  block(suction, MAT.plasticGrey, 0, .10, 0, .40, .12, .28);
  for (const x of [-.16, .16]) for (const z of [-.10, .10]) cylinder(suction, MAT.rubber, x, .02, z, .020, .04);
  put(suction, '备用双瓶吸引器', .60, 29.80, Math.PI / 2);
  const controls = [
    { ...targets[0], type: 'roomControl', label: '无影灯亮度 · 切换',
      activate() {
        const values = [1, .65, .35], next = values[(values.indexOf(control.state.brightness) + 1) % values.length];
        control.setBrightness(next); lights.userData.setBrightness(next);
        return '无影灯亮度 ' + Math.round(next * 100) + '%';
      } },
    { ...targets[1], type: 'roomControl', label: '手术／麻醉计时 · 暂停或继续',
      activate() { control.toggleTimer(); return '手术／麻醉计时已' + (control.state.running ? '继续' : '暂停'); } },
  ];
  rig.exhibits.push(...controls);
  group.userData.operatingRoom = { control, lights, anesthesiaPendant, surgicalPendant };
}

export function updateOperatingRoom(world, seconds) {
  if (world.detailGroups) {
    for (const group of world.detailGroups) group.userData.operatingRoom?.control.update(seconds);
    return;
  }
  world.group.children[0].userData.operatingRoom?.control.update(seconds);
}
