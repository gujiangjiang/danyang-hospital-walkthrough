import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { put, box } from '../../render/geometry/model-parts.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { reusableModel } from '../../render/resources.js';
import { addCurtainRail, curtainRailEdge, CURTAIN_RAIL_DROP } from './curtain-rail.js';
import { addCurtainPanel } from './curtain-panel.js';

const line = (x1, z1, x2, z2) => new THREE.LineCurve(new THREE.Vector2(x1, z1), new THREE.Vector2(x2, z2));

export function curtainTrack(len = 3.2, { y = 2.6, retracted = .63, bottom = .12, opaque = false, returnLength = 0 } = {}) {
  const g = new THREE.Group();
  g.name = '床旁帘轨'; g.userData.ceilingAttachment = 'curtain';
  const end = len / 2, ceiling = y + .12;
  let path, channelBottom;
  if (returnLength > 0) {
    const radius = .105;
    path = new THREE.CurvePath();
    path.add(line(-end, 0, end - radius, 0));
    path.add(new THREE.EllipseCurve(end - radius, -radius, radius, radius, Math.PI / 2, 0, true));
    path.add(line(end, -radius, end, -returnLength));
    addCurtainRail(g, ceiling, { edge: offset => curtainRailEdge(path, offset),
      stops: [[-end, 0, Math.PI / 2], [end, -returnLength]],
      supports: [[-end + .13, 0], [end - radius, 0], [end, -returnLength + .13]] });
    channelBottom = ceiling - CURTAIN_RAIL_DROP;
  } else {
    put(g, box(len, .035, .045, MAT.aluminium), 0, y, 0);
    path = line(-end, 0, end, 0);
    channelBottom = y - .0175;
  }
  if (!returnLength) for (const s of [-1, 1]) put(g, box(.026, .20, .024, MAT.aluminium), s * (len / 2 - .13), y + .104, 0);
  const length = path.getLength(), start = .055;
  const width = (retracted === 0 ? .26 : 1 - retracted) * (len - .10);
  g.userData.drawCurtain = addCurtainPanel(g, path, ceiling, { channelBottom, opaque, floorGap: bottom,
    gathered: [start, start + width], extended: [start, length - .045],
    pleats: Math.max(4, Math.ceil(length / .18)), foldDepth: .030, extendedFoldDepth: .023 });
  if (retracted === 0) {
    g.userData.curtainInitiallyClosed = true;
    g.userData.drawCurtain(1);
  }
  return g;
}

export const WARD_CURTAIN_BUNDLE = { width: .088, length: .74 };

function safeTravel(path, distance, end, length, clear) {
  // Find the usable section next to the gathered fabric, without jumping over an obstruction.
  const point = new THREE.Vector2(), steps = Math.ceil(Math.abs(end - distance) / .025);
  let safe = distance;
  for (let i = 1; i <= steps; i++) {
    const at = THREE.MathUtils.lerp(distance, end, i / steps);
    path.getPoint(at / length, point);
    if (!clear(point.x, point.y)) break;
    safe = at;
  }
  return safe;
}

export function wardCurtainTrack(ceiling, side, halfWidth, gatherAt, canExtend) {
  const start = -.94, bend = .83, reach = .46, x = side * halfWidth;
  const path = new THREE.CurvePath();
  path.add(line(x, start, x, bend));
  path.add(new THREE.EllipseCurve(0, bend, halfWidth, reach, side > 0 ? 0 : Math.PI, side > 0 ? Math.PI : 0, side < 0));
  const rail = reusableModel(`ward-curtain-rail:${ceiling}:${side}:${halfWidth}`, () => {
    const group = new THREE.Group();
    group.userData.ceilingAttachment = 'curtain';
    const arc = (a, offset = 0) => [side * (halfWidth + offset) * Math.cos(a), bend + (reach + offset) * Math.sin(a)];
    const edge = offset => [[side * (halfWidth + offset), start],
      ...Array.from({ length: 49 }, (_, i) => arc(i * Math.PI / 48, offset))];
    addCurtainRail(group, ceiling, { edge, stops: [[x, start], arc(Math.PI)],
      supports: [[x, -.82], [x, .49], arc(Math.PI / 2), arc(Math.PI - .19)] });
    return finishEquipment(group);
  });

  const length = path.getLength(), centre = gatherAt - start;
  const gathered = [centre - WARD_CURTAIN_BUNDLE.length / 2, centre + WARD_CURTAIN_BUNDLE.length / 2];
  const extended = [safeTravel(path, gathered[0], .045, length, canExtend),
    safeTravel(path, gathered[1], length - .035, length, canExtend)];
  rail.userData.drawCurtain = addCurtainPanel(rail, path, ceiling, { gathered, extended,
    pleats: Math.ceil((extended[1] - extended[0]) / .18), foldDepth: WARD_CURTAIN_BUNDLE.width / 2, extendedFoldDepth: .027 });
  return rail;
}
