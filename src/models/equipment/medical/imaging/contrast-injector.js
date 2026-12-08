import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { canvasTex } from '../../../../render/materials/canvas-texture.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { cylinder, link, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { pivot } from '../suspended/pivot.js';
import { screen } from '../../../displays/equipment-screen.js';

function injectorDisplay(width, height) {
  const map = canvasTex(width, height, (g, w, h) => {
    g.fillStyle = '#143752'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#22648a'; g.fillRect(0, 0, w, h * .19);
    g.fillStyle = '#f0f7fa'; g.font = `600 ${Math.round(h * .084)}px "PingFang SC",sans-serif`;
    g.fillText('增强注射', w * .07, h * .13);
    for (const [i, [label, color]] of [['A  造影剂', '#f4be64'], ['B  生理盐水', '#8bdce7']].entries()) {
      const y = h * (.25 + i * .265);
      g.fillStyle = '#244b65'; g.fillRect(w * .06, y, w * .88, h * .214);
      g.fillStyle = color; g.fillRect(w * .06, y, w * .025, h * .214);
      g.fillText(label, w * .13, y + h * .104);
      g.fillStyle = '#66869a'; g.fillRect(w * .13, y + h * .145, w * .48, h * .022);
      g.fillStyle = color; g.fillRect(w * .13, y + h * .145, w * .30, h * .022);
    }
    g.fillStyle = '#a9e9bf'; g.fillText('●  待机', w * .08, h * .91);
  });
  return new THREE.MeshBasicMaterial({ map, toneMapped: false });
}

export function contrastInjector(ceiling) {
  const g = new THREE.Group(); g.name = 'CT · 吊装双筒造影剂注射器';
  g.userData.ceilingAttachment = 'medical';

  // The booms stay above the walking band; the final drop is beside the bed.
  const shoulder = [1.67, ceiling - .468, .76];
  const elbow = [1.82, shoulder[1], 1.41];
  const lift = [1.43, ceiling - .227, .96];
  const [mountX, shoulderY, mountZ] = shoulder;
  cylinder(g, MAT.aluminium, mountX, ceiling - .025, mountZ, .185, .050);
  cylinder(g, MAT.plasticWhite, mountX, ceiling - .200, mountZ, .090, .314);
  cylinder(g, MAT.aluminium, mountX, ceiling - .374, mountZ, .073, .119);
  for (const dx of [-.100, .100]) for (const dz of [-.100, .100])
    cylinder(g, MAT.plasticGrey, mountX + dx, ceiling - .052, mountZ + dz, .012, .008, 'y', 12);
  pivot(g, shoulder, .088, .178);
  link(g, shoulder, elbow, .110, .118);
  pivot(g, elbow, .086, .164);
  link(g, elbow, lift, .093, .105);
  pivot(g, lift, .078, .125, 'z');

  const [headX, liftY, headZ] = lift;
  const dropY = 1.980;
  cylinder(g, MAT.plasticWhite, headX, liftY - .128, headZ, .047, .244);
  cylinder(g, MAT.aluminium, headX, (liftY + dropY) / 2, headZ, .029, liftY - dropY);
  pivot(g, [headX, dropY, headZ], .057, .103);
  cylinder(g, MAT.aluminium, headX, 1.939, headZ, .038, .092);

  const head = new THREE.Group();
  head.position.set(headX, 1.765, headZ); head.rotation.set(-.19, -.78, 0, 'YXZ');
  rounded(head, MAT.plasticWhite, 0, 0, 0, .347, .355, .229, .058);
  rounded(head, MAT.plasticGrey, 0, -.141, .015, .322, .098, .224, .029);
  rounded(head, MAT.blueAccent, 0, .033, .115, .195, .246, .038, .011);
  screen(head, 0, .037, .134, .128, .178, injectorDisplay(256, 344), 'CT · 注射器操作屏');
  for (const [x, mat] of [[-.055, MAT.ledGreen], [.055, MAT.red]])
    cylinder(head, mat, x, -.107, .125, .017, .016, 'z', 16);
  for (const z of [-.076, -.040, -.004, .032]) block(head, MAT.plasticGrey, .174, .088, z, .008, .078, .009);

  const clearBarrel = MAT.glass.clone();
  clearBarrel.color.setHex(0xcde5ee); clearBarrel.opacity = .44; clearBarrel.roughness = .24;
  for (const [x, label, marker] of [[-.081, '造影剂', MAT.orange], [.081, '生理盐水', MAT.corianBlue]]) {
    const barrel = new THREE.Group(); barrel.position.x = x;
    cylinder(barrel, MAT.aluminium, 0, -.188, .035, .047, .049);
    cylinder(barrel, marker, 0, -.219, .035, .038, .017);
    cylinder(barrel, clearBarrel, 0, -.315, .035, .036, .183);
    cylinder(barrel, marker, 0, -.306, .035, .022, .122);
    cylinder(barrel, MAT.plasticWhite, 0, -.383, .035, .025, .040);
    cylinder(barrel, MAT.plasticGrey, 0, -.410, .035, .009, .023, 'y', 16);
    for (const y of [-.251, -.272, -.293, -.314, -.335, -.356])
      block(barrel, MAT.plasticGrey, -.008, y, .070, .021, .002, .003);
    head.add(component(barrel, `CT · ${label}注射筒`));
    const side = Math.sign(x);
    // Short parked lines return to clips on the housing, away from the bed.
    tube(head, [[x, -.419, .035], [x, -.488, .022], [side * .137, -.509, -.035],
      [side * .141, -.378, -.121], [side * .103, -.185, -.108]], .0045, MAT.plasticGrey);
    rounded(head, MAT.plasticGrey, side * .104, -.183, -.111, .028, .044, .029, .007);
  }
  g.add(head);
  tube(g, [[headX + .036, liftY - .089, headZ - .023], [headX + .063, 2.463, headZ - .026],
    [headX + .075, 2.057, headZ - .040], [headX + .123, 1.950, headZ - .100],
    [headX + .055, 1.886, headZ - .057]], .0075, MAT.plasticGrey);
  return g;
}

export function contrastConsole() {
  const g = new THREE.Group(); g.name = 'CT · 增强注射控制终端';
  rounded(g, MAT.plasticGrey, 0, .015, 0, .265, .030, .178, .009);
  rounded(g, MAT.plasticWhite, 0, .063, -.042, .215, .080, .076, .013);
  const panel = new THREE.Group(); panel.position.set(0, .149, -.019); panel.rotation.x = -.32;
  screen(panel, 0, 0, .035, .240, .144, injectorDisplay(420, 258), 'CT · 增强控制触屏');
  cylinder(panel, MAT.ledGreen, .108, -.082, .042, .0045, .005, 'z', 12);
  g.add(panel);
  rounded(g, MAT.plasticGrey, -.146, .121, -.021, .028, .057, .037, .006);
  rounded(g, MAT.plasticWhite, -.160, .130, -.008, .030, .091, .030, .009);
  cylinder(g, MAT.greenAccent, -.160, .150, .008, .008, .008, 'z', 12);
  tube(g, [[-.160, .086, -.010], [-.179, .037, .029], [-.171, .021, .063],
    [-.138, .024, .067], [-.122, .035, .045]], .004, MAT.plasticDark);
  return finishEquipment(g);
}
