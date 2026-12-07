import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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

export function span(a, b) {
  const x = (a[0] + b[0]) / 2;
  const z = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = Math.hypot(dx, dz);
  return { x, z, length, yaw: -Math.atan2(dz, dx), dx: dx / length, dz: dz / length };
}

export function onSpan(group, material, edge, low, high, depth, offset = 0) {
  return block(group, material, edge.x - edge.dz * offset, (low + high) / 2,
    edge.z + edge.dx * offset, edge.length, high - low, depth, edge.yaw);
}

export function rectangle(x, z, w, d, angle = 0) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]
    .map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
}

export function contains(ring, x, z) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i];
    const [c, d] = ring[j];
    if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) hit = !hit;
  }
  return hit;
}

export function inPolygon(polygon, x, z) {
  return contains(polygon[0], x, z) && !polygon.slice(1).some(ring => contains(ring, x, z));
}

export function distanceToSegmentSq(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return (x - a[0] - t * dx) ** 2 + (z - a[1] - t * dz) ** 2;
}

export function boundaryDistanceSq(polygon, x, z) {
  let best = Infinity;
  for (const ring of polygon) {
    for (let i = 0; i < ring.length; i++) {
      best = Math.min(best, distanceToSegmentSq(x, z, ring[i], ring[(i + 1) % ring.length]));
    }
  }
  return best;
}

// With the solid on the right, the edge's left normal faces the room.
export function polygonEdges(polygon) {
  return polygon.flatMap((ring, hole) => {
    const area = ring.reduce((sum, a, i) => {
      const b = ring[(i + 1) % ring.length];
      return sum + a[0] * b[1] - a[1] * b[0];
    }, 0);
    const loop = (area > 0) !== Boolean(hole) ? [...ring].reverse() : ring;
    return loop.map((a, i) => [a, loop[(i + 1) % loop.length]]);
  });
}

export function wallContinuity(walls, { tolerance = .006 } = {}) {
  const faces = walls.flatMap(polygonEdges).map(([a, b]) => ({ a, ...span(a, b) }))
    .filter(edge => edge.length >= .03);
  return (a, b) => {
    const edge = span(a, b);
    // Allow for the extract's 6 mm wall-face grid and small corner joints.
    // A wall must continue past a column end, on the same room-facing plane.
    return faces.some(wall => {
      const alignment = edge.dx * wall.dx + edge.dz * wall.dz;
      if (alignment < .9995) return false;
      const x = a[0] - wall.a[0], z = a[1] - wall.a[1];
      const start = x * wall.dx + z * wall.dz;
      const end = start + edge.length * alignment;
      return (start >= .03 && start <= wall.length + .012 && Math.abs(x * wall.dz - z * wall.dx) <= tolerance)
        || (end >= -.012 && end <= wall.length - .03
          && Math.abs((b[0] - wall.a[0]) * wall.dz - (b[1] - wall.a[1]) * wall.dx) <= tolerance);
    });
  };
}

// Split a clockwise boundary edge where its outward sample crosses the
// building envelope. Returns on a facade column can be partly indoors.
export function facadeSegments(a, b, envelope) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const length = Math.hypot(dx, dz);
  // CAD wall cutouts retain 1–2 mm edges where rounded wall vertices meet
  // measured columns and opening heads. They still cover real surface area;
  // dropping them opens full-height slits visible to individual MSAA samples.
  if (length < 1e-6) return [];
  const nx = -dz / length, nz = dx / length;
  const x = a[0] + nx * .01, z = a[1] + nz * .01;
  const cuts = [0, 1];
  for (const ring of envelope) for (let i = 0; i < ring.length; i++) {
    const c = ring[i], d = ring[(i + 1) % ring.length];
    const ex = d[0] - c[0], ez = d[1] - c[1];
    const cross = dx * ez - dz * ex;
    if (Math.abs(cross) < 1e-10) continue;
    const t = ((c[0] - x) * ez - (c[1] - z) * ex) / cross;
    const u = ((c[0] - x) * dz - (c[1] - z) * dx) / cross;
    if (t > 1e-7 && t < 1 - 1e-7 && u >= 0 && u <= 1) cuts.push(t);
  }
  cuts.sort((l, r) => l - r);
  return cuts.slice(0, -1).flatMap((t, i) => {
    const end = cuts[i + 1];
    if ((end - t) * length < 1e-6) return [];
    const mid = (t + end) / 2;
    return [{ a: [a[0] + dx * t, a[1] + dz * t],
      b: [a[0] + dx * end, a[1] + dz * end],
      outside: !inPolygon(envelope, x + dx * mid, z + dz * mid) }];
  });
}

const CELL = 2;

export class CollisionMap {
  constructor(slab) {
    this.slab = slab;
    this.cells = new Map();
    this.ownerCells = new Map();
  }

  add(polygon, blocks = null, maxHeight = Infinity) {
    const xs = polygon[0].map(p => p[0]);
    const zs = polygon[0].map(p => p[1]);
    const bounds = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    const entry = { polygon, bounds, blocks, maxHeight, owner: this.owner };
    if (this.owner && !this.ownerCells.has(this.owner)) this.ownerCells.set(this.owner, new Set());
    const occupied = this.ownerCells.get(this.owner);
    for (let ix = Math.floor((bounds[0] - .5) / CELL); ix <= Math.floor((bounds[2] + .5) / CELL); ix++) {
      for (let iz = Math.floor((bounds[1] - .5) / CELL); iz <= Math.floor((bounds[3] + .5) / CELL); iz++) {
        const key = `${ix},${iz}`;
        if (!this.cells.has(key)) this.cells.set(key, []);
        this.cells.get(key).push(entry);
        occupied?.add(key);
      }
    }
  }

  withOwner(owner, build) {
    const previous = this.owner;
    this.owner = owner;
    try { return build(); } finally { this.owner = previous; }
  }

  removeOwner(owner) {
    for (const key of this.ownerCells.get(owner) ?? []) {
      const kept = this.cells.get(key).filter(entry => entry.owner !== owner);
      if (kept.length) this.cells.set(key, kept);
      else this.cells.delete(key);
    }
    this.ownerCells.delete(owner);
  }

  clear(x, z, r = .235, includeClosed = true, height = 0, from = null) {
    if (!this.slab.some(p => inPolygon(p, x, z))) return false;
    const candidates = this.cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) || [];
    for (const { bounds: [a, b, c, d], polygon, blocks, maxHeight, owner } of candidates) {
      if (height > maxHeight) continue;
      if (x + r < a || x - r > c || z + r < b || z - r > d) continue;
      if (blocks && (!includeClosed || !blocks(x, z, r))) continue;
      // A late furnishing may appear around the player. Let them step out;
      // walls, windows and doors never use this exception.
      if (owner && from && (inPolygon(polygon, from.x, from.z) || boundaryDistanceSq(polygon, from.x, from.z) < r * r)) continue;
      if (inPolygon(polygon, x, z) || boundaryDistanceSq(polygon, x, z) < r * r) return false;
    }
    return !this.detail || this.detail.clear(x, z, r, includeClosed, height, from);
  }

  closest(x, z, range = 1.8, radius = .235) {
    if (this.clear(x, z, radius)) return [x, z];
    for (let r = .16; r <= range; r += .16) {
      for (let i = 0; i < 20; i++) {
        const at = [x + r * Math.cos(i * Math.PI / 10), z + r * Math.sin(i * Math.PI / 10)];
        if (this.clear(...at, radius)) return at;
      }
    }
    return null;
  }
}

export function batch(group) { batchPhases(group, false).next(); }

export function* batchPhases(group, incremental) {
  group.updateMatrixWorld(true);
  const bins = new Map();
  const remove = [];
  const p = new THREE.Vector3();
  const inverse = group.matrixWorld.clone().invert();
  group.traverse(mesh => {
    if (!mesh.isMesh || Array.isArray(mesh.material) || mesh.userData.keepSeparate) return;
    const mat = mesh.material;
    // Open glass panes retain independent depth sorting. Other opaque models
    // are batched spatially so entire rooms can be culled by the renderer.
    if (mat.transparent && !mat.mergeOK) return;
    const local = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
    p.setFromMatrixPosition(local);
    const key = `${mat.id}:${Math.floor(p.x / 11)}:${Math.floor(p.z / 11)}`;
    if (!bins.has(key)) bins.set(key, { mat, meshes: [] });
    bins.get(key).meshes.push({ mesh, local });
  });
  let processed = 0;
  for (const { mat, meshes } of bins.values()) {
    if (meshes.length < 2) continue;
    if (incremental && processed++ % 5 === 0) yield;
    // Preserve shared vertices instead of expanding every indexed box/cylinder
    // into independent triangle vertices. Mixed inputs need a trivial index.
    const geometries = meshes.map(({ mesh, local }) => {
      const geo = mesh.geometry.clone();
      if (!geo.index) {
        const count = geo.attributes.position.count;
        const index = count > 65535 ? new Uint32Array(count) : new Uint16Array(count);
        for (let i = 0; i < count; i++) index[i] = i;
        geo.setIndex(new THREE.BufferAttribute(index, 1));
      }
      geo.applyMatrix4(local);
      for (const attr of Object.keys(geo.attributes)) {
        if (!['position', 'normal', 'uv'].includes(attr)) geo.deleteAttribute(attr);
      }
      return geo;
    });
    const merged = mergeGeometries(geometries);
    geometries.forEach(geo => geo.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.renderOrder = mat.userData.order || 0;
    if (import.meta.env.DEV) {
      let triangle = 0;
      const fittings = [];
      for (const { mesh: source } of meshes) {
        const count = (source.geometry.index?.count ?? source.geometry.attributes.position.count) / 3;
        if (source.userData.glazingFitting) fittings.push({ start: triangle, end: triangle + count,
          name: source.userData.glazingFitting });
        for (const fitting of source.userData.glazingFittings ?? [])
          fittings.push({ ...fitting, start: triangle + fitting.start, end: triangle + fitting.end });
        triangle += count;
      }
      if (fittings.length) mesh.userData.glazingFittings = fittings;
    }
    group.add(mesh);
    remove.push(...meshes.map(entry => entry.mesh));
  }
  remove.forEach(mesh => mesh.removeFromParent());
}
