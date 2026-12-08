import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { clinicalCollision } from '../../../scene/spatial/mesh-collision.js';
import { component, finishEquipment } from '../../../render/geometry/finish-model.js';
import { cylinder, link, rounded } from '../../../render/geometry/component-primitives.js';
import { pivot } from '../../../models/equipment/medical/suspended/pivot.js';
import { hospitalBed } from '../../../models/equipment/medical/beds/hospital-bed.js';
import { patientMonitor } from '../../../models/equipment/medical/monitoring/patient-monitor.js';
import { bedsideCabinet } from '../../ward/bedside-cabinet.js';
import { ceilingIvTrack } from '../../../models/equipment/medical/infusion/ceiling-iv-track.js';
import { ventilator } from '../../../models/equipment/medical/surgery/ventilator.js';

function gasTerminal(x, z, number) {
  const gas = new THREE.Group();
  gas.position.set(x, 2.04, z);
  gas.userData.pendantGas = { number, gases: ['O₂', 'VAC', 'AIR'] };
  rounded(gas, MAT.plasticWhite, 0, 0, .035, .25, .14, .13);
  for (const [i, material] of [MAT.greenAccent, MAT.yellow, MAT.blueAccent].entries()) {
    const port = (i - 1) * .08;
    cylinder(gas, MAT.aluminium, port, 0, .105, .026, .016, 'z');
    cylinder(gas, material, port, 0, .116, .021, .010, 'z');
    cylinder(gas, MAT.black, port, 0, .124, .009, .006, 'z', 12);
  }
  return component(gas, '吊臂供氧、负压及空气终端');
}

function recoveryPendant(ceiling, number) {
  const root = new THREE.Group();
  root.name = `恢复区 · ${number}床双臂吊塔`;
  root.userData.ceilingAttachment = 'medical';
  root.userData.recovery = { role: 'pendant', number };
  const axisZ = -.85, dropZ = -.66, deviceZ = -.47;
  cylinder(root, MAT.plasticWhite, 0, ceiling - .04, axisZ, .135, .08);
  cylinder(root, MAT.aluminium, 0, ceiling - .22, axisZ, .047, .32);

  // Two short branches pivot at different heights on the same ceiling stem.
  // Left/right are as seen from the foot of the bed.
  const breathing = ventilator({ mount: 'arm' });
  const monitor = patientMonitor({ mount: 'arm' });
  for (const [name, device, x, swingY, mountY, deviceY] of [
    ['呼吸机', breathing, -.41, ceiling - .37, 1.49, .52],
    ['监护仪', monitor, .48, ceiling - .21, 1.82, 1.82],
  ]) {
    const arm = new THREE.Group();
    const shoulder = [0, swingY, axisZ], elbow = [x, swingY, -.80], drop = [x, swingY - .05, dropZ];
    const bracket = [x, mountY, dropZ];
    pivot(arm, shoulder, .087, .12);
    link(arm, shoulder, elbow, .093, .105);
    pivot(arm, elbow, .068, .098);
    link(arm, elbow, drop, .078, .089);
    link(arm, drop, bracket, .074, .084);
    link(arm, bracket, [x, mountY, deviceZ - .036], .061, .060, MAT.aluminium);
    device.name = `恢复区 · ${number}床${name}`;
    device.position.set(x, deviceY, deviceZ);
    arm.add(finishEquipment(device));
    if (device === breathing) arm.add(gasTerminal(x, dropZ, number));
    root.add(component(arm, `${name}短臂`, 'recoveryArm'));
  }
  return finishEquipment(root);
}

function recovery(rig, floor) {
  // 建筑15 0层18163–18305: all four heads are at the south wall.
  // The wider preview patient bed requires a small westward inset on bed 1
  // to keep its headboard clear of the original southwest column.
  for (const [index, x] of [-.70, .984, 2.584, 4.184].entries()) {
    const number = index + 1, z = 38.29;
    const bed = finishEquipment(hospitalBed());
    bed.name = `恢复区 · ${number}床`;
    bed.userData.recovery = { role: 'bed', number };
    if (!rig.place(bed, x, z, Math.PI, [1.03, 2.14])) throw new Error('恢复床侵入原墙或门洞：' + number);
    const bedside = bedsideCabinet();
    bedside.scale.set(.86, 1, .90); // Compact footprint beside the original recovery beds/column.
    bedside.name = `恢复区 · ${number}床床头柜`;
    bedside.userData.recovery = { role: 'bedside', number };
    if (!rig.place(bedside, x - .73, 38.95, Math.PI, [.38, .42])) throw new Error('恢复区床头柜无法安装：' + number);
    const pendant = recoveryPendant(floor.ceiling, number);
    rig.place(pendant, x, z, Math.PI);
    clinicalCollision(rig.collision, pendant);
    const track = ceilingIvTrack(floor.ceiling);
    track.name = `恢复区 · ${number}床轨道输液架`;
    track.userData.recovery = { role: 'iv', number };
    rig.place(track, x + .50, z - .25, Math.PI);
    clinicalCollision(rig.collision, track);
  }
}

export function furnishSurgicalRecovery(rig, floor) {
  if (floor.id !== 2) return;
  rig.defer('恢复区床位与吊装设备', [-1.64, 35.53, 5.80, 39.44], r => recovery(r, floor));
}
