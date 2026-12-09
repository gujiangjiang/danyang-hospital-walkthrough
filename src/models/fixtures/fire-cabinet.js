import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { signTexture } from '../../render/screens/label-texture.js';
import { block, pane } from '../../render/geometry/mesh-primitives.js';
import { cylinder, rounded } from '../../render/geometry/component-primitives.js';
import { put } from '../../render/geometry/model-parts.js';
import { batch } from '../../render/geometry/batch.js';
import { reusableModel } from '../../render/resources.js';
import { fireExtinguisher, hydrantEquipment } from './fire-cabinet-equipment.js';

export const FIRE_CABINET = { y: 1.38, height: 1.16, depth: .12 };

const liner = new THREE.MeshStandardMaterial({ color: 0x812d2b, metalness: .14, roughness: .60 });

function doorFrame(group, width, height, rail) {
  const corners = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const outline = new THREE.Shape(corners(width, height));
  outline.holes.push(new THREE.Path(corners(width - 2 * rail, height - 2 * rail)));
  const geometry = new THREE.ExtrudeGeometry(outline,
    { depth: .015, bevelThickness: .0018, bevelSize: .0018, bevelSegments: 1, steps: 1 });
  put(group, new THREE.Mesh(geometry, MAT.aluminium), 0, 0, .100);
}

function cabinetDoor(parent, name, width, sill, head) {
  const door = new THREE.Group();
  door.name = name + '门';
  const height = head - sill, rail = .020;
  door.position.y = (sill + head) / 2;
  parent.add(door);
  doorFrame(door, width, height, rail);

  const glassWidth = width - 2 * rail, glassHeight = height - 2 * rail;
  for (const side of [-1, 1]) {
    block(door, MAT.rubber, side * (glassWidth / 2 - .001), 0, .109, .003, glassHeight, .008);
    block(door, MAT.rubber, 0, side * (glassHeight / 2 - .001), .109, glassWidth - .006, .003, .008);
    cylinder(door, MAT.steel, width / 2 + .002, side * (height / 2 - .065), .109, .006, .033, 'y', 12);
  }
  const glass = pane(door, finish.glass, 0, 0, .110, glassWidth, glassHeight);
  glass.name = name + '透明玻璃';
  const latch = -width / 2 + .010;
  rounded(door, MAT.darkMetal, latch, .006, .117, .012, .060, .0045, .0015, 1);
  rounded(door, MAT.steel, latch, .014, .118, .006, .029, .0035, .001, 1);
  cylinder(door, MAT.steel, latch, -.014, .1181, .0038, .003, 'z', 12);
}

function cabinetLabel(group, title, sub, x, y, width, height) {
  const { depth } = FIRE_CABINET;
  rounded(group, MAT.aluminium, x, y, depth - .007, width + .007, height + .007, .012, .0025, 1);
  const map = signTexture(title, sub, {
    w: 512, h: Math.round(512 * height / width), bg: '#f7f3eb', fg: '#a32d2b', accent: '#a32d2b', align: 'center',
  });
  const label = pane(group, new THREE.MeshBasicMaterial({ map, toneMapped: false }), x, y, depth, width, height);
  label.name = title + '标识';
  label.userData.keepSeparate = true;
}

export function fireCabinet(width) {
  return reusableModel(`fire-cabinet:${width}`, () => {
    const group = new THREE.Group();
    group.name = '消火栓柜';
    const { y, height } = FIRE_CABINET;
    const bottom = y - height / 2, top = y + height / 2, divider = bottom + .393;
    const foldedEdge = .012, innerWidth = width - 2 * foldedEdge;
    // Red folded sheet steel and a full divider enclose two separate glazed
    // leaves. The entire assembly stays inside the existing mounting depth.
    block(group, MAT.red, 0, y, .003, width, height, .012);
    block(group, liner, 0, y, .010, innerWidth, height - .024, .002);
    for (const side of [-1, 1]) {
      block(group, MAT.red, side * (width - foldedEdge) / 2, y, .057, foldedEdge, height, .096);
      block(group, MAT.red, 0, y + side * (height - foldedEdge) / 2, .057, innerWidth, foldedEdge, .096);
    }
    block(group, liner, 0, divider, .057, innerWidth, .020, .096);
    block(group, MAT.aluminium, 0, divider, .106, innerWidth, .018, .018);
    cabinetDoor(group, '消火栓上柜', width - .035, divider + .016, top - .014);
    cabinetDoor(group, '灭火器下柜', width - .035, bottom + .014, divider - .016);

    hydrantEquipment(group, divider + .010);
    const extinguisher = fireExtinguisher();
    for (const x of [-.126, .126]) put(group, extinguisher.clone(), x, bottom + foldedEdge, .058);
    cabinetLabel(group, '消火栓', 'FIRE HYDRANT', .035, top - .088, .269, .077);
    cabinetLabel(group, '火警 119', '', .118, divider + .205, .167, .042);
    cabinetLabel(group, '灭火器箱', 'EXTINGUISHERS', 0, divider - .066, .184, .044);
    batch(group);
    return group;
  });
}
