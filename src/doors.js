import * as THREE from 'three';
import { MAT } from './materials.js';
import { finish, sign } from './finishes.js';
import { block, inPolygon } from './geometry.js';

const signedKinds = new Set(['ct', 'dr', 'resus', 'or', 'dsa', 'lab', 'clinic', 'ecg', 'dental', 'ward',
  'control', 'nurse', 'treatment', 'wc', 'duty', 'locker', 'office', 'ultrasound', 'store', 'lift', 'meeting']);

export function doorRoom(floor, item, edge) {
  if (resusEntrance(floor, edge)) {
    const room = floor.districts.find(r => r.name === '抢救室');
    const inward = (room.x - edge.x) * -edge.dz + (room.z - edge.z) * edge.dx;
    return { room, outward: inward > 0 ? -1 : 1 };
  }
  let nearest = item.room ? floor.districts.find(r => r.name === item.room) || { name: item.room, kind: 'service' } : null;
  let distance = Infinity, outward = 1;
  for (const room of floor.districts) {
    if (item.room ? room.name !== item.room : !signedKinds.has(room.kind) || !room.poly) continue;
    const d = Math.hypot(room.x - edge.x, room.z - edge.z);
    if (d >= distance || d > 8) continue;
    const inward = (room.x - edge.x) * -edge.dz + (room.z - edge.z) * edge.dx;
    const side = inward > 0 ? 1 : -1;
    const trace = side * ((item.depth || .18) / 2 + .29);
    if (!item.room && !inPolygon(room.poly, edge.x - edge.dz * trace, edge.z + edge.dx * trace)) continue;
    nearest = room;
    distance = d;
    outward = -side;
  }
  return { room: nearest, outward };
}

function resusEntrance(floor, edge) {
  // 建筑14 M1823: from the waiting hall into 应急/抢救室; the M1523
  // farther west is the cashier staff door, and FM1521 serves stair LT3.
  return floor.id === 1 && ((Math.abs(edge.x - 22.473) < .03 && Math.abs(edge.z - 35.399) < .04)
    || (Math.abs(edge.x - 27.599) < .03 && Math.abs(edge.z - 33.960) < .04));
}

export function doorDesign(floor, item, edge, room) {
  if (item.type === 'entrance' || item.type === 'auto') return { kind: 'entrance', glazed: true };
  // 建筑14 抢救室面向急救大厅和急救平台的患者出入口。
  if (resusEntrance(floor, edge)) {
    return { kind: 'resus', body: finish.resusDoor, vision: [.29, .52], lettering: true };
  }
  if (['or', 'dsa'].includes(room?.kind)) return { kind: room.kind, body: finish.surgicalDoor, vision: [.36, .56] };
  if (['ct', 'dr'].includes(room?.kind)) return { kind: 'shielded', body: finish.imagingDoor, vision: [.25, .42] };
  if (room?.kind === 'resus') return { kind: 'resus', body: finish.resusDoor, vision: [.27, .52] };
  if (item.glazed) return { kind: 'glass', glazed: true };
  if (['clinic', 'ecg', 'dental', 'ultrasound', 'treatment', 'lab'].includes(room?.kind)) {
    return { kind: 'clinic', body: finish.clinicDoor, vision: [.18, .57] };
  }
  if (item.pair || item.type === 'fire') return { kind: 'passage', body: finish.fireDoorLeaf, vision: [.16, .54] };
  return { kind: 'service', body: finish.doorLeaf };
}

export function doorLeaf(parent, design, x, width, height, text = '') {
  const g = new THREE.Group();
  g.name = `${design.kind} 门扇`;
  g.position.x = x;
  parent.add(g);
  const frame = finish.doorFrame;
  if (design.glazed) {
    block(g, finish.glass, 0, height / 2, 0, width - .072, height - .095, .016);
    for (const y of [.044, height - .026]) block(g, frame, 0, y, 0, width, .05, .056);
    for (const side of [-1, 1]) block(g, frame, side * (width - .036) / 2, height / 2, 0, .036, height, .056);
    block(g, finish.manifest, 0, 1.12, 0, width - .06, .055, .020);
    block(g, frame, 0, .21, 0, width - .04, .08, .051);
    return g;
  }
  if (design.vision && width > .30) {
    const paneW = Math.min(design.vision[0], width - .15);
    const paneH = design.vision[1];
    const bottom = 1.32, top = bottom + paneH;
    // Four opaque pieces surround an actual cutout. No solid leaf is left
    // behind the glass, so the closed door still allows a view into the room.
    block(g, design.body, 0, bottom / 2, 0, width, bottom, .052);
    block(g, design.body, 0, (height + top) / 2, 0, width, height - top, .052);
    for (const side of [-1, 1]) {
      block(g, design.body, side * (width + paneW) / 4, (top + bottom) / 2, 0,
        (width - paneW) / 2, paneH, .052);
      block(g, frame, side * (paneW + .022) / 2, (top + bottom) / 2, 0, .022, paneH + .04, .057);
    }
    for (const y of [bottom - .011, top + .011]) block(g, frame, 0, y, 0, paneW, .022, .057);
    const glass = block(g, finish.glass, 0, (top + bottom) / 2, 0, paneW, paneH, .014);
    glass.name = '透明观察窗';
  } else block(g, design.body, 0, height / 2, 0, width, height, .052);
  block(g, finish.doorGuard, 0, .15, 0, width - .016, .24, .056);
  if (design.kind === 'clinic') block(g, finish.teal, 0, 1.03, 0, width - .025, .032, .055);
  if (['resus', 'passage'].includes(design.kind)) {
    for (const side of [-1, 1]) block(g, MAT.steel, 0, .96, side * .045, width * .68, .035, .028);
  }
  if (text) for (const side of [-1, 1]) {
    sign(g, 0, .63, side * .030, side < 0 ? Math.PI : 0, .24, .60, text, '', { theme: 'emergency', kind: 'vertical' });
  }
  if (['or', 'dsa', 'shielded'].includes(design.kind)) {
    for (const side of [-1, 1]) block(g, MAT.steel, width * .32, 1.02, side * .029, .085, .26, .008);
  }
  return g;
}
