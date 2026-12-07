import * as THREE from 'three';
import { MAT, canvasTex } from './materials.js';
import { block, prism, rectangle } from './geometry.js';
import { finish, sign } from './finishes.js';
import { counterCorner, finishEquipment, rounded } from './clinical-models.js';
import { computer, officeChair } from './props.js';
import { placePhone, placePrinter } from './office-devices.js';

const WEST = Math.PI / 2;
const EAST = -WEST;
const WORKTOP = .76;
const HIGH_TOP = .99;
const TOP_THICKNESS = .045;
const UNDERSIDE = WORKTOP - TOP_THICKNESS;
const FRONT = -.016;
const FRONT_RADIUS = .095;
const WORKTOP_RADIUS = .08;
const WORKTOP_CURVE_SEGMENTS = 6;
const FACE_DEPTH = .038;
const TRIM_HEIGHT = .016;
const TRIM_DEPTH = .007;
const PLINTH_INSET = .009;
const PLINTH = .060;
const SHELF_DEPTH = .30;
const RETURN_WIDTH = SHELF_DEPTH + FRONT;

const stations = {
  resuscitation: {
    unit: '抢救大厅', summary: ['抢救床位', '转运协作', '物资联络'],
    face: [24.547, 22.16, -Math.PI / 2], wall: [27.510, 19.46, 2.10],
    // 建筑14：工作台长边及两端回折，保持原内侧工位。
    counter: {
      front: [24.56, 19.62, EAST], runs: [[.75, 1.68], [4.26, .80], [.30, 1.17]],
      highEnd: 2.10, drawers: [2.56],
      seats: [[25.07, 21.07, WEST], [25.07, 23.22, WEST]],
      printer: [25.82, 20.095], phone: [24.95, 20.055],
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
      // Low end joins the wall at x=27.690.
      wallEnd: { side: 1, depth: 2.701 },
      highEnd: 2.68, drawers: [1.78, 3.92],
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
      // High end joins the near face of the masonry pier at x=5.688.
      wallEnd: { side: -1, depth: 2.198 },
      highEnd: 1.96, drawers: [2.72],
      seats: [[3.98, 24.06, WEST], [3.98, 26.20, WEST]],
      printer: [5.25, 22.96], phone: [4.55, 22.885],
    },
  },
};

function worktop(group, outline) {
  const points = outline.map(([x, z]) => new THREE.Vector2(x, -z));
  const shape = new THREE.Shape();
  for (const [i, corner] of points.entries()) {
    const before = points.at(i - 1).clone().sub(corner);
    const after = points[(i + 1) % points.length].clone().sub(corner);
    before.setLength(Math.min(WORKTOP_RADIUS, before.length() / 2)).add(corner);
    after.setLength(Math.min(WORKTOP_RADIUS, after.length() / 2)).add(corner);
    if (i === 0) shape.moveTo(before.x, before.y);
    else shape.lineTo(before.x, before.y);
    shape.quadraticCurveTo(corner.x, corner.y, after.x, after.y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: TOP_THICKNESS, bevelEnabled: false,
    curveSegments: WORKTOP_CURVE_SEGMENTS });
  const slab = new THREE.Mesh(geometry, MAT.corian);
  slab.position.y = UNDERSIDE;
  slab.rotation.x = -Math.PI / 2;
  group.add(slab);
}

function profilePanel(group, material, profile, z, depth) {
  const shape = new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  const panel = new THREE.Mesh(geometry, material);
  panel.position.z = z;
  group.add(panel);
  return panel;
}

function frontCorner(x, side, radius = FRONT_RADIUS) {
  return counterCorner(x, FRONT - FRONT_RADIUS, side, radius);
}

function cornerBand(group, material, x, side, radius, depth, low, high) {
  const outer = frontCorner(x, side, radius);
  const inner = frontCorner(x, side, radius - depth).reverse();
  prism(group, [[...outer, ...inner]], low, high, material);
}

function publicCounterFace(group, length, highEnd, lowStart, returnEnd) {
  const left = FRONT_RADIUS, right = length - FRONT_RADIUS;
  const { lerp, smoothstep, clamp } = THREE.MathUtils;
  const heightAt = x => lerp(HIGH_TOP, WORKTOP, smoothstep(x, highEnd, lowStart));
  const bend = Array.from({ length: 25 }, (_, i) => {
    const x = lerp(highEnd, lowStart, i / 24);
    return [x, heightAt(x)];
  });
  const profile = [[left, HIGH_TOP], ...bend, [right, WORKTOP]];
  const underside = profile.map(([x, y]) => [x, y - TOP_THICKNESS]);
  const trim = underside.map(([x, y]) => [x, y - TRIM_HEIGHT]);
  profilePanel(group, finish.panel, [[left, PLINTH], ...underside, [right, PLINTH]], FRONT - FACE_DEPTH, FACE_DEPTH);
  profilePanel(group, finish.teal, [...underside, ...trim.reverse()], FRONT + .001 - TRIM_DEPTH, TRIM_DEPTH);
  block(group, MAT.wardrobePlinth, length / 2, PLINTH / 2, FRONT - PLINTH_INSET - FACE_DEPTH / 2,
    right - left, PLINTH, FACE_DEPTH);
  const panels = Math.round((right - left) / 1.24);
  const jointBottom = PLINTH + .012;
  for (let i = 1; i < panels; i++) {
    const x = left + (right - left) * i / panels;
    const top = heightAt(x) - TOP_THICKNESS - .020;
    block(group, MAT.wardrobeUpper, x, (jointBottom + top) / 2, FRONT, .004, top - jointBottom, .002);
  }

  // Ease both ends of the bend into the flat tops. Give the curved cap the
  // corresponding surface normals so it still looks smooth at a shallow angle.
  const capProfile = [...bend, ...underside.slice(1, -1).reverse()];
  const capPanel = profilePanel(group, MAT.corian, capProfile, -SHELF_DEPTH, SHELF_DEPTH + FRONT);
  const { position, normal } = capPanel.geometry.attributes;
  const span = lowStart - highEnd;
  for (let i = 0; i < normal.count; i++) {
    if (Math.abs(normal.getY(i)) < .5) continue;
    const t = clamp((position.getX(i) - highEnd) / span, 0, 1);
    const slope = (WORKTOP - HIGH_TOP) * 6 * t * (1 - t) / span;
    const y = Math.sign(normal.getY(i)) / Math.hypot(1, slope);
    normal.setXYZ(i, -slope * y, y, 0);
  }
  // The level part is one L-shaped slab. Its inner corner curves around the
  // working area and its outer edge follows the cabinet face to the return end.
  const innerRadius = .075;
  const inner = counterCorner(RETURN_WIDTH + innerRadius, -SHELF_DEPTH - innerRadius, -1, innerRadius).reverse();
  const cap = [[highEnd, FRONT], ...frontCorner(left, -1), [0, -returnEnd], [RETURN_WIDTH, -returnEnd],
    ...inner, [highEnd, -SHELF_DEPTH]];
  prism(group, [cap], HIGH_TOP - TOP_THICKNESS, HIGH_TOP, MAT.corian);
}

function wallEndCap(group, x, side, depth, wallDepth) {
  // Follow the exact rounded worktop edge; fill only the bit above the narrow
  // outer panel so the trim meets the wall without overlapping the worktop.
  const inside = x - side * FACE_DEPTH;
  const curve = new THREE.QuadraticBezierCurve(new THREE.Vector2(x, -depth + WORKTOP_RADIUS),
    new THREE.Vector2(x, -depth), new THREE.Vector2(x - side * WORKTOP_RADIUS, -depth));
  const points = curve.getPoints(WORKTOP_CURVE_SEGMENTS);
  const line = [];
  for (const [i, point] of points.entries()) {
    if ((x - point.x) * side > FACE_DEPTH) {
      const previous = points[i - 1];
      const fraction = (inside - previous.x) / (point.x - previous.x);
      line.push([inside, THREE.MathUtils.lerp(previous.y, point.y, fraction)]);
      break;
    }
    line.push([point.x, point.y]);
  }
  prism(group, [[...line, [inside, -wallDepth], [x, -wallDepth]]], UNDERSIDE, WORKTOP, MAT.corian);
}

function wrapCounterEnds(group, ends) {
  const cornerDepth = FRONT_RADIUS - FRONT;
  for (const { x, side, depth, height, end } of ends) {
    const cornerX = x - side * FRONT_RADIUS;
    const soffit = height - TOP_THICKNESS;
    const sideX = x - side * FACE_DEPTH / 2;
    const trimX = x + side * (.001 - TRIM_DEPTH / 2);
    cornerBand(group, MAT.wardrobePlinth, cornerX, side, FRONT_RADIUS - PLINTH_INSET, FACE_DEPTH, 0, PLINTH);
    cornerBand(group, finish.panel, cornerX, side, FRONT_RADIUS, FACE_DEPTH, PLINTH, soffit);
    cornerBand(group, finish.teal, cornerX, side, FRONT_RADIUS + .001, TRIM_DEPTH, soffit - TRIM_HEIGHT, soffit);
    const z = -(end + cornerDepth) / 2, span = end - cornerDepth;
    block(group, MAT.wardrobePlinth, sideX - side * PLINTH_INSET, PLINTH / 2, z, FACE_DEPTH, PLINTH, span);
    block(group, finish.panel, sideX, (PLINTH + soffit) / 2, z, FACE_DEPTH, soffit - PLINTH, span);
    block(group, finish.teal, trimX, soffit - TRIM_HEIGHT / 2, z, TRIM_DEPTH, TRIM_HEIGHT, span);
    if (height === WORKTOP && end > depth - WORKTOP_RADIUS) wallEndCap(group, x, side, depth, end);
  }
}

function staffStorage(group, highEnd, returnEnd, againstWall) {
  const clearance = HIGH_TOP - TOP_THICKNESS - WORKTOP;
  const shelfZ = (FRONT - FACE_DEPTH - SHELF_DEPTH) / 2;
  const depth = SHELF_DEPTH + FRONT - FACE_DEPTH;
  const y = WORKTOP + clearance / 2;
  block(group, finish.cladding, highEnd * .52, y, shelfZ, .022, clearance, depth);
  if (!againstWall) block(group, finish.cladding, (FACE_DEPTH + RETURN_WIDTH) / 2, y, -returnEnd + .011,
    RETURN_WIDTH - FACE_DEPTH, clearance, .022);

  // A few short stacks make the usable depth of the open shelf visible.
  for (const [portion, colour] of [[.30, MAT.wardrobeUpper], [.74, finish.greige]]) {
    const x = highEnd * portion;
    block(group, colour, x, WORKTOP + .008, -.190, .31, .016, .200);
    block(group, MAT.bedSheet, x, WORKTOP + .024, -.185, .275, .016, .171);
  }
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
  const { front: [x, z, yaw], runs, wallEnd, highEnd, drawers, seats, printer, phone } = counter;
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
  const lowStart = highEnd + .48, shelfBack = FRONT - FACE_DEPTH + .002;
  const ends = [[0, -1, runs[0][1], HIGH_TOP], [length, 1, runs.at(-1)[1], WORKTOP]].map(([x, side, depth, height]) => ({
    x, side, depth, height, end: side === wallEnd?.side ? wallEnd.depth : depth - WORKTOP_RADIUS,
  }));
  // Turn the lower top in behind the high return's fascia, leaving a shelf
  // floor while keeping the low slab out of the finished outer face.
  const inside = FACE_DEPTH - .002;
  outline[0][0] = inside;
  worktop(group, [[inside, shelfBack], [lowStart - .12, shelfBack], [lowStart, FRONT],
    ...frontCorner(length - FRONT_RADIUS, 1), ...outline.reverse()]);
  publicCounterFace(group, length, highEnd, lowStart, ends[0].end);
  wrapCounterEnds(group, ends);
  staffStorage(group, highEnd, ends[0].end, wallEnd?.side === -1);

  // The face reaches the floor on the public side; the knee bays remain open inside.
  for (const [at, depth] of [[.055, runs[0][1]], [length - .055, runs.at(-1)[1]]]) {
    rounded(group, finish.panel, at, UNDERSIDE / 2, -(depth + .058) / 2, .042, UNDERSIDE, depth - .132, .012);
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
