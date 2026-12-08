import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT } from './render/materials/palette.js';
import { canvasTex } from './render/materials/canvas-texture.js';
import { batch, block } from './geometry.js';
import { WeakCache } from './resources.js';

export { block };
export const rounded = (group, material, x, y, z, w, h, d, radius = .025) => {
  const geometry = new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 3, h / 3, d / 3));
  const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); group.add(mesh); return mesh;
};
// Plan outline for a rounded corner, from the public face (+Z) to a side.
export function counterCorner(x, z, side, radius) {
  return Array.from({ length: 17 }, (_, i) => {
    const angle = i * Math.PI / 32;
    return [x + side * radius * Math.sin(angle), z + radius * Math.cos(angle)];
  });
}
export const cylinder = (group, material, x, y, z, radius, height, axis = 'y', segments = 24) => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, segments), material);
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  mesh.position.set(x, y, z); group.add(mesh); return mesh;
};
export function link(group, a, b, width = .075, depth = width, material = MAT.plasticWhite) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const mesh = rounded(group, material, 0, 0, 0, width, from.distanceTo(to), depth, width * .20);
  mesh.position.copy(from).add(to).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  return mesh;
}
export function tube(group, points, radius = .012, material = MAT.plasticGrey) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 8), material);
  group.add(mesh); return mesh;
}
export function pivot(group, point, radius = .075, height = .13, axis = 'y') {
  const node = new THREE.Group(); node.position.set(...point); group.add(node);
  cylinder(node, MAT.plasticWhite, 0, 0, 0, radius, height, axis);
  cylinder(node, MAT.aluminium, 0, 0, 0, radius * .67, height + .008, axis);
  return node;
}
export function component(object, name, type = 'clinicalComponent') {
  object.name = name;
  object.userData[type] = name;
  if (object.isGroup) batch(object);
  object.traverse(mesh => { if (mesh.isMesh) mesh.userData.keepSeparate = true; });
  return object;
}
export function finishEquipment(object) {
  batch(object);
  object.traverse(mesh => { if (mesh.isMesh) mesh.userData.keepSeparate = true; });
  return object;
}
// Project only the geometry intersecting the walking-height band. Clipping
// triangle edges includes long rods which cross the band without a vertex
// inside it; ceiling arms never turn into a floor-to-ceiling collision box.
export function clinicalCollision(collision, object, height = 1.80) {
  object.updateWorldMatrix(true, true);
  const inverse = object.parent.matrixWorld.clone().invert(), points = [];
  const collect = p => points.push([p.x, p.z]);
  object.traverse(mesh => {
    if (!mesh.isMesh) return;
    const matrix = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
    const pos = mesh.geometry.attributes.position, index = mesh.geometry.index;
    const count = index ? index.count : pos.count;
    for (let i = 0; i < count; i += 3) {
      const triangle = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(pos, index ? index.getX(i + j) : i + j).applyMatrix4(matrix));
      for (let j = 0; j < 3; j++) {
        const a = triangle[j], b = triangle[(j + 1) % 3];
        if (a.y >= 0 && a.y <= height) collect(a);
        for (const y of [0, height]) if ((a.y < y && b.y > y) || (b.y < y && a.y > y))
          collect(a.clone().lerp(b, (y - a.y) / (b.y - a.y)));
      }
    }
  });
  const sorted = [...new Map(points.map(p => [p.map(n => n.toFixed(6)).join(','), p])).values()]
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (sorted.length < 3) return;
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const half = list => {
    const hull = [];
    for (const p of list) {
      while (hull.length > 1 && cross(hull.at(-2), hull.at(-1), p) <= 0) hull.pop();
      hull.push(p);
    }
    return hull.slice(0, -1);
  };
  const hull = [...half(sorted), ...half([...sorted].reverse())];
  collision.add([hull]); object.userData.clinicalFootprint = hull;
}
export function wheels(group, width, depth, radius = .045) {
  for (const x of [-width / 2, width / 2]) for (const z of [-depth / 2, depth / 2]) {
    cylinder(group, MAT.rubber, x, radius, z, radius, .035, 'x', 16);
    link(group, [x, radius, z], [x, radius + .11, z], .025, .032, MAT.steel);
    rounded(group, MAT.plasticGrey, x, radius + .014, z, .065, .065, .07, .012);
  }
}
const panelMaps = new WeakCache();
export function panelMaterial(title, lines, { color = '#75ddc3', dark = true } = {}) {
  const key = JSON.stringify([title, lines, color, dark]);
  if (panelMaps.has(key)) return panelMaps.get(key);
  const map = canvasTex(768, 480, (g, w, h) => {
    g.fillStyle = dark ? '#102b36' : '#e6f0ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = dark ? '#1e4650' : '#bdd4cd'; g.fillRect(0, 0, w, 84);
    g.fillStyle = dark ? '#e9f7f2' : '#255449'; g.font = '600 36px "PingFang SC",sans-serif';
    g.fillText(title, 28, 55, w - 56);
    lines.forEach((line, i) => {
      g.fillStyle = i % 2 ? dark ? '#d2e9e4' : '#3d6157' : color;
      g.font = /[0-9]/.test(line) ? '600 35px monospace' : '500 29px "PingFang SC",sans-serif';
      g.fillText(line, 30, 147 + i * 72, w - 60);
    });
  });
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false }); panelMaps.set(key, material); return material;
}
export function screen(group, x, y, z, w, h, material, name = '设备显示屏') {
  rounded(group, MAT.plasticWhite, x, y, z - .029, w + .052, h + .052, .065, .018);
  block(group, MAT.plasticDark, x, y, z + .004, w + .014, h + .014, .006);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  face.position.set(x, y, z + .009); group.add(face); component(face, name);
  return face;
}
