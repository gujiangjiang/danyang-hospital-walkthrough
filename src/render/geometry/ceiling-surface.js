import { surface } from './mesh-primitives.js';

export function ceilingSurface(group, polygon, y, material, grid, angle = 0) {
  const mesh = surface(group, polygon, y, material, grid?.[2], true);
  const geometry = mesh.geometry;
  if (grid) {
    // All faces in the same space use this origin, including cut tiles at
    // the perimeter. The rectangular fittings use the very same grid units.
    const [u, v, module] = grid, c = Math.cos(angle), s = Math.sin(angle);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const x = uv.getX(i), z = -uv.getY(i);
      uv.setXY(i, x * c + z * s - u / module, x * s - z * c + v / module);
    }
  }
  // Keep the normal spatial batching/culling for room planes and fittings.
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const x = (min.x + max.x) / 2, z = (min.z + max.z) / 2;
  geometry.translate(-x, 0, -z);
  mesh.position.set(x, 0, z);
  return mesh;
}
