import * as THREE from 'three';
import { MAT } from './materials.js';
import { block } from './geometry.js';
import { cylinder, panelMaterial, rounded, screen, tube } from './clinical-models.js';
import { sign } from './finishes.js';
import * as prop from './props.js';

export const supportSizes = { hotWater: [.90, .64], cupCabinet: [.72, .56] };

function part(parent, name, type) {
  const group = new THREE.Group(); group.name = name;
  group.userData.supportPart = type; parent.add(group); return group;
}

function paperCup(parent, x, y, z) {
  const cup = part(parent, '敞口纸杯', 'cup');
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(.034, .024, .082, 20, 1, true), MAT.bedSheet);
  shell.position.y = .041; cup.add(shell);
  cylinder(cup, MAT.bedSheet, 0, .003, 0, .024, .006);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(.034, .0025, 6, 20), MAT.bedSheet);
  lip.rotation.x = Math.PI / 2; lip.position.y = .082; cup.add(lip);
  cup.position.set(x, y, z); return cup;
}

export function hotWaterStation() {
  const g = new THREE.Group();
  g.userData.hotWaterStation = { taps: 2, dripSlots: 15, simulatedDisplay: true };
  rounded(g, MAT.steel, 0, .42, -.015, .86, .76, .56, .018);
  for (const x of [-.211, .211]) {
    block(g, MAT.aluminium, x, .43, .271, .412, .68, .018);
    block(g, MAT.darkMetal, x + (x < 0 ? .16 : -.16), .58, .292, .015, .13, .024);
  }
  block(g, MAT.darkMetal, 0, .046, -.015, .79, .085, .49);
  rounded(g, MAT.steel, 0, 1.27, -.16, .86, .82, .25, .016);
  rounded(g, MAT.darkMetal, 0, 1.455, -.026, .79, .36, .023, .014);
  screen(g, 0, 1.49, -.006, .45, .19,
    panelMaterial('温热饮水', ['热水 98°C', '温开水 45°C'], { color: '#73ded0' }), '饮水器温度示意屏');
  sign(g, 0, 1.645, -.023, 0, .56, .058, '温热直饮水机', '', { theme: 'clinical' });
  for (const [x, hot] of [[-.21, true], [.21, false]]) {
    const tap = part(g, hot ? '热水出水龙头' : '温水出水龙头', 'waterTap');
    cylinder(tap, MAT.chrome, 0, 1.16, .024, .025, .11, 'z');
    tube(tap, [[0, 1.16, .075], [0, 1.16, .14], [0, 1.13, .19], [0, 1.09, .19]], .014, MAT.chrome);
    block(tap, hot ? MAT.red : MAT.blueAccent, 0, 1.215, .074, .075, .022, .034);
    tap.position.x = x;
    sign(g, x, 1.27, -.021, 0, .16, .06, hot ? '热水' : '温水', '', { theme: hot ? 'emergency' : 'clinical' });
  }
  // A rim and separated bars leave genuine drain slots beneath the taps.
  const tray = part(g, '可拆沥水盘与条缝格栅', 'dripTray');
  block(tray, MAT.darkMetal, 0, .831, .081, .78, .018, .40);
  for (const s of [-1, 1]) {
    block(tray, MAT.chrome, s * .39, .852, .081, .018, .038, .42);
    block(tray, MAT.chrome, 0, .852, .081 + s * .20, .78, .038, .018);
  }
  for (let i = 0; i < 16; i++) block(tray, MAT.steel, -.36 + i * .048, .857, .081, .020, .014, .37);
  sign(g, 0, .71, .291, 0, .54, .10, '小心热水 · 防止烫伤', '', { theme: 'emergency' });
  tube(g, [[-.36, 1.04, -.275], [-.36, .70, -.29], [-.33, .15, -.29]], .010, MAT.plasticGrey);
  tube(g, [[.35, 1.05, -.275], [.36, .64, -.29], [.33, .12, -.29]], .008, MAT.plasticDark);
  return g;
}

export function cupCabinet() {
  const g = prop.cabinet({ w: .70, h: .85, d: .49 });
  rounded(g, MAT.corian, 0, .872, 0, .72, .044, .54, .014);
  block(g, MAT.steel, -.17, .903, .02, .27, .018, .28);
  for (const x of [-.23, -.12]) for (const z of [-.045, .065]) paperCup(g, x, .913, z);
  const tissue = part(g, '纸巾盒', 'tissueBox');
  rounded(tissue, MAT.plasticWhite, .17, .957, .02, .22, .12, .13, .012);
  block(tissue, MAT.plasticDark, .17, 1.020, .02, .14, .006, .008);
  block(tissue, MAT.bedSheet, .17, 1.055, .02, .09, .066, .004);
  sign(g, 0, .64, .275, 0, .40, .10, '水杯与备品', '', { theme: 'clinical' });
  return g;
}

export const supportFactories = { hotWater: hotWaterStation, cupCabinet };
