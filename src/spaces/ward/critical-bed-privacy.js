import { criticalBedCurtain, CRITICAL_CURTAIN_FOOT } from '../../models/fixtures/critical-bed-curtain.js';
import { onObject } from '../../scene/placement/mount-object.js';
import { inPolygon, polygonEdges } from '../../scene/spatial/polygons.js';
import { patientHeadWall } from '../../scene/spatial/wall-mount.js';
import { registerCurtainControl } from '../../interaction/actions/curtain-control.js';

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
  const snap = value => Math.round(value * 1000) / 1000;
  const sideEnds = side => {
    const back = roomBack(edges, side);
    const wall = patientHeadWall(floor, x + side * c, z - side * s, yaw);
    // Each side ends independently at its wall return or beside the headboard.
    return [snap(Math.max(-1.155, back + .05)), snap(Math.max(-1.175, -wall.distance + .002, back - .041))];
  };
  const [leftHead, leftEnd] = sideEnds(left), [rightHead, rightEnd] = sideEnds(right);
  return { left, right, leftHead, rightHead, leftEnd, rightEnd, compact };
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
  curtain.userData.criticalBedCurtain = { number: eicu?.number ?? bed.userData.patientBed.resusNumber };
  for (const part of curtain.children) if (part.userData.ceilingAttachment) part.name = `${label} · ${part.name}`;
  onObject(rig.group, curtain, x, 0, z, yaw);
  registerCurtainControl(rig, floor, curtain, { handle: [0, CRITICAL_CURTAIN_FOOT] });
}
