import * as THREE from 'three';
import { inPolygon, polygonEdges, rectangle, span } from '../spatial/polygons.js';
import { windowProfile } from '../../building/openings/window-assemblies.js';

const bounds = polygon => {
  const ring = polygon[0];
  return [Math.min(...ring.map(p => p[0])), Math.min(...ring.map(p => p[1])),
    Math.max(...ring.map(p => p[0])), Math.max(...ring.map(p => p[1]))];
};
export const overlapsViewBounds = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];

const CELL = 5;
const cellAt = coordinate => Math.floor(coordinate / CELL);

function blocksSight(solid, eye, dx, dy, dz) {
  let low = .001, high = .999;
  if (Math.abs(dy) < 1e-8) {
    if (eye.y <= solid.low || eye.y >= solid.high) return false;
  } else {
    const a = (solid.low - eye.y) / dy, b = (solid.high - eye.y) / dy;
    low = Math.max(low, Math.min(a, b)); high = Math.min(high, Math.max(a, b));
    if (low >= high) return false;
  }
  const x = eye.x + dx * low, z = eye.z + dz * low;
  const X = eye.x + dx * high, Z = eye.z + dz * high;
  const [left, north, right, south] = solid.bounds;
  if (Math.max(x, X) < left || Math.min(x, X) > right || Math.max(z, Z) < north || Math.min(z, Z) > south) return false;
  if (inPolygon(solid.polygon, x, z) || inPolygon(solid.polygon, X, Z)) return true;
  for (const [a, b] of solid.edges) {
    const ex = b[0] - a[0], ez = b[1] - a[1], cross = dx * ez - dz * ex;
    if (Math.abs(cross) < 1e-9) continue;
    const ax = a[0] - eye.x, az = a[1] - eye.z;
    const t = (ax * ez - az * ex) / cross, u = (ax * dz - az * dx) / cross;
    if (t > low && t < high && u >= 0 && u <= 1) return true;
  }
  return false;
}

// Portal visibility is independent of streamed meshes: unloaded rooms must
// still be discoverable. Windows stay transparent; wall piers, window sills,
// heads and slabs block rays on their actual storey, including across floors.
export class WindowVisibility {
  constructor(worlds) {
    this.cells = new Map(); this.ray = 0;
    this.slabs = []; this.portals = [];
    const solid = (polygon, low, high) => {
      const box = bounds(polygon), [x, z, X, Z] = box;
      const item = { polygon, edges: polygonEdges(polygon), bounds: box, low, high, ray: 0 };
      // Include both sides of grid lines for rays grazing an edge or corner.
      for (let ix = cellAt(x - .001); ix <= cellAt(X + .001); ix++) {
        if (!this.cells.has(ix)) this.cells.set(ix, new Map());
        const column = this.cells.get(ix);
        for (let iz = cellAt(z - .001); iz <= cellAt(Z + .001); iz++) {
          if (!column.has(iz)) column.set(iz, []);
          column.get(iz).push(item);
        }
      }
    };
    for (const { floor } of worlds) {
      const base = floor.y;
      for (const polygon of [...floor.walls, ...floor.columns]) solid(polygon, base, base + 4.21);
      for (const polygon of floor.structureSlab ?? floor.slab) this.slabs.push({ polygon, y: base });
      for (const polygon of floor.terraceRoofs ?? []) this.slabs.push({ polygon, y: base + 4.5 });
      const add = (low, high, edge, depth) => {
        const polygon = [rectangle(edge.x, edge.z, edge.length, depth, edge.yaw)];
        if (low > 0) solid(polygon, base, base + low);
        solid(polygon, base + high, base + 4.21);
        const rooms = [];
        for (const side of [-1, 1]) for (const reach of [.18, .45, .85]) {
          const x = edge.x - edge.dz * side * (depth / 2 + reach);
          const z = edge.z + edge.dx * side * (depth / 2 + reach);
          const room = floor.rooms.find(room => inPolygon(room, x, z));
          if (room && !rooms.includes(room)) rooms.push(room);
        }
        const boxes = rooms.map(bounds).map(box => {
          // A large circulation cell must not pull in the whole building.
          if ((box[2] - box[0]) * (box[3] - box[1]) > 350)
            return [edge.x - 5, edge.z - 5, edge.x + 5, edge.z + 5];
          return box;
        });
        this.portals.push({ floor: floor.id, edge, low: base + low, high: base + high, boxes });
      };
      for (const window of floor.windows) {
        const profile = windowProfile(floor, window);
        add(profile.low, profile.high, profile.body, profile.depth);
      }
      for (const door of floor.doors) add(0, door.height ?? 2.3, span(door.a, door.b), door.depth || .18);
    }
    this.frustum = new THREE.Frustum(); this.wideFrustum = new THREE.Frustum();
    this.matrix = new THREE.Matrix4(); this.projection = new THREE.Matrix4();
    this.eye = new THREE.Vector3(); this.box = new THREE.Box3(); this.point = new THREE.Vector3();
    this.cameraMatrix = new THREE.Matrix4();
  }

  clear(eye, target) {
    const dx = target.x - eye.x, dz = target.z - eye.z, dy = target.y - eye.y;
    for (const slab of this.slabs) {
      if (Math.abs(dy) < 1e-8) continue;
      const t = (slab.y - eye.y) / dy;
      if (t > .001 && t < .999 && inPolygon(slab.polygon, eye.x + dx * t, eye.z + dz * t)) return false;
    }
    // Only visit cells crossed by the sight line. A wall can occupy more
    // than one cell; the ray stamp avoids testing it twice.
    const ray = ++this.ray, sx = Math.sign(dx), sz = Math.sign(dz);
    const strideX = dx ? CELL / Math.abs(dx) : Infinity, strideZ = dz ? CELL / Math.abs(dz) : Infinity;
    let ix = cellAt(eye.x), iz = cellAt(eye.z);
    let tx = dx ? ((ix + (sx > 0 ? 1 : 0)) * CELL - eye.x) / dx : Infinity;
    let tz = dz ? ((iz + (sz > 0 ? 1 : 0)) * CELL - eye.z) / dz : Infinity;
    while (true) {
      const solids = this.cells.get(ix)?.get(iz);
      if (solids) for (const solid of solids) {
        if (solid.ray === ray) continue;
        solid.ray = ray;
        if (blocksSight(solid, eye, dx, dy, dz)) return false;
      }
      if (Math.min(tx, tz) >= .999) return true;
      if (tx < tz) { ix += sx; tx += strideX; }
      else { iz += sz; tz += strideZ; }
    }
  }

  select(camera, margin = 0) {
    camera.updateMatrixWorld(true);
    if (this.margin === margin && this.projection.equals(camera.projectionMatrix)
      && this.cameraMatrix.equals(camera.matrixWorld)) return this.view;
    this.margin = margin;
    this.cameraMatrix.copy(camera.matrixWorld);
    this.projection.copy(camera.projectionMatrix);
    camera.getWorldPosition(this.eye);
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(this.projection, camera.matrixWorldInverse));
    if (margin) {
      const wide = this.matrix.copy(this.projection);
      wide.elements[0] /= 1 + margin;
      wide.elements[5] /= 1 + margin;
      this.wideFrustum.setFromProjectionMatrix(wide.multiply(camera.matrixWorldInverse));
    }
    const view = new Map(), peripheral = new Map(), point = this.point;
    const collect = (map, portal) => {
      if (!map.has(portal.floor)) map.set(portal.floor, []);
      map.get(portal.floor).push(...portal.boxes);
    };
    for (const portal of this.portals) {
      const { edge, low, high } = portal;
      if (Math.hypot(edge.x - this.eye.x, edge.z - this.eye.z) > 85) continue;
      this.box.min.set(edge.x - Math.abs(edge.dx) * edge.length / 2 - .12, low, edge.z - Math.abs(edge.dz) * edge.length / 2 - .12);
      this.box.max.set(edge.x + Math.abs(edge.dx) * edge.length / 2 + .12, high, edge.z + Math.abs(edge.dz) * edge.length / 2 + .12);
      const inView = this.frustum.intersectsBox(this.box);
      if (!inView && (!margin || !this.wideFrustum.intersectsBox(this.box))) continue;
      let visible = false, prefetch = false;
      for (const fraction of [.5, .15, .85]) {
        for (const height of [.5, .22, .78]) {
          point.set(edge.x + edge.dx * edge.length * (fraction - .5), low + (high - low) * height,
            edge.z + edge.dz * edge.length * (fraction - .5));
          const onScreen = inView && this.frustum.containsPoint(point);
          if (!onScreen && (!margin || prefetch || !this.wideFrustum.containsPoint(point))) continue;
          if (!this.clear(this.eye, point)) continue;
          if (onScreen) { visible = true; break; }
          prefetch = true;
        }
        if (visible || prefetch && !inView) break;
      }
      if (visible) collect(view, portal);
      if (margin && (visible || prefetch)) collect(peripheral, portal);
    }
    this.peripheral = peripheral;
    return this.view = view;
  }

  taskVisible(task, boxes, peripheral = false) {
    if (!boxes?.some(box => overlapsViewBounds(task.bounds, box))) return false;
    const [x, z, X, Z] = task.bounds, y = task.world.floor.y;
    this.box.min.set(x, y, z); this.box.max.set(X, y + task.world.floor.ceiling, Z);
    return (peripheral ? this.wideFrustum : this.frustum).intersectsBox(this.box);
  }
}
