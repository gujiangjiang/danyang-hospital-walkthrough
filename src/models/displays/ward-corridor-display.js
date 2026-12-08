import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { rounded } from '../../render/geometry/component-primitives.js';

function face(root, material, x, y, z, width, height) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(x, y, z);
  mesh.userData.keepSeparate = true;
  root.add(mesh);
  return mesh;
}

export function corridorDisplay(ceiling, id, { quiet, time, ticker }) {
  const root = new THREE.Group();
  root.name = '病房走廊 · 双面吊装信息屏';
  const width = 1.76, height = .46, y = 2.53, depth = .09;
  root.userData.ceilingAttachment = 'sign';
  root.userData.wardCorridorDisplay = { id, width, height, bottom: y - height / 2, faces: 2 };
  rounded(root, MAT.aluminium, 0, y, 0, width, height, depth, .025);
  const rod = ceiling - (y + height / 2);
  for (const side of [-1, 1]) {
    block(root, MAT.steel, side * width * .34, ceiling - rod / 2, 0, .018, rod, .018);
    rounded(root, MAT.plasticWhite, side * width * .34, ceiling - .009, 0, .10, .018, .08, .007);
  }
  for (const side of [-1, 1]) {
    const panel = new THREE.Group();
    panel.position.set(0, y, side * (depth / 2 + .002));
    panel.rotation.y = side > 0 ? 0 : Math.PI;
    root.add(panel);
    block(panel, MAT.black, 0, 0, 0, width - .025, height - .025, .006);
    face(panel, quiet, -.734, 0, .004, .25, .40);
    face(panel, time, .140, .113, .004, 1.396, .140).name = '走廊屏 · 日期时间';
    face(panel, ticker, .140, -.086, .004, 1.396, .205).name = '走廊屏 · 滚动提示';
  }
  return finishEquipment(root);
}
