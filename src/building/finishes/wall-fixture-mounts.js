// Shared by equipment installation and wall-sign clearance, so late-added
// cabinets cannot cover posters that were already mounted on the same wall.
const HALF = Math.PI / 2;
const mounts = {
  1: [[33.95, 16.578, Math.PI], [48.858, 27, -HALF]],
  2: [[31.20, 9.10, HALF], [40.0, 16.578, Math.PI]],
  3: [[35.60, 14.41, 0], [6.0, 19.55, HALF]],
};

export function fireCabinetMounts(floor) {
  return mounts[floor].map(([x, z, yaw]) => ({
    x: x + Math.sin(yaw) * .06, z: z + Math.cos(yaw) * .06, yaw,
    width: .84, height: 1.16, y: 1.38,
  }));
}
