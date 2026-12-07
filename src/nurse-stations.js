import * as THREE from 'three';
import { MAT, canvasTex } from './materials.js';
import { block, rectangle } from './geometry.js';
import { finish, sign } from './finishes.js';
import { finishEquipment, rounded } from './clinical-models.js';
import { computer, officeChair } from './props.js';
import { placePhone, placePrinter } from './office-devices.js';

const WEST = Math.PI / 2;
const EAST = -WEST;
const WORKTOP = .76;
const UNDERSIDE = WORKTOP - .045;

const stations = {
  resuscitation: {
    unit: '抢救大厅', summary: ['抢救床位', '转运协作', '物资联络'],
    face: [24.547, 22.16, -Math.PI / 2], wall: [27.510, 19.46, 2.10],
    // 建筑14：工作台长边及两端回折，保持原内侧工位。
    counter: {
      front: [24.56, 19.62, EAST], runs: [[.75, 1.68], [4.26, .80], [.30, 1.17]],
      ledge: [1.85, 4.85], drawers: [2.56],
      seats: [[25.07, 21.07, WEST], [25.07, 23.22, WEST]],
      printer: [25.82, 19.995], phone: [24.95, 19.995],
    },
  },
  infusion: {
    unit: '输液区', summary: ['成人输液', '儿童输液', '隔离用房'],
    face: [20.811, 19.69, Math.PI / 2], wall: [18.642, 20.84, 1.50],
  },
  ward: {
    unit: '急诊病房', summary: ['病房床位', '护理交接', '探视信息'],
    face: [30.404, 11.42, Math.PI / 2], wall: [27.690, 11.00, 2.12],
    // 建筑16：病房护士站朝东，北端向内回折。
    counter: {
      front: [30.391, 14.491, WEST], runs: [[5.732, .80], [.75, 2.701]],
      ledge: [1.60, 4.70], drawers: [1.78, 3.92],
      // Stagger the two seats at the return so their bases clear each other.
      seats: [[28.76, 8.44, 0], [29.85, 9.73, EAST], [29.85, 11.65, EAST], [29.85, 13.74, EAST]],
      printer: [30.04, 8.38], phone: [29.99, 10.50, EAST],
    },
  },
  eicu: {
    unit: 'EICU', summary: ['监护床位', '护理交接', '床旁设备'],
    face: [3.478, 24.86, -Math.PI / 2], wall: [5.910, 25.05, 2.14],
    // 建筑16：EICU 护士站朝西，北端短台承托共用设备。
    counter: {
      front: [3.49, 22.48, EAST], runs: [[.76, 2.46], [4.22, .75]],
      ledge: [2.12, 4.69], drawers: [2.72],
      seats: [[3.98, 24.06, WEST], [3.98, 26.20, WEST]],
      printer: [5.25, 22.86], phone: [4.55, 22.86],
    },
  },
};

function worktop(group, outline) {
  const points = outline.map(([x, z]) => new THREE.Vector2(x, -z));
  const shape = new THREE.Shape();
  for (const [i, corner] of points.entries()) {
    const before = points.at(i - 1).clone().sub(corner);
    const after = points[(i + 1) % points.length].clone().sub(corner);
    before.setLength(Math.min(.08, before.length() / 2)).add(corner);
    after.setLength(Math.min(.08, after.length() / 2)).add(corner);
    if (i === 0) shape.moveTo(before.x, before.y);
    else shape.lineTo(before.x, before.y);
    shape.quadraticCurveTo(corner.x, corner.y, after.x, after.y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: WORKTOP - UNDERSIDE, bevelEnabled: false, curveSegments: 6 });
  const slab = new THREE.Mesh(geometry, MAT.corian);
  slab.position.y = UNDERSIDE;
  slab.rotation.x = -Math.PI / 2;
  group.add(slab);
}

function receptionLedge(group, start, end) {
  const height = .99, transition = .38;
  const shape = new THREE.Shape();
  shape.moveTo(start, WORKTOP);
  shape.lineTo(start + transition, height);
  shape.lineTo(end - transition, height);
  shape.lineTo(end, WORKTOP);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: .24, bevelEnabled: false });
  const ledge = new THREE.Mesh(geometry, MAT.corian);
  ledge.position.z = -.254;
  group.add(ledge);
}

function drawerPedestal(group, x) {
  const z = -.47, plinth = .06;
  block(group, finish.greige, x, (UNDERSIDE + plinth) / 2, z, .43, UNDERSIDE - plinth, .45);
  block(group, finish.skirting, x, plinth / 2, z + .025, .37, plinth, .36);
  for (const y of [.17, .365, .56]) {
    rounded(group, finish.quartz, x, y, z - .229, .408, .184, .024, .009);
    block(group, MAT.aluminium, x, y + .050, z - .245, .115, .015, .016);
  }
}

export function furnishNurseStation(rig, floor, id) {
  const { unit, counter } = stations[id];
  const { front: [x, z, yaw], runs, ledge, drawers, seats, printer, phone } = counter;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const outline = [], footprints = [];
  let length = 0;
  for (const [width, depth] of runs) {
    outline.push([length, -depth], [length + width, -depth]);
    const centre = length + width / 2;
    footprints.push(rectangle(x + c * centre - s * depth / 2, z - s * centre - c * depth / 2, width, depth, yaw));
    length += width;
  }
  if (!footprints.every(footprint => rig.reserve(footprint, '原图固定工作台'))) return;
  for (const footprint of footprints) rig.collision.add([footprint]);

  const group = new THREE.Group();
  group.name = `${unit} · 护士站工作台`;
  worktop(group, [[0, 0], [length, 0], ...outline.reverse()]);
  receptionLedge(group, ...ledge);

  // The privacy panel occupies only the first 95 mm of the public edge.
  // End panels and drawer pedestals keep each staff-side knee bay clear.
  const toeGap = .17;
  rounded(group, MAT.wood, length / 2, (toeGap + UNDERSIDE) / 2, -.064,
    length - .10, UNDERSIDE - toeGap, .060, .018);
  rounded(group, finish.teal, length / 2, UNDERSIDE - .017, -.038, length - .13, .022, .016, .006);
  for (const [at, depth] of [[.055, runs[0][1]], [length - .055, runs.at(-1)[1]]]) {
    rounded(group, finish.quartz, at, UNDERSIDE / 2, -depth / 2, .042, UNDERSIDE,
      depth - .13, .014);
  }
  for (const at of drawers) drawerPedestal(group, at);
  rig.place(finishEquipment(group), x, z, yaw);

  for (const [atX, atZ, heading] of seats) {
    const pc = computer({ scale: .81 });
    pc.position.set(atX, WORKTOP, atZ);
    pc.rotation.y = heading;
    rig.group.add(pc);
    const chair = officeChair();
    chair.name = `${unit} · 护士站工位椅`;
    rig.place(chair, atX + Math.sin(heading) * .58, atZ + Math.cos(heading) * .58,
      heading + Math.PI, [.52, .53]);
  }
  placePrinter(rig.group, `station-${id}`, printer[0], WORKTOP, printer[1]);
  placePhone(rig.group, `station-${id}`, phone[0], WORKTOP, phone[1], phone[2]);
  dressNurseStation(rig.group, floor, id);
}

const clocks = new Set();
export function updateNursingClocks(now = new Date()) {
  const second = Math.floor(now.getTime() / 1000);
  for (const clock of clocks) {
    if (clock.second === second) continue;
    clock.second = second;
    const c = clock.map.image.getContext('2d');
    c.fillStyle = '#1d4d56'; c.fillRect(700, 17, 300, 46);
    c.fillStyle = '#b8e8dc'; c.textAlign = 'right';
    c.font = '500 29px ui-monospace, monospace';
    clock.currentTime = [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map(value => String(value).padStart(2, '0')).join(':');
    c.fillText(clock.currentTime, 974, 52);
    clock.map.needsUpdate = true;
  }
}

function screenMaterial(unit, summary) {
  const map = canvasTex(1024, 576, (c, w, h) => {
    const background = c.createLinearGradient(0, 0, w, h);
    background.addColorStop(0, '#102d38');
    background.addColorStop(1, '#1c4e54');
    c.fillStyle = background;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#1d4d56';
    c.fillRect(0, 0, w, 142);
    c.fillStyle = '#71b8ae';
    c.fillRect(42, 44, 6, 67);
    const font = '"PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillStyle = '#d1e9e5';
    c.font = `500 24px ${font}`;
    c.fillText('丹阳市人民医院', 67, 59);
    c.fillStyle = '#f1faf8';
    c.font = `700 42px ${font}`;
    c.fillText('护理信息总览', 67, 112);
    c.font = `600 35px ${font}`;
    c.textAlign = 'right';
    c.fillText(unit, 974, 101);
    c.textAlign = 'left';
    summary.forEach((label, i) => {
      const x = 42 + i * 317;
      c.fillStyle = '#255360';
      c.fillRect(x, 204, 304, 250);
      c.fillStyle = '#83d1c5';
      c.font = '600 34px ui-monospace, monospace';
      c.fillText(`0${i + 1}`, x + 26, 263);
      c.fillStyle = '#effaf8';
      c.font = `650 38px ${font}`;
      c.fillText(label, x + 26, 350);
      c.fillStyle = '#57938f';
      c.fillRect(x + 26, 393, 62, 4);
    });
    c.fillStyle = '#a2d4ce';
    c.font = `500 24px ${font}`;
    c.fillText('护士站 · NURSE STATION', 42, 527);
    c.textAlign = 'right';
    c.fillText('场景示意', 974, 527);
  });
  const clock = { map, second: null, currentTime: '' };
  clocks.add(clock);
  map.addEventListener('dispose', () => clocks.delete(clock));
  updateNursingClocks();
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  material.userData.nursingClock = clock;
  return material;
}

export function dressNurseStation(group, floor, id) {
  const { unit, summary, face: [x, z, yaw], wall: [wallX, wallZ, width] } = stations[id];
  const root = new THREE.Group();
  root.name = '护士站';
  root.userData.nurseStation = { id, unit };
  group.add(root);

  const titleWidth = 1.98, titleHeight = .38;
  const title = sign(root, x - Math.sin(yaw) * .21, floor.ceiling - .27, z, yaw, titleWidth, titleHeight, '护士站', 'NURSE STATION', {
    theme: 'light', kind: 'station', back: { title: '护士站', sub: 'NURSE STATION' },
  });
  title.userData.nurseHeader = true;
  for (const side of [-1, 1]) block(title, MAT.aluminium, side * titleWidth * .36, .233, 0, .018, .091, .018);

  const display = new THREE.Group();
  display.name = '护理信息大屏';
  display.userData.nurseDisplay = { width, wallX, wallZ };
  display.position.set(wallX + Math.sin(yaw) * .026, 2.06, wallZ);
  display.rotation.y = yaw;
  root.add(display);
  const height = width * 9 / 16;
  rounded(display, finish.teal, 0, 0, -.017, width + .12, height + .10, .055, .025);
  rounded(display, MAT.darkMetal, 0, 0, .011, width + .04, height + .04, .041, .016);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(width, height), screenMaterial(unit, summary));
  screen.position.z = .033;
  screen.userData.nurseScreen = true;
  display.add(screen);
  finishEquipment(root);
}
