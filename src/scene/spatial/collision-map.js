import { inPolygon, boundaryDistanceSq } from './polygons.js';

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
