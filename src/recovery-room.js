import * as THREE from 'three';
import { MAT } from './materials.js';
import { clinicalCollision, component, cylinder, finishEquipment, link, pivot, rounded } from './clinical-models.js';
import { desk, hospitalBed, patientMonitor, roundStool } from './props.js';
import { bedsideCabinet } from './bedside-cabinet.js';

function monitorArm(ceiling, number) {
  const root = new THREE.Group();
  root.name = `恢复区 · ${number}床供气监护吊臂`;
  root.userData.ceilingAttachment = 'medical';
  root.userData.recovery = { role: 'monitor', number };
  const chain = [[.62, ceiling - .02, -.80], [.62, ceiling - .27, -.80],
    [.62, 2.49, -.55], [.62, 2.28, -.30], [.62, 1.62, -.30]];
  cylinder(root, MAT.plasticWhite, .62, ceiling - .035, -.80, .115, .07);
  for (let i = 1; i < chain.length; i++) link(root, chain[i - 1], chain[i], .055, .065);
  for (const point of chain.slice(1, -1)) pivot(root, point, .065, .09);
  const monitor = patientMonitor({ mount: 'arm' });
  monitor.name = `恢复区 · ${number}床监护仪`;
  monitor.position.set(...chain.at(-1));
  monitor.userData.recoveryDisplay = number;
  root.add(monitor);
  // Gas runs through the ceiling arm to a compact terminal below the monitor.
  // The head wall stays free of a second, redundant service band.
  const gas = new THREE.Group();
  gas.userData.pendantGas = { number, gases: ['O₂', 'VAC', 'AIR'] };
  rounded(gas, MAT.plasticWhite, .62, 1.35, -.30, .24, .15, .12, .025);
  for (const [i, material] of [MAT.greenAccent, MAT.yellow, MAT.blueAccent].entries()) {
    const x = .54 + i * .08;
    cylinder(gas, MAT.aluminium, x, 1.35, -.23, .026, .016, 'z');
    cylinder(gas, material, x, 1.35, -.219, .021, .010, 'z');
    cylinder(gas, MAT.black, x, 1.35, -.211, .009, .006, 'z', 12);
  }
  link(gas, [.62, 1.62, -.30], [.62, 1.35, -.30], .055, .065);
  root.add(component(gas, '吊臂供氧、负压及空气终端'));
  root.userData.recovery.joints = chain;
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
    const arm = monitorArm(floor.ceiling, number);
    rig.place(arm, x, z, Math.PI);
    clinicalCollision(rig.collision, arm);
  }
}

function consultation(rig) {
  // FF-活动家具12633–12643: a conversation table and four round stools.
  // Keep every seat inside this room; the old label-relative chair crossed
  // the south partition and appeared facing the wall in the recovery area.
  const table = finishEquipment(desk({ w: 1.0, d: 1.10, drawers: false }));
  table.name = '谈话间 · 洽谈桌';
  rig.place(table, .695, 33.95, 0, [1.0, 1.10]);
  for (const x of [-.085, 1.475]) for (const z of [33.635, 34.265]) {
    const stool = finishEquipment(roundStool()); stool.name = '谈话间 · 圆凳';
    if (!rig.place(stool, x, z, 0, [.35, .35])) throw new Error('谈话间圆凳无法归位');
  }
}

export function furnishSurgicalRecovery(rig, floor) {
  if (floor.id !== 2) return;
  rig.defer('恢复区床位与监护', [-1.64, 35.53, 5.80, 39.44], r => recovery(r, floor));
  rig.defer('手术区谈话间', [-1.64, 33.328, 3.77, 35.27], consultation);
}
