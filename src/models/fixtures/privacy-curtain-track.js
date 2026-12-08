import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { put, box } from '../../render/geometry/model-parts.js';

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
