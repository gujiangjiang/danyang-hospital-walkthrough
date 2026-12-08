import * as THREE from 'three';

const unitBox = new THREE.BoxGeometry(1, 1, 1);

const unitPane = new THREE.PlaneGeometry(1, 1);

export function block(group, mat, x, y, z, width, height, depth, yaw = 0) {
  if (width <= 0 || height <= 0 || depth <= 0) return null;
  const mesh = new THREE.Mesh(unitBox, mat);
  mesh.scale.set(width, height, depth);
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  group.add(mesh);
  return mesh;
}

// Thin transparent glazing has one surface. A double-sided box blends both
// its front and back faces, producing unstable reflections as a door turns.
export function pane(group, mat, x, y, z, width, height, yaw = 0) {
  if (width <= 0 || height <= 0) return null;
  const mesh = new THREE.Mesh(unitPane, mat);
  mesh.scale.set(width, height, 1);
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  group.add(mesh);
  return mesh;
}

export function surface(group, polygon, y, mat, scale = 1, underside = false) {
  const [outer, ...holes] = polygon;
  const vec = ring => ring.map(([x, z]) => new THREE.Vector2(x, -z));
  const outline = new THREE.Shape(vec(outer));
  outline.holes = holes.map(ring => new THREE.Path(vec(ring)));
  const geo = new THREE.ShapeGeometry(outline);
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / scale, pos.getY(i) / scale);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y, 0);
  if (underside) {
    const index = geo.index.array;
    for (let i = 0; i < index.length; i += 3) [index[i], index[i + 2]] = [index[i + 2], index[i]];
    geo.computeVertexNormals();
  }
  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);
  return mesh;
}

export function prism(group, polygon, low, high, material) {
  const vectors = ring => ring.map(([x, z]) => new THREE.Vector2(x, -z));
  const shape = new THREE.Shape(vectors(polygon[0]));
  shape.holes = polygon.slice(1).map(ring => new THREE.Path(vectors(ring)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: high - low, bevelEnabled: false, steps: 1 });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, low, 0);
  const mesh = new THREE.Mesh(geometry, material);
  group.add(mesh);
  return mesh;
}

// A vertical face with independently graded top and bottom edges. Its left
// normal faces out of the solid, following polygonEdges' winding convention.
export function verticalFace(group, material, a, b, lowA, lowB, highA, highB) {
  if (Math.max(highA - lowA, highB - lowB) <= 1e-6) return null;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    a[0], lowA, a[1], b[0], lowB, b[1], b[0], highB, b[1],
    a[0], lowA, a[1], b[0], highB, b[1], a[0], highA, a[1],
  ], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([
    0, lowA, length, lowB, length, highB, 0, lowA, length, highB, 0, highA,
  ], 2));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  group.add(mesh);
  return mesh;
}

export function onSpan(group, material, edge, low, high, depth, offset = 0) {
  return block(group, material, edge.x - edge.dz * offset, (low + high) / 2,
    edge.z + edge.dx * offset, edge.length, high - low, depth, edge.yaw);
}
