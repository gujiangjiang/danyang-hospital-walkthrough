import { roundStool } from '../../models/furniture/seating/round-stool.js';
import { desk as deskModel } from '../../models/furniture/desks/office-desk.js';
import { computer as computerModel } from '../../models/equipment/office/computer.js';
import { officeChair } from '../../models/furniture/seating/office-chair.js';
import { gynecologyBed } from '../../models/equipment/medical/beds/gynecology-bed.js';
import { medCart } from '../../models/equipment/medical/carts/medical-cart.js';
import { ecgMachine } from '../../models/equipment/medical/monitoring/ecg-machine.js';
import { examBed } from '../../models/equipment/medical/beds/exam-bed.js';
import { dentalChair } from '../../models/equipment/medical/exam/dental-chair.js';
import { lensmeter } from '../../models/equipment/medical/exam/lensmeter.js';
import { slitLamp } from '../../models/equipment/medical/exam/slit-lamp.js';
import { autorefractor } from '../../models/equipment/medical/exam/autorefractor.js';
import { clinicalExamChair } from '../../models/equipment/medical/exam/clinical-exam-chair.js';
import { entScope } from '../../models/equipment/medical/exam/ent-scope.js';
import { ultrasound } from '../../models/equipment/medical/imaging/ultrasound.js';
import { sinkUnit } from '../../models/sanitary/sink-unit.js';
import { eyeChart } from '../../models/signage/eye-chart.js';
import { curtainTrack } from '../../models/fixtures/privacy-curtain-track.js';
import { dutyBed } from '../../models/furniture/beds/staff-duty-bed.js';
import { placePhone, placePrinter } from '../../scene/placement/office-devices.js';
import { registerCurtainControl } from '../../interaction/actions/curtain-control.js';

const EAST = Math.PI / 2, WEST = -EAST, NORTH = Math.PI, SOUTH = 0;

// Place output on the return, with the front facing the operator's clear side.
// The dental return is too small for an A4 printer: use its opposite main-top end.
const printerPositions = {
  急诊妇科: [[3.68, 8.895, SOUTH]], 心电图室: [[1.726, 12.48, EAST]],
  急诊口腔科: [[3.83, 15.60, SOUTH, 'main']], 胸痛卒中: [[2.15, 18.995, SOUTH]],
  急诊眼科: [[3.005, 25.16, NORTH]], 急诊耳鼻喉科: [[3.005, 27.33, SOUTH]],
  清创室: [[1.035, 30.269, SOUTH]], 急诊创伤科: [[2.475, 35.215, NORTH]],
  急诊综合科: [[1.096, 35.803, SOUTH], [3.395, 35.803, SOUTH]],
  超声科: [[14.41, 12.002, NORTH]],
};

const phonePositions = {
  急诊妇科: [[4.055, 8.895, SOUTH, 'return']], 心电图室: [[2.13, 12.30, SOUTH]],
  急诊口腔科: [[4.30, 15.61, SOUTH]], 胸痛卒中: [[2.51, 18.995, SOUTH, 'return']],
  急诊眼科: [[2.48, 25.93, NORTH]], 急诊耳鼻喉科: [[2.52, 26.56, SOUTH]],
  清创室: [[.34, 31.29, EAST]], 急诊创伤科: [[3.20, 35.18, WEST]],
  急诊综合科: [[1.45, 35.803, SOUTH, 'return']],
  超声科: [[14.82, 12.002, NORTH, 'return']],
};

// 建筑14 calibrated metres. Keep the drawn worktops, chairs, equipment side
// and doorway relationships. Where the plan shows a straight workstation,
// extend its available end into a short return for the consultation preview.
// Align each screen with its chair across the worktop; retain its depth.
const clinics = {
  急诊妇科: {
    // 00家具 5046–5047, J-家具 18134–18242.
    desks: [{ top: [4.149, 8.700, 4.847, 10.190], turn: [3.247, 8.700, 4.149, 9.089],
      yaw: WEST, computer: [4.59, 9.57], seat: [3.75, 9.57] }],
    fixtures: [
      // Turn the examination end away from the doctor's desk: head north,
      // foot south. Leave the south aisle clear of the CAD washbasin.
      ['截石位检查床', gynecologyBed, 2.03, 9.64, SOUTH, 1.14, 1.91],
      ['妇科检查设备车', medCart, 5.25, 8.99, SOUTH, .60, .46],
      ['就诊圆凳', roundStool, 5.10, 9.98, SOUTH, .35, .35],
    ],
    // One sheet follows the south return and rounds onto the entrance-facing
    // side. Keep the aisle outside the continuous track and closed fabric.
    curtains: [[2.135, 10.60, SOUTH, 1.45, 0, true, '床旁隐私帘', 1.93]],
    opaqueCurtains: true,
  },
  心电图室: {
    // P-家具 18328–18483, 18659–18674: PC, ECG cart and the north-wall bed.
    desks: [{ top: [1.944, 11.998, 3.141, 12.691], turn: [1.508, 11.998, 1.944, 12.969],
      yaw: SOUTH, computer: [2.55, 12.23], seat: [2.55, 13.02] }],
    fixtures: [
      ['心电图机', ecgMachine, 3.520, 12.315, SOUTH, .55, .50],
      ['心电图检查床', () => examBed({ width: .60, length: 1.80 }), 4.242, 12.899, SOUTH, .60, 1.80],
    ],
    curtain: [4.835, 13.27, WEST, 2.54],
  },
  急诊口腔科: {
    // North counter and basin (0:13271–13285); chair axis FF-活动家具 12314.
    // The CAD counter is straight: add its short return at the east end so
    // the treatment chair can sit farther north with a clear aisle behind it.
    desks: [{ top: [3.39, 15.33, 5.586, 15.883], turn: [5.146, 15.883, 5.586, 16.260],
      yaw: SOUTH, computer: [4.824, 15.543], seat: [4.824, 16.191] }],
    fixtures: [
      // Reserve the whole unit, including the tray, hoses, bowl and lamp arm.
      // The south edge stays north of 17.64, outside the 0.80 m staff aisle.
      ['口腔综合治疗椅', dentalChair, 3.50, 16.80, WEST, 1.68, 2.04],
      ['清洗台', () => sinkUnit({ mirror: false, width: 1.55 }), 2.443, 15.591, SOUTH, 1.55, .52],
      // Spare seat behind the south entrance leaf, outside its swing and the
      // main aisle. Keep its complete footprint clear of both adjacent walls.
      ['诊疗圆凳', roundStool, 5.66, 18.29, SOUTH, .35, .35],
    ],
  },
  胸痛卒中: {
    // 00家具 19481–19482 and 4710–4711, left-facing pod and screened couch.
    desks: [{ top: [2.608, 18.800, 3.306, 20.290], turn: [1.706, 18.800, 2.608, 19.190],
      yaw: WEST, computer: [3.095, 19.677], seat: [2.23, 19.677] }],
    fixtures: [
      ['检查床', () => examBed({ width: .60, length: 1.80 }), 4.544, 19.701, SOUTH, .60, 1.80],
      ['就诊圆凳', roundStool, 2.948, 20.674, SOUTH, .35, .35],
    ],
    curtain: [4.116, 19.75, WEST, 1.83],
  },
  急诊眼科: {
    // FF-活动家具 19410; layer 0: 5220 / 5247, stepped bench and instrument chair.
    desks: [{ top: [1.499, 25.561, 2.659, 26.154], turn: [2.659, 24.922, 3.349, 26.154],
      yaw: NORTH, computer: [2.055, 25.93], seat: [2.055, 25.214],
      instrument: ['测光仪（焦度计）', lensmeter, 3.10, 25.70] }],
    fixtures: [
      ['裂隙灯显微镜', slitLamp, 3.86, 25.714, NORTH, .54, .55],
      ['电脑验光仪', autorefractor, 5.497, 25.746, NORTH, .54, .55],
      ['眼科检查椅', clinicalExamChair, 4.822, 25.604, NORTH, .79, 1.06],
      ['检查圆凳', roundStool, 4.10, 24.858, SOUTH, .35, .35],
    ],
    wallItems: [['E字视力表', eyeChart, 3.85, 1.62, 22.82, SOUTH, .60]],
  },
  急诊耳鼻喉科: {
    // FF-活动家具 5583; layer 0: 5431 / 5458, mirrored bench and treatment chair.
    desks: [{ top: [1.499, 26.348, 2.659, 26.941], turn: [2.659, 26.348, 3.349, 27.580],
      yaw: SOUTH, computer: [2.055, 26.568], seat: [2.055, 27.282] }],
    fixtures: [
      ['电子喉镜检查工作站', entScope, 3.892, 26.714, SOUTH, .70, .54],
      ['耳鼻喉科检查椅', clinicalExamChair, 4.822, 26.895, SOUTH, .79, 1.06],
      ['检查圆凳', roundStool, 4.126, 27.44, SOUTH, .35, .35],
    ],
  },
  清创室: {
    // ICU病床 4849：西侧诊桌。手术床、无影灯、器械柜和推车由清创室单独装配。
    desks: [{ top: [.155, 30.060, .704, 31.407], turn: [.704, 30.060, 1.367, 30.478],
      yaw: EAST, computer: [.342, 30.908], seat: [1.055, 30.908] }],
  },
  急诊创伤科: {
    // 00家具 5004–5005, south-wall return and west-facing PC.
    desks: [{ top: [2.925, 33.922, 3.624, 35.413], turn: [2.024, 35.018, 2.925, 35.413],
      yaw: WEST, computer: [3.423, 34.54], seat: [2.54, 34.54] }],
    // Keep the north passage between the basin and desk free all the way
    // to the staff-room door; the patient sits on the east side of the desk.
    fixtures: [['就诊圆凳', roundStool, 4.35, 33.60, SOUTH, .35, .35]],
  },
  急诊综合科: {
    // 00家具 4728–4729 / 4770–4771: two separate mirrored L-shaped desks.
    desks: [
      { top: [1.545, 35.606, 2.246, 37.101], turn: [.648, 35.606, 1.545, 36.000],
        yaw: WEST, computer: [2.061, 36.484], seat: [1.214, 36.484] },
      { top: [2.249, 35.606, 2.946, 37.101], turn: [2.946, 35.606, 3.844, 36.000],
        yaw: EAST, computer: [2.43, 36.487], seat: [3.264, 36.487] },
    ],
    fixtures: [
      ['检查床', () => examBed({ width: .60, length: 1.80 }), 2.661, 39.086, EAST, .60, 1.80],
      ['就诊圆凳', roundStool, 1.886, 37.48, SOUTH, .35, .35],
      ['就诊圆凳', roundStool, 2.610, 37.48, SOUTH, .35, .35],
    ],
  },
  超声科: {
    // P-家具 18838–18842 / 18981, 18983–19174: west-wall desk, cart and main bed.
    desks: [{ top: [13.142, 10.990, 13.830, 12.191], turn: [13.830, 11.813, 14.981, 12.191],
      yaw: EAST, computer: [13.385, 11.51], seat: [14.143, 11.51] }],
    fixtures: [
      ['超声诊断仪', ultrasound, 13.53, 10.584, EAST, .55, .68],
      ['超声检查床', () => examBed({ width: .60, length: 1.80 }), 14.049, 9.891, EAST, .60, 1.80],
      ['值班床', () => dutyBed(.82, 1.99), 16.02, 11.87, WEST, .82, 1.99],
    ],
    curtains: [
      [14.287, 9.331, SOUTH, 2.24],
      [16.0, 10.89, SOUTH, 2.14, 0, true, '值班区北侧围帘'],
      // The south side is enclosed by the room's solid wall at z=12.39.
      // The west return stops below z=11.71, leaving an 0.82 m opening
      // from the workstation aisle to the long side of the rest bed.
      [14.97, 12.005, WEST, .59, 0, true, '值班区床尾围帘'],
    ],
  },
};

function deskPart([left, north, right, south], yaw, worktop = true) {
  const x = (left + right) / 2, z = (north + south) / 2;
  const w = right - left, d = south - north;
  const size = Math.abs(Math.sin(yaw)) > .5 ? [d, w] : [w, d];
  return { x, z, size, model: deskModel({ w: size[0], d: size[1], drawers: false, worktop }) };
}

function onDesk(desk, item, x, z, yaw) {
  const dx = x - desk.x, dz = z - desk.z;
  item.position.set(dx * Math.cos(yaw) - dz * Math.sin(yaw), .753,
    dx * Math.sin(yaw) + dz * Math.cos(yaw));
  desk.model.add(item);
}

function installWorkstation(place, name, { top, turn, yaw, computer, seat, instrument }, index) {
  const desk = deskPart(top, yaw), wing = deskPart(turn, yaw, false);
  desk.model.name = `${name} · L形诊桌`;
  wing.model.name = `${name} · 诊桌回折`;
  const pc = computerModel({ scale: .84 });
  pc.name = `${name} · 电脑`;
  onDesk(desk, pc, ...computer, yaw);
  const [px, pz, printerYaw, surface] = printerPositions[name][index];
  const support = surface === 'main' ? desk : wing;
  const printer = placePrinter(support.model, `clinic-${name}-${index + 1}`, 0, .753, 0,
    printerYaw - yaw, 1, surface === 'main' ? 'opposite-end' : 'return');
  onDesk(support, printer, px, pz, yaw);
  if (index === 0) {
    const [tx, tz, phoneYaw, phoneSurface] = phonePositions[name][0];
    const phoneSupport = phoneSurface === 'return' ? wing : desk;
    const phone = placePhone(phoneSupport.model, `clinic-${name}-1`, 0, .753, 0, phoneYaw - yaw);
    onDesk(phoneSupport, phone, tx, tz, yaw);
  }
  if (instrument) {
    const [label, create, x, z] = instrument;
    const device = create();
    device.name = `${name} · ${label}`;
    onDesk(wing, device, x, z, yaw);
  }
  // CAD wall-backed worktops meet at their edges; reserve each rectangle, not
  // the bounding box of the L (which would fill the open chair/leg space).
  place(desk.model, desk.x, desk.z, yaw, desk.size, false);
  place(wing.model, wing.x, wing.z, yaw, wing.size, false);
  const chair = officeChair();
  chair.name = `${name} · 工位椅`;
  chair.scale.set(.84, 1, .84);
  place(chair, ...seat, yaw + Math.PI, [.54, .55]);
}

export function furnishClinics(rig, floor) {
  const furnished = new Set();
  if (floor.id !== 1) return furnished;
  for (const [name, { desks, fixtures = [], wallItems = [], curtain, curtains = curtain ? [curtain] : [], opaqueCurtains = false }] of Object.entries(clinics)) {
    rig.defer(name, [0, Math.min(...desks.map(d => d.top[1])) - 2, name === '超声科' ? 18 : 6,
      Math.max(...desks.map(d => d.top[3])) + 3], room => {
    const { group, place, signs } = room;
    for (const [index, desk] of desks.entries()) installWorkstation(place, name, desk, index);
    for (const [label, create, x, z, yaw, width, depth] of fixtures) {
      const item = create();
      item.name = `${name} · ${label}`;
      place(item, x, z, yaw, [width, depth]);
    }
    for (const [label, create, x, y, z, yaw, width] of wallItems) {
      const item = create();
      item.name = `${name} · ${label}`;
      signs.mounted(item, x, y, z, yaw, width);
    }
    for (const [x, z, yaw, length, retracted = .76, opaque = opaqueCurtains, label = '床旁隐私帘', returnLength = 0] of curtains) {
      const rail = curtainTrack(length, { y: floor.ceiling - .12, retracted, opaque, returnLength });
      rail.name = `${name} · ${label}`;
      if (label.startsWith('值班区')) rail.userData.restCurtain = { opaque, length, bottom: .12, retracted };
      rail.position.set(x, 0, z);
      rail.rotation.y = yaw;
      group.add(rail);
      registerCurtainControl(room, floor, rail, { handle: returnLength ? [length / 2, 0] : [0, 0] });
    }
    });
    if (name !== '清创室') furnished.add(name);
  }
  return furnished;
}
