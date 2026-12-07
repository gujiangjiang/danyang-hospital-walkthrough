import * as THREE from 'three';
import layouts from './ward-bathrooms.json';
import { MAT } from './materials.js';
import { block, inPolygon, onSpan, pane, polygonEdges, span } from './geometry.js';
import { clinicalCollision, cylinder, finishEquipment, tube } from './clinical-models.js';
import { patientHeadWall } from './bed-layout.js';
import { handWashBasin, seatedToilet } from './props.js';

function tag(item, layout, role) {
  item.name = `${layout.name} · ${role}`;
  item.userData.wardBathroom = { id: layout.id, role };
  return item;
}

function shower(rig, floor, layout) {
  const { drain: [x, z], degrees } = layout.shower, yaw = degrees * Math.PI / 180;
  const wall = patientHeadWall(floor, x, z, yaw);
  const item = tag(new THREE.Group(), layout, '淋浴');
  cylinder(item, MAT.chrome, 0, 1.16, .012, .045, .025, 'z');
  tube(item, [[0, 1.16, .025], [0, 1.98, .025]], .012, MAT.chrome);
  tube(item, [[0, 1.98, .025], [0, 2.10, .13], [0, 2.10, .28]], .012, MAT.chrome);
  const head = cylinder(item, MAT.chrome, 0, 2.075, .28, .080, .022); head.rotation.x = .22;
  tube(item, [[.03, 1.16, .03], [.13, .76, .07], [.20, 1.30, .025]], .008, MAT.chrome);
  block(item, MAT.corian, -.14, 1.10, .075, .14, .023, .13);
  item.position.set(wall.x + Math.sin(yaw) * .057, 0, wall.z + Math.cos(yaw) * .057);
  item.rotation.y = yaw; rig.group.add(finishEquipment(item)); clinicalCollision(rig.collision, item);
  const trap = tag(new THREE.Group(), layout, '地漏');
  block(trap, MAT.steel, x, .013, z, .12, .018, .12);
  for (let i = 0; i < 5; i++) block(trap, MAT.darkMetal, x - .04 + i * .02, .023, z, .008, .002, .085);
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
    const offset = .053 + .218 * .85;
    const x = wall.x + Math.sin(yaw) * offset, z = wall.z + Math.cos(yaw) * offset;
    if (!rig.place(finishEquipment(item), x, z, yaw, [.476, .383])) throw new Error('病房原图洗手盆无法安装：' + layout.id);
  }
  const mirror = tag(new THREE.Group(), layout, '镜子');
  block(mirror, MAT.aluminium, 0, 1.68, 0, .46, .69, .012);
  pane(mirror, MAT.mirror, 0, 1.68, .007, .436, .666);
  mirror.position.set(wall.x + Math.sin(yaw) * .052, 0, wall.z + Math.cos(yaw) * .052);
  mirror.rotation.y = yaw; rig.group.add(finishEquipment(mirror));
}

function toilet(rig, floor, layout) {
  if (!layout.toilet) return;
  const [sourceX, sourceZ, degrees] = layout.toilet, yaw = degrees * Math.PI / 180;
  // The lower east bathroom's source toilet touches the M5 approach envelope;
  // move it 260 mm along the same wall, keeping the original door and fixtures.
  const x = sourceX + (layout.toiletOffset?.[0] ?? 0), z = sourceZ + (layout.toiletOffset?.[1] ?? 0);
  const item = tag(seatedToilet(), layout, '坐便器');
  if (!rig.place(finishEquipment(item), x, z, yaw, [.43, .70])) throw new Error('病房坐便器无法安装：' + layout.id);
  const wall = patientHeadWall(floor, x, z, yaw), back = -wall.distance + .055;
  const rails = tag(new THREE.Group(), layout, '扶手与纸巾架');
  const railOffset = ['304', 'east-lower'].includes(layout.id) ? .28 : .31;
  for (const side of [-1, 1]) {
    tube(rails, [[side * railOffset, .72, back], [side * railOffset, .72, .20], [side * railOffset, .63, .20]], .014, MAT.chrome);
    cylinder(rails, MAT.chrome, side * railOffset, .72, back, .033, .016, 'z');
  }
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

// Tile the existing room faces only. Split at the actual door/window jambs;
// walls, collision, openings and the source CAD geometry stay shared.
export function furnishBathroomFinishes(rig, floor) {
  const seen = new Set();
  for (const room of floor.districts) {
    if (!room.poly || seen.has(room.poly) || !(room.kind === 'wc' || room.wardBathroomAnte || room.restroomAnte
      || room.sourceLabel === '盥洗间' || room.name.includes('更衣室卫生间'))) continue;
    seen.add(room.poly);
    const points = room.poly[0], xs = points.map(p => p[0]), zs = points.map(p => p[1]);
    rig.defer(room.name + ' · 墙砖', [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], rig => {
      const root = new THREE.Group(); root.name = room.name + ' · 防水墙砖';
      root.userData.bathroomFinish = { name: room.name, poly: room.poly, floor: floor.id, panels: 0, windowPanels: 0, runs: [] };
      for (const [a, b] of polygonEdges(room.poly)) {
        const edge = span(a, b); if (edge.length < .06) continue;
        let nx = -edge.dz, nz = edge.dx;
        if (!inPolygon(room.poly, edge.x + nx * .025, edge.z + nz * .025)) { nx = -nx; nz = -nz; }
        const project = p => (p[0] - a[0]) * edge.dx + (p[1] - a[1]) * edge.dz;
        const near = opening => {
          const other = span(opening.a, opening.b);
          return Math.abs(edge.dx * other.dx + edge.dz * other.dz) > .98
            && Math.abs((other.x - edge.x) * nx + (other.z - edge.z) * nz) < opening.depth / 2 + .08;
        };
        const openings = [...floor.doors.map(d => ({ ...d, door: true })), ...floor.windows].filter(near);
        const cuts = [0, edge.length];
        for (const opening of openings) for (const t of [Math.min(project(opening.a), project(opening.b)) - .05,
          Math.max(project(opening.a), project(opening.b)) + .05]) if (t > 0 && t < edge.length) cuts.push(t);
        cuts.sort((a, b) => a - b);
        for (let i = 0; i + 1 < cuts.length; i++) {
          const low = cuts[i], high = cuts[i + 1], t = (low + high) / 2;
          if (high - low < .012) continue;
          const x = a[0] + edge.dx * t, z = a[1] + edge.dz * t;
          const covering = openings.filter(o => t >= Math.min(project(o.a), project(o.b)) - .05
            && t <= Math.max(project(o.a), project(o.b)) + .05);
          if (covering.some(o => o.door)) continue;
          const window = covering.find(o => !o.door);
          if (!window && ![...floor.walls, ...floor.columns].some(poly => inPolygon(poly, x - nx * .055, z - nz * .055))) continue;
          const top = window ? Math.min(.84, window.low ?? .84) : 2.40;
          if (top < .10) continue;
          const strip = { x: x + nx * .008, z: z + nz * .008, length: high - low - .002, yaw: edge.yaw, dx: edge.dx, dz: edge.dz };
          onSpan(root, MAT.wallTile, strip, .025, top, .012);
          root.userData.bathroomFinish.runs.push({ x: strip.x, z: strip.z, width: strip.length, yaw: strip.yaw, top });
          root.userData.bathroomFinish.panels++;
          if (window) root.userData.bathroomFinish.windowPanels++;
        }
      }
      rig.group.add(finishEquipment(root));
    });
  }
}
