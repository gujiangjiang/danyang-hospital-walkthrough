import * as THREE from 'three';
import { canvasTex } from './render/materials/canvas-texture.js';
import { MAT } from './render/materials/palette.js';
import { finish } from './render/materials/finishes.js';
import { sign } from './models/signage/framed-sign.js';
import { block, pane } from './render/geometry/mesh-primitives.js';
import { inPolygon } from './scene/spatial/polygons.js';
import { shaftAtDoor } from './service-shafts.js';
import { WARD_ROOMS } from './ward-layout.js';

const signedKinds = new Set(['ct', 'dr', 'resus', 'or', 'dsa', 'lab', 'clinic', 'ecg', 'dental', 'ward',
  'control', 'nurse', 'treatment', 'wc', 'duty', 'locker', 'office', 'ultrasound', 'store', 'lift', 'meeting', 'pharmacy']);

let radiationSticker;
function radiationMaterial() {
  if (radiationSticker) return radiationSticker;
  const tex = canvasTex(400, 400, g => {
    const ink = '#161719';
    g.fillStyle = ink;
    g.beginPath(); g.moveTo(200, 6); g.lineTo(392, 336); g.lineTo(8, 336); g.closePath(); g.fill();
    g.fillRect(8, 335, 384, 59);
    g.fillStyle = '#f7c52c';
    g.beginPath(); g.moveTo(200, 39); g.lineTo(362, 322); g.lineTo(38, 322); g.closePath(); g.fill();

    const cx = 200, cy = 224, halfBlade = Math.PI / 6;
    g.fillStyle = ink;
    g.beginPath(); g.arc(cx, cy, 15, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 2 + i * Math.PI * 2 / 3;
      g.beginPath();
      g.arc(cx, cy, 75, a - halfBlade, a + halfBlade);
      g.arc(cx, cy, 21, a + halfBlade, a - halfBlade, true);
      g.closePath(); g.fill();
    }

    g.fillStyle = '#fff'; g.fillRect(18, 342, 364, 44);
    g.fillStyle = ink;
    g.font = '700 44px "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('当心电离辐射', 200, 364);
  });
  radiationSticker = new THREE.MeshBasicMaterial({ map: tex, alphaTest: .5, toneMapped: false });
  return radiationSticker;
}

export function doorRoom(floor, item, edge) {
  // Internal M1023 glass partitions, including 318's storage alcove, have
  // no plaque. The separate WC door retains its own room sign.
  if (item.wardAntePartition || item.wardBathroomAnte) return { room: null, outward: 1 };
  // Internal WC doors must not consume the room plaque before its public
  // entrance is processed. Both 3F resuscitation plaques face the corridor.
  if (floor.id === 3) {
    // 建筑16 DOOR_FIRE5272 / 5299 face the corridor. WINDOW5314 joins the
    // rooms, so each of its faces names the destination across the doorway.
    const support = [['器械室', 37.194, 5.700], ['配餐', 39.6035, 5.700]]
      .find(([, x, z]) => Math.hypot(edge.x - x, edge.z - z) < .02);
    const sharedSupportDoor = item.evidence?.[0] === 'WINDOW' && item.evidence[2] === 5314;
    if (support || sharedSupportDoor) {
      const labels = sharedSupportDoor ? ['器械室', '配餐'] : [support[0]];
      const wardSupportHeaders = labels.map(label => {
        const room = floor.districts.find(room => room.sourceLabel === label);
        if (!room) throw new Error('病区配套入口缺少原图房间：' + label);
        const inward = (room.x - edge.x) * -edge.dz + (room.z - edge.z) * edge.dx;
        return { room, outward: inward > 0 ? -1 : 1 };
      });
      return { room: sharedSupportDoor ? null : wardSupportHeaders[0].room,
        outward: wardSupportHeaders[0].outward, wardSupportHeaders };
    }
    const ward = WARD_ROOMS.find(room => Math.hypot(edge.x - room.door[0], edge.z - room.door[1]) < .02);
    if (ward) {
      const room = floor.districts.find(room => room.ward === ward.code);
      if (!room) throw new Error('普通病房入口缺少房号：' + ward.code);
      const inward = (ward.beds[0].x - edge.x) * -edge.dz + (ward.beds[0].z - edge.z) * edge.dx;
      return { room, outward: inward > 0 ? -1 : 1, wardEntrance: true };
    }
    const source = Math.hypot(edge.x - 32.1205, edge.z - 5.7) < .02 ? '抢救室'
      : Math.hypot(edge.x - 10.6, edge.z - 15.4965) < .02 ? '抢救' : null;
    if (source) {
      const room = floor.districts.find(room => room.sourceLabel === source);
      if (room) return { room, outward: 1, primaryEntrance: true };
    }
  }
  if (floor.id === 2) {
    const sex = Math.hypot(edge.x - 51.1085, edge.z - 19.549) < .03 ? '女'
      : Math.hypot(edge.x - 55.397, edge.z - 16.665) < .03 ? '男' : null;
    if (sex) {
      const room = floor.districts.find(room => room.name === `${sex}更衣室卫生间/淋浴间`);
      if (room) {
        const inward = (room.x - edge.x) * -edge.dz + (room.z - edge.z) * edge.dx;
        return { room, outward: inward > 0 ? -1 : 1 };
      }
    }
  }
  const shaft = shaftAtDoor(floor, item, edge);
  if (shaft) return shaft;
  const suite = suiteRoomEntrance(floor, edge);
  if (suite) return suite;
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

// 建筑15 M1023/M1523: identify each actual entrance independently of the
// nearest label. Recovery has two entrances and both need their own header.
export function suiteRoomEntrance(floor, edge) {
  if (floor.id !== 2) return null;
  const entries = [
    ['休息室', 17.3435, 26.600],
    ['更值', 23.400, 30.5515],
    ['更值', 23.400, 32.9355],
    ['卫浴', 23.400, 35.399],
    ['谈话', 3.901, 33.8115],
    ['恢复区', 4.9405, 35.399],
    ['恢复区', 5.891, 38.574],
  ];
  const entry = entries.find(([, x, z]) => Math.hypot(edge.x - x, edge.z - z) < .02);
  if (!entry) return null;
  const room = floor.districts.filter(r => r.sourceLabel === entry[0])
    .sort((a, b) => Math.hypot(a.x - edge.x, a.z - edge.z) - Math.hypot(b.x - edge.x, b.z - edge.z))[0];
  if (!room) throw new Error('二层配套用房缺少原图名称：' + entry[0]);
  const inward = (room.x - edge.x) * -edge.dz + (room.z - edge.z) * edge.dx;
  return { room, outward: inward > 0 ? -1 : 1 };
}

function resusEntrance(floor, edge) {
  // 建筑14 M1823: from the waiting hall into 应急/抢救室; the M1523
  // farther west is the cashier staff door, and FM1521 serves stair LT3.
  return floor.id === 1 && ((Math.abs(edge.x - 22.473) < .03 && Math.abs(edge.z - 35.399) < .04)
    || (Math.abs(edge.x - 27.599) < .03 && Math.abs(edge.z - 33.960) < .04));
}

export function doorDesign(floor, item, edge, room) {
  if (room?.kind === 'shaft') return { kind: 'shaft', body: finish.fireDoorLeaf };
  if (item.type === 'entrance' || item.type === 'auto') return { kind: 'entrance', glazed: true };
  // 建筑14 抢救室面向急救大厅和急救平台的患者出入口。
  if (resusEntrance(floor, edge)) {
    return { kind: 'resus', body: finish.resusDoor, vision: [.29, .52], lettering: true };
  }
  if (['or', 'dsa'].includes(room?.kind)) return { kind: room.kind, body: finish.surgicalDoor,
    vision: [.36, .56], medicalSlide: item.medicalSlide };
  if (['ct', 'dr'].includes(room?.kind)) return { kind: 'shielded', body: finish.imagingDoor,
    vision: [.25, .42], medicalSlide: item.medicalSlide };
  if (room?.kind === 'resus') return { kind: 'resus', body: finish.resusDoor, vision: [.27, .52] };
  if (item.glazed) return { kind: 'glass', glazed: true, privacy: item.privacy };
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
    const glass = pane(g, design.privacy ? finish.privacyGlass : finish.glass, 0, height / 2, 0, width - .072, height - .095);
    glass.name = '门扇玻璃';
    glass.userData.doorGlass = 'leaf';
    for (const y of [.025, height - .025]) block(g, frame, 0, y, 0, width, .05, .056);
    for (const side of [-1, 1]) block(g, frame, side * (width - .036) / 2, height / 2, 0, .036, height - .10, .056);
    block(g, finish.manifest, 0, 1.12, 0, width - .06, .055, .020);
    block(g, frame, 0, .21, 0, width - .04, .08, .051);
    return g;
  }
  if (design.vision && width > .30) {
    const paneW = Math.min(design.vision[0], width - .15);
    const paneH = design.vision[1];
    const bottom = 1.32, top = bottom + paneH;
    const trim = .022, openingW = paneW + 2 * trim;
    const openingBottom = bottom - trim, openingTop = top + trim;
    // Cut the opaque leaf to the OUTSIDE of the frame. Cutting only to the
    // glass left door-panel faces coplanar with all four inner reveals.
    block(g, design.body, 0, openingBottom / 2, 0, width, openingBottom, .052);
    block(g, design.body, 0, (height + openingTop) / 2, 0, width, height - openingTop, .052);
    for (const side of [-1, 1]) {
      block(g, design.body, side * (width + openingW) / 4, (top + bottom) / 2, 0,
        (width - openingW) / 2, openingTop - openingBottom, .052);
      block(g, frame, side * (paneW + trim) / 2, (top + bottom) / 2, 0,
        trim, openingTop - openingBottom, .057);
    }
    for (const y of [bottom - trim / 2, top + trim / 2]) block(g, frame, 0, y, 0, paneW, trim, .057);
    const glass = pane(g, finish.glass, 0, (top + bottom) / 2, 0, paneW, paneH);
    glass.name = '透明观察窗';
    glass.userData.doorGlass = 'vision';
    const stickerGap = .02;
    if (design.medicalSlide && height > openingTop + 2 * stickerGap) {
      const size = Math.min(.30, height - openingTop - 2 * stickerGap);
      const side = design.medicalSlide.face;
      const sticker = pane(g, radiationMaterial(), glass.position.x, openingTop + stickerGap + size / 2,
        side * .028, size, size, side < 0 ? Math.PI : 0);
      sticker.name = '当心电离辐射';
    }
  } else block(g, design.body, 0, height / 2, 0, width, height, .052);
  if (design.kind === 'shaft') {
    g.userData.shaftDoor = true;
    // Solid powder-coated steel inspection panel, recessed border and small
    // lower ventilation louvres; never borrow a clinical vision window.
    for (const face of [-1, 1]) {
      for (const side of [-1, 1]) block(g, frame, side * (width / 2 - .045), height / 2, face * .029, .015, height - .09, .012);
      for (const y of [.05, height - .05]) block(g, frame, 0, y, face * .029, width - .09, .015, .012);
      for (let i = 0; i < 7; i++) block(g, MAT.darkMetal, 0, .27 + i * .031, face * .028,
        Math.max(.10, width - .24), .010, .007);
    }
  } else block(g, finish.doorGuard, 0, .15, 0, width - .016, .24, .056);
  if (design.kind === 'clinic') block(g, finish.teal, 0, 1.03, 0, width - .025, .032, .055);
  if (['resus', 'passage'].includes(design.kind)) {
    for (const side of [-1, 1]) block(g, MAT.steel, 0, .96, side * .045, width * .68, .035, .028);
  }
  if (text) for (const side of [-1, 1]) {
    sign(g, 0, .63, side * .030, side < 0 ? Math.PI : 0, .24, .60, text, '', { theme: 'emergency', kind: 'vertical' });
  }
  if (['or', 'dsa', 'shielded'].includes(design.kind) && !design.medicalSlide) {
    for (const side of [-1, 1]) block(g, MAT.steel, width * .32, 1.02, side * .029, .085, .26, .008);
  }
  return g;
}
