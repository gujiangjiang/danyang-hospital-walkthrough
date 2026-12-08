import * as THREE from 'three';
import { MAT } from './render/materials/palette.js';
import { finish } from './render/materials/finishes.js';
import { sign } from './models/signage/framed-sign.js';
import { block, pane, surface } from './render/geometry/mesh-primitives.js';
import { inPolygon, rectangle, span } from './scene/spatial/polygons.js';
import { blocksOpening, openingClearances } from './scene/spatial/opening-clearance.js';
import { desk as deskModel } from './models/furniture/desks/office-desk.js';
import { computer as computerModel } from './models/equipment/office/computer.js';
import { officeChair } from './models/furniture/seating/office-chair.js';
import { sideChair } from './models/furniture/seating/side-chair.js';
import { staffWardrobe } from './models/furniture/storage/staff-wardrobe.js';
import { cabinet as cabinetModel } from './models/furniture/storage/cabinet.js';
import { roundStool } from './models/furniture/seating/round-stool.js';
import { benchRow, benchRowSize } from './waiting-benches.js';
import { wallClock } from './wall-clocks.js';
import { instrumentWorkCabinet } from './models/furniture/storage/instrument-work-cabinet.js';
import { shelving } from './models/furniture/storage/shelving.js';
import { seatedToilet } from './models/sanitary/seated-toilet.js';
import { ivPole } from './infusion-furniture.js';
import { examBed } from './models/equipment/medical/beds/exam-bed.js';
import { wheelchair } from './models/equipment/medical/mobility/wheelchair.js';
import { medCart } from './models/equipment/medical/carts/medical-cart.js';
import { stretcher } from './models/equipment/medical/beds/stretcher.js';
import { supplyTrolley } from './models/equipment/medical/carts/supply-trolley.js';
import { hospitalBed } from './models/equipment/medical/beds/hospital-bed.js';
import { oxygenPanel } from './models/equipment/medical/suspended/oxygen-panel.js';
import { resuscitationPendant } from './models/equipment/medical/suspended/resuscitation-pendant.js';
import { curtainTrack } from './models/fixtures/privacy-curtain-track.js';
import { handWashBasin } from './models/sanitary/hand-wash-basin.js';
import { scrubStation as scrubSink } from './scrub-stations.js';
import { vanityBank } from './models/sanitary/vanity-bank.js';
import { poster } from './models/signage/educational-poster.js';
import { hospitalLogo } from './models/signage/hospital-emblem.js';
import { tvDisplay } from './models/displays/information-tv.js';
import { selfKiosk } from './models/equipment/office/self-service-kiosk.js';
import { plant } from './models/fixtures/potted-plant.js';
import { sanitizerStand } from './models/fixtures/sanitizer-stand.js';
import { waterDispenser } from './models/fixtures/water-dispenser.js';
import { linenTrolley } from './models/furniture/trolleys/linen-trolley.js';
import { sinkUnit } from './models/sanitary/sink-unit.js';
import { urinal } from './models/sanitary/urinal.js';
import { squatToilet } from './models/sanitary/squat-toilet.js';
import { fireCabinet } from './models/fixtures/fire-cabinet.js';
import { binPair } from './models/fixtures/waste-bin-pair.js';
import { furnishClinics } from './clinics.js';
import { RESTROOMS, fixtureSize } from './restrooms.js';
import { fireCabinetMounts } from './wall-fixtures.js';
import { furnishPharmacy } from './pharmacy.js';
import { furnishLaboratory } from './laboratory.js';
import { furnishInpatientLobby } from './lobby-fittings.js';
import { areaGateSigns } from './wayfinding.js';
import { furnishDsa } from './dsa.js';
import { furnishCt } from './ct-room.js';
import { contrastConsole } from './contrast-injector.js';
import { furnishRadiography } from './radiography.js';
import { furnishOperatingRoom } from './operating-room.js';
import { clinicalCollision } from './scene/spatial/mesh-collision.js';
import { finishEquipment } from './render/geometry/finish-model.js';
import { rounded } from './render/geometry/component-primitives.js';
import { furnishMeetingRoom } from './meeting-room.js';
import { furnishInfusion } from './infusion-layout.js';
import { furnishWardHandrails } from './ward-handrails.js';
import { dressNurseStation, furnishNurseStation } from './spaces/nursing-stations/assemble.js';
import { eicuPendant } from './eicu-pendant.js';
import { furnishServiceShafts } from './service-shafts.js';
import dutyLayouts from './duty-room-layouts.json';
import { furnishEquipmentRooms } from './equipment-rooms.js';
import { dutyBed } from './staff-furniture.js';
import { furnishPrivateRestrooms } from './private-restrooms.js';
import officeLayouts from './office-layouts.json';
import { furnishOffices } from './offices.js';
import { furnishEicuRestroom } from './eicu-restroom.js';
import { furnishServiceRooms, serviceRoomLayout } from './service-rooms.js';
import { furnishImagingReading, imagingReadingLayout } from './imaging-reading.js';
import { placePhone, placePrinter } from './office-devices.js';
import { furnishGastricLavage } from './gastric-lavage.js';
import { furnishDsaSupportRooms } from './dsa-support-rooms.js';
import { furnishSurgicalRecovery } from './recovery-room.js';
import { furnishChangingRooms } from './changing-rooms.js';
import { patientHeadWall } from './bed-layout.js';
import { furnishChangingBathrooms } from './changing-bathrooms.js';
import { triageCounter } from './triage-counter.js';
import { furnishGuideCounter } from './guide-counter.js';
import { furnishWardCorridorDisplays } from './ward-displays.js';
import { WARD_ROOMS } from './ward-layout.js';
import { headwallFacesWindow, mountBedHeadwall, mountWardHeadwall, wardHeadwallRuns } from './bed-headwall.js';
import { furnishWardEntranceDisplays } from './ward-room-displays.js';
import { furnishWardStorage, wardStorageBounds } from './ward-storage.js';
import { furnishWardBathrooms } from './spaces/ward/patient-bathroom/assemble.js';
import { furnishBathroomFinishes } from './building/finishes/bathroom-wall-tiles.js';
import { mountBedsideCabinet, mountWardBedsideCabinets } from './bedside-cabinet.js';
import { toiletGrabRails } from './models/sanitary/toilet-grab-rails.js';
import { reusableModel } from './render/resources.js';

const TURN = Math.PI / 2;
const W = TURN;
const E = -TURN;
const WARDROBE_HEIGHT = 2.20;

function onObject(root, item, x, y, z, yaw = 0) {
  item.position.set(x, y, z);
  item.rotation.y = yaw;
  root.add(item);
  return item;
}

function groundShadow(root, x, z, w, d, yaw) {
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.34, d * 1.38), finish.shadow);
  plane.rotation.set(-Math.PI / 2, 0, yaw);
  plane.position.set(x, .008, z);
  root.add(plane);
}

function workPod(name, width = 1.4) {
  const g = deskModel({ w: width, d: .70, mat: MAT.laminate });
  onObject(g, computerModel({ scale: .92 }), -.18, .757, -.06, .1);
  onObject(g, officeChair(), -.22, 0, .58, Math.PI);
  if (width >= 1.30) placePrinter(g, `workpod-${name}`, width / 2 - .25, .7525, -.17, 0, .86, 'opposite-end');
  if (width >= 1.30) placePhone(g, `workpod-${name}`, .30, .7525, .14);
  if (width < 1.30) for (let i = 0; i < 3; i++) block(g, [MAT.blueAccent, MAT.laminate, MAT.blanket][i],
    width * .35, .774 + .012 * i, .18, .22, .013, .31, -.10 * i);
  if (name === '控制室') onObject(g, computerModel({ scale: .79 }), .37, .757, -.18, -.24);
  return g;
}

function imagingWorkstation(modality, width = 1.30) {
  const g = deskModel({ w: width, d: .64, h: .75, mat: MAT.laminate });
  g.name = modality ? `${modality} 控制台` : '影像报告工位';
  const computer = computerModel({ scale: .94, modality });
  if (!modality) computer.name = '影像报告电脑';
  onObject(g, computer, 0, .75, -.07);
  if (modality === 'CT') onObject(g, contrastConsole(), -.445, .75, -.075);
  if (!modality) placePrinter(g, 'ct-dr-window-report', -.60, .7525, 0, TURN, .90, 'opposite-end');
  if (!modality) placePhone(g, 'ct-dr-window-report', .65, .7525, .04);
  return g;
}

export function buildCashierWindow(group, floor, window, collision) {
  const edge = span(window.a, window.b);
  const g = new THREE.Group();
  g.position.set(edge.x, 0, edge.z);
  g.rotation.y = edge.yaw;
  group.add(g);

  // C2815: an original 2800 × 1500 mm opening. The fitted left counter
  // steps down for wheelchair access; its recessed face leaves knee room.
  const width = edge.length;
  const bay = width / 2;
  const depth = window.depth;
  const wallFace = depth / 2;
  const head = .80 + window.height;
  block(g, MAT.wall, 0, (head + floor.ceiling + .09) / 2, 0, width, floor.ceiling + .09 - head, depth);
  block(g, finish.frame, 0, head - .018, 0, width, .036, .095);
  block(g, finish.frame, 0, 1.51, 0, .072, head - .72, .105);
  sign(g, 0, head + .29, wallFace + .029, 0, width - .14, .34, '挂号收费', 'REGISTRATION / CASHIER',
    { theme: 'clinical' });

  for (const [side, sill, title] of [[-1, .77, '无障碍低位窗口'], [1, .96, '挂号 · 收费']]) {
    const x = side * bay / 2;
    const recess = side < 0 ? -.27 : -.052;
    const baseDepth = side < 0 ? .25 : .30;
    const slot = .37;
    const glassBottom = sill + .18;
    const glassTop = head - .037;
    const plank = (bay - slot) / 2;
    block(g, finish.panel, x, sill / 2, recess, bay - .05, sill, baseDepth);
    block(g, finish.skirting, x, .062, recess + baseDepth / 2, bay - .09, .124, .025);
    block(g, MAT.corian, x, sill - .024, -.065, bay - .006, .050, .70);
    block(g, finish.teal, x, sill - .071, .257, bay - .08, .026, .021);
    block(g, MAT.steel, x, sill + .006, .136, slot + .05, .018, .24);

    // Separate the glass into upper and side panes so the document slot
    // remains a real opening. A circular intercom sits over each slot.
    pane(g, finish.glass, x, (glassBottom + glassTop) / 2, 0, bay - .048, glassTop - glassBottom);
    for (const edgeSide of [-1, 1]) {
      const offset = edgeSide * (slot / 2 + plank / 2);
      pane(g, finish.glass, x + offset, (sill + glassBottom) / 2, 0, plank - .021, glassBottom - sill);
      block(g, finish.frame, x + offset, sill + .014, 0, plank - .009, .029, .067);
    }
    block(g, finish.frame, x + side * bay / 2 - side * .016, (sill + head) / 2, 0, .046, head - sill, .105);
    block(g, finish.frame, x, 2.062, 0, bay - .052, .039, .074);
    sign(g, x, 2.062, .063, 0, bay - .145, .152, title, '',
      { theme: side < 0 ? 'inpatient' : 'clinical', kind: 'room', code: side < 0 ? '01' : '02' });
    const grille = new THREE.Mesh(new THREE.CylinderGeometry(.054, .054, .022, 24), MAT.steel);
    grille.rotation.x = TURN;
    onObject(g, grille, x, 1.32, .020);
    for (const dx of [-.025, 0, .025]) block(g, MAT.wallDark, x + dx, 1.32, .034, .009, .023, .007);
    block(g, MAT.plasticDark, x + .42, sill + .056, .159, .165, .088, .149);
    block(g, MAT.screen, x + .42, sill + .103, .175, .105, .009, .088);

    onObject(g, computerModel({ scale: .71 }), x + .22, sill + .004, -.21, Math.PI);
    onObject(g, officeChair(), x + .11, 0, -.86);
    if (side > 0) placePhone(g, 'cashier-main', x - .52, sill + .006, .06, Math.PI);
    placePrinter(g, side < 0 ? 'cashier-accessible' : 'cashier-main', x - .36, sill + .006, -.22,
      Math.PI, .86, 'opposite-end');
  }
  block(g, finish.frame, 0, .44, 0, .065, .88, .18);
  collision.add([rectangle(edge.x, edge.z, width, .70, edge.yaw)]);
}

function counter(width, name, theme, pods = 2) {
  const g = new THREE.Group();
  const accent = theme === 'emergency' ? finish.clay : finish.teal;
  block(g, finish.greige, 0, .535, 0, width, .98, .69);
  block(g, finish.skirting, 0, .067, -.02, width - .095, .135, .61);
  block(g, MAT.corian, 0, 1.061, 0, width + .105, .061, .777);
  block(g, finish.quartz, 0, .55, .352, width - .08, .75, .045);
  block(g, accent, 0, .973, .368, width - .08, .082, .036);
  const under = new THREE.MeshBasicMaterial({ color: theme === 'emergency' ? 0xffdcba : 0xc8f3de });
  block(g, under, 0, .88, .381, width - .14, .009, .02);
  sign(g, 0, .62, .382, 0, Math.min(1.58, width - .13), .28, name, '', { kind: 'room', theme });
  for (let i = 0; i < pods; i++) {
    const x = (i - (pods - 1) / 2) * Math.min(width / pods, 1.5);
    onObject(g, computerModel({ scale: .82 }), x, 1.096, .063, Math.PI);
    onObject(g, officeChair(), x, 0, -.70);
    // One shared phone serves the counter, including counters with several workstations.
    if (i === 0) placePhone(g, `counter-${name}-1`, x + .38, 1.096, -.06, Math.PI);
  }
  return g;
}

function tracedWorktop(rig, runs, seats, plaque, nursing = false) {
  const staffed = Boolean(plaque || nursing);
  const top = staffed ? 1.055 : .76;
  for (const [left, north, right, south] of runs) {
    const x = (left + right) / 2, z = (north + south) / 2;
    const w = right - left, d = south - north;
    if (!rig.reserve(rectangle(x, z, w, d), '原图固定工作台')) continue;
    if (nursing) {
      rounded(rig.group, MAT.corian, x, top - .028, z, w, .056, d, .023);
      rounded(rig.group, finish.quartz, x, .48, z, w - .018, .88, d - .018, .024);
      block(rig.group, finish.teal, x, .963, z, w - .020, .075, d - .020);
      block(rig.group, finish.skirting, x, .052, z, w - .066, .103, d - .066);
    } else if (plaque) {
      block(rig.group, MAT.corian, x, top - .025, z, w, .05, d);
      block(rig.group, finish.greige, x, .53, z, w - .016, .95, d - .016);
      block(rig.group, finish.skirting, x, .063, z, w - .060, .125, d - .060);
    } else {
      block(rig.group, MAT.laminate, x, top - .025, z, w, .05, d);
      for (const [a, b] of rectangle(x, z, w - .15, d - .15)) {
        block(rig.group, finish.frame, a, (top - .05) / 2, b, .048, top - .05, .048);
      }
    }
    rig.collision.add([rectangle(x, z, w, d)]);
  }
  for (const [x, z, yaw] of seats) {
    onObject(rig.group, computerModel({ scale: staffed ? .81 : .88 }), x, top, z, yaw);
    rig.place(officeChair(), x + Math.sin(yaw) * .62, z + Math.cos(yaw) * .62,
      yaw + Math.PI, [.52, .53]);
  }
  if (plaque) {
    const [x, z, yaw, title, theme] = plaque;
    sign(rig.group, x, .62, z, yaw, title.length > 4 ? 1.48 : 1.06, .23, title, '', { theme, kind: 'room' });
  }
}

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

function furnishResuscitationRestRoom(rig) {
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

function furnishReviewedDutyRoom(rig, layout) {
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

function furnishEmergencyDutyRoom(rig) {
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

function furnishClinicDutyRooms(rig, floor) {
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

function furnishPediatrics({ group, place }, floor) {
  // 建筑15 00家具 17269–17284：靠北墙的横向检查床及床侧帘轨。
  const exam = examBed({ width: .597, length: 1.80 });
  exam.name = '急诊儿科 · 检查床';
  place(exam, 2.377, 18.987, W, [.597, 1.80]);
  const railHeight = floor.ceiling - .12;
  onObject(group, curtainTrack(1.90, { y: railHeight, retracted: .70 }), 2.428, 0, 19.380);
  block(group, MAT.aluminium, 3.378, railHeight, 19.031, .045, .035, .698);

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

    const returnTop = deskModel({ w: .902, d: .400, drawers: false });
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

function cadWorkplaces(rig, floor) {
  if (floor.id === 1) {
    furnishNurseStation(rig, floor, 'resuscitation');
    furnishGuideCounter(rig, floor);
  } else if (floor.id === 2) {
    furnishPediatrics(rig, floor);
    // 建筑15：护士站、穿刺共用 L 台，外侧 3600 / 6550 mm。
    tracedWorktop(rig, [[17.20, 16.637, 20.798, 17.437], [19.998, 17.437, 20.798, 22.288]],
      [[18.11, 17.06, 0], [19.16, 17.06, 0], [20.27, 19.24, E], [20.27, 21.34, E]],
    null, true);
    dressNurseStation(rig.group, floor, 'infusion');
    placePrinter(rig.group, 'station-infusion', 20.40, 1.055, 17.04);
    placePhone(rig.group, 'station-infusion', 20.42, 1.055, 18.20, E);
  } else {
    furnishNurseStation(rig, floor, 'ward');
    furnishNurseStation(rig, floor, 'eicu');
  }
}

function cadWashbasins(rig, floor) {
  for (const basin of floor.washbasins || []) {
    rig.defer('图纸洗手池', [basin.at[0] - 1, basin.at[1] - 1, basin.at[0] + 1, basin.at[1] + 1], rig => {
    // One 建筑14 symbol sits beside the east face of a structural column
    // rather than a wall. Rotate it onto that column so its backsplash and
    // the floor-reaching drain both have a real fixing point. In the laboratory,
    // close the small gap between the drawn basin and the finished wall face.
    const columnMount = floor.id === 1
      && Math.abs(basin.at[0] - 21.558) < .01
      && Math.abs(basin.at[1] - 13.766) < .01;
    const [x, sourceZ] = columnMount ? [21.13, 13.95] : basin.at;
    const samplingWall = floor.id === 2 && Math.abs(x - 23.34) < .01 && Math.abs(sourceZ - 3.704) < .01;
    const labSouthWall = floor.id === 2 && x > 26 && x < 52.10 && Math.abs(sourceZ - 5.333) < .01;
    const z = samplingWall ? 3.774 : labSouthWall ? 5.382 : sourceZ;
    const yaw = columnMount ? TURN : basin.yaw;
    const item = handWashBasin();
    item.name = columnMount ? '图纸圆形洗手池 · 柱面固定' : '图纸圆形洗手池 · 墙面固定';
    item.userData.fixtureMount = columnMount ? 'column' : 'wall';
    rig.place(item, x, z, yaw, [.56, .45], false);
    rig.basinAudit?.push({ original: basin.at, at: [x, z], yaw, mount: item.userData.fixtureMount });
    });
  }
  for (const bank of floor.basinBanks || []) {
    rig.defer(bank.name, [bank.at[0] - 3, bank.at[1] - 3, bank.at[0] + 3, bank.at[1] + 3], rig => {
    const item = bank.kind === 'trough' ? scrubSink(bank) : vanityBank(bank.width, bank.depth, bank.taps);
    item.name = bank.name;
    // Keep all three scrub positions and the original CAD reference. The
    // corridor-side surgery door needs its west foot switch clear of the sink.
    const shift = floor.id !== 2 ? 0 : bank.name === '刷手准备三位刷手池' ? -.40
      : bank.name === 'DSA入口刷手池' ? .12 : 0;
    const x = bank.at[0] + shift;
    item.userData.basinBank = { original: bank.at, at: [x, bank.at[1]], width: bank.width, taps: bank.taps };
    rig.place(item, x, bank.at[1], bank.yaw, [bank.width, bank.depth], false);
    });
  }
}

function posterBank(signs, x, z, yaw, names) {
  names.forEach((title, i) => {
    const shift = (i - (names.length - 1) / 2) * .77;
    signs.mounted(poster({ w: .66, h: .85, title, tint: i % 2 ? '#f3eadb' : '#e5ede5' }),
      x + Math.cos(yaw) * shift, 1.69, z - Math.sin(yaw) * shift, yaw, .66);
  });
}

function triageBackdrop() {
  const group = new THREE.Group();
  group.name = '预检分诊 · 采光背景墙';
  // 建筑14：装饰墙开口对准后方原外窗，院牌和叫号屏固定在实墙部分。
  const width = 3.23, sill = .87, head = 2.54, top = 2.99;
  const left = -1.37, right = .645;
  const jambHeight = head - sill, jambY = (sill + head) / 2;
  const pierX = (right + width / 2) / 2;
  block(group, finish.quartz, 0, (sill + .08) / 2, 0, width, sill - .08, .10);
  block(group, finish.skirting, 0, .04, 0, width - .026, .08, .083);
  block(group, finish.quartz, 0, (top + head) / 2, 0, width, top - head, .10);
  block(group, finish.quartz, (left - width / 2) / 2, jambY, 0, left + width / 2, jambHeight, .10);
  block(group, finish.quartz, pierX, jambY, 0, width / 2 - right, jambHeight, .10);

  const openingWidth = right - left, openingX = (left + right) / 2;
  block(group, MAT.corian, openingX, sill + .016, 0, openingWidth, .032, .174);
  block(group, finish.frame, openingX, head - .013, 0, openingWidth, .026, .108);
  for (const x of [left + .013, right - .013])
    block(group, finish.frame, x, (sill + .032 + head - .026) / 2, 0, .026, jambHeight - .058, .108);
  for (let i = 0; i < 25; i++) block(group, MAT.wood, (i - 12) * .127, .470, .057, .036, .748, .023);
  for (const x of [-1.511, -1.42, .715, .82, 1.443, 1.548])
    block(group, MAT.wood, x, jambY, .057, .031, jambHeight, .023);

  onObject(group, hospitalLogo(), -1.30, 2.761, .081).scale.setScalar(.64);
  sign(group, .19, 2.761, .065, 0, 2.37, .375, '丹阳市人民医院', '急诊部 · 预检分诊', { theme: 'emergency', kind: 'tall' });
  onObject(group, tvDisplay({ w: .84, title: '急诊叫号', sub: '请在候诊区等候' }), pierX, 1.65, .088);
  return group;
}

function showcase(rig, floor, taskPanels) {
  const { exhibit, signs } = rig;
  const place = (create, x, z, yaw, size, check = true) => rig.defer('室内陈设',
    [x - 2, z - 2, x + 2, z + 2], r => r.place(create(), x, z, yaw, size, check));
  const fixed = (create, x, z, yaw, size) => place(create, x, z, yaw, size, false);
  const bed = (x, z, ...options) => rig.defer('病床与床旁设备',
    [x - 2, z - 2, x + 2, z + 2], r => r.bed(x, z, ...options));
  const banner = (x, z, yaw, w, title, sub, arrow, centered = true, back) => signs.hanging(x, z, yaw, w, title, sub, {
    category: 'direction', arrow, centered,
    back: back || { title: floor.id === 1 ? '急救大厅 · 出入口' : '电梯 · 楼层导览', sub: 'LIFT / EXIT', arrow: 'arrow-up' },
  });
  if (floor.id === 1) {
    const triageYaw = -3 * Math.PI / 4;
    fixed(() => triageCounter(floor), 24.41, 41.18, triageYaw, [4.14, .85]);
    fixed(triageBackdrop, 25.40, 42.10, triageYaw, [3.23, .18]);
    // Centre the board on the M2421 entrance axis (x = 17.157), so its
    // complete single-line message is visible immediately after entering.
    signs.hanging(17.157, 37.70, 0, 6.20, '急诊方向指引', '', {
      category: 'direction', kind: 'multiway',
      items: [
        { arrow: 'arrow-left', label: '急诊诊室/医技/药房', arrowFirst: true },
        { arrow: 'arrow-down', label: '挂号收费处' },
        { arrow: 'arrow-turn-up', label: '抢救大厅' },
        { arrow: 'arrow-right', label: '内科住院大楼' },
      ],
      back: { title: '急诊出口', sub: '', kind: 'standard', arrow: 'arrow-up' },
    });
    banner(9.66, 14.96, 0, 3.36, '急诊电梯 · 影像检查', 'JZ1 / JZ2     CT / DR', 'arrow-up', 'x');
    banner(7.45, 10.10, 0, 2.24, '急诊药房 · 取药', 'EMERGENCY PHARMACY', 'arrow-up', 'x');
    banner(34.76, 6.90, TURN, 2.05, 'CT · DR · 控制室', 'DIAGNOSTIC IMAGING', 'arrow-up', 'z',
      { title: '病员电梯 · 住院部', sub: 'INPATIENT / LIFTS', arrow: 'arrow-up' });
    // 建筑14: centre on the 3.802 m open entrance to the lift lobby.
    banner(40.949, 16.65, 0, 3.88, '内科住院部 · 病员电梯', 'INPATIENT ELEVATORS', 'arrow-up', { axis: 'x', x: 40.949, z: 14.4 });
    banner(42.27, 22.38, 0, 3.70, '探视门厅 · 导医', 'INPATIENT RECEPTION', 'arrow-up');
     // 建筑14 FF-活动家具12761–12886: keep all three rows at the
     // drawn south waiting area, clear of the wall and the cashier approach.
     for (const z of [40.41, 41.91, 43.41]) fixed(() => benchRow(2), 11.17, z, Math.PI, benchRowSize(2));
    fixed(selfKiosk, 18.82, 35.95, 0, [.63, .53]);
    fixed(selfKiosk, 19.62, 35.95, 0, [.63, .53]);
    fixed(selfKiosk, 19.58, 43.41, Math.PI, [.61, .55]);
    fixed(selfKiosk, 20.40, 43.41, Math.PI, [.61, .55]);
    fixed(wheelchair, 25.94, 38.9, -1.15, [.68, .87]);
    fixed(plant, 23.9, 43.04, 0, [.48, .53]);
    fixed(plant, 9.22, 36.36, 0, [.51, .52]);
    fixed(binPair, 14.37, 43.35, 0, [.72, .34]);
    fixed(sanitizerStand, 16.36, 40.65, 0, [.32, .34]);
    for (const x of [35.67, 47.73]) fixed(() => plant({ s: 1.34 }), x, 29.2, 0, [.65, .63]);
    fixed(wheelchair, 47.9, 24.62, -TURN, [.68, .82]);
    fixed(waterDispenser, 35.10, 23.08, TURN, [.45, .42]);
    signs.mounted(wallClock(), 48.31, 2.54, 25.46, -TURN, .36);
    signs.wall(10.20, 1.88, 35.61, 0, 1.38, 1.45, '急诊就诊指引', '急诊部 · 就诊流程', {
      theme: 'light', kind: 'guide', items: ['预检分诊', '挂号缴费', '诊室就诊', '检查治疗 · 药房取药'],
    });
    // Centre the main board on the usable front wall, between M1823 and
    // the east return; put the workflow on the waiting-side solid wall.
    signs.wall(25.44, 1.88, 35.61, 0, 3.32, 1.60, '丹阳市人民医院急诊科', '1964 年始建 · 1991 年正式设科', {
      theme: 'emergency', kind: 'profile',
      body: '集医疗、教学、科研于一体，提供院内急诊、留观与 EICU 连续救治。',
      centres: ['胸痛中心', '卒中中心', '创伤中心', '危重孕产妇\n救治中心', '危重新生儿\n救治中心'],
      footer: '危重症抢救绿色通道 · 突发公共事件应急医疗救援',
    });
    posterBank(signs, 9.06, 39.9, TURN, ['急诊就诊须知', '胸痛卒中识别', '自助服务']);

    signs.plaqueRow(22.97, 43.63, Math.PI, 2.94, [
      { title: '三级甲等医院', sub: '中华人民共和国卫生部' },
      { title: '南通大学\n附属丹阳医院', sub: '丹阳市人民医院' },
      { title: '江苏大学\n丹阳临床医学院', sub: '丹阳市人民医院' },
    ]);

    rig.defer('CT 检查室设备', [20.33, .76, 28.00, 5.55], r => furnishCt(r, floor));
    rig.defer('DR 检查室设备', [31.44, .76, 38.26, 5.55], r => furnishRadiography(r, floor));
    // 建筑14 FHC1512：台面长边平行于两侧观察窗，显示器背面朝玻璃，
    // 座椅在控制室内侧面向屏幕及机房；外窗边另设独立报告工位。
    // Apply one shared yaw to each desk/computer; chairs have separate collisions.
    for (const [modality, x, z, yaw, width] of [
      ['CT', 28.60, 3.49, TURN, 1.30],
      ['DR', 30.93, 2.87, -TURN, 1.30],
      ['', 29.42, 1.00, 0, 1.65],
    ]) {
      fixed(() => imagingWorkstation(modality, width), x, z, yaw, [width, .64]);
      fixed(() => { const chair = officeChair(); chair.name = `${modality || '影像报告'} 工位座椅`; return chair; }, x + Math.sin(yaw) * .83, z + Math.cos(yaw) * .83,
        yaw + Math.PI, [.62, .62]);
    }
    place(medCart, 21.25, 1.58, .18, [.60, .48]);
    fixed(stretcher, 28.87, 33.15, TURN, [.85, 2.08]);
    // Rotate only the two preview beds a quarter-turn around their CAD centres.
    // Their pendants keep the released world yaw (3π/4) and position: the head
    // now sits beside the tower and the bed axis is perpendicular to its beam.
    const diagonalBedYaw = 3 * Math.PI / 4;
    const resuscitationBeds = [[25.68, 11.62, E], [25.68, 14.27, E], [25.68, 17.42, E],
      [17.99, 15.54, 0], [20.81, 15.62, 0],
      [13.43, 16.24, diagonalBedYaw], [15.32, 18.31, diagonalBedYaw],
      [18.20, 20.82, Math.PI], [21.1, 20.82, Math.PI], [18.55, 24.45, 0],
      [18.25, 28.07, Math.PI], [21.00, 28.13, Math.PI], [29.08, 24.32, 0],
      [26.26, 28.34, Math.PI], [29.08, 28.48, Math.PI], [26.26, 31.33, 0]];
    resuscitationBeds.forEach(([x, z, yaw, pendantYaw = 0], i) => bed(x, z, yaw, true, true, i + 1, pendantYaw));
    fixed(medCart, 22.1, 24.67, Math.PI, [.63, .55]);
    fixed(medCart, 22.2, 18.53, .08, [.64, .58]);
    fixed(linenTrolley, 29.9, 22.9, TURN, [.66, .58]);
     // Keep the three clinical sub-zone tags readable from the aisle. They
     // used to sit above the bed heads, where the horizontal pendant beams
     // hid them. Put each tag just beyond the corresponding bed foot instead;
     // the ceiling suspension remains over the head end and no equipment is
     // moved into the treatment footprint.
     for (const [x, z, yaw, title] of [
       [18.25, 28.07, Math.PI, '胸痛'],
       [21.00, 28.13, Math.PI, '心肺'],
       [26.26, 28.34, Math.PI, '卒中'],
     ]) {
       const tail = 1.18;
       signs.hanging(x + Math.sin(yaw) * tail, z + Math.cos(yaw) * tail,
         yaw, .98, title, '抢救床位', {
           category: 'reminder', kind: 'room', back: { title, sub: '抢救床位' },
         });
     }
    exhibit('CT 扫描机', '一层 / 急诊医技', 'SOMATOM Force 机架、78 厘米扫描孔和升降检查床沿原图轴线布置。床侧为吊装双筒造影剂注射器，控制终端设在防护观察窗后的 CT 工位。', 25.70, 3.97);
    exhibit('DR 数字化摄影', '一层 / 急诊医技', '吊轨上的伸缩球管与摄影床对准，床头配置立式平板探测器。房间西北侧停靠一台备用移动 DR。', 35.90, 3.60);
    exhibit('抢救与床旁监护', '一层 / 急诊急救', '各床位配独立吊塔，集成呼吸机、心电监护屏和医用气体接口。室内按原图保留床位方向和医护工作台。', 22.68, 26.21);
  } else if (floor.id === 2) {
     banner(40.76, 6.90, -TURN, 2.05, '急诊检验 · 检验大厅', 'EMERGENCY LABORATORY', 'arrow-up', 'z',
       { title: '采样 · 急诊电梯', sub: 'SAMPLING / LIFTS', arrow: 'arrow-up' });
     banner(20.73, 6.90, TURN, 2.05, '儿童输液区 · 雾化', 'PEDIATRIC INFUSION', 'arrow-left', 'z',
       { title: '急诊检验 · 病员电梯', sub: 'LABORATORY / LIFTS', arrow: 'arrow-up' });
     // After the public west entrance, the two isolation rooms branch separately.
     signs.hanging(15.45, 15.52, -TURN, 2.14, '输液分区指引', '', {
       category: 'direction', kind: 'multiway',
       items: [
         { label: '儿童隔离', arrow: 'arrow-left', arrowFirst: true },
         { label: '儿童输液', arrow: 'arrow-up-left' },
         { label: '成人隔离', arrow: 'arrow-up' },
         { label: '成人输液', arrow: 'arrow-up-right' },
       ],
       back: { title: '急诊电梯 · 出口', sub: 'EMERGENCY LIFTS / EXIT', kind: 'standard', arrow: 'arrow-up' },
     });
     banner(7.11, 29.34, 0, 3.31, '急诊手术室', 'OPERATING SUITE', 'arrow-up', 'x',
       { title: 'DSA · 介入检查', sub: 'INTERVENTIONAL RADIOLOGY', arrow: 'arrow-up' });
    furnishInfusion(rig, floor);
    signs.wall(25.70, 2.42, 27.13, Math.PI, 3.54, .57, '成人输液区', 'ADULT INFUSION', { theme: 'inpatient', kind: 'tall' });
    posterBank(signs, 26.95, 8.22, 0, ['儿童输液', '轻声等候']);
    place(waterDispenser, 28.12, 23.03, -TURN, [.42, .46]);
    place(supplyTrolley, 21.15, 20.76, 0, [.69, .50]);
    place(binPair, 21.0, 25.66, 0, [.70, .42]);
    place(plant, 30.35, 24.95, 0, [.53, .55]);
    for (const [x, z, yaw] of [[29.92, 9.07, E], [29.89, 11.09, E], [29.92, 13.02, E], [15.33, 10.19, Math.PI]]) bed(x, z, yaw, false, false);
    rig.defer('急诊手术室设备', [0, 23, 6, 32], r => furnishOperatingRoom(r, floor));
    rig.defer('DSA设备', [14, 34, 23, 45], r => furnishDsa(r, floor, taskPanels));
    bed(19.94, 28.49, Math.PI, true, true, 1);
     exhibit('急诊检验 · 样本工作台', '二层 / 急诊检验', '检验大厅按原图布置生化、免疫、血液分析工作台、冷藏柜和洗手池；采样室一侧保留暂存、灭菌和污物出口。', 39.65, 3.83);
    exhibit('DSA 介入设备', '二层 / 手术与 DSA', '吊装C臂围绕检查床中心布置，球管与平板探测器上下对准；配悬吊影像屏、铅玻璃防护屏、床侧铅帘、高压注射器及麻醉监护与供气吊塔。西侧控制室透过整块防护观察窗监控检查。', 20.05, 41.25);
     exhibit('急诊手术室', '二层 / 急诊手术区', '分段电动手术床、双头LED无影灯、独立屏幕吊臂、麻醉与外科供气吊塔；移动 C 臂沿西墙停靠，床旁保留通路。靠墙设玻璃门储物格、护理电脑和手术中控，配保温柜、呼吸机、麻醉工作台、器械托盘车、抢救车及吸引与止血设备。', 2.8, 28.72);
  } else {
    banner(35.60, 15.60, TURN, 2.05, '急诊病房 · 护士站', 'EMERGENCY WARD', 'arrow-up', 'z',
      { title: '病员电梯', sub: 'INPATIENT LIFTS', arrow: 'arrow-up' });
    banner(39.39, 6.90, TURN, 2.05, '急诊留观 · 护理单元', 'OBSERVATION WARD', 'arrow-up', 'z',
      { title: '病员电梯', sub: 'INPATIENT LIFTS', arrow: 'arrow-right' });
    // Stay north of the widening at the EICU approach so the centred board
    // has a clear view along the actual corridor after glazing extraction.
    banner(8.12, 15.20, Math.PI, 3.22, 'EICU · 急诊重症监护', 'EMERGENCY INTENSIVE CARE', 'arrow-up', 'x',
      { title: '急诊电梯 · 病房', sub: 'LIFTS / WARDS', arrow: 'arrow-up' });
    banner(7.35, 26.31, 0, 2.05, 'EICU · 医护通道', 'INTENSIVE CARE UNIT', 'arrow-up', 'x',
      { title: 'EICU · 医护准备', sub: 'STAFF PREPARATION', arrow: 'arrow-up' });
    for (const room of WARD_ROOMS) {
      const xs = room.beds.map(bed => bed.x), zs = room.beds.map(bed => bed.z);
      const runs = wardHeadwallRuns(floor, room);
      const storage = wardStorageBounds(room.code);
      // Both sides of the ward load the complete room fit-out atomically,
      // including cabinets in the CAD anteroom rather than only the beds.
      rig.defer(`${room.title} · 病床、柜列与连续设备带`, [Math.min(...xs, storage[0]) - 2, Math.min(...zs, storage[1]) - 2,
        Math.max(...xs, storage[2]) + 2, Math.max(...zs, storage[3]) + 2], r => {
        for (const run of runs) {
          for (const info of run.beds) {
            if (!r.bed(info.x, info.z, info.yaw, false, true, null, 0, { ...info, headwallBelowWindow: run.belowWindow }))
              throw new Error('普通病房病床无法安装：' + room.code + '-' + info.number);
          }
          mountWardHeadwall(r, run);
        }
        mountWardBedsideCabinets(r, floor, room);
        furnishWardStorage(r, floor, room.code);
      });
    }
    bed(33.64, 2.35, E, true, true, 1);
    // 建筑16: the diagonal resuscitation bed's pillow is at the SE wall.
    bed(14.51, 17.02, 5 * Math.PI / 4, true, true, 2);
    for (const [i, z] of [16.62, 20.22, 24.74, 27.55, 31.10, 33.91, 37.20].entries())
      rig.defer('EICU重症床与吊梁', [-3, z - 2, 2, z + 2], r => { r.intensiveBedNumber = i + 1; r.bed(-.53, z, W, true); });
    fixed(linenTrolley, 8.87, 6.45, 0, [.56, .71]);
    fixed(medCart, 4.52, 27.95, TURN, [.59, .55]);
    fixed(wheelchair, 42.88, 14.99, TURN, [.68, .83]);
    posterBank(signs, 37.0, 14.16, 0, ['病区探视', '安静护理']);
    exhibit('EICU 床旁设备', '三层 / 急诊重症监护', '可查看重症监护床、桥式吊梁上的呼吸机和监护屏、床旁隐私围帘与护士站。图纸护理单元标注 55 床，其中 EICU 7 床。', .73, 24.45);
  }
}

function furnishConsultation(rig, floor) {
  // The first-floor room is only 1.54 m wide. Use the same table and stools as
  // the surgical suite, turned lengthwise with a clear aisle on the east side.
  const [x, z, yaw, width, depth, seatAlong, seatAcross] = floor.id === 1
    ? [10.55, 30.925, TURN, .92, .74, .70, .23]
    : [.695, 33.95, 0, 1.0, 1.10, .78, .315];
  const table = finishEquipment(deskModel({ w: width, d: depth, drawers: false }));
  table.name = '谈话间 · 洽谈桌';
  if (!rig.place(table, x, z, yaw, [width, depth])) throw new Error('谈话间洽谈桌无法归位');
  for (const along of [-seatAlong, seatAlong]) for (const across of [-seatAcross, seatAcross]) {
    const stool = finishEquipment(roundStool());
    stool.name = '谈话间 · 圆凳';
    const seatX = x + Math.cos(yaw) * along + Math.sin(yaw) * across;
    const seatZ = z - Math.sin(yaw) * along + Math.cos(yaw) * across;
    if (!rig.place(stool, seatX, seatZ, 0, [.35, .35])) throw new Error('谈话间圆凳无法归位');
  }
}

function fitRooms(rig, floor, furnishedClinics) {
  const rooms = new Map();
  for (const room of floor.districts) {
    const { name, poly } = room;
    if (room.clinicDuty || furnishedClinics.has(name)) continue;
    if (floor.id === 1 && room.sourceLabel === '洗胃') continue;
    if (poly && officeLayouts.some(p => p.floor === floor.id && inPolygon(poly, ...p.anchor))) continue;
    if (serviceRoomLayout(floor, poly)) continue;
    if (imagingReadingLayout(floor, poly)) continue;
    if (floor.id === 2 && name === '急诊示教会议') continue;
    if (floor.id === 2 && name === '急诊儿科') continue;
    if (floor.id === 2 && room.sourceLabel === '暂存' && poly && inPolygon(poly, 21.06, 4.56)) continue;
    if (room.wardBathroomAnte || room.wardStorage || room.restroomAnte) continue; // Dedicated CAD fixtures and cabinets.
    if (floor.id === 2 && name.includes('更衣室卫生间')) continue;
    if (floor.id === 2 && ['更值', '卫浴', '恢复区'].includes(room.sourceLabel)) continue;
    if (name === '谈话间') {
      rig.defer(name, roomBounds(poly, room.x, room.z), rig => furnishConsultation(rig, floor));
      continue;
    }
    const key = poly || room;
    if (!rooms.has(key)) rooms.set(key, []);
    rooms.get(key).push(room);
  }
  for (const labels of rooms.values()) {
    const first = labels[0];
    rig.defer(first.name, roomBounds(first.poly, first.x, first.z), rig => {
    const set = new Set();
    for (const { name, kind, poly, x, z } of labels) {
    if (poly && set.has(poly) && kind !== 'clinic' && kind !== 'wc') continue;
    const { group, place } = rig;
    const zone = (a, b) => !poly || inPolygon(poly, a, b) || Math.hypot(a - x, b - z) < 1.08;
    const hasBasin = [...(floor.washbasins || []), ...(floor.basinBanks || [])]
      .some(b => poly ? inPolygon(poly, ...b.at) : Math.hypot(b.at[0] - x, b.at[1] - z) < 1.5);
    const put = (item, offsets, size, yaw = 0) => {
      item.name ||= `${name} · 室内陈设`;
      for (const [dx, dz] of offsets) {
        const a = x + dx, b = z + dz;
        if (!zone(a, b)) continue;
        if (place(item, a, b, yaw, size)) return true;
      }
      return false;
    };
    const work = [[-.65, -.58], [.58, -.72], [0, -.75], [0, 0], [.8, .3]];
    const tall = [[-.78, .85], [.93, -.92], [-.83, -.9], [.81, .84], [0, -.88], [0, .70]];
    const service = [[-.64, -.75], [0, -.85], [.68, .77], [0, .85], [0, 0]];
    const narrow = [[1.05, -.22], [-.75, -.43], [.62, .38], [-.66, .45], [0, 0]];
    let fitted = false;
    switch (kind) {
      case 'clinic':
        fitted = put(workPod(name, 1.34), work, [1.35, .75]);
        if (fitted) put(sideChair(), [[.14, 1.07], [1.16, .56]], [.42, .46], Math.PI);
        put(examBed(), [[-.82, .02], [-.82, -.22], [-1.69, .70], [-.52, 1.18]], [.72, 1.91], 0);
        if (!hasBasin) put(sinkUnit({ mirror: false, width: .65 }), [[1.32, .85], [-1.22, -.86]], [.67, .48]);
        break;
      case 'control':
        if (name === '控制室') break;
        fitted = put(workPod(name, 1.34), work, [1.35, .75]);
        if (fitted) put(sideChair(), [[.14, 1.07], [1.16, .56]], [.42, .46], Math.PI);
        break;
      case 'office': case 'meeting':
        fitted = put(workPod(name, kind === 'meeting' ? 2.55 : 1.34), work, [kind === 'meeting' ? 2.56 : 1.35, .75]);
        if (fitted) put(sideChair(), [[.14, 1.07], [1.16, .56]], [.42, .46], Math.PI);
        break;
      case 'nurse':
        if (floor.id === 2 && z > 30)
          fitted = put(counter(1.44, '护士站', 'inpatient', 1), service, [1.58, .74]);
        break;
      case 'wc':
        // Reviewed restroom fixtures and entry signs are installed once per
        // room below; do not scatter generic seated toilets around a label.
        break;
      case 'treatment': case 'scrub': case 'wash':
        if (kind === 'scrub') fitted = hasBasin || put(scrubSink(), service, [1.60, .55], Math.PI);
        if (kind !== 'scrub' && !hasBasin) fitted = put(sinkUnit({ width: kind === 'wash' ? .95 : .73 }), service, [.78, .47], TURN) || fitted;
        if (kind === 'treatment') {
          if (floor.id === 1 && name === '清创室') {
            // 建筑14：保留与创伤科之间的原门洞；横向摆床，床尾不再伸入南侧入口。
            const bed = examBed();
            bed.name = '清创室 · 诊疗床';
            put(bed, [[-1.12, .34], [-.92, .34]], [.72, 1.92], TURN);
            // 把清创物品车放到床尾外侧，和床、门洞及柜门开启面错开。
            const trolley = supplyTrolley();
            trolley.name = '清创室 · 清创小推车';
            put(trolley, [[.75, -.45], [.92, -.32], [.55, -.65]], [.72, .54], 0);

            // 建筑14：南侧 x=.5–2.2 的连续实墙无窗；背板距墙约
            // 20 mm，朝向诊疗床。西侧为外窗，禁止用高柜遮挡。
            const cabinet = instrumentWorkCabinet();
            cabinet.name = '清创室 · 玻璃器械操作柜';
            put(cabinet, [[-2.27, 1.555]], [1.64, .66], Math.PI);

            // 帘轨沿横向诊疗床的长边布置，帘子收在墙侧，床旁仍保留
            // 推车和医护人员的操作宽度。
            onObject(group, curtainTrack(1.95, {
              y: floor.ceiling - .12, retracted: .58, bottom: .12,
            }), 2.50, 0, 30.55, 0);
          } else {
            put(medCart(), tall, [.62, .62]);
            put(examBed(), [[-.74, -.55], [.72, .75], [-.32, .51]], [.72, 1.92]);
          }
        }
        break;
      case 'locker': break; // 柜列由原图沿墙方案统一安装。
      case 'duty': {
        const layout = dutyLayouts.find(p => p.floor === floor.id && poly && inPolygon(poly, ...p.anchor));
        if (layout) {
          furnishReviewedDutyRoom(rig, layout);
          fitted = true;
          break;
        }
        if (floor.id === 1 && name === '医务人员休息室') {
          furnishResuscitationRestRoom(rig);
          fitted = true;
          break;
        }
        if (floor.id === 2 && name === '急诊值班' && poly && inPolygon(poly, 45.851, 19.212)) {
          furnishEmergencyDutyRoom(rig);
          fitted = true;
          break;
        }
        const rest = dutyBed(.90, 2.02);
        rest.name = `${name} · 普通值班床`;
        fitted = put(rest, [[-.59, .63], [1.0, .62], [0, 0]], [.90, 2.02], TURN);
        put(workPod(name, 1.03), [[.67, -.98], [-.66, -.82]], [1.03, .71]);
        put(cabinetModel({ w: .66, h: 1.7 }), tall, [.67, .45], TURN);
        break;
      }
      case 'pharmacy':
        // 原图发药桌、窗口和房内设施由专用场景安装，避免散放柜台。
        break;
      case 'store':
        fitted = put(shelving(), tall, [1.22, .50], TURN);
        put(shelving(), service, [1.23, .50]);
        break;
      case 'service':
        fitted = put(waterDispenser(), tall, [.45, .42]);
        put(cabinetModel({ w: .76, h: .86, d: .46 }), service, [.76, .48]);
        break;
      case 'plant': break; // Room-specific plant is fitted once after generic rooms.
      default: break;
    }
    if (poly && fitted) set.add(poly);
    }
    });
  }

  for (const restroom of RESTROOMS[floor.id]) {
    for (const fixture of restroom.fixtures) {
      rig.defer(restroom.name, [fixture.x - 1, fixture.z - 1, fixture.x + 1, fixture.z + 1], rig => {
        const { x, z, yaw, kind } = fixture;
        const item = kind === 'basin' ? handWashBasin()
          : kind === 'accessible' || kind === 'seated' ? seatedToilet()
          : kind === 'urinal' ? urinal() : squatToilet({ cubicle: fixture.cubicle });
        item.name = `${restroom.name} · ${item.name}`;
        item.userData.restroomFixture = { id: restroom.id, kind };
        const placed = rig.place(item, x, z, yaw, fixtureSize(fixture));
        if (placed && kind === 'accessible') {
          const rails = finishEquipment(toiletGrabRails({ offset: .39, back: -.365, accessible: true }));
          rails.name = `${restroom.name} · ${rails.name}`;
          rails.userData.restroomRails = { id: restroom.id };
          onObject(rig.group, rails, x, 0, z, yaw);
        }
        if (import.meta.env.DEV) rig.restroomAudit.push({ room: restroom.id, kind, placed });
      });
    }
  }

  // 建筑14「扩大前室」与谈话间外走廊交界没有设备符号，保持过道净空。
  // Mount cabinets into clear wall runs, facing the corridor, instead of
  // placing freestanding boxes in the walking path.
  for (const { x, z, yaw } of fireCabinetMounts(floor.id)) {
    if (!rig.collision.slab.some(p => inPolygon(p, x, z))) continue;
    rig.defer('消火栓', [x - 1, z - 1, x + 1, z + 1], rig => onObject(rig.group, fireCabinet(), x, 0, z, yaw));
  }
}

export function roomBounds(poly, x, z) {
  if (!poly) return [x - 3, z - 3, x + 3, z + 3];
  const points = poly[0];
  return [Math.min(...points.map(p => p[0])), Math.min(...points.map(p => p[1])),
    Math.max(...points.map(p => p[0])), Math.max(...points.map(p => p[1]))];
}

export function furnishingRig(group, floor, collision, signs, defer = null) {
  const exhibits = [];
  const placedObjects = new Set();
  const clearances = openingClearances(floor);
  const audit = { placed: [], relocated: [], rejected: [], basins: [], restrooms: [], floorItems: [] };
  if (import.meta.env.DEV) group.userData.furnitureClearance = audit;
  const reserve = (polygon, name) => {
    if (blocksOpening(polygon, clearances)) {
      if (import.meta.env.DEV) audit.rejected.push({ name, polygon });
      return false;
    }
    if (import.meta.env.DEV) audit.placed.push({ name, polygon });
    return true;
  };
  const place = (item, x, z, yaw = 0, size = null, check = true, relocate = false) => {
    if (size) {
      const bounds = new THREE.Box3().setFromObject(item);
      const left = Math.min(-size[0] / 2, bounds.min.x), right = Math.max(size[0] / 2, bounds.max.x);
      const north = Math.min(-size[1] / 2, bounds.min.z), south = Math.max(size[1] / 2, bounds.max.z);
      const footprint = (a, b) => rectangle(a + (left + right) / 2 * Math.cos(yaw) + (north + south) / 2 * Math.sin(yaw),
        b - (left + right) / 2 * Math.sin(yaw) + (north + south) / 2 * Math.cos(yaw), right - left, south - north, yaw);
      const halfW = size[0] * .455, halfD = size[1] * .435;
      const nx = Math.max(1, Math.ceil(size[0] * .91 / .14));
      const nz = Math.max(1, Math.ceil(size[1] * .87 / .14));
      const fits = (cx, cz) => {
        for (let ix = 0; ix <= nx; ix++) for (let iz = 0; iz <= nz; iz++) {
          const a = (ix / nx * 2 - 1) * halfW;
          const b = (iz / nz * 2 - 1) * halfD;
          const px = cx + a * Math.cos(yaw) + b * Math.sin(yaw);
          const pz = cz - a * Math.sin(yaw) + b * Math.cos(yaw);
          if (!collision.clear(px, pz, .025, false)) return false;
        }
        return true;
      };
      if (blocksOpening(footprint(x, z), clearances)) {
        if (check && !relocate) return false;
        // Fixed preview furniture must obey the same doorway rule. Try the
        // nearest clear location in its original room, never across a wall.
        const room = floor.rooms.find(poly => inPolygon(poly, x, z));
        const offsets = [];
        for (let dx = -1.8; dx <= 1.81; dx += .2) for (let dz = -1.8; dz <= 1.81; dz += .2)
          offsets.push([dx, dz]);
        offsets.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
        const at = offsets.find(([dx, dz]) => (!room || inPolygon(room, x + dx, z + dz))
          && !blocksOpening(footprint(x + dx, z + dz), clearances) && fits(x + dx, z + dz));
        if (!at) {
          if (import.meta.env.DEV) audit.rejected.push({ name: item.name || '固定家具', x, z });
          return false;
        }
        if (import.meta.env.DEV) audit.relocated.push({ name: item.name || '固定家具', from: [x, z], to: [x + at[0], z + at[1]] });
        x += at[0]; z += at[1];
      }
      if (check && !fits(x, z)) return false;
      reserve(footprint(x, z), item.name || '室内家具');
      collision.add([rectangle(x, z, ...size, yaw)]);
      groundShadow(group, x, z, ...size, yaw);
    }
    if (import.meta.env.DEV && size) {
      const bounds = new THREE.Box3().setFromObject(item);
      audit.floorItems.push({ name: item.name || '室内家具', x, z, low: bounds.min.y, high: bounds.max.y,
        mount: item.userData.fixtureMount ?? 'floor' });
    }
    onObject(group, item, x, 0, z, yaw);
    placedObjects.add(item);
    return true;
  };
  const exhibit = (label, section, detail, x, z) => exhibits.push({ label, section, detail, x, z, type: 'exhibit', range: 2.15, targetHeight: 1.1 });
  let intensiveBeds = 0;
  const bed = (x, z, yaw, icu = false, fitted = true, resusNumber = null, pendantYaw = 0, wardInfo = null) => {
    const item = wardInfo ? reusableModel('ward-patient-bed', () => finishEquipment(hospitalBed())) : hospitalBed({ icu });
    item.name = resusNumber !== null ? `抢救床 ${resusNumber}` : '病房床位';
    const wall = patientHeadWall(floor, x, z, yaw);
    // Leave the original 40 mm finish plus 5 mm clearance behind the ICU
    // bed's 1.005 m end fittings; geometry must not sit on the room boundary.
    // The sill band projects about 112 mm from its CAD wall. Measure the
    // actual bed end, including the headboard, and keep 80 mm beyond the band.
    const sillBand = wardInfo && (wardInfo.headwallBelowWindow ?? headwallFacesWindow(floor, wall));
    const headDepth = icu ? 1.05 : sillBand ? -new THREE.Box3().setFromObject(item).min.z + .192 : 1.12;
    const againstWall = floor.id === 3 && resusNumber !== null;
    if (wall.distance < headDepth || againstWall && wall.distance < 3) {
      const offset = headDepth - wall.distance;
      x += Math.sin(yaw) * offset; z += Math.cos(yaw) * offset;
    }
    item.userData.patientBed = { headDepth, resusNumber, yaw, room: wardInfo?.room, number: wardInfo?.number };
    if (!place(item, x, z, yaw, [1.03, 2.14 * item.scale.z], fitted, !sillBand)) return false;
    if (icu) clinicalCollision(collision, item);
    x = item.position.x; z = item.position.z;
    const setup = new THREE.Group();
    const head = icu ? -1.17 : -1.10;
    if (floor.id === 3) {
      if (!wardInfo && (!icu || resusNumber !== null))
        mountBedHeadwall(rig, floor, x, z, yaw, { zone: icu ? '抢救室' : 'ward', bed: wardInfo });
    } else if (!icu) {
      const mount = patientHeadWall(floor, x, z, yaw);
      const panel = oxygenPanel({ y: 1.27 });
      // Keep exact triangle provenance in the development audit after batching;
      // this fitting can project beyond the bed's walking footprint at a sill.
      if (import.meta.env.DEV) panel.traverse(mesh => {
        if (mesh.isMesh) mesh.userData.glazingFitting = `${item.name} · 床头供气面板`;
      });
      onObject(setup, panel, 0, 0,
        mount.distance < 1.6 ? -mount.distance + .025 : head);
    }
    if (resusNumber !== null) {
      // Critical-care beds already receive gas and power from this ceiling
      // pendant. The old extra panel had no backing at freestanding beds.
      const number = String(resusNumber).padStart(2, '0');
      const pendant = resuscitationPendant(floor.ceiling, number, { withVentilator: floor.id === 1 });
      // An optional local yaw allows the bed and pendant to be adjusted
      // independently; verify their final world directions, not local angles.
      pendant.rotation.y = pendantYaw;
      setup.add(pendant);
    }
    if (icu && resusNumber === null) {
      const pendant = eicuPendant(floor.ceiling, rig.intensiveBedNumber ?? ++intensiveBeds);
      onObject(group, pendant, x, 0, z, yaw); clinicalCollision(collision, pendant);
      const pole = ivPole();
      onObject(group, pole, x - .75 * Math.cos(yaw) - .43 * Math.sin(yaw), 0,
        z + .75 * Math.sin(yaw) - .43 * Math.cos(yaw), yaw);
      clinicalCollision(collision, pole);
    }
    onObject(setup, curtainTrack(2.0, { y: floor.ceiling - .12, bottom: .12, retracted: icu ? .69 : .54 }), -.65, 0, 0, TURN);
    onObject(group, setup, x, 0, z, yaw);
    if (!icu && !wardInfo && resusNumber === null) mountBedsideCabinet(rig, floor, item);
    return true;
  };
  const rig = { group, place, exhibit, exhibits, bed, collision, signs, reserve, placedObjects, basinAudit: audit.basins, restroomAudit: audit.restrooms,
    defer: defer || ((name, bounds, build) => build(rig)) };
  return rig;
}

export function* furnish(group, floor, collision, signs, { defer = null, taskPanels } = {}) {
  const rig = furnishingRig(group, floor, collision, signs, defer);
  const firstChild = group.children.length;
  cadWashbasins(rig, floor);
  furnishPrivateRestrooms(rig, floor);
  furnishClinicDutyRooms(rig, floor);
  const furnishedClinics = furnishClinics(rig, floor);
  if (defer) yield;
  rig.defer('原图工作台', floor.id === 1 ? [24, 16, 49, 25] : floor.id === 2 ? [0, 16, 22, 23] : [3, 8, 31, 28], r => cadWorkplaces(r, floor));
  if (floor.id === 1) rig.defer('急诊药房', [0, 3, 7, 9], r => furnishPharmacy(r, floor));
  furnishLaboratory(rig, floor);
  furnishInpatientLobby(rig, floor);
  furnishGastricLavage(rig, floor);
  furnishDsaSupportRooms(rig, floor);
  furnishChangingRooms(rig, floor);
  furnishChangingBathrooms(rig, floor);
  furnishSurgicalRecovery(rig, floor);
  if (floor.id === 2) rig.defer('示教会议室', [34, 16, 44, 23], r => furnishMeetingRoom(r, floor));
  furnishOffices(rig, floor);
  furnishImagingReading(rig, floor);
  showcase(rig, floor, taskPanels);
  furnishWardBathrooms(rig, floor);
  if (defer) yield;
  yield* areaGateSigns(signs, floor, !!defer);
  fitRooms(rig, floor, furnishedClinics);
  furnishBathroomFinishes(rig, floor);
  if (defer) yield;
  if (floor.id === 3) rig.defer('EICU卫生间', [12, 36, 15, 40], r => furnishEicuRestroom(r, floor));
  furnishServiceRooms(rig, floor);
  furnishServiceShafts(rig, floor);
  furnishEquipmentRooms(rig, floor);
  furnishWardHandrails(rig, floor);
  furnishWardCorridorDisplays(rig, floor);
  furnishWardEntranceDisplays(rig, floor);
  if (import.meta.env.DEV && !defer) {
    const audit = group.userData.furnitureClearance;
    const placedObjects = rig.placedObjects;
    const clearances = openingClearances(floor);
    audit.attachments = [];
    for (const item of group.children.slice(firstChild)) {
      if (!item.isGroup || placedObjects.has(item)) continue;
      item.traverse(mesh => {
        if (!mesh.isMesh) return;
        const box = new THREE.Box3().setFromObject(mesh);
        if (box.min.y >= 2.1 || box.max.y < .08 || box.isEmpty()) return;
        const polygon = rectangle((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2,
          box.max.x - box.min.x, box.max.z - box.min.z);
        if (blocksOpening(polygon, clearances)) audit.attachments.push({ name: item.name, polygon });
      });
    }
  }
  return rig.exhibits;
}
