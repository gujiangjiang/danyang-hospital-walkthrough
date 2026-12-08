import * as THREE from 'three';
import { MAT } from './render/materials/palette.js';
import { block, pane } from './render/geometry/mesh-primitives.js';
import { cylinder, link, rounded, tube } from './render/geometry/component-primitives.js';
import { panelMaterial } from './render/screens/equipment-panel.js';
import { screen } from './models/displays/equipment-screen.js';
import { wheels } from './models/equipment/mobility/caster-base.js';
import { sign } from './models/signage/framed-sign.js';
import { cabinet } from './models/furniture/storage/cabinet.js';

export const supportSizes = { hotWater: [.90, .64], cupCabinet: [.72, .56],
  ceilingRails: [2.24, .65], dryingRack: [1.28, .66], washTrough: [1.24, .66],
  pantryCounter: [1.60, .66], pantrySink: [.90, .65], mealCart: [.92, .78],
  linenCabinet: [1.32, .58], cleanLinenCart: [.86, .80], janitorStation: [1.22, .64],
  soiledBin: [.44, .52], soiledCart: [.84, .70], utilitySink: [.60, .64] };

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
  const g = cabinet({ w: .70, h: .85, d: .49 });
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
  g.userData.ceilingAttachment = 'drying';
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
      cylinder(g, MAT.plasticGrey, x, .030, z, .026, .060);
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

export function pantryCounter() {
  const g = cabinet({ w: 1.56, h: .85, d: .56, doors: 3 });
  rounded(g, MAT.corian, 0, .878, 0, 1.60, .05, .62, .016);
  block(g, MAT.steel, 0, .97, -.30, 1.59, .18, .02);
  const microwave = part(g, '微波炉', 'microwave');
  rounded(microwave, MAT.plasticWhite, -.37, 1.08, -.035, .58, .35, .43, .018);
  rounded(microwave, MAT.plasticDark, -.405, 1.08, .185, .45, .27, .018, .018);
  block(microwave, MAT.darkMetal, -.42, 1.08, .198, .32, .18, .005);
  for (let i = 0; i < 16; i++) block(microwave, MAT.wallDark, -.57 + i * .020, 1.08, .202, .003, .17, .002);
  for (let i = 0; i < 9; i++) block(microwave, MAT.wallDark, -.42, 1.00 + i * .020, .202, .31, .003, .002);
  block(microwave, MAT.chrome, -.18, 1.08, .216, .014, .17, .025);
  for (const y of [1.04, 1.13]) cylinder(microwave, MAT.darkMetal, -.108, y, .194, .024, .016, 'z');
  for (const x of [-.58, -.16]) for (const z of [-.18, .11]) cylinder(microwave, MAT.plasticDark, x, .91, z, .025, .028);
  const kettle = part(g, '电热水壶及底座', 'kettle');
  block(kettle, MAT.plasticDark, .34, .915, .03, .25, .025, .24);
  cylinder(kettle, MAT.steel, .34, 1.045, .03, .078, .22);
  cylinder(kettle, MAT.plasticDark, .34, 1.162, .03, .079, .020);
  tube(kettle, [[.285, 1.10, .03], [.23, 1.14, .03], [.205, 1.19, .03]], .016, MAT.steel);
  tube(kettle, [[.405, 1.14, .03], [.46, 1.12, .03], [.47, 1.00, .03], [.405, .97, .03]], .012, MAT.plasticDark);
  sign(g, 0, .65, .302, 0, .57, .10, '配餐操作台', '', { theme: 'clinical' });
  return g;
}

export function pantrySink() {
  const g = cabinet({ w: .86, h: .63, d: .56 });
  const basin = part(g, '单槽配餐清洗池', 'pantryBasin');
  block(basin, MAT.steel, 0, .65, 0, .77, .025, .50);
  for (const s of [-1, 1]) {
    block(basin, MAT.steel, s * .386, .76, 0, .028, .23, .56);
    block(basin, MAT.steel, 0, .76, s * .265, .80, .23, .028);
    block(basin, MAT.steel, s * .424, .888, 0, .05, .025, .62);
    block(basin, MAT.steel, 0, .888, s * .294, .85, .025, .035);
  }
  cylinder(basin, MAT.darkMetal, 0, .666, .05, .025, .003);
  const tap = part(g, '配餐池鹅颈龙头', 'pantryTap');
  tube(tap, [[0, .90, -.27], [0, 1.15, -.27], [0, 1.20, -.12], [0, 1.16, .04], [0, 1.10, .04]], .013, MAT.chrome);
  block(tap, MAT.chrome, .05, .94, -.27, .078, .017, .025);
  block(g, MAT.steel, 0, 1.00, -.30, .88, .23, .022);
  return g;
}

export function mealCart() {
  const g = new THREE.Group();
  g.userData.mealCart = { casters: 4, coveredTrays: 2 };
  wheels(g, .64, .45, .05);
  rounded(g, MAT.steel, 0, .22, 0, .81, .045, .57, .014);
  rounded(g, MAT.plasticWhite, 0, .53, 0, .75, .58, .51, .014);
  for (const x of [-.18, .18]) {
    block(g, MAT.steel, x, .53, .266, .35, .55, .015);
    block(g, MAT.darkMetal, x + (x < 0 ? .14 : -.14), .64, .282, .013, .14, .020);
    const tray = part(g, '带罩餐盘', 'coveredMealTray');
    rounded(tray, MAT.steel, x, .865, 0, .32, .025, .34, .018);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.145, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.steel);
    dome.position.set(x, .883, 0); tray.add(dome);
    cylinder(tray, MAT.plasticDark, x, 1.032, 0, .022, .020);
  }
  rounded(g, MAT.steel, 0, .84, 0, .84, .045, .60, .014);
  tube(g, [[-.32, .84, -.32], [-.32, 1.08, -.32], [.32, 1.08, -.32], [.32, .84, -.32]], .018, MAT.chrome);
  sign(g, 0, .47, .281, 0, .40, .10, '配餐周转车', '', { theme: 'clinical' });
  return g;
}

function foldedLinen(parent, x, y, z, width = .44) {
  const stack = part(parent, '整叠洁净被服', 'foldedLinen');
  for (let i = 0; i < 3; i++) {
    rounded(stack, i === 1 ? MAT.blanket : MAT.bedSheet, x, y + i * .034, z, width, .032, .34, .012);
    block(stack, MAT.bedSheet, x, y + i * .034 - .005, z + .169, width - .025, .006, .004);
  }
  return stack;
}

export function linenCabinet() {
  const g = new THREE.Group(), w = 1.28, d = .50;
  g.userData.cleanLinenCabinet = { shelves: 4, foldedStacks: 6, doors: 2 };
  block(g, MAT.aluminium, 0, .065, 0, w, .12, d);
  block(g, MAT.laminate, 0, 1.13, -.24, w, 1.98, .025);
  for (const x of [-.625, 0, .625]) block(g, MAT.laminate, x, 1.13, 0, .027, 1.98, d);
  for (const y of [.15, .65, 1.14, 1.63, 2.11]) block(g, MAT.laminate, 0, y, 0, w, .028, d);
  for (const x of [-.31, .31]) {
    block(g, MAT.laminate, x, .40, .257, .59, .46, .021);
    block(g, MAT.darkMetal, x + (x < 0 ? .24 : -.24), .43, .279, .014, .12, .025);
    const door = part(g, '封闭观察玻璃柜门', 'linenDoor');
    pane(door, MAT.glass, x, 1.38, .258, .58, 1.38);
    for (const s of [-1, 1]) {
      block(door, MAT.aluminium, x + s * .29, 1.38, .258, .023, 1.42, .025);
      block(door, MAT.aluminium, x, 1.38 + s * .70, .258, .60, .023, .025);
    }
    block(door, MAT.darkMetal, x + (x < 0 ? .24 : -.24), 1.30, .284, .014, .14, .026);
    for (const y of [.68, 1.17, 1.66]) foldedLinen(g, x, y, 0);
  }
  sign(g, 0, 2.035, .278, 0, .58, .09, '洁净被服 · 分类存放', '', { theme: 'clinical' });
  return g;
}

export function cleanLinenCart() {
  const g = new THREE.Group();
  g.userData.cleanLinenCart = { casters: 4, foldedStacks: 2 };
  wheels(g, .63, .46, .05);
  for (const x of [-.32, .32]) for (const z of [-.23, .23]) cylinder(g, MAT.chrome, x, .53, z, .014, .70);
  rounded(g, MAT.aluminium, 0, .22, 0, .76, .035, .56, .014);
  rounded(g, MAT.plasticWhite, 0, .47, 0, .64, .46, .44, .018);
  rounded(g, MAT.aluminium, 0, .74, 0, .76, .035, .56, .014);
  for (const x of [-.18, .18]) foldedLinen(g, x, .774, 0, .31);
  tube(g, [[-.32, .74, -.32], [-.32, 1.10, -.32], [.32, 1.10, -.32], [.32, .74, -.32]], .016, MAT.chrome);
  sign(g, 0, .49, .238, 0, .40, .10, '洁净被服周转', '', { theme: 'clinical' });
  return g;
}

export function janitorStation() {
  const g = new THREE.Group();
  // The low mop basin and raised utility basin follow the two CAD sink bays.
  for (const [x, top] of [[-.30, .36], [.30, .80]]) {
    const basin = part(g, '洁具间独立清洗池', 'janitorBasin');
    const bottom = top - .23;
    block(basin, MAT.steel, x, bottom, 0, .54, .025, .52);
    for (const s of [-1, 1]) {
      block(basin, MAT.steel, x + s * .263, top - .11, 0, .022, .23, .54);
      block(basin, MAT.steel, x, top - .11, s * .26, .54, .23, .022);
      block(basin, MAT.steel, x + s * .274, top + .015, 0, .038, .025, .58);
      block(basin, MAT.steel, x, top + .015, s * .278, .58, .025, .032);
    }
    for (const s of [-1, 1]) for (const z of [-.23, .23]) {
      block(basin, MAT.steel, x + s * .24, bottom / 2, z, .028, bottom, .028);
      block(basin, MAT.plasticDark, x + s * .24, .018, z, .038, .03, .038);
    }
    cylinder(basin, MAT.darkMetal, x, bottom + .014, .04, .024, .003);
    tube(basin, [[x, bottom - .014, .04], [x + .15, Math.max(.06, bottom - .10), -.19],
      [x + .15, .025, -.19]], .016, MAT.plasticGrey);
    const tap = part(g, '清洗池独立墙出水龙头', 'janitorTap');
    tube(tap, [[x, top + .28, -.28], [x, top + .28, -.04], [x, top + .22, -.015]], .012, MAT.chrome);
    cylinder(tap, MAT.chrome, x, top + .28, -.275, .034, .022, 'z');
    block(tap, MAT.blueAccent, x, top + .32, -.18, .073, .014, .024);
  }
  block(g, MAT.plasticWhite, 0, .90, -.30, 1.20, 1.72, .025);
  const rack = part(g, '壁挂拖把卡夹架', 'mopRack');
  block(rack, MAT.aluminium, -.30, 1.73, -.268, .48, .07, .028);
  for (const x of [-.43, -.17]) {
    const mop = part(g, '悬挂拖把', 'mop');
    cylinder(mop, MAT.chrome, x, 1.22, -.22, .012, 1.30);
    cylinder(rack, MAT.plasticDark, x, 1.73, -.22, .025, .035);
    rounded(mop, MAT.plasticGrey, x, .57, -.22, .19, .055, .095, .010);
    for (let i = 0; i < 9; i++) cylinder(mop, MAT.bedSheet, x - .08 + i * .020, .48, -.22, .008, .15);
  }
  const bucket = part(g, '可提清洁桶', 'cleaningBucket');
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(.115, .09, .22, 24, 1, true), MAT.blueAccent);
  shell.position.set(.30, .12, .035); bucket.add(shell);
  cylinder(bucket, MAT.blueAccent, .30, .0075, .035, .09, .015);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.115, .009, 6, 24), MAT.blueAccent);
  rim.rotation.x = Math.PI / 2; rim.position.set(.30, .23, .035); bucket.add(rim);
  tube(bucket, [[.185, .20, .035], [.195, .33, .035], [.30, .38, .035], [.405, .33, .035], [.415, .20, .035]], .006, MAT.chrome);
  sign(g, .30, 1.42, -.278, 0, .48, .11, '洁具清洗 · 分类悬挂', '', { theme: 'clinical' });
  return g;
}

export function soiledBin({ grey = false } = {}) {
  const g = new THREE.Group(), material = grey ? MAT.plasticGrey : MAT.yellow;
  g.userData.sealedSoiledBin = { closed: true, casters: 4 };
  wheels(g, .29, .30, .035);
  rounded(g, material, 0, .365, 0, .38, .55, .39, .032);
  const lid = part(g, '完整闭合桶盖', 'soiledLid');
  rounded(lid, material, 0, .655, 0, .42, .048, .44, .025);
  cylinder(lid, MAT.darkMetal, 0, .64, -.218, .014, .25, 'x');
  tube(lid, [[-.065, .68, .02], [-.065, .715, .02], [.065, .715, .02], [.065, .68, .02]], .009, MAT.plasticDark);
  const pedal = part(g, '脚踏开盖踏板', 'binPedal');
  rounded(pedal, MAT.darkMetal, 0, .082, .225, .17, .024, .065, .008);
  for (const x of [-.20, .20]) block(g, MAT.plasticDark, x, .50, -.02, .018, .045, .12);
  sign(g, 0, .40, .201, 0, .27, .115, grey ? '污物周转' : '污物收集', '加盖存放', { theme: 'emergency' });
  return g;
}

export function soiledCart() {
  const g = new THREE.Group();
  g.userData.sealedSoiledCart = { closed: true, casters: 4 };
  wheels(g, .60, .43, .05);
  rounded(g, MAT.steel, 0, .20, 0, .78, .045, .58, .018);
  rounded(g, MAT.plasticGrey, 0, .53, 0, .72, .61, .52, .018);
  const door = part(g, '封闭周转车门', 'soiledCartDoor');
  block(door, MAT.steel, 0, .53, .27, .67, .56, .018);
  tube(door, [[.23, .58, .283], [.23, .58, .31], [.23, .72, .31], [.23, .72, .283]], .010, MAT.darkMetal);
  const lid = part(g, '封闭周转车顶盖', 'soiledCartLid');
  rounded(lid, MAT.steel, 0, .855, 0, .77, .04, .57, .015);
  tube(g, [[-.30, .80, -.31], [-.30, 1.08, -.31], [.30, 1.08, -.31], [.30, .80, -.31]], .016, MAT.chrome);
  sign(g, 0, .44, .283, 0, .45, .115, '污物封闭周转', '', { theme: 'emergency' });
  return g;
}

export function utilitySink() {
  const g = new THREE.Group();
  const basin = part(g, '污物间单独深清洗池', 'soiledBasin');
  block(basin, MAT.steel, 0, .57, 0, .53, .025, .53);
  for (const s of [-1, 1]) {
    block(basin, MAT.steel, s * .258, .70, 0, .022, .25, .54);
    block(basin, MAT.steel, 0, .70, s * .258, .54, .25, .022);
    block(basin, MAT.steel, s * .276, .84, 0, .045, .028, .60);
    block(basin, MAT.steel, 0, .84, s * .282, .56, .028, .035);
  }
  for (const x of [-.24, .24]) for (const z of [-.23, .23]) block(g, MAT.steel, x, .28, z, .032, .56, .032);
  cylinder(basin, MAT.darkMetal, 0, .584, .04, .026, .003);
  tube(basin, [[0, .55, .04], [0, .38, .04], [.12, .29, -.19], [.12, .025, -.19]], .017, MAT.plasticGrey);
  block(g, MAT.steel, 0, .98, -.30, .60, .30, .022);
  const tap = part(g, '污物清洗池独立龙头', 'soiledTap');
  tube(tap, [[0, .86, -.26], [0, 1.12, -.26], [0, 1.17, -.10], [0, 1.11, .03], [0, 1.05, .03]], .012, MAT.chrome);
  block(tap, MAT.blueAccent, .05, .91, -.26, .075, .016, .024);
  return g;
}

export const supportFactories = { hotWater: hotWaterStation, cupCabinet,
  ceilingRails: ceilingDryingRails, dryingRack, washTrough, pantryCounter, pantrySink, mealCart,
  linenCabinet, cleanLinenCart, janitorStation, soiledBin, soiledCart, utilitySink };
