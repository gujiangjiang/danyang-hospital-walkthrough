import { finish } from '../../render/materials/finishes.js';
import { inPolygon } from '../../scene/spatial/polygons.js';
import { shaftAtDoor } from '../structure/service-shafts.js';
import { WARD_ROOMS } from '../../spaces/ward/layout.js';
import privateRestrooms from '../../spaces/restrooms/private-layouts.json';
import { restroomAtDoor } from '../../spaces/restrooms/public-layouts.js';

const signedKinds = new Set(['ct', 'dr', 'resus', 'or', 'dsa', 'lab', 'clinic', 'ecg', 'dental', 'ward',
  'control', 'nurse', 'treatment', 'wc', 'duty', 'locker', 'office', 'ultrasound', 'store', 'lift', 'meeting', 'pharmacy']);

export const DOOR_FRAME_FACE = .037;

export function doorLeafHeight(item, width) {
  return item.height ?? (['auto', 'entrance'].includes(item.type) ? 2.10 : width > 1.56 ? 2.30 : 2.22);
}

export function doorRoom(floor, item, edge) {
  // Internal M1023 glass partitions, including 318's storage alcove, have
  // no plaque. Private WC doors retain their room association for solid leaves;
  // their interior room-name plaques are omitted by the entrance signage rules.
  if (item.wardAntePartition || item.wardBathroomAnte) return { room: null, outward: 1 };
  // 建筑14 W2两侧原门及建筑16抢救室M5属于内部卫浴，不参与公共门牌分配。
  const internal = privateRestrooms.find(room => room.floor === floor.id && room.noDoorSign
    && room.entries.some(([x, z]) => Math.hypot(edge.x - x, edge.z - z) < .02));
  if (internal) {
    const room = floor.districts.find(room => room.privateRestroom === internal.id);
    return { room, outward: (internal.anchor[0] - edge.x) * -edge.dz
      + (internal.anchor[1] - edge.z) * edge.dx > 0 ? -1 : 1 };
  }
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
  // 建筑14 WINDOW3700 / M1023: the CAD name is 治疗室, while the
  // directory calls it 抢救大厅 · 治疗室. Resolve its clinical leaf style.
  if (floor.id === 1 && item.room === '治疗室')
    room = floor.districts.find(room => room.sourceLabel === '治疗室') ?? room;
  if (room?.kind === 'shaft') return { kind: 'shaft', body: finish.fireDoorLeaf };
  // Public entrances follow the first-floor narrow-window style. Classify
  // the washroom's inner privacy door explicitly, independently of CAD fire /
  // swing symbols and the nearest room label. Direct WC entries use frost.
  const restroom = restroomAtDoor(floor.id, item);
  if (restroom) {
    const internal = restroom.innerEntries?.some(([x, z]) => Math.hypot(edge.x - x, edge.z - z) < .035);
    return internal ? { kind: 'service', body: finish.doorLeaf }
      : { kind: 'passage', body: finish.fireDoorLeaf, vision: [.16, .54],
        privacy: ['accessible', 'common'].includes(restroom.type) };
  }
  // Bedrooms, duty rooms and resuscitation rooms have private solid WC doors;
  // retain separate glass partitions in their washbasin vestibules.
  if (room?.kind === 'wc' || room?.privateRestroom || room?.wardBathroom
    || room?.kind === 'wash' && /卫生间|淋浴/.test(room.name))
    return { kind: 'service', body: finish.doorLeaf };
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
