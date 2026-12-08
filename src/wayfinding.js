import { MAT } from './render/materials/palette.js';
import { sign } from './models/signage/framed-sign.js';
import { block } from './render/geometry/mesh-primitives.js';
import { CollisionMap } from './scene/spatial/collision-map.js';
import { inPolygon, rectangle, span } from './scene/spatial/polygons.js';
import { queueDisplay } from './models/displays/queue-display.js';
import { fireCabinetMounts } from './wall-fixtures.js';
import { medicalDoorDimensions } from './medical-doors.js';

// Purpose controls colour independently of the face layout (kind).
const hangingThemes = { direction: 'wayfinding', reminder: 'emergency', identity: 'clinical' };

// Main-plan thresholds (建筑14–16), facing the visitor before crossing to a
// different public area. Normal points towards the forward face's approach.
// The two exterior approaches lack a soffit: suspend only on the indoor side.
export const AREA_GATES = {
  1: [
    { id: 'hall-clinics', at: [8.699, 37.5605], normal: [1, 0], width: 3.10,
      front: '急诊诊室 · 医技 · 药房', rear: '急救大厅 · 挂号收费', sub: '诊室 / CT / DR / 取药', backSub: '挂号收费 / 预检分诊 / 出口' },
    { id: 'hall-inpatient', at: [27.599, 37.5135], normal: [-1, 0], width: 3.10, sides: [1],
      front: '内科住院部 · 病员电梯', rear: '急救大厅 · 挂号收费', sub: '经急救平台前往住院部', backSub: '预检分诊 / 急诊出口' },
    { id: 'hall-resuscitation', at: [22.4725, 35.399], normal: [0, 1], width: 2.90, sides: [1],
      front: '抢救大厅 · 抢救观察', rear: '急救大厅 · 挂号收费', sub: '危重症救治 / 抢救床位', backSub: '预检分诊 / 急诊出口' },
    { id: 'inpatient-entry', at: [41.9985, 29.936], normal: [0, -1], width: 3.10, sides: [1],
      front: '急救平台 · 急诊大厅', rear: '内科住院部 · 探视门厅', sub: '出门后右转前往急诊', backSub: '导医 / 病员电梯' },
    { id: 'north-inpatient', at: [34.798, 15.4395], normal: [-1, 0], width: 2.10,
      front: '住院部 · 病员电梯', rear: '急诊医技 · 急诊电梯', sub: '探视门厅 / 导医', backSub: 'CT / DR / 急诊诊室' },
    { id: 'imaging-east', at: [38.068, 6.9005], normal: [1, 0], width: 2.10,
      front: '急诊医技 · CT / DR', rear: '病员电梯 · 住院部', sub: '影像检查 / 急诊药房', backSub: '经电梯厅前往探视门厅' },
    // 建筑14 M1523 east door and the paired north door. Read the campus
    // directions while approaching from indoors; do not mirror them on return.
    { id: 'campus-northeast', at: [59.999, 4.138], normal: [-1, 0], width: 1.35, height: .60, sides: [1],
      front: '门诊大楼方向指引', rear: '急诊医技 · 病员电梯', sub: '', backSub: '返回本楼',
      items: [
        { arrow: 'arrow-left', label: 'PET-CT  高压氧  中心试验室' },
        { arrow: 'arrow-up', label: '门诊大楼  行政办公楼' },
        { arrow: 'arrow-right', label: '发热门诊  感染科' },
      ] },
    { id: 'campus-northwest', at: [7.5375, 0], normal: [0, 1], width: 2.00, height: .60, sides: [1],
      front: '西北门院区方向指引', rear: '急诊药房 · 急诊电梯', sub: '', backSub: '返回本楼',
      items: [
        { arrow: 'arrow-left', label: '院内停车场  西大门' },
        { arrow: 'arrow-up', label: '外科大楼  消供中心' },
        { arrow: 'arrow-right', label: 'PET-CT  高压氧' },
      ] },
  ],
  2: [
    { id: 'lift-infusion', at: [40.044, 14.37], normal: [0, -1], width: 2.60, corridorTurn: true,
      front: '输液区 · 急诊手术', rear: '病员电梯厅', sub: '出门右转 / DSA', backSub: '病员电梯 / 楼层导览', arrow: 'arrow-right' },
    // The door at 28.8245, 14.4 belongs to the isolation room, not a public
    // infusion entrance. Use the reviewed west entrance for public guidance.
    { id: 'west-infusion', at: [11.043, 15.583], normal: [-1, 0], width: 2.10, sides: [1],
      front: '输液区 · 护士站', rear: '急诊电梯 · 急诊手术', sub: '儿童输液 / 成人输液', backSub: 'JZ1 / JZ2 / 手术及DSA' },
    { id: 'surgery', at: [4.801, 23.749], normal: [1, 0], width: 1.75, sides: [1],
      front: '急诊手术室', rear: '急诊电梯 · 输液区', sub: '手术区入口', backSub: 'JZ1 / JZ2 / 输液护理' },
    { id: 'lab', at: [46.9985, 5.499], normal: [0, 1], width: 2.80, sides: [1],
      front: '急诊检验 · 检验大厅', rear: '输液区 · 病员电梯', sub: '检验大厅入口', backSub: '出门后右转前往输液区', backArrow: 'arrow-right' },
    { id: 'dsa', at: [14.290, 34.0045], normal: [-1, 0], width: 1.75, sides: [1],
      front: 'DSA · 介入检查', rear: '急诊电梯 · 输液区', sub: 'DSA通道入口', backSub: '出门后右转前往急诊电梯', backArrow: 'arrow-right' },
  ],
  3: [
    { id: 'lift-ward', at: [40.014, 14.37], normal: [0, -1], width: 2.60, corridorTurn: true,
      front: '急诊病房 · 护士站', rear: '病员电梯厅', sub: '出门右转 / EICU', backSub: '病员电梯 / 楼层导览', arrow: 'arrow-right' },
    { id: 'eicu', at: [5.781, 21.5495], normal: [1, 0], width: 2.35, sides: [1],
      front: 'EICU · 急诊重症监护', rear: '急诊电梯 · 病房', sub: '重症监护 / 护士站', backSub: 'JZ1 / JZ2 / 急诊病房' },
    { id: 'eicu-preparation', at: [7.404, 35.399], normal: [0, -1], width: 2.50, sides: [1],
      front: 'EICU · 医护准备', rear: '急诊电梯 · 病房', sub: '医护准备区入口', backSub: 'JZ1 / JZ2 / 急诊病房' },
  ],
};

// 建筑15：急诊手术室三门、DSA手术室两门与东侧通道门
// 采用同一蓝色横牌。按门洞定位，避免按最近房间漏掉刷手通道。
const surgicalDoorSigns = [
  { at: [2.4425, 24.691], normal: [0, -1], title: '急诊手术室' },
  { at: [1.1475, 31.001], normal: [0, 1], title: '急诊手术室' },
  { at: [-.030, 26.3315], normal: [-1, 0], title: '急诊手术室' },
  { at: [21.300, 34.0045], normal: [1, 0], title: 'DSA通道' },
  { at: [15.949, 35.399], normal: [0, -1], title: 'DSA手术室' },
  { at: [21.300, 36.6435], normal: [1, 0], title: 'DSA手术室' },
];

export function surgicalDoorSign(floor, edge) {
  return floor.id === 2 ? surgicalDoorSigns.find(spec => Math.hypot(edge.x - spec.at[0], edge.z - spec.at[1]) < .02) : null;
}

export function* areaGateSigns(signs, floor, incremental) {
  for (const gate of AREA_GATES[floor.id]) {
    const door = floor.doors.find(d => Math.hypot((d.a[0] + d.b[0]) / 2 - gate.at[0],
      (d.a[1] + d.b[1]) / 2 - gate.at[1]) < .02);
    if (!door) throw new Error(`区域导向缺少原图门洞：${floor.id}F / ${gate.id}`);
    for (const side of gate.sides || [1, -1]) signs.gateway(gate, span(door.a, door.b), side);
    if (incremental) yield;
  }
}

// Signs have their own clearance check: a door appears as a header at sign
// height, but a sign should never add an obstacle to the walking collision map.
export function wayfinding(group, floor, decks) {
  const clearance = new CollisionMap([...floor.slab, ...decks]);
  const medicalClearance = new CollisionMap([...floor.slab, ...decks]);
  const structure = new CollisionMap(floor.soffit);
  const solid = [...floor.walls, ...floor.columns, ...(floor.glassPartitions || [])];
  const addStructure = polygon => { clearance.add(polygon); structure.add(polygon); };
  for (const polygon of solid) addStructure(polygon);
  // Glazing occupies its original opening; retrofit-frame reference strokes
  // must not add another obstruction on the corridor side.
  for (const opening of [...floor.windows, ...floor.doors]) {
    const edge = span(opening.a, opening.b);
    const depth = Math.max(.055, opening.depth || .18);
    addStructure([rectangle(edge.x, edge.z, edge.length, depth, edge.yaw)]);
  }
  for (const lift of floor.lifts) {
    // Include the landing face: an open shaft must not widen the measured aisle.
    const [x, z] = lift.front, [nx, nz] = lift.normal;
    const [a, b, c, d] = lift.bounds;
    const left = nx < 0 ? Math.min(a, x - .12) : a;
    const right = nx > 0 ? Math.max(c, x + .12) : c;
    const north = nz < 0 ? Math.min(b, z - .12) : b;
    const south = nz > 0 ? Math.max(d, z + .12) : d;
    structure.add([rectangle((left + right) / 2, (north + south) / 2, right - left, south - north)]);
  }
  for (const cabinet of fireCabinetMounts(floor.id)) {
    clearance.add([rectangle(cabinet.x, cabinet.z, cabinet.width + .24, .32, cabinet.yaw)]);
  }
  // Keep wall boards and queue displays outside the parked medical leaf and
  // its operator housing. This reservation affects signs, not walking space.
  for (const opening of floor.doors.filter(d => d.medicalSlide)) {
    const edge = span(opening.a, opening.b);
    const { direction, face } = opening.medicalSlide;
    const { travel, leafWidth, standoff } = medicalDoorDimensions(edge.length, 0, opening.medicalSlide);
    const along = direction * travel, normal = face * (opening.depth / 2 + standoff + .055);
    medicalClearance.add([rectangle(edge.x + edge.dx * along - edge.dz * normal,
      edge.z + edge.dz * along + edge.dx * normal, leafWidth + .10, .22, edge.yaw)]);
  }

  const faces = [];
  for (const polygon of [...floor.walls, ...floor.columns]) {
    for (const ring of polygon) {
      for (let i = 0; i < ring.length; i++) {
        const start = ring[i];
        const edge = span(start, ring[(i + 1) % ring.length]);
        if (edge.length >= .48) faces.push({ start, ...edge });
      }
    }
  }

  // Clearance alone cannot distinguish an aisle from the inside of a DSA,
  // isolation room or laboratory. Direction boards belong on the approach.
  const clinicalRooms = floor.districts.filter(room => room.poly
    && ['or', 'dsa', 'scrub', 'ct', 'dr', 'control', 'resus', 'lab', 'ward', 'clinic', 'ecg',
      'dental', 'ultrasound', 'treatment', 'pharmacy'].includes(room.kind));
  const publicRooms = floor.districts.filter(room => room.poly
    && ['hall', 'inpatient', 'corridor', 'waiting', 'lift', 'infusion'].includes(room.kind));
  const publicApproach = (x, z) => !clinicalRooms.some(room => inPolygon(room.poly, x, z))
    || publicRooms.some(room => inPolygon(room.poly, x, z));

  function fits(x, z, yaw, width, suspended = false, highLobby = false) {
    const pieces = Math.ceil(width / .072);
    for (let i = 0; i <= pieces; i++) {
      const offset = (i / pieces - .5) * width;
      const a = x + Math.cos(yaw) * offset;
      const b = z - Math.sin(yaw) * offset;
      if (!clearance.clear(a, b, .025)) return false;
      if (!suspended && !medicalClearance.clear(a, b, .025)) return false;
      if (suspended && !floor.soffit.some(p => inPolygon(p, a, b))
        && !(highLobby && floor.id === 1 && inPolygon([floor.atrium], a, b))) return false;
    }
    return true;
  }

  function reserve(x, z, yaw, width) {
    clearance.add([rectangle(x, z, width, .048, yaw)]);
  }

  function corridorCenter(x, z, requestedAxis) {
    if (!structure.clear(x, z, 0)) return null;
    const spans = [];
    for (const axis of requestedAxis ? [requestedAxis] : ['x', 'z']) {
      const dx = axis === 'x' ? 1 : 0, dz = axis === 'z' ? 1 : 0;
      const edge = direction => {
        let near = 0, far = 0;
        while (far < 12 && structure.clear(x + dx * far * direction, z + dz * far * direction, 0)) {
          near = far; far += .08;
        }
        if (far >= 12) return null;
        for (let i = 0; i < 12; i++) {
          const middle = (near + far) / 2;
          if (structure.clear(x + dx * middle * direction, z + dz * middle * direction, 0)) near = middle;
          else far = middle;
        }
        return (axis === 'x' ? x : z) + direction * (near + far) / 2;
      };
      const min = edge(-1), max = edge(1);
      if (min === null || max === null || max - min < 1.8 || max - min > 8) continue;
      spans.push({ axis, min, max, middle: (min + max) / 2, width: max - min });
    }
    return spans.sort((a, b) => a.width - b.width)[0] || null;
  }

  function clearSight(ax, az, bx, bz) {
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / .06));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (!structure.clear(ax + (bx - ax) * t, az + (bz - az) * t, .025)) return false;
    }
    return true;
  }

  function aisleSight(x, z, yaw, width, center) {
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    // The measured axis is the aisle's width, so the board must span that
    // axis. The old early return silently accepted boards parallel to travel.
    if (Math.abs(center.axis === 'x' ? cos : sin) < .985) return false;
    for (const direction of [-1, 1]) {
      let ax = x + (center.axis === 'z' ? direction * 4 : 0);
      let az = z + (center.axis === 'x' ? direction * 4 : 0);
      const approach = corridorCenter(ax, az, center.axis);
      if (!approach || approach.axis !== center.axis) continue;
      if (center.axis === 'x') ax = approach.middle;
      else az = approach.middle;
      if (!clearSight(ax, az, x, z)) continue;
      for (let i = 0; i <= 8; i++) {
        const across = (i / 8 - .5) * width;
        if (!clearSight(ax, az, x + cos * across, z - sin * across)) return false;
      }
    }
    return true;
  }

  // Select the nearest usable face parallel to the intended sign. The rear
  // edge of the board sits just in front of it, with a small mounting gap.
  function wallPose(x, z, yaw, width, fixedWidth = false) {
    const tx = Math.cos(yaw);
    const tz = -Math.sin(yaw);
    let best;
    for (const edge of faces) {
      const align = edge.dx * tx + edge.dz * tz;
      if (Math.abs(align) < .985 || Math.hypot(edge.x - x, edge.z - z) > edge.length / 2 + 1.9) continue;
      const size = Math.min(width, edge.length - .06);
      if (size < width * (fixedWidth ? .999 : .68)) continue;
      const [sx, sz] = edge.start;
      const projected = (x - sx) * edge.dx + (z - sz) * edge.dz;
      for (const shift of [0, -.40, .40, -.80, .80, -1.20, 1.20]) {
        const t = Math.max(size / 2 + .03, Math.min(edge.length - size / 2 - .03, projected + shift));
        const px = sx + t * edge.dx - Math.sign(align) * edge.dz * .038;
        const pz = sz + t * edge.dz + Math.sign(align) * edge.dx * .038;
        const heading = edge.yaw + (align < 0 ? Math.PI : 0);
        const distance = Math.hypot(x - px, z - pz);
        const score = distance + (width - size) * .34;
        if (distance > 1.65 || (best && score >= best.score) || !fits(px, pz, heading, size)) continue;
        best = { x: px, z: pz, yaw: heading, width: size, score };
      }
    }
    return best;
  }

  return {
    mounted(item, x, y, z, yaw, width) {
      width = Math.max(width, item.userData.wallMounted?.width || 0);
      const p = wallPose(x, z, yaw, width, true);
      if (!p) return;
      reserve(p.x, p.z, p.yaw, p.width);
      item.position.set(p.x, y, p.z);
      item.rotation.y = p.yaw;
      group.add(item);
      return item;
    },
    wall(x, y, z, yaw, width, height, title, sub, options) {
      const p = wallPose(x, z, yaw, width);
      if (!p) return null;
      reserve(p.x, p.z, p.yaw, p.width);
      return sign(group, p.x, y, p.z, p.yaw, p.width, height, title, sub, options);
    },
    plaqueRow(x, z, yaw, width, plaques) {
      const p = wallPose(x, z, yaw, width);
      if (!p) return [];
      reserve(p.x, p.z, p.yaw, p.width);
      const gap = .14;
      const size = (p.width - gap * (plaques.length - 1)) / plaques.length;
      const height = size * 3 / 4;
      return plaques.map(({ title, sub = '' }, i) => {
        const shift = (i - (plaques.length - 1) / 2) * (size + gap);
        return sign(group, p.x + Math.cos(p.yaw) * shift, 2.08, p.z - Math.sin(p.yaw) * shift,
          p.yaw, size, height, title, sub, { theme: 'brass', kind: 'plaque' });
      });
    },
    header(edge, y, outward, width, height, title, sub, options) {
      const yaw = edge.yaw + (outward < 0 ? Math.PI : 0);
      const face = (edge.depth || .23) / 2;
      for (const factor of [1, .86, .72]) {
        const size = width * factor;
        for (const gap of [.035, .065, .105, .145, .205, .265]) {
          const offset = face + gap;
          const x = edge.x - edge.dz * offset * outward;
          const z = edge.z + edge.dx * offset * outward;
          if (!fits(x, z, yaw, size)) continue;
          reserve(x, z, yaw, size);
          const plate = sign(group, x, y, z, yaw, size, height, title, sub, options);
          for (const side of [-1, 1]) block(plate, MAT.steel, side * size * .34, 0,
            -gap / 2, .031, .031, gap);
          return plate;
        }
      }
      return null;
    },
    department(edge, outward, name, sliding) {
      const yaw = edge.yaw + (outward < 0 ? Math.PI : 0);
      const nx = -edge.dz * outward, nz = edge.dx * outward;
      const size = sliding ? medicalDoorDimensions(edge.length, 0, sliding) : null;
      const parkingEnd = size ? size.travel + size.overlap : 0;
      for (const side of sliding ? [-sliding.direction, sliding.direction] : [1, -1]) {
        const parking = sliding && side === sliding.direction ? parkingEnd : 0;
        for (const extra of [.40, .72, 1.04].map(gap => gap + parking)) {
          const along = side * (edge.length / 2 + extra);
          const x = edge.x + edge.dx * along + nx * .15;
          const z = edge.z + edge.dz * along + nz * .15;
          const p = wallPose(x, z, yaw, .64, true);
          if (!p || Math.hypot(p.x - x, p.z - z) > .82) continue;
          const tangent = (p.x - edge.x) * edge.dx + (p.z - edge.z) * edge.dz;
          if (Math.abs(tangent) < edge.length / 2 + .34) continue;
          if (sliding && tangent * sliding.direction > 0
            && tangent * sliding.direction < edge.length / 2 + parkingEnd + .34) continue;
          reserve(p.x, p.z, p.yaw, .64);
          const screen = queueDisplay(name);
          screen.userData.queueDisplay = { department: name, width: .62, height: 1.09 };
          screen.position.set(p.x, 1.44, p.z);
          screen.rotation.y = p.yaw;
          group.add(screen);
          const normalX = Math.sin(p.yaw), normalZ = Math.cos(p.yaw);
          const height = Math.min(2.64, floor.ceiling - .47);
          const blade = sign(group, p.x + normalX * .22, height, p.z + normalZ * .22,
            p.yaw + Math.PI / 2, .38, .86, name, '',
            { kind: 'vertical', theme: 'clinical', back: { title: name, sub: '' } });
          blade.name = `${name} · 双面侧向科室牌`;
          blade.userData.departmentBlade = name;
          for (const y of [-.30, .30]) block(blade, MAT.steel, 0, y, 0, .43, .024, .023);
          return { screen, blade };
        }
      }
      return null;
    },
    roomSide(edge, outward, name, sliding) {
      const yaw = edge.yaw + (outward < 0 ? Math.PI : 0);
      const nx = -edge.dz * outward, nz = edge.dx * outward;
      for (const side of [-1, 1]) {
        // Include the track's 30 mm overhang and the sign's wider brackets.
        const cover = sliding ? medicalDoorDimensions(edge.length, 0, sliding).overlap + .07 : 0;
        for (const gap of [.20, .34, .48, .62].map(value => value + cover)) {
          const x = edge.x + edge.dx * side * (edge.length / 2 + gap) + nx * ((edge.depth || .18) / 2 + .045);
          const z = edge.z + edge.dz * side * (edge.length / 2 + gap) + nz * ((edge.depth || .18) / 2 + .045);
          if (!fits(x, z, yaw, .40)) continue;
          reserve(x, z, yaw, .40);
          const plate = sign(group, x, Math.min(2.02, floor.ceiling - .70), z, yaw,
            .40, .88, name, '', { kind: 'vertical', theme: 'clinical', back: { title: name, sub: '' } });
          plate.name = `${name} · 侧边竖牌`;
          for (const y of [-.32, .32]) block(plate, MAT.steel, 0, y, -.034, .44, .025, .09);
          return plate;
        }
      }
      return null;
    },
    warning(edge, doorHeight, outward, title) {
      const light = this.header(edge, Math.min(doorHeight + .51, floor.ceiling - .16), outward,
        1.12, .23, title, '', { theme: title === '放射中' ? 'clinical' : 'emergency', kind: 'warning' });
      if (!light) return null;
      light.name = `${title} · 滚动电子屏`;
      block(light, MAT.plasticDark, 0, 0, -.023, 1.16, .27, .075);
      return light;
    },
    gateway(gate, edge, side) {
      const [doorX, doorZ] = gate.normal;
      const turn = side < 0 && gate.corridorTurn;
      const corridor = turn ? corridorCenter(edge.x - doorX * .78, edge.z - doorZ * .78, doorX ? 'x' : 'z') : null;
      if (turn && !corridor) throw new Error(`电梯入口吊牌缺少走廊净空：${floor.id}F / ${gate.id}`);
      // A side door is a turn from the aisle. Rotate the corridor-side sign
      // so its front's left and its back's right both point into the doorway.
      const [nx, nz] = corridor ? [doorZ, -doorX] : [doorX * side, doorZ * side];
      const originX = corridor?.axis === 'x' ? corridor.middle : edge.x;
      const originZ = corridor?.axis === 'z' ? corridor.middle : edge.z;
      const yaw = Math.atan2(nx, nz), height = gate.height ?? .36, y = floor.ceiling - .09 - height / 2;
      const title = side > 0 ? gate.front : gate.rear;
      const sub = turn ? 'INPATIENT LIFTS' : side > 0 ? gate.sub : gate.backSub;
      const arrow = turn ? 'arrow-left' : (side > 0 ? gate.arrow : gate.backArrow) || 'arrow-up';
      const back = turn ? { title, sub, arrow: 'arrow-right' } : {
        title: side > 0 ? gate.rear : gate.front, sub: side > 0 ? gate.backSub : gate.sub,
        arrow: (side > 0 ? gate.backArrow : gate.arrow) || 'arrow-up', kind: 'standard', items: [],
      };
      const maxWidth = corridor ? Math.min(gate.width, corridor.width - .52) : gate.width;
      const offsets = corridor ? [0, .24, -.24, .48, -.48] : [.48, .64, .82, 1.0];
      for (const factor of [1, .88, .76, .68, .56]) {
        const width = maxWidth * factor;
        for (const offset of offsets) {
          const x = originX + nx * offset, z = originZ + nz * offset;
          if (!publicApproach(x, z) || !fits(x, z, yaw, width, true, true)
            || corridor && !aisleSight(x, z, yaw, width, corridor)) continue;
          reserve(x, z, yaw, width);
          const board = sign(group, x, y, z, yaw, width, height, title, sub,
            { theme: hangingThemes.direction, kind: gate.items ? 'routes' : 'standard', items: gate.items,
              arrow, back: { ...back, theme: hangingThemes.direction } });
          board.name = `区域导向 · ${gate.id} · ${side > 0 ? '去向' : '返回'}`;
          board.userData.hanging = { category: 'direction', theme: hangingThemes.direction, corridor };
          board.userData.areaGate = { id: gate.id, side, at: [edge.x, edge.z], normal: [nx, nz], offset,
            title, sub, arrow, back, suspended: true };
          const roof = floor.id === 1 && inPolygon([floor.atrium], x, z) ? 7.5 : floor.ceiling;
          const rod = roof - y - height / 2 + .01;
          for (const end of [-1, 1]) block(board, MAT.steel, end * width * .37,
            height / 2 + rod / 2, 0, .018, rod, .018);
          return board;
        }
      }
      throw new Error(`区域入口吊牌无可用净空：${floor.id}F / ${gate.id} / ${side}`);
    },
    hanging(x, z, yaw, width, title, sub, options = {}) {
      const { category } = options;
      const theme = hangingThemes[category];
      if (!Object.hasOwn(hangingThemes, category)) throw new Error(`吊牌「${title}」缺少有效分类`);
      options = {
        ...options, theme,
        back: options.back && { ...options.back, theme },
      };
      const y = floor.ceiling - .53;
      const height = options.kind === 'room' ? .225 : .405;
      if (options.kind !== 'multiway') {
        const estimate = text => [...(text || '')].reduce((sum, char) =>
          sum + (char.charCodeAt(0) > 255 ? .19 : /[A-Z]/.test(char) ? .105 : .075), 0) + .86;
        width = Math.min(width, Math.max(2.05, estimate(title), estimate(sub)));
      }
      const rod = .54 - height / 2;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const reference = typeof options.centered === 'object' ? options.centered : null;
      const center = options.centered ? corridorCenter(reference?.x ?? x, reference?.z ?? z,
        reference?.axis ?? (typeof options.centered === 'string' ? options.centered : null)) : null;
      if (center) {
        if (center.axis === 'x') x = center.middle;
        else z = center.middle;
        // Keep the ends clear of projecting room blades on both aisle walls.
        const across = Math.abs(center.axis === 'x' ? cos : sin);
        if (across > .01) width = Math.min(width, (center.width - 1.10) / across);
      }
      for (const factor of [1, .87, .73, .61]) {
        const size = width * factor;
        for (const normal of [0, .38, -.38, .76, -.76, 1.12, -1.12]) {
          for (const sideways of center ? [0] : [0, .28, -.28, .57, -.57, .91, -.91]) {
            // A centred sign may move along the aisle or shrink, never drift sideways.
            const a = center ? x + (center.axis === 'z' ? normal : 0) : x + cos * sideways + sin * normal;
            const b = center ? z + (center.axis === 'x' ? normal : 0) : z - sin * sideways + cos * normal;
            if (category === 'direction' && !publicApproach(a, b)) continue;
            if (!fits(a, b, yaw, size, true)) continue;
            if (center && !aisleSight(a, b, yaw, size, center)) continue;
            reserve(a, b, yaw, size);
            const board = sign(group, a, y, b, yaw, size, height, title, sub, options);
            board.userData.hanging = { category, corridor: center, theme };
            for (const side of [-1, 1]) block(board, MAT.steel, side * size * .37, height / 2 + rod / 2, 0, .018, rod, .018);
            return board;
          }
        }
      }
      const board = this.wall(x, y, z, yaw, width, height, title, sub, { ...options, back: undefined });
      if (board) board.userData.hanging = { category, corridor: null, theme };
      return board;
    },
  };
}
