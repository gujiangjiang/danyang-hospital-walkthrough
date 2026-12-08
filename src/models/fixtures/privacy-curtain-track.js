import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT } from '../../render/materials/palette.js';
import { put, box } from '../../render/geometry/model-parts.js';
import { block, prism } from '../../render/geometry/mesh-primitives.js';
import { cylinder } from '../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { reusableModel } from '../../render/resources.js';

export function curtainTrack(len = 3.2, { y = 2.6, retracted = .63, bottom = .12, opaque = false } = {}) {
  const g = new THREE.Group();
  g.name = '床旁帘轨'; g.userData.ceilingAttachment = 'curtain';
  put(g, box(len, .035, .045, MAT.aluminium), 0, y, 0);
  for (const s of [-1, 1]) put(g, box(.026, .20, .024, MAT.aluminium), s * (len / 2 - .13), y + .104, 0);
  const width = (1 - retracted) * (len - .10);
  const start = -len / 2 + .055;
  const height = Math.max(.5, y - bottom);
  const cloth = new THREE.PlaneGeometry(width, height, 24, 3);
  const vertices = cloth.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const wave = (vertices.getX(i) / width + .5) * Math.PI * 11;
    vertices.setZ(i, Math.sin(wave) * .025);
    if (vertices.getY(i) < -height * .42) vertices.setY(i, vertices.getY(i) + .012 * Math.cos(wave));
  }
  cloth.computeVertexNormals();
  const c = new THREE.Mesh(cloth, opaque ? MAT.privacyCurtain : MAT.curtain);
  c.position.set(start + width / 2, y - height / 2, 0);
  g.add(c);
  for (let i = 0; i < 7; i++) {
    put(g, box(.017, .048, .026, MAT.plasticWhite), start + width * i / 6, y - .029, 0);
  }
  return g;
}

export const WARD_CURTAIN_BUNDLE = { width: .088, length: .74 };

export function wardCurtainTrack(ceiling, side, halfWidth, gatherAt) {
  return reusableModel(`ward-curtain:${ceiling}:${side}:${halfWidth}:${gatherAt}`, () => {
    const group = new THREE.Group();
    group.userData.ceilingAttachment = 'curtain';
    const start = -.94, bend = .83, reach = .46;
    const top = ceiling - .083, bottom = top - .031;
    const arc = (a, offset = 0) => [side * (halfWidth + offset) * Math.cos(a), bend + (reach + offset) * Math.sin(a)];
    const edge = offset => [[side * (halfWidth + offset), start],
      ...Array.from({ length: 49 }, (_, i) => arc(i * Math.PI / 48, offset))];
    const strip = (lo, hi) => [[...edge(hi), ...edge(lo).reverse()]];

    // The continuous bent profile has two lips around a slot for the runners.
    for (const [lo, hi, lowY, highY] of [[-.027, .027, top - .019, top],
      [-.026, -.008, bottom, top - .019], [.008, .026, bottom, top - .019]]) {
      const profile = prism(group, strip(lo, hi), lowY, highY, MAT.aluminium);
      profile.geometry = toCreasedNormals(profile.geometry, Math.PI / 6);
    }
    for (const [x, z] of [[side * halfWidth, start], arc(Math.PI)]) {
      block(group, MAT.plasticGrey, x, (top + bottom) / 2, z, .056, .034, .014);
    }
    for (const [x, z] of [[side * halfWidth, -.82], [side * halfWidth, .49], arc(Math.PI / 2), arc(Math.PI - .19)]) {
      block(group, MAT.aluminium, x, ceiling - .004, z, .072, .008, .072);
      cylinder(group, MAT.aluminium, x, ceiling - .046, z, .010, .086, 'y', 12);
    }

    const { length: gathered, width } = WARD_CURTAIN_BUNDLE;
    const clothStart = gatherAt - gathered / 2, clothTop = bottom - .036;
    const height = clothTop - .15, pleats = 7;
    const cloth = new THREE.PlaneGeometry(gathered, height, pleats * 8, 5);
    const { position, uv } = cloth.attributes;
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i), v = uv.getY(i), phase = u * pleats * Math.PI * 2;
      const fold = Math.sin(phase) * (width / 2 - .027 * v);
      position.setXYZ(i, side * halfWidth + fold, clothTop - (1 - v) * height + (1 - v) ** 4 * .012 * Math.cos(phase),
        clothStart + u * gathered);
    }
    cloth.computeVertexNormals();
    group.add(new THREE.Mesh(cloth, MAT.curtain));
    for (let i = 0; i <= pleats; i++) {
      const z = clothStart + gathered * i / pleats;
      block(group, MAT.plasticWhite, side * halfWidth, bottom - .012, z, .013, .037, .018);
      block(group, MAT.plasticWhite, side * halfWidth, clothTop + .005, z, .019, .026, .016);
    }
    return finishEquipment(group);
  });
}
