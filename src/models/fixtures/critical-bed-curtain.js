import * as THREE from 'three';
import { addCurtainRail, curtainRailEdge } from './curtain-rail.js';
import { addCurtainPanel } from './curtain-panel.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { reusableModel } from '../../render/resources.js';

const line = (x1, z1, x2, z2) => new THREE.LineCurve(new THREE.Vector2(x1, z1), new THREE.Vector2(x2, z2));

export const CRITICAL_CURTAIN_FOOT = 1.38;

export function criticalBedCurtain(ceiling, layout) {
  const { left, right, leftHead, rightHead, leftEnd, rightEnd, rearRail, compact } = layout;
  const key = [ceiling, left, right, leftHead, rightHead, leftEnd, rightEnd, rearRail, compact].join(':');
  return reusableModel('critical-bed-curtain:' + key, () => {
    const root = new THREE.Group(), rail = new THREE.Group(), parked = new THREE.Group(), drawn = new THREE.Group();
    rail.name = '双直边床尾弧形帘轨';
    rail.userData.ceilingAttachment = 'curtain';
    parked.name = '收拢帘布'; drawn.name = '拉合帘布';

    const bend = .81, reach = CRITICAL_CURTAIN_FOOT - bend, middle = (right + left) / 2;
    const path = (backLeft, backRight) => {
      const curve = new THREE.CurvePath();
      curve.add(line(right, backRight, right, bend));
      curve.add(new THREE.EllipseCurve(middle, bend, (right - left) / 2, reach, 0, Math.PI));
      curve.add(line(left, bend, left, backLeft));
      return curve;
    };
    const route = path(leftHead, rightHead);
    addCurtainRail(rail, ceiling, {
      edge: offset => curtainRailEdge(route, offset),
      stops: [[right, rightHead], [left, leftHead]],
      supports: [[left, leftHead + .11], [right, rightHead + .11], [left, .38], [right, .38], [middle, CRITICAL_CURTAIN_FOOT]],
      width: compact ? .036 : .054, plate: compact ? .038 : .072,
    });

    const fabric = { opaque: true, floorGap: .105, foldDepth: compact ? .008 : .033 };
    addCurtainPanel(parked, line(right, rightHead + .07, right, rightHead + .47), ceiling, { ...fabric, pleats: 5 });
    addCurtainPanel(parked, line(left, leftHead + .07, left, leftHead + .47), ceiling, { ...fabric, pleats: 5 });
    const closedPath = path(leftEnd, rightEnd);
    addCurtainPanel(drawn, closedPath, ceiling, { ...fabric, pleats: Math.ceil(closedPath.getLength() / .18), runnerInset: .071 });

    if (rearRail) {
      // Freestanding beds need the rear panel as well. The U remains intact;
      // a separate, short straight guide spans the space behind the headboard.
      const back = new THREE.Group();
      back.name = '床头补帘直轨'; back.userData.ceilingAttachment = 'curtain';
      const backStart = left + .042, backEnd = right - .042;
      const bridge = line(backStart, leftHead, backEnd, rightHead);
      addCurtainRail(back, ceiling, { edge: offset => curtainRailEdge(bridge, offset),
        stops: [[backStart, leftHead, Math.PI / 2], [backEnd, rightHead, Math.PI / 2]],
        supports: [[left + .22, leftHead], [right - .22, rightHead]] });
      // The lapped rear fabric has shallow folds so it stays behind the bed.
      const rear = { ...fabric, foldDepth: .012 };
      addCurtainPanel(parked, line(left + .06, leftHead, left + .39, leftHead), ceiling, { ...rear, pleats: 4 });
      addCurtainPanel(drawn, line(left - .019, leftHead, right + .019, rightHead), ceiling,
        { ...rear, pleats: 10, runnerInset: .068 });
      root.add(finishEquipment(back));
    }
    root.add(finishEquipment(rail), finishEquipment(parked), finishEquipment(drawn));
    return root;
  });
}
