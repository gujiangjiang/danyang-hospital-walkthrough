import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { put, box } from '../../render/geometry/model-parts.js';
import { washBowl } from './wash-bowl.js';

export function vanityBank(width, depth, count) {
  const g = new THREE.Group();
  g.name = '图纸盥洗台';
  put(g, box(width - .02, .64, depth - .04, MAT.laminate), 0, .32, 0);
  const top = new THREE.Shape();
  top.moveTo(-width / 2, -depth / 2);
  top.lineTo(width / 2, -depth / 2); top.lineTo(width / 2, depth / 2);
  top.lineTo(-width / 2, depth / 2); top.closePath();
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * width / count;
    const radius = Math.min(.225, width / count * .32);
    const hole = new THREE.Path();
    hole.absellipse(x, 0, radius * .90, radius * .90 * .82, 0, Math.PI * 2, true);
    top.holes.push(hole);
    washBowl(g, x, .82, 0, radius);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, .82, -.19), new THREE.Vector3(x, 1.04, -.19),
      new THREE.Vector3(x, 1.08, -.02), new THREE.Vector3(x, 1.01, .01),
    ]), 16, .012, 8), MAT.chrome));
  }
  const counter = new THREE.Mesh(new THREE.ExtrudeGeometry(top, { depth: .035, bevelEnabled: false }), MAT.corian);
  counter.rotation.x = -Math.PI / 2;
  counter.position.y = .77;
  g.add(counter);
  put(g, box(width, .80, .025, MAT.aluminium), 0, 1.36, -depth / 2 + .025);
  put(g, new THREE.Mesh(new THREE.PlaneGeometry(width - .04, .76), MAT.mirror), 0, 1.36, -depth / 2 + .04);
  return g;
}
