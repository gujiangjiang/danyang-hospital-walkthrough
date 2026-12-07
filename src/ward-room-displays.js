import * as THREE from 'three';
import { MAT, canvasTex } from './materials.js';
import { block, inPolygon, polygonEdges, rectangle, span } from './geometry.js';
import { blocksOpening, footprintsOverlap, openingClearances } from './clearance.js';
import { finishEquipment, rounded } from './clinical-models.js';
import { fireCabinetMounts } from './wall-fixtures.js';
import { WeakCache } from './resources.js';
import { WARD_ROOMS } from './ward-layout.js';

const font = '"PingFang SC", "Microsoft YaHei", sans-serif';
const screens = new WeakCache();
const width = .46, height = .82;

const monitored = (numbers, care) => numbers.map(number => ({ number: String(number).padStart(2, '0'), patient: '床旁监护', care }));
export function wardEntranceDisplaySpecs(floor) {
  if (floor.id === 2) return [
    { id: 'recovery-north', title: '恢复区', door: [4.9405, 35.399], anchor: [2.02, 37.36], beds: monitored([1, 2, 3, 4], '恢复监护') },
    { id: 'recovery-east', title: '恢复区', door: [5.891, 38.574], anchor: [2.02, 37.36], beds: monitored([1, 2, 3, 4], '恢复监护') },
  ];
  if (floor.id !== 3) return [];
  return [
    ...WARD_ROOMS.map(room => ({ id: room.code, room: room.code, title: room.code + '房', door: room.door,
      anchor: [room.beds[0].x, room.beds[0].z], beds: room.beds.map(bed => ({ ...bed, care: 'Ⅱ级护理' })) })),
    { id: 'eicu', title: 'EICU', door: [5.781, 21.5495], anchor: [2.0, 24.0], beds: monitored([2, 3, 4, 5, 6, 7], '特级护理') },
    // This entrance has glazing on the left and only a 376 mm solid pier on
    // the right. Use a compact terminal on that pier, keeping the glass clear.
    { id: 'eicu-isolation', title: 'EICU隔离', width: .26, door: [2.6245, 18.701], anchor: [0, 16.62], beds: monitored([1], '特级护理') },
    { id: 'resuscitation-north', title: '抢救室01', door: [32.1205, 5.700], anchor: [33.64, 2.35], beds: monitored([1], '抢救监护') },
    { id: 'resuscitation-south', title: '抢救室02', door: [16.800, 15.509], anchor: [14.51, 17.02], beds: monitored([2], '抢救监护') },
  ];
}

// Resolve all displays together before streaming individual entrances. This
// keeps adjacent room screens from choosing the same narrow wall pier.
export function wardEntranceDisplayMounts(floor) {
  const solids = [...floor.walls, ...floor.columns];
  const faces = solids.flatMap(poly => [...polygonEdges(poly)].map(([a, b]) => ({ start: a, ...span(a, b) })))
    .filter(edge => edge.length > .34);
  const clearances = openingClearances(floor), reserved = [];
  const cabinets = fireCabinetMounts(floor.id).map(c => rectangle(c.x, c.z, c.width + .18, .40, c.yaw));
  return wardEntranceDisplaySpecs(floor).map(spec => {
    const width = spec.width ?? .46;
    const door = floor.doors.find(d => Math.hypot((d.a[0] + d.b[0]) / 2 - spec.door[0], (d.a[1] + d.b[1]) / 2 - spec.door[1]) < .015);
    if (!door) throw new Error('房门信息屏缺少入口：' + spec.id);
    const entry = span(door.a, door.b);
    const outward = (spec.anchor[0] - entry.x) * -entry.dz + (spec.anchor[1] - entry.z) * entry.dx > 0 ? -1 : 1;
    const nx = -entry.dz * outward, nz = entry.dx * outward, yaw = Math.atan2(nx, nz);
    let best;
    for (const edge of faces) {
      if (edge.length < width + .08) continue;
      if (Math.abs(edge.dx * entry.dx + edge.dz * entry.dz) < .985) continue;
      const normal = (edge.x - entry.x) * nx + (edge.z - entry.z) * nz;
      if (normal < .025 || normal > .40 || Math.hypot(edge.x - entry.x, edge.z - entry.z) > edge.length / 2 + 2) continue;
      for (const side of [1, -1]) for (const gap of [.10, .24, .40, .60, .80]) {
        const along = side * (entry.length / 2 + width / 2 + gap);
        const tx = entry.x + entry.dx * along, tz = entry.z + entry.dz * along;
        const t = Math.max(width / 2 + .04, Math.min(edge.length - width / 2 - .04,
          (tx - edge.start[0]) * edge.dx + (tz - edge.start[1]) * edge.dz));
        const wallX = edge.start[0] + edge.dx * t, wallZ = edge.start[1] + edge.dz * t;
        const offset = (wallX - entry.x) * entry.dx + (wallZ - entry.z) * entry.dz;
        if (Math.abs(offset) < entry.length / 2 + width / 2 + .07 || Math.abs(offset) > entry.length / 2 + 1.6) continue;
        let backed = true;
        for (const f of [-.49, -.25, 0, .25, .49]) {
          const x = wallX + Math.cos(yaw) * width * f, z = wallZ - Math.sin(yaw) * width * f;
          if (!solids.some(poly => inPolygon(poly, x - nx * .015, z - nz * .015))
            || solids.some(poly => inPolygon(poly, x + nx * .08, z + nz * .08))) { backed = false; break; }
        }
        if (!backed) continue;
        const x = wallX + nx * .042, z = wallZ + nz * .042;
        const polygon = rectangle(x + nx * .035, z + nz * .035, width + .04, .07, yaw);
        if (blocksOpening(polygon, clearances) || [...reserved, ...cabinets].some(p => footprintsOverlap(p, polygon))) continue;
        const score = Math.abs(offset) + normal * 2 + (side < 0 ? .01 : 0);
        if (!best || score < best.score) best = { x, z, yaw, wall: [wallX, wallZ], polygon, score };
      }
    }
    if (!best) throw new Error('房门信息屏无可用实墙：' + spec.id);
    reserved.push(best.polygon);
    return { ...spec, mount: best };
  });
}

function portrait(c, x, y, nurse) {
  c.fillStyle = '#e5eef6'; c.fillRect(x - 36, y - 12, 72, 77);
  c.fillStyle = '#f0d1ba'; c.beginPath(); c.arc(x, y + 10, 14, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#6b717d'; c.beginPath(); c.arc(x, y + 6, 14, Math.PI, 0); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x - 28, y + 65); c.lineTo(x - 22, y + 34);
  c.lineTo(x - 7, y + 26); c.lineTo(x, y + 45); c.lineTo(x + 7, y + 26); c.lineTo(x + 22, y + 34);
  c.lineTo(x + 28, y + 65); c.closePath(); c.fill();
  if (nurse) { c.fillRect(x - 18, y - 9, 36, 9); c.fillStyle = '#75acd1'; c.fillRect(x - 18, y - 4, 36, 3); }
  else { c.strokeStyle = '#587b9c'; c.lineWidth = 3; c.beginPath(); c.arc(x, y + 37, 12, 0, Math.PI); c.stroke(); }
}

function screenMaterial(spec) {
  const key = JSON.stringify([spec.title, spec.beds.map(({ number, patient, care }) => [number, patient, care])]);
  if (screens.has(key)) return screens.get(key);
  const map = canvasTex(576, 1050, (c, w, h) => {
    c.fillStyle = '#f1f6fa'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#18568b'; c.fillRect(0, 0, w, 62);
    c.fillStyle = '#fff'; c.font = `600 26px ${font}`; c.fillText('丹阳市人民医院', 24, 42);
    c.textAlign = 'right'; c.font = `500 20px ${font}`; c.fillText('急诊护理单元', w - 22, 40);
    c.fillStyle = '#1869b2'; c.fillRect(0, 62, w, 126);
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = `700 49px ${font}`;
    const range = spec.beds.length > 1 ? `${spec.beds[0].number}–${spec.beds.at(-1).number}床` : `${spec.beds[0].number}床`;
    c.fillText(`${spec.title} ${range}`, 24, 139, w - 48);
    const rowHeight = Math.min(244, (h - 310) / spec.beds.length);
    spec.beds.forEach((bed, i) => {
      const top = 208 + i * rowHeight;
      c.fillStyle = '#fff'; c.fillRect(14, top, w - 28, rowHeight - 9);
      c.fillStyle = '#f0a129'; c.fillRect(29, top + 17, 65, 45);
      c.fillStyle = '#fff'; c.font = `700 32px ${font}`; c.fillText(bed.number, 39, top + 51);
      c.fillStyle = '#215c8e'; c.font = `650 29px ${font}`; c.fillText(bed.patient, 113, top + 50);
      c.fillStyle = '#deedf7'; c.fillRect(30, top + 76, 227, 30);
      c.fillStyle = '#3377a2'; c.font = `500 21px ${font}`; c.fillText(bed.care, 42, top + 98);
      for (const [x, nurse] of [[358, false], [485, true]]) {
        portrait(c, x, top + 21, nurse);
        c.fillStyle = '#3e678c'; c.textAlign = 'center'; c.font = `500 20px ${font}`;
        c.fillText(nurse ? '责任护士' : '责任医师', x, top + 113);
      }
      c.textAlign = 'left';
      if (rowHeight > 160) {
        c.fillStyle = '#70899d'; c.font = `500 22px ${font}`;
        c.fillText('护理团队 · 病区医护组', 30, top + 151);
      }
    });
    c.fillStyle = '#18568b'; c.fillRect(0, h - 76, w, 76);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `500 26px ${font}`;
    c.fillText('请保持安静 · 文明陪护', w / 2, h - 29);
  });
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  screens.set(key, material);
  return material;
}

function roomDisplay(spec) {
  const root = new THREE.Group(); root.name = `${spec.title} · 门口护理信息屏`;
  const scale = (spec.width ?? width) / width;
  root.scale.setScalar(scale);
  root.userData.fixtureMount = 'wall';
  root.userData.wardEntranceDisplay = { id: spec.id, room: spec.room, title: spec.title, door: spec.door,
    numbers: spec.beds.map(bed => bed.number), width: width * scale, height: height * scale, wall: spec.mount.wall };
  rounded(root, MAT.aluminium, 0, 0, .030, width, height, .060, .024);
  rounded(root, MAT.plasticWhite, 0, 0, .033, width - .012, height - .012, .058, .022);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.414, .754), screenMaterial(spec));
  screen.position.z = .064; screen.userData.wardEntranceScreen = true; screen.userData.keepSeparate = true;
  root.add(screen);
  block(root, MAT.ledGreen, .182, -.394, .063, .018, .004, .003);
  return finishEquipment(root);
}

export function furnishWardEntranceDisplays(rig, floor) {
  if (![2, 3].includes(floor.id)) return;
  for (const spec of wardEntranceDisplayMounts(floor)) {
    const { x, z, yaw } = spec.mount;
    rig.defer('病房门口信息屏', [x - .40, z - .40, x + .40, z + .40], r => {
      const display = roomDisplay(spec);
      r.place(display, x, z, yaw); display.position.y = 1.60;
    });
  }
}
