import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { reusableModel } from '../../../../render/resources.js';
import { gasOutlet } from '../service-outlets.js';
import { pendantServiceColumn, pendantTray } from './bedside-pendant-parts.js';
import { hook } from '../infusion/iv-bag.js';
import { infusionPump } from '../infusion/infusion-pump.js';
import { patientMonitor } from '../monitoring/patient-monitor.js';
import { ventilator } from '../surgery/ventilator.js';

const RIGHT_BOTTOM = 1.06;
const RIGHT_IV_TOP = 2.30;
const IV_CAP_HEIGHT = .030;
export const BRANCH_JOINT_RADIUS = .065;
const LEFT = { side: -1, top: 2.06, columnX: 0, width: .222, supports: [-.072, .072] };
const RIGHT = { side: 1, top: 2.18, columnX: .145, width: .158, supports: [-.170, .145] };

// Branches are oriented as seen from the foot of the bed (+Z).
export function addCriticalCareBranches(beam, beamBottom, beamZ, leftX, rightX) {
  // Under the lower 2F/3F resuscitation beams, keep the hooks clear while
  // preserving the clearance under the bottom platforms and above the bed.
  const tallest = RIGHT_IV_TOP + IV_CAP_HEIGHT / 2;
  const scale = Math.min(1, (beamBottom - .035 - RIGHT_BOTTOM) / (tallest - RIGHT_BOTTOM));
  const offsetY = RIGHT_BOTTOM * (1 - scale);
  const beamLocalY = (beamBottom - offsetY) / scale;
  for (const [config, x] of [[LEFT, leftX], [RIGHT, rightX]]) {
    const branch = reusableModel(`critical-care-branch:${config.side}`, () => buildBranch(config));
    const joint = new THREE.Group(), top = config.top, height = beamLocalY - top + .012;
    cylinder(joint, MAT.plasticWhite, 0, top + height / 2, 0, .039, height);
    cylinder(joint, MAT.plasticDark, 0, top + .009, 0, .055, .029);
    cylinder(joint, MAT.plasticGrey, 0, beamLocalY - .017, 0, BRANCH_JOINT_RADIUS, .040);
    branch.add(component(joint, '分支吊臂转接座'));
    branch.scale.setScalar(scale);
    branch.position.set(x, offsetY, beamZ);
    beam.add(branch);
  }
}

function buildBranch({ side, top, columnX, width, supports }) {
  const branch = new THREE.Group(), left = side === -1;
  branch.name = left ? '左侧分支吊臂' : '右侧分支吊臂';
  branch.userData.criticalCareBranch = left ? 'left' : 'right';
  const bottom = left ? 1.11 : RIGHT_BOTTOM;
  const columnTop = left ? top - .04 : 2.11;
  const column = pendantServiceColumn({ side, width, bottom, top: columnTop,
    frontSockets: left ? [1.978, 1.477, 1.37] : [1.956, 1.608, 1.284] });
  column.position.x = columnX;
  branch.add(column);

  if (left) {
    rounded(branch, MAT.plasticGrey, 0, top - .022, 0, .20, .049, .18, .015);
    for (const x of supports)
      rounded(branch, MAT.aluminium, x, 1.576, .099, .015, .856, .014, .004);
    const breathing = ventilator({ mount: 'shelf' });
    breathing.scale.setScalar(.90);
    const tray = { x: .032, width: .48, supports };
    branch.add(pendantTray('输液泵托盘', { ...tray, y: 1.19, device: infusionPump() }),
      pendantTray('呼吸机托盘', { ...tray, y: 1.61, device: breathing }));
    addSuctionBottle(branch);
    addIvStand(branch, width / 2, .203, 2.20);
  } else {
    rounded(branch, MAT.plasticWhite, 0, top - .039, 0, .478, .091, .190, .025);
    for (const x of [-.231, .231])
      rounded(branch, MAT.plasticDark, x, top - .039, 0, .038, .093, .192, .018);
    rounded(branch, MAT.plasticWhite, supports[0], 1.59, .022, .052, 1.06, .134, .017);
    rounded(branch, MAT.aluminium, supports[0], 1.59, .090, .020, 1.02, .014, .004);
    const tray = { width: .47, supports };
    const monitor = patientMonitor({ mount: 'shelf' });
    monitor.name = '监护仪';
    monitor.position.y = .21;
    branch.add(pendantTray('下层置物工作台', { ...tray, y: 1.13 }),
      pendantTray('中层置物工作台', { ...tray, y: 1.44 }),
      pendantTray('监护仪托盘', { ...tray, y: 1.77, device: monitor }));
    addIvStand(branch, supports[0] - .026, -.267, RIGHT_IV_TOP);
  }
  return finishEquipment(branch);
}

function addIvStand(branch, mountX, poleX, top) {
  const iv = new THREE.Group(), z = -.035;
  iv.position.set(poleX, 0, z);
  iv.userData.ivStand = { mounted: true, hooks: 2, height: top };
  const shaftBottom = 1.29, collar = 1.79;
  cylinder(iv, MAT.steel, 0, (shaftBottom + collar) / 2, 0, .012, collar - shaftBottom);
  cylinder(iv, MAT.chrome, 0, (top + collar) / 2, 0, .009, top - collar);
  cylinder(iv, MAT.plasticDark, 0, collar, 0, .017, .043);
  cylinder(iv, MAT.plasticDark, 0, top, 0, .019, IV_CAP_HEIGHT);
  for (const y of [1.40, 1.88]) {
    const span = mountX - poleX;
    rounded(iv, MAT.aluminium, span / 2, y, 0, Math.abs(span) + .024, .031, .037, .008);
    cylinder(iv, MAT.plasticWhite, 0, y, 0, .021, .038);
    cylinder(iv, MAT.plasticDark, 0, y, .026, .009, .019, 'z', 12);
  }
  for (const angle of [0, Math.PI]) hook(iv, angle, top, .131);
  branch.add(component(iv, '侧装双钩输液架'));
}

function addSuctionBottle(branch) {
  const bottle = new THREE.Group(), x = -.166, z = -.051;
  cylinder(bottle, MAT.glassFrost, x, 1.458, z, .043, .145);
  cylinder(bottle, MAT.blueAccent, x, 1.535, z, .046, .024);
  rounded(bottle, MAT.aluminium, -.124, 1.405, z, .075, .033, .059, .010);
  tube(bottle, [[x, 1.547, z], [x, 1.606, z], [-.149, 1.647, z], [-.123, 1.647, z]], .005);
  const port = gasOutlet('suction');
  port.position.set(-LEFT.width / 2, 1.647, z);
  port.rotation.y = -Math.PI / 2;
  bottle.add(port);
  branch.add(component(bottle, '负压吸引瓶与连接管'));
}
