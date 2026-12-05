import * as THREE from 'three';
import { MAT } from './materials.js';
import { block } from './geometry.js';
import { cylinder, link, panelMaterial, rounded, screen, tube } from './clinical-models.js';
import { sign } from './finishes.js';
import * as prop from './props.js';

export const supportSizes = { hotWater: [.90, .64], cupCabinet: [.72, .56],
  ceilingRails: [2.24, .65], dryingRack: [1.28, .66], washTrough: [1.24, .66] };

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

function hanger(parent, x, y, z) {
  const g = part(parent, '带开口弯钩衣架', 'hanger');
  // The hook curls over the rail with an actual side opening. Its triangle
  // hangs in a plane perpendicular to the rail, as a real coat hanger does.
  tube(g, [[0, -.092, 0], [.026, -.042, 0], [.027, -.004, 0], [.016, .020, 0],
    [-.006, .024, 0], [-.025, .012, 0], [-.025, -.008, 0]], .004, MAT.chrome);
  for (const [a, b] of [[[0, -.10, 0], [-.21, -.23, 0]], [[0, -.10, 0], [.21, -.23, 0]],
    [[-.21, -.23, 0], [.21, -.23, 0]]]) link(g, a, b, .008, .008, MAT.aluminium);
  g.position.set(x, y, z); g.rotation.y = Math.PI / 2;
  return g;
}

export function ceilingDryingRails({ ceiling = 3.1 } = {}) {
  const g = new THREE.Group(), height = 2.48;
  g.userData.overheadDrying = { height, rails: 2, hangers: 8, ceiling };
  for (const z of [-.245, .245]) {
    const rail = part(g, '不锈钢吊装晾衣杆', 'dryingRail');
    cylinder(rail, MAT.chrome, 0, height, z, .016, 2.20, 'x');
    for (const x of [-.93, .93]) {
      const fixing = part(g, '吊杆及顶面安装座', 'ceilingFixing');
      cylinder(fixing, MAT.steel, x, (ceiling + height) / 2, z, .008, ceiling - height);
      cylinder(fixing, MAT.steel, x, ceiling - .018, z, .047, .022);
      cylinder(fixing, MAT.aluminium, x, height, z, .027, .045, 'x');
    }
    for (const x of [-.72, -.25, .25, .72]) hanger(g, x, height, z);
  }
  return g;
}

export function dryingRack() {
  const g = new THREE.Group();
  g.userData.floorDrying = { rails: 3, hangers: 3, towels: 2 };
  for (const x of [-.54, .54]) {
    for (const z of [-.29, .29]) {
      link(g, [x, .055, z], [x, 1.59, 0], .025, .025, MAT.chrome);
      cylinder(g, MAT.plasticGrey, x, .031, z, .026, .045);
    }
    cylinder(g, MAT.chrome, x, .075, 0, .018, .60, 'z');
    cylinder(g, MAT.chrome, x, 1.02, 0, .012, .48, 'z');
    cylinder(g, MAT.aluminium, x, 1.12, 0, .032, .065, 'x');
  }
  for (const [y, z] of [[1.59, 0], [1.02, -.18], [1.02, .18]]) {
    const rail = part(g, '晾晒横杆', 'rackRail');
    cylinder(rail, MAT.chrome, 0, y, z, .014, 1.24, 'x');
  }
  for (const x of [-.38, 0, .38]) hanger(g, x, 1.59, 0);
  for (const [x, z, material] of [[-.29, -.18, MAT.bedSheet], [.27, .18, MAT.blanket]]) {
    const towel = part(g, '搭杆晾晒毛巾', 'dryingTowel');
    rounded(towel, material, x, .80, z - .016, .40, .45, .014, .006);
    rounded(towel, material, x, .82, z + .016, .40, .41, .014, .006);
    cylinder(towel, material, x, 1.025, z, .024, .40, 'x');
  }
  return g;
}

export function washTrough() {
  const g = new THREE.Group(), width = 1.20, depth = .58;
  g.userData.utilityTrough = { basins: 2, taps: 2 };
  for (const x of [-.55, .55]) for (const z of [-.24, .24]) {
    block(g, MAT.steel, x, .43, z, .035, .80, .035);
    block(g, MAT.plasticDark, x, .035, z, .044, .045, .044);
  }
  block(g, MAT.steel, 0, .18, 0, 1.15, .025, .48);
  for (const z of [-depth / 2, depth / 2]) block(g, MAT.steel, 0, .88, z, width, .05, .045);
  for (const x of [-width / 2, 0, width / 2]) block(g, MAT.steel, x, .88, 0, .042, .05, depth);
  for (const x of [-.30, .30]) {
    const basin = part(g, '独立深清洗池', 'utilityBasin');
    block(basin, MAT.steel, x, .65, 0, .55, .022, .52);
    for (const s of [-1, 1]) {
      block(basin, MAT.steel, x + s * .267, .76, 0, .020, .22, .52);
      block(basin, MAT.steel, x, .76, s * .25, .55, .22, .020);
    }
    cylinder(basin, MAT.darkMetal, x, .664, .05, .025, .003);
    tube(basin, [[x, .64, .05], [x, .39, .05], [x + .09, .32, -.10],
      [x + .09, .30, -.22], [x + .09, .028, -.22]], .018, MAT.plasticGrey);
    cylinder(basin, MAT.steel, x + .09, .014, -.22, .035, .018);
    const tap = part(g, '清洗池鹅颈龙头', 'utilityTap');
    tube(tap, [[x, .89, -.22], [x, 1.13, -.22], [x, 1.18, -.10], [x, 1.15, .015], [x, 1.08, .015]], .013, MAT.chrome);
    block(tap, MAT.blueAccent, x + .045, .94, -.22, .065, .018, .023);
  }
  block(g, MAT.steel, 0, 1.00, -.30, width + .025, .26, .022);
  return g;
}

export const supportFactories = { hotWater: hotWaterStation, cupCabinet,
  ceilingRails: ceilingDryingRails, dryingRack, washTrough };
