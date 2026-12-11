import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder, link, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { signMaterial } from '../../../../render/screens/label-texture.js';
import { cartCaster } from './cart-caster.js';

export const DRAWER_TREATMENT_CART_SIZE = [.85, .56];

export function drawerTreatmentCart() {
  const g = new THREE.Group();
  g.userData.treatmentFurniture = 'drawer-cart';
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    cartCaster(g, sx * .254, sz * .183, { yaw: sx * sz * .14, brake: sz > 0 });

  const cabinet = new THREE.Group();
  rounded(cabinet, MAT.plasticGrey, 0, .205, 0, .660, .040, .490, .018);
  for (const x of [-.287, .287])
    rounded(cabinet, MAT.plasticWhite, x, .507, -.010, .025, .604, .430, .008);
  rounded(cabinet, MAT.plasticWhite, 0, .507, -.214, .550, .604, .022, .006);
  rounded(cabinet, MAT.plasticDark, 0, .507, .202, .550, .578, .015, .004);
  for (const [i, title] of ['无菌器械', '敷料棉签', '注射耗材', '备用物品'].entries()) {
    const y = .727 - i * .140;
    rounded(cabinet, i === 0 ? MAT.corianBlue : MAT.plasticWhite, 0, y, .222, .548, .126, .028, .009);
    for (const x of [-.108, .108]) cylinder(cabinet, MAT.aluminium, x, y + .018, .250, .009, .028, 'z', 12);
    rounded(cabinet, MAT.aluminium, 0, y + .018, .267, .242, .018, .016, .005);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(.125, .030), signMaterial(title, '', {
      w: 512, h: 128, fg: '#285e6a', align: 'center', accent: '#285e6a',
    }));
    label.position.set(0, y - .029, .237); cabinet.add(label);
  }
  cylinder(cabinet, MAT.chrome, .241, .763, .241, .009, .009, 'z', 16);
  rounded(cabinet, MAT.black, .241, .763, .246, .002, .009, .001, .0004);
  rounded(cabinet, MAT.plasticGrey, 0, .833, 0, .660, .048, .490, .023);
  rounded(cabinet, MAT.corian, 0, .859, 0, .600, .004, .430, .014);
  tube(cabinet, [[-.288, .862, .172], [-.288, .949, .172], [-.288, .955, -.203],
    [.288, .955, -.203], [.288, .949, .172], [.288, .862, .172]], .008, MAT.steel);
  for (const x of [-.140, .140]) cylinder(cabinet, MAT.steel, x, .908, -.203, .006, .094);
  tube(cabinet, [[-.296, .786, -.150], [-.380, .816, -.150], [-.380, .816, .150], [-.296, .786, .150]], .012, MAT.aluminium);
  g.add(component(cabinet, '四抽屉柜体、台面护栏与推手', 'treatmentPart'));

  // The tray has a recessed floor and raised rim; every supply rests on its
  // floor or the worktop instead of representing the whole set with one box.
  const tray = new THREE.Group();
  rounded(tray, MAT.steel, .086, .868, .044, .332, .014, .230, .020);
  for (const z of [-.066, .154]) rounded(tray, MAT.steel, .086, .882, z, .304, .025, .009, .003);
  for (const x of [-.075, .247]) rounded(tray, MAT.steel, x, .882, .044, .009, .025, .210, .003);
  rounded(tray, MAT.bedSheet, .022, .886, .061, .118, .022, .103, .005);
  for (let i = 0; i < 3; i++) rounded(tray, MAT.plasticWhite, .166, .878 + i * .004, -.015, .093, .003, .046, .003);
  link(tray, [.116, .881, .020], [.218, .881, .112], .005, .004, MAT.chrome);
  link(tray, [.123, .884, .112], [.211, .884, .027], .005, .004, MAT.chrome);
  for (const x of [.116, .136]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.012, .0025, 6, 16), MAT.chrome);
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, .883, .112); tray.add(ring);
  }
  g.add(component(tray, '有边器械盘、止血钳与无菌敷料', 'treatmentPart'));

  const bottle = new THREE.Group();
  cylinder(bottle, MAT.plasticWhite, -.202, .926, .019, .037, .130);
  cylinder(bottle, MAT.blueAccent, -.202, 1.000, .019, .024, .018);
  rounded(bottle, MAT.plasticWhite, -.202, 1.018, .034, .025, .020, .064, .006);
  cylinder(bottle, MAT.plasticDark, -.202, 1.003, .061, .006, .012);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(.054, .043), signMaterial('消毒液', '', {
    w: 256, h: 192, fg: '#285e6a', align: 'center', accent: '#285e6a',
  }));
  label.position.set(-.202, .928, .057); bottle.add(label);
  g.add(component(bottle, '台面消毒液泵瓶', 'treatmentPart'));
  return finishEquipment(g);
}
