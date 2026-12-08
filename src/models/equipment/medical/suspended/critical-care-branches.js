import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { reusableModel } from '../../../../render/resources.js';
import { gasOutlet, powerOutlet } from '../service-outlets.js';
import { hook } from '../infusion/iv-bag.js';
import { infusionPump } from '../infusion/infusion-pump.js';
import { patientMonitor } from '../monitoring/patient-monitor.js';
import { ventilator } from '../surgery/ventilator.js';

const COLUMN_DEPTH = .196;
const TRAY_Z = .257;
const RIGHT_BOTTOM = 1.06;
const RIGHT_IV_TOP = 2.30;
const IV_CAP_HEIGHT = .030;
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
    cylinder(joint, MAT.plasticGrey, 0, beamLocalY - .017, 0, .065, .040);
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
  const column = new THREE.Group();
  rounded(column, MAT.plasticWhite, columnX, (bottom + columnTop) / 2, 0,
    width, columnTop - bottom, COLUMN_DEPTH, .028);
  for (const y of [bottom + .009, columnTop])
    rounded(column, MAT.plasticDark, columnX, y, 0, width + .016, .038, COLUMN_DEPTH + .016, .015);
  addColumnOutlets(column, columnX, width, side);
  branch.add(component(column, '三面气电接口立柱'));

  if (left) {
    rounded(branch, MAT.plasticGrey, 0, top - .022, 0, .20, .049, .18, .015);
    for (const x of supports)
      rounded(branch, MAT.aluminium, x, 1.576, .099, .015, .856, .014, .004);
    addTray(branch, '输液泵托盘', .032, 1.19, .48, supports, infusionPump());
    const breathing = ventilator({ mount: 'shelf' });
    breathing.scale.setScalar(.90);
    addTray(branch, '呼吸机托盘', .032, 1.61, .48, supports, breathing);
    addSuctionBottle(branch);
    addIvStand(branch, width / 2, .203, 2.20);
  } else {
    rounded(branch, MAT.plasticWhite, 0, top - .039, 0, .478, .091, .190, .025);
    for (const x of [-.231, .231])
      rounded(branch, MAT.plasticDark, x, top - .039, 0, .038, .093, .192, .018);
    rounded(branch, MAT.plasticWhite, supports[0], 1.59, .022, .052, 1.06, .134, .017);
    rounded(branch, MAT.aluminium, supports[0], 1.59, .090, .020, 1.02, .014, .004);
    addTray(branch, '下层置物工作台', 0, 1.13, .47, supports);
    addTray(branch, '中层置物工作台', 0, 1.44, .47, supports);
    const monitor = patientMonitor({ mount: 'shelf' });
    monitor.name = '监护仪';
    monitor.position.y = .21;
    addTray(branch, '监护仪托盘', 0, 1.77, .47, supports, monitor);
    addIvStand(branch, supports[0] - .026, -.267, RIGHT_IV_TOP);
  }
  return finishEquipment(branch);
}

function addColumnOutlets(column, x, width, side) {
  const front = side === -1 ? [1.978, 1.477, 1.37] : [1.956, 1.608, 1.284];
  for (const y of front) {
    const socket = powerOutlet();
    socket.position.set(x, y, COLUMN_DEPTH / 2);
    column.add(socket);
  }
  for (const [kind, y] of [['oxygen', 1.912], ['suction', 1.707], ['air', 1.526]]) {
    const port = gasOutlet(kind);
    port.position.set(x - side * width / 2, y, .026);
    port.rotation.y = -side * Math.PI / 2;
    column.add(port);
  }
  for (const y of [1.916, 1.757, 1.414, 1.244]) {
    const socket = powerOutlet();
    socket.position.set(x + side * width / 2, y, .026);
    socket.rotation.y = side * Math.PI / 2;
    column.add(socket);
  }
}

function addTray(branch, name, x, y, width, supports, device) {
  const tray = new THREE.Group();
  tray.position.set(x, y, TRAY_Z);
  rounded(tray, MAT.plasticWhite, 0, -.017, 0, width, .034, .346, .013);
  rounded(tray, MAT.aluminium, 0, -.020, .157, width - .070, .024, .030, .008);
  for (const side of [-1, 1]) {
    rounded(tray, MAT.plasticGrey, side * (width / 2 - .012), 0, -.012, .018, .015, .258, .005);
    rounded(tray, MAT.plasticDark, side * (width / 2 - .025), -.015, .148, .062, .041, .057, .013);
  }
  for (const at of supports) {
    rounded(tray, MAT.plasticGrey, at - x, -.034, -.166, .043, .101, .061, .010);
    rounded(tray, MAT.aluminium, at - x, -.040, -.109, .044, .034, .144, .009);
  }
  branch.add(component(tray, name, 'pendantTray'));
  if (device) tray.add(finishEquipment(device));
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
