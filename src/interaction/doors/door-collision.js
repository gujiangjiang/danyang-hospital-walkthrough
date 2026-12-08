import { rectangle } from '../../scene/spatial/polygons.js';

export function registerDoorCollision({ collision, edge, width, depth, medicalSize, medicalSlide, door }) {
  if (medicalSize) {
    const { direction, face } = medicalSlide;
    const normal = face * (depth / 2 + medicalSize.standoff);
    const halfTravel = direction * medicalSize.travel / 2;
    // Reserve the swept area in the spatial index, then check the actual
    // moving panel. A limited opening must not make the remaining leaf walkable.
    collision.add([rectangle(edge.x + edge.dx * halfTravel - edge.dz * normal,
      edge.z + edge.dz * halfTravel + edge.dx * normal,
      medicalSize.leafWidth + medicalSize.travel, .078, edge.yaw)], (x, z, radius) => {
      const progress = door.open * door.open * (3 - 2 * door.open);
      const along = (x - edge.x) * edge.dx + (z - edge.z) * edge.dz - direction * medicalSize.travel * progress;
      const across = -(x - edge.x) * edge.dz + (z - edge.z) * edge.dx - normal;
      const dx = Math.max(0, Math.abs(along) - medicalSize.leafWidth / 2);
      const dz = Math.max(0, Math.abs(across) - .039);
      return dx * dx + dz * dz <= radius * radius;
    });
  } else collision.add([rectangle(edge.x, edge.z, width, .078, edge.yaw)], () => door.open < .78);
}
