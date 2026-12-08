import * as THREE from 'three';
import { addCurtainRail, curtainRailEdge } from './curtain-rail.js';
import { addCurtainPanel } from './curtain-panel.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { reusableModel } from '../../render/resources.js';

const line = (x1, z1, x2, z2) => new THREE.LineCurve(new THREE.Vector2(x1, z1), new THREE.Vector2(x2, z2));

export const CRITICAL_CURTAIN_FOOT = 1.38;

export function criticalBedCurtain(ceiling, layout) {
  const { left, right, leftHead, rightHead, leftEnd, rightEnd, rearRail, compact } = layout;
  const root = new THREE.Group();
  const bend = .81, reach = CRITICAL_CURTAIN_FOOT - bend, middle = (right + left) / 2;
  const path = (backLeft, backRight) => {
    const curve = new THREE.CurvePath();
    curve.add(line(right, backRight, right, bend));
    curve.add(new THREE.EllipseCurve(middle, bend, (right - left) / 2, reach, 0, Math.PI));
    curve.add(line(left, bend, left, backLeft));
    return curve;
  };
  const key = [ceiling, left, right, leftHead, rightHead, compact].join(':');
  root.add(reusableModel('critical-bed-curtain-rail:' + key, () => {
    const rail = new THREE.Group();
    rail.name = '双直边床尾弧形帘轨';
    rail.userData.ceilingAttachment = 'curtain';
    const route = path(leftHead, rightHead);
    addCurtainRail(rail, ceiling, {
      edge: offset => curtainRailEdge(route, offset),
      stops: [[right, rightHead], [left, leftHead]],
      supports: [[left, leftHead + .11], [right, rightHead + .11], [left, .38], [right, .38], [middle, CRITICAL_CURTAIN_FOOT]],
      width: compact ? .036 : .054, plate: compact ? .038 : .072,
    });
    return finishEquipment(rail);
  }));

  // Two panels advance from opposite sides and overlap at the foot when closed.
  const fabric = { opaque: true, floorGap: .105, foldDepth: compact ? .008 : .033, extendedFoldDepth: compact ? .006 : .022 };
  const closedPath = path(leftEnd, rightEnd), length = closedPath.getLength();
  const [bendStart, bendEnd] = closedPath.getCurveLengths();
  const seam = (bendStart + bendEnd) / 2;
  const rightStop = rightHead - rightEnd, leftStop = length - (leftHead - leftEnd);
  const panels = [
    addCurtainPanel(root, closedPath, ceiling, { ...fabric, pleats: Math.ceil(seam / .18),
      gathered: [rightStop + .07, rightStop + .47], extended: [0, seam + .045], runnerRange: [rightStop + .035, seam + .045] }),
    addCurtainPanel(root, closedPath, ceiling, { ...fabric, pleats: Math.ceil((length - seam) / .18),
      gathered: [leftStop - .47, leftStop - .07], extended: [seam - .045, length], runnerRange: [seam - .045, leftStop - .035] }),
  ];

  if (rearRail) {
    // A separate, short guide spans the space behind the headboard.
    root.add(reusableModel('critical-bed-curtain-rear:' + key, () => {
      const back = new THREE.Group();
      back.name = '床头补帘直轨'; back.userData.ceilingAttachment = 'curtain';
      const backStart = left + .042, backEnd = right - .042;
      const bridge = line(backStart, leftHead, backEnd, rightHead);
      addCurtainRail(back, ceiling, { edge: offset => curtainRailEdge(bridge, offset),
        stops: [[backStart, leftHead, Math.PI / 2], [backEnd, rightHead, Math.PI / 2]],
        supports: [[left + .22, leftHead], [right - .22, rightHead]] });
      return finishEquipment(back);
    }));
    const rear = line(left - .019, leftHead, right + .019, rightHead);
    panels.push(addCurtainPanel(root, rear, ceiling, { ...fabric, foldDepth: .012, extendedFoldDepth: .010,
      pleats: 10, gathered: [.079, .409], runnerRange: [.068, rear.getLength() - .068] }));
  }
  root.userData.drawCurtain = amount => { for (const panel of panels) panel(amount); };
  return root;
}
