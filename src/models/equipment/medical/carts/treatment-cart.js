import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder, link, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { signMaterial } from '../../../../render/screens/label-texture.js';
import { cartCaster } from './cart-caster.js';

export const TREATMENT_CART_SIZE = [.98, .66];

function label(group, title, x, y, z, width, height, color = '#1b617b') {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), signMaterial(title, '', {
    w: 512, h: Math.round(512 * height / width), fg: color, align: 'center', accent: color,
  }));
  face.position.set(x, y, z); group.add(face);
}

function instrumentTray(group, x, y, z, width, depth) {
  rounded(group, MAT.steel, x, y, z, width, .014, depth, .009);
  rounded(group, MAT.plasticGrey, x, y + .008, z, width - .022, .002, depth - .022, .006);
  for (const side of [-1, 1]) {
    rounded(group, MAT.steel, x, y + .015, z + side * (depth / 2 - .006), width - .010, .020, .008, .003);
    rounded(group, MAT.steel, x + side * (width / 2 - .006), y + .015, z, .008, .020, depth - .010, .003);
  }
}

function guardRail(group) {
  // 直后横杆与两根立柱共用 z=-.197、y=.982 的连接线。
  // 用局部圆角接直段，避免整条 Catmull-Rom 曲线后鼓而脱离立柱。
  const path = new THREE.CurvePath();
  const point = p => new THREE.Vector3(...p);
  const line = (a, b) => path.add(new THREE.LineCurve3(point(a), point(b)));
  const bend = (a, corner, b) => path.add(new THREE.QuadraticBezierCurve3(point(a), point(corner), point(b)));
  line([-.290, .901, .177], [-.290, .962, .177]);
  bend([-.290, .962, .177], [-.290, .982, .177], [-.290, .982, .157]);
  line([-.290, .982, .157], [-.290, .982, -.162]);
  bend([-.290, .982, -.162], [-.290, .982, -.197], [-.255, .982, -.197]);
  line([-.255, .982, -.197], [.255, .982, -.197]);
  bend([.255, .982, -.197], [.290, .982, -.197], [.290, .982, -.162]);
  line([.290, .982, -.162], [.290, .982, .157]);
  bend([.290, .982, .157], [.290, .982, .177], [.290, .962, .177]);
  line([.290, .962, .177], [.290, .901, .177]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(path, 80, .009, 10), MAT.steel));
  for (const x of [-.150, .150]) {
    cylinder(group, MAT.steel, x, .941, -.197, .007, .082);
    cylinder(group, MAT.chrome, x, .904, -.197, .013, .008);
  }
}

export function treatmentCart() {
  const g = new THREE.Group();
  g.name = '护士治疗车';
  g.userData.treatmentCart = { casters: 4, brakes: 2, drawers: 2 };
  const frame = new THREE.Group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * .262, z = sz * .192;
    cartCaster(g, x, z, { yaw: sx * sz * .18, brake: sz > 0 });
    cylinder(frame, MAT.aluminium, x, .523, z, .023, .674);
    rounded(frame, MAT.plasticWhite, x, .802, z, .057, .102, .057, .013);
    cylinder(frame, MAT.plasticGrey, x, .204, z, .037, .030);
  }
  rounded(frame, MAT.blueAccent, 0, .237, 0, .652, .044, .464, .021);
  rounded(frame, MAT.corianBlue, 0, .262, 0, .588, .008, .398, .013);
  for (const z of [-.219, .219]) rounded(frame, MAT.blueAccent, 0, .280, z, .606, .042, .018, .007);
  for (const x of [-.310, .310]) rounded(frame, MAT.blueAccent, x, .280, 0, .018, .042, .432, .007);
  rounded(frame, MAT.plasticWhite, 0, .737, -.009, .563, .234, .389, .016);
  for (const [y, title] of [[.791, '无菌物品'], [.682, '护理耗材']]) {
    rounded(frame, MAT.blueAccent, 0, y, .195, .520, .096, .023, .009);
    rounded(frame, MAT.plasticDark, 0, y + .014, .209, .220, .020, .006, .005);
    rounded(frame, MAT.plasticWhite, 0, y + .006, .222, .237, .018, .025, .006);
    label(frame, title, -.170, y - .016, .209, .106, .028);
  }
  cylinder(frame, MAT.chrome, .235, .815, .210, .010, .007, 'z', 16);
  rounded(frame, MAT.black, .235, .815, .214, .002, .010, .001, .0005);
  rounded(frame, MAT.blueAccent, 0, .871, 0, .670, .048, .486, .024);
  rounded(frame, MAT.corian, 0, .898, 0, .593, .007, .410, .016);
  guardRail(frame);
  tube(frame, [[-.319, .858, -.165], [-.386, .878, -.165], [-.386, .878, .165], [-.319, .858, .165]], .014, MAT.blueAccent);
  g.add(component(frame, '双层托盘、双抽屉、护栏与推手', 'cartPart'));

  const supplies = new THREE.Group();
  instrumentTray(supplies, .113, .913, .065, .263, .171);
  rounded(supplies, MAT.bedSheet, .075, .933, .070, .099, .024, .087, .005);
  for (let i = 0; i < 3; i++) rounded(supplies, MAT.plasticWhite, .165, .931 + i * .004, .059 + i * .016, .105, .003, .012, .001);
  link(supplies, [.123, .942, .009], [.213, .942, .099], .005, .004, MAT.chrome);
  link(supplies, [.130, .943, .099], [.210, .943, .014], .005, .004, MAT.chrome);
  for (const x of [-.227, -.110]) {
    cylinder(supplies, MAT.steel, x, .952, -.090, .043, .096);
    cylinder(supplies, MAT.chrome, x, 1.003, -.090, .045, .010);
    rounded(supplies, MAT.chrome, x, 1.016, -.090, .031, .018, .012, .004);
  }
  cylinder(supplies, MAT.plasticWhite, -.220, .965, .118, .031, .123);
  cylinder(supplies, MAT.orange, -.220, 1.036, .118, .021, .019);
  label(supplies, '消毒液', -.220, .971, .150, .048, .032);
  rounded(supplies, MAT.plasticWhite, -.110, .956, .115, .060, .102, .047, .010);
  cylinder(supplies, MAT.blueAccent, -.110, 1.016, .115, .014, .019);
  label(supplies, '洗手液', -.110, .961, .140, .046, .028);
  for (const [x, z] of [[.105, -.124], [.205, -.124]]) {
    rounded(supplies, MAT.plasticWhite, x, .922, z, .078, .037, .062, .004);
    rounded(supplies, MAT.blueAccent, x, .942, z, .060, .003, .016, .001);
  }
  instrumentTray(supplies, .074, .283, -.020, .310, .266);
  for (let i = 0; i < 3; i++) {
    rounded(supplies, MAT.plasticWhite, .075, .315 + i * .033, -.030, .227, .030, .156, .006);
    rounded(supplies, MAT.corianBlue, .075, .331 + i * .033, -.030, .213, .002, .141, .003);
  }
  rounded(supplies, MAT.plasticWhite, -.196, .332, -.035, .104, .115, .188, .005);
  label(supplies, '无菌敷料', -.196, .339, .060, .085, .038);
  g.add(component(supplies, '器械盘、棉球罐、消毒液与无菌敷料', 'cartPart'));

  const disposal = new THREE.Group();
  for (const z of [-.118, .118]) {
    link(disposal, [.288, .586, z], [.408, .586, z], .016, .020, MAT.aluminium);
    rounded(disposal, z < 0 ? MAT.yellow : MAT.plasticGrey, .406, .463, z, .146, .229, .177, .019);
    rounded(disposal, z < 0 ? MAT.orange : MAT.greenAccent, .406, .586, z, .153, .022, .183, .011);
    rounded(disposal, MAT.plasticDark, .406, .600, z, .059, .006, .009, .003);
    label(disposal, z < 0 ? '医疗废物' : '生活垃圾', .406, .477, z + .090, .119, .041, '#4b5252');
  }
  link(disposal, [.290, .783, -.106], [.414, .783, -.106], .014, .021, MAT.steel);
  cylinder(disposal, MAT.yellow, .413, .814, -.108, .052, .103);
  cylinder(disposal, MAT.red, .413, .872, -.108, .055, .016);
  rounded(disposal, MAT.plasticDark, .413, .881, -.108, .048, .003, .016, .006);
  label(disposal, '锐器盒', .413, .817, -.055, .065, .033, '#625020');
  g.add(component(disposal, '侧挂分类桶与锐器盒', 'cartPart'));
  return finishEquipment(g);
}
