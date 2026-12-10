import { wallShower } from '../../models/sanitary/wall-shower.js';
import { WALL_TILE_DEPTH } from '../../building/finishes/bathroom-wall-tiles.js';
import { clinicalCollision } from '../../scene/spatial/mesh-collision.js';
import { polygonEdges, span } from '../../scene/spatial/polygons.js';

export function installWallShower(rig, floor, name, [x, z], yaw, { partition = false, parent = rig.group } = {}) {
  // The window body is excluded even if there is masonry below its sill.
  // The valve, rail and soap tray need the same solid backing at all heights.
  const solids = partition ? floor.partitions : [...floor.walls, ...floor.columns];
  let mount;
  for (const polygon of solids) for (const [a, b] of polygonEdges(polygon)) {
    const edge = span(a, b);
    if (Math.cos(edge.yaw - yaw) < .998) continue;
    const along = (x - a[0]) * edge.dx + (z - a[1]) * edge.dz;
    if (along < .28 || along > edge.length - .28) continue;
    const distance = (x - a[0]) * -edge.dz + (z - a[1]) * edge.dx;
    if (distance <= 0 || distance > .85 || mount && distance >= mount.distance) continue;
    const inset = distance - (partition ? 0 : WALL_TILE_DEPTH);
    mount = { x: x + edge.dz * inset, z: z - edge.dx * inset, yaw: edge.yaw, distance };
  }
  if (!mount) throw new Error('淋浴缺少可固定的实体墙面或隔板：' + name);
  const item = wallShower();
  item.name = name;
  item.position.set(mount.x, 0, mount.z); item.rotation.y = mount.yaw;
  item.userData.showerMount = partition ? 'partition' : 'wall';
  parent.add(item);
  clinicalCollision(rig.collision, item);
  return item;
}
