import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { signMaterial } from '../../render/screens/label-texture.js';
import { block, pane } from '../../render/geometry/mesh-primitives.js';
import { put, cyl } from '../../render/geometry/model-parts.js';

export const FIRE_CABINET = { y: 1.38, height: 1.16, depth: .12 };

export function fireCabinet(width) {
  const g = new THREE.Group();
  g.name = '消火栓柜';
  const { y, height, depth } = FIRE_CABINET;
  const rim = .024, inside = width - 2 * rim;
  const header = .19, glassTop = y + height / 2 - rim - header;
  const glassBottom = y - height / 2 + rim;
  // The back seats on the finished wall. The sides and shallow frame enclose
  // a real glass-fronted cavity, with the equipment behind the pane.
  block(g, MAT.plasticWhite, 0, y, .003, width, height, .012);
  for (const side of [-1, 1]) {
    block(g, MAT.red, side * (width - rim) / 2, y, (depth + .009) / 2, rim, height, depth - .009);
    block(g, MAT.red, 0, y + side * (height - rim) / 2,
      (depth + .009) / 2, inside, rim, depth - .009);
  }
  block(g, MAT.red, 0, glassTop + header / 2, depth - .013, inside, header, .024);
  const paneDepth = depth - .009;
  const glass = pane(g, finish.glass, 0, (glassBottom + glassTop) / 2, paneDepth, inside, glassTop - glassBottom);
  glass.name = '消防柜透明玻璃';
  const label = pane(g, signMaterial('消火栓', 'FIRE HOSE', {
    w: 512, h: 140, bg: '#fff9ed', fg: '#ad2823', accent: '#b82922', align: 'center',
  }), 0, glassTop + header / 2, depth, inside - .05, .145);
  label.name = '消防柜标识';

  const reel = new THREE.Mesh(new THREE.TorusGeometry(.142, .027, 10, 32), MAT.rubber);
  reel.position.set(-.092, 1.48, .063);
  g.add(reel);
  put(g, cyl(.117, .063, MAT.red), -.092, 1.48, .048).rotation.x = Math.PI / 2;
  put(g, cyl(.024, .012, MAT.aluminium), -.092, 1.48, .083).rotation.x = Math.PI / 2;
  block(g, MAT.darkMetal, .188, 1.37, .029, .036, .024, .04);
  put(g, cyl(.025, .25, MAT.red), .188, 1.388, .058);
  put(g, cyl(.048, .016, MAT.red), .188, 1.525, .059);
  block(g, MAT.aluminium, .188, 1.284, .064, .055, .036, .067);

  for (const x of [-.119, .105]) {
    put(g, cyl(.041, .214, MAT.red), x, glassBottom + .107, .056);
    put(g, cyl(.017, .039, MAT.darkMetal), x, glassBottom + .2335, .056);
    block(g, MAT.plasticWhite, x, glassBottom + .127, .097, .048, .062, .003);
  }
  block(g, MAT.aluminium, inside / 2 - .020, 1.373, depth - .002, .014, .12, .004);
  return g;
}
