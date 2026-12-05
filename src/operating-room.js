import * as THREE from 'three';
import { MAT } from './materials.js';
import { block, clinicalCollision, cylinder, finishEquipment } from './clinical-models.js';
import { clinicalWall, warmingCabinet } from './clinical-wall.js';
import { anesthesiaDesk, anesthesiaWorkstation, emergencyCart, mayoTray, medicalPendant,
  segmentedOperatingTable, suctionBottles, tourniquetUnit, ventilator } from './surgical-equipment.js';
import { surgicalLightRig } from './surgical-light.js';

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
  const wall = put(clinicalWall({ height: floor.ceiling }), '内嵌储物护理中控设备带', 5.43, 27.20, -Math.PI / 2);
  put(anesthesiaDesk(), '麻醉工作台', 4.22, 25.16);
  put(anesthesiaWorkstation(), '麻醉工作站与呼吸模块', 4.70, 26.15, -.10);
  put(ventilator(), '备用呼吸机', .50, 27.25, Math.PI / 2);
  const anesthesiaPendant = put(medicalPendant(floor.ceiling), '麻醉供气监护吊塔', 4.96, 26.80);
  const surgicalPendant = put(medicalPendant(floor.ceiling, { monitor: false, suction: false }), '外科双臂吊塔', 4.96, 28.62, -Math.PI / 2);
  put(mayoTray(), '无菌器械托盘车', 4.73, 29.42);
  put(emergencyCart(), '抢救车与除颤监护', .54, 28.60, Math.PI / 2);
  put(tourniquetUnit(), '双通道气囊止血器', 5.30, 30.06, -Math.PI / 2);
  put(warmingCabinet(), '双区保温柜', 4.56, 30.39, Math.PI);
  const bottles = suctionBottles(); bottles.position.y = .16;
  const suction = new THREE.Group(); suction.add(bottles);
  block(suction, MAT.plasticGrey, 0, .10, 0, .40, .12, .28);
  for (const x of [-.16, .16]) for (const z of [-.10, .10]) cylinder(suction, MAT.rubber, x, .02, z, .020, .04);
  put(suction, '备用双瓶吸引器', .60, 29.60, Math.PI / 2);
  // Flush laminar canopy and clean-room luminaires remain above walking height.
  block(group, MAT.aluminium, 2.70, floor.ceiling - .018, 28.05, 2.18, .030, 2.62);
  for (const x of [2.00, 2.70, 3.40]) for (const z of [27.18, 28.05, 28.92]) {
    block(group, MAT.plasticWhite, x, floor.ceiling - .040, z, .67, .017, .83);
    for (let i = 0; i < 7; i++) block(group, MAT.plasticGrey, x, floor.ceiling - .051, z - .31 + i * .10, .58, .002, .007);
  }
  for (const x of [1.48, 3.92]) block(group, MAT.lightPanel, x, floor.ceiling - .038, 28.05, .26, .045, 2.46);
  const control = wall.userData.control;
  const controls = [
    { type: 'roomControl', label: '无影灯亮度 · 切换', x: 5.38, z: 28.10, range: 1.60, targetHeight: 1.67,
      canReach(p) { return p.x < 5.38; },
      activate() {
        const values = [1, .65, .35], next = values[(values.indexOf(control.state.brightness) + 1) % values.length];
        control.setBrightness(next); lights.userData.setBrightness(next);
        return '无影灯亮度 ' + Math.round(next * 100) + '%';
      } },
    { type: 'roomControl', label: '手术／麻醉计时 · 暂停或继续', x: 5.38, z: 28.75, range: 1.45, targetHeight: 1.67,
      canReach(p) { return p.x < 5.38; },
      activate() { control.toggleTimer(); return '手术／麻醉计时已' + (control.state.running ? '继续' : '暂停'); } },
  ];
  rig.exhibits.push(...controls);
  group.userData.operatingRoom = { control, lights, anesthesiaPendant, surgicalPendant };
}

export function updateOperatingRoom(world, seconds) {
  world.group.children[0].userData.operatingRoom?.control.update(seconds);
}
