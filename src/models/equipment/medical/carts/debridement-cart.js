import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder, link, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { cartCaster } from './cart-caster.js';
import { cartGuardRail, cartLabel, instrumentTray } from './cart-fittings.js';

export const DEBRIDEMENT_CART_SIZE = [.96, .62];

function scissors(group, x, y, z, spread = .016) {
  for (const side of [-1, 1]) {
    const bladeY = y + side * .001;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.013, .0025, 6, 20), MAT.chrome);
    ring.rotation.x = Math.PI / 2; ring.position.set(x + side * .017, bladeY, z + .040); group.add(ring);
    link(group, [x + side * .017, bladeY, z + .027], [x - side * spread, bladeY, z - .069], .004, .003, MAT.chrome);
  }
  cylinder(group, MAT.aluminium, x, y + .002, z - .012, .004, .004);
}

function kidneyDish() {
  const g = new THREE.Group(), positions = [], indices = [], sides = 64;
  // 五道环从外底翻过卷边，再落到内底；保留真实凹口与可见盆腔。
  const rings = [[0, .80], [.034, 1], [.037, .98], [.032, .94], [.008, .76]];
  for (const [y, scale] of rings) for (let i = 0; i < sides; i++) {
    const a = i * Math.PI * 2 / sides, sin = Math.sin(a);
    positions.push(Math.cos(a) * .095 * scale, y, (-sin * .057 + (sin < 0 ? -.032 * sin ** 6 : 0)) * scale);
  }
  for (let row = 0; row < rings.length - 1; row++) for (let i = 0; i < sides; i++) {
    const a = row * sides + i, b = row * sides + (i + 1) % sides, c = a + sides, d = b + sides;
    indices.push(a, b, c, b, d, c);
  }
  positions.push(0, .008, 0);
  for (let i = 0; i < sides; i++) indices.push(sides * rings.length, sides * 4 + i, sides * 4 + (i + 1) % sides);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  g.add(new THREE.Mesh(geometry, MAT.steel));
  return component(g, '不锈钢弯盘', 'debridementPart');
}

function irrigationSyringe(group) {
  const syringe = new THREE.Group();
  cylinder(syringe, MAT.plasticWhite, 0, 0, 0, .012, .092, 'z');
  cylinder(syringe, MAT.corianBlue, 0, 0, .005, .0123, .055, 'z');
  cylinder(syringe, MAT.plasticWhite, 0, 0, .052, .008, .012, 'z');
  cylinder(syringe, MAT.blueAccent, 0, 0, .064, .005, .015, 'z');
  rounded(syringe, MAT.plasticWhite, 0, 0, -.048, .045, .005, .006, .002);
  cylinder(syringe, MAT.plasticGrey, 0, 0, -.066, .005, .032, 'z');
  rounded(syringe, MAT.plasticWhite, 0, 0, -.085, .029, .019, .006, .002);
  for (let i = 0; i < 6; i++) rounded(syringe, MAT.blueAccent, .006, .011, -.025 + i * .010, i % 2 ? .007 : .011, .0015, .0015, .0004);
  syringe.position.set(.241, .9135, .126);
  group.add(component(syringe, '无针冲洗器与刻度', 'debridementPart'));
}

export function debridementCart() {
  const g = new THREE.Group(); g.name = '清创器械车';
  g.userData.debridementCart = { casters: 4, brakes: 2, drawers: 1, worktop: .9015 };
  const frame = new THREE.Group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * .262, z = sz * .192;
    cartCaster(g, x, z, { yaw: sx * sz * .18, brake: sz > 0 });
    cylinder(frame, MAT.steel, x, .523, z, .021, .674);
    rounded(frame, MAT.plasticWhite, x, .811, z, .052, .084, .052, .012);
    cylinder(frame, MAT.plasticGrey, x, .204, z, .032, .030);
  }
  rounded(frame, MAT.blueAccent, 0, .237, 0, .652, .044, .464, .021);
  rounded(frame, MAT.steel, 0, .262, 0, .588, .008, .398, .013);
  for (const z of [-.219, .219]) rounded(frame, MAT.blueAccent, 0, .280, z, .606, .042, .018, .007);
  for (const x of [-.310, .310]) rounded(frame, MAT.blueAccent, x, .280, 0, .018, .042, .432, .007);
  rounded(frame, MAT.plasticWhite, 0, .780, -.009, .563, .150, .389, .016);
  rounded(frame, MAT.blueAccent, 0, .781, .195, .520, .126, .023, .009);
  rounded(frame, MAT.plasticDark, 0, .804, .209, .220, .020, .006, .005);
  rounded(frame, MAT.plasticWhite, 0, .796, .222, .237, .018, .025, .006);
  cartLabel(frame, '清创 · 无菌敷料', 0, .752, .209, .230, .036);
  cylinder(frame, MAT.chrome, .235, .815, .210, .010, .007, 'z', 16);
  rounded(frame, MAT.blueAccent, 0, .871, 0, .670, .048, .486, .024);
  rounded(frame, MAT.steel, 0, .898, 0, .593, .007, .410, .016);
  cartGuardRail(frame);
  tube(frame, [[-.319, .858, -.165], [-.386, .878, -.165], [-.386, .878, .165], [-.319, .858, .165]], .014, MAT.blueAccent);
  g.add(component(frame, '圆角操作台、敷料抽屉与连续护栏', 'debridementPart'));

  const instruments = new THREE.Group();
  instrumentTray(instruments, -.095, .9085, .073, .357, .213);
  rounded(instruments, MAT.fabricTeal, -.095, .919, .073, .327, .003, .179, .007);
  scissors(instruments, -.197, .925, .065);
  scissors(instruments, -.108, .925, .065, .005);
  for (const side of [-1, 1]) {
    link(instruments, [-.026, .925, -.001], [-.026 + side * .012, .925, .142], .004, .003, MAT.chrome);
    for (let i = 0; i < 4; i++) rounded(instruments, MAT.darkMetal, -.026 + side * .008, .927, .080 + i * .008, .006, .001, .0015, .0003);
  }
  g.add(component(instruments, '清创缝合器械盘、剪刀、持针器与镊子', 'debridementPart'));

  const dish = kidneyDish(); dish.position.set(.173, .9015, -.014); g.add(dish);
  const supplies = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    rounded(supplies, MAT.bedSheet, .126, .905 + i * .006, .133, .073, .006, .065, .003);
    rounded(supplies, MAT.plasticGrey, .126, .9085 + i * .006, .133, .060, .001, .0015, .0004);
  }
  for (const [x, radius, height, cap, text] of [[-.226, .034, .178, MAT.blueAccent, '生理盐水'], [-.116, .030, .130, MAT.orange, '消毒液']]) {
    cylinder(supplies, MAT.plasticWhite, x, .9015 + height / 2, -.120, radius, height);
    cylinder(supplies, MAT.plasticWhite, x, .9095 + height, -.120, radius * .58, .016);
    cylinder(supplies, cap, x, .9245 + height, -.120, radius * .64, .014);
    cartLabel(supplies, text, x, .9015 + height * .52, -.120 + radius + .001, radius * 1.7, .043);
  }
  cylinder(supplies, MAT.steel, .005, .9435, -.126, .037, .084);
  cylinder(supplies, MAT.chrome, .005, .990, -.126, .039, .009);
  rounded(supplies, MAT.chrome, .005, 1.003, -.126, .027, .018, .011, .004);
  cartLabel(supplies, '棉球', .005, .947, -.088, .052, .029);
  irrigationSyringe(supplies);
  g.add(component(supplies, '冲洗液、消毒液、棉球罐与分层纱布', 'debridementPart'));

  const storage = new THREE.Group();
  rounded(storage, MAT.plasticWhite, -.155, .332, 0, .226, .132, .286, .012);
  rounded(storage, MAT.corianBlue, -.155, .405, 0, .235, .014, .295, .009);
  cartLabel(storage, '备用敷料', -.155, .337, .144, .175, .049);
  rounded(storage, MAT.steel, .123, .324, 0, .259, .116, .286, .014);
  rounded(storage, MAT.steel, .123, .390, 0, .270, .016, .296, .009);
  rounded(storage, MAT.darkMetal, .123, .406, 0, .090, .018, .022, .007);
  cartLabel(storage, '器械回收 · 带盖', .123, .330, .144, .216, .043, '#59666b');
  for (const x of [.007, .239]) rounded(storage, MAT.darkMetal, x, .393, .133, .013, .024, .012, .003);
  g.add(component(storage, '下层备用敷料与带盖器械回收盒', 'debridementPart'));

  const disposal = new THREE.Group();
  for (const y of [.650, .754]) link(disposal, [.286, y, -.111], [.413, y, -.111], .016, .018, MAT.steel);
  cylinder(disposal, MAT.steel, .413, .650, -.111, .061, .014);
  cylinder(disposal, MAT.yellow, .413, .724, -.111, .052, .134);
  cylinder(disposal, MAT.red, .413, .798, -.111, .055, .016);
  rounded(disposal, MAT.plasticDark, .413, .807, -.111, .048, .003, .016, .006);
  cartLabel(disposal, '锐器盒', .413, .728, -.058, .066, .033, '#625020');
  g.add(component(disposal, '侧挂锐器盒与承托架', 'debridementPart'));
  return finishEquipment(g);
}
