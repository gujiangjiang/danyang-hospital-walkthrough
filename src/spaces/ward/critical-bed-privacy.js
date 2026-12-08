import { criticalBedCurtain, CRITICAL_CURTAIN_FOOT } from '../../models/fixtures/critical-bed-curtain.js';
import { onObject } from '../../scene/placement/mount-object.js';
import { inPolygon, polygonEdges } from '../../scene/spatial/polygons.js';
import { patientHeadWall } from '../../scene/spatial/wall-mount.js';
import { headwallFacesWindow } from './headwall.js';

// Find the back of the CAD room on a line down the side of the installed bed.
function roomBack(edges, x) {
  let back = -Infinity;
  for (const [[ax, az], [bx, bz]] of edges) {
    if ((ax > x) === (bx > x)) continue;
    const z = az + (bz - az) * (x - ax) / (bx - ax);
    if (z < 0) back = Math.max(back, z);
  }
  return back;
}

function curtainLayout(floor, bed, room, eicu) {
  const { x, z } = bed.position, yaw = bed.rotation.y;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const local = ([px, pz]) => [(px - x) * c - (pz - z) * s, (px - x) * s + (pz - z) * c];
  const edges = polygonEdges(room).map(([a, b]) => [local(a), local(b)]);
  // 建筑15抢救室的东南墙垛回折214 mm。窄侧轨贴墙、帘褶收浅，
  // 让过横梁末端；两条直轨分别收至各自的实体墙面。
  const compact = floor.id === 2;
  const right = eicu ? 1.01 : .95, left = compact ? -.827 : -right;
  const backs = [left, left / 2, 0, right / 2, right].map(at => roomBack(edges, at));
  const nearest = Math.max(...backs);
  const window = headwallFacesWindow(floor, patientHeadWall(floor, x, z, yaw), right - left);
  const rearRail = !compact && (nearest < -1.21 || nearest - Math.min(...backs) > .08 || window);
  const snap = value => Math.round(value * 1000) / 1000;
  if (rearRail) {
    // Freestanding, partly backed or glazed heads still have a line of sight.
    const back = snap(Math.max(-1.155, nearest + .045));
    return { left, right, leftHead: back, rightHead: back, leftEnd: back - .020, rightEnd: back - .020, rearRail, compact };
  }
  const closeAgainstWall = side => {
    const wall = patientHeadWall(floor, x + side * c, z - side * s, yaw);
    // The final short fabric edge meets the wall; the metal rail stops in the room.
    return snap(Math.max(-wall.distance + .002, roomBack(edges, side) - .041));
  };
  return { left, right, leftHead: snap(backs[0] + .05), rightHead: snap(backs.at(-1) + .05),
    leftEnd: closeAgainstWall(left), rightEnd: closeAgainstWall(right), rearRail, compact };
}

export function mountCriticalBedCurtain(rig, floor, bed, pendant) {
  const { x, z } = bed.position, yaw = bed.rotation.y;
  const room = floor.rooms.find(poly => inPolygon(poly, x, z));
  if (!room) throw new Error('抢救床围帘缺少原房间边界：' + bed.name);
  const eicu = pendant.userData.eicuPendant;
  const label = eicu ? `EICU ${String(eicu.number).padStart(2, '0')}` : bed.name;
  const layout = curtainLayout(floor, bed, room, eicu);
  const curtain = criticalBedCurtain(floor.ceiling, layout);
  curtain.name = `${label} · 床旁围帘`;
  curtain.userData.criticalBedCurtain = { rearRail: layout.rearRail, number: eicu?.number ?? bed.userData.patientBed.resusNumber };
  for (const part of curtain.children) if (part.userData.ceilingAttachment) part.name = `${label} · ${part.name}`;
  const parked = curtain.getObjectByName('收拢帘布'), drawn = curtain.getObjectByName('拉合帘布');
  const state = { closed: false };
  const restore = () => {
    for (const [panel, visible] of [[parked, !state.closed], [drawn, state.closed]]) {
      panel.visible = visible;
      // Hidden curtains must not intercept scene rays while parked or drawn.
      panel.traverse(mesh => { if (mesh.isMesh) mesh.layers.mask = visible ? 1 : 0; });
    }
  };
  curtain.userData.control = { state, restore };
  restore();
  onObject(rig.group, curtain, x, 0, z, yaw);

  rig.exhibits.push({
    x: x + Math.sin(yaw) * CRITICAL_CURTAIN_FOOT, z: z + Math.cos(yaw) * CRITICAL_CURTAIN_FOOT,
    type: 'roomControl', range: 1.95, canReach: p => inPolygon(room, p.x, p.z),
    get label() { return state.closed ? '拉开围帘' : '拉合围帘'; },
    activate() { state.closed = !state.closed; restore(); },
  });
}
