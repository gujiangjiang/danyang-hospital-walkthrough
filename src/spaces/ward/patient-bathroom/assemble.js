import * as THREE from 'three';
import layouts from './layout.json';
import { MAT } from '../../../render/materials/palette.js';
import { block, pane } from '../../../render/geometry/mesh-primitives.js';
import { clinicalCollision } from '../../../scene/spatial/mesh-collision.js';
import { cylinder } from '../../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { patientHeadWall } from '../../../scene/spatial/wall-mount.js';
import { handWashBasin } from '../../../models/sanitary/hand-wash-basin.js';
import { addSlottedFloorDrain } from '../../../models/sanitary/floor-drain.js';
import { SEATED_TOILET_SIZE, seatedToilet } from '../../../models/sanitary/seated-toilet.js';
import { toiletGrabRails } from '../../../models/sanitary/toilet-grab-rails.js';
import { wallShower } from '../../../models/sanitary/wall-shower.js';
import { WALL_TILE_DEPTH } from '../../../building/finishes/bathroom-wall-tiles.js';

function tag(item, layout, role) {
  item.name = `${layout.name} · ${role}`;
  item.userData.wardBathroom = { id: layout.id, role };
  return item;
}

function shower(rig, floor, layout) {
  const { drain: [x, z], degrees } = layout.shower, yaw = degrees * Math.PI / 180;
  const wall = patientHeadWall(floor, x, z, yaw);
  const item = tag(wallShower(), layout, '淋浴');
  item.position.set(wall.x + Math.sin(yaw) * .057, 0, wall.z + Math.cos(yaw) * .057);
  item.rotation.y = yaw; rig.group.add(finishEquipment(item)); clinicalCollision(rig.collision, item);
  const trap = tag(new THREE.Group(), layout, '地漏');
  addSlottedFloorDrain(trap, x, z);
  rig.group.add(finishEquipment(trap));
}

function basinAndMirror(rig, floor, layout) {
  const { at: [sourceX, sourceZ], degrees } = layout.basin, yaw = degrees * Math.PI / 180;
  const wall = patientHeadWall(floor, sourceX, sourceZ, yaw);
  if (!Number.isFinite(wall.distance) || wall.distance > .75) throw new Error('病房洗手盆缺少背墙：' + layout.id);
  if (layout.basin.new) {
    // This CAD symbol uses sixteen separate oval strokes, so the general
    // four-curve/drain detector did not find these ten compact hand basins.
    const item = tag(handWashBasin(), layout, '洗手盆'); item.scale.set(.85, 1, .85);
    const offset = WALL_TILE_DEPTH + .227 * .85;
    const x = wall.x + Math.sin(yaw) * offset, z = wall.z + Math.cos(yaw) * offset;
    if (!rig.place(finishEquipment(item), x, z, yaw, [.476, .383])) throw new Error('病房原图洗手盆无法安装：' + layout.id);
  }
  const mirror = tag(new THREE.Group(), layout, '镜子');
  block(mirror, MAT.aluminium, 0, 1.68, 0, .46, .69, .012);
  pane(mirror, MAT.mirror, 0, 1.68, .007, .436, .666);
  const offset = WALL_TILE_DEPTH + .006;
  mirror.position.set(wall.x + Math.sin(yaw) * offset, 0, wall.z + Math.cos(yaw) * offset);
  mirror.rotation.y = yaw; rig.group.add(finishEquipment(mirror));
}

function toilet(rig, floor, layout) {
  if (!layout.toilet) return;
  const [sourceX, sourceZ, degrees] = layout.toilet, yaw = degrees * Math.PI / 180;
  // The lower east bathroom's source toilet touches the M5 approach envelope;
  // move it 260 mm along the same wall, keeping the original door and fixtures.
  const x = sourceX + (layout.toiletOffset?.[0] ?? 0), z = sourceZ + (layout.toiletOffset?.[1] ?? 0);
  const item = tag(seatedToilet(), layout, '坐便器');
  if (!rig.place(item, x, z, yaw, SEATED_TOILET_SIZE)) throw new Error('病房坐便器无法安装：' + layout.id);
  const wall = patientHeadWall(floor, x, z, yaw), back = -wall.distance + WALL_TILE_DEPTH + .008;
  const railOffset = ['304', 'east-lower'].includes(layout.id) ? .28 : .31;
  const rails = tag(toiletGrabRails({ offset: railOffset, back }), layout, '扶手与纸巾架');
  const paper = ['304', '306'].includes(layout.id) ? railOffset : -railOffset;
  block(rails, MAT.plasticWhite, paper, 1.0, back + .035, .12, .13, .06);
  cylinder(rails, MAT.bedSheet, paper, .965, back + .075, .046, .085, 'x');
  rails.position.set(x, 0, z); rails.rotation.y = yaw; rig.group.add(finishEquipment(rails)); clinicalCollision(rig.collision, rails);
}

export function furnishWardBathrooms(rig, floor) {
  if (floor.id !== 3) return;
  for (const layout of layouts) {
    const [x, z] = layout.anchor, bx = layout.basin.at[0], bz = layout.basin.at[1];
    rig.defer(layout.name + ' · 洁具与淋浴', [Math.min(x, bx) - 1, Math.min(z, bz) - 1,
      Math.max(x, bx) + 1, Math.max(z, bz) + 1], rig => {
      toilet(rig, floor, layout); shower(rig, floor, layout); basinAndMirror(rig, floor, layout);
    });
  }
}
