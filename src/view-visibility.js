import * as THREE from 'three';
import { inPolygon, polygonEdges, rectangle, span } from './geometry.js';
import { windowProfile } from './window-assemblies.js';

const bounds = polygon => {
  const ring = polygon[0];
  return [Math.min(...ring.map(p => p[0])), Math.min(...ring.map(p => p[1])),
    Math.max(...ring.map(p => p[0])), Math.max(...ring.map(p => p[1]))];
};
export const overlapsViewBounds = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];

// Portal visibility is independent of streamed meshes: unloaded rooms must
// still be discoverable. Windows stay transparent; wall piers, window sills,
// heads and slabs block rays on their actual storey, including across floors.
export class WindowVisibility {
  constructor(worlds) {
    this.solids = []; this.slabs = []; this.portals = [];
    const solid = (polygon, low, high) => this.solids.push({ polygon, edges: polygonEdges(polygon), bounds: bounds(polygon), low, high });
    for (const { floor } of worlds) {
      const base = floor.y;
      for (const polygon of [...floor.walls, ...floor.columns]) solid(polygon, base, base + 4.21);
      for (const polygon of floor.structureSlab ?? floor.slab) this.slabs.push({ polygon, y: base });
      for (const polygon of floor.terraceRoofs ?? []) this.slabs.push({ polygon, y: base + 4.5 });
      const add = (opening, low, high, edge, depth) => {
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
        add(window, profile.low, profile.high, profile.body, profile.depth);
      }
      for (const door of floor.doors) add(door, 0, door.height ?? 2.3, span(door.a, door.b), door.depth || .18);
    }
    this.frustum = new THREE.Frustum(); this.matrix = new THREE.Matrix4();
    this.eye = new THREE.Vector3(); this.box = new THREE.Box3();
  }

  clear(eye, target) {
    const dx = target.x - eye.x, dz = target.z - eye.z, dy = target.y - eye.y;
    for (const slab of this.slabs) {
      if (Math.abs(dy) < 1e-8) continue;
      const t = (slab.y - eye.y) / dy;
      if (t > .001 && t < .999 && inPolygon(slab.polygon, eye.x + dx * t, eye.z + dz * t)) return false;
    }
    for (const solid of this.solids) {
      let low = .001, high = .999;
      if (Math.abs(dy) < 1e-8) { if (eye.y <= solid.low || eye.y >= solid.high) continue; }
      else {
        const a = (solid.low - eye.y) / dy, b = (solid.high - eye.y) / dy;
        low = Math.max(low, Math.min(a, b)); high = Math.min(high, Math.max(a, b));
        if (low >= high) continue;
      }
      const x = eye.x + dx * low, z = eye.z + dz * low;
      const X = eye.x + dx * high, Z = eye.z + dz * high, box = solid.bounds;
      if (Math.max(x, X) < box[0] || Math.min(x, X) > box[2] || Math.max(z, Z) < box[1] || Math.min(z, Z) > box[3]) continue;
      if (inPolygon(solid.polygon, x, z) || inPolygon(solid.polygon, X, Z)) return false;
      for (const [a, b] of solid.edges) {
        const ex = b[0] - a[0], ez = b[1] - a[1], cross = dx * ez - dz * ex;
        if (Math.abs(cross) < 1e-9) continue;
        const ax = a[0] - eye.x, az = a[1] - eye.z;
        const t = (ax * ez - az * ex) / cross, u = (ax * dz - az * dx) / cross;
        if (t > low && t < high && u >= 0 && u <= 1) return false;
      }
    }
    return true;
  }

  select(camera) {
    camera.updateMatrixWorld(true);
    camera.getWorldPosition(this.eye);
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const result = new Map(), point = new THREE.Vector3();
    for (const portal of this.portals) {
      const { edge, low, high } = portal;
      if (Math.hypot(edge.x - this.eye.x, edge.z - this.eye.z) > 85) continue;
      this.box.min.set(edge.x - Math.abs(edge.dx) * edge.length / 2 - .12, low, edge.z - Math.abs(edge.dz) * edge.length / 2 - .12);
      this.box.max.set(edge.x + Math.abs(edge.dx) * edge.length / 2 + .12, high, edge.z + Math.abs(edge.dz) * edge.length / 2 + .12);
      if (!this.frustum.intersectsBox(this.box)) continue;
      let visible = false;
      for (const fraction of [.5, .15, .85]) {
        for (const height of [.5, .22, .78]) {
          point.set(edge.x + edge.dx * edge.length * (fraction - .5), low + (high - low) * height,
            edge.z + edge.dz * edge.length * (fraction - .5));
          if (this.frustum.containsPoint(point) && this.clear(this.eye, point)) { visible = true; break; }
        }
        if (visible) break;
      }
      if (!visible) continue;
      if (!result.has(portal.floor)) result.set(portal.floor, []);
      result.get(portal.floor).push(...portal.boxes);
    }
    return result;
  }

  taskVisible(task, boxes) {
    if (!boxes?.some(box => overlapsViewBounds(task.bounds, box))) return false;
    const [x, z, X, Z] = task.bounds, y = task.world.floor.y;
    this.box.min.set(x, y, z); this.box.max.set(X, y + task.world.floor.ceiling, Z);
    return this.frustum.intersectsBox(this.box);
  }
}
