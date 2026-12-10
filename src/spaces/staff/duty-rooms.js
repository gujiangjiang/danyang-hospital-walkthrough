import { desk as deskModel } from '../../models/furniture/desks/office-desk.js';
import { computer as computerModel } from '../../models/equipment/office/computer.js';
import { sideChair } from '../../models/furniture/seating/side-chair.js';
import { staffWardrobe } from '../../models/furniture/storage/staff-wardrobe.js';
import { cabinet as cabinetModel } from '../../models/furniture/storage/cabinet.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { dutyBed } from '../../models/furniture/beds/staff-duty-bed.js';
import { onObject } from '../../scene/placement/mount-object.js';
import { W, E } from '../../scene/spatial/headings.js';

const WARDROBE_HEIGHT = 2.20;

function furnishDutyDesk(rig, name, x, z, yaw, width, label = '床尾电脑桌') {
  const desk = deskModel({ w: width, d: .56, drawers: false });
  desk.name = `${name} · ${label}`;
  onObject(desk, computerModel({ scale: .84 }), 0, .7525, -.09);
  rig.place(finishEquipment(desk), x, z, yaw, [width, .56]);
  const chair = finishEquipment(sideChair());
  chair.name = `${name} · 电脑椅`;
  // The seat tucks under the leg-free centre of the desk; its back stays outside the worktop.
  rig.place(chair, x + Math.sin(yaw) * .325, z + Math.cos(yaw) * .325,
    yaw + Math.PI, [.46, .46], false);
}

export function furnishResuscitationRestRoom(rig) {
  const name = '医务人员休息室';
  // 建筑14 FF-活动家具11638–11652 / 11694–11708: both beds have their heads
  // at the east wall. The original FM乙1221 door stays between them.
  for (const [side, z] of [['北床', 8.66], ['南床', 11.196]]) {
    const bed = dutyBed(.884, 1.99);
    bed.name = `${name} · ${side}`;
    rig.place(bed, 32.82, z, E, [.884, 1.99]);
  }

  // The south bed's CAD workstation abuts its foot. A compact desk leaves
  // room for a hanging wardrobe on the solid wall south of the M1023 entrance.
  furnishDutyDesk(rig, name, 31.34, 11.334, Math.PI, .94);
  const wardrobe = finishEquipment(staffWardrobe(1.12, WARDROBE_HEIGHT, .58));
  wardrobe.name = `${name} · 西墙衣柜`;
  rig.place(wardrobe, 29.994, 11.04, W, [1.12, .58]);
}

export function furnishReviewedDutyRoom(rig, layout) {
  const { name, id } = layout;
  for (const [index, [x, z, degrees, width, length = 1.99]] of layout.beds.entries()) {
    const bed = dutyBed(width, length);
    bed.name = `${name} · 值班床 ${index + 1}`;
    bed.userData.reviewedDuty = { id, role: 'bed' };
    rig.place(bed, x, z, degrees * Math.PI / 180, [width, length]);
  }
  if (layout.desk) {
    const [x, z, degrees, width] = layout.desk;
    furnishDutyDesk(rig, name, x, z, degrees * Math.PI / 180, width);
  }
  if (layout.bedside) {
    const [x, z, degrees, width, depth] = layout.bedside;
    const item = finishEquipment(cabinetModel({ w: width, d: depth, h: .58, doors: 1 }));
    item.name = `${name} · 床边小柜`;
    item.userData.reviewedDuty = { id, role: 'bedside' };
    rig.place(item, x, z, degrees * Math.PI / 180, [width, depth]);
  }
  const [x, z, degrees, width, depth, height = WARDROBE_HEIGHT] = layout.wardrobe;
  const cabinet = finishEquipment(staffWardrobe(width, height, depth));
  cabinet.name = `${name} · 实墙衣柜`;
  cabinet.userData.reviewedDuty = { id, role: 'wardrobe' };
  rig.place(cabinet, x, z, degrees * Math.PI / 180, [width, depth]);
}

export function furnishEmergencyDutyRoom(rig) {
  const name = '急诊值班室';
  // 建筑15 FF-活动家具11105–11328: two beds along each side, with the
  // northern heads facing north and the southern heads facing south. Inset
  // their CAD centres by about 30 mm to clear the finished wall faces.
  for (const [side, x] of [['西侧', 44.570], ['东侧', 47.128]]) {
    for (const [row, z, yaw] of [['北床', 19.289, 0], ['南床', 21.289, Math.PI]]) {
      const bed = dutyBed(.884, 1.99);
      bed.name = `${name} · 值班木床 · ${side}${row}`;
      rig.place(bed, x, z, yaw, [.884, 1.99]);
    }
  }

  // FF-活动家具13300–13309: two separate 400 × 500 mm cupboards on the
  // entrance's east wall, ahead of the beds and away from the south window.
  for (const [index, z] of [17.680, 18.080].entries()) {
    const cabinet = finishEquipment(staffWardrobe(.39, 1.85, .50));
    cabinet.name = `${name} · 入口窄柜 ${index + 1}`;
    rig.place(cabinet, 47.300, z, E, [.39, .50]);
  }

  // 工艺清河…$0$fur11819–11946: one workstation at the south end of the
  // central aisle. Keep the top clear of the column's z=22.248 finish and
  // the chair on the accessible aisle side, below the existing inner window.
  furnishDutyDesk(rig, name, 45.849, 21.940, Math.PI, 1.14, '电脑桌');
}

export function furnishEastEmergencyDutyRoom(rig) {
  const name = '东侧急诊值班室';
  // 建筑15 FF-活动家具11510–11567 / 11595–11706：两列各两床，
  // 床头朝相反方向。东列避让斜窗，斜列沿西南实墙留出完成面净空。
  for (const [side, x, z, yaw, length] of [
    ['东墙北床', 59.136, 12.888, 0, 1.94],
    ['东墙南床', 59.136, 14.839, Math.PI, 1.94],
    ['斜墙西北床', 56.035, 15.057, Math.PI / 4, 1.99],
    ['斜墙东南床', 57.466, 16.492, -3 * Math.PI / 4, 1.99],
  ]) {
    const bed = dutyBed(.884, length);
    bed.name = `${name} · ${side}`;
    rig.place(bed, x, z, yaw, [.884, length]);
  }

  // 工艺清河…$0$fur7224–7351 / 16932–17059：两台电脑各用一张桌，
  // 一张沿入口后的斜边，一张平行于 UPS 南墙，桌面从墙线退让椅背。
  furnishDutyDesk(rig, name, 56.319, 12.099, -3 * Math.PI / 4, 1.14, '斜墙电脑桌');
  furnishDutyDesk(rig, name, 57.935, 12.483, Math.PI, 1.14, '北墙电脑桌');
}

export function furnishClinicDutyRooms(rig, floor) {
  for (const { name, bed: [x, z, heading], bedSize = [.884, 2.02], wardrobe } of floor.staffRooms) {
    rig.defer(name, [x - 3, z - 3, x + 3, z + 3], rig => {
    const yaw = heading * Math.PI / 180;
    const rest = dutyBed(...bedSize);
    rest.name = `${name} · 值班床`;
    rig.place(rest, x, z, yaw, bedSize);

    // Place a complete rectangular bank on the solid end away from the door.
    // The ECG bank fits beside its column; trauma uses a uniform 420 mm depth
    // against the wall return rather than trimming only the door-side end.
    for (const [left, right, back, depth] of wardrobe) {
      const width = right - left;
      const cabinet = staffWardrobe(width, WARDROBE_HEIGHT, depth);
      cabinet.name = `${name} · 床尾衣柜`;
      const cx = (left + right) / 2;
      const cz = back - Math.cos(yaw) * depth / 2;
      rig.place(cabinet, cx, cz, yaw + Math.PI, [width, depth], false);
    }
    });
  }
}
