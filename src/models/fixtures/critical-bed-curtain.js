import * as THREE from 'three';
import { addCurtainRail, curtainRailEdge } from './curtain-rail.js';
import { addCurtainPanel } from './curtain-panel.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { reusableModel } from '../../render/resources.js';

const line = (x1, z1, x2, z2) => new THREE.LineCurve(new THREE.Vector2(x1, z1), new THREE.Vector2(x2, z2));

export const CRITICAL_CURTAIN_FOOT = 1.38;

export function criticalBedCurtain(ceiling, layout) {
  const { left, right, leftHead, rightHead, leftEnd, rightEnd, compact } = layout;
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

  // One sheet gathers at the right head end and travels around the foot to the left.
  const fabricPath = path(leftEnd, rightEnd), length = fabricPath.getLength();
  const rightStop = rightHead - rightEnd, leftStop = length - (leftHead - leftEnd);
  root.userData.drawCurtain = addCurtainPanel(root, fabricPath, ceiling, {
    opaque: true, floorGap: .105, foldDepth: compact ? .008 : .033, extendedFoldDepth: compact ? .006 : .022,
    pleats: Math.ceil(length / .18), gathered: [rightStop + .07, rightStop + .82],
    runnerRange: [rightStop + .035, leftStop - .035],
  });
  return root;
}
