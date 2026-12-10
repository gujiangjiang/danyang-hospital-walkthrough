import { desk as deskModel } from '../../models/furniture/desks/office-desk.js';
import { computer as computerModel } from '../../models/equipment/office/computer.js';
import { officeChair } from '../../models/furniture/seating/office-chair.js';
import { roundStool } from '../../models/furniture/seating/round-stool.js';
import { examBed } from '../../models/equipment/medical/beds/exam-bed.js';
import { curtainTrack } from '../../models/fixtures/privacy-curtain-track.js';
import { placePhone, placePrinter } from '../../scene/placement/office-devices.js';
import { W, TURN } from '../../scene/spatial/headings.js';
import { onObject } from '../../scene/placement/mount-object.js';
import { registerCurtainControl } from '../../interaction/actions/curtain-control.js';

export function furnishPediatrics(rig, floor) {
  const { group, place } = rig;
  // 建筑15 00家具 17269–17284：靠北墙的横向检查床及床侧帘轨。
  const exam = examBed({ width: .597, length: 1.80 });
  exam.name = '急诊儿科 · 检查床';
  place(exam, 2.377, 18.987, W, [.597, 1.80]);
  const railHeight = floor.ceiling - .12;
  const curtain = onObject(group, curtainTrack(1.90, { y: railHeight, retracted: .70, returnLength: .698 }), 2.428, 0, 19.380);
  registerCurtainControl(rig, floor, curtain);

  // 00家具 17185–17266：南墙前两组镜像 L 形诊桌，座椅与电脑朝向各自工位。
  const deskZ = 21.851, chairZ = 21.707;
  for (const [x, side, chairX] of [[1.848, -1, 1.096], [2.547, 1, 3.309]]) {
    const yaw = side * TURN;
    const desk = deskModel({ w: 1.50, d: .695, drawers: false });
    desk.name = '急诊儿科 · 诊桌';
    const computer = computerModel({ scale: .84 });
    computer.name = '急诊儿科 · 电脑';
    onObject(desk, computer, side * (deskZ - chairZ), .755, -.145);
    if (side < 0) placePhone(desk, 'pediatrics-west', side * .60, .755, -.10);
    place(desk, x, deskZ, yaw, [1.50, .695]);

    const returnTop = deskModel({ w: .902, d: .400, drawers: false, worktop: false });
    returnTop.name = '急诊儿科 · 诊桌侧台';
    placePrinter(returnTop, `pediatrics-${side < 0 ? 'west' : 'east'}`, 0, .753, 0, 0, 1, 'return');
    place(returnTop, x + side * .80, 22.400, Math.PI, [.902, .400]);

    const chair = officeChair();
    chair.name = '急诊儿科 · 工位椅';
    chair.scale.set(.88, 1, .88);
    place(chair, chairX, chairZ, yaw + Math.PI, [.55, .57]);
  }
  for (const x of [1.839, 2.563]) {
    const stool = roundStool();
    stool.name = '急诊儿科 · 圆凳';
    place(stool, x, 20.716, 0, [.35, .35]);
  }
}
