import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { finish } from '../../render/materials/finishes.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { clinicalCollision } from '../../scene/spatial/mesh-collision.js';
import { component, finishEquipment } from '../../render/geometry/finish-model.js';
import { link, rounded, tube } from '../../render/geometry/component-primitives.js';
import { computer } from '../../models/equipment/office/computer.js';
import { hospitalLogo } from '../../models/signage/hospital-emblem.js';
import { reusableModel } from '../../render/resources.js';

const tableX = 39.443 - .75;
const tableZ = 19.575;
const presentationYaw = -Math.PI / 2;

export const MEETING = {
  bounds: [34.93, 16.708, 43.868, 22.61],
  // Keep the traced table and both rows of six; shift them away from the east wall.
  table: [tableX, tableZ, 4.00, 1.55],
  chairs: [
    ...Array.from({ length: 6 }, (_, i) => tableX - 1.61 + i * .66)
      .flatMap(x => [[x, 18.49, 0], [x, 20.67, Math.PI]]),
    ...[-.36, .36].map(offset => [tableX - 2.39, tableZ + offset, -presentationYaw]),
  ],
  // A continuous east-wall platform leaves a 1.70 m square at the north entry.
  stage: [42.998, 20.51, 1.70, 4.16],
  entryLanding: [42.148, 16.73, 43.848, 18.43],
  lectern: [43.21, 21.47, presentationYaw - .24],
  screen: [43.846, 1.98, (16.708 + 22.61) / 2, 2.80, 1.575],
};

function chair() {
  const g = new THREE.Group();
  rounded(g, MAT.fabricGrey, 0, .455, .015, .49, .10, .48, .045);
  const back = rounded(g, MAT.fabricGrey, 0, .78, -.255, .48, .55, .085, .04);
  back.rotation.x = -.10;
  for (const x of [-.25, .25]) {
    for (const z of [-.23, .23]) {
      link(g, [x, .035, z], [x * .89, .425, z * .86], .025, .025, MAT.aluminium);
      rounded(g, MAT.rubber, x, .019, z, .035, .038, .035, .006);
    }
    link(g, [x, .40, -.21], [x, .65, -.21], .024, .024, MAT.aluminium);
    link(g, [x, .64, -.20], [x, .64, .20], .025, .025, MAT.aluminium);
    rounded(g, MAT.plasticDark, x, .66, -.005, .06, .035, .42, .015);
  }
  g.userData.meetingFurniture = 'chair';
  return finishEquipment(g);
}

let presentation;
function presentationMaterial() {
  if (presentation) return presentation;
  const map = canvasTex(1280, 720, (c, w, h) => {
    const gradient = c.createLinearGradient(0, 0, w, h);
    gradient.addColorStop(0, '#103f49'); gradient.addColorStop(1, '#1d6e69');
    c.fillStyle = gradient; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#72b6ac'; c.lineWidth = 2;
    for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(w + 50, h + 30, 150 + i * 65, Math.PI, Math.PI * 1.5); c.stroke(); }
    c.fillStyle = '#d5eae4'; c.font = '500 32px "PingFang SC",sans-serif';
    c.fillText('丹阳市人民医院 · 急诊医学科', 82, 102);
    c.fillStyle = '#ffffff'; c.font = '600 77px "PingFang SC",sans-serif';
    c.fillText('临床示教与病例讨论', 82, 298);
    c.fillStyle = '#badfd5'; c.font = '400 30px "PingFang SC",sans-serif';
    c.fillText('急救技能培训  /  多学科协作  /  教学研讨', 86, 383);
    c.fillStyle = '#85c5b8'; c.fillRect(86, 455, 130, 5);
    c.fillStyle = '#c2dfd8'; c.font = '400 24px sans-serif';
    c.fillText('EMERGENCY MEDICINE · TEACHING & CONFERENCE', 86, 542);
  });
  presentation = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  return presentation;
}

export function furnishMeetingRoom(rig, floor) {
  if (floor.id !== 2) return;
  const root = new THREE.Group(); root.name = '急诊示教会议室'; root.userData.meetingRoom = true;
  rig.group.add(root);
  const install = (g, name, x, z, yaw = 0, y = 0, footprint = null) => {
    g.name = '示教会议 · ' + name; g.position.set(x, y, z); g.rotation.y = yaw;
    root.add(g); finishEquipment(g);
    if (footprint) {
      const outline = footprint.outline.map(([a, b]) => [a + x - footprint.x, b + z - footprint.z]);
      rig.collision.add([outline]); g.userData.clinicalFootprint = outline;
    } else clinicalCollision(rig.collision, g);
    return g;
  };
  const [tx, tz, tw, td] = MEETING.table, table = new THREE.Group();
  rounded(table, MAT.wood, 0, .755, 0, tw, .075, td, .09);
  rounded(table, MAT.darkMetal, 0, .711, 0, tw - .035, .018, td - .035, .06);
  for (const x of [-1.35, 1.35]) {
    rounded(table, MAT.woodDark, x, .36, 0, .085, .69, 1.08, .018);
    rounded(table, MAT.darkMetal, x, .027, 0, .35, .054, 1.12, .022);
  }
  block(table, MAT.darkMetal, 0, .45, 0, 2.80, .12, .06);
  for (const x of [-1.23, 0, 1.23]) {
    rounded(table, MAT.plasticDark, x, .799, 0, .24, .014, .12, .018);
    for (const dx of [-.06, .06]) block(table, MAT.steel, x + dx, .807, 0, .043, .002, .032);
  }
  for (const side of [-1, 1]) {
    rounded(table, MAT.plasticDark, side * 1.30, .81, side * .38, .11, .025, .08, .014);
    tube(table, [[side * 1.30, .82, side * .38], [side * 1.30, .94, side * .38],
      [side * 1.28, 1.02, side * .25]], .006, MAT.plasticDark);
  }
  table.userData.meetingFurniture = 'table'; install(table, '中央长桌', tx, tz);
  // Identical chairs in a row share the exact projected outline.
  const chairFootprints = new Map();
  for (const [x, z, yaw] of MEETING.chairs) {
    const reference = chairFootprints.get(yaw);
    const seat = install(reusableModel('meeting-chair', chair), '软包会议椅', x, z, yaw, 0, reference);
    if (!reference) chairFootprints.set(yaw, { x, z, outline: seat.userData.clinicalFootprint });
  }

  const [sx, sz, sw, sd] = MEETING.stage, stage = new THREE.Group();
  rounded(stage, MAT.wood, 0, .09, 0, sw, .18, sd, .018);
  // The full-length step meets the slab edge without an overlapping top face.
  rounded(stage, MAT.wood, sw / 2 + .14, .045, 0, .28, .09, sd - .04, .015);
  stage.userData.meetingFurniture = 'stage'; install(stage, '靠墙低讲台', sx, sz, Math.PI);
  const lectern = new THREE.Group();
  rounded(lectern, MAT.darkMetal, 0, .038, 0, .74, .075, .62, .025);
  rounded(lectern, MAT.laminate, 0, .47, .11, .71, .88, .095, .025);
  for (const side of [-1, 1]) rounded(lectern, MAT.woodDark, side * .335, .49, 0, .055, .87, .47, .02);
  const top = rounded(lectern, MAT.wood, 0, .96, -.015, .82, .055, .64, .03);
  top.rotation.x = -.08;
  const pc = computer({ scale: .59 }); pc.position.set(.025, .983, -.05); pc.rotation.y = Math.PI;
  pc.children[0].material = presentationMaterial();
  component(pc, '讲话桌电脑', 'meetingComputer'); lectern.add(pc);
  const emblem = hospitalLogo(); emblem.position.set(0, .53, .171); emblem.scale.setScalar(.63);
  emblem.name = '讲话桌正面医院院徽'; component(emblem, emblem.name, 'meetingEmblem'); lectern.add(emblem);
  tube(lectern, [[-.28, .99, .05], [-.28, 1.15, .05], [-.23, 1.20, -.08]], .008, MAT.plasticDark);
  lectern.userData.meetingFurniture = 'lectern';
  install(lectern, '斜置讲话桌与电脑', ...MEETING.lectern, .18);

  const [wx, wy, wz, ww, wh] = MEETING.screen, display = new THREE.Group();
  rounded(display, MAT.plasticDark, 0, 0, -.018, ww + .075, wh + .075, .065, .025);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), presentationMaterial());
  screen.position.z = .018; display.add(screen); screen.userData.meetingScreen = true;
  display.userData.meetingFurniture = 'screen';
  display.position.set(wx, wy, wz); display.rotation.y = presentationYaw; root.add(display); finishEquipment(display);
  // The east wall has a continuous solid face behind the moved platform.
  for (const z of Array.from({ length: 13 }, (_, i) => 18.24 + i * .34))
    block(root, z % 1 < .5 ? finish.greige : MAT.wood, 43.895, 1.48, z, .018, 2.70, .28);
  rig.exhibit('急诊示教会议室', '二层 / 医护教学', '东墙大屏居中，东南角设院徽讲话桌；低讲台连成整体，北侧入口保留方形空地。中央长桌两侧各6席，西端另设2席朝向讲台。', 41.28, 20.60);
  root.userData.layout = MEETING;
  root.userData.originalDoorAxes = floor.doors.filter(d => [d.a, d.b].some(([x, z]) =>
    x >= 34.75 && x <= 44.0 && z >= 16.55 && z <= 22.75)).map(d => [d.a, d.b]);
  return root;
}
