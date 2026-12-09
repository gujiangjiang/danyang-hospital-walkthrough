import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { block, pane } from '../../render/geometry/mesh-primitives.js';
import { cylinder, rounded } from '../../render/geometry/component-primitives.js';
import { put } from '../../render/geometry/model-parts.js';
import { batch } from '../../render/geometry/batch.js';
import { reusableModel } from '../../render/resources.js';
import { fireExtinguisher, hydrantEquipment } from './fire-cabinet-equipment.js';

export const FIRE_CABINET = { y: 1.38, height: 1.16, depth: .12, glassProjection: .004 };

const liner = new THREE.MeshStandardMaterial({ color: 0x812d2b, metalness: .14, roughness: .60 });

function doorFrame(group, width, height, rail) {
  const corners = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const outline = new THREE.Shape(corners(width, height));
  outline.holes.push(new THREE.Path(corners(width - 2 * rail, height - 2 * rail)));
  const geometry = new THREE.ExtrudeGeometry(outline,
    { depth: .015, bevelThickness: .0018, bevelSize: .0018, bevelSegments: 1, steps: 1 });
  put(group, new THREE.Mesh(geometry, MAT.aluminium), 0, 0, .103);
}

function glassLettering(glass, text, fromTop, widthRatio, height) {
  const width = glass.scale.x * widthRatio;
  const map = canvasTex(512, Math.round(512 * height / width), (ctx, w, h) => {
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const font = size => `700 ${size}px "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", Arial, sans-serif`;
    ctx.font = font(h);
    const sample = ctx.measureText(text);
    const fit = Math.min(w * .90 / (sample.actualBoundingBoxLeft + sample.actualBoundingBoxRight),
      h * .82 / (sample.actualBoundingBoxAscent + sample.actualBoundingBoxDescent));
    ctx.font = font(h * fit);
    const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right,
      actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = ctx.measureText(text);
    ctx.fillText(text, (w + left - right) / 2, (h + ascent - descent) / 2);
  });
  const ink = new THREE.MeshBasicMaterial({ map, alphaTest: .32, toneMapped: false });
  // Only the ink is visible; a fractional offset avoids depth fighting with the glass.
  const print = pane(glass.parent, ink, 0, (.5 - fromTop) * glass.scale.y, glass.position.z + .0002, width, height);
  print.name = text + '标识';
  print.userData.keepSeparate = true;
}

function cabinetDoor(parent, name, width, sill, head, lettering) {
  const door = new THREE.Group();
  door.name = name + '门';
  const height = head - sill, rail = .020;
  door.position.y = (sill + head) / 2;
  parent.add(door);
  doorFrame(door, width, height, rail);

  const glassWidth = width - 2 * rail, glassHeight = height - 2 * rail;
  for (const side of [-1, 1]) {
    block(door, MAT.rubber, side * (glassWidth / 2 - .001), 0, .115, .003, glassHeight, .008);
    block(door, MAT.rubber, 0, side * (glassHeight / 2 - .001), .115, glassWidth - .006, .003, .008);
    cylinder(door, MAT.steel, width / 2 + .002, side * (height / 2 - .065), .109, .006, .033, 'y', 12);
  }
  const glassZ = FIRE_CABINET.depth + FIRE_CABINET.glassProjection;
  const glass = pane(door, finish.glass, 0, 0, glassZ, glassWidth, glassHeight);
  glass.name = name + '透明玻璃';
  for (const [text, fromTop, widthRatio, height] of lettering) glassLettering(glass, text, fromTop, widthRatio, height);
  const latch = -width / 2 + .010;
  rounded(door, MAT.darkMetal, latch, .006, .117, .012, .060, .0045, .0015, 1);
  rounded(door, MAT.steel, latch, .014, .118, .006, .029, .0035, .001, 1);
  cylinder(door, MAT.steel, latch, -.014, .1181, .0038, .003, 'z', 12);
}

export function fireCabinet(width) {
  return reusableModel(`fire-cabinet:${width}`, () => {
    const group = new THREE.Group();
    group.name = '消火栓柜';
    const { y, height, depth } = FIRE_CABINET;
    const insert = new THREE.Group();
    insert.position.z = -depth;
    group.add(insert);
    const bottom = y - height / 2, top = y + height / 2, divider = bottom + .393;
    const foldedEdge = .012, innerWidth = width - 2 * foldedEdge;
    // The root sits on the finished wall. The silver perimeter closes the
    // joint at that plane, and the red case and its hardware sit behind it.
    block(insert, MAT.red, 0, y, .003, width, height, .012);
    block(insert, liner, 0, y, .010, innerWidth, height - .024, .002);
    for (const side of [-1, 1]) {
      const x = side * (width - foldedEdge) / 2, edgeY = y + side * (height - foldedEdge) / 2;
      block(insert, MAT.red, x, y, .0595, foldedEdge, height, .101);
      block(insert, MAT.red, 0, edgeY, .0595, innerWidth, foldedEdge, .101);
      block(insert, MAT.aluminium, x, y, depth - .005, foldedEdge, height, .010);
      block(insert, MAT.aluminium, 0, edgeY, depth - .005, innerWidth, foldedEdge, .010);
    }
    block(insert, liner, 0, divider, .057, innerWidth, .020, .096);
    block(insert, MAT.aluminium, 0, divider, depth - .009, innerWidth, .018, .018);
    cabinetDoor(insert, '消火栓上柜', width - .035, divider + .016, top - .014, [
      ['消火栓', .31, .65, .124],
      ['FIRE HYDRANT', .43, .73, .054],
      ['火警119', .72, .64, .097],
    ]);
    cabinetDoor(insert, '灭火器下柜', width - .035, bottom + .014, divider - .016, [
      ['灭火器箱', .50, .68, .101],
    ]);

    hydrantEquipment(insert, divider + .010);
    const extinguisher = fireExtinguisher();
    for (const x of [-.126, .126]) put(insert, extinguisher.clone(), x, bottom + foldedEdge, .058);
    batch(group);
    return group;
  });
}
