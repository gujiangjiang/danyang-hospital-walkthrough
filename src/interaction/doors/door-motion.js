import * as THREE from 'three';

export function createDoorMotion({ edge, width, sliding, leaves, swing, collision, label }) {
  const clearance = sliding ? .55 : Math.min(1.9, Math.max(...leaves.map(leaf => leaf.doorWidth)) + .23);
  return {
    x: edge.x, z: edge.z, type: 'door', targetHeight: 1.29, range: 1.8, open: 0, target: 0, hold: 0,
    controls: [], collision, label,
    activate() { this.hold = 3.5; },
    canReach(pos) {
      for (const t of [.25, .5, .75, .93]) {
        if (!collision.clear(THREE.MathUtils.lerp(pos.x, this.x, t),
          THREE.MathUtils.lerp(pos.z, this.z, t), .035, false)) return false;
      }
      return true;
    },
    update(dt, pos, mode) {
      for (const control of this.controls) control.update(dt, pos);
      const dx = pos ? pos.x - this.x : Infinity;
      const dz = pos ? pos.z - this.z : Infinity;
      const across = pos ? Math.abs(-dx * edge.dz + dz * edge.dx) : Infinity;
      const along = pos ? Math.abs(dx * edge.dx + dz * edge.dz) : Infinity;
      const leavingRoom = along < width / 2 + .33 && across < clearance;
      const approaches = mode === 'auto' && along < width / 2 + .31 && across < (sliding ? 1.95 : 1.50)
        && this.canReach(pos);
      this.hold = approaches ? Math.max(.65, this.hold) : Math.max(0, this.hold - dt);
      this.target = this.hold > 0 || (leavingRoom && this.open > 0) ? 1 : 0;
      if (this.open === this.target) return;
      const diff = this.target - this.open;
      const speed = this.target ? (sliding ? 2.9 : 2.6) : 1.75;
      this.open += Math.sign(diff) * Math.min(Math.abs(diff), dt * speed);
      const t = this.open * this.open * (3 - 2 * this.open);
      for (const { pivot, s, travel, from } of leaves) {
        if (sliding) pivot.position.x = from + s * travel * t;
        else pivot.rotation.y = s * swing * 1.49 * t;
      }
    },
  };
}
