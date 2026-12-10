import source from './generated/plan-data.json';
import clinicDutyRooms from '../spaces/clinics/duty-layouts.json';
import { inPolygon } from '../scene/spatial/polygons.js';
import { RESTROOMS } from '../spaces/restrooms/public-layouts.js';
import { medicalDoorFitouts } from '../building/openings/medical-door-fitouts.js';
import dutyLayouts from '../spaces/staff/duty-layouts.json';
import privateRestrooms from '../spaces/restrooms/private-layouts.json';
import officeLayouts from '../spaces/staff/offices/layouts.json';
import imagingReadingLayouts from '../spaces/imaging/reading/layouts.json';
import ward from './generated/ward-structure.json';
import stairwells from './config/stairs.json';
import { lobbyColumns } from '../building/structure/lobby-enclosure.js';
import { WARD_ROOMS } from '../spaces/ward/layout.js';
import wardBathrooms from '../spaces/ward/patient-bathroom/layout.json';
import { DIRECTORY } from './room-directory.js';
import { LEVELS, floorElevation } from './floor-levels.js';
import { transportAccess } from './transport-access.js';

export const GRID_SPAN = source.gridSpan;

// One ordered source drives both the room list and its numbered map markers.
// Fixed construction and surface inspection poses live in scripts/review-viewpoints.mjs.
for (const directory of Object.values(DIRECTORY)) {
  directory.views = directory.viewGroups.flatMap(group => group.views);
  if (new Set(directory.views.map(view => view.name)).size !== directory.views.length)
    throw new Error('Duplicate room viewpoint');
}

const roomKinds = {
  急诊摆药: 'pharmacy', 急诊妇产科: 'clinic', 急诊妇科: 'clinic', 心电: 'ecg', 心电图室: 'ecg', 口腔科: 'dental', 胸痛卒中: 'clinic',
  眼科: 'clinic', 急诊眼科: 'clinic', 耳鼻喉科: 'clinic', 急诊耳鼻喉科: 'clinic', 清创室: 'treatment', 急诊创伤科: 'clinic', 急诊综合科: 'clinic', 急诊儿科: 'clinic',
  B超: 'ultrasound', 超声科: 'ultrasound', CT: 'ct', DR: 'dr', 控制室: 'control', 探视门厅: 'inpatient', 急救大厅: 'hall',
  抢救观察: 'resus', 抢救室: 'resus', 创伤复苏单元: 'resus', 抢救: 'resus', EICU: 'resus', 隔离: 'resus',
  处置: 'treatment', 处置间: 'treatment', 治疗室: 'treatment', 洗胃: 'treatment', 刷手准备: 'scrub', 刷手: 'scrub',
  病员准备: 'prep', 洗消: 'scrub', 准备: 'prep', 恢复区: 'prep', 预留急诊手术: 'or', DSA: 'dsa',
  急诊检验: 'lab', 检验大厅: 'lab', 采样: 'sampling', 试剂库: 'store', 水处理: 'plant', 清洗: 'scrub',
  成人输液区: 'infusion', 儿童输液区: 'infusion', 雾化: 'infusion', 注射: 'treatment', 穿刺: 'treatment',
  护士站: 'nurse', 预检分诊: 'triage', 挂号收费: 'reception', 导医: 'desk', 工作站: 'nurse', 配餐: 'service',
  更衣室: 'locker', 男更衣室: 'locker', 女更衣室: 'locker', 更值: 'locker',
  首席值班: 'duty', 值班: 'duty', 休息室: 'duty', 医务人员休息室: 'duty', 急诊值班: 'duty',
  '阅片/值班': 'control', 急诊示教会议: 'meeting', 谈话: 'office', 谈话间: 'office', 办公: 'office', 主任: 'office', 医办: 'office',
  卫生间: 'wc', 残厕: 'wc', 盥洗间: 'wash', 卫浴: 'wash', 洁具: 'store', 被服: 'store', 倒便: 'wash',
  污物间: 'store', 污物库: 'store', 污物暂存: 'store', 暂存: 'store', 库房: 'store', 材料库: 'store', 存放: 'store',
  设备间: 'plant', 配电室: 'plant', 新风机房: 'plant', 排烟机房: 'plant', 风机房: 'plant', 汇流排: 'plant',
  机房: 'plant', 空调机房: 'plant', 弱电机房: 'plant',
  器械室: 'store', 工具间: 'store', '器械/仪器': 'store', UPS: 'plant', 弱电间: 'plant',
  设井: 'shaft', 井: 'shaft', 电井: 'shaft', 弱电: 'shaft',
  开水: 'service', 晾衣: 'service', 晾晒: 'service', 污洗: 'wash', 阳台: 'balcony', 避难间: 'service',
  病员电梯厅: 'lift', 污物电梯厅: 'lift', 前室: 'corridor', 合用前室: 'corridor', 扩大前室: 'corridor',
  候诊: 'waiting', 等候: 'waiting',
};

const manualRooms = {
  1: [ ['内科住院部入口', 'inpatient', 42.2, 29.15], ['护士站', 'nurse', 26.25, 22.06],
    ['急诊交通核', 'lift', 8.8, 10.5], ['急救平台', 'hall', 29.0, 34.1], ['缓冲', 'corridor', 14.144, 13.378] ],
  2: [ ['儿童隔离', 'resus', 15.15, 9.58],
    ['大型输液库', 'store', 17.8, 23.45], ['检验科值班', 'duty', 62.4, 13.01],
    ['检验科办公', 'office', 63.9, 7.75], ['检验科办公', 'office', 64.5, 12.64],
    ['女更衣室卫生间/淋浴间', 'wash', 51.6, 21.0], ['男更衣室卫生间/淋浴间', 'wash', 54.8, 18.7] ],
  3: [ ['EICU 准备', 'prep', 6.17, 37.8], ['急诊病房走廊', 'corridor', 33, 15],
    ['急诊留观走廊', 'corridor', 30, 6.9], ['EICU', 'resus', 2.3, 32.8], ['EICU', 'resus', 2.3, 22.55] ],
};

function ringArea(ring) {
  return Math.abs(ring.reduce((sum, [x, z], i) => {
    const [a, b] = ring[(i + 1) % ring.length];
    return sum + x * b - z * a;
  }, 0) / 2);
}

function polygonArea(poly) {
  return Math.max(0, ringArea(poly[0]) - poly.slice(1).reduce((sum, hole) => sum + ringArea(hole), 0));
}

function enrich(floor) {
  const displayNames = {
    眼科: '急诊眼科', 耳鼻喉科: '急诊耳鼻喉科', 急诊妇产科: '急诊妇科',
    心电: '心电图室', 口腔科: '急诊口腔科', B超: '超声科', 残厕: '卫生间', 预留急诊手术: '急诊手术室',
    设井: '管道井', 井: '管道井', 弱电: '弱电井', 医办: '医生办公室', 主任: '主任办公室', 洗胃: '洗胃室',
    更值: '值班室/更衣室', 卫浴: '卫生间/淋浴间', 谈话: '谈话间',
    ...(floor.id === 2 ? { 隔离: '成人隔离', 雾化: '雾化台', 注射: '注射室' } : {}),
  };
  // 建筑16 has a two-line “EICU / 准备” label in the southern preparation
  // room. The reviewed manual label below names that cell once; do not turn
  // the EICU prefix into a second intensive-care district.
  const preparation = floor.id === 3 ? floor.rooms.find(p => inPolygon(p, 6.17, 37.80)) : null;
  const labelled = floor.labels.flatMap(([name, [x, z]]) => {
    if (preparation && ['EICU', '准备'].includes(name) && inPolygon(preparation, x, z)) return [];
    const kind = roomKinds[name] ?? (/^[2345]人间$/.test(name) ? 'ward' : null);
    const display = name === '扩大前室' ? (floor.id === 1 && x > 40 ? '病员电梯厅 · 走廊' : '急诊走廊')
      : floor.id === 1 && name === '治疗室' ? '抢救大厅 · 治疗室'
        : floor.id === 3 && name === '医办' ? '急诊医生办公室'
          : floor.id === 3 && name === '治疗室' && x < 10 ? 'EICU治疗室'
            : floor.id === 3 && name === '治疗室' ? '急诊治疗室'
              : floor.id === 3 && name === 'EICU' && x < 4 ? 'EICU治疗区'
                : floor.id === 3 && name === '护士站' && x < 10 ? 'EICU护士站' : displayNames[name] ?? name;
    return kind ? [{ name: floor.id === 3 && name === '配餐' ? '配餐间' : display, sourceLabel: name, kind, x, z }] : [];
  });
  const districts = [...labelled, ...manualRooms[floor.id].map(([name, kind, x, z]) => ({ name, kind, x, z }))];
  for (const restroom of privateRestrooms.filter(r => r.floor === floor.id)) {
    const [x, z] = restroom.anchor;
    const existing = districts.find(room => room.kind === 'wc' && Math.hypot(room.x - x, room.z - z) < .3);
    const room = existing ?? { x, z, kind: 'wc' };
    Object.assign(room, { name: restroom.name, privateRestroom: restroom.id, noDoorSign: restroom.noDoorSign });
    if (!existing) districts.push(room);
  }
  if (floor.id === 3) for (const bathroom of wardBathrooms) {
    if (!bathroom.existingToilet) {
      const [x, z] = bathroom.anchor;
      districts.push({ name: bathroom.name, kind: 'wc', x, z, wardBathroom: bathroom.id });
    }
    if (bathroom.ante) {
      const [x, z] = bathroom.ante;
      districts.push({ name: bathroom.name + ' · 盥洗前区', kind: 'wash', x, z, wardBathroomAnte: bathroom.id });
    }
  }
  if (floor.id === 3) districts.push({ name: '318房 · 储物区', kind: 'ward', x: 25.7, z: 23.23, wardStorage: '318' });
  const staffRooms = clinicDutyRooms[floor.id] ?? [];
  for (const { name, anchor: [x, z] } of staffRooms) districts.push({ name, kind: 'duty', x, z, clinicDuty: true });
  for (const restroom of RESTROOMS[floor.id]) {
    const [x, z] = restroom.anchor;
    let room = districts.find(p => p.kind === 'wc' && Math.hypot(p.x - x, p.z - z) < .3);
    if (!room) { room = { x, z, kind: 'wc' }; districts.push(room); }
    room.name = restroom.name;
    room.restroom = restroom.id;
    for (const fixture of restroom.fixtures.filter(f => f.kind === 'basin')) {
      const poly = floor.rooms.find(p => inPolygon(p, fixture.x, fixture.z));
      if (poly && !districts.some(p => inPolygon(poly, p.x, p.z))) districts.push({
        name: restroom.name + ' · 盥洗前区', kind: 'wash', x: fixture.x, z: fixture.z, restroomAnte: restroom.id,
      });
    }
  }
  const wardBasinLocations = floor.id === 3 ? [
    ...[...floor.washbasins, ...(floor.basinBanks ?? [])].map(basin => basin.at),
    ...wardBathrooms.map(bathroom => bathroom.basin.at),
  ] : [];
  for (const place of districts) {
    const poly = floor.rooms.find(p => inPolygon(p, place.x, place.z));
    if (poly) {
      place.locationPoly = poly;
      place.area = polygonArea(poly);
      if (place.area < 280) place.poly = poly;
    }
    if (place.wardBathroomAnte && poly) place.anteHasWashbasin = wardBasinLocations.some(at => inPolygon(poly, ...at));
    const wardRoom = floor.id === 3 && place.kind === 'ward' && poly
      && WARD_ROOMS.find(room => inPolygon(poly, room.beds[0].x, room.beds[0].z));
    if (wardRoom) { place.name = wardRoom.title; place.ward = wardRoom.code; }
    const duty = place.kind === 'duty' && poly && dutyLayouts.find(p => p.floor === floor.id && inPolygon(poly, ...p.anchor));
    if (duty) { place.name = duty.name; place.reviewedDuty = duty.id; }
    const office = place.kind === 'office' && poly && officeLayouts.find(p => p.floor === floor.id && inPolygon(poly, ...p.anchor));
    if (office) { place.name = office.name; place.reviewedOffice = office.id; }
    const imaging = poly && imagingReadingLayouts.find(p => p.floor === floor.id && inPolygon(poly, ...p.anchor));
    if (imaging) { place.name = imaging.name; place.imagingReading = imaging.id; }
    if (place.sourceLabel === '机房' && poly && floor.labels.some(([name, xy]) => name === '新风' && inPolygon(poly, ...xy)))
      place.name = '新风机房'; // 建筑15/16 split the real room name over two lines.
  }
  return { ...floor, ...DIRECTORY[floor.id], stairs: stairwells.filter(stair => floor.id >= (stair.firstFloor ?? 0)
      && (floor.id <= 3 || ward.towerStairs.includes(stair.id))), doors: medicalDoorFitouts(floor),
    ...lobbyColumns(floor), y: LEVELS[floor.id], districts, staffRooms };
}

export const FLOORS = source.floors.map((floor, index) => enrich({ ...floor, ...ward.podiumCuts[index],
  ...(floor.id === 3 ? { terraceRoofs: ward.podiumRoof } : {}) }));

export const FRAME_FLOORS = ward.profiles.flatMap(profile => profile.floors.map(id => {
  const floor = {
    id, y: floorElevation(id), title: id === 0 ? '地下层交通区' : '住院楼交通区',
    source: `2019 参考 · ${profile.reference}`, structure: true,
    slab: profile.slab, columns: profile.columns, windows: profile.windows,
    walls: [...profile.bands[0].polygons, ...profile.cores[0].polygons],
    lifts: source.floors[0].lifts.filter(lift => profile.lifts.includes(lift.id)),
    stairs: stairwells.filter(stair => id >= (stair.firstFloor ?? 0) && (id <= 4 || ward.towerStairs.includes(stair.id))),
    doors: [], partitions: [], glassPartitions: [], viewGroups: [], views: [], ceiling: 3.18,
    districts: profile.spareRooms.map(({ name, polygon }) => {
      const [ring] = polygon;
      const [x, z] = ring.reduce(([x, z], [a, b]) => [x + a / ring.length, z + b / ring.length], [0, 0]);
      return { name, x, z, kind: 'spare', poly: polygon };
    }),
  };
  const access = transportAccess(floor);
  return { ...floor, access, walls: [...floor.walls, ...access.walls], doors: access.doors,
    windows: [...floor.windows, ...access.areas.flatMap(area => area.windows)],
    districts: [...floor.districts, ...access.lobbies.map(lobby => ({ name: lobby.name, kind: 'liftLobby',
      x: (lobby.bounds[0] + lobby.bounds[2]) / 2, z: (lobby.bounds[1] + lobby.bounds[3]) / 2, poly: lobby.polygon }))] };
}));

export const BASEMENT = FRAME_FLOORS[0];
