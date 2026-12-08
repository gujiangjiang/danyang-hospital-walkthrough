import source from './generated/plan-data.json';
import clinicDutyRooms from '../spaces/clinics/duty-layouts.json';
import { inPolygon } from '../scene/spatial/polygons.js';
import { RESTROOMS } from '../spaces/restrooms/public-layouts.js';
import { medicalDoorFitouts } from '../building/openings/medical-door-fitouts.js';
import { outdoorSurfaceAt } from '../scene/spatial/outdoor-surfaces.js';
import dutyLayouts from '../spaces/staff/duty-layouts.json';
import privateRestrooms from '../spaces/restrooms/private-layouts.json';
import officeLayouts from '../spaces/staff/offices/layouts.json';
import imagingReadingLayouts from '../spaces/imaging/reading/layouts.json';
import ward from './generated/ward-structure.json';
import stairwells from './config/stairs.json';
import { lobbyColumns } from '../building/structure/lobby-enclosure.js';
import { WARD_ROOMS } from '../spaces/ward/layout.js';
import wardBathrooms from '../spaces/ward/patient-bathroom/layout.json';

export const GRID_SPAN = source.gridSpan;
export const STOREY = 4.5;
export const floorElevation = id => (id - 1) * STOREY;
export const floorLabel = id => id === 0 ? 'B1' : `${id}F`;
export const LEVELS = [0, 1, 2, 3].map(floorElevation);
export const LIFT_STOPS = ward.liftStops;
export const EYE = 1.67;
export const MAP_VIEW = [-3.1, -2.75, 70.4, 49.9];

const viewpoint = (name, detail, x, z, lookX, lookZ, kind, pitch = .018) => ({ name, detail, x, z, lookX, lookZ, kind, pitch });
const dutyViews = floor => clinicDutyRooms[floor].map(({ name, view }) =>
  viewpoint(name, '诊室后侧 · 医护休息与值班', ...view, 'duty', .085));
const viewGroup = (name, views) => ({ name, views: views.map(view => ({ ...view, group: name })) });

export const DIRECTORY = {
  1: {
    title: '急诊急救 · 急诊医技', caption: '急救大厅 / 影像检查 / 住院部入口',
    source: '建筑 14 · 一层平面图', ceiling: 3.18,
    viewGroups: [
      viewGroup('接诊与候诊', [
       viewpoint('急救大厅', '急诊部 · 预检分诊与挂号候诊', 17.157, 43.0, 17.157, 37.70, 'hall'),
      viewpoint('挂号收费窗口', '急救大厅 · 挂号、缴费与无障碍服务', 16.72, 38.18, 16.70, 35.40, 'reception'),
      viewpoint('急诊候诊区', '候诊座席与采光窗', 13.95, 41.35, 11.17, 43.6, 'hall'),
      ]),
      viewGroup('急诊诊室', [
      viewpoint('急诊综合科', '综合诊疗 · 双诊疗工位', 7.28, 38.36, 4.0, 38.36, 'clinic'),
      viewpoint('急诊创伤科', '创伤诊疗 · 检查床与后侧值班室', 7.28, 34.36, 3.0, 34.36, 'clinic'),
      viewpoint('急诊妇科', '诊疗工位与帘内检查区', 4.24, 11.53, 2.86, 9.95, 'clinic', -.24),
      viewpoint('胸痛卒中', '转角电脑诊桌 · 床旁隐私帘', 4.36, 21.89, 3.16, 19.35, 'clinic', -.22),
      viewpoint('急诊口腔科', '转角电脑诊桌 · 口腔综合治疗椅', 2.65, 18.30, 3.65, 16.70, 'dental', -.23),
      viewpoint('急诊眼科', '转角电脑诊桌 · 测光、验光与裂隙灯', 5.35, 23.39, 4.24, 25.72, 'clinic', -.229),
      viewpoint('急诊耳鼻喉科', '转角电脑诊桌 · 电子喉镜与检查椅', 3.96, 29.255, 3.55, 27.02, 'clinic', -.24),
      ]),
      viewGroup('抢救与治疗', [
       viewpoint('抢救室', '急诊部 · 创伤复苏床、吊塔呼吸机与心电监护', 19.73, 26.28, 18.73, 23.87, 'resus'),
       viewpoint('洗胃室', '贴墙洗手与备物 · 横向治疗床与洗胃设备车', 32.43, 27.63, 33.66, 28.91, 'treatment', -.17),
      viewpoint('清创室', '清创治疗床、器械柜与床旁围帘', 3.85, 31.20, 1.35, 32.29, 'treatment', -.12),
      viewpoint('抢救室谈话间', '医患沟通 · 病情说明与家属谈话', 11.24, 30.925, 10.52, 30.925, 'clinic', -.87),
      ]),
      viewGroup('医技检查', [
      viewpoint('心电图室', '转角电脑诊桌 · 心电图机与检查床', 4.77, 14.79, 3.27, 12.73, 'clinic', -.22),
      viewpoint('超声科', '转角电脑诊桌 · 超声检查区与围帘值班床', 16.24, 10.57, 13.80, 10.57, 'clinic', -.22),
       viewpoint('CT 检查室', 'SOMATOM Force 与吊装增强注射装置', 27.61, 4.48, 24.41, 2.69, 'ct', -.088),
       viewpoint('DR 检查室', '悬吊式 DR 与备用移动 DR', 37.22, 5.24, 34.20, 2.10, 'dr', -.052),
      viewpoint('CT / DR 控制室', '影像操作 · 双操作台与独立报告工位', 29.70, 4.65, 29.72, 2.30, 'control'),
      ]),
      viewGroup('影像阅片与值班', [
       ...imagingReadingLayouts.map(p => viewpoint(p.name,
        '影像阅片 · 电脑工位与双床值班区', ...p.view, 'control', -.22)),
      ]),
      viewGroup('急诊药房', [
      viewpoint('急诊药房取药窗口', '门诊取药 · 发药窗口与用药服务', 9.15, 6.92, 4.25, 6.90, 'pharmacy', -.18),
      viewpoint('急诊摆药工作区', '药师工作区 · 摆药、核对与药品储存', 3.85, 4.82, 4.00, 7.10, 'pharmacy', -.12),
      ]),
      viewGroup('医护值班', [
       ...dutyViews(1),
      viewpoint('医务人员休息室', '医护休息 · 双床、电脑桌与衣柜', 30.58, 9.87, 33.35, 9.94, 'duty', -.25),
      ...dutyLayouts.filter(p => p.floor === 1 && p.view).map(p => viewpoint(p.name,
        '双床休息 · 电脑桌与衣柜', ...p.view, 'duty', -.24)),
      ]),
      viewGroup('住院入口与交通', [
      viewpoint('探视门厅', '内科住院部入口 · 导医及病员电梯', 43.7, 27.6, 46.7, 18.8, 'inpatient'),
      viewpoint('急诊电梯厅', '急诊交通核 · JZ1 / JZ2', 8.0, 9.469, 10.11, 9.469, 'lift', .10),
      viewpoint('病员电梯厅', '内科住院部 · 病员梯组', 40.2, 10.742, 38.11, 10.742, 'lift', .10),
      ]),
    ],
  },
  2: {
    title: '急诊输液 · 检验 · 手术', caption: '成人及儿童输液 / 采样 / DSA',
    source: '建筑 15 · 二层平面图', ceiling: 3.02,
    viewGroups: [
      viewGroup('输液护理', [
       viewpoint('成人输液区', '高靠背软包座椅 · 承托扶手与背置四钩输液架', 25.38, 23.70, 27.40, 20.92, 'infusion', -.17),
       viewpoint('儿童输液区', '低坐面、圆角扶手与脚踏 · 五轮四钩输液架', 23.30, 10.55, 25.00, 12.11, 'infusion', -.18),
      ]),
      viewGroup('儿科诊疗与值班', [
       viewpoint('急诊儿科', '检查床 · 双 L 形诊桌与电脑', 5.60, 20.78, 2.10, 20.65, 'clinic', -.22),
       ...dutyViews(2),
      ]),
      viewGroup('检验采样', [
       viewpoint('采样大厅', '三处采血窗口 · 自助取号与候诊', 18.13, 4.55, 20.05, 1.39, 'sampling', -.035),
       viewpoint('采样工作区', '窗内独立工位 · 洗手、暂存与灭菌配套', 22.64, 3.34, 20.14, 1.58, 'sampling', -.10),
       viewpoint('急诊检验', '检验大厅 · 采样窗口、分析仪与工作台', 39.1, 4.12, 44.0, 1.4, 'lab'),
      ]),
      viewGroup('手术与介入', [
       viewpoint('急诊手术室', '分段电动床 · 无影灯、吊塔与移动 C 臂', 4.25, 30.10, 1.57, 27.55, 'or', -.09),
      viewpoint('刷手准备', '原三工位深槽刷手池 · 感应皂液、消毒剂、镜与擦手巾', .30, 23.45, .30, 24.30, 'scrub', -.12),
        viewpoint('恢复区', '四床独立短双臂 · 呼吸机、监护仪与轨道输液架', 4.90, 36.20, 1.90, 38.40, 'prep'),
      viewpoint('DSA', '床尾正面 · 检查床居中、完整吊装C臂与影像屏', 17.90, 42.80, 17.90, 39.00, 'dsa', -.13),
       viewpoint('DSA 控制室', '双屏操作台 · FHC1814整块防护观察玻璃', 12.55, 37.20, 17.90, 39.00, 'control', -.10),
       viewpoint('DSA值班室/更衣室（北）', '原图单床 · 四格金属更衣柜', 24.15, 30.65, 26.15, 31.55, 'duty', -.25),
       viewpoint('DSA值班室/更衣室（南）', '原图单床 · 四格金属更衣柜', 24.15, 33.05, 26.15, 33.95, 'duty', -.25),
       viewpoint('DSA卫生间/淋浴间', '原位洗手盆 · 独立淋浴与坐便隔间', 25.55, 35.17, 26.0, 36.85, 'wc', -.18),
      ]),
      viewGroup('医护生活与教学', [
       viewpoint('男更衣室', '医护换装与储物柜', 54.0, 16.60, 53.263, 17.087, 'staff', -.10),
       viewpoint('急诊值班室', '原图四床 · 一张电脑桌与入口侧两个窄柜', 45.85, 17.50, 45.85, 21.20, 'duty', -.28),
      viewpoint('东侧急诊值班室', '医护休息 · 普通值班床与原斜角围护', 55.40, 13.40, 58.60, 14.30, 'duty', -.16),
        viewpoint('急诊示教会议室', '中央长桌与14席 · 东墙居中大屏与连续讲台', 35.50, 21.77, 43.60, 19.66, 'meeting', -.06),
      ]),
    ],
  },
  3: {
    title: '急诊病房 · 留观 · EICU', caption: '急诊护理单元 / 病房 / 急诊重症监护',
    source: '建筑 16 · 三层平面图', ceiling: 3.0,
    viewGroups: [
      viewGroup('急诊病房与留观', [
      viewpoint('急诊病房走廊', '急诊部 · 护士站、吊装信息屏与病房门屏', 33.2, 14.85, 30.0, 13.7, 'ward'),
       viewpoint('急诊病房 · 医护走廊', '医生办公室与病房之间 · 双面吊装信息屏', 22.65, 8.80, 22.65, 11.20, 'ward', .10),
      viewpoint('急诊病房 · 五人间', '急诊部 · 床头设备带、屏幕呼叫一体机与围帘', 27.05, 18.81, 24.12, 18.81, 'ward', -.12),
       viewpoint('急诊留观', '急诊部 · 北侧留观病房与西段吊装信息屏', 33.4, 6.82, 29.3, 6.88, 'ward'),
       viewpoint('急诊留观 · 东走廊', '北走廊东段 · 日期时间与安静、禁烟滚动提示', 41.4, 6.9, 45.1, 6.9, 'ward', .10),
       viewpoint('急诊病房 · 东端二人间', '临窗床侧墙设备带 · 完整床架与原图储物柜', 63.5, 8.75, 65.05, 10.4, 'ward', -.12),
       viewpoint('急诊病房 · 东端四人间', '临窗床侧墙设备带 · 完整床架与南墙柜列', 63.6, 12.5, 65.05, 10.6, 'ward', -.12),
       viewpoint('急诊病房 · 五人间储物区', '原图南侧六格柜列与盥洗入口', 24.60, 23.20, 26.50, 24.15, 'ward', -.10),
      ]),
      viewGroup('病房卫生间', [
       viewpoint('病房卫生间 · 东端上侧', '坐便器、淋浴、洗手盆与防水墙地砖', 61.30, 9.35, 60.15, 8.56, 'wc', -.10),
       viewpoint('病房卫生间 · 东端中部', '原M5入口内 · 坐便器、洗手与淋浴', 57.85, 9.14, 56.95, 8.55, 'wc', -.55),
       viewpoint('病房卫生间 · 东端下侧', '斜墙卫生间 · 扶手、洗手盆与淋浴', 55.90, 13.40, 54.76, 13.56, 'wc', -.50),
      ]),
      viewGroup('EICU重症监护', [
      viewpoint('EICU', '电动重症病床 · 桥式吊梁、呼吸机与床旁监护', 3.12, 22.5, .58, 25.81, 'resus', -.08),
      viewpoint('EICU办公室', '原图相对双工位 · 东北储物柜及原洗手盆', 15.35, 36.85, 16.25, 38.0, 'office', -.22),
       viewpoint('EICU值班室', '东侧普通床 · 西墙衣柜、电脑桌及床边小柜', 10.25, 36.8, 10.2, 38.8, 'duty', -.32),
      ]),
      viewGroup('病区办公', [
      viewpoint('医生办公室', '医生办公 · 九个电脑工位与共用打印区', 19.91, 18.48, 17.80, 21.10, 'office', -.24),
      ]),
    ],
  },
};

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
    ['急诊交通核', 'lift', 8.8, 10.5], ['急救平台', 'hall', 29.0, 34.1] ],
  2: [ ['成人隔离', 'resus', 29.5, 11.5], ['儿童隔离', 'resus', 15.15, 9.58],
    ['大型输液', 'infusion', 17.8, 23.45], ['检验科值班', 'duty', 62.4, 13.01],
    ['检验科办公', 'office', 63.9, 7.75], ['检验科办公', 'office', 64.5, 12.64],
    ['女更衣室卫生间/淋浴间', 'wash', 51.6, 21.0], ['男更衣室卫生间/淋浴间', 'wash', 54.8, 18.7] ],
  3: [ ['EICU 准备', 'prep', 6.17, 37.8], ['急诊病房走廊', 'corridor', 33, 15],
    ['急诊留观走廊', 'corridor', 30, 6.9], ['EICU', 'resus', 2.3, 32.8], ['EICU', 'resus', 2.3, 22.55] ],
};

function area([ring]) {
  return Math.abs(ring.reduce((sum, [x, z], i) => {
    const [a, b] = ring[(i + 1) % ring.length];
    return sum + x * b - z * a;
  }, 0) / 2);
}

function enrich(floor) {
  const displayNames = {
    眼科: '急诊眼科', 耳鼻喉科: '急诊耳鼻喉科', 急诊妇产科: '急诊妇科',
    心电: '心电图室', 口腔科: '急诊口腔科', B超: '超声科', 残厕: '卫生间', 预留急诊手术: '急诊手术室',
    设井: '管道井', 井: '管道井', 弱电: '弱电井', 医办: '医生办公室', 主任: '主任办公室', 洗胃: '洗胃室',
    更值: '值班室/更衣室', 卫浴: '卫生间/淋浴间', 谈话: '谈话间',
  };
  // 建筑16 has a two-line “EICU / 准备” label in the southern preparation
  // room. The reviewed manual label below names that cell once; do not turn
  // the EICU prefix into a second intensive-care district.
  const preparation = floor.id === 3 ? floor.rooms.find(p => inPolygon(p, 6.17, 37.80)) : null;
  const labelled = floor.labels.flatMap(([name, [x, z]]) => {
    if (preparation && ['EICU', '准备'].includes(name) && inPolygon(preparation, x, z)) return [];
    const kind = roomKinds[name] ?? (/^[2345]人间$/.test(name) ? 'ward' : null);
    return kind ? [{ name: floor.id === 3 && name === '配餐' ? '配餐间' : displayNames[name] ?? name, sourceLabel: name, kind, x, z }] : [];
  });
  const districts = [...labelled, ...manualRooms[floor.id].map(([name, kind, x, z]) => ({ name, kind, x, z }))];
  for (const restroom of privateRestrooms.filter(r => r.floor === floor.id)) {
    const [x, z] = restroom.anchor;
    districts.push({ name: restroom.name, kind: 'wc', x, z, privateRestroom: restroom.id });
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
    if (poly && area(poly) < 280) place.poly = poly;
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
  return { ...floor, ...DIRECTORY[floor.id], doors: medicalDoorFitouts(floor),
    ...lobbyColumns(floor), y: LEVELS[floor.id], districts, staffRooms };
}

export const FLOORS = source.floors.map((floor, index) => enrich({ ...floor, ...ward.podiumCuts[index],
  ...(floor.id === 3 ? { terraceRoofs: ward.podiumRoof } : {}) }));

export const FRAME_FLOORS = ward.profiles.flatMap(profile => profile.floors.map(id => ({
  id, y: floorElevation(id), title: id === 0 ? '地下层框架' : '住院楼框架',
  source: `2019 参考 · ${profile.reference}`, structure: true,
  slab: profile.slab, columns: profile.columns, windows: profile.windows,
  walls: [...profile.bands[0].polygons, ...profile.cores[0].polygons, ...(profile.endStairWalls ?? [])],
  lifts: source.floors[0].lifts.filter(lift => profile.lifts.includes(lift.id)),
  stairs: stairwells.filter(stair => id >= (stair.firstFloor ?? 0) && (id <= 4 || ward.towerStairs.includes(stair.id))),
  doors: [], partitions: [], glassPartitions: [], viewGroups: [], views: [],
  districts: profile.spareRooms.map(({ name, polygon }) => {
    const [ring] = polygon;
    const [x, z] = ring.reduce(([x, z], [a, b]) => [x + a / ring.length, z + b / ring.length], [0, 0]);
    return { name, x, z, kind: 'spare', poly: polygon };
  }),
})));

export const BASEMENT = FRAME_FLOORS[0];

export function currentRoom(floor, x, z) {
  if (floor.structure) return floor.districts.find(room => inPolygon(room.poly, x, z))
    ?? { name: floor.title, kind: 'corridor' };
  if ((floor.exteriorCanopies ?? []).some(canopy => inPolygon(canopy.deck, x, z)))
    return { name: '住院部入口 · 门廊', kind: 'inpatient' };
  const outdoor = outdoorSurfaceAt(floor, x, z);
  if (outdoor) return { name: outdoor.name ?? '急诊药房 · 北门外平台与台阶', kind: outdoor.kind ?? 'pharmacy' };
  const pharmacy = floor.windows.find(w => w.type === 'pharmacy');
  if (pharmacy && x > pharmacy.a[0] + .12 && x < pharmacy.a[0] + 1.4
    && z > pharmacy.a[1] && z < pharmacy.b[1]) {
    return { name: '急诊药房 · 取药窗口', kind: 'pharmacy' };
  }
  if (floor.id === 2 && x > 17.12 && x < 19.95 && z > -1.08 && z < 4.89)
    return { name: '采样大厅', kind: 'sampling' };
  const ranked = floor.districts.map(p => ({ p, d: Math.hypot(x - p.x, z - p.z) }))
    .sort((a, b) => a.d - b.d);
  const enclosed = ranked.find(({ p, d }) => p.poly && d < 8.0 && inPolygon(p.poly, x, z));
  const fallback = floor.id === 1 && x > 33.8 && x < 49.0 && z > 14.9 && z < 30.2
    ? { name: '探视门厅', kind: 'inpatient' } : { name: '通行走廊', kind: 'corridor' };
  return enclosed?.p ?? (ranked[0]?.d < 3.85 ? ranked[0].p : fallback);
}

export function department(floor, room, x, z) {
  if (floor.id === 0) return '住院楼 B1';
  const inLobby = floor === 1 && (room.kind === 'inpatient' || room.name === '病员电梯厅'
    || (x > 34 && x < 49 && z > 14.1 && z < 35) || (x > 38.1 && x < 43.3 && z > 8.2 && z < 14.6));
  return inLobby ? '内科住院部入口' : '急诊部';
}
