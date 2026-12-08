import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { put, box } from '../../render/geometry/model-parts.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { reusableModel } from '../../render/resources.js';
import { addCurtainRail } from './curtain-rail.js';
import { addCurtainPanel } from './curtain-panel.js';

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
    const arc = (a, offset = 0) => [side * (halfWidth + offset) * Math.cos(a), bend + (reach + offset) * Math.sin(a)];
    const edge = offset => [[side * (halfWidth + offset), start],
      ...Array.from({ length: 49 }, (_, i) => arc(i * Math.PI / 48, offset))];
    const x = side * halfWidth;
    addCurtainRail(group, ceiling, { edge, stops: [[x, start], arc(Math.PI)],
      supports: [[x, -.82], [x, .49], arc(Math.PI / 2), arc(Math.PI - .19)] });
    const { length, width } = WARD_CURTAIN_BUNDLE;
    const panel = new THREE.LineCurve(new THREE.Vector2(x, gatherAt - length / 2), new THREE.Vector2(x, gatherAt + length / 2));
    addCurtainPanel(group, panel, ceiling, { foldDepth: width / 2 });
    return finishEquipment(group);
  });
}
